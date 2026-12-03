// Constructor de geometría con formato de vértice:
// pos(3) normal(3) color(4: rgb + oclusión ambiental) uv(2) capa de textura(1) = 13 floats
export const STRIDE = 13;

export class Builder {
  constructor() { this.v = []; this.i = []; this.min = [Infinity, Infinity, Infinity]; this.max = [-Infinity, -Infinity, -Infinity]; }
  get vertexCount() { return this.v.length / STRIDE; }
  vert(p, n, c, uv, layer, ao = 1) {
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], ao, uv[0], uv[1], layer);
    for (let k = 0; k < 3; k++) { if (p[k] < this.min[k]) this.min[k] = p[k]; if (p[k] > this.max[k]) this.max[k] = p[k]; }
    return this.vertexCount - 1;
  }
  // Cuadrilátero p0..p3 en sentido antihorario visto desde fuera
  quad(p0, p1, p2, p3, n, c, layer, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], ao = [1, 1, 1, 1]) {
    const a = this.vert(p0, n, c, uv[0], layer, ao[0]), b = this.vert(p1, n, c, uv[1], layer, ao[1]);
    const d = this.vert(p2, n, c, uv[2], layer, ao[2]), e = this.vert(p3, n, c, uv[3], layer, ao[3]);
    this.i.push(a, b, d, a, d, e);
  }
  // Caja orientada. o = {rot (Y), layer, layers:{top,side,bottom,front}, tile:[u,v] metros por repetición, faces:{top:false...}, aoBottom}
  box(cx, cy, cz, sx, sy, sz, c, o = {}) {
    const rot = o.rot || 0, cs = Math.cos(rot), sn = Math.sin(rot);
    const hx = sx / 2, hz = sz / 2;
    const P = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const N = (x, y, z) => [x * cs + z * sn, y, -x * sn + z * cs];
    const tu = o.tile ? o.tile[0] : 0, tv = o.tile ? o.tile[1] : 0;
    const L = (f) => (o.layers?.[f] ?? (f === 'top' || f === 'bottom' ? undefined : o.layers?.side) ?? o.layer ?? 0);
    const F = o.faces || {};
    const aoB = o.aoBottom ?? 1; // oscurece la base de las paredes
    const uvR = (w, h, off = 0) => {
      const u = tu ? w / tu : 1, v = tv ? h / tv : 1;
      return [[off, 0], [off + u, 0], [off + u, v], [off, v]];
    };
    const side = [aoB, aoB, 1, 1];
    // +z (frente)
    if (F.front !== false) this.quad(P(-hx, 0, hz), P(hx, 0, hz), P(hx, sy, hz), P(-hx, sy, hz), N(0, 0, 1), c, L('front'), uvR(sx, sy), side);
    if (F.back !== false) this.quad(P(hx, 0, -hz), P(-hx, 0, -hz), P(-hx, sy, -hz), P(hx, sy, -hz), N(0, 0, -1), c, L('back'), uvR(sx, sy), side);
    if (F.right !== false) this.quad(P(hx, 0, hz), P(hx, 0, -hz), P(hx, sy, -hz), P(hx, sy, hz), N(1, 0, 0), c, L('right'), uvR(sz, sy), side);
    if (F.left !== false) this.quad(P(-hx, 0, -hz), P(-hx, 0, hz), P(-hx, sy, hz), P(-hx, sy, -hz), N(-1, 0, 0), c, L('left'), uvR(sz, sy), side);
    if (F.top !== false) this.quad(P(-hx, sy, hz), P(hx, sy, hz), P(hx, sy, -hz), P(-hx, sy, -hz), N(0, 1, 0), o.topColor || c, L('top'), uvR(sx, sz));
    if (F.bottom === true) this.quad(P(-hx, 0, -hz), P(hx, 0, -hz), P(hx, 0, hz), P(-hx, 0, hz), N(0, -1, 0), c, L('bottom'), uvR(sx, sz));
  }
  // Suelo horizontal con UV en coordenadas de mundo
  ground(x0, z0, x1, z1, y, c, layer, tile = 4, ao = 1) {
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], c, layer,
      [[x0 / tile, z1 / tile], [x1 / tile, z1 / tile], [x1 / tile, z0 / tile], [x0 / tile, z0 / tile]], [ao, ao, ao, ao]);
  }
  cylinder(cx, cy, cz, r, h, seg, c, layer = 0, r2 = r, caps = true) {
    const base = this.vertexCount;
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      this.vert([cx + x * r, cy, cz + z * r], [x, 0, z], c, [s / seg, 0], layer, 0.8);
      this.vert([cx + x * r2, cy + h, cz + z * r2], [x, 0, z], c, [s / seg, 1], layer, 1);
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    if (caps) {
      const t = this.vert([cx, cy + h, cz], [0, 1, 0], c, [0.5, 0.5], layer);
      const ring = this.vertexCount;
      for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2; this.vert([cx + Math.cos(a) * r2, cy + h, cz + Math.sin(a) * r2], [0, 1, 0], c, [0, 0], layer); }
      for (let s = 0; s < seg; s++) this.i.push(t, ring + s + 1, ring + s);
    }
  }
  sphere(cx, cy, cz, rx, ry, rz, seg, c, layer = 0, aoLow = 1) {
    const base = this.vertexCount, rings = Math.max(4, seg >> 1);
    for (let y = 0; y <= rings; y++) {
      const v = y / rings, th = v * Math.PI;
      for (let x = 0; x <= seg; x++) {
        const u = x / seg, ph = u * Math.PI * 2;
        const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
        const ao = aoLow + (1 - aoLow) * (ny * 0.5 + 0.5);
        this.vert([cx + nx * rx, cy + ny * ry, cz + nz * rz], [nx / rx, ny / ry, nz / rz].map((q, i, a) => q / Math.hypot(a[0], a[1], a[2])), c, [u, v], layer, ao);
      }
    }
    for (let y = 0; y < rings; y++) for (let x = 0; x < seg; x++) {
      const a = base + y * (seg + 1) + x, b = a + seg + 1;
      this.i.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // añade otra geometría transformada por una matriz 4x4 (column-major)
  appendT(other, M) {
    const off = this.vertexCount, v = other.v;
    for (let i = 0; i < v.length; i += STRIDE) {
      const x = v[i], y = v[i + 1], z = v[i + 2], nx = v[i + 3], ny = v[i + 4], nz = v[i + 5];
      const p = [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
      let n = [M[0] * nx + M[4] * ny + M[8] * nz, M[1] * nx + M[5] * ny + M[9] * nz, M[2] * nx + M[6] * ny + M[10] * nz]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
      this.vert(p, n, [v[i + 6], v[i + 7], v[i + 8]], [v[i + 10], v[i + 11]], v[i + 12], v[i + 9]);
    }
    for (const x of other.i) this.i.push(x + off);
  }
  append(other) {
    const off = this.vertexCount; for (const x of other.v) this.v.push(x); for (const x of other.i) this.i.push(x + off);
    for (let k = 0; k < 3; k++) { this.min[k] = Math.min(this.min[k], other.min[k]); this.max[k] = Math.max(this.max[k], other.max[k]); }
  }
}

// Mallas unitarias para personajes y objetos dinámicos
export function unitMeshes() {
  const W = [1, 1, 1];
  const sphere = new Builder(); sphere.sphere(0, 0, 0, 1, 1, 1, 18, W, 0, 0.75);
  const box = new Builder(); box.box(0, -0.5, 0, 1, 1, 1, W, { faces: { bottom: true } });
  const cyl = new Builder(); cyl.cylinder(0, -0.5, 0, 0.5, 1, 14, W);
  const lowSphere = new Builder(); lowSphere.sphere(0, 0, 0, 1, 1, 1, 10, W, 0, 0.8);
  return { sphere, box, cyl, lowSphere };
}
