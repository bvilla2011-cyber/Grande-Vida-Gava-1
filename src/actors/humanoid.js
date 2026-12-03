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
const WHITE = [1, 1, 1];
import { CL } from '../engine/chartex.js';
const HAIR_CURLY = CL.hair_curly, HAIR_SHORT = CL.hair_short;
// desplaza (en unidades de la propia pieza) una matriz ya escalada
function partOffset(o, x, y, z) { o[12] += o[0] * x + o[4] * y + o[8] * z; o[13] += o[1] * x + o[5] * y + o[9] * z; o[14] += o[2] * x + o[6] * y + o[10] * z; return o; }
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
    // mirada dirigida (interlocutor, sonido, avión)
    if (this.lookAt && !this.fall) {
      const dx = this.lookAt[0] - this.pos[0], dz = this.lookAt[2] - this.pos[2], dy = this.lookAt[1] - (this.pos[1] + 1.65 * this.s);
      let ya = Math.atan2(dx, -dz) - this.yaw; while (ya > Math.PI) ya -= TAU; while (ya < -Math.PI) ya += TAU;
      if (Math.abs(ya) < 2.2) { p.head[1] += clamp(-ya, -1.0, 1.0); p.spine[1] += clamp(-ya, -1.0, 1.0) * 0.25; p.head[0] += clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 1.1); }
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
    joint(M.head, M.spine, 0, 0.5 * s, 0, P.head[0], P.head[1], P.head[2]);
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
    this.headPos = pt(M.head, 0, 0.15 * s, 0); this.chestPos = pt(M.spine, 0, 0.32 * s, 0);
  }
  // ---------- dibujo ----------
  // lod: 0 = completo, 1 = sin detalles faciales finos, 2 = siluetas (lejos)
  draw(r, U, lod = 0) {
    if (!this.visible) return;
    const L = this.look, M = this.M, s = this.s, w = this.w, o = this.tmpM, shadow = lod < 2;
    this.lod = lod;
    let so = false; // «solo sombra»: en primera persona el cuerpo de Salex no se ve pero sí proyecta su sombra
    const D = (mesh, m, c, em = 0, layer = -1, keep = false) => { const hid = so || this.shadowOnly; if (hid && !shadow) return; r.draw(mesh, m.slice(), layer >= 100 && !keep ? (L.clothTint || WHITE) : c, em, hid ? 'only' : shadow, layer); };
    const sp = lod ? U.lowSphere : U.sphere, lo = U.lowSphere, bx = U.box;
    const TOP = L.topLayer ?? -1, LEG = L.legLayer ?? -1, bulk = L.puffer ? 1.14 : 1;
    // tronco: pelvis, abdomen, pecho y hombros (pieza a pieza para que se doble con la columna)
    D(sp, part(o, M.hips, 0, 0.0, 0.005, 0.158 * w, 0.115 * s, 0.108 * w), L.pants, 0, LEG);
    so = !!this.hideTorso;
    D(sp, part(o, M.spine, 0, 0.15 * s, 0.004, 0.148 * w * bulk, 0.16 * s, 0.104 * w * bulk), L.shirt, 0, TOP);
    D(sp, part(o, M.spine, 0, 0.04 * s, 0.006, 0.152 * w * bulk, 0.1 * s, 0.104 * w * bulk), L.shirt, 0, TOP); // cintura continua
    if (lod < 2) for (const sx of [-1, 1]) D(lo, part(o, M.hips, sx * 0.07 * w, -0.06 * s, 0.02, 0.085 * w, 0.09 * s, 0.09 * w), L.pants, 0, LEG); // cadera/glúteo
    D(sp, part(o, M.spine, 0, 0.325 * s, 0, 0.182 * w * bulk, 0.155 * s, 0.118 * w * bulk), L.shirt, 0, TOP);
    D(sp, part(o, M.spine, 0, 0.43 * s, 0.012, 0.19 * w * bulk, 0.06 * s, 0.098 * w * bulk), L.shirt, 0, TOP);
    if (L.female && lod < 2) for (const sx of [-1, 1]) D(lo, part(o, M.spine, sx * 0.06 * w, 0.31 * s, -0.085 * w, 0.06 * w, 0.055, 0.05), L.shirt, 0, TOP);
    if (L.dress && lod < 2) D(sp, part(o, M.hips, 0, -0.16 * s, 0, 0.2 * w, 0.2 * s, 0.16 * w), L.shirt, 0, TOP);
    if (lod < 2) {
      if (L.hood) D(lo, part(o, M.spine, 0, 0.5 * s, 0.085 * w, 0.11 * w, 0.065, 0.06), L.shirt, 0, TOP);
      if (L.puffer) D(lo, part(o, M.spine, 0, 0.5 * s, 0.0, 0.1 * w, 0.045, 0.095 * w), L.shirt, 0, TOP); // cuello alto
      if (L.chain) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.2; D(lo, part(o, M.spine, Math.sin(a) * 0.075 * w, 0.46 * s - Math.cos(a) * 0.06 - 0.02, -0.115 * w * bulk - 0.004, 0.01, 0.01, 0.01), L.chainColor || [0.82, 0.83, 0.86], 0.15); }
      if (L.strap) { joint(o, M.spine, 0.01, 0.3 * s, -0.125 * w * bulk, 0, 0, -0.85); for (let i = 0; i < 4; i++) { o[i] *= 0.028; o[4 + i] *= 0.47 * s; o[8 + i] *= 0.012; } D(bx, o, L.strapColor || [0.08, 0.08, 0.09]); joint(o, M.spine, 0.0, 0.3 * s, 0.125 * w * bulk, 0, 0, 0.85); for (let i = 0; i < 4; i++) { o[i] *= 0.028; o[4 + i] *= 0.47 * s; o[8 + i] *= 0.012; } D(bx, o, L.strapColor || [0.08, 0.08, 0.09]); D(bx, part(o, M.hips, -0.12 * w, 0.08, -0.08 * w, 0.17, 0.11, 0.06), L.strapColor || [0.1, 0.1, 0.11]); }
      if (L.backpack) { D(bx, part(o, M.spine, 0, 0.32 * s, 0.17 * w, 0.27 * w, 0.36 * s, 0.13), L.backpack); D(bx, part(o, M.spine, 0, 0.2 * s, 0.24 * w, 0.22 * w, 0.14 * s, 0.05), L.backpack.map((c) => c * 0.8)); for (const sx of [-1, 1]) D(bx, part(o, M.spine, sx * 0.09 * w, 0.32 * s, -0.11 * w, 0.03, 0.34 * s, 0.015), L.backpack.map((c) => c * 0.7)); }
      if (L.apron) D(bx, part(o, M.spine, 0, 0.2 * s, -0.112 * w, 0.26 * w, 0.48 * s, 0.012), L.apron);
    }
    if (!this.hideHead) { so = false; D(sp, part(o, M.head, 0, 0.045 * s, 0.004, 0.047 * w, 0.075 * s, 0.05 * w), L.skin); this.drawHead(r, U, D); }
    else { so = true; D(sp, part(o, M.head, 0, 0.15 * s, 0, 0.09 * w, 0.12 * s, 0.1 * w), L.skin); }
    so = !!this.hideArms;
    // brazos y manos
    for (const side of ['L', 'R']) {
      const sh = M['sh' + side], el = M['el' + side], hd = M['hand' + side], sg = side === 'L' ? 1 : -1;
      const sleeveLong = L.sleeves !== 'short' && L.sleeves !== 'none';
      if (lod < 2) D(sp, part(o, sh, 0, -0.02, 0, 0.062 * w * bulk, 0.066, 0.064 * w * bulk), L.shirt, 0, L.sleeves === 'none' ? -1 : TOP);
      if (lod < 2) D(lo, part(o, el, 0, 0, 0, 0.05 * w * (sleeveLong ? bulk : 1), 0.05, 0.05 * w * (sleeveLong ? bulk : 1)), sleeveLong ? L.shirt : L.skin, 0, sleeveLong ? TOP : -1); // codo
      D(sp, part(o, sh, 0, -0.135 * s, 0, 0.056 * w * bulk, 0.152 * s, 0.058 * w * bulk), L.sleeves === 'none' ? L.skin : L.shirt, 0, L.sleeves === 'none' ? -1 : TOP);
      D(sp, part(o, el, 0, -0.125 * s, 0, 0.046 * w * (sleeveLong ? bulk : 1), 0.138 * s, 0.048 * w * (sleeveLong ? bulk : 1)), sleeveLong ? L.shirt : L.skin, 0, sleeveLong ? TOP : -1);
      if (L.watch && side === 'L' && lod < 2) D(bx, part(o, el, 0, -0.235 * s, 0, 0.052 * w, 0.022, 0.054 * w), [0.75, 0.76, 0.8], 0.1);
      if (!so) this.drawHand(hd, sg, D, U, lod);
      if (L.holding && side === 'R' && lod < 2) D(U.cyl, part(o, hd, 0, -0.07, -0.03, 0.06, 0.11, 0.06), L.holding);
      if (this.phoneOut && side === 'R' && lod < 2) { D(bx, part(o, hd, 0.0, -0.1, -0.03, 0.012, 0.14, 0.07), [0.06, 0.06, 0.07]); D(bx, part(o, hd, -0.007, -0.1, -0.03, 0.002, 0.12, 0.06), [0.6, 0.75, 1.0], 1.2); }
    }
    so = false;
    // piernas y zapatillas
    for (const side of ['L', 'R']) {
      D(sp, part(o, M['hip' + side], 0, -0.2 * s, 0, 0.082 * w, 0.235 * s, 0.084 * w), L.pants, 0, LEG);
      if (lod < 2) D(lo, part(o, M['knee' + side], 0, 0, 0, 0.066 * w, 0.07, 0.07 * w), L.shorts ? L.skin : L.pants, 0, L.shorts ? -1 : LEG); // rodilla
      D(sp, part(o, M['knee' + side], 0, -0.19 * s, 0.004, 0.063 * w, 0.215 * s, 0.066 * w), L.shorts ? L.skin : L.pants, 0, L.shorts ? -1 : LEG);
      if (lod < 2) {
        const F = M['foot' + side];
        D(sp, part(o, F, 0, -0.012, -0.045, 0.05 * w, 0.048, 0.12), L.shoes);
        D(bx, part(o, F, 0, -0.035, -0.05, 0.096 * w, 0.03, 0.27), L.sole || [0.92, 0.92, 0.9]);
        if (L.shoeAccent) D(bx, part(o, F, 0.045 * w * (side === 'L' ? -1 : 1), 0.0, -0.05, 0.004, 0.03, 0.12), L.shoeAccent);
      }
    }
  }
  drawHand(hd, sg, D, U, lod) {
    const L = this.look, o = this.tmpM, bx = U.box, lo = U.lowSphere;
    const c = L.hands === 'glove' ? L.gloveColor || [0.1, 0.1, 0.12] : L.hands === 'wrap' ? [0.93, 0.91, 0.86] : L.skin;
    if (lod >= 2) { D(lo, part(o, hd, 0, -0.06, 0, 0.035, 0.07, 0.045), c); return; }
    const fist = this.fist || this.stance === 'guard' || this.stance === 'train' || (this.action && this.action.type === 'punch');
    if (L.hands === 'glove' && this.boxingGloves) { D(U.sphere, part(o, hd, 0, -0.07, -0.01, 0.07, 0.085, 0.08), c); return; }
    // palma (aplanada hacia el muslo), dedos y pulgar
    if (fist) {
      D(bx, part(o, hd, 0, -0.04, -0.005, 0.05, 0.085, 0.085), c);
      D(lo, part(o, hd, 0, -0.085, -0.01, 0.028, 0.022, 0.045), c); // nudillos
      D(bx, part(o, hd, sg * 0.022, -0.055, -0.035, 0.018, 0.045, 0.03), L.hands === 'wrap' ? c : L.skin);
      if (L.hands === 'wrap') D(bx, part(o, hd, 0, 0.0, 0, 0.056, 0.035, 0.07), c);
    } else {
      D(bx, part(o, hd, 0, -0.04, 0, 0.03, 0.085, 0.075), c);
      joint(o, hd, 0, -0.085, 0.004, -0.25, 0, 0); for (let i = 0; i < 4; i++) { o[i] *= 0.024; o[4 + i] *= 0.07; o[8 + i] *= 0.07; } o[12] += 0; D(bx, partOffset(o, 0, -0.5, 0), c);
      joint(o, hd, sg * 0.012, -0.03, -0.035, 0.35, 0, sg * 0.35); for (let i = 0; i < 4; i++) { o[i] *= 0.02; o[4 + i] *= 0.055; o[8 + i] *= 0.022; } D(bx, partOffset(o, 0, -0.5, 0), c);
    }
  }
  drawHead(r, U, D) {
    const L = this.look, H = this.M.head, s = this.s, o = this.tmpM, sp = U.sphere, lo = U.lowSphere, bx = U.box;
    const hs = L.headScale || 1, hx = 0.084 * hs, hyR = 0.118 * hs * (L.longFace ? 1.07 : 1), hz = 0.104 * hs, hy = 0.15 * s;
    const lowd = this.lod >= 2;
    D(sp, part(o, H, 0, hy, 0, hx, hyR, hz), lowd || L.faceLayer === undefined ? L.skin : WHITE, 0, lowd ? -1 : L.faceLayer ?? -1);
    if (lowd) { this.drawHair(H, hy, hx, hyR, hz, D, U); return; }
    const skinD = L.skin.map((c) => c * 0.86);
    // mandíbula y mentón (se abre al hablar)
    const talk = this.talking > 0 ? Math.abs(Math.sin(this.time * 17)) * 0.14 + 0.04 : 0;
    // sin pieza de mandíbula separada: el óvalo y la sombra de la mandíbula van pintados; al hablar se abre la boca
    if (talk > 0.06) D(lo, part(o, H, 0, hy - 0.044 * hs, -hz * 0.91, 0.017, 0.003 + talk * 0.045, 0.012), [0.22, 0.07, 0.07]);
    // nariz y orejas
    if (this.lod < 1) { joint(o, H, 0, hy - 0.01, -hz * 0.92, -0.3, 0, 0); for (let i = 0; i < 4; i++) { o[i] *= 0.008; o[4 + i] *= 0.022 * hs; o[8 + i] *= 0.012; } D(lo, o, skinD); D(lo, part(o, H, 0, hy - 0.029, -hz * 0.96, 0.0105, 0.0075, 0.009), skinD); }
    for (const sx of [-1, 1]) D(lo, part(o, H, sx * hx * 0.98, hy + 0.0, 0.008, 0.011, 0.027 * hs, 0.019), skinD);
    // párpados (parpadeo, K.O.)
    const closed = (this.fall && this.fall.ground) || this.blink < 0 || this.expression === 'ko';
    if (closed) for (const sx of [-1, 1]) D(lo, part(o, H, sx * 0.03 * hs, hy + 0.012, -hz * 0.93, 0.015, 0.008, 0.007), skinD);
    if (L.zombie) for (const sx of [-1, 1]) D(lo, part(o, H, sx * 0.034 * hs, hy + 0.012, -hz * 0.93, 0.006, 0.006, 0.004), [0.8, 0.85, 0.5], 0.7);
    this.drawHair(H, hy, hx, hyR, hz, D, U);
  }
  drawHair(H, hy, hx, hyR, hz, D, U) {
    const L = this.look, c = L.hair.color, o = this.tmpM, sp = U.sphere, lo = U.lowSphere, low = this.lod >= 2;
    const hl = L.hair.layer ?? (['curlyTop', 'curly'].includes(L.hair.style) ? HAIR_CURLY : HAIR_SHORT);
    const cap = (dy, kx, ky, kz, dz = 0.01, col = c, layer = hl) => { joint(o, H, 0, hy + dy, dz + 0.012, -0.32, 0, 0); for (let i = 0; i < 4; i++) { o[i] *= hx * kx; o[4 + i] *= hyR * ky; o[8 + i] *= hz * kz; } D(sp, o, col, 0, low ? -1 : layer, true); };
    switch (L.hair.style) {
      case 'fade': cap(0.035, 1.05, 0.78, 1.06); cap(0.008, 1.03, 0.62, 1.05, 0.018, c.map((v) => v * 0.8 + 0.08)); if (!low) for (let i = 0; i < 6; i++) D(lo, part(o, H, (i - 2.5) * 0.026, hy + 0.1, -0.06 + (i % 2) * 0.01, 0.024, 0.02, 0.03), c); break;
      case 'curlyTop': // Gratrock: rizos abundantes arriba, laterales cortos, flequillo rizado
        cap(0.004, 1.03, 0.74, 1.045, 0.016, c.map((v) => v * 0.9 + 0.02), HAIR_SHORT); cap(0.05, 1.06, 0.66, 1.07, 0.006);
        if (!low) { const rr = this.curlRng || (this.curlRng = Array.from({ length: 40 }, (_, i) => [Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1), Math.abs(Math.sin(i * 78.233) * 12345.678 % 1)])); for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2 + rr[i][1], rad = 0.02 + rr[i][0] * 0.05; D(lo, part(o, H, Math.cos(a) * rad, hy + 0.098 + rr[i][1] * 0.022 - rad * 0.35, Math.sin(a) * rad * 1.05, 0.02, 0.017, 0.02), c, 0, HAIR_CURLY, true); } for (let i = 0; i < 7; i++) D(lo, part(o, H, (i - 3) * 0.016, hy + 0.074 - (i % 2) * 0.01, -hz * 0.83, 0.015, 0.018, 0.013), c, 0, HAIR_CURLY, true); }
        break;
      case 'short': cap(0.03, 1.05, 0.8, 1.06); break;
      case 'buzz': cap(0.012, 1.02, 0.86, 1.03, 0.012); break;
      case 'mohawk': cap(0.012, 1.02, 0.84, 1.03, 0.012, c.map((v) => v * 0.6)); D(sp, part(o, H, 0, hy + 0.1, 0.01, 0.03, hyR * 0.45, hz * 0.95), c); break;
      case 'curly': cap(0.03, 1.08, 0.82, 1.08); if (!low) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; D(lo, part(o, H, Math.cos(a) * 0.07, hy + 0.08, Math.sin(a) * 0.07 + 0.01, 0.035, 0.03, 0.035), c); } break;
      case 'long': cap(0.03, 1.07, 0.84, 1.08); D(sp, part(o, H, 0, hy - 0.09, 0.055, hx * 1.05, hyR * 1.05, hz * 0.55), c); break;
      case 'ponytail': cap(0.03, 1.06, 0.82, 1.07); D(sp, part(o, H, 0, hy - 0.02, 0.12, 0.035, 0.1, 0.035), c); break;
      case 'bun': cap(0.03, 1.06, 0.82, 1.07); D(lo, part(o, H, 0, hy + 0.11, 0.06, 0.05, 0.045, 0.05), c); break;
      case 'grey': cap(-0.01, 1.04, 0.62, 1.04, 0.04); break;
      case 'bald': default: break;
    }
    if (L.cap) { cap(0.05, 1.08, 0.72, 1.09, 0.0, L.cap); joint(o, H, 0, hy + 0.055, (L.capBack ? 1 : -1) * hz * 1.05, 0, 0, 0); for (let i = 0; i < 4; i++) { o[i] *= hx * 0.95; o[4 + i] *= 0.012; o[8 + i] *= hz * 0.85; } D(U.box, o, L.cap.map((v) => v * 0.8)); }
    if (L.beanie) cap(0.055, 1.1, 0.78, 1.1, 0.005, L.beanie);
    if (L.balaclava) { cap(-0.03, 1.06, 1.06, 1.07, 0.0, L.balaclava); }
  }

  // Para la vista en primera persona: transformaciones de manos
  get eye() { return pt(this.M.head, 0, 0.16 * this.s, -0.08); }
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
  crossArms(p, t) { STANCES.relaxed(p, t); p.shL[0] = 0.75; p.shL[1] = 0.6; p.shL[2] = 0.15; p.elL[0] = 1.9; p.shR[0] = 0.7; p.shR[1] = -0.6; p.shR[2] = -0.15; p.elR[0] = 1.95; addTo(p, 'spine', 0.04); },
  phoneLook(p, t) { STANCES.relaxed(p, t); p.shR[0] = 0.55; p.shR[1] = -0.35; p.elR[0] = 1.9; p.shL[0] = 0.35; p.shL[1] = 0.4; p.elL[0] = 1.7; addTo(p, 'head', -0.45 + Math.sin(t * 0.7) * 0.04, -0.15); addTo(p, 'spine', -0.06); },
  lookUp(p, t) { STANCES.relaxed(p, t); addTo(p, 'head', 0.75, Math.sin(t * 0.8) * 0.2); addTo(p, 'spine', 0.12); p.shR[0] = 0.25; },
  point(p, t) { STANCES.lookUp(p, t); p.shR[0] = 2.3; p.shR[2] = 0.2; p.elR[0] = 0.1; },
  cry(p, t) { addTo(p, 'spine', -0.35 + Math.sin(t * 9) * 0.02); addTo(p, 'head', -0.5); p.shL[0] = 1.5; p.shL[1] = 0.6; p.elL[0] = 2.2; p.shR[0] = 1.5; p.shR[1] = -0.6; p.elR[0] = 2.2; addTo(p, 'kneeL', -0.2); addTo(p, 'kneeR', -0.2); p.rootY -= 0.04; },
  catchBreath(p, t) { const b = Math.sin(t * 5) * 0.04; addTo(p, 'spine', -0.75 + b); addTo(p, 'head', 0.35); addTo(p, 'hipL', 0.5); addTo(p, 'hipR', 0.5); addTo(p, 'kneeL', -0.55); addTo(p, 'kneeR', -0.55); p.shL[0] = 0.9; p.shR[0] = 0.9; p.elL[0] = 0.2; p.elR[0] = 0.2; p.rootY -= 0.12; p.rootZ += 0.08; },
  panic(p, t, h) { STANCES.relaxed(p, t); const g = Math.sin(t * 11); p.shL[0] = 1.6 + g * 0.4; p.shL[2] = -0.6; p.elL[0] = 1.2; p.shR[0] = 1.8 - g * 0.4; p.shR[2] = 0.6; p.elR[0] = 1.1; addTo(p, 'head', 0.2, Math.sin(t * 3) * 0.6); },
  sitSpread(p, t) { STANCES.sit(p, t); addTo(p, 'hipL', 0, 0, -0.35); addTo(p, 'hipR', 0, 0, 0.35); p.shL[0] = 0.6; p.shL[2] = -0.15; p.elL[0] = 0.9; p.shR[0] = 0.6; p.shR[2] = 0.15; p.elR[0] = 0.9; addTo(p, 'spine', -0.18); },
  dogWalk(p, t) { STANCES.relaxed(p, t); p.shR[0] = 0.45; p.shR[2] = 0.15; p.elR[0] = 0.4; },
  eat(p, t) { STANCES.sit(p, t); const c = (t % 4) / 4, up = c < 0.25 ? smooth(c / 0.25) : c < 0.4 ? 1 : c < 0.6 ? 1 - smooth((c - 0.4) / 0.2) : 0; p.shR[0] = 0.5 + up * 0.7; p.shR[1] = -0.4 * up; p.elR[0] = 1.0 + up * 1.2; p.shL[0] = 0.7; p.elL[0] = 0.8; addTo(p, 'head', -0.15 + up * 0.1); },
  watchTv(p, t) { STANCES.sit(p, t); addTo(p, 'spine', 0.15); p.shL[0] = 0.2; p.shR[0] = 0.5; p.elR[0] = 1.2; },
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
  wave() { const dur = 1.6; return { dur, interruptible: true, blendIn: 0.2, blendOut: 0.3, pose(o, t, base) { lerpPose(base, base, 0, o); o.shR[0] = 2.6; o.shR[2] = 0.35 + Math.sin(t * 10) * 0.35; o.elR[0] = 0.5; return o; } }; },
  laugh() { const dur = 1.8; return { dur, interruptible: true, blendIn: 0.15, blendOut: 0.3, pose(o, t, base) { lerpPose(base, base, 0, o); const b = Math.abs(Math.sin(t * 14)) * 0.12; o.spine[0] = base.spine[0] + 0.15 - b; o.head[0] = base.head[0] + 0.3 - b; o.shL[0] += 0.3; o.elL[0] += 1.2; return o; } }; },
  startle() { const dur = 0.9; return { dur, snap: true, pose(o, t, base) { lerpPose(base, base, 0, o); const k = Math.sin(clamp(t / dur, 0, 1) * Math.PI); o.shL[0] += 1.2 * k; o.shR[0] += 1.2 * k; o.elL[0] += 1.6 * k; o.elR[0] += 1.6 * k; o.spine[0] += 0.2 * k; o.rootY = base.rootY - 0.1 * k; o.head[0] += 0.3 * k; return o; } }; },
  stumble() { const dur = 0.9; return { dur, pose(o, t, base) { lerpPose(base, base, 0, o); const k = Math.sin(clamp(t / dur, 0, 1) * Math.PI); o.spine[0] -= 0.55 * k; o.shL[0] += 1.4 * k; o.shR[0] += 1.2 * k; o.kneeL[0] -= 0.7 * k; o.hipL[0] += 0.6 * k; o.rootY = base.rootY - 0.15 * k; o.rootZ = -0.2 * k; return o; } }; },
  helpUp() { const dur = 2.2; return { dur, blendIn: 0.3, blendOut: 0.4, pose(o, t, base) { lerpPose(base, base, 0, o); o.spine[0] = -0.7; o.hipL[0] = 0.6; o.hipR[0] = 0.3; o.kneeL[0] = -0.8; o.kneeR[0] = -0.4; o.shR[0] = 1.3; o.elR[0] = 0.3; o.shL[0] = 0.9; o.elL[0] = 0.5; o.rootY = -0.2; o.head[0] = -0.3; return o; } }; },
  callPhone() { const dur = 4; return { dur, interruptible: true, blendIn: 0.2, blendOut: 0.3, pose(o, t, base) { lerpPose(base, base, 0, o); o.shR[0] = 0.45; o.shR[1] = -0.6; o.shR[2] = 0.5; o.elR[0] = 2.5; o.shL[0] = 0.3 + Math.abs(Math.sin(t * 3)) * 0.6; o.elL[0] = 0.8; o.head[2] = 0.15; o.head[0] = -0.15; return o; } }; },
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
