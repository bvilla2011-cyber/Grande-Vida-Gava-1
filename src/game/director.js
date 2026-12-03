// Director: primitivas asíncronas que usan las misiones (esperas, diálogos, cinemáticas, objetivos, peleas, decisiones).
import { SPEAKERS } from '../data/dialogues.js';
import { distXZ, clamp } from '../engine/math.js';

export const ABORT = Symbol('abort');

export class Director {
  constructor(game) { this.g = game; this.waiters = []; this.token = 0; this.skip = false; }
  abortAll() { this.token++; for (const w of this.waiters) w.rej(ABORT); this.waiters = []; const g = this.g; g.cinematic = null; g.ui.letterbox(false); g.dialogueActive = false; g.player.controlsLocked = false; g.ui.clearObjective(); g.ui.choiceClose(); g.ui.phone(null); if (g.ui.docsOpen) g.ui.docs(false); g.ui.fade('clear', 0); g.ui.centerText(null); this.cineSkip = false; g.ui.skipHint(false); g.ui.subtitle(null); g.lookTarget = null; }
  update() { const ws = this.waiters; this.waiters = []; for (const w of ws) { let ok = false; try { ok = w.fn(); } catch (e) { w.rej(e); continue; } if (ok) w.res(ok); else this.waiters.push(w); } }
  until(fn) { return new Promise((res, rej) => this.waiters.push({ fn, res, rej })); }
  wait(s) { const t = this.g.time + s; return this.until(() => this.g.time >= t); }
  waitReal(s) { const t = performance.now() + s * 1000; return this.until(() => performance.now() >= t || this.cineSkip); }
  get player() { return this.g.player; }
  npc(id) { return this.g.named[id]; }
  lock(v = true) { this.g.player.controlsLocked = v; }
  // ---------- presentación ----------
  async fade(to, dur = 0.8) { this.g.ui.fade(to, this.cineSkip ? 0 : dur); await this.waitReal(dur); }
  async blackText(big, small, dur = 4) { this.g.ui.centerText(big, small); await this.waitReal(dur); this.g.ui.centerText(null); await this.waitReal(0.6); }
  async missionTitle(text, sub) { this.g.audio.ui('objective'); this.g.ui.missionTitle(text, sub); await this.waitReal(3.2); }
  shot(from, to = from, dur = 4, fov = 1.0) { this.g.cinematic = { from, to, dur, t: 0, fov }; this.g.ui.letterbox(true); }
  release() { this.g.cinematic = null; this.g.ui.letterbox(false); }
  async shotWait(from, to, dur, fov) { this.shot(from, to, dur, fov); await this.waitReal(dur); }
  hint(text, dur = 6) { this.g.ui.hint(text, dur); }
  // ---------- diálogo ----------
  actorFor(who) { return who === 'salex' || who === 'alex' ? this.g.player : this.g.named[who] || null; }
  async lines(list, opts = {}) {
    const g = this.g, tok = this.token; g.dialogueActive = true; if (opts.lock !== false) this.lock(true);
    for (const ln of list) {
      if (tok !== this.token) throw ABORT;
      const actor = opts.phone && ln.who !== 'salex' ? null : this.actorFor(ln.who);
      const pos = actor && !actor.isPlayer ? actor.pos : null;
      const a = g.audio.speak(ln.who, ln.text, { lineId: ln.id, pos: opts.phone ? null : pos });
      if (actor) actor.h.talking = a.duration;
      if (actor && !actor.isPlayer && opts.gesture !== false && !actor.h.down && actor.state === 'alive' && Math.random() < 0.6 && !actor.h.action) actor.h.play('talk');
      if (opts.look !== false && actor && !actor.isPlayer && !g.cinematic) g.lookTarget = actor;
      const sp = SPEAKERS[ln.who] || { name: ln.who, color: '#fff' };
      g.ui.subtitle(sp.name, ln.text, a.duration + 0.6, ln.who, opts.phone);
      this.skip = false; const end = performance.now() + (Math.max(1.2, a.duration) + 0.45) * 1000;
      await this.until(() => performance.now() >= end || (this.skip && performance.now() > end - (a.duration + 0.45) * 1000 + 350));
      if (this.skip) a.stop?.();
    }
    g.lookTarget = null; g.dialogueActive = false; if (opts.lock !== false) this.lock(false); g.ui.subtitle(null);
  }
  async phone(caller, list, { askAnswer = false, lock = false } = {}) {
    const g = this.g; g.audio.phoneRing(askAnswer ? 4 : 2); g.ui.phone({ name: SPEAKERS[caller]?.name || caller, ringing: true, ask: askAnswer });
    let answer = true;
    if (askAnswer) { const r = await this.choice('Te llama Gratrock', [{ key: 'answer', label: 'Responder' }, { key: 'ignore', label: 'Ignorar la llamada' }]); answer = r === 'answer'; }
    else await this.waitReal(2.2);
    if (!answer) { g.ui.phone(null); return 'ignore'; }
    g.ui.phone({ name: SPEAKERS[caller]?.name || caller, ringing: false });
    g.player.h.stance = 'phone'; await this.lines(list, { phone: true, lock, look: false }); g.ui.phone(null);
    return 'answer';
  }
  // llamada saliente sin respuesta (o sin cobertura)
  async callOut(name, dur = 4, fail = 'Sin respuesta') {
    const g = this.g, c = g.audio.ctx; g.ui.phone({ name, ringing: false, status: 'Llamando…' });
    if (c) { let t = c.currentTime; for (let k = 0; k < Math.floor(dur / 1.5); k++) { const o = c.createOscillator(), gg = c.createGain(); o.frequency.value = 425; gg.gain.setValueAtTime(0.05, t); gg.gain.setValueAtTime(0, t + 0.6); o.connect(gg); gg.connect(g.audio.bus.sfx); o.start(t); o.stop(t + 0.7); t += 1.5; } }
    await this.waitReal(dur); g.ui.phone({ name, ringing: false, status: fail }); await this.waitReal(1.6); g.ui.phone(null);
  }
  // ---------- objetivos ----------
  async objective(text, target, radius = 2.5, opts = {}) {
    const g = this.g; g.audio.ui('objective'); g.ui.objective(text); g.marker = { target, label: opts.label || text };
    await this.until(() => { const p = this.resolve(target); return p && distXZ(g.player.pos, p) < radius && Math.abs(g.player.pos[1] - p[1]) < 2.5 && (!opts.cond || opts.cond()); });
    g.marker = null; if (!opts.keep) g.ui.clearObjective();
  }
  resolve(t) { return typeof t === 'function' ? t() : t?.pos ? t.pos : t; }
  setObjective(text, target) { this.g.ui.objective(text); this.g.marker = target ? { target, label: text } : null; }
  async talk(actor, label = 'Hablar', radius = 2.2) {
    const g = this.g; let done = false;
    const it = g.addInteract({ pos: () => actor.pos, radius, label, action: () => { done = true; }, temp: true });
    await this.until(() => done); g.removeInteract(it);
  }
  async interact(pos, label, radius = 2) { const g = this.g; let done = false; const it = g.addInteract({ pos, radius, label, action: () => { done = true; }, temp: true }); g.marker = { target: pos, label }; await this.until(() => done); g.removeInteract(it); g.marker = null; }
  // pelea: espera a que todos los rivales estén KO o se rindan
  async fight(enemies, opts = {}) {
    const g = this.g; g.audio.music('fight'); g.player.combatT = 8;
    for (const e of enemies) { e.scripted = false; e.startFight(g.player); }
    g.activeFight = { enemies, opts };
    await this.until(() => enemies.every((e) => e.state === 'ko' || e.state === 'yield'));
    g.activeFight = null; g.audio.music('explore'); g.player.combatT = 3;
    for (const e of enemies) { e.setMode('idle'); e.scripted = true; }
  }
  async choice(title, options) { const g = this.g; g.ui.choiceOpen(title, options); g.input.unlock(); g.mode = 'choice'; let r = null; g.ui.onChoice = (k) => { r = k; }; await this.until(() => r !== null); g.ui.choiceClose(); g.mode = 'playing'; g.input.lock(); return r; }
  // ---------- recompensas ----------
  reward({ money = 0, xp = 0, rep = {} }) { const g = this.g; if (money) g.prog.addMoney(money); if (xp) g.prog.addXP(xp, 'Misión'); for (const k in rep) g.addRep(k, rep[k]); }
}
