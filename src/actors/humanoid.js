// Personaje estilo Mii (cabeza grande, formas redondeadas) con esqueleto jerárquico y
// animación procedural por capas: locomoción, posturas, acciones, reacciones con muelles y caída tipo ragdoll.
import { clamp, lerp, smooth, damp, TAU } from '../engine/math.js';

const JOINTS = ['hips', 'spine', 'head', 'shL', 'elL', 'shR', 'elR', 'hipL', 'kneeL', 'hipR', 'kneeR'];
const zeroPose = () => { const p = {}; for (const j of JOINTS) p[j] = [0, 0, 0]; p.rootY = 0; p.rootX = 0; p.rootZ = 0; return p; };
function lerpPose(a, b, t, out = zeroPose()) { for (const j of JOINTS) for (let k = 0; k < 3; k++) out[j][k] = lerp(a[j][k], b[j][k], t); out.rootY = lerp(a.rootY, b.rootY, t); out.rootX = lerp(a.rootX, b.rootX, t); out.rootZ = lerp(a.rootZ, b.rootZ, t); return out; }
function addTo(p, j, x = 0, y = 0, z = 0) { p[j][0] += x; p[j][1] += y; p[j][2] += z; }
const easeOut = (t) => 1 - (1 - t) ** 3;

// matriz local = T(o) * Ry * Rx * Rz, multiplicada por el padre (sin reservar memoria)
function joint(out, P, ox, oy, oz, rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const r00 = cy * cz + sy * sx * sz, r01 = -cy * sz + sy * sx * cz, r02 = sy * cx;
  const r10 = cx * sz, r11 = cx * cz, r12 = -sx;
  const r20 = -sy * cz + cy * sx * sz, r21 = sy * sz + cy * sx * cz, r22 = cy * cx;
  const L = [r00, r10, r20, 0, r01, r11, r21, 0, r02, r12, r22, 0, ox, oy, oz, 1];
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[c * 4 + r] = P[r] * L[c * 4] + P[4 + r] * L[c * 4 + 1] + P[8 + r] * L[c * 4 + 2] + P[12 + r] * L[c * 4 + 3];
  return out;
}
function part(out, J, ox, oy, oz, sx, sy, sz, rx = 0) { joint(out, J, ox, oy, oz, rx, 0, 0); for (let i = 0; i < 4; i++) { out[i] *= sx; out[4 + i] *= sy; out[8 + i] *= sz; } return out; }
const pt = (M, x = 0, y = 0, z = 0) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];

export class Humanoid {
  constructor(look) {
    this.look = look; this.s = look.height || 1; this.w = look.width || 1;
    this.pos = [0, 0, 0]; this.yaw = 0;
    this.pose = zeroPose(); this.target = zeroPose(); this.tmp = zeroPose();
    this.phase = Math.random() * TAU; this.speed = 0; this.stance = 'relaxed'; this.stanceT = 0; this.time = Math.random() * 100;
    this.action = null; this.springs = { spine: [0, 0, 0, 0], head: [0, 0, 0, 0] }; // [ángulo x, vel x, ángulo z, vel z]
    this.fall = null; this.talking = 0; this.blink = 0; this.expression = 'neutral';
    this.M = {}; for (const j of ['root', ...JOINTS, 'handL', 'handR', 'footL', 'footR']) this.M[j] = new Float32Array(16);
    this.tmpM = new Float32Array(16); this.hand = { L: [0, 0, 0], R: [0, 0, 0] }; this.headPos = [0, 1.6, 0];
    this.hideHead = false; this.hideArms = false; this.visible = true; this.stepCb = null; this.lastStep = 0;
  }
  // ---------- acciones ----------
  play(type, opts = {}) { this.action = { type, t: 0, ...ACTIONS[type](opts, this), opts }; return this.action; }
  get busy() { return !!this.action && !this.action.interruptible; }
  hitReact(dirX, dirZ, power = 1) { // dirección del golpe en espacio local aproximado
    this.springs.spine[1] += -dirZ * 7 * power; this.springs.spine[3] += dirX * 6 * power;
    this.springs.head[1] += -dirZ * 14 * power + (Math.random() - 0.5) * 4; this.springs.head[3] += dirX * 12 * power;
  }
  startFall(backward = true, power = 1, ragdoll = true) {
    this.fall = { a: 0, v: (backward ? 1 : -1) * (1.2 + power * 1.8), dir: backward ? 1 : -1, ground: false, t: 0, limp: ragdoll, flail: [Math.random() * 6, Math.random() * 6, Math.random() * 6, Math.random() * 6], getUp: 0 };
    this.action = null;
  }
  getUp() { if (this.fall) this.fall.getUp = 0.001; }
  get down() { return !!this.fall; }

  update(dt) {
    this.time += dt; const p = this.target, s = this.speed, t = this.time;
    // 1) postura base
    const st = STANCES[this.stance] || STANCES.relaxed; this.stanceT += dt;
    for (const j of JOINTS) p[j][0] = p[j][1] = p[j][2] = 0; p.rootY = p.rootX = p.rootZ = 0;
    st(p, t, this);
    // 2) locomoción
    if (s > 0.05 && !['sit', 'cards', 'lie', 'count'].includes(this.stance)) {
      const run = clamp((s - 2) / 3, 0, 1), walkAmp = clamp(s / 1.6, 0, 1);
      this.phase += dt * (s * (run > 0 ? 2.5 : 3.6) + 1.2) / this.s;
      const ph = this.phase, sw = Math.sin(ph), cw = Math.cos(ph);
      const legA = lerp(0.42, 0.85, run) * walkAmp, guard = this.stance === 'guard' || this.stance === 'zombie';
      addTo(p, 'hipL', sw * legA); addTo(p, 'hipR', -sw * legA);
      addTo(p, 'kneeL', -Math.max(0, -cw) * lerp(0.8, 1.6, run) * walkAmp - 0.1); addTo(p, 'kneeR', -Math.max(0, cw) * lerp(0.8, 1.6, run) * walkAmp - 0.1);
      if (!guard) { addTo(p, 'shL', -sw * lerp(0.35, 0.9, run) * walkAmp); addTo(p, 'shR', sw * lerp(0.35, 0.9, run) * walkAmp); addTo(p, 'elL', lerp(0.2, 1.5, run)); addTo(p, 'elR', lerp(0.2, 1.5, run)); }
      p.rootY += -Math.abs(Math.cos(ph)) * lerp(0.035, 0.08, run) * walkAmp + 0.02;
      addTo(p, 'spine', -lerp(0.05, 0.28, run), sw * 0.12 * walkAmp); addTo(p, 'hips', 0, -sw * 0.15 * walkAmp, 0);
      addTo(p, 'head', lerp(0.02, 0.18, run));
      const stepPhase = Math.floor(ph / Math.PI); if (stepPhase !== this.lastStep) { this.lastStep = stepPhase; this.stepCb && this.stepCb(run); }
    }
    // 3) acción superpuesta
    if (this.action) {
      const a = this.action; a.t += dt;
      const w = a.blendIn ? clamp(a.t / a.blendIn, 0, 1) * clamp((a.dur - a.t) / (a.blendOut || 0.12), 0, 1) : 1;
      lerpPose(p, a.pose(this.tmp, a.t, p), w, p);
      if (a.events) for (const ev of a.events) if (!ev.done && a.t >= ev.t) { ev.done = true; ev.fn && ev.fn(); }
      if (a.t >= a.dur) { this.action = null; a.onEnd && a.onEnd(); }
    }
    // 4) muelles de impacto (cabeza y torso)
    for (const k of ['spine', 'head']) { const sp = this.springs[k]; const kk = k === 'head' ? 140 : 90, dd = k === 'head' ? 9 : 11; sp[1] += (-kk * sp[0] - dd * sp[1]) * dt; sp[0] += sp[1] * dt; sp[3] += (-kk * sp[2] - dd * sp[3]) * dt; sp[2] += sp[3] * dt; addTo(p, k, sp[0], 0, sp[2]); }
    // 5) caída (ragdoll ligero): péndulo sobre los pies con rebote y extremidades flácidas
    let fallA = 0;
    if (this.fall) {
      const f = this.fall; f.t += dt;
      if (f.getUp > 0) {
        f.getUp += dt; const u = clamp(f.getUp / 1.1, 0, 1); f.a = lerp(f.a, 0, smooth(u) * 0.25 + (u > 0.95 ? 1 : 0));
        if (u >= 1) { this.fall = null; }
        else { const k = 1 - smooth(u); addTo(p, 'kneeL', -1.6 * Math.sin(u * Math.PI)); addTo(p, 'kneeR', -1.4 * Math.sin(u * Math.PI)); addTo(p, 'hipL', 1.2 * Math.sin(u * Math.PI)); addTo(p, 'hipR', 1.0 * Math.sin(u * Math.PI)); addTo(p, 'shL', 0.6 * k); addTo(p, 'shR', 0.6 * k); }
      } else if (!f.ground || Math.abs(f.v) > 0.05) {
        const g = 9.8 / 1.05; f.v += Math.sin(Math.max(0.08, Math.abs(f.a))) * g * dt * f.dir; f.a += f.v * dt;
        if (Math.abs(f.a) >= 1.48) { f.a = 1.48 * f.dir; if (Math.abs(f.v) > 1.2) { f.v = -f.v * 0.28; this.onImpact && this.onImpact(); } else f.v = 0; f.ground = true; }
      }
      fallA = this.fall ? this.fall.a : 0;
      if (this.fall && this.fall.limp && !this.fall.getUp) { // brazos y piernas sueltos
        const fl = this.fall.flail, e = Math.exp(-this.fall.t * 3);
        for (const j of JOINTS) p[j][0] = p[j][1] = p[j][2] = 0;
        addTo(p, 'shL', -0.4 * this.fall.dir + Math.sin(t * 9 + fl[0]) * e, 0, -0.9 - e * 0.4); addTo(p, 'shR', -0.4 * this.fall.dir + Math.sin(t * 8 + fl[1]) * e, 0, 0.9 + e * 0.4);
        addTo(p, 'elL', 0.5 + e); addTo(p, 'elR', 0.3 + e); addTo(p, 'hipL', 0.25 + Math.sin(t * 7 + fl[2]) * e * 0.5, 0, -0.15); addTo(p, 'hipR', 0.05, 0, 0.2);
        addTo(p, 'kneeL', -0.5); addTo(p, 'kneeR', -0.15); addTo(p, 'head', 0.35 * this.fall.dir, 0.6, 0); p.rootY = 0;
      }
    }
    // 6) amortiguación hacia el objetivo (da peso y continuidad)
    const k = this.action && this.action.snap ? 60 : this.fall ? 18 : 14;
    for (const j of JOINTS) for (let i = 0; i < 3; i++) this.pose[j][i] = damp(this.pose[j][i], p[j][i], k, dt);
    this.pose.rootY = damp(this.pose.rootY, p.rootY, 14, dt); this.pose.rootX = damp(this.pose.rootX, p.rootX, 14, dt); this.pose.rootZ = damp(this.pose.rootZ, p.rootZ, 14, dt);
    this.fallAngle = fallA;
    // expresión: parpadeo y boca al hablar
    this.blink -= dt; if (this.blink < -0.12) this.blink = 2 + Math.random() * 4;
    this.talking = Math.max(0, this.talking - dt);
    this.computeMatrices();
  }
  computeMatrices() {
    const s = this.s, w = this.w, P = this.pose, M = this.M;
    M.root.fill(0); const cy = Math.cos(-this.yaw), sy = Math.sin(-this.yaw);
    M.root[0] = cy; M.root[2] = -sy; M.root[5] = 1; M.root[8] = sy; M.root[10] = cy; M.root[15] = 1; M.root[12] = this.pos[0]; M.root[13] = this.pos[1]; M.root[14] = this.pos[2];
    // la caída rota todo el cuerpo alrededor de los pies
    const fa = this.fallAngle || 0;
    joint(this.tmpM, M.root, P.rootX, 0, P.rootZ, fa, 0, 0);
    const hipH = 0.94 * s + P.rootY + (Math.abs(fa) > 1 ? -0.08 : 0);
    joint(M.hips, this.tmpM, 0, hipH, 0, P.hips[0], P.hips[1], P.hips[2]);
    joint(M.spine, M.hips, 0, 0.08 * s, 0, P.spine[0], P.spine[1], P.spine[2]);
    joint(M.head, M.spine, 0, 0.56 * s, 0, P.head[0], P.head[1], P.head[2]);
    joint(M.shL, M.spine, -0.21 * w, 0.44 * s, 0, P.shL[0], P.shL[1], P.shL[2]);
    joint(M.elL, M.shL, 0, -0.27 * s, 0, P.elL[0], P.elL[1], P.elL[2]);
    joint(M.handL, M.elL, 0, -0.26 * s, 0, 0, 0, 0);
    joint(M.shR, M.spine, 0.21 * w, 0.44 * s, 0, P.shR[0], P.shR[1], P.shR[2]);
    joint(M.elR, M.shR, 0, -0.27 * s, 0, P.elR[0], P.elR[1], P.elR[2]);
    joint(M.handR, M.elR, 0, -0.26 * s, 0, 0, 0, 0);
    joint(M.hipL, M.hips, -0.1 * w, -0.04 * s, 0, P.hipL[0], P.hipL[1], P.hipL[2]);
    joint(M.kneeL, M.hipL, 0, -0.42 * s, 0, P.kneeL[0], P.kneeL[1], P.kneeL[2]);
    joint(M.footL, M.kneeL, 0, -0.42 * s, 0, -P.kneeL[0] - P.hipL[0], 0, 0);
    joint(M.hipR, M.hips, 0.1 * w, -0.04 * s, 0, P.hipR[0], P.hipR[1], P.hipR[2]);
    joint(M.kneeR, M.hipR, 0, -0.42 * s, 0, P.kneeR[0], P.kneeR[1], P.kneeR[2]);
    joint(M.footR, M.kneeR, 0, -0.42 * s, 0, -P.kneeR[0] - P.hipR[0], 0, 0);
    const hL = pt(M.handL), hR = pt(M.handR); this.hand.L = hL; this.hand.R = hR;
    this.headPos = pt(M.head, 0, 0.17 * s, 0); this.chestPos = pt(M.spine, 0, 0.32 * s, 0);
  }
  // ---------- dibujo ----------
  // lod: 0 = completo, 1 = sin detalles faciales finos, 2 = siluetas (lejos)
  draw(r, U, lod = 0) {
    if (!this.visible) return;
    const L = this.look, M = this.M, s = this.s, w = this.w, o = this.tmpM, shadow = lod < 2;
    this.lod = lod;
    const D = (mesh, m, c, em = 0) => r.draw(mesh, m.slice(), c, em, shadow);
    const sp = U.sphere, lo = U.lowSphere, bx = U.box;
    // torso: tronco + pecho (forma de píldora)
    D(sp, part(o, M.hips, 0, 0.02, 0, 0.17 * w, 0.13 * s, 0.12 * w), L.pants);
    D(sp, part(o, M.spine, 0, 0.2 * s, 0, 0.18 * w, 0.22 * s, 0.13 * w), L.shirt);
    D(sp, part(o, M.spine, 0, 0.36 * s, 0, 0.215 * w, 0.14 * s, 0.14 * w), L.shirt);
    if (L.hood && lod < 2) D(lo, part(o, M.spine, 0, 0.48 * s, 0.07, 0.13 * w, 0.07, 0.07), L.shirt.map((c) => c * 0.85));
    if (L.chain && lod < 2) D(lo, part(o, M.spine, 0, 0.42 * s, -0.12 * w, 0.07 * w, 0.06, 0.02), [0.95, 0.78, 0.25], 0.08);
    if (L.apron) D(bx, part(o, M.spine, 0, 0.36 * s, -0.11 * w, 0.3 * w, 0.55 * s, 0.03), L.apron);
    if (!this.hideHead) this.drawHead(r, U, D);
    // brazos
    if (!this.hideArms) for (const side of ['L', 'R']) {
      const sh = M['sh' + side], el = M['el' + side], hd = M['hand' + side];
      if (lod < 2) D(sp, part(o, sh, 0, 0, 0, 0.085 * w, 0.08, 0.085 * w), L.shirt);
      D(sp, part(o, sh, 0, -0.135 * s, 0, 0.07 * w, 0.15 * s, 0.07 * w), L.sleeves === 'short' ? L.skin : L.shirt);
      D(sp, part(o, el, 0, -0.13 * s, 0, 0.06 * w, 0.14 * s, 0.06 * w), L.sleeves === 'long' ? L.shirt : L.skin);
      const handC = L.hands === 'glove' ? L.gloveColor || [0.75, 0.1, 0.1] : L.hands === 'wrap' ? [0.92, 0.9, 0.85] : L.skin;
      const hs = L.hands === 'glove' ? 0.085 : 0.062;
      D(sp, part(o, hd, 0, -0.03, 0, hs * w, hs * 1.05, hs * 1.1 * w), handC);
      if (L.holding && side === 'R') D(U.cyl, part(o, hd, 0, -0.06, -0.03, 0.065, 0.12, 0.065), L.holding);
    }
    // piernas
    for (const side of ['L', 'R']) {
      D(sp, part(o, M['hip' + side], 0, -0.2 * s, 0, 0.085 * w, 0.23 * s, 0.085 * w), L.pants);
      D(sp, part(o, M['knee' + side], 0, -0.2 * s, 0, 0.072 * w, 0.22 * s, 0.072 * w), L.shorts ? L.skin : L.pants);
      if (lod < 2) D(sp, part(o, M['foot' + side], 0, -0.02, -0.05, 0.075 * w, 0.055, 0.13), L.shoes);
    }
  }
  drawHead(r, U, D) {
    const L = this.look, H = this.M.head, s = this.s, o = this.tmpM, sp = U.sphere, lo = U.lowSphere, bx = U.box;
    const hr = 0.16 * (L.headScale || 1);
    D(U.cyl, part(o, H, 0, 0.02, 0, 0.09, 0.08, 0.09), L.skin);
    const hy = 0.17 * s; // centro de la cabeza
    D(sp, part(o, H, 0, hy, 0, hr, hr * 1.12, hr * 1.02), L.skin);
    if (this.lod >= 2) { this.drawHair(H, hy, hr, D, U); return; }
    D(lo, part(o, H, -hr * 0.98, hy, 0.01, 0.028, 0.05, 0.035), L.skin); D(lo, part(o, H, hr * 0.98, hy, 0.01, 0.028, 0.05, 0.035), L.skin);
    // ojos (cerrados si KO o parpadeo)
    const closed = (this.fall && this.fall.ground) || this.blink < 0 || this.expression === 'ko';
    const ey = hy + 0.02, ez = -hr * 0.9, es = L.eyeSize || 1, zombie = L.zombie;
    for (const sx of [-1, 1]) {
      if (!closed) {
        if (!zombie) D(lo, part(o, H, sx * 0.055, ey, ez + 0.006, 0.03 * es, 0.036 * es, 0.012), [0.97, 0.97, 0.95]);
        D(lo, part(o, H, sx * 0.055, ey, ez - 0.002, 0.017 * es, 0.022 * es, 0.012), zombie ? [0.85, 0.9, 0.4] : [0.08, 0.06, 0.05], zombie ? 0.8 : 0);
      } else D(bx, part(o, H, sx * 0.055, ey, ez, 0.045, 0.006, 0.01), [0.1, 0.08, 0.07]);
      const angry = this.expression === 'angry' ? 0.35 * sx : this.expression === 'sad' ? -0.3 * sx : 0;
      joint(o, H, sx * 0.055, ey + 0.055 * es, ez - 0.004, 0, 0, angry); for (let i = 0; i < 4; i++) { o[i] *= 0.055; o[4 + i] *= 0.012 * (L.brow || 1); o[8 + i] *= 0.012; }
      D(bx, o, L.hair.color);
    }
    if (this.lod < 1) D(lo, part(o, H, 0, hy - 0.025, -hr * 1.0, 0.018, 0.026, 0.02), L.skin.map((c) => c * 0.92)); // nariz
    const mouthOpen = this.talking > 0 ? 0.008 + Math.abs(Math.sin(this.time * 22)) * 0.022 : this.expression === 'angry' ? 0.006 : 0.004;
    D(bx, part(o, H, 0, hy - 0.075, -hr * 0.88, this.expression === 'smile' ? 0.06 : 0.045, mouthOpen * 2, 0.012), [0.35, 0.1, 0.1]);
    if (L.beard) D(sp, part(o, H, 0, hy - 0.08, -0.02, hr * 0.95, hr * 0.55, hr * 0.9), L.beard);
    if (L.zombie) for (let i = 0; i < 3; i++) D(lo, part(o, H, (i - 1) * 0.06, hy + 0.06 - i * 0.05, -hr * 0.7, 0.035, 0.025, 0.06), [0.4, 0.08, 0.06]);
    this.drawHair(H, hy, hr, D, U);
  }
  drawHair(H, hy, hr, D, U) {
    const L = this.look, c = L.hair.color, o = this.tmpM, sp = U.sphere, lo = U.lowSphere;
    switch (L.hair.style) {
      case 'short': D(sp, part(o, H, 0, hy + 0.035, 0.012, hr * 1.04, hr * 0.92, hr * 1.04), c); break;
      case 'fade': D(sp, part(o, H, 0, hy + 0.06, 0.0, hr * 1.02, hr * 0.8, hr * 1.02), c); D(sp, part(o, H, 0, hy + 0.11, -0.02, hr * 0.85, hr * 0.5, hr * 0.85), c); break;
      case 'buzz': D(sp, part(o, H, 0, hy + 0.02, 0.008, hr * 1.015, hr * 1.06, hr * 1.015), c); break;
      case 'mohawk': D(sp, part(o, H, 0, hy + 0.02, 0.008, hr * 1.01, hr * 1.04, hr * 1.01), c.map((v) => v * 0.5)); D(sp, part(o, H, 0, hy + 0.12, 0.02, 0.035, hr * 0.7, hr * 0.95), c); break;
      case 'curly': if (L.cap) { for (const sx of [-1, 1]) D(lo, part(o, H, sx * hr * 0.92, hy - 0.01, 0.03, 0.045, 0.07, 0.06), c); break; } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; D(lo, part(o, H, Math.cos(a) * hr * 0.7, hy + 0.09 + Math.sin(i * 2) * 0.02, Math.sin(a) * hr * 0.7 + 0.02, 0.07, 0.065, 0.07), c); } D(sp, part(o, H, 0, hy + 0.08, 0.01, hr * 0.9, hr * 0.7, hr * 0.9), c); break;
      case 'long': D(sp, part(o, H, 0, hy + 0.035, 0.015, hr * 1.06, hr * 0.95, hr * 1.06), c); D(sp, part(o, H, 0, hy - 0.08, 0.07, hr * 1.0, hr * 1.1, hr * 0.6), c); break;
      case 'bun': D(sp, part(o, H, 0, hy + 0.035, 0.012, hr * 1.04, hr * 0.92, hr * 1.04), c); D(lo, part(o, H, 0, hy + 0.15, 0.08, 0.07, 0.07, 0.07), c); break;
      case 'bald': break;
      case 'grey': D(sp, part(o, H, 0, hy - 0.01, 0.04, hr * 1.04, hr * 0.7, hr * 0.95), c); break;
      default: break;
    }
    if (L.cap) { D(sp, part(o, H, 0, hy + 0.06, 0, hr * 1.07, hr * 0.75, hr * 1.07), L.cap); joint(o, H, 0, hy + 0.06, (L.capBack ? 1 : -1) * hr * 1.05, 0, 0, 0); for (let i = 0; i < 4; i++) { o[i] *= hr * 0.95; o[4 + i] *= 0.015; o[8 + i] *= hr * 0.8; } D(U.box, o, L.cap.map((v) => v * 0.8)); }
    if (L.beanie) D(sp, part(o, H, 0, hy + 0.07, 0.005, hr * 1.08, hr * 0.8, hr * 1.08), L.beanie);
  }
  // Para la vista en primera persona: transformaciones de manos
  get eye() { return pt(this.M.head, 0, 0.19 * this.s, -0.08); }
}

// ---------- posturas ----------
const STANCES = {
  relaxed(p, t) { const b = Math.sin(t * 1.6) * 0.015; addTo(p, 'spine', -0.02 + b); addTo(p, 'shL', 0.05, 0, -0.08); addTo(p, 'shR', 0.05, 0, 0.08); addTo(p, 'elL', 0.15); addTo(p, 'elR', 0.15); addTo(p, 'head', Math.sin(t * 0.3) * 0.05, Math.sin(t * 0.21) * 0.25); addTo(p, 'kneeL', -0.04); addTo(p, 'kneeR', -0.04); },
  guard(p, t, h) {
    const b = Math.sin(t * 5.5) * 0.02, bounce = Math.abs(Math.sin(t * 5.5)) * 0.025;
    addTo(p, 'spine', -0.1 + b, 0.28); addTo(p, 'hips', 0, 0.15); addTo(p, 'head', -0.12, -0.3);
    addTo(p, 'shL', 0.75, 0.25, 0.22); addTo(p, 'elL', 2.3); addTo(p, 'shR', 0.62, -0.1, -0.3); addTo(p, 'elR', 2.45);
    addTo(p, 'hipL', 0.3, 0, -0.08); addTo(p, 'kneeL', -0.45); addTo(p, 'hipR', -0.12, 0, 0.12); addTo(p, 'kneeR', -0.35);
    p.rootY -= 0.07 + bounce;
    if (h.blocking) { addTo(p, 'shL', 0.35, 0.1, 0.1); addTo(p, 'shR', 0.45, -0.2, -0.05); addTo(p, 'elL', 0.25); addTo(p, 'elR', 0.15); addTo(p, 'head', -0.2); addTo(p, 'spine', -0.1); }
  },
  sit(p, t) { addTo(p, 'hipL', 1.5); addTo(p, 'hipR', 1.5); addTo(p, 'kneeL', -1.5); addTo(p, 'kneeR', -1.5); p.rootY -= 0.47; p.rootZ += 0.15; addTo(p, 'spine', 0.08 + Math.sin(t * 1.2) * 0.01); addTo(p, 'shL', 0.3, 0, -0.1); addTo(p, 'shR', 0.3, 0, 0.1); addTo(p, 'elL', 0.8); addTo(p, 'elR', 0.8); addTo(p, 'head', Math.sin(t * 0.4) * 0.08, Math.sin(t * 0.25) * 0.3); },
  cards(p, t) { STANCES.sit(p, t); addTo(p, 'shL', 0.6, 0.3); addTo(p, 'shR', 0.5 + Math.max(0, Math.sin(t * 0.9)) * 0.5, -0.3); addTo(p, 'elL', 0.7); addTo(p, 'elR', 0.6); addTo(p, 'spine', -0.18); addTo(p, 'head', -0.3); },
  count(p, t) { STANCES.sit(p, t); addTo(p, 'shL', 0.6, 0.2); addTo(p, 'shR', 0.6 + Math.abs(Math.sin(t * 3)) * 0.25, -0.2); addTo(p, 'elL', 0.9); addTo(p, 'elR', 0.8); addTo(p, 'spine', -0.2); addTo(p, 'head', -0.4); },
  smoke(p, t) { STANCES.relaxed(p, t); const c = (t % 7) / 7, up = c < 0.25 ? smooth(c / 0.25) : c < 0.45 ? 1 : c < 0.6 ? 1 - smooth((c - 0.45) / 0.15) : 0; addTo(p, 'shR', 0.4 + up * 0.5, -0.3 * up, 0.1); addTo(p, 'elR', 0.6 + up * 1.8); addTo(p, 'shL', 0.15, 0.2, 0.2); addTo(p, 'elL', 1.3); addTo(p, 'head', up * 0.15); },
  chat(p, t, h) { STANCES.relaxed(p, t); const g = Math.max(0, Math.sin(t * 2.3)) * (h.talking > 0 ? 1 : 0.35); addTo(p, 'shR', 0.3 + g * 0.6, -0.4 * g, 0.2 * g); addTo(p, 'elR', 0.7 + g * 0.6); addTo(p, 'shL', 0.15 + Math.max(0, Math.sin(t * 1.7 + 1)) * 0.3 * g); addTo(p, 'elL', 0.4); addTo(p, 'head', Math.sin(t * 2) * 0.06, Math.sin(t * 0.7) * 0.2); },
  argue(p, t) { STANCES.relaxed(p, t); const g = Math.abs(Math.sin(t * 3.4)); addTo(p, 'shR', 0.4 + g, -0.3, 0.35 * g); addTo(p, 'elR', 0.5 + g * 0.8); addTo(p, 'shL', 0.4 + Math.abs(Math.sin(t * 2.9 + 1)) * 0.9, 0.3, -0.4); addTo(p, 'elL', 0.8); addTo(p, 'spine', -0.08 * g, Math.sin(t * 1.5) * 0.15); addTo(p, 'head', -0.1 + Math.sin(t * 5) * 0.08); },
  train(p, t, h) { STANCES.guard(p, t, h); const k = t * 4.2, a = Math.max(0, Math.sin(k)) ** 3, b = Math.max(0, Math.sin(k + Math.PI)) ** 3; addTo(p, 'shL', a * 0.85, -a * 0.25); addTo(p, 'elL', -a * 2.2); addTo(p, 'shR', b * 0.95, b * 0.25); addTo(p, 'elR', -b * 2.3); addTo(p, 'spine', 0, (b - a) * 0.4); },
  cower(p, t) { addTo(p, 'spine', -0.5); addTo(p, 'head', -0.5); addTo(p, 'shL', 2.2, 0.4, 0.5); addTo(p, 'elL', 2.0); addTo(p, 'shR', 2.2, -0.4, -0.5); addTo(p, 'elR', 2.0); addTo(p, 'kneeL', -0.7); addTo(p, 'kneeR', -0.7); addTo(p, 'hipL', 0.5); addTo(p, 'hipR', 0.5); p.rootY -= 0.18 + Math.sin(t * 30) * 0.01; },
  zombie(p, t, h) { const s = Math.sin(t * 1.3 + h.phase); addTo(p, 'spine', -0.22 + s * 0.04, 0, 0.12 * s); addTo(p, 'head', -0.25, 0.2 * Math.sin(t * 0.7), 0.35); addTo(p, 'shL', 1.35 + Math.sin(t * 2.1) * 0.12, 0.1, 0.1); addTo(p, 'shR', 1.15 + Math.sin(t * 1.7 + 1) * 0.15, -0.1, -0.15); addTo(p, 'elL', 0.3); addTo(p, 'elR', 0.5); addTo(p, 'kneeL', -0.15); addTo(p, 'kneeR', -0.25); },
  lie(p) { p.rootY -= 0.82; p.rootZ += 0.5; addTo(p, 'hips', -1.5); addTo(p, 'hipL', 1.45); addTo(p, 'hipR', 1.55); addTo(p, 'shL', 0.4, 0, -1.2); addTo(p, 'shR', 2.6, 0, 0.3); addTo(p, 'head', 0.3, 0.8); },
  phone(p, t) { STANCES.relaxed(p, t); addTo(p, 'shR', 0.45, -0.6, 0.5); addTo(p, 'elR', 2.5); addTo(p, 'head', 0, 0, 0.15); },
  lean(p, t) { STANCES.relaxed(p, t); addTo(p, 'spine', 0.12); p.rootZ += 0.1; addTo(p, 'shL', 0.6, 0.7, 0.3); addTo(p, 'elL', 1.6); addTo(p, 'shR', 0.6, -0.7, -0.3); addTo(p, 'elR', 1.6); addTo(p, 'hipL', 0.25, 0, 0.15); addTo(p, 'kneeL', -0.3); },
  drink(p, t) { STANCES.lean(p, t); const c = (t % 6) / 6, up = c < 0.2 ? smooth(c / 0.2) : c < 0.4 ? 1 : c < 0.55 ? 1 - smooth((c - 0.4) / 0.15) : 0; p.shR[0] = 0.3 + up * 0.55; p.shR[1] = -0.3; p.shR[2] = 0.1; p.elR[0] = 1.2 + up * 1.2; addTo(p, 'head', up * 0.35); },
  wounded(p, t) { STANCES.relaxed(p, t); addTo(p, 'spine', -0.25); addTo(p, 'head', -0.3); addTo(p, 'shL', 0.4, 0, 0.3); addTo(p, 'elL', 1.5); p.rootY -= 0.05; },
  sitGround(p, t) { p.rootY -= 0.82; addTo(p, 'hipL', 1.4, 0, -0.2); addTo(p, 'hipR', 1.2, 0, 0.25); addTo(p, 'kneeL', -0.9); addTo(p, 'kneeR', -0.3); addTo(p, 'spine', 0.25); addTo(p, 'head', -0.25 + Math.sin(t) * 0.05, 0.2); addTo(p, 'shL', 0.2, 0, -0.3); addTo(p, 'shR', 0.5, 0, 0.2); addTo(p, 'elR', 1.2); },
};

// ---------- acciones (devuelven duración, función de pose y eventos) ----------
const ACTIONS = {
  // punch: side 'L'|'R', kind 'jab'|'cross'|'hook'|'uppercut', speed
  punch({ side = 'L', kind = 'jab', speed = 1, onHit }) {
    const sp = 1 / speed, W = { jab: 0.06, cross: 0.09, hook: 0.1, uppercut: 0.12 }[kind] * sp, S = { jab: 0.08, cross: 0.1, hook: 0.12, uppercut: 0.12 }[kind] * sp, Hd = 0.05 * sp, R = { jab: 0.16, cross: 0.2, hook: 0.24, uppercut: 0.26 }[kind] * sp;
    const L = side === 'L', sgn = L ? 1 : -1, sh = L ? 'shL' : 'shR', el = L ? 'elL' : 'elR';
    const dur = W + S + Hd + R;
    return {
      dur, snap: true, events: [{ t: W + S * 0.85, fn: onHit }], hitTime: W + S * 0.85,
      pose(o, t, base) {
        let k; if (t < W) k = -0.3 * smooth(t / W); else if (t < W + S) k = -0.3 + 1.3 * easeOut((t - W) / S); else if (t < W + S + Hd) k = 1; else k = 1 - smooth((t - W - S - Hd) / R);
        lerpPose(base, base, 0, o);
        if (kind === 'jab' || kind === 'cross') {
          o[sh][0] = lerp(base[sh][0], 1.5, Math.max(0, k)) - Math.min(0, k) * -0.2; o[sh][1] = lerp(base[sh][1], sgn * -0.25, Math.max(0, k)); o[sh][2] = lerp(base[sh][2], sgn * 0.12, Math.max(0, k));
          o[el][0] = lerp(base[el][0], 0.08, Math.max(0, k)) + Math.min(0, k) * -0.6;
          o.spine[1] = base.spine[1] + sgn * (kind === 'cross' ? -0.55 : 0.15) * k; o.hips[1] = base.hips[1] + sgn * (kind === 'cross' ? -0.35 : 0.1) * k; o.rootZ = -0.08 * Math.max(0, k);
          o.head[1] = base.head[1] - o.spine[1] * 0.5;
        } else if (kind === 'hook') {
          o[sh][0] = lerp(base[sh][0], 1.45, Math.max(0, k)); o[sh][2] = lerp(base[sh][2], sgn * -1.25, Math.max(0, k)); o[sh][1] = base[sh][1] + sgn * (-0.9 * k + 0.4 * Math.max(0, -k) * 3);
          o[el][0] = lerp(base[el][0], 1.5, Math.max(0, k)); o.spine[1] = base.spine[1] - sgn * 0.75 * k; o.hips[1] = base.hips[1] - sgn * 0.45 * k; o.rootY = base.rootY - 0.05 * Math.abs(k);
        } else {
          o[sh][0] = lerp(base[sh][0] - 0.4, 2.0, Math.max(0, k)) + Math.min(0, k) * 0.8; o[sh][1] = sgn * -0.25; o[el][0] = lerp(2.2, 1.5, Math.max(0, k));
          o.spine[0] = base.spine[0] - 0.25 * Math.min(0, k) * -1 + 0.15 * Math.max(0, k); o.spine[1] = base.spine[1] - sgn * 0.3 * k; o.rootY = base.rootY - 0.12 * Math.max(0, -k) * 3 + 0.06 * Math.max(0, k);
          o.kneeL[0] = base.kneeL[0] - 0.4 * (1 - Math.max(0, k)); o.kneeR[0] = base.kneeR[0] - 0.4 * (1 - Math.max(0, k));
        }
        return o;
      },
    };
  },
  dodge({ side = 'L' }) {
    const sgn = side === 'L' ? -1 : 1, dur = 0.42;
    return { dur, snap: true, pose(o, t, base) { lerpPose(base, base, 0, o); const k = Math.sin(clamp(t / dur, 0, 1) * Math.PI); o.spine[2] = base.spine[2] + sgn * -0.45 * k; o.spine[0] = base.spine[0] - 0.25 * k; o.rootX = sgn * 0.35 * k; o.rootY = base.rootY - 0.15 * k; o.head[2] = base.head[2] + sgn * -0.2 * k; return o; } };
  },
  push({ onHit }) {
    const dur = 0.5;
    return { dur, snap: true, events: [{ t: 0.2, fn: onHit }], pose(o, t, base) { lerpPose(base, base, 0, o); const k = t < 0.12 ? -0.3 * smooth(t / 0.12) : t < 0.22 ? -0.3 + 1.3 * easeOut((t - 0.12) / 0.1) : 1 - smooth((t - 0.22) / 0.28); for (const s of ['shL', 'shR']) { o[s][0] = lerp(base[s][0], 1.45, Math.max(0, k)); o[s][1] = 0; o[s][2] = 0; } o.elL[0] = o.elR[0] = lerp(1.8, 0.2, Math.max(0, k)); o.spine[0] = base.spine[0] - 0.2 * k; o.rootZ = -0.15 * Math.max(0, k); return o; } };
  },
  stagger({ back = 1 }) {
    const dur = 0.55; return { dur, pose(o, t, base) { lerpPose(base, base, 0, o); const k = Math.sin(clamp(t / dur, 0, 1) * Math.PI); o.spine[0] = base.spine[0] + 0.4 * k * back; o.head[0] = base.head[0] + 0.5 * k * back; o.shL[2] -= 0.6 * k; o.shR[2] += 0.6 * k; o.shL[0] -= 0.4 * k; o.shR[0] -= 0.4 * k; o.rootZ = 0.25 * k * back; o.kneeL[0] -= 0.3 * k; return o; } };
  },
  stunned() { const dur = 1.6; return { dur, pose(o, t, base) { lerpPose(base, base, 0, o); o.spine[2] = Math.sin(t * 4) * 0.2; o.head[2] = Math.sin(t * 4 + 1) * 0.35; o.head[0] = -0.3; o.shL[0] = 0.3; o.shR[0] = 0.3; o.elL[0] = 0.4; o.elR[0] = 0.4; o.kneeL[0] = -0.4; o.kneeR[0] = -0.2; o.rootY = -0.05; return o; } };
  },
  taunt() { const dur = 1.4; return { dur, interruptible: true, blendIn: 0.15, blendOut: 0.2, pose(o, t, base) { lerpPose(base, base, 0, o); const g = Math.sin(t * 9) * 0.3; o.shR[0] = 1.2; o.shR[2] = 0.6 + g; o.elR[0] = 1.4; o.shL[0] = 0.2; o.shL[2] = -0.5; o.spine[0] = 0.12; o.head[0] = 0.2; o.head[1] = Math.sin(t * 3) * 0.2; return o; } };
  },
  talk() { const dur = 2.2; return { dur, interruptible: true, blendIn: 0.2, blendOut: 0.3, pose(o, t, base) { lerpPose(base, base, 0, o); const g = Math.max(0, Math.sin(t * 3)); o.shR[0] += 0.5 * g; o.shR[1] -= 0.4 * g; o.elR[0] += 0.8 * g; o.shL[0] += 0.3 * Math.max(0, Math.sin(t * 2.4 + 1)); return o; } };
  },
  callHelp() { const dur = 1.8; return { dur, interruptible: true, blendIn: 0.15, blendOut: 0.2, pose(o, t, base) { lerpPose(base, base, 0, o); const g = Math.abs(Math.sin(t * 8)); o.shR[0] = 2.6; o.shR[2] = 0.5 + g * 0.4; o.elR[0] = 0.4; o.shL[0] = 2.4; o.shL[2] = -0.5 - g * 0.4; o.elL[0] = 0.4; o.head[0] = 0.25; return o; } };
  },
  bite({ onHit }) { const dur = 0.9; return { dur, events: [{ t: 0.45, fn: onHit }], pose(o, t, base) { lerpPose(base, base, 0, o); const k = t < 0.35 ? -0.4 * smooth(t / 0.35) : t < 0.5 ? -0.4 + 1.4 * easeOut((t - 0.35) / 0.15) : 1 - smooth((t - 0.5) / 0.4); o.shL[0] = 1.3 + 0.5 * k; o.shR[0] = 1.3 + 0.5 * k; o.shL[2] = 0.3 * k; o.shR[2] = -0.3 * k; o.spine[0] = -0.2 - 0.35 * k; o.head[0] = -0.2 + 0.3 * k; o.rootZ = -0.3 * Math.max(0, k); return o; } };
  },
  slam({ onHit }) { const dur = 1.3; return { dur, events: [{ t: 0.7, fn: onHit }], pose(o, t, base) { lerpPose(base, base, 0, o); const k = t < 0.55 ? smooth(t / 0.55) : t < 0.72 ? 1 - 2 * easeOut((t - 0.55) / 0.17) : -1 + smooth((t - 0.72) / 0.58); o.shL[0] = 1.2 + 1.6 * k; o.shR[0] = 1.2 + 1.6 * k; o.elL[0] = o.elR[0] = 0.3; o.spine[0] = 0.25 * k; o.rootY = -0.1 * Math.max(0, -k); return o; } };
  },
  openBox() { const dur = 1.5; return { dur, blendIn: 0.2, blendOut: 0.3, pose(o, t, base) { lerpPose(base, base, 0, o); o.kneeL[0] = -1.2; o.kneeR[0] = -1.2; o.hipL[0] = 1.0; o.hipR[0] = 1.0; o.rootY = -0.35; o.spine[0] = -0.4; o.shL[0] = 1.0; o.shR[0] = 1.0 + Math.sin(t * 6) * 0.2; o.elL[0] = 0.6; o.elR[0] = 0.6; o.head[0] = -0.4; return o; } };
  },
  wakeUp() { const dur = 2.4; return { dur, blendIn: 0.01, blendOut: 0.6, pose(o, t, base) { STANCES.sit(o, t); o.spine[0] = 0.5 * (1 - smooth(clamp(t / 1.5, 0, 1))); o.shR[0] = 1.8 * Math.sin(clamp(t / dur, 0, 1) * Math.PI); o.elR[0] = 2.2; o.head[0] = 0.3 - 0.4 * smooth(clamp(t / 1.2, 0, 1)); return o; } };
  },
};

export { STANCES, ACTIONS };
