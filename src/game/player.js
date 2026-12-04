// Salex en primera persona: movimiento, cámara, brazos visibles, combate, interacción y comentarios.
import { Actor } from '../actors/actor.js';
import { LOOKS } from '../actors/looks.js';
import { attack } from './combat.js';
import { SALEX_BARKS, barkId } from '../data/barks.js';
import { clamp, damp, lerp, smooth, rand, distXZ, dampAngle } from '../engine/math.js';

export class Player extends Actor {
  constructor(game) {
    super(game, { id: 'salex', name: 'Salex', look: { ...LOOKS.salex32 }, voice: 'salex', hp: 100, sta: 100, faction: 'gratrock' });
    this.isPlayer = true; this.pitch = 0; this.crouch = 0; this.bob = 0; this.shake = 0; this.camRoll = 0; this.fovKick = 0;
    this.combatT = 0; this.vm = { L: [-0.2, -0.2, 0.45], R: [0.2, -0.24, 0.42], act: null, guardW: 0 };
    this.h.hideHead = true; this.h.hideArms = true; this.dodgeCd = 0; this.barkT = 25; this.lastBark = {}; this.knockT = 0; this.hurtFlash = 0;
    this.controlsLocked = false; this.radius = 0.3; this.sprinting = false;
  }
  get eyeHeight() { return 1.62 * this.h.s - this.crouch * 0.55; }
  refreshStats() {
    const a = this.game.prog.attr;
    this.maxHp = 100 + a.resistencia * 12; this.maxSta = 100 + a.aguante * 12; this.staRegen = 1 + a.aguante * 0.08 + (this.game.prog.has('wind') ? 0.25 : 0);
    this.stats.power = 1 + a.fuerza * 0.09; this.stats.speed = 1 + a.velocidad * 0.06; this.stats.defense = 1 + a.resistencia * 0.06;
    this.hp = Math.min(this.hp, this.maxHp); this.sta = Math.min(this.sta, this.maxSta);
  }
  damageMult(kind) { return (kind === 'hook' && this.game.prog.has('hook') ? 1.2 : 1); }
  defenseMult() { return 1 / (1 + this.game.prog.attr.resistencia * 0.05); }

  update(dt) {
    const g = this.game, inp = g.input; this.tick(dt); this.dodgeCd -= dt; this.combatT -= dt; this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.5);
    const free = !this.controlsLocked && g.mode === 'playing' && !g.wheel?.open;
    // mirar
    if (free) { const [lx, ly] = inp.look(); this.yaw += lx; this.pitch = clamp(this.pitch - ly, -1.45, 1.4); }
    this.downBlend = damp(this.downBlend || 0, this.h.down ? 1 : 0, this.h.down ? 4 : 3, dt);
    if (this.h.down) { this.stop(dt); this.updateDown(dt); this.physics(dt); this.h.update(dt); return; }
    // moverse
    let [ax, az] = free ? inp.axis() : [0, 0];
    const guard = free && inp.down('guard') && this.canAct;
    this.blocking = guard && this.sta > 0; this.h.blocking = this.blocking;
    if (free && inp.hit('crouch')) this.crouching = !this.crouching;
    if (free && inp.down('crouch') && !this.crouchHeld) { this.crouchHeld = true; } if (!inp.down('crouch')) this.crouchHeld = false;
    this.crouch = damp(this.crouch, this.crouching ? 1 : 0, 10, dt);
    const fighting = this.combatT > 0 || guard;
    this.sprinting = free && inp.down('sprint') && az > 0 && this.sta > 1 && !this.crouching && !guard;
    let speed = this.crouching ? 1.3 : this.sprinting ? 5.4 * (1 + this.game.prog.attr.agilidad * 0.03) : fighting ? 2.1 : 2.6;
    if (this.sprinting) { this.sta -= dt * 11; this.combatT = 0; }
    const f = [Math.sin(this.yaw), -Math.cos(this.yaw)], r = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const mx = f[0] * az + r[0] * ax, mz = f[1] * az + r[1] * ax, ml = Math.hypot(mx, mz);
    if (ml > 0.05) this.steer(mx, mz, speed * Math.min(1, ml), dt, this.onGround ? 12 : 2); else this.stop(dt, 12);
    if (free && inp.hit('jump') && this.onGround && !this.crouching) { this.vy = 6.2; this.onGround = false; }
    // acciones de combate
    if (free && this.canAct) {
      const strafe = inp.down('left') || inp.down('right') || inp.padStrafe(), low = this.crouching || inp.padUpper();
      const kindFor = (side) => low ? 'uppercut' : strafe ? 'hook' : side === 'L' ? 'jab' : 'cross';
      const tryPunch = (k, side) => { if (attack(g, this, k, side)) { this.vmStart(k, side); this.combatT = 6; this.fovKick = 0.04; this.buffered = null; return true; } return false; };
      for (const side of ['L', 'R']) if (inp.punch(side)) { const k = kindFor(side); if (!tryPunch(k, side) && this.attackCd < 0.25 && this.sta >= 4) this.buffered = { k, side, until: g.time + 0.3 }; }
      if (this.buffered) { if (g.time > this.buffered.until) this.buffered = null; else tryPunch(this.buffered.k, this.buffered.side); }
      // ayuda de puntería suave hacia el rival más cercano que tengas delante
      if (fighting) { const tg = this.assistTarget(); if (tg) { const want = Math.atan2(tg.pos[0] - this.pos[0], -(tg.pos[2] - this.pos[2])); this.yaw = dampAngle(this.yaw, want, this.vm.act ? 7 : 1.8, dt); this.pitch = damp(this.pitch, clamp(this.pitch, -0.25, 0.2), 3, dt); } }
      if (inp.hit('push')) { if (attack(g, this, 'push', 'L')) { this.vmStart('push', 'L'); this.combatT = 6; } }
      for (const [k, side] of [['dodgeL', -1], ['dodgeR', 1]]) if (inp.hit(k) && this.dodgeCd <= 0) {
        const cost = 9 * (g.prog.has('feet') ? 0.7 : 1); if (this.sta < cost) { this.outOfBreath(); break; }
        this.sta -= cost; this.dodge = 0.32 + g.prog.attr.agilidad * 0.02; this.dodgeCd = 0.55; this.dodgeSide = side;
        this.vel[0] += r[0] * side * 5.5; this.vel[1] += r[1] * side * 5.5; this.camRoll = -side * 0.12; this.combatT = 6; g.audio.whoosh(this.pos, 1.2);
      }
    }
    if (this.blocking) this.sta = Math.max(0, this.sta - dt * 2);
    this.h.yaw = this.yaw; this.h.stance = this.crouching ? 'relaxed' : (fighting ? 'guard' : 'relaxed');
    this.physics(dt);
    // cámara
    const sp = this.h.speed; if (sp > 0.3 && this.onGround) this.bob += dt * sp * 2.2;
    this.camRoll = damp(this.camRoll, 0, 6, dt); this.shake = Math.max(0, this.shake - dt * 2.5); this.fovKick = damp(this.fovKick, 0, 8, dt);
    this.h.update(dt); this.vmUpdate(dt, fighting);
    if (this.sta < 8 && !this.tiredSaid) { this.tiredSaid = true; this.spont('tired', true); g.audio.breath(1.5); } if (this.sta > 40) this.tiredSaid = false;
    if (this.sta < 30 && Math.random() < dt * 0.8) g.audio.breath(1 - this.sta / 30);
    this.spontaneous(dt);
  }
  assistTarget() {
    const g = this.game, f = this.forward(); let best = null, bs = 1e9;
    for (const t of g.actorsNear(this.pos, 3.4)) {
      if (t === this || !t.alive || t.removed || t.h.down || t.state === 'ko') continue;
      const hostile = t.kind === 'zombie' ? t.state !== 'dead' : (t.mode === 'fight' && t.target === this) || t.lastHitBy === this; if (!hostile) continue;
      const dx = t.pos[0] - this.pos[0], dz = t.pos[2] - this.pos[2], d = Math.hypot(dx, dz), dot = (dx * f[0] + dz * f[1]) / (d || 1);
      if (dot < 0.4) continue; const sc = d - dot * 1.5; if (sc < bs) { bs = sc; best = t; }
    }
    return best;
  }
  updateDown(dt) {
    this.knockT += dt; this.blocking = false;
    if (this.state === 'alive' && this.knockT > 2.6 && !this.h.fall?.getUp) { this.h.getUp(); }
    if (this.state === 'alive' && !this.h.down) this.knockT = 0;
  }
  knockedDown() { this.knockT = 0; this.shake = 1; this.game.ui.flash('¡Al suelo! Levántate…', 'bad'); }
  hurt(dmg, from) {
    this.shake = Math.min(1, this.shake + dmg / 18); this.hurtFlash = Math.min(1, this.hurtFlash + dmg / 20); this.combatT = 6;
    if (from) { const a = Math.atan2(from.pos[0] - this.pos[0], -(from.pos[2] - this.pos[2])) - this.yaw; this.game.ui.hitDir(a); }
  }
  outOfBreath() { this.game.ui.flash('Sin resistencia', 'bad'); this.spont('tired'); this.game.audio.breath(1.3); }
  camera() {
    const k = smooth(Math.min(1, this.downBlend || 0));
    const b = Math.sin(this.bob * 2) * 0.035 * Math.min(1, this.h.speed / 3), bx = Math.cos(this.bob) * 0.02 * Math.min(1, this.h.speed / 3);
    const r = [Math.cos(this.yaw), Math.sin(this.yaw)];
    let eye = [this.pos[0] + r[0] * bx, this.pos[1] + this.eyeHeight + b, this.pos[2] + r[1] * bx];
    // al caer: transición suave desde los ojos hasta la cabeza del cuerpo en el suelo
    if (k > 0.001) { const hp = this.h.headPos; eye = [lerp(eye[0], hp[0], k), lerp(eye[1], Math.max(hp[1] + 0.06, this.pos[1] + 0.18), k), lerp(eye[2], hp[2], k)]; }
    const sh = this.shake * this.shake * 0.08, t = this.game.time;
    return { pos: eye, yaw: this.yaw + Math.sin(t * 37) * sh, pitch: lerp(this.pitch, 0.55, k) + Math.sin(t * 41) * sh, roll: this.camRoll + k * 0.35, fov: 1.2 + this.fovKick + (this.sprinting ? 0.06 : 0) };
  }
  // ---------- brazos en primera persona ----------
  vmStart(kind, side) {
    const sp = this.stats.speed * (this.sta > 10 ? 1 : 0.75);
    const W = { jab: 0.06, cross: 0.09, hook: 0.1, uppercut: 0.12, push: 0.12 }[kind] / sp, S = { jab: 0.08, cross: 0.1, hook: 0.12, uppercut: 0.12, push: 0.1 }[kind] / sp;
    const R = { jab: 0.16, cross: 0.2, hook: 0.24, uppercut: 0.26, push: 0.28 }[kind] / sp;
    this.vm.act = { kind, side, t: 0, W, S, H: 0.05 / sp, R, onHit: this.pendingHit, fired: false }; this.pendingHit = null;
  }
  vmUpdate(dt, fighting) {
    const vm = this.vm; vm.guardW = damp(vm.guardW, fighting ? 1 : 0, 8, dt);
    const g = vm.guardW, blk = this.blocking ? 1 : 0, t = this.game.time, sway = Math.sin(t * 2) * 0.008;
    const relaxed = { L: [-0.26, -0.66, 0.32], R: [0.26, -0.68, 0.32] }, guard = { L: [-0.165 + blk * 0.07, -0.175 + blk * 0.08, 0.44 - blk * 0.1], R: [0.19 - blk * 0.07, -0.2 + blk * 0.08, 0.41 - blk * 0.1] };
    const walk = Math.sin(this.bob) * 0.02 * Math.min(1, this.h.speed / 2);
    for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1; for (let i = 0; i < 3; i++) vm[s][i] = lerp(relaxed[s][i], guard[s][i], g); vm[s][1] += sway * sg + walk * sg; vm[s][0] += Math.cos(t * 5.5) * 0.006 * g; }
    const a = vm.act;
    if (a) {
      a.t += dt; const { W, S, H, R } = a; let k;
      if (!a.fired && a.t >= W + S * 0.7) { a.fired = true; a.onHit && a.onHit(); }
      if (a.t < W) k = -0.3 * smooth(a.t / W); else if (a.t < W + S) k = -0.3 + 1.3 * (1 - (1 - (a.t - W) / S) ** 3); else if (a.t < W + S + H) k = 1; else k = 1 - smooth(Math.min(1, (a.t - W - S - H) / R));
      const s = a.side, sg = s === 'L' ? -1 : 1, P = vm[s], kp = Math.max(0, k);
      if (a.kind === 'jab' || a.kind === 'cross') { P[0] = lerp(P[0], sg * 0.04, kp); P[1] = lerp(P[1], -0.08, kp); P[2] = lerp(P[2], 0.82, kp) + Math.min(0, k) * 0.2; }
      else if (a.kind === 'hook') { const arc = kp * Math.PI * 0.6; P[0] = sg * (0.42 * Math.cos(arc) - 0.05); P[1] = lerp(P[1], -0.06, kp); P[2] = lerp(P[2], 0.4 + 0.25 * Math.sin(arc), Math.min(1, kp * 1.5)); }
      else if (a.kind === 'uppercut') { P[0] = lerp(P[0], sg * 0.05, kp); P[1] = lerp(P[1] - 0.25 * Math.max(0, -k) * 3, 0.02, kp); P[2] = lerp(P[2], 0.66, kp); }
      else if (a.kind === 'push') { for (const q of ['L', 'R']) { const qq = vm[q]; qq[0] = lerp(qq[0], (q === 'L' ? -1 : 1) * 0.17, kp); qq[1] = lerp(qq[1], -0.12, kp); qq[2] = lerp(qq[2], 0.78, kp); } }
      if (a.t > W + S + H + R) vm.act = null;
    }
    // esquiva: los brazos se inclinan con la cámara
    if (this.dodge > 0) for (const s of ['L', 'R']) vm[s][1] -= 0.04;
  }
  drawViewmodel(r, U) {
    if (this.h.down || this.game.cinematic || (this.downBlend || 0) > 0.25) return;
    const c = this.camera(), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    const F = [sy * cp, sp, -cy * cp], R = [cy, 0, sy], Up = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    const W = (v) => [c.pos[0] + R[0] * v[0] + Up[0] * v[1] + F[0] * v[2], c.pos[1] + R[1] * v[0] + Up[1] * v[1] + F[1] * v[2], c.pos[2] + R[2] * v[0] + Up[2] * v[1] + F[2] * v[2]];
    const L = this.look, TL = L.topLayer ?? -1, sleeveC = TL >= 100 ? (L.clothTint || [1, 1, 1]) : L.shirt;
    const wrap = L.hands === 'wrap', glove = L.hands === 'glove', handC = glove ? (L.gloveColor || [0.1, 0.1, 0.12]) : L.skin, wrapC = [0.92, 0.9, 0.85];
    const knC = glove ? handC : L.skin.map((v) => v * 0.93);
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? -1 : 1, hand = this.vm[s], a = this.vm.act, punching = a && (a.side === s || a.kind === 'push');
      // extensión del golpe (0 = guardia, 1 = brazo estirado)
      const ext = Math.max(0, Math.min(1, (hand[2] - 0.44) / 0.36));
      const elbow = [hand[0] + sg * lerp(0.075, 0.03, ext), hand[1] - lerp(0.22, 0.1, ext), hand[2] - lerp(0.16, 0.4, ext)];
      const hw = W(hand), ew = W(elbow);
      // base del puño: f = hacia donde apuntan los nudillos (arriba-delante en guardia, delante al golpear)
      let f = [F[0] + Up[0] * 0.55 * (1 - ext), F[1] + Up[1] * 0.55 * (1 - ext), F[2] + Up[2] * 0.55 * (1 - ext)]; const fl = Math.hypot(...f); f = f.map((v) => v / fl);
      let x = cross(Up, f); const xl = Math.hypot(...x) || 1; x = x.map((v) => v / xl); const u = cross(f, x);
      const P = (ox, oy, oz) => [hw[0] + x[0] * ox + u[0] * oy + f[0] * oz, hw[1] + x[1] * ox + u[1] * oy + f[1] * oz, hw[2] + x[2] * ox + u[2] * oy + f[2] * oz];
      const box = (cx, cy2, cz, sx, sy2, sz, col, mesh = U.box) => { const C = P(cx, cy2, cz); r.drawViewmodel(mesh, new Float32Array([x[0] * sx, x[1] * sx, x[2] * sx, 0, u[0] * sy2, u[1] * sy2, u[2] * sy2, 0, f[0] * sz, f[1] * sz, f[2] * sz, 0, C[0], C[1], C[2], 1]), col); };
      const inner = -sg, longSleeve = L.sleeves !== 'short' && L.sleeves !== 'none';
      const body = wrap ? [0.86, 0.84, 0.79] : handC, skin = glove ? handC : L.skin;
      // antebrazo: piel junto a la muñeca, manga hacia el codo
      const wristW = P(0, -0.004, -0.07);
      r.drawViewmodel(U.sphere, seg(wristW, lerp3(wristW, ew, 0.6), 0.036), wrap || glove ? body : skin);
      r.drawViewmodel(U.sphere, seg(lerp3(wristW, ew, longSleeve ? 0.35 : 0.5), lerp3(wristW, ew, 1.15), longSleeve ? 0.052 : 0.042), longSleeve ? sleeveC : skin, longSleeve ? TL : -1);
      // mano cerrada
      box(0, 0.0, 0.0, 0.041, 0.022, 0.044, body, U.sphere);                // dorso (vendado)
      box(0, 0.0, -0.005, 0.039, 0.02, 0.036, body);
      box(0, -0.016, 0.034, 0.039, 0.024, 0.02, skin, U.sphere);            // dedos cerrados
      for (let i = 0; i < 4; i++) box((i - 1.5) * 0.02, 0.008, 0.043 - Math.abs(i - 1.5) * 0.003, 0.0115, 0.012, 0.011, body, U.sphere); // nudillos
      box(inner * 0.034, -0.02, 0.012, 0.012, 0.012, 0.027, skin, U.sphere); // pulgar
      if (wrap || glove) box(0, -0.002, -0.058, 0.033, 0.025, 0.028, body, U.sphere); // muñeca vendada
      if (punching && a.kind !== 'push') { /* nada extra: el movimiento lo da vmUpdate */ }
    }
  }
  // ---------- comentarios espontáneos de Salex ----------
  spont(group, force = false) {
    const now = this.game.time, last = this.lastBark[group] || -99;
    if (!force && now - last < 40) return; if (now - (this.lastAny || -99) < 6) return;
    const arr = SALEX_BARKS[group], prev = this.lastIdx?.[group]; let i; do { i = (Math.random() * arr.length) | 0; } while (arr.length > 1 && i === prev);
    this.lastIdx = { ...(this.lastIdx || {}), [group]: i }; this.lastBark[group] = now; this.lastAny = now;
    const d = this.game.audio.speak('salex', arr[i], { lineId: barkId(group, i) }); this.game.ui.subtitle('Salex', arr[i], d + 0.8, 'salex');
  }
  spontaneous(dt) {
    if (this.game.mode !== 'playing' || this.game.dialogueActive) return;
    this.barkT -= dt; const g = this.game;
    if (this.barkT <= 0) { this.barkT = rand(35, 70); if (this.h.speed > 0.5 && !g.world.interiorAt(this.pos[0], this.pos[2]) && Math.random() < 0.6) this.spont('walk'); }
    if (g.time_.weather.rain > 0.5 && !this.rainSaid) { this.rainSaid = true; this.spont('rain', true); } if (g.time_.weather.rain < 0.1) this.rainSaid = false;
    const z = g.nearestZombie(this.pos, 14); if (z && !this.zSeen) { this.zSeen = true; if (Math.random() < 0.6) this.spont('zombie'); } if (!z) this.zSeen = false;
    const home = g.world.interiorAt(this.pos[0], this.pos[2])?.id === 'casa'; if (home && !this.wasHome && g.time > 20) this.spont('home'); this.wasHome = home;
  }
}

const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add3 = (a, d, s) => [a[0] + d[0] * s, a[1] + d[1] * s, a[2] + d[2] * s];
// elipsoide que une dos puntos (para brazos en primera persona)
function seg(a, b, rad) {
  const y = [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2], c = [a[0] + y[0], a[1] + y[1], a[2] + y[2]];
  const l = Math.hypot(...y) || 1e-4, yn = y.map((v) => v / l);
  let x = [yn[1] * 0 - yn[2] * 1, yn[2] * 0 - yn[0] * 0, yn[0] * 1 - yn[1] * 0]; // cruz con (0,1,0)… alternativa abajo
  if (Math.hypot(...x) < 0.1) x = [1, 0, 0]; const xl = Math.hypot(...x); x = x.map((v) => v / xl);
  const z = [yn[1] * x[2] - yn[2] * x[1], yn[2] * x[0] - yn[0] * x[2], yn[0] * x[1] - yn[1] * x[0]];
  return new Float32Array([x[0] * rad, x[1] * rad, x[2] * rad, 0, y[0], y[1], y[2], 0, z[0] * rad, z[1] * rad, z[2] * rad, 0, c[0], c[1], c[2], 1]);
}
