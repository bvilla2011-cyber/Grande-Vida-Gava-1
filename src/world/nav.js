// Malla de navegación en rejilla (1 m) con A* y suavizado por línea de visión.
import { BOUNDS } from './mapData.js';

export class NavGrid {
  constructor(world, cell = 1, margin = 0.35) {
    this.cell = cell; this.x0 = BOUNDS.x0; this.z0 = BOUNDS.z0;
    this.w = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / cell); this.h = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / cell);
    this.blocked = new Uint8Array(this.w * this.h);
    for (const c of world.colliders) {
      if (c.y0 > 1.2 || c.y1 < 0.3) continue;
      const gx0 = Math.max(0, Math.floor((c.x0 - margin - this.x0) / cell)), gx1 = Math.min(this.w - 1, Math.floor((c.x1 + margin - this.x0) / cell));
      const gz0 = Math.max(0, Math.floor((c.z0 - margin - this.z0) / cell)), gz1 = Math.min(this.h - 1, Math.floor((c.z1 + margin - this.z0) / cell));
      for (let z = gz0; z <= gz1; z++) for (let x = gx0; x <= gx1; x++) this.blocked[z * this.w + x] = 1;
    }
    this.g = new Float32Array(this.w * this.h); this.from = new Int32Array(this.w * this.h); this.stamp = new Uint32Array(this.w * this.h); this.run = 0;
  }
  idx(x, z) { const gx = Math.floor((x - this.x0) / this.cell), gz = Math.floor((z - this.z0) / this.cell); if (gx < 0 || gz < 0 || gx >= this.w || gz >= this.h) return -1; return gz * this.w + gx; }
  blockedAt(x, z) { const i = this.idx(x, z); return i < 0 || this.blocked[i] === 1; }
  center(i) { return [this.x0 + ((i % this.w) + 0.5) * this.cell, this.z0 + (Math.floor(i / this.w) + 0.5) * this.cell]; }
  nearestFree(x, z, maxR = 6) {
    const i0 = this.idx(x, z); if (i0 >= 0 && !this.blocked[i0]) return i0;
    for (let r = 1; r <= maxR; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const i = this.idx(x + dx * this.cell, z + dz * this.cell); if (i >= 0 && !this.blocked[i]) return i; }
    return -1;
  }
  los(a, b) { // línea de visión en la rejilla
    const [ax, az] = this.center(a), [bx, bz] = this.center(b), d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (this.cell * 0.5));
    for (let k = 1; k < n; k++) { const t = k / n; if (this.blockedAt(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  findPath(from, to, maxIter = 25000) {
    const s = this.nearestFree(from[0], from[2]), e = this.nearestFree(to[0], to[2]); if (s < 0 || e < 0) return null;
    if (s === e) return [[to[0], to[2]]];
    const run = ++this.run, W = this.w; const heap = new Heap(); const [ex, ez] = [e % W, Math.floor(e / W)];
    const hfn = (i) => { const dx = Math.abs((i % W) - ex), dz = Math.abs(Math.floor(i / W) - ez); return (dx + dz) + (1.414 - 2) * Math.min(dx, dz); };
    this.stamp[s] = run; this.g[s] = 0; this.from[s] = -1; heap.push(s, hfn(s));
    const N = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let it = 0, found = false;
    while (heap.size && it++ < maxIter) {
      const c = heap.pop(); if (c === e) { found = true; break; }
      const cx = c % W, cz = Math.floor(c / W);
      for (const [dx, dz, cost] of N) {
        const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= this.h) continue;
        const n = nz * W + nx; if (this.blocked[n]) continue;
        if (dx && dz && (this.blocked[cz * W + nx] || this.blocked[nz * W + cx])) continue;
        const g = this.g[c] + cost;
        if (this.stamp[n] !== run || g < this.g[n]) { this.stamp[n] = run; this.g[n] = g; this.from[n] = c; heap.push(n, g + hfn(n)); }
      }
    }
    if (!found) return null;
    const raw = []; for (let c = e; c !== -1; c = this.from[c]) raw.push(c); raw.reverse();
    const out = []; let a = 0;
    while (a < raw.length - 1) { let b = raw.length - 1; while (b > a + 1 && !this.los(raw[a], raw[b])) b--; out.push(this.center(raw[b])); a = b; }
    if (out.length) out[out.length - 1] = [to[0], to[2]];
    return out;
  }
  randomNear(x, z, r, rnd = Math.random) { for (let k = 0; k < 20; k++) { const a = rnd() * 6.283, d = rnd() * r; const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!this.blockedAt(px, pz)) return [px, pz]; } return null; }
}

class Heap {
  constructor() { this.a = []; this.p = []; }
  get size() { return this.a.length; }
  push(v, pr) { const a = this.a, p = this.p; a.push(v); p.push(pr); let i = a.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (p[j] <= p[i]) break; [a[i], a[j]] = [a[j], a[i]]; [p[i], p[j]] = [p[j], p[i]]; i = j; } }
  pop() {
    const a = this.a, p = this.p, top = a[0], lv = a.pop(), lp = p.pop();
    if (a.length) { a[0] = lv; p[0] = lp; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && p[l] < p[m]) m = l; if (r < a.length && p[r] < p[m]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; [p[i], p[m]] = [p[m], p[i]]; i = m; } }
    return top;
  }
}
