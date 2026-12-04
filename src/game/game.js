// Núcleo del juego: une motor, mundo, actores, misiones, interfaz y guardado.
import { Renderer } from '../engine/renderer.js';
import { unitMeshes } from '../engine/geometry.js';
import { Input, DEFAULT_BINDINGS } from '../engine/input.js';
import { AudioEngine } from '../engine/audio.js';
import { m4, clamp, lerp, smooth, damp, dampAngle, distXZ, pick, rand } from '../engine/math.js';
import { World } from '../world/world.js';
import { WorldTime } from '../world/time.js';
import { POI } from '../world/mapData.js';
import { Player } from './player.js';
import { Progression, OUTFITS } from './progression.js';
import { SaveSystem } from './save.js';
import { Director } from './director.js';
import { MissionManager } from './missions.js';
import { Events, FX } from './fx.js';
import { attack } from './combat.js';
import { Population, NAMED, makeNamed } from '../actors/population.js';
import { Zombie } from '../actors/zombie.js';
import { LOOKS } from '../actors/looks.js';
import { UI } from '../ui/ui.js';
import { WeaponWheel } from '../ui/weapons.js';
import { Traffic } from '../world/traffic.js';
import { MISSIONS } from '../data/missions.js';
import { GRATROCK_IDLE, SHOP_LINES, M1 } from '../data/dialogues.js';
import { SALEX_BARKS } from '../data/barks.js';

const QUALITY = { low: { shadows: 1024, renderScale: 0.7, drawDistance: 160 }, medium: { shadows: 2048, renderScale: 0.85, drawDistance: 210 }, high: { shadows: 2048, renderScale: 1, drawDistance: 260 }, ultra: { shadows: 4096, renderScale: 1, drawDistance: 320 } };
const DEFAULT_SETTINGS = { quality: 'high', shadows: 2048, renderScale: 1, drawDistance: 260, showFps: false, vol_master: 0.8, vol_music: 0.5, vol_sfx: 0.9, vol_voice: 1, sensitivity: 1, invertY: false, bindings: { ...DEFAULT_BINDINGS }, pad: null };

export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.renderer = new Renderer(canvas);
    this.era = '2032'; this.world = new World(this.renderer, this.era); this.world.build(); this.dogs = []; this.trains = []; this.effects = [];
    this.U = {}; for (const [k, b] of Object.entries(unitMeshes())) this.U[k] = this.renderer.createMesh(b);
    this.time_ = new WorldTime(19.2); this.time_.compute(); this.time = 0; this.playtime = 0;
    this.audio = new AudioEngine(); this.input = new Input(canvas); this.events = new Events(); this.fx = new FX(this);
    this.prog = new Progression(this); this.saves = new SaveSystem(); this.director = new Director(this); this.missions = new MissionManager(this);
    this.npcs = []; this.zombies = []; this.named = {}; this.interacts = []; this.props = {};
    this.player = new Player(this); this.ui = new UI(this); this.wheel = new WeaponWheel(this); this.population = new Population(this); this.traffic = new Traffic(this);
    this.mode = 'menu'; this.cinematic = null; this.marker = null; this.lookTarget = null; this.dialogueActive = false; this.activeFight = null;
    this.flags = {}; this.decisions = {}; this.memory = {}; this.state = { reputation: 0, rel: { gratrock: 20, vecinos: 0, gollais: -20, contrabandistas: 0 } };
    this.settings = { ...DEFAULT_SETTINGS }; this.fps = 60; this.subStack = [];
    this.setupInteracts(); this.setupEvents(); this.placeNamed('gratrock', 'gymChair'); this.placeNamed('dependiente', 'paki');
    document.addEventListener('pointerlockchange', () => { if (!this.input.locked && this.mode === 'playing' && !this.ui.overlayOpen) this.openPause(); });
    addEventListener('beforeunload', (e) => { if (this.mode === 'playing') { e.preventDefault(); e.returnValue = ''; } });
    canvas.addEventListener('click', () => { if (this.mode === 'playing' && !this.ui.overlayOpen) this.input.lock(); });
    this.input.onLockError = () => { if (!this.lockWarned) { this.lockWarned = true; this.ui.hint('Este navegador no deja capturar el ratón: mantén pulsado y arrastra para mirar, o usa las flechas. Esc abre la pausa.', 9); } };
  }
  async init() {
    const s = await this.saves.loadSettings(); if (s) this.settings = { ...DEFAULT_SETTINGS, ...s, bindings: { ...DEFAULT_BINDINGS, ...(s.bindings || {}) } };
    this.applySettings(); this.ui.mainMenu(!!(await this.saves.latest()));
    this.last = performance.now(); requestAnimationFrame((t) => this.frame(t));
  }
  // ---------- épocas ----------
  // Reconstruye la ciudad: '2026' viva, '2026b' tras la caída del avión, '2032' seis años después
  setEra(era, force = false) {
    if (this.era === era && !force) return;
    const r = this.renderer, gl = r.gl, keep = this.era === '2026' && era === '2026b' && this.mode !== 'menu';
    for (const m of this.world.meshes) gl.deleteVertexArray(m.vao);
    this.ui?.clearBubbles(); if (!keep) this.audio.stopAllLoops(); r.static = []; this.era = era; this.world = new World(r, era); this.world.build();
    const oldActive = this.population.active;
    if (!keep) { for (const a of [...this.npcs, ...this.zombies]) if (!a.isNamed) a.remove(); this.npcs = this.npcs.filter((n) => !n.removed); this.zombies = []; this.dogs = []; this.trains = []; this.traffic.clear(); this.fx.reset(); this.effects.forEach((e) => e.stop && e.stop()); this.effects = []; }
    this.population = new Population(this); this.traffic.panic = era === '2026b'; this.traffic.enabled = era === '2026';
    if (keep) { this.population.active = oldActive; for (const n of this.npcs) if (!n.isNamed) { n.spot = null; n.setMode('panic'); n.panicLook = this.world.crashPos ? [this.world.crashPos[0], 30, this.world.crashPos[2]] : null; } }
    this.interacts = this.interacts.filter((i) => i.temp); this.setupInteracts(); this.ui.mapCanvas = this.ui.renderMap();
    const look = era === '2032' ? LOOKS.salex32 : LOOKS.salex26; this.player.setLook({ ...look });
    if (era === '2032') this.wearOutfit(this.prog.outfit);
    const G = { '2026': { sat: 1.1, contrast: 1.02, bright: 0.0, tint: [1.04, 1.0, 0.94] }, '2026b': { sat: 0.92, contrast: 1.05, bright: -0.01, tint: [1.05, 0.97, 0.88] }, '2032': { sat: 0.74, contrast: 1.06, bright: -0.01, tint: [0.97, 1.0, 0.91] } }[era];
    Object.assign(r.grade, G); this.time_.offset = era === '2032' ? 0 : 1.0; this.time_.speed = era === '2032' ? 1 : 0.5;
    if (era !== '2032') this.time_.weather = { rain: 0, target: 0, next: 99999 };
  }
  // ---------- actores ----------
  get actors() { return [this.player, ...this.npcs, ...this.zombies]; }
  actorsNear(p, r) { const out = []; for (const a of this.actors) if (!a.removed && Math.abs(a.pos[0] - p[0]) < r && Math.abs(a.pos[2] - p[2]) < r) out.push(a); return out; }
  addActor(a) { (a.kind === 'zombie' ? this.zombies : this.npcs).push(a); return a; }
  removeActor(a) { a.remove(); this.population.forget(a); this.npcs = this.npcs.filter((n) => n !== a); this.zombies = this.zombies.filter((n) => n !== a); for (const k in this.named) if (this.named[k] === a) delete this.named[k]; }
  spawnZombie(type, pos) { const z = new Zombie(this, type, pos); return this.addActor(z); }
  mem(id) { return (this.memory[id] ||= { aggr: 0 }); }
  nearestZombie(p, r) { let best = null, bd = r; for (const z of this.zombies) { if (z.state === 'dead' || z.removed || z.mode === 'sleep') continue; const d = distXZ(z.pos, p); if (d < bd) { bd = d; best = z; } } return best; }
  findPrey(z, range) {
    let best = null, bd = 1e9;
    for (const a of [this.player, ...this.npcs]) {
      if (a.removed || !a.alive || a.state === 'ko' || (a.h.down && !a.isPlayer)) continue; if (a.isPlayer && this.mode !== 'playing' && this.mode !== 'choice') continue;
      const r = a.isPlayer && a.crouching ? range * 0.55 : range, d = distXZ(a.pos, z.pos);
      if (d < r * (a.isPlayer && a.sprinting ? 1.4 : 1) && d < bd && (d < 6.5 || this.world.lineOfSight(z.pos, a.pos))) { bd = d; best = a; }
    }
    return best;
  }
  fightNear(p, r) { return this.actorsNear(p, r).some((a) => (a.mode === 'fight' || (a.isPlayer && a.combatT > 0)) && a.canAct); }
  placeNamed(id, place) {
    const d = NAMED[id], [pos, yaw, stance] = d.places[place]; let n = this.named[id];
    if (!n) { n = makeNamed(this, id); this.named[id] = n; this.addActor(n); }
    n.pos[0] = pos[0]; n.pos[1] = pos[1]; n.pos[2] = pos[2]; n.yaw = yaw; n.h.stance = stance; n.idleStance = stance; n.state = 'alive'; n.hp = n.maxHp; n.stun = 0;
    n.scripted = true; n.setMode('idle'); n.h.fall = null; n.h.expression = 'neutral'; n.place = place; n.vel[0] = n.vel[1] = 0; return n;
  }
  teleport(pos, yaw) { const p = this.player; p.pos[0] = pos[0]; p.pos[1] = pos[1]; p.pos[2] = pos[2]; if (yaw !== undefined) p.yaw = yaw; p.vel[0] = p.vel[1] = 0; }
  addRep(k, v) { this.state.rel[k] = clamp((this.state.rel[k] || 0) + v, -100, 100); if (k === 'gratrock' && v > 0) this.state.reputation = clamp(this.state.reputation + v * 0.5, -100, 100); }
  wearOutfit(id) { const o = OUTFITS.find((x) => x.id === id); this.prog.outfit = id; const L = this.player.look; L.shirt = o.color; L.topLayer = id === 'gris' && this.era !== '2026' ? LOOKS.salex32.topLayer : undefined; }
  // ---------- eventos de combate ----------
  setupEvents() {
    this.events.on('hit', ({ a, t, kind, blocked, counter }) => {
      if (a.isPlayer && t.kind === 'zombie') this.prog.addXP(counter ? 4 : 2);
      if (a.isPlayer && t.kind !== 'zombie' && !blocked) this.prog.addXP(counter ? 5 : 2);
      if (t.onAttacked && t.canAct) t.onAttacked(a);
      if (t.kind !== 'zombie' && a.kind !== 'zombie' && this.time - (this.lastNotice || 0) > 1.5) {
        this.lastNotice = this.time;
        for (const n of this.npcs) { if (n === t || n === a || n.scripted || n.mode !== 'routine' || distXZ(n.pos, t.pos) > 15) continue; if (n.personality === 'coward' && Math.random() < 0.5) n.setMode('flee', { threat: a }); else if (Math.random() < 0.5) n.setMode('watch', { watchFocus: [...t.pos] }); }
        if (Math.random() < 0.25) { for (const z of this.zombies) if (z.state !== 'dead' && distXZ(z.pos, t.pos) < 28 && !z.target) { z.target = a; z.mode = z.mode === 'sleep' ? 'sleep' : 'chase'; } const nb = this.npcs.find((n) => n.mode === 'watch' && Math.random() < 0.3); nb && nb.bark('noise'); }
      }
    });
    this.events.on('ko', ({ a, t }) => {
      if (a.isPlayer) this.prog.addXP((t.kind === 'zombie' ? 12 : 25) * (this.prog.has('finisher') ? 1.5 : 1), t.kind === 'zombie' ? 'Infectado' : 'K.O.');
      if (a.isPlayer && t.kind !== 'zombie' && !t.isNamed) { this.state.reputation = clamp(this.state.reputation + 1, -100, 100); }
      if (a.isPlayer) this.afterFightCheck = this.time + 3;
    });
    this.events.on('attack', ({ a }) => { if (a.isPlayer && this.training) this.trainHit(); });
  }
  callForHelp(npc, aggressor) { for (const n of this.npcs) if (n !== npc && !n.scripted && distXZ(n.pos, npc.pos) < 16 && n.canAct) { if (n.personality === 'brave' || n.personality === 'loyal') { n.bark('defend', true); n.startFight(aggressor); } else if (n.mode === 'routine') n.setMode('watch', { watchFocus: [...npc.pos] }); } }
  onCivilianAggression(npc) { this.state.reputation = clamp(this.state.reputation - 2, -100, 100); this.addRep('vecinos', -3); if (npc.isNamed) this.addRep(npc.id === 'gratrock' ? 'gratrock' : 'vecinos', -5); }
  // ---------- interacciones ----------
  addInteract(o) { this.interacts.push(o); return o; }
  removeInteract(o) { this.interacts = this.interacts.filter((x) => x !== o); }
  setupInteracts() {
    const A = (pos, label, action, enabled = () => true, radius = 1.8) => this.addInteract({ pos, label, action, enabled, radius });
    if (this.era !== '2032') return;
    A([-27.6, 0.12, -116], 'Sofá: dormir o guardar', () => this.sofa(), () => !this.missions.active || this.missions.active.stage > 0);
    A([-27, 0.12, -120.4], 'Armario: cambiarse de ropa', () => { this.openSub(() => this.ui.wardrobe(false)); });
    A([-21.5, 0.12, -23.3], 'Comprar en El Paki', () => this.shop(), () => { const d = this.named.dependiente; return d && d.state === 'alive' && !this.activeFight && !this.mem('dependiente').hostile; });
    for (const s of this.world.spots.filter((x) => x.type === 'bag')) A([s.pos[0] - 0.25, s.pos[1], s.pos[2]], 'Entrenar con el saco', () => this.startTraining(s), () => !this.training && !this.activeFight, 1.4);
    A(() => this.named.gratrock?.pos, 'Hablar con Gratrock', () => this.talkGratrock(), () => !this.missions.active && this.named.gratrock?.state === 'alive' && this.named.gratrock?.mode === 'idle');
    const vend = this.world.spots.filter((x) => x.type === 'shop');
    if (vend[0]) A(vend[0].pos, 'Puesto de ropa', () => this.openSub(() => this.ui.wardrobe(true)));
    if (vend[1]) A(vend[1].pos, 'Puesto de comida', () => this.openSub(() => this.ui.shop('Puesto de comida', ['agua', 'barrita', 'refresco'])));
    A([-31, 0.12, 40.4], 'Pedir en la barra', () => this.openSub(() => this.ui.shop('Bar La Rambla', ['agua', 'refresco', 'bocadillo'])));
  }
  currentInteract() {
    const p = this.player; if (!p.canAct || this.dialogueActive || this.cinematic) return null; let best = null, bd = 1e9;
    for (const it of this.interacts) {
      if (it.enabled && !it.enabled()) continue; const pos = typeof it.pos === 'function' ? it.pos() : it.pos; if (!pos) continue;
      const d = distXZ(pos, p.pos); if (d > it.radius || Math.abs(pos[1] - p.pos[1]) > 1.5) continue;
      const ang = Math.abs(p.angleTo(pos)); if (ang > 1.4 && d > 0.8) continue;
      if (d + ang * 0.5 < bd) { bd = d + ang * 0.5; best = it; }
    }
    return best;
  }
  async sofa() {
    this.ui.choiceOpen('Sofá', [{ key: 'save', label: 'Guardar partida' }, { key: 'morning', label: 'Dormir hasta la mañana (08:00)' }, { key: 'night', label: 'Descansar hasta la noche (21:00)' }, { key: 'x', label: 'Nada' }]);
    this.mode = 'choice'; this.input.unlock();
    this.ui.onChoice = async (k) => {
      this.ui.choiceClose(); this.mode = 'playing'; this.ui.onChoice = null;
      if (k === 'save') { this.openSub(() => this.ui.savesMenu('save')); return; }
      if (k === 'morning' || k === 'night') {
        this.ui.fade('black', 0.8); await new Promise((r) => setTimeout(r, 900));
        const target = k === 'morning' ? 8 : 21; if (this.time_.hour >= target) this.time_.day++; this.time_.hour = target;
        this.player.hp = this.player.maxHp; this.player.sta = this.player.maxSta; this.ui.fade('clear', 1); this.ui.notify(k === 'morning' ? 'Has dormido. Salud recuperada.' : 'Has descansado hasta la noche.');
        this.player.spont('home', true); this.autosave();
      }
      this.input.lock();
    };
  }
  shop() { const d = this.named.dependiente; const l = pick(SHOP_LINES.hello); d.say(l.text, { lineId: l.id, force: true }); this.openSub(() => this.ui.shop('El Paki · Alimentació', ['agua', 'refresco', 'barrita', 'bocadillo', 'vendas'])); }
  talkGratrock() {
    const gr = this.named.gratrock; gr.faceTo(this.player.pos);
    const pool = this.flags.gratrockDistrust ? GRATROCK_IDLE.doubt : this.flags.gratrockTrust ? GRATROCK_IDLE.trust : GRATROCK_IDLE.base;
    this.director.lines([pick(pool)], { lock: false }).catch(() => {});
  }
  startTraining(spot) {
    this.training = { spot, hits: 0, until: this.time + 25 }; this.ui.objective('Entrena: golpea el saco (25 s)'); this.ui.hint('Clic izquierdo / derecho para golpear el saco. Alterna para combos.', 5); this.player.combatT = 30;
  }
  trainHit() {
    const t = this.training, bag = [t.spot.pos[0] - 0.9, 0, t.spot.pos[2]];
    if (distXZ(this.player.pos, bag) > 1.8) return;
    setTimeout(() => { if (!this.training) return; t.hits++; this.audio.punch(bag, 0.8); this.fx.impact([bag[0], 1.3, bag[2]], 3); this.prog.addXP(1); this.ui.combo(t.hits); }, 140);
  }
  updateTraining() {
    const t = this.training; if (!t) return;
    if (this.time > t.until || distXZ(this.player.pos, t.spot.pos) > 4) {
      this.training = null; this.ui.clearObjective(); if (this.missions.active && this.ui.currentObjective == null) { /* la misión restaurará su objetivo */ }
      if (t.hits >= 20) {
        if (this.prog.trainedDay !== this.time_.day) { this.prog.trainedDay = this.time_.day; const k = pick(['fuerza', 'velocidad', 'aguante']); if (this.prog.attr[k] < 10) { this.prog.attr[k]++; this.player.refreshStats(); this.ui.notify(`Entrenamiento: +1 ${k}`, 'level'); } }
        else this.ui.notify('Buen entrenamiento. Vuelve mañana para mejorar atributos.');
        this.prog.addXP(25, 'Entrenamiento');
      } else this.ui.notify(`Entrenamiento flojo: ${t.hits} golpes`);
    }
  }
  tutorialFight() {
    const steps = [['Clic izquierdo: golpe izquierdo (jab)', (e) => e.type === 'attack' && e.kind === 'jab'], ['Clic derecho: golpe derecho (directo)', (e) => e.type === 'attack' && e.kind === 'cross'],
      ['Mantén R para cubrirte cuando el Potri ataque', (e) => e.type === 'blocked'], ['Q / E para esquivar. Tras esquivar, contraataca', (e) => e.type === 'dodge'],
      ['A o D + clic: gancho · Ctrl (o C) + clic: uppercut', (e) => e.type === 'attack' && (e.kind === 'hook' || e.kind === 'uppercut')], ['Vigila tu resistencia (anillo azul). Sin resistencia no puedes golpear', () => true]];
    let i = 0; const show = () => { if (i < steps.length) this.ui.hint(steps[i][0], 7); };
    show();
    const adv = (e) => { if (i < steps.length && steps[i][1](e)) { i++; setTimeout(show, 900); } };
    const offs = [this.events.on('attack', (e) => e.a.isPlayer && adv({ type: 'attack', kind: e.kind })), this.events.on('blocked', (e) => e.t.isPlayer && adv({ type: 'blocked' })), this.events.on('dodged', (e) => e.t.isPlayer && adv({ type: 'dodge' }))];
    const timer = setInterval(() => { if (i < steps.length && this.mode === 'playing') { show(); } }, 9000);
    return { stop: () => { offs.forEach((f) => f()); clearInterval(timer); } };
  }
  // ---------- derrota del jugador ----------
  onPlayerDefeated(from) {
    if (this.mode === 'dead' || this.mode === 'menu') return;
    this.player.state = 'ko'; this.mode = 'dead'; this.input.unlock();
    const inMission = !!this.missions.active;
    this.ui.defeated(inMission ? 'Te han dejado K.O. Volverás al último punto de control.' : 'Te despiertas horas después en tu sofá. Te falta algo de dinero.');
  }
  async respawn() {
    this.ui.closeOverlay(); const p = this.player; p.state = 'alive'; p.hp = p.maxHp * 0.7; p.sta = p.maxSta; p.h.fall = null; p.stun = 0; p.knockT = 0;
    for (const n of this.npcs) if (n.mode === 'fight' && n.target === p) n.setMode(n.isNamed ? 'idle' : 'routine');
    for (const z of this.zombies) if (distXZ(z.pos, p.pos) < 25) z.remove(); this.zombies = this.zombies.filter((z) => !z.removed);
    if (this.missions.active) { const { id, stage } = this.missions.active; this.missions.abort(); this.mode = 'playing'; const has = await this.saves.load('auto').catch(() => null); if (has) await this.loadSlot('auto', true); else { this.ui.show(true); this.missions.start(id, stage); } return; }
    this.prog.addMoney(-Math.floor(this.prog.money * 0.1)); this.time_.hour = (this.time_.hour + 3) % 24;
    this.teleport(POI.casaSofa, Math.PI / 2); this.mode = 'playing'; this.input.lock(); this.ui.show(true);
  }
  // ---------- menús ----------
  openPause() { if (this.mode !== 'playing') return; this.mode = 'paused'; this.ui.pauseMenu(); this.audio.ctx?.suspend(); }
  resume() { this.ui.closeOverlay(); this.mode = 'playing'; this.audio.ctx?.resume(); this.input.lock(); this.subStack = []; }
  openSub(fn) { if (this.mode === 'playing') { this.mode = 'paused'; this.subFromPlay = true; } this.subStack.push(fn); fn(); }
  backFromSub() { this.subStack.pop(); if (this.mode === 'menu') return this.ui.mainMenu(this.hasSave); if (this.subFromPlay && !this.subStack.length) return this.closeMenus(); this.ui.pauseMenu(); }
  closeMenus() { this.subStack = []; this.subFromPlay = false; this.ui.closeOverlay(); if (this.mode === 'paused') { this.mode = 'playing'; this.audio.ctx?.resume(); } this.input.lock(); }
  async menuAction(a) {
    await this.audio.init(); this.audio.applyVolumes();
    if (a === 'new') return this.newGame();
    if (a === 'prologue') return this.newGame(true);
    if (a === 'continue') { const s = await this.saves.latest(); if (s) return this.loadSlot(s); }
    if (a === 'load') return this.ui.savesMenu('load');
    if (a === 'save') return this.ui.savesMenu('save');
    if (a === 'settings') return this.ui.settings();
    if (a === 'credits') return this.ui.credits();
    if (a === 'resume') return this.resume();
    if (a === 'missions') return this.ui.missions();
    if (a === 'map') return this.ui.map();
    if (a === 'quitMenu') { this.ui.clearBubbles(); this.audio.stopAllLoops(); this.traffic.stopSounds(); this.mode = 'menu'; this.missions.abort(); this.audio.ctx?.resume(); this.audio.music(null); this.hasSave = !!(await this.saves.latest()); return this.ui.mainMenu(this.hasSave); }
    if (a === 'quit') { this.ui.openOverlay('<div class="credits"><h2>Hasta la próxima, campeón.</h2><p>Puedes cerrar esta pestaña cuando quieras.</p><button class="btn" data-a="back">Volver al menú</button></div>', { onAction: () => this.ui.mainMenu(this.hasSave) }); }
  }
  async slotAction(mode, slot, meta) {
    if (mode === 'save') { if (this.replayPrologue) { this.ui.flash('Durante la repetición del prólogo no se sobrescriben las partidas de la campaña.', 'bad'); return; } await this.saveSlot(slot); this.ui.notify('Partida guardada'); return this.ui.savesMenu('save'); }
    if (meta && (!meta.corrupt || meta.recoverable)) return this.loadSlot(slot);
    this.ui.flash(meta?.corrupt ? 'Ese guardado está dañado' : 'Ranura vacía', 'bad');
  }
  settingsAction(a, el) {
    if (a === 'back') { this.saves.saveSettings(this.settings); return this.backFromSub(); }
    if (a === 'fullscreen') { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.(); return; }
    if (a === 'resetBinds') { this.settings.bindings = { ...DEFAULT_BINDINGS }; this.applySettings(); return this.ui.settings(); }
    if (a === 'padSettings') return this.ui.padSettings();
    if (a === 'padBack') return this.ui.settings();
    if (a === 'padReset') { this.settings.pad = null; this.applySettings(); this.saves.saveSettings(this.settings); return this.ui.padSettings(); }
    if (a.startsWith('padBtn:')) { const k = a.slice(7); el.textContent = 'Pulsa un botón…'; this.input.padListen = (i) => { const c = this.input.cfg; c.btn[k] = i; this.settings.pad = JSON.parse(JSON.stringify(c)); this.saves.saveSettings(this.settings); this.ui.padSettings(); }; return; }
    if (a === 'padAxes') { const steps = [['lx', 'Mueve el stick IZQUIERDO a la derecha'], ['ly', 'Mueve el stick IZQUIERDO hacia abajo'], ['rx', 'Mueve el stick DERECHO a la derecha'], ['ry', 'Mueve el stick DERECHO hacia abajo']]; let n = 0; const next = () => { if (n >= steps.length) { this.settings.pad = JSON.parse(JSON.stringify(this.input.cfg)); this.saves.saveSettings(this.settings); return this.ui.padSettings(); } const [k, msg] = steps[n++]; this.ui.padPrompt(msg); this.input.padListenAxis = (i) => { this.input.cfg.axes[k] = i; setTimeout(next, 450); }; }; return next(); }
    if (a === 'padCancel') { this.input.padListen = null; this.input.padListenAxis = null; return this.ui.padSettings(); }
    if (a.startsWith('bind:')) { const k = a.slice(5); el.textContent = 'Pulsa una tecla…'; this.input.listening = (code) => { if (code !== 'Escape') this.settings.bindings[k] = code; this.applySettings(); this.ui.settings(); }; }
  }
  setSetting(k, v) {
    this.settings[k] = v;
    if (k === 'quality') Object.assign(this.settings, QUALITY[v]);
    if (k === 'shadows') this.settings.shadows = +v;
    this.applySettings(); if (k === 'quality') this.ui.settings();
  }
  applySettings() {
    const s = this.settings, r = this.renderer;
    r.settings.renderScale = s.renderScale; r.settings.drawDistance = s.drawDistance; r.settings.shadows = s.shadows > 0; if (s.shadows > 0 && s.shadows !== r.settings.shadowSize) r.setShadowSize(s.shadows);
    Object.assign(this.audio.volumes, { master: s.vol_master, music: s.vol_music, sfx: s.vol_sfx, voice: s.vol_voice }); this.audio.applyVolumes();
    this.input.sensitivity = s.sensitivity; this.input.invertY = s.invertY; this.input.bindings = { ...s.bindings }; this.input.setPadConfig(s.pad);
    document.getElementById('fps').style.display = s.showFps ? 'block' : 'none';
  }
  // ---------- partida ----------
  resetWorld() {
    this.missions.abort(); for (const a of [...this.npcs, ...this.zombies]) a.remove(); this.npcs = []; this.zombies = []; this.named = {}; this.population.active.clear();
    this.traffic.stopSounds(); this.traffic.clear(); this.audio.stopAllLoops(); this.trains = []; this.effects.forEach((e) => e.stop && e.stop()); this.effects = []; this.fx.reset(); this.dogs = []; this.cinematicBlur(0); this.audio.muffle(0);
    this.flags = {}; this.decisions = {}; this.memory = {}; this.state = { reputation: 0, rel: { gratrock: 20, vecinos: 0, gollais: -20, contrabandistas: 0 } }; this.props = {};
    this.prog.reset(); this.wearOutfit('gris'); this.time = 0; this.playtime = 0; this.training = null; this.marker = null;
    const p = this.player; p.state = 'alive'; p.h.fall = null; p.refreshStats(); p.hp = p.maxHp; p.sta = p.maxSta; p.pitch = 0;
    this.placeNamed('gratrock', 'gymChair'); this.placeNamed('dependiente', 'paki');
  }
  // Nueva partida = prólogo (2026). replay: repetir el prólogo sin tocar la campaña (guarda en su propia ranura)
  async newGame(replay = false) {
    const ld = await this.ui.loading(replay ? 'Repitiendo el prólogo' : 'Cargando'); this.ui.closeOverlay();
    this.replayPrologue = replay; this.resetWorld(); await ld.done(); this.ui.closeOverlay(); this.ui.show(true); this.mode = 'playing'; this.input.lock();
    this.audio.startAmbience(); this.time_.day = 1;
    this.missions.start('m0', 0);
  }
  serialize() {
    const p = this.player;
    return { v: 2, era: this.era, player: { pos: [...p.pos], yaw: p.yaw, pitch: p.pitch, hp: p.hp, sta: p.sta }, prog: this.prog.toJSON(), time: { hour: this.time_.hour, day: this.time_.day, rain: this.time_.weather.rain }, missions: this.missions.toJSON(), flags: this.flags, decisions: this.decisions, memory: this.memory, state: this.state, playtime: this.playtime, gameTime: this.time, settings: { bindings: this.settings.bindings } };
  }
  meta() { const a = this.missions.active; return { mission: a ? (a.id === 'm0' ? 'Prólogo · ' : '') + MISSIONS[a.id].title : this.missions.done.size ? 'Exploración libre' : 'Inicio', level: this.prog.level, playtime: this.playtime, thumb: this.renderer.thumbnail() }; }
  async saveSlot(slot) { try { await this.saves.save(slot, this.serialize(), this.meta()); return true; } catch (e) { console.error(e); this.ui.flash('No se pudo guardar: ' + e.message, 'bad'); return false; } }
  autosave() { if (this.mode === 'menu') return; this.saveSlot(this.replayPrologue ? 'prologo' : 'auto').then((ok) => ok && this.ui.notify('Autoguardado', 'save')); }
  async loadSlot(slot, silent = false) {
    let res; try { res = await this.saves.load(slot); } catch (e) { this.ui.flash(e.message, 'bad'); return; }
    if (!res) { this.ui.flash('Ranura vacía', 'bad'); return; }
    const ld = silent ? null : await this.ui.loading('Cargando partida'); this.ui.closeOverlay();
    const d = res.data; this.resetWorld(); this.setEra(d.era || '2032', true); if (ld) ld.done(); this.replayPrologue = slot === 'prologo';
    this.prog.fromJSON(d.prog); this.wearOutfit(this.prog.outfit); this.player.refreshStats();
    Object.assign(this.flags, d.flags); Object.assign(this.decisions, d.decisions); this.memory = d.memory || {}; this.state = d.state || this.state;
    this.time_.hour = d.time.hour; this.time_.day = d.time.day; this.time_.weather.rain = d.time.rain || 0; this.time = d.gameTime || 0; this.playtime = d.playtime || 0;
    for (const k in this.flags) if (k.endsWith('DoneAt')) this.flags[k] = this.time - 30; // el disparador de la siguiente misión vuelve a contar
    this.teleport(d.player.pos, d.player.yaw); this.player.pitch = d.player.pitch || 0; this.player.hp = d.player.hp; this.player.sta = d.player.sta;
    if (d.settings?.bindings) { this.settings.bindings = { ...this.settings.bindings, ...d.settings.bindings }; this.applySettings(); }
    if (this.missions.done.size === 0 && !d.missions.active) d.missions.active = null;
    this.ui.closeOverlay(); this.ui.show(true); this.mode = 'playing'; this.audio.startAmbience(); this.audio.music('explore'); this.subStack = []; this.subFromPlay = false;
    this.missions.fromJSON(d.missions);
    if (this.missions.done.has('m1') && !this.missions.active) this.placeNamed('potri', 'placa');
    if (this.flags.potriBeaten && this.missions.active?.id === 'm1') { /* la etapa de la misión coloca al Potri */ }
    this.input.lock(); if (!silent) this.ui.notify(res.recovered ? 'Partida recuperada desde la copia de seguridad' : 'Partida cargada', 'save');
  }
  // ---------- bucle ----------
  frame(t) {
    const real = Math.min(0.05, (t - this.last) / 1000); this.last = t; this.fps = this.fps * 0.95 + (1 / Math.max(real, 1e-3)) * 0.05;
    if (this.settings.showFps) document.getElementById('fps').textContent = `${this.fps.toFixed(0)} FPS · ${this.renderer.stats.draws} draws`;
    this.input.poll();
    try { this.update(real); this.render(real); this.ui.updateBubbles(); } catch (e) { console.error(e); }
    this.input.endFrame(); requestAnimationFrame((tt) => this.frame(tt));
  }
  handleKeys() {
    const i = this.input;
    if (this.wheel.open && (this.mode !== 'playing' || this.cinematic || this.dialogueActive)) this.wheel.close();
    if (this.mode === 'playing' && !this.cinematic) {
      this.wheel.update(); if (this.wheel.open) return; // la rueda de armas se queda con la entrada
      if (i.hit('pause')) return this.openPause();
      if (i.hit('inventory')) return this.openSub(() => this.ui.inventory());
      if (i.hit('map')) return this.openSub(() => this.ui.map());
      if (i.hit('missions')) return this.openSub(() => this.ui.missions());
      if (i.hit('stats')) return this.openSub(() => this.ui.stats());
      if (i.hit('quicksave') && !this.missions.active) { this.saveSlot('quick').then((ok) => ok && this.ui.notify('Guardado rápido', 'save')); }
      else if (i.hit('quicksave')) this.ui.flash('Termina la misión para guardar (hay autoguardado)', '');
    } else if (this.mode === 'paused' && this.subFromPlay && (i.hit('inventory') || i.hit('map') || i.hit('missions') || i.hit('stats') || i.pressed.has('Escape'))) this.closeMenus();
    else if (this.mode === 'paused' && i.pressed.has('Escape')) this.resume();
    if (i.pressed.has('Space') && document.getElementById('skiphint')?.style.display === 'block') this.director.cineSkip = true;
    if (this.dialogueActive && (i.pressed.has('Space') || i.pressed.has(i.bindings.interact) || i.mouse.clicked.has(0)) && this.player.controlsLocked) this.director.skip = true;
  }
  update(real) {
    this.handleKeys();
    const playing = this.mode === 'playing' || this.mode === 'choice';
    if (this.mode === 'menu') { this.time_.hour = 17.75; this.time_.update(0); this.menuScene(real); return; }
    if (!playing) return;
    this.fx.update(real); const dt = real * this.fx.slow;
    this.time += dt; this.playtime += real; this.time_.update(dt);
    this.director.update(); this.missions.update(); this.population.update(dt);
    if (this.mode === 'playing') this.player.update(dt); else this.player.h.update(dt);
    for (const n of this.npcs) n.update(dt); for (const z of this.zombies) z.update(dt);
    this.traffic.update(dt); for (const d of this.dogs) d.update(dt, this.world); for (const t of this.trains) t.update(dt);
    for (const e of this.effects) e.update(dt); this.effects = this.effects.filter((e) => !e.done);
    this.npcs = this.npcs.filter((n) => !n.removed); this.zombies = this.zombies.filter((n) => !n.removed);
    this.updateTraining();
    // ayuda suave para mirar al avión (el jugador puede seguir moviendo la cámara)
    if (this.lookAssist && !this.cinematic && this.lookAssist.pos) { const tp = this.lookAssist.pos, e = this.player.camera().pos; const yaw = Math.atan2(tp[0] - e[0], -(tp[2] - e[2])), pitch = Math.atan2(tp[1] - e[1], Math.hypot(tp[0] - e[0], tp[2] - e[2])); this.player.yaw = dampAngle(this.player.yaw, yaw, 1.3, real); this.player.pitch = damp(this.player.pitch, clamp(pitch, -1.2, 1.3), 1.3, real); }
    // mirar a quien habla
    if (this.lookTarget && !this.cinematic) { const tp = this.lookTarget.h.headPos, e = this.player.camera().pos; const yaw = Math.atan2(tp[0] - e[0], -(tp[2] - e[2])), pitch = Math.atan2(tp[1] - e[1], Math.hypot(tp[0] - e[0], tp[2] - e[2])); this.player.yaw = dampAngle(this.player.yaw, yaw, 4, real); this.player.pitch = damp(this.player.pitch, clamp(pitch, -0.6, 0.6), 4, real); }
    // interacción
    const it = this.mode === 'playing' && !this.player.controlsLocked ? this.currentInteract() : null; this.ui.prompt(it ? it.label : null);
    if (it && this.input.hit('interact')) it.action();
    // comentario tras pelea
    if (this.afterFightCheck && this.time > this.afterFightCheck) { this.afterFightCheck = 0; if (!this.npcs.some((n) => n.mode === 'fight' && n.target === this.player) && !this.dialogueActive) this.player.spont('afterFight'); }
    // música según amenaza
    if (!this.missions.active || this.missions.active.id !== 'm2') { const threat = this.npcs.some((n) => n.mode === 'fight' && n.target === this.player) || this.zombies.some((z) => z.target === this.player && z.state !== 'dead' && distXZ(z.pos, this.player.pos) < 15); if (this.mode === 'playing') this.audio.music(threat ? 'fight' : 'explore'); }
    const indoors = !!this.world.interiorAt(this.player.pos[0], this.player.pos[2]); this.audio.setAmbience(this.time_.weather.rain, this.time_.env.night, indoors);
    if (Math.random() < real * 0.03) this.audio.dog([this.player.pos[0] + rand(-80, 80), 0, this.player.pos[2] + rand(-80, 80)]);
    if (Math.random() < real * 0.02) this.audio.shutter([this.player.pos[0] + rand(-40, 40), 0, this.player.pos[2] + rand(-40, 40)]);
    this.ui.update(real);
  }
  menuScene(real) {
    const p = this.player; this.menuT = (this.menuT || 0) + real;
    p.pos[0] = 1.2; p.pos[1] = 0.12; p.pos[2] = -78; p.yaw = Math.PI; p.h.yaw = Math.PI; p.h.stance = 'relaxed'; p.h.speed = 0; p.h.update(real);
    const a = this.menuT * 0.03;
    this.menuCam = { pos: [2.2 + Math.sin(a) * 0.6, 1.8, -80.6 - Math.cos(a) * 0.3], look: [0.6, 1.6, -50] };
    for (const n of this.npcs) n.h.update(real);
  }
  cameraNow(real) {
    if (this.mode === 'menu' && this.menuCam) { const v = m4.create(); m4.lookAt(v, this.menuCam.pos, this.menuCam.look); return { pos: this.menuCam.pos, matrix: v, fov: 0.95, yaw: 0 }; }
    if (this.cinematic) {
      const c = this.cinematic; c.t += real; const s = smooth(clamp(c.t / c.dur, 0, 1));
      const pos = [0, 1, 2].map((i) => lerp(c.from.pos[i], c.to.pos[i], s)), look = [0, 1, 2].map((i) => lerp(c.from.look[i], c.to.look[i], s));
      const v = m4.create(); m4.lookAt(v, pos, look); return { pos, matrix: v, fov: c.fov || 1.0, yaw: Math.atan2(look[0] - pos[0], -(look[2] - pos[2])) };
    }
    return this.player.camera();
  }
  render(real) {
    const r = this.renderer, cam = this.cameraNow(real), env = this.time_.env; this.lastCam = cam;
    this.audio.listener.pos = cam.pos; this.audio.listener.yaw = cam.yaw;
    const third = this.mode === 'menu' || !!this.cinematic;
    const p = this.player; p.h.hideHead = !third; p.h.hideArms = !third; p.h.hideTorso = !third && !p.h.down; p.h.shadowOnly = !third && (p.downBlend || 0) < 0.5;
    p.h.draw(r, this.U);
    for (const a of [...this.npcs, ...this.zombies]) { if (a.removed) continue; const d = distXZ(a.pos, cam.pos); if (d > 90) continue; a.h.draw(r, this.U, d < 14 ? 0 : d < 40 ? 1 : 2); }
    if (this.props.box) this.drawBox(r);
    this.traffic.draw(r, this.U, env.night, this.time); for (const d of this.dogs) if (distXZ(d.pos, cam.pos) < 60) d.draw(r, this.U); for (const t of this.trains) t.draw(r);
    for (const e of this.effects) e.draw(r, this.U);
    for (const k in this.props) if (this.props[k].draw) this.props[k].draw(r, this.U, this);
    const mk = this.marker && !third && this.director.resolve(this.marker.target);
    if (mk) { const M = m4.create(), b = Math.sin(this.time * 3) * 0.12; M[12] = mk[0]; M[13] = mk[1] + (this.marker.target.h ? 2.55 : 1.6) + b; M[14] = mk[2]; m4.rotY(M, M, this.time * 2); m4.rotZ(M, M, Math.PI / 4); m4.scale(M, M, 0.16, 0.16, 0.05); r.draw(this.U.box, M, [1, 0.82, 0.1], 1.4, false); }
    this.world.drawBulbs(r, this.U.box, cam.pos, env.night, this.time_.t);
    this.fx.draw(r, this.U);
    if (!third && this.mode !== 'menu') p.drawViewmodel(r, this.U);
    let lights = this.world.activeLights(cam.pos, env.night, this.time_.t);
    const extra = [...this.traffic.lights(), ...this.effects.flatMap((e) => (e.lights ? e.lights() : []))]; if (extra.length) lights = [...extra, ...lights].slice(0, 16);
    r.render(cam, env, lights, p.pos);
  }
  cinematicBlur(px) { this.canvas.style.transition = 'filter 1.2s'; this.canvas.style.filter = px > 0 ? `blur(${px}px)` : ''; }
  drawBox(r) {
    const b = this.props.box, M = m4.create(); M[12] = b.pos[0]; M[13] = b.pos[1] + 0.25; M[14] = b.pos[2]; m4.scale(M, M, 0.8, 0.5, 0.55); r.draw(this.U.box, M, [0.55, 0.4, 0.25]);
    const L = m4.create(); L[12] = b.pos[0]; L[13] = b.pos[1] + 0.52; L[14] = b.pos[2] + (b.open ? 0.4 : 0); if (b.open) m4.rotX(L, L, -1.2); m4.scale(L, L, 0.82, 0.05, 0.57); r.draw(this.U.box, L, [0.5, 0.36, 0.22]);
    if (b.open) { const P = m4.create(); P[12] = b.pos[0]; P[13] = b.pos[1] + 0.47; P[14] = b.pos[2]; m4.scale(P, P, 0.6, 0.02, 0.4); r.draw(this.U.box, P, [0.92, 0.9, 0.82]); }
  }
}
