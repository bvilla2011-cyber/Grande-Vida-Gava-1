// Audio sintetizado con WebAudio: murmullos de voz distintos por personaje, ambiente, combate, zombis y música.
// Si existe un archivo de voz real en assets/audio/voices/<personaje>/<id>.mp3 (listado en manifest.json),
// se reproduce ese archivo en lugar del murmullo.
import { clamp, rng } from './math.js';

export const VOICE_PROFILES = {
  salex: { pitch: 128, rate: 11, wave: 'sawtooth', formant: 1.0, rasp: 0.28, var: 0.12, vol: 0.9 },
  gratrock: { pitch: 84, rate: 7.2, wave: 'sawtooth', formant: 0.84, rasp: 0.18, var: 0.06, vol: 1.0 },
  potri: { pitch: 182, rate: 15.5, wave: 'square', formant: 1.22, rasp: 0.05, var: 0.28, vol: 0.75, nasal: true },
  gollais: { pitch: 104, rate: 9.2, wave: 'sawtooth', formant: 0.95, rasp: 0.32, var: 0.16, vol: 0.95, mock: true },
  alex: { pitch: 158, rate: 12.5, wave: 'sawtooth', formant: 1.08, rasp: 0.12, var: 0.16, vol: 0.85 },
  madre: { pitch: 218, rate: 12, wave: 'triangle', formant: 1.2, rasp: 0.06, var: 0.18, vol: 0.9 },
  presentador: { pitch: 112, rate: 11.5, wave: 'square', formant: 0.95, rasp: 0.02, var: 0.05, vol: 0.7, nasal: true },
  joel: { pitch: 150, rate: 14, wave: 'sawtooth', formant: 1.05, rasp: 0.2, var: 0.25, vol: 0.85 },
  desconocido: { pitch: 98, rate: 10, wave: 'sawtooth', formant: 0.9, rasp: 0.3, var: 0.15, vol: 1 },
  mujer: { pitch: 205, rate: 13, wave: 'triangle', formant: 1.18, rasp: 0.1, var: 0.3, vol: 0.9 },
  gratrock26: { pitch: 92, rate: 7.8, wave: 'sawtooth', formant: 0.86, rasp: 0.15, var: 0.07, vol: 1.0 },
  dependiente: { pitch: 150, rate: 13, wave: 'triangle', formant: 1.1, rasp: 0.1, var: 0.2, vol: 0.85 },
  matón: { pitch: 92, rate: 9, wave: 'sawtooth', formant: 0.88, rasp: 0.35, var: 0.1, vol: 0.9 },
};
// Perfil único y estable para cada civil, generado desde su id
export function civilianProfile(seed, female) {
  const r = rng(seed * 9301 + 49297);
  return {
    pitch: female ? 175 + r() * 85 : 82 + r() * 70, rate: 8 + r() * 7, wave: ['sawtooth', 'triangle', 'square'][(r() * 3) | 0],
    formant: female ? 1.1 + r() * 0.22 : 0.85 + r() * 0.2, rasp: r() * 0.3, var: 0.06 + r() * 0.22, vol: 0.6 + r() * 0.3, nasal: r() < 0.2,
  };
}
const VOWELS = [[800, 1200], [500, 1800], [300, 2300], [500, 900], [320, 800]]; // a e i o u

export class AudioEngine {
  constructor() {
    this.ctx = null; this.listener = { pos: [0, 0, 0], yaw: 0 }; this.volumes = { master: 0.8, music: 0.5, sfx: 0.9, voice: 1 };
    this.manifest = new Set(); this.active = []; this.loops = {};
  }
  async init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.muffleF = c.createBiquadFilter(); this.muffleF.type = 'lowpass'; this.muffleF.frequency.value = 20000;
    this.master.connect(this.muffleF); this.muffleF.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(this.master);
    this.bus = { sfx: c.createGain(), music: c.createGain(), voice: c.createGain(), amb: c.createGain() };
    for (const k in this.bus) this.bus[k].connect(comp);
    this.applyVolumes();
    // ruido blanco reutilizable
    const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    try { const r = await fetch('assets/audio/voices/manifest.json'); if (r.ok) { const j = await r.json(); (j.files || []).forEach((f) => this.manifest.add(f)); this.voiceDur = j.durations || {}; } } catch (e) { /* sin manifiesto */ }
    this.preloadVoices();
  }
  applyVolumes() {
    if (!this.ctx) return; const v = this.volumes;
    this.master.gain.value = v.master; this.bus.sfx.gain.value = v.sfx; this.bus.music.gain.value = v.music * 0.6;
    this.bus.voice.gain.value = v.voice; this.bus.amb.gain.value = v.sfx * 0.7;
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  // volumen y panorama según la posición del oyente
  spatial(pos, bus = 'sfx', range = 30) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner();
    if (pos) {
      const dx = pos[0] - this.listener.pos[0], dz = pos[2] - this.listener.pos[2], d = Math.hypot(dx, dz);
      g.gain.value = clamp(1 / (1 + (d / range) * (d / range) * 4), 0, 1);
      const ang = Math.atan2(dx, -dz) - this.listener.yaw; p.pan.value = clamp(Math.sin(ang), -1, 1) * 0.8;
    }
    g.connect(p); p.connect(this.bus[bus]); return g;
  }
  noiseSrc(t, dur, loop = false) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = loop; s.start(t, Math.random()); if (dur) s.stop(t + dur); return s; }

  // ---------- VOCES ----------
  speak(speaker, text, opts = {}) {
    if (!this.ctx) return { duration: text.length / 14, stop() {} };
    const file = opts.lineId && `${opts.folder || speaker}/${opts.lineId}.mp3`;
    if (file && this.manifest.has(file)) return this.playFile('assets/audio/voices/' + file, opts.pos, this.voiceDur?.[file], opts.volume ?? 1);
    const prof = opts.profile || VOICE_PROFILES[speaker] || civilianProfile(hashStr(speaker), false);
    return this.murmur(prof, text, opts.pos, opts.volume ?? 1);
  }
  // Voces reales: se descargan y decodifican en memoria (AudioBuffer). Así suenan en móvil y en cualquier
  // dominio (un <audio> conectado a WebAudio queda mudo si el archivo viene de otro origen o sin gesto del usuario).
  loadVoice(url) {
    this.voiceBuf = this.voiceBuf || new Map();
    if (!this.voiceBuf.has(url)) {
      const p = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((ab) => new Promise((res, rej) => { const q = this.ctx.decodeAudioData(ab, res, rej); if (q && q.then) q.then(res, rej); }))
        .catch((e) => { console.warn('Voz no disponible:', url, e); this.voiceBuf.delete(url); return null; });
      this.voiceBuf.set(url, p);
    }
    return this.voiceBuf.get(url);
  }
  async preloadVoices() {
    const list = [...this.manifest]; let i = 0;
    const worker = async () => { while (i < list.length) { const f = list[i++]; await this.loadVoice('assets/audio/voices/' + f); } };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }
  playFile(url, pos, duration = 3, volume = 1) {
    const c = this.ctx, g = c.createGain(); g.gain.value = volume; g.connect(this.spatial(pos, 'voice', 25));
    let src = null, stopped = false;
    if (c.state === 'suspended') c.resume();
    this.loadVoice(url).then((buf) => {
      if (stopped) return;
      if (!buf) return; // si falla la descarga se queda el subtítulo
      src = c.createBufferSource(); src.buffer = buf; src.connect(g); src.start();
    });
    return { duration, stop() { stopped = true; try { src && src.stop(); } catch (e) { /* ya parado */ } } };
  }
  murmur(prof, text, pos, volume = 1) {
    const c = this.ctx, t0 = c.currentTime + 0.03, out = this.spatial(pos, 'voice', 22);
    const r = rng(hashStr(text) + prof.pitch);
    const osc = c.createOscillator(); osc.type = prof.wave;
    const env = c.createGain(); env.gain.value = 0;
    const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 9;
    const g1 = c.createGain(), g2 = c.createGain(); g1.gain.value = 1.4; g2.gain.value = 0.8;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
    osc.connect(env); env.connect(f1); env.connect(f2); f1.connect(g1); f2.connect(g2); g1.connect(lp); g2.connect(lp);
    if (prof.nasal) { const nf = c.createBiquadFilter(); nf.type = 'peaking'; nf.frequency.value = 2600; nf.gain.value = 9; lp.disconnect(); lp.connect(nf); nf.connect(out); } else lp.connect(out);
    // aspereza: ruido modulado por la misma envolvente
    const ns = this.noiseSrc(t0, 0), ng = c.createGain(); ng.gain.value = 0; const nbp = c.createBiquadFilter(); nbp.type = 'bandpass'; nbp.frequency.value = 1500 * prof.formant; nbp.Q.value = 0.8;
    ns.connect(nbp); nbp.connect(ng); ng.connect(out);
    const words = text.replace(/[«»"]/g, '').split(/(\s+|[,.!?¿¡…:;]+)/).filter((w) => w.trim().length);
    const question = /\?\s*»?$/.test(text), excl = /!/.test(text);
    let t = t0; const syl = 1 / prof.rate; const base = prof.pitch * (excl ? 1.12 : 1);
    let total = 0; words.forEach((w) => { total += /[,.!?…:;]/.test(w) ? 0 : Math.max(1, Math.round(w.length / 2.6)); });
    let k = 0;
    for (const w of words) {
      if (/^[,.!?¿¡…:;]+$/.test(w)) { t += /[.!?…]/.test(w) ? syl * 2.6 : syl * 1.4; continue; }
      const n = Math.max(1, Math.round(w.length / 2.6));
      for (let s = 0; s < n; s++, k++) {
        const prog = k / Math.max(1, total);
        let contour = 1 + Math.sin(prog * Math.PI) * 0.08 - prog * 0.12;
        if (question && prog > 0.75) contour += (prog - 0.75) * 1.6;
        if (prof.mock && s === n - 1) contour *= 1.15;
        const f = base * contour * (1 + (r() - 0.5) * prof.var * 2);
        const dur = syl * (0.75 + r() * 0.5), v = VOWELS[(r() * 5) | 0];
        osc.frequency.setValueAtTime(f * 1.04, t); osc.frequency.linearRampToValueAtTime(f, t + dur * 0.6);
        f1.frequency.setValueAtTime(v[0] * prof.formant, t); f2.frequency.setValueAtTime(v[1] * prof.formant, t);
        const amp = 0.32 * prof.vol * volume * (excl ? 1.25 : 1) * (0.8 + r() * 0.3);
        env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(amp, t + 0.018); env.gain.setValueAtTime(amp, t + dur * 0.62); env.gain.linearRampToValueAtTime(0, t + dur * 0.95);
        ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(amp * (prof.rasp + (r() < 0.45 ? 0.5 : 0)), t + 0.008); ng.gain.linearRampToValueAtTime(amp * prof.rasp * 0.3, t + 0.035); ng.gain.linearRampToValueAtTime(0, t + dur * 0.9);
        t += dur;
      }
      t += syl * 0.35;
    }
    osc.start(t0); osc.stop(t + 0.1); ns.stop(t + 0.1);
    const handle = { duration: t - t0, stop: () => { try { env.gain.cancelScheduledValues(0); env.gain.value = 0; ng.gain.cancelScheduledValues(0); ng.gain.value = 0; osc.stop(); ns.stop(); } catch (e) { /* ya parado */ } } };
    return handle;
  }

  // ---------- EFECTOS ----------
  punch(pos, power = 1, blocked = false) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = this.spatial(pos, 'sfx', 25);
    const n = this.noiseSrc(t, 0.2), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = blocked ? 900 : 2200;
    const g = c.createGain(); g.gain.setValueAtTime(0.9 * power, t); g.gain.exponentialRampToValueAtTime(0.001, t + (blocked ? 0.08 : 0.16));
    n.connect(f); f.connect(g); g.connect(o);
    const s = c.createOscillator(); s.frequency.setValueAtTime(blocked ? 180 : 120, t); s.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    const sg = c.createGain(); sg.gain.setValueAtTime(1.1 * power, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.18); s.connect(sg); sg.connect(o); s.start(t); s.stop(t + 0.2);
  }
  whoosh(pos, speed = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = this.spatial(pos, 'sfx', 15);
    const n = this.noiseSrc(t, 0.25), f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2200 * speed, t + 0.12);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    n.connect(f); f.connect(g); g.connect(o);
  }
  thud(pos, power = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = this.spatial(pos, 'sfx', 30);
    const s = c.createOscillator(); s.frequency.setValueAtTime(90, t); s.frequency.exponentialRampToValueAtTime(30, t + 0.3);
    const g = c.createGain(); g.gain.setValueAtTime(1.2 * power, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); s.connect(g); g.connect(o); s.start(t); s.stop(t + 0.4);
    const n = this.noiseSrc(t, 0.3), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const ng = c.createGain(); ng.gain.setValueAtTime(0.6 * power, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.3); n.connect(f); f.connect(ng); ng.connect(o);
  }
  step(pos, surface = 'hard', vol = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = this.spatial(pos, 'sfx', 14);
    const n = this.noiseSrc(t, 0.09), f = c.createBiquadFilter(); f.type = surface === 'grass' ? 'lowpass' : 'bandpass'; f.frequency.value = surface === 'grass' ? 1500 : 700 + Math.random() * 400; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(0.16 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); n.connect(f); f.connect(g); g.connect(o);
  }
  groan(pos, type = 'errante') {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = this.spatial(pos, 'sfx', 28);
    const base = { errante: 70, corredor: 120, grandullon: 48, dormido: 60 }[type] || 70, dur = 0.8 + Math.random() * 1.2;
    const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.3), t); s.frequency.linearRampToValueAtTime(base * 0.75, t + dur);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 6 + Math.random() * 6; lg.gain.value = base * 0.08; lfo.connect(lg); lg.connect(s.frequency);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500 + Math.random() * 300; f.Q.value = 3;
    const ws = c.createWaveShaper(); const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 3); } ws.curve = curve;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(type === 'corredor' ? 0.5 : 0.35, t + 0.1); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(ws); ws.connect(f); f.connect(g); g.connect(o); s.start(t); lfo.start(t); s.stop(t + dur); lfo.stop(t + dur);
  }
  phoneRing(times = 1) {
    if (!this.ctx) return; const c = this.ctx; let t = c.currentTime;
    for (let k = 0; k < times; k++) {
      for (let j = 0; j < 2; j++) {
        const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = j ? 1320 : 1100; g.gain.value = 0;
        o.connect(g); g.connect(this.bus.sfx);
        for (let i = 0; i < 8; i++) { const s = t + i * 0.05; g.gain.setValueAtTime(0.06, s); g.gain.setValueAtTime(0, s + 0.025); }
        o.start(t); o.stop(t + 0.42);
      }
      t += 1.4;
    }
  }
  radioStatic(dur = 3) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, n = this.noiseSrc(t, dur), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.3); g.gain.setValueAtTime(0.18, t + dur - 0.5); g.gain.linearRampToValueAtTime(0, t + dur);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 7; lg.gain.value = 0.08; lfo.connect(lg); lg.connect(g.gain); lfo.start(t); lfo.stop(t + dur);
    n.connect(f); f.connect(g); g.connect(this.bus.amb);
  }
  dog(pos) {
    if (!this.ctx) return; const c = this.ctx, o = this.spatial(pos, 'amb', 60); let t = c.currentTime;
    for (let i = 0; i < 2 + ((Math.random() * 3) | 0); i++) {
      const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(420, t); s.frequency.exponentialRampToValueAtTime(260, t + 0.12);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2; const g = c.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      s.connect(f); f.connect(g); g.connect(o); s.start(t); s.stop(t + 0.16); t += 0.25 + Math.random() * 0.2;
    }
  }
  shutter(pos) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = this.spatial(pos, 'amb', 40), dur = 1.2;
    const n = this.noiseSrc(t, dur), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3000; f.Q.value = 4;
    const g = c.createGain(); g.gain.value = 0; for (let i = 0; i < dur * 22; i++) { const s = t + i / 22; g.gain.setValueAtTime(0.25, s); g.gain.setValueAtTime(0.02, s + 0.02); }
    n.connect(f); f.connect(g); g.connect(o);
  }
  breath(heavy = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, n = this.noiseSrc(t, 0.6), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09 * heavy, t + 0.15); g.gain.linearRampToValueAtTime(0, t + 0.55); n.connect(f); f.connect(g); g.connect(this.bus.sfx);
  }
  ui(kind = 'click') {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const seq = { click: [[880, 0.04]], back: [[520, 0.05]], complete: [[523, 0.15], [659, 0.15], [784, 0.15], [1047, 0.4]], cash: [[1318, 0.07], [1760, 0.12]], level: [[392, 0.1], [523, 0.1], [659, 0.1], [784, 0.3]], objective: [[660, 0.1], [880, 0.2]], fail: [[300, 0.2], [200, 0.4]] }[kind] || [[880, 0.04]];
    let s = t; for (const [f, d] of seq) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.18, s); g.gain.exponentialRampToValueAtTime(0.001, s + d); o.connect(g); g.connect(this.bus.sfx); o.start(s); o.stop(s + d + 0.02); s += d * 0.8; }
  }
  // ---------- BUCLES: ambiente y música ----------
  startAmbience() {
    if (!this.ctx || this.loops.wind) return; const c = this.ctx, t = c.currentTime;
    const n = this.noiseSrc(t, 0, true), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
    const g = c.createGain(); g.gain.value = 0.12; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 250; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    n.connect(f); f.connect(g); g.connect(this.bus.amb); this.loops.wind = { g, f };
    const rn = this.noiseSrc(t, 0, true), rf = c.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 2500; const rg = c.createGain(); rg.gain.value = 0; rn.connect(rf); rf.connect(rg); rg.connect(this.bus.amb); this.loops.rain = rg;
  }
  setAmbience(rain, night, indoors) {
    if (!this.loops.wind) return; const t = this.ctx.currentTime;
    this.loops.wind.g.gain.setTargetAtTime((indoors ? 0.03 : 0.1 + night * 0.06), t, 0.5);
    this.loops.rain.gain.setTargetAtTime(rain * (indoors ? 0.05 : 0.22), t, 0.5);
  }
  music(mode) { // 'explore' | 'fight' | 'tension' | null
    if (!this.ctx || this.musicMode === mode) return; this.musicMode = mode; const c = this.ctx, t = c.currentTime;
    if (this.loops.music) { const m = this.loops.music; m.g.gain.setTargetAtTime(0, t, 0.4); setTimeout(() => m.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* */ } }), 2500); this.loops.music = null; }
    if (!mode) return;
    if (mode === 'theme' || mode === 'calm') return this.theme(mode);
    const chords = { explore: [55, 65.4, 82.4, 98], fight: [41.2, 61.7, 82.4, 92.5], tension: [46.2, 69.3, 92.5, 98] }[mode];
    const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(mode === 'fight' ? 0.22 : 0.13, t, 1.5);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = mode === 'fight' ? 900 : 600; f.connect(g); g.connect(this.bus.music);
    const nodes = [];
    chords.forEach((fr, i) => { for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr * 2; o.detune.value = det + i; o.connect(f); o.start(); nodes.push(o); } });
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = mode === 'fight' ? 2 : 0.1; lg.gain.value = mode === 'fight' ? 300 : 200; lfo.connect(lg); lg.connect(f.frequency); lfo.start(); nodes.push(lfo);
    if (mode === 'fight') { // bombo
      const kick = c.createOscillator(), kg = c.createGain(); kick.frequency.value = 50; kg.gain.value = 0; kick.connect(kg); kg.connect(g); kick.start(); nodes.push(kick);
      for (let i = 0; i < 400; i++) { const s = t + i * 0.5; kg.gain.setValueAtTime(2.5, s); kg.gain.exponentialRampToValueAtTime(0.001, s + 0.25); }
    }
    this.loops.music = { g, nodes };
  }
  cutMusic() { this.music(null); }
  // tema melancólico y urbano (título y montaje) o fondo tranquilo de mañana (calm)
  theme(mode) {
    const c = this.ctx, g = c.createGain(), t0 = c.currentTime, nodes = [];
    g.gain.value = 0; g.gain.setTargetAtTime(mode === 'theme' ? 0.32 : 0.12, t0, 1.2); g.connect(this.bus.music);
    const delay = c.createDelay(); delay.delayTime.value = 0.38; const fb = c.createGain(); fb.gain.value = 0.35; delay.connect(fb); fb.connect(delay); delay.connect(g);
    const prog = mode === 'theme' ? [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 66]] : [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]];
    const midi = (m) => 440 * Math.pow(2, (m - 69) / 12), beat = mode === 'theme' ? 0.42 : 0.5;
    let t = t0 + 0.2;
    for (let bar = 0; bar < 24; bar++) {
      const ch = prog[bar % 4];
      for (let k = 0; k < 8; k++) { const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.value = midi(ch[[0, 2, 1, 3, 2, 1, 3, 2][k]] + 12); og.gain.setValueAtTime(0, t + k * beat); og.gain.linearRampToValueAtTime(0.16, t + k * beat + 0.01); og.gain.exponentialRampToValueAtTime(0.001, t + k * beat + beat * 1.8); o.connect(og); og.connect(g); og.connect(delay); o.start(t + k * beat); o.stop(t + k * beat + beat * 2); }
      const b = c.createOscillator(), bg = c.createGain(); b.type = 'sine'; b.frequency.value = midi(ch[0] - 12); bg.gain.setValueAtTime(0.25, t); bg.gain.exponentialRampToValueAtTime(0.01, t + beat * 8); b.connect(bg); bg.connect(g); b.start(t); b.stop(t + beat * 8);
      if (mode === 'theme' && bar >= 4) for (let k = 0; k < 8; k++) { if (k % 2) continue; const n = this.noiseSrc(t + k * beat, 0.05), hf = c.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 7000; const hg = c.createGain(); hg.gain.value = 0.05; n.connect(hf); hf.connect(hg); hg.connect(g); }
      t += beat * 8;
    }
    this.loops.music = { g, nodes };
  }
  // ---------- efectos del prólogo ----------
  muffle(k, dur = 1) { if (!this.ctx) return; this.muffleF.frequency.setTargetAtTime(k > 0 ? 20000 * Math.pow(0.015, k) : 20000, this.ctx.currentTime, dur / 3); }
  tinnitus(dur = 6) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 3900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.15); g.gain.setValueAtTime(0.09, t + dur * 0.5); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur); }
  horn(pos) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, out = this.spatial(pos, 'sfx', 40); for (const f of [415, 523]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.12, t); g.gain.setValueAtTime(0.12, t + 0.45); g.gain.linearRampToValueAtTime(0, t + 0.55); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 0.6); } }
  trainHorn(pos) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, out = this.spatial(pos, 'sfx', 90); for (const f of [311, 370, 466]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.1); g.gain.setValueAtTime(0.06, t + 1.6); g.gain.linearRampToValueAtTime(0, t + 2); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 2.1); } }
  alarmClock() { if (!this.ctx) return; const c = this.ctx; let t = c.currentTime; for (let k = 0; k < 6; k++) { for (let j = 0; j < 4; j++) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 1760; g.gain.setValueAtTime(0.05, t + j * 0.12); g.gain.setValueAtTime(0, t + j * 0.12 + 0.07); o.connect(g); g.connect(this.bus.sfx); o.start(t); o.stop(t + 0.6); } t += 0.9; } }
  esAlert() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime; for (const f of [853, 960]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); for (let k = 0; k < 6; k++) { g.gain.setValueAtTime(0.16, t + k * 0.5); g.gain.setValueAtTime(0, t + k * 0.5 + 0.35); } o.connect(g); g.connect(this.bus.sfx); o.start(t); o.stop(t + 3); } }
  notification() { this.ui('objective'); }
  glass(pos) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, out = this.spatial(pos, 'sfx', 50); for (let i = 0; i < 14; i++) { const o = c.createOscillator(), g = c.createGain(), s = t + Math.random() * 0.6; o.frequency.value = 2500 + Math.random() * 4000; g.gain.setValueAtTime(0.05, s); g.gain.exponentialRampToValueAtTime(0.001, s + 0.15 + Math.random() * 0.3); o.connect(g); g.connect(out); o.start(s); o.stop(s + 0.5); } const n = this.noiseSrc(t, 0.5), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000; const ng = c.createGain(); ng.gain.setValueAtTime(0.3, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.5); n.connect(f); f.connect(ng); ng.connect(out); }
  // explosión con retardo del sonido según la distancia (343 m/s)
  explosion(pos, power = 1) {
    if (!this.ctx) return; const d = Math.hypot(pos[0] - this.listener.pos[0], pos[2] - this.listener.pos[2]), delay = d / 343;
    setTimeout(() => { const c = this.ctx, t = c.currentTime;
      const n = this.noiseSrc(t, 5), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(120, t + 4); const g = c.createGain(); g.gain.setValueAtTime(1.6 * power, t); g.gain.exponentialRampToValueAtTime(0.001, t + 5); n.connect(f); f.connect(g); g.connect(this.bus.sfx);
      const o = c.createOscillator(); o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(22, t + 2.5); const og = c.createGain(); og.gain.setValueAtTime(2.2 * power, t); og.gain.exponentialRampToValueAtTime(0.001, t + 3); o.connect(og); og.connect(this.bus.sfx); o.start(t); o.stop(t + 3);
    }, delay * 1000);
    return delay;
  }
  // para todos los sonidos en bucle (sirenas, alarmas, fuego…): al cambiar de época, cargar o salir al menú
  stopAllLoops() { for (const h of [...(this.activeLoops || [])]) h.stop(); }
  // bucles posicionales: sirena, alarma de coche, motor de avión, fuego, gentío, pájaros
  loop(kind, pos) {
    const dummy = { update() {}, stop() {}, set() {} }; if (!this.ctx) return dummy;
    const c = this.ctx, t = c.currentTime, g = c.createGain(), pan = c.createStereoPanner(), nodes = [], range = { siren: 70, alarm: 40, jet: 400, fire: 30, crowd: 45, birds: 30 }[kind] || 30;
    g.gain.value = 0; g.connect(pan); pan.connect(this.bus[kind === 'birds' || kind === 'crowd' ? 'amb' : 'sfx']);
    if (kind === 'siren') { const o = c.createOscillator(); o.type = 'sawtooth'; const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'square'; lfo.frequency.value = 0.8; lg.gain.value = 230; o.frequency.value = 760; lfo.connect(lg); lg.connect(o.frequency); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; const v = c.createGain(); v.gain.value = 0.12; o.connect(lp); lp.connect(v); v.connect(g); o.start(); lfo.start(); nodes.push(o, lfo); }
    if (kind === 'alarm') { const o = c.createOscillator(); o.type = 'square'; const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'square'; lfo.frequency.value = 2.2; lg.gain.value = 300; o.frequency.value = 1100; lfo.connect(lg); lg.connect(o.frequency); const v = c.createGain(); v.gain.value = 0.06; o.connect(v); v.connect(g); o.start(); lfo.start(); nodes.push(o, lfo); }
    if (kind === 'jet') { const n = this.noiseSrc(t, 0, true), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 180; const og = c.createGain(); og.gain.value = 0.08; const v = c.createGain(); v.gain.value = 1.1; n.connect(f); f.connect(v); o.connect(og); og.connect(v); v.connect(g); o.start(); nodes.push(n, o); this.jetOsc = o; this.jetF = f; }
    if (kind === 'fire') { const n = this.noiseSrc(t, 0, true), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 0.5; const v = c.createGain(); v.gain.value = 0.4; n.connect(f); f.connect(v); v.connect(g); nodes.push(n); }
    if (kind === 'crowd') { const iv = setInterval(() => { if (!h.alive) return clearInterval(iv); const prof = { pitch: 160 + Math.random() * 120, rate: 14, wave: 'sawtooth', formant: 1.1, rasp: 0.5, var: 0.5, vol: 0.5 }; const m = this.murmur(prof, '¡Aaah! ¡Corred! ¡Ayuda!', h.pos, h.vol * 0.6); }, 700); }
    if (kind === 'birds') { const iv = setInterval(() => { if (!h.alive) return clearInterval(iv); const tt = c.currentTime; for (let k = 0; k < 3 + Math.random() * 4; k++) { const o = c.createOscillator(), og = c.createGain(), s = tt + k * 0.09; const f0 = 2800 + Math.random() * 2200; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f0 * (0.7 + Math.random() * 0.6), s + 0.07); og.gain.setValueAtTime(0.03 * h.vol, s); og.gain.exponentialRampToValueAtTime(0.0005, s + 0.08); o.connect(og); og.connect(pan); o.start(s); o.stop(s + 0.1); } }, 900 + Math.random() * 1500); }
    const h = { alive: true, pos: pos ? [...pos] : null, vol: 1,
      update: (p) => { if (!h.alive) return; if (p) h.pos = [...p]; let gain = h.vol; if (h.pos) { const dx = h.pos[0] - this.listener.pos[0], dz = h.pos[2] - this.listener.pos[2], d = Math.hypot(dx, dz); gain *= clamp(1 / (1 + (d / range) ** 2 * 3), 0, 1); pan.pan.value = clamp(Math.sin(Math.atan2(dx, -dz) - this.listener.yaw), -1, 1) * 0.8; } g.gain.setTargetAtTime(gain, c.currentTime, 0.1); },
      set: (v) => { h.vol = v; h.update(); },
      stop: () => { h.alive = false; g.gain.setTargetAtTime(0, c.currentTime, 0.2); setTimeout(() => nodes.forEach((n) => { try { n.stop(); } catch (e) { /* */ } }), 800); } };
    h.update(); (this.activeLoops = this.activeLoops || new Set()).add(h);
    const st = h.stop; h.stop = () => { this.activeLoops.delete(h); st(); };
    return h;
  }
}
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
