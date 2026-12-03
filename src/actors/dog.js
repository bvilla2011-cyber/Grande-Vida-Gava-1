// Perro paseado por su dueño (Gavà 2026): sigue al dueño con correa, trota y mueve la cola.
import { m4, damp, dampAngle, distXZ, rng } from '../engine/math.js';

export class Dog {
  constructor(owner, seed) {
    const r = rng(seed); this.owner = owner; this.pos = [owner.pos[0] + 0.8, owner.pos[1], owner.pos[2]]; this.yaw = 0; this.phase = 0; this.speed = 0;
    this.size = 0.7 + r() * 0.6; this.color = [[0.55, 0.38, 0.2], [0.12, 0.1, 0.09], [0.9, 0.85, 0.75], [0.75, 0.6, 0.35]][(r() * 4) | 0]; this.t = r() * 10;
  }
  update(dt, world) {
    const o = this.owner, f = [Math.sin(o.yaw), -Math.cos(o.yaw)];
    const tx = o.pos[0] + f[0] * 1.2 + Math.cos(o.yaw) * 0.6, tz = o.pos[2] + f[1] * 1.2 + Math.sin(o.yaw) * 0.6;
    const dx = tx - this.pos[0], dz = tz - this.pos[2], d = Math.hypot(dx, dz);
    const sp = d > 0.3 ? Math.min(5, d * 2.5) : 0; this.speed = damp(this.speed, sp, 6, dt);
    if (d > 0.05) { this.pos[0] += (dx / d) * this.speed * dt; this.pos[2] += (dz / d) * this.speed * dt; this.yaw = dampAngle(this.yaw, Math.atan2(dx, -dz), 6, dt); }
    if (d > 6) { this.pos[0] = tx; this.pos[2] = tz; }
    this.pos[1] = world.groundAt(this.pos[0], this.pos[2]); this.phase += dt * (this.speed * 5 + 0.5); this.t += dt;
  }
  draw(r, U) {
    const s = this.size, M = m4.create(), P = (x, y, z, sx, sy, sz, rx = 0, c = this.color) => { m4.identity(M); M[12] = this.pos[0]; M[13] = this.pos[1]; M[14] = this.pos[2]; m4.rotY(M, M, -this.yaw); m4.translate(M, M, x * s, y * s, z * s); if (rx) m4.rotX(M, M, rx); m4.scale(M, M, sx * s, sy * s, sz * s); r.draw(U.lowSphere, M.slice(), c, 0, true); };
    const bob = Math.abs(Math.sin(this.phase)) * 0.02;
    P(0, 0.42 + bob, 0.05, 0.13, 0.13, 0.32); // cuerpo
    P(0, 0.55 + bob, -0.32, 0.1, 0.1, 0.11); P(0, 0.52 + bob, -0.43, 0.05, 0.05, 0.08); P(0, 0.53 + bob, -0.5, 0.022, 0.02, 0.02, 0, [0.05, 0.05, 0.05]); // cabeza, hocico, nariz
    for (const sx of [-1, 1]) P(sx * 0.07, 0.65 + bob, -0.3, 0.025, 0.07, 0.04, 0.3, this.color.map((c) => c * 0.8)); // orejas
    P(0, 0.52 + bob, 0.38, 0.025, 0.12, 0.025, -0.9 + Math.sin(this.t * 12) * 0.4); // cola
    for (const [lx, lz, ph] of [[-0.08, -0.2, 0], [0.08, -0.2, Math.PI], [-0.08, 0.28, Math.PI], [0.08, 0.28, 0]]) P(lx, 0.2, lz, 0.035, 0.2, 0.035, Math.sin(this.phase + ph) * 0.6 * Math.min(1, this.speed));
    // correa hasta la mano del dueño
    const h = this.owner.h.hand.R, a = [this.pos[0], this.pos[1] + 0.55 * s, this.pos[2]], dx = h[0] - a[0], dy = h[1] - a[1], dz = h[2] - a[2], l = Math.hypot(dx, dy, dz);
    m4.identity(M); M[12] = (a[0] + h[0]) / 2; M[13] = (a[1] + h[1]) / 2; M[14] = (a[2] + h[2]) / 2; m4.rotY(M, M, Math.atan2(dx, dz)); m4.rotX(M, M, Math.atan2(Math.hypot(dx, dz), dy)); m4.scale(M, M, 0.008, l, 0.008); r.draw(U.box, M.slice(), [0.8, 0.15, 0.15], 0, false);
  }
}
