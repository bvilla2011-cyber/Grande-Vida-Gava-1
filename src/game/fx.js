// Efectos: partículas de impacto, polvo, lluvia, cámara lenta y eventos.
import { m4, rand, distXZ } from '../engine/math.js';
import { SmokeColumn } from './cinema.js';

export class Events {
  constructor() { this.h = {}; }
  on(ev, fn) { (this.h[ev] ||= []).push(fn); return () => { this.h[ev] = this.h[ev].filter((f) => f !== fn); }; }
  emit(ev, data) { for (const f of this.h[ev] || []) f(data); }
}

export class FX {
  constructor(game) { this.g = game; this.parts = []; this.slow = 1; this.slowT = 0; this.rain = []; this.M = m4.create(); this.columns = []; this.smokes = []; }
  reset() { this.parts = []; this.columns = []; this.smokes = []; }
  smoke(p, v, s, life, dark) { this.smokes.push({ p: [...p], v, s, s0: s, life, t: 0, dark }); if (this.smokes.length > 260) this.smokes.shift(); }
  smokeColumn(p, k = 1) { const c = new SmokeColumn(p, k); this.columns.push(c); return c; }
  dustWave(center, radius = 40) { const P = this.g.player.pos; for (let i = 0; i < 60; i++) { const a = rand(0, 6.28), d = rand(2, radius); this.smoke([P[0] + Math.cos(a) * d, 0.4, P[2] + Math.sin(a) * d], [rand(-2, 2) + (P[0] - center[0]) * 0.01, rand(0.2, 0.8), rand(-2, 2) + (P[2] - center[2]) * 0.01], rand(1, 2.5), rand(5, 9), 0.55); } }
  glassShower(n = 40) { const P = this.g.player.pos; for (let i = 0; i < n; i++) this.parts.push({ p: [P[0] + rand(-12, 12), rand(5, 14), P[2] + rand(-12, 12)], v: [rand(-1, 1), rand(-2, 0), rand(-1, 1)], life: rand(1.2, 2.2), s: rand(0.02, 0.05), c: [0.8, 0.9, 1], g: 9.8 }); }
  impact(p, dmg) { const n = 6 + Math.min(10, dmg | 0); for (let i = 0; i < n; i++) this.parts.push({ p: [...p], v: [rand(-2, 2), rand(0.5, 3), rand(-2, 2)], life: rand(0.25, 0.5), s: rand(0.015, 0.035), c: [1, 0.97, 0.9], g: 6 }); }
  dust(p) { for (let i = 0; i < 14; i++) this.parts.push({ p: [p[0] + rand(-0.5, 0.5), p[1] + 0.05, p[2] + rand(-0.5, 0.5)], v: [rand(-1, 1), rand(0.2, 0.9), rand(-1, 1)], life: rand(0.6, 1.2), s: rand(0.06, 0.13), c: [0.62, 0.58, 0.52], g: -0.3, grow: 0.25 }); }
  slowmo(scale, dur) { this.slow = scale; this.slowT = dur; }
  shake(p, amt) { const d = Math.hypot(p[0] - this.g.player.pos[0], p[2] - this.g.player.pos[2]); this.g.player.shake = Math.min(1, this.g.player.shake + amt / (1 + d * 0.2)); }
  update(dt) {
    if (this.slowT > 0) { this.slowT -= dt / Math.max(0.05, this.slow); if (this.slowT <= 0) this.slow = 1; }
    for (const q of this.parts) { q.life -= dt; q.v[1] -= q.g * dt; for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt; if (q.grow) q.s += q.grow * dt; }
    this.parts = this.parts.filter((q) => q.life > 0);
    for (const q of this.smokes) { q.t += dt; q.v[1] *= Math.exp(-dt * 0.3); for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt; q.s = q.s0 * (1 + q.t * 0.9); }
    this.smokes = this.smokes.filter((q) => q.t < q.life);
    for (const c of this.columns) c.update(dt); if (this.parts.length > 300) this.parts.splice(0, this.parts.length - 300);
    // lluvia alrededor de la cámara
    const rain = this.g.time_.weather.rain, cam = this.g.lastCam;
    const want = cam && !this.g.world.interiorAt(cam.pos[0], cam.pos[2]) ? Math.floor(rain * 260) : 0;
    while (this.rain.length < want) this.rain.push([cam.pos[0] + rand(-14, 14), cam.pos[1] + rand(0, 12), cam.pos[2] + rand(-14, 14)]);
    if (this.rain.length > want) this.rain.length = want;
    for (const r of this.rain) { r[1] -= dt * 14; if (r[1] < cam.pos[1] - 3 || Math.abs(r[0] - cam.pos[0]) > 15 || Math.abs(r[2] - cam.pos[2]) > 15) { r[0] = cam.pos[0] + rand(-14, 14); r[1] = cam.pos[1] + rand(6, 12); r[2] = cam.pos[2] + rand(-14, 14); } }
  }
  draw(r, U) {
    const M = this.M;
    for (const q of this.smokes) { const a = q.t / q.life, c = q.dark + a * 0.3; m4.identity(M); M[0] = M[5] = M[10] = q.s; M[12] = q.p[0]; M[13] = q.p[1]; M[14] = q.p[2]; r.draw(U.lowSphere, M.slice(), [c, c, c * 0.96], 0, false); }
    for (const c of this.columns) c.draw(r, U);
    for (const q of this.parts) { m4.identity(M); M[0] = M[5] = M[10] = q.s; M[12] = q.p[0]; M[13] = q.p[1]; M[14] = q.p[2]; r.draw(U.lowSphere, M.slice(), q.c, q.grow ? 0 : 0.6, false); }
    for (const p of this.rain) { m4.identity(M); M[0] = 0.008; M[5] = 0.35; M[10] = 0.008; M[12] = p[0]; M[13] = p[1]; M[14] = p[2]; r.draw(U.box, M.slice(), [0.7, 0.75, 0.85], 0.15, false); }
  }
}
