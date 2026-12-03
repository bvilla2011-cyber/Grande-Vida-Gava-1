// Acontecimientos cinematográficos dentro del mundo 3D: caída del avión, columna de humo, polvo y cristales.
import { buildPlane } from '../world/vehicles.js';
import { m4, lerp, clamp, rand, distXZ } from '../engine/math.js';

// Spline Catmull-Rom sobre puntos con tiempos
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return [0, 1, 2].map((i) => 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3)); }

export class PlaneCrash {
  constructor(game, impact) {
    this.g = game; this.impact = impact; this.t = 0; this.done = false; this.hit = false; this.mesh = game.renderer.createMesh(buildPlane());
    const I = impact;
    // trayectoria: entra baja por el noroeste, pasa sobre la ciudad, parece remontar y se desploma
    this.keys = [[-520, 300, -470], [-330, 190, -320], [-170, 118, -170], [-30, 82, -55], [55, 76, 5], [95, 74, 35], [118, 46, 64], [I[0], I[1] + 2, I[2]], [I[0] + 20, -10, I[2] + 15]];
    this.times = [0, 6, 11, 15.5, 18.5, 20.6, 22.4, 23.8, 25];
    this.pos = [...this.keys[0]]; this.yaw = 0; this.pitch = 0; this.roll = 0; this.smokeT = 0;
    this.jet = game.audio.loop('jet', this.pos); this.jet.set(0.2);
    this.fireballs = []; this.flash = 0;
  }
  sample(t) {
    const T = this.times, K = this.keys; let i = 0; while (i < T.length - 2 && t > T[i + 1]) i++;
    const u = clamp((t - T[i]) / (T[i + 1] - T[i]), 0, 1); return cr(K[Math.max(0, i - 1)], K[i], K[i + 1], K[Math.min(K.length - 1, i + 2)], u);
  }
  update(dt) {
    if (this.done) return; this.t += dt; const g = this.g;
    if (!this.hit) {
      const p = this.sample(this.t), q = this.sample(this.t + 0.1), v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      this.pos = p; this.yaw = Math.atan2(v[0], -v[2]); this.pitch = Math.atan2(v[1], Math.hypot(v[0], v[2]));
      this.roll = Math.sin(this.t * 1.3) * 0.25 + Math.sin(this.t * 3.7) * 0.08 + (this.t > 20 ? (this.t - 20) * 0.22 : 0);
      const d = Math.hypot(p[0] - g.player.pos[0], p[1] - g.player.pos[1], p[2] - g.player.pos[2]);
      this.jet.update(p); this.jet.set(clamp(2.2 - d / 260, 0.2, 1.6)); if (g.audio.jetOsc) g.audio.jetOsc.frequency.value = 150 + clamp(400 - d, 0, 400) * 0.35 + (this.t > 20 ? 80 : 0);
      // humo y fuego del motor derecho
      this.smokeT -= dt;
      if (this.smokeT <= 0 && this.t > 2) { this.smokeT = 0.04; const e = this.local(5.8, -2.0, 1.5); g.fx.smoke(e, [rand(-1, 1), rand(0, 1.5), rand(-1, 1)], rand(1.5, 3), 7, this.t > 18 ? 0.1 : 0.18); }
      if (this.t >= this.times[7]) this.crash();
    } else {
      this.flash = Math.max(0, this.flash - dt * 0.45);
      for (const f of this.fireballs) { f.t += dt; f.s = f.s0 + f.t * f.grow; f.p[1] += f.rise * dt; }
      this.fireballs = this.fireballs.filter((f) => f.t < f.life);
      if (this.t > this.hitAt + 9 && !this.fireballs.length) this.done = true;
    }
  }
  local(x, y, z) { const M = this.matrix(); return [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]; }
  matrix() { const M = m4.create(); M[12] = this.pos[0]; M[13] = this.pos[1]; M[14] = this.pos[2]; m4.rotY(M, M, -this.yaw); m4.rotX(M, M, this.pitch); m4.rotZ(M, M, this.roll); return M; }
  crash() {
    const g = this.g, I = this.impact; this.hit = true; this.hitAt = this.t; this.flash = 1; this.jet.stop();
    for (let i = 0; i < 14; i++) this.fireballs.push({ p: [I[0] + rand(-14, 14), I[1] + rand(2, 10), I[2] + rand(-12, 12)], t: -i * 0.08, s0: rand(4, 8), grow: rand(6, 14), rise: rand(4, 12), life: rand(2.2, 4.5), c: i % 3 ? [1, 0.45, 0.08] : [1, 0.8, 0.3] });
    const delay = g.audio.explosion(I, 1.4);
    g.fx.smokeColumn(I);
    g.events.emit('planeImpact', { pos: I, delay });
  }
  draw(r, U) {
    if (this.done) return;
    if (!this.hit) r.draw(this.mesh, this.matrix(), [1, 1, 1], 0, true);
    if (!this.hit && this.t > 2) { const e = this.local(5.8, -2.0, 0); const M = m4.create(); M[12] = e[0]; M[13] = e[1]; M[14] = e[2]; m4.scale(M, M, 1.1, 1.1, 1.1); r.draw(U.lowSphere, M, [1, 0.5, 0.1], 3, false); }
    const M = m4.create();
    for (const f of this.fireballs) { if (f.t < 0) continue; const k = clamp(1 - f.t / f.life, 0, 1); m4.identity(M); M[12] = f.p[0]; M[13] = f.p[1]; M[14] = f.p[2]; m4.scale(M, M, f.s, f.s * 0.85, f.s); r.draw(U.lowSphere, M.slice(), f.c.map((c) => c * (0.5 + k * 0.5)), 2.5 * k + 0.2, false); }
  }
  lights() {
    const out = []; if (!this.hit && this.t > 2) out.push({ pos: this.local(5.8, -2, 0), radius: 25, color: [3, 1.2, 0.3] });
    if (this.hit) out.push({ pos: [this.impact[0], 25, this.impact[2]], radius: 380, color: [18 * this.flash + 2, 8 * this.flash + 0.7, 2 * this.flash + 0.15] });
    return out;
  }
}

// Columna de humo persistente (visible desde todo el mapa) con brasas en la base
export class SmokeColumn {
  constructor(pos, intensity = 1) { this.pos = pos; this.puffs = []; this.t = 0; this.k = intensity; this.spawnT = 0; for (let i = 0; i < 140; i++) this.spawn(rand(0, 40)); }
  spawn(age = 0) {
    const p = { p: [this.pos[0] + rand(-9, 9), this.pos[1] + 2, this.pos[2] + rand(-9, 9)], v: [rand(0.3, 1.2), rand(4, 7.5), rand(-0.5, 0.5)], s: rand(2.5, 5), life: rand(34, 46), t: 0, dark: rand(0.03, 0.12) };
    for (let i = 0; i < age * 4; i++) this.step(p, 0.25); this.puffs.push(p);
  }
  step(p, dt) { p.t += dt; p.v[1] *= Math.exp(-dt * 0.02); p.p[0] += (p.v[0] + 1.2) * dt; p.p[1] += p.v[1] * dt; p.p[2] += p.v[2] * dt; p.s += dt * 0.42; }
  update(dt) { this.t += dt; this.spawnT -= dt; if (this.spawnT <= 0 && this.puffs.length < 220) { this.spawnT = 0.18 / this.k; this.spawn(); } for (const p of this.puffs) this.step(p, dt); this.puffs = this.puffs.filter((p) => p.t < p.life); }
  draw(r, U, cam) {
    const M = m4.create();
    for (const p of this.puffs) { const a = p.t / p.life, c = lerp(p.dark, 0.3, a * a); m4.identity(M); M[12] = p.p[0]; M[13] = p.p[1]; M[14] = p.p[2]; const fire = this.k > 0 && p.t < 1.6, fs = fire ? Math.min(p.s, 1.6) * (1 - p.t / 1.6 * 0.5) : p.s; m4.scale(M, M, fs, fs * (fire ? 1.3 : 0.9), fs); const fl = 0.75 + Math.sin(p.t * 23 + p.life) * 0.25; r.draw(U.lowSphere, M.slice(), fire ? [1.0 * fl, 0.32 * fl, 0.05] : [c, c * 0.97, c * 0.94], fire ? 0.55 : 0, false); }
  }
}
