// Construcción del mundo: geometría por trozos (chunks), colisiones, alturas del suelo,
// luces, puntos de interés para NPC y malla de navegación.
import { Builder } from '../engine/geometry.js';
import { L, signLayer } from '../engine/textures.js';
import { rng, clamp } from '../engine/math.js';
import { BOUNDS, RAMBLA, SIDEWALK, STREETS_EW, STREETS_NS, XB, ZB, SPECIAL_BLOCKS, INTERIORS, STATION, POI } from './mapData.js';
import { NavGrid } from './nav.js';
import { buildVehicle, buildTrainCar, buildPlaneWreck } from './vehicles.js';
import { m4 } from '../engine/math.js';

const CHUNK = 48, GF = 4.2, FL = 3.1, CURB = 0.12, PLAT = 0.35;
const C = { white: [1, 1, 1], dark: [0.18, 0.18, 0.2], metal: [0.35, 0.36, 0.38], wood: [0.85, 0.75, 0.6], rust: [0.9, 0.8, 0.7] };
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
// a − b como lista de rectángulos (sin solapes)
function subtract(a, b) {
  if (!overlap(a, b)) return [a];
  const out = [], [x0, z0, x1, z1] = a;
  if (b[1] > z0) out.push([x0, z0, x1, b[1]]);
  if (b[3] < z1) out.push([x0, b[3], x1, z1]);
  const mz0 = Math.max(z0, b[1]), mz1 = Math.min(z1, b[3]);
  if (b[0] > x0) out.push([x0, mz0, b[0], mz1]);
  if (b[2] < x1) out.push([b[2], mz0, x1, mz1]);
  return out.filter((r) => r[2] - r[0] > 1.5 && r[3] - r[1] > 1.5);
}
const subtractAll = (a, list) => list.reduce((acc, b) => acc.flatMap((r) => subtract(r, b)), [a]);

export class World {
  // era: '2026' (ciudad viva), '2026b' (tras la caída del avión), '2032' (seis años después)
  constructor(renderer, era = '2032') {
    this.era = era; this.e26 = era === '2026'; this.crashed = era !== '2026'; this.old = era === '2032'; this.early = era !== '2032';
    this.r = renderer; this.chunks = new Map(); this.colliders = []; this.raised = []; this.lights = []; this.bulbs = [];
    this.spots = []; this.meshes = []; this.mapShapes = []; this.interiors = INTERIORS; this.grassRects = []; this.signsAt = [];
    this.rand = rng(2037);
  }
  B(x, z) {
    const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
    let b = this.chunks.get(k); if (!b) { b = new Builder(); this.chunks.set(k, b); } return b;
  }
  col(x0, z0, x1, z1, h = 10, y0 = 0, tag) { this.colliders.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y0, y1: y0 + h, tag }); }
  raise(rect, h, kind = 'hard') { this.raised.push({ r: rect, h, kind }); }

  build() {
    const R = this.rand;
    this.buildGround();
    // manzanas
    XB.forEach((xr, xi) => ZB.forEach((zr, zi) => {
      const rect = [xr[0], zr[0], xr[1], zr[1]]; let kind = SPECIAL_BLOCKS[`${xi},${zi}`];
      if (kind === 'ruinas' && this.early) kind = 'instituto';
      if (`${xi},${zi}` === '5,5' && this.crashed) kind = 'crash';
      this.sidewalkAround(rect, kind);
      if (kind === 'placa_catalunya') this.placaCatalunya(rect);
      else if (kind === 'placa_balmes') this.placaBalmes(rect);
      else if (kind === 'torre_lluc') this.torreLluc(rect);
      else if (kind === 'parc') this.parc(rect);
      else if (kind === 'ruinas') this.ruinas(rect);
      else if (kind === 'instituto') this.instituto(rect);
      else if (kind === 'crash') this.crashSite(rect);
      else this.cityBlock(rect, R);
      this.mapShapes.push({ rect, kind: kind ? (kind.startsWith('placa') ? 'plaza' : kind === 'parc' || kind === 'torre_lluc' ? 'park' : 'block') : 'block' });
    }));
    INTERIORS.forEach((it) => this.interior(it));
    this.rambla(R); this.streetProps(R); this.station(); this.edges();
    // colisión perimetral invisible
    const b = BOUNDS; this.col(b.x0 - 5, b.z0 - 5, b.x1 + 5, b.z0, 20); this.col(b.x0 - 5, b.z1, b.x1 + 5, b.z1 + 5, 20);
    this.col(b.x0 - 5, b.z0, b.x0, b.z1, 20); this.col(b.x1, b.z0, b.x1 + 5, b.z1, 20);
    for (const [, bld] of this.chunks) { const m = this.r.createMesh(bld); this.meshes.push(m); this.r.addStatic(m); }
    this.buildGrid(); this.nav = new NavGrid(this);
  }

  // ---------- suelo y aceras ----------
  buildGround() {
    for (let x = BOUNDS.x0; x < BOUNDS.x1; x += CHUNK) for (let z = BOUNDS.z0; z < BOUNDS.z1; z += CHUNK) {
      const x1 = Math.min(x + CHUNK, BOUNDS.x1), z1 = Math.min(z + CHUNK, BOUNDS.z1);
      this.B(x + 1, z + 1).ground(x, z, x1, z1, 0, [0.95, 0.95, 0.95], L.ASPHALT, 7);
    }
    // marcas viales: línea discontinua en calles E-O y pasos de cebra en la Rambla
    for (const s of STREETS_EW) {
      for (let x = BOUNDS.x0 + 4; x < BOUNDS.x1 - 4; x += 6) { if (Math.abs(x) < 15) continue; this.B(x, s.z).box(x, 0.005, s.z, 2.6, 0.01, 0.16, [0.85, 0.84, 0.78], { faces: { front: false, back: false, left: false, right: false } }); }
      for (const xs of [-1, 1]) for (let k = 0; k < 6; k++) this.B(xs * 11, s.z).box(xs * 11, 0.005, s.z - s.w / 2 + 1 + k * (s.w - 2) / 5, 3.5, 0.01, 0.6, [0.88, 0.87, 0.82], { faces: { front: false, back: false, left: false, right: false } });
      this.mapShapes.push({ rect: [BOUNDS.x0, s.z - s.w / 2, BOUNDS.x1, s.z + s.w / 2], kind: 'road', name: s.name });
    }
    for (const s of STREETS_NS) this.mapShapes.push({ rect: [s.x - s.w / 2, BOUNDS.z0 + 8, s.x + s.w / 2, 112], kind: 'road', name: s.name });
    this.mapShapes.push({ rect: [RAMBLA.x0, RAMBLA.z0, RAMBLA.x1, RAMBLA.z1], kind: 'road' });
  }
  sidewalkAround(rect, kind) {
    const e = SIDEWALK, r = [rect[0] - e, rect[1] - e, rect[2] + e, rect[3] + e];
    const green = kind === 'parc' || kind === 'torre_lluc';
    // bordillo + acera de panot
    const b = this.B((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
    b.box((r[0] + r[2]) / 2, 0, (r[1] + r[3]) / 2, r[2] - r[0], CURB, r[3] - r[1], [0.92, 0.92, 0.9], { layers: { top: L.PANOT, side: L.CONCRETE }, tile: [1.6, 1.6] });
    this.raise(r, CURB);
    if (green) { this.B((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2).ground(rect[0], rect[1], rect[2], rect[3], CURB + 0.01, [0.9, 0.95, 0.85], L.GRASS, 5); this.grassRects.push(rect); }
  }

  // ---------- edificios ----------
  building(x0, z0, x1, z1, floors, front, opts = {}) {
    const R = this.rand, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    const b = this.B(cx, cz), tint = opts.tint || [0.92 + R() * 0.12, 0.92 + R() * 0.1, 0.9 + R() * 0.1];
    const fac = opts.facade ?? [L.FACADE_A, L.FACADE_B, L.FACADE_C, L.FACADE_D, L.FACADE_BRICK, L.FACADE_E, L.FACADE_BRICK][(R() * 7) | 0];
    const shop = opts.shop ?? (R() < (this.old ? 0.6 : 0.12) ? L.SHUTTER : L.SHOP);
    const faceOf = { N: 'back', S: 'front', W: 'left', E: 'right' };
    if (!opts.noGround) {
      const layers = { side: L.CONCRETE, top: L.ROOF }; for (const f of [].concat(front)) layers[faceOf[f]] = shop;
      b.box(cx, 0, cz, w, GF, d, tint, { layers, tile: [4, GF], aoBottom: 0.55 });
    }
    const H = floors * FL;
    b.box(cx, GF, cz, w, H, d, tint, { layers: { side: fac, top: L.ROOF, bottom: L.PLASTER_IN }, tile: [3.5, FL], faces: { bottom: true } });
    b.box(cx, GF + H, cz, w + 0.4, 0.35, d + 0.4, [0.8, 0.78, 0.74], { layer: L.CONCRETE, tile: [4, 1] }); // cornisa
    if (!opts.noGround) b.box(cx, GF - 0.25, cz, w + 0.25, 0.25, d + 0.25, [0.75, 0.73, 0.7], { layer: L.CONCRETE, tile: [4, 1], faces: { top: false } }); // imposta
    else { for (const [ox, oz, ww, dd] of [[0, -d / 2, w + 0.25, 0.25], [0, d / 2, w + 0.25, 0.25], [-w / 2, 0, 0.25, d], [w / 2, 0, 0.25, d]]) b.box(cx + ox, GF - 0.25, cz + oz, ww, 0.25, dd, [0.75, 0.73, 0.7], { layer: L.CONCRETE, tile: [4, 1], faces: { top: false } }); }
    if (R() < 0.5) this.roofJunk(b, cx, GF + H + 0.35, cz, w, d);
    if (!opts.noCollider) this.col(x0, z0, x1, z1, GF + H);
    // toldo sobre comercio
    if (!opts.noGround && R() < 0.3) {
      const f = [].concat(front)[0]; const cols = [[0.7, 0.15, 0.12], [0.15, 0.35, 0.6], [0.2, 0.45, 0.25], [0.8, 0.6, 0.15]];
      const c = cols[(R() * cols.length) | 0];
      if (f === 'N') b.box(cx, 3.1, z0 - 0.6, w * 0.8, 0.12, 1.2, c, { layer: L.FABRIC });
      if (f === 'S') b.box(cx, 3.1, z1 + 0.6, w * 0.8, 0.12, 1.2, c, { layer: L.FABRIC });
      if (f === 'W') b.box(x0 - 0.6, 3.1, cz, 1.2, 0.12, d * 0.8, c, { layer: L.FABRIC });
      if (f === 'E') b.box(x1 + 0.6, 3.1, cz, 1.2, 0.12, d * 0.8, c, { layer: L.FABRIC });
    }
    return GF + H;
  }
  roofJunk(b, x, y, z, w, d) {
    const R = this.rand;
    for (let i = 0; i < 2 + R() * 3; i++) b.box(x + (R() - 0.5) * (w - 3), y, z + (R() - 0.5) * (d - 3), 0.9, 0.7, 0.6, [0.75, 0.75, 0.72], { layer: L.CONCRETE });
    if (R() < 0.5) b.cylinder(x + (R() - 0.5) * (w - 4), y, z + (R() - 0.5) * (d - 4), 0.7, 1.5, 10, [0.8, 0.8, 0.85], L.CONCRETE);
    if (R() < 0.4) { b.cylinder(x, y, z, 0.04, 3, 4, C.metal); b.box(x, y + 2.6, z, 1.4, 0.05, 0.05, C.metal); }
  }
  cityBlock(rect, R) {
    const [x0, z0, x1, z1] = rect; const D = Math.min(12, (x1 - x0) / 2 - 0.5, (z1 - z0) / 2 - 0.5);
    const reserved = INTERIORS.map((i) => i.rect);
    const onRambla = x1 === -17 || x0 === 17;
    const lots = [];
    const along = (a0, a1, mk) => { let a = a0; while (a1 - a > 0.5) { let w = [7, 10.5, 14][(R() * 3) | 0]; if (a1 - a - w < 7) w = a1 - a; lots.push(mk(a, a + w)); a += w; } };
    along(x0, x1, (a, b) => ({ r: [a, z0, b, z0 + D], f: 'N' }));
    along(x0, x1, (a, b) => ({ r: [a, z1 - D, b, z1], f: 'S' }));
    along(z0 + D, z1 - D, (a, b) => ({ r: [x0, a, x0 + D, b], f: 'W' }));
    along(z0 + D, z1 - D, (a, b) => ({ r: [x1 - D, a, x1, b], f: 'E' }));
    for (const lot of lots) {
      // los solares que pisan un interior se recortan a su alrededor
      for (const piece of subtractAll(lot.r, reserved)) this.building(...piece, (onRambla ? 4 : 2) + ((R() * 4) | 0), lot.f);
    }
    const inner = [x0 + D, z0 + D, x1 - D, z1 - D];
    if (inner[2] - inner[0] > 0.5 && inner[3] - inner[1] > 0.5) {
      for (const p of subtractAll(inner, reserved)) {
        const cx = (p[0] + p[2]) / 2, cz = (p[1] + p[3]) / 2;
        this.B(cx, cz).box(cx, 0, cz, p[2] - p[0], 6, p[3] - p[1], [0.8, 0.78, 0.75], { layers: { side: L.BRICK, top: L.ROOF }, tile: [4, 3] });
        this.col(...p, 6);
      }
    }
  }
  // Interior jugable: paredes con puerta, suelo, techo, luces y pisos encima
  interior(it) {
    const [x0, z0, x1, z1] = it.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, b = this.B(cx, cz), t = 0.3, H = GF;
    const floorLayer = it.id === 'gym' ? L.GYM : it.id === 'casa' ? L.WOOD : L.TILE;
    b.ground(x0, z0, x1, z1, CURB + 0.005, [1, 1, 1], floorLayer, 3);
    this.raise([x0, z0, x1, z1], CURB);
    const outL = it.id === 'casa' ? L.FACADE_A : L.SHOP, inL = L.PLASTER_IN;
    const wall = (side) => {
      const horiz = side === 'N' || side === 'S';
      const a0 = horiz ? x0 : z0, a1 = horiz ? x1 : z1, fixed = { N: z0, S: z1, W: x0, E: x1 }[side];
      const segs = [];
      if (it.door.side === side) { const d0 = it.door.at - it.door.w / 2, d1 = it.door.at + it.door.w / 2; segs.push([a0, d0, 0, H], [d1, a1, 0, H], [d0, d1, 2.6, H - 2.6]); }
      else segs.push([a0, a1, 0, H]);
      for (const [s0, s1, y0, h] of segs) {
        const len = s1 - s0, mid = (s0 + s1) / 2;
        const layers = horiz ? (side === 'N' ? { back: outL, front: inL, side: L.CONCRETE, top: L.CONCRETE } : { front: outL, back: inL, side: L.CONCRETE, top: L.CONCRETE })
          : (side === 'W' ? { left: outL, right: inL, side: L.CONCRETE, top: L.CONCRETE } : { right: outL, left: inL, side: L.CONCRETE, top: L.CONCRETE });
        const off = side === 'N' || side === 'W' ? t / 2 : -t / 2;
        if (horiz) b.box(mid, y0, fixed + off, len, h, t, [1, 1, 1], { layers, tile: [3.5, 3.5], aoBottom: 0.6 });
        else b.box(fixed + off, y0, mid, t, h, len, [1, 1, 1], { layers, tile: [3.5, 3.5], aoBottom: 0.6 });
        if (y0 === 0) { if (horiz) this.col(s0, fixed + off - t / 2, s1, fixed + off + t / 2, h); else this.col(fixed + off - t / 2, s0, fixed + off + t / 2, s1, h); }
      }
    };
    ['N', 'S', 'W', 'E'].forEach(wall);
    // pisos superiores (con techo visible desde dentro)
    const top = this.building(x0, z0, x1, z1, it.floors, it.door.side, { noGround: true, noCollider: true, facade: it.facade });
    this.col(x0, z0, x1, z1, top - GF, GF);
    // cartel sobre la puerta
    if (it.sign) {
      const d = it.door, w = it.id === 'casa' ? 1.6 : Math.min(8, (d.side === 'N' || d.side === 'S' ? x1 - x0 : z1 - z0) - 1), h = w / 4;
      const pos = { N: [d.at, 3.2, z0 - 0.08, Math.PI], S: [d.at, 3.2, z1 + 0.08, 0], W: [x0 - 0.08, 3.2, d.at, -Math.PI / 2], E: [x1 + 0.08, 3.2, d.at, Math.PI / 2] }[d.side];
      if (it.id === 'casa') pos[1] = 2.9;
      this.sign(pos[0], pos[1] - h / 2, pos[2], w, h, pos[3], it.sign);
    }
    // luz interior (bombilla de generador)
    const ly = H - 0.4;
    this.lights.push({ pos: [cx, ly, cz], radius: Math.max(x1 - x0, z1 - z0) * 0.9, color: it.id === 'gym' ? [2.2, 2.0, 1.7] : [2.0, 1.45, 0.9], kind: 'indoor' });
    this.bulbs.push({ pos: [cx, ly + 0.1, cz], size: [0.25, 0.15, 0.25], kind: 'indoor' });
    this.mapShapes.push({ rect: it.rect, kind: 'interior', name: it.name });
    this.furnish(it, b);
  }
  furnish(it, b) {
    const [x0, z0, x1, z1] = it.rect, y = CURB;
    const fbox = (x, z, w, h, d, c, layer = L.WOOD, collide = true, yy = y) => { b.box(x, yy, z, w, h, d, c, { layer, tile: [1.5, 1.5] }); if (collide) this.col(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h + yy); };
    if (it.id === 'casa' && this.early) {
      // piso de la familia Carpio en 2026: salón con tele, cocina con el desayuno y la habitación de Alex
      const W = (x, z, w, d, h = 3.9) => { b.box(x, y, z, w, h, d, [0.97, 0.94, 0.88], { layer: L.PLASTER_IN, tile: [3, 3] }); this.col(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h); };
      W(-27.9, -113.2, 6.2, 0.15); W(-24.1, -117.6, 0.15, 8.6); W(-24.1, -105.6, 0.15, 3.2); // tabiques (puertas en z -111.8 y -109)
      b.ground(-31, -122, -24.1, -113.2, CURB + 0.008, [0.95, 0.85, 0.75], L.WOOD, 2);
      // habitación de Alex
      fbox(-29.8, -120.3, 1.2, 0.45, 2.1, [0.25, 0.32, 0.55], L.FABRIC); b.box(-29.8, y + 0.45, -121.1, 1.1, 0.14, 0.4, [0.92, 0.92, 0.9], { layer: L.FABRIC }); // cama y almohada
      fbox(-25.6, -121.4, 1.6, 0.75, 0.7, [0.82, 0.78, 0.7]); // escritorio
      b.box(-25.6, y + 0.75, -121.55, 0.6, 0.38, 0.05, [0.06, 0.06, 0.07]); b.box(-25.6, y + 0.77, -121.52, 0.54, 0.32, 0.01, [0.25, 0.45, 0.9]); b.box(-25.6, y + 0.75, -121.2, 0.45, 0.02, 0.15, [0.2, 0.2, 0.2]); // ordenador y teclado
      for (let k = 0; k < 5; k++) b.box(-26.2 + k * 0.06, y + 0.75, -121.6, 0.05, 0.25 + (k % 3) * 0.04, 0.2, [[0.7, 0.2, 0.2], [0.2, 0.4, 0.7], [0.9, 0.8, 0.3], [0.3, 0.6, 0.3], [0.9, 0.9, 0.9]][k]); // libros de texto
      b.box(-25.0, y + 0.75, -121.3, 0.3, 0.03, 0.22, [0.95, 0.95, 0.92]); // apuntes
      for (const dz of [-0.2, 0.2]) b.sphere(-24.3, 1.45, -119.8 + dz, 0.11, 0.13, 0.1, 10, [0.75, 0.1, 0.1]); b.box(-24.25, 1.6, -119.8, 0.03, 0.2, 0.03, [0.3, 0.3, 0.3]); // guantes de boxeo colgados
      b.box(-28, y + 0.45, -121.6, 0.42, 0.04, 0.42, [0.35, 0.35, 0.38]); b.box(-28, y + 0.45, -121.8, 0.42, 0.5, 0.04, [0.35, 0.35, 0.38]); b.box(-28, y + 0.5, -121.6, 0.4, 0.06, 0.35, [0.2, 0.25, 0.45], { layer: L.FABRIC }); // silla con ropa
      for (let k = 0; k < 4; k++) b.box(-30.93, 1.3 + (k % 2) * 0.35, -116.8 + k * 0.45, 0.02, 0.24, 0.32, [0.95, 0.93, 0.88]); // fotos familiares
      b.box(-24.25, 1.2, -115.4, 0.03, 0.9, 0.7, [1, 1, 1], { layers: { left: signLayer('tintorer26'), right: signLayer('tintorer26'), side: L.CONCRETE } }); // póster del club
      b.box(-27.6, 1.0, -121.93, 1.6, 1.3, 0.04, [1, 1, 1], { layer: L.GLASS }); b.box(-27.6, 1.0, -121.95, 1.75, 1.45, 0.02, [0.85, 0.85, 0.82]); // ventana
      this.bulbs.push({ pos: [-27.6, 1.0, -121.9], size: [1.55, 1.25, 0.02], kind: 'window' });
      // cocina
      fbox(-29.4, -106.6, 1.4, 0.76, 0.9, [0.85, 0.82, 0.76]); for (const dz of [-0.75, 0.75]) b.box(-29.4, y, -106.6 + dz, 0.42, 0.45, 0.42, [0.55, 0.42, 0.3], { layer: L.WOOD });
      fbox(-30.6, -109.5, 0.6, 0.9, 2.6, [0.92, 0.92, 0.9], L.WHITE); fbox(-30.5, -105, 0.7, 1.8, 0.7, [0.9, 0.9, 0.92], L.WHITE); // encimera y nevera
      b.box(-30.6, y + 0.9, -109.8, 0.4, 0.3, 0.3, [0.25, 0.25, 0.28]); // cafetera
      // salón
      fbox(-18.4, -116, 0.9, 0.45, 2.3, [0.55, 0.5, 0.45], L.FABRIC); b.box(-18.0, y + 0.45, -116, 0.25, 0.45, 2.3, [0.52, 0.47, 0.42], { layer: L.FABRIC });
      fbox(-21.8, -116, 0.45, 0.55, 1.6, [0.3, 0.25, 0.2]); b.box(-21.85, y + 0.55, -116, 0.06, 0.65, 1.15, [0.05, 0.05, 0.06]);
      fbox(-20, -116, 0.6, 0.4, 1.1, [0.6, 0.5, 0.4]); b.box(-20, y, -113.5, 1.8, 0.02, 1.2, [0.55, 0.2, 0.18], { layer: L.FABRIC });
      b.cylinder(-23.4, y, -121.5, 0.25, 0.35, 10, [0.5, 0.35, 0.25]); b.sphere(-23.4, y + 0.7, -121.5, 0.4, 0.45, 0.4, 8, [0.6, 0.8, 0.5], L.LEAVES); // planta
      this.anchors = { bed: [-29.8, CURB, -120.3], backpack: [-27.2, CURB, -119.6], table: [-29.4, CURB, -106.6], tv: [-21.81, CURB + 0.875, -116], mom: [-29.6, CURB, -108.2], photo: [-30.9, 1.45, -116.3], door: [-15.3, CURB, -110], sofa: [-18.5, CURB, -116] };
    } else if (it.id === 'casa') {
      fbox(-28.6, -116, 1.0, 0.45, 2.4, [0.45, 0.32, 0.28], L.FABRIC); fbox(-29.2, -116, 0.35, 0.9, 2.4, [0.42, 0.3, 0.26], L.FABRIC, false); // sofá
      fbox(-26.4, -116, 0.7, 0.42, 1.2, [0.7, 0.6, 0.5]); // mesita
      b.box(-26.4, y + 0.42, -116.3, 0.08, 0.03, 0.16, [0.1, 0.1, 0.1]); // teléfono móvil
      fbox(-27, -121.4, 1.8, 2.1, 0.6, [0.6, 0.45, 0.3]); // armario
      fbox(-19, -121.2, 2.0, 0.5, 1.0, [0.8, 0.8, 0.78], L.FABRIC); // colchón
      fbox(-30.4, -107, 0.6, 1.0, 1.8, [0.85, 0.85, 0.85], L.WHITE); // nevera/cocina
      fbox(-30.4, -109.5, 0.6, 0.9, 2.6, [0.6, 0.55, 0.5]); // encimera
      b.box(-24, y, -105, 1.2, 0.02, 0.8, [0.6, 0.15, 0.15], { layer: L.FABRIC }); // alfombra
      for (let i = 0; i < 3; i++) b.box(-31 + 0.05, 1.4 + i * 0.4, -113 + i * 0.7, 0.04, 0.3, 0.22, [0.9, 0.9, 0.85]); // fotos
      // tabique del dormitorio (con hueco de puerta), tele, mesa de cocina, lámpara y recuerdos de boxeo
      b.box(-27.6, y, -119.2, 6.8, 3.9, 0.15, [0.95, 0.92, 0.86], { layer: L.PLASTER_IN, tile: [3, 3] }); this.col(-31, -119.3, -24.2, -119.1, 3.9);
      b.box(-19.6, y, -119.2, 4.8, 3.9, 0.15, [0.95, 0.92, 0.86], { layer: L.PLASTER_IN, tile: [3, 3] }); this.col(-22, -119.3, -17.2, -119.1, 3.9);
      b.box(-23.1, 2.4 + y, -119.2, 2.2, 1.5, 0.15, [0.95, 0.92, 0.86], { layer: L.PLASTER_IN, tile: [3, 3] });
      fbox(-24.2, -116, 0.5, 0.6, 1.6, [0.3, 0.25, 0.2]); b.box(-24.25, y + 0.6, -116, 0.08, 0.75, 1.3, [0.05, 0.05, 0.06]); // mueble y tele apagada
      fbox(-29.5, -106.2, 1.2, 0.76, 0.9, [0.55, 0.42, 0.3]); for (const dz of [-0.75, 0.75]) b.box(-29.5, y, -106.2 + dz, 0.42, 0.45, 0.42, [0.4, 0.3, 0.22], { layer: L.WOOD }); // mesa y sillas
      b.box(-29.5, y + 0.76, -106.3, 0.25, 0.12, 0.25, [0.8, 0.3, 0.2]); // bote de tomate
      b.cylinder(-30.4, y, -113.2, 0.03, 1.6, 6, [0.2, 0.2, 0.2]); b.cylinder(-30.4, y + 1.5, -113.2, 0.25, 0.3, 10, [0.9, 0.85, 0.7], L.FABRIC, 0.15);
      b.box(-17.35, 1.2, -114, 0.04, 1.2, 0.9, [1, 1, 1], { layers: { left: signLayer('gym'), right: signLayer('gym'), side: L.CONCRETE } }); // cartel de velada
      for (const dz of [-0.25, 0.25]) b.sphere(-17.5, 1.55, -111.6 + dz, 0.12, 0.14, 0.11, 10, [0.75, 0.1, 0.1]); // guantes colgados
      b.box(-31, y, -113, 0.03, 1.0, 1.2, [1, 1, 1], { layers: { right: L.POSTERS, side: L.CONCRETE } }); // fotos y recortes del convoy
      this.spots.push({ type: 'sofa', pos: [-28.3, y, -116], yaw: Math.PI / 2 });
    }
    if (it.id === 'gym') {
      // ring
      const rx = 32, rz = -69, rs = 7;
      b.box(rx, y, rz, rs, 0.9, rs, [1, 1, 1], { layers: { top: L.RING, side: L.WOOD }, tile: [rs, rs] });
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cylinder(rx + px * rs / 2, y + 0.9, rz + pz * rs / 2, 0.08, 1.4, 8, [0.8, 0.1, 0.1]);
      for (let k = 0; k < 3; k++) { const hh = y + 1.25 + k * 0.35; b.box(rx, hh, rz - rs / 2, rs, 0.04, 0.04, [0.9, 0.9, 0.9]); b.box(rx, hh, rz + rs / 2, rs, 0.04, 0.04, [0.9, 0.9, 0.9]); b.box(rx - rs / 2, hh, rz, 0.04, 0.04, rs, [0.9, 0.9, 0.9]); b.box(rx + rs / 2, hh, rz, 0.04, 0.04, rs, [0.9, 0.9, 0.9]); }
      this.col(rx - rs / 2, rz - rs / 2, rx + rs / 2, rz + rs / 2, 2.4);
      // sacos de boxeo
      for (const [sx, sz] of [[21, -79], [25, -79], [21, -59]]) { b.cylinder(sx, y + 0.6, sz, 0.3, 1.2, 12, [0.55, 0.12, 0.1], L.FABRIC); b.cylinder(sx, y + 1.8, sz, 0.015, 2.2, 4, C.metal, 0, 0.015, false); this.col(sx - 0.3, sz - 0.3, sx + 0.3, sz + 0.3, 2); this.spots.push({ type: 'bag', pos: [sx + 0.9, y, sz], yaw: -Math.PI / 2 }); }
      fbox(40.5, -76, 1.0, 0.5, 3.0, [0.2, 0.2, 0.22], L.FABRIC); // banco
      fbox(37, -62, 1.6, 0.75, 0.9, [0.55, 0.4, 0.3]); // mesa de Gratrock
      b.box(37.4, y + 0.75, -62, 0.4, 0.06, 0.25, [0.3, 0.55, 0.3]); // fajo de billetes
      for (let i = 0; i < 4; i++) b.box(42.8, 1.0 + i * 0.5, -66 + i, 0.05, 0.4, 0.3, [0.9, 0.85, 0.7], { layer: L.POSTERS }); // carteles de veladas
      b.box(42.83, 0.4, -72, 0.04, 2.6, 6, [1, 1, 1], { layer: L.GRAFFITI }); // mural
      this.spots.push({ type: 'gymChair', pos: [38.4, y, -62], yaw: -Math.PI / 2 });
    }
    if (it.id === 'paki') {
      for (let i = 0; i < 3; i++) { const sx = -29 + i * 3; fbox(sx, -26.5, 0.6, 1.9, 4.0, [0.75, 0.75, 0.78], L.WHITE); for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) b.box(sx + (j % 2 ? 0.2 : -0.2), y + 0.25 + k * 0.45, -28.2 + j * 0.62, 0.22, 0.28, 0.4, [[0.8, 0.2, 0.2], [0.9, 0.8, 0.2], [0.2, 0.5, 0.8], [0.3, 0.7, 0.3], [0.9, 0.5, 0.1]][(i + k + j) % 5]); }
      fbox(-18.2, -30.5, 0.7, 1.9, 4.5, [0.4, 0.5, 0.6], L.WHITE); // neveras
      b.box(-18.55, y + 0.1, -30.5, 0.02, 1.7, 4.3, [0.6, 0.8, 0.9]);
      fbox(-21.5, -24.2, 3.2, 1.0, 0.7, [0.55, 0.42, 0.3]); // mostrador
      b.box(-21.5, y + 1.0, -24.2, 0.45, 0.35, 0.35, [0.2, 0.2, 0.2]); // caja registradora
      this.spots.push({ type: 'shopkeeper', pos: [-21.5, y, -25.2], yaw: 0 });
    }
    if (it.id === 'bar') {
      fbox(-31, 41.5, 6, 1.1, 0.8, [0.45, 0.3, 0.2]); // barra
      for (let i = 0; i < 3; i++) { this.table(b, -26 + i * 3, 34, true); }
      this.spots.push({ type: 'bartender', pos: [-31, y, 42.6], yaw: 0 });
    }
  }
  table(b, x, z, chairs = true) {
    const y = CURB; b.cylinder(x, y, z, 0.05, 0.72, 6, C.metal, 0, 0.05, false); b.cylinder(x, y + 0.72, z, 0.45, 0.03, 14, [0.85, 0.85, 0.8]);
    this.col(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0.75);
    if (chairs) for (const a of [0, Math.PI]) { const cx = x + Math.cos(a) * 0.85, cz = z + Math.sin(a) * 0.85; b.box(cx, y + 0.42, cz, 0.42, 0.05, 0.42, [0.7, 0.7, 0.72]); b.box(cx + Math.cos(a) * 0.2, y + 0.45, cz, 0.04, 0.45, 0.42, [0.7, 0.7, 0.72]); for (const [lx, lz] of [[-0.18, -0.18], [0.18, 0.18], [-0.18, 0.18], [0.18, -0.18]]) b.box(cx + lx, y, cz + lz, 0.03, 0.42, 0.03, C.metal); this.spots.push({ type: 'terrace', pos: [cx, y, cz], yaw: Math.atan2(-(x - cx), (z - cz)) + Math.PI }); }
  }

  // ---------- mobiliario urbano ----------
  sign(x, y, z, w, h, rot, id) {
    const ALT = { barnasud: 'barnasud26', bar: 'bar26', farmacia: 'farmacia26', castell: 'castell26', vilad: 'vilad26', gavamar: 'gavamar26', tintorer: 'tintorer26' };
    if (this.early && ['perill', 'mercat'].includes(id)) return;
    if (this.early && ALT[id]) id = ALT[id];
    const b = this.B(x, z);
    b.box(x, y, z, w, h, 0.06, [1, 1, 1], { rot, layers: { front: signLayer(id), back: L.CONCRETE, side: L.CONCRETE, top: L.CONCRETE } });
    this.signsAt.push({ id, pos: [x, y, z] });
  }
  tree(x, z, h = 7, wild = 0) {
    if (!this.old) wild = 0;
    const b = this.B(x, z), R = this.rand, y = CURB;
    b.cylinder(x, y, z, 0.22, h * 0.55, 8, [0.55, 0.47, 0.38], L.WOOD, 0.16);
    const n = 3 + ((R() * 3) | 0);
    for (let i = 0; i < n; i++) { const a = R() * 6.28, d = R() * 1.4; const s = 1.6 + R() * 1.4 + wild; b.sphere(x + Math.cos(a) * d, y + h * 0.6 + R() * h * 0.35, z + Math.sin(a) * d, s, s * 0.8, s, 8, [0.75 + R() * 0.2, 0.85 + R() * 0.2, 0.6], L.LEAVES, 0.6); }
    this.col(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 4);
  }
  bush(x, z, s = 1) { const b = this.B(x, z), R = this.rand; for (let i = 0; i < 3; i++) b.sphere(x + (R() - 0.5) * s, CURB + 0.3 * s, z + (R() - 0.5) * s, 0.7 * s, 0.55 * s, 0.7 * s, 7, [0.7, 0.8 + R() * 0.2, 0.55], L.LEAVES, 0.5); }
  lamp(x, z, rot = 0, double = false, broken) {
    const b = this.B(x, z), h = 6.5; broken = (broken ?? this.rand() < 0.3) && this.old;
    b.cylinder(x, CURB, z, 0.09, h, 8, [0.22, 0.24, 0.25], L.WHITE, 0.06);
    const arms = double ? [rot, rot + Math.PI] : [rot];
    for (const a of arms) {
      const dx = Math.sin(a) * 1.2, dz = -Math.cos(a) * 1.2;
      b.box(x + dx / 2, CURB + h - 0.1, z + dz / 2, Math.abs(dx) + 0.08, 0.08, Math.abs(dz) + 0.08, [0.22, 0.24, 0.25]);
      b.box(x + dx, CURB + h - 0.25, z + dz, 0.5, 0.18, 0.5, [0.2, 0.2, 0.2]);
      this.bulbs.push({ pos: [x + dx, CURB + h - 0.34, z + dz], size: [0.4, 0.06, 0.4], kind: 'street', broken });
      if (!broken) this.lights.push({ pos: [x + dx, CURB + h - 0.6, z + dz], radius: 15, color: [1.9, 1.25, 0.65], kind: 'street' });
    }
    this.col(x - 0.12, z - 0.12, x + 0.12, z + 0.12, h);
  }
  bench(x, z, rot) {
    const b = this.B(x, z), y = CURB, c = Math.cos(rot), s = Math.sin(rot);
    b.box(x, y + 0.42, z, 1.8, 0.07, 0.45, [0.75, 0.6, 0.45], { rot, layer: L.WOOD });
    b.box(x - s * 0.22, y + 0.5, z - c * 0.22, 1.8, 0.4, 0.06, [0.75, 0.6, 0.45], { rot, layer: L.WOOD });
    for (const k of [-0.75, 0.75]) b.box(x + c * k, y, z - s * k, 0.06, 0.42, 0.45, [0.2, 0.2, 0.2], { rot });
    const hw = Math.abs(c) * 0.9 + Math.abs(s) * 0.25, hd = Math.abs(s) * 0.9 + Math.abs(c) * 0.25;
    this.col(x - hw, z - hd, x + hw, z + hd, 0.9);
    for (const k of [-0.45, 0.45]) this.spots.push({ type: 'bench', pos: [x + c * k + s * 0.35, y, z - s * k + c * 0.35], yaw: rot });
  }
  car(x, z, rot, color, wreck = this.rand() < 0.4) {
    if (!this.old) wreck = false;
    const R = this.rand, type = ['compacto', 'compacto', 'utilitario', 'suv', 'furgoneta', 'taxi'][(R() * 6) | 0];
    const veh = buildVehicle(type, { paint: color, wreck, seed: (R() * 1e6) | 0 });
    const M = m4.create(); M[12] = x; M[13] = 0; M[14] = z; m4.rotY(M, M, rot); this.B(x, z).appendT(veh, M);
    const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), T = { furgoneta: [1, 2.5] }[type] || [0.9, 2.1];
    this.col(x - (c * T[0] + s * T[1]), z - (s * T[0] + c * T[1]), x + (c * T[0] + s * T[1]), z + (s * T[0] + c * T[1]), 1.6, 0, 'car');
  }
  bus(x, z, rot) {
    if (!this.old) return;
    const M = m4.create(); M[12] = x; M[14] = z; m4.rotY(M, M, rot); this.B(x, z).appendT(buildVehicle('bus', { wreck: true, seed: 5 }), M);
    const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), hw = c * 1.3 + s * 6, hd = s * 1.3 + c * 6;
    this.col(x - hw, z - hd, x + hw, z + hd, 3.3);
  }
  container(x, z, rot, kind) {
    const b = this.B(x, z), col = { resto: [0.45, 0.47, 0.45], vidre: [0.3, 0.6, 0.3], paper: [0.25, 0.4, 0.75], envasos: [0.9, 0.75, 0.15] }[kind] || [0.45, 0.47, 0.45];
    b.box(x, 0, z, 1.6, 1.4, 1.1, col, { rot, layer: L.WHITE, aoBottom: 0.5 }); b.box(x, 1.4, z, 1.65, 0.12, 1.15, col.map((v) => v * 0.8), { rot });
    const R = this.rand; for (let i = 0; i < 3; i++) if (R() < 0.6) b.sphere(x + (R() - 0.5) * 2.4, 0.25, z + (R() - 0.5) * 2.4, 0.35, 0.3, 0.35, 6, [0.12, 0.12, 0.13]);
    this.col(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 1.5);
  }
  barricade(x0, z0, x1, z1) {
    if (this.early) return this.obras(x0, z0, x1, z1);
    const R = this.rand, len = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0);
    for (let t = 0; t < len; t += 4.5) {
      const x = x0 + (x1 - x0) * (t / len), z = z0 + (z1 - z0) * (t / len), k = R();
      if (k < 0.35) this.car(x, z, rot + (R() - 0.5) * 0.6, [0.5 + R() * 0.4, 0.4 + R() * 0.3, 0.3], true);
      else if (k < 0.7) { const b = this.B(x, z); b.box(x, 0, z, 2.4, 2.6, 4.2, [0.55, 0.3 + R() * 0.3, 0.2], { rot, layer: L.RUST }); }
      else { const b = this.B(x, z); for (let i = 0; i < 3; i++) b.box(x, i * 0.35, z, 1.2 - i * 0.2, 0.35, 3.6, [0.6, 0.55, 0.42], { rot, layer: L.FABRIC }); }
    }
    this.col(Math.min(x0, x1) - 1.5, Math.min(z0, z1) - 1.5, Math.max(x0, x1) + 1.5, Math.max(z0, z1) + 1.5, 3);
  }
  obras(x0, z0, x1, z1) { // vallas de obra, conos y cartel (Gavà 2026)
    const len = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0);
    for (let t = 0; t <= len; t += 2.1) { const x = x0 + (x1 - x0) * (t / len), z = z0 + (z1 - z0) * (t / len), b = this.B(x, z); b.box(x, 0.45, z, 0.08, 0.5, 2, [1, 1, 1], { rot, layers: { side: L.HAZARD, left: L.HAZARD, right: L.HAZARD, top: L.WHITE }, tile: [2, 0.5] }); for (const k of [-0.9, 0.9]) b.box(x + Math.sin(rot) * k, 0, z + Math.cos(rot) * k, 0.06, 0.45, 0.06, [0.9, 0.9, 0.9], { rot }); b.cylinder(x + Math.cos(rot) * 0.9, 0, z - Math.sin(rot) * 0.9, 0.16, 0.55, 8, [0.95, 0.4, 0.1], L.WHITE, 0.02, true); }
    this.col(Math.min(x0, x1) - 0.6, Math.min(z0, z1) - 0.6, Math.max(x0, x1) + 0.6, Math.max(z0, z1) + 0.6, 1.2);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; this.sign(mx + Math.cos(rot) * 0.2, 1.1, mz - Math.sin(rot) * 0.2, 1.6, 0.4, rot + Math.PI / 2, 'obres');
  }
  wallPanel(x, z, w, h, rot, layer) {
    if (this.early && layer === L.POSTERS) return; this.B(x, z).box(x, CURB, z, w, h, 0.2, [1, 1, 1], { rot, layers: { front: layer, back: layer, side: L.CONCRETE, top: L.CONCRETE }, tile: [w, h] }); const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)); this.col(x - (c * w + s * 0.2) / 2, z - (s * w + c * 0.2) / 2, x + (c * w + s * 0.2) / 2, z + (s * w + c * 0.2) / 2, h); }
  tent(x, z, s = 1, color = [0.35, 0.45, 0.3]) { if (!this.old) return; this.B(x, z).cylinder(x, CURB, z, 1.4 * s, 1.6 * s, 4, color, L.FABRIC, 0.02, false); this.col(x - s, z - s, x + s, z + s, 1.5); }
  fireBarrel(x, z) { if (!this.old) return; this.B(x, z).cylinder(x, CURB, z, 0.32, 0.9, 10, [0.8, 0.7, 0.6], L.RUST); this.col(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 1); this.lights.push({ pos: [x, 1.6, z], radius: 9, color: [3.2, 1.4, 0.4], kind: 'fire' }); this.bulbs.push({ pos: [x, 1.1, z], size: [0.4, 0.25, 0.4], kind: 'fire' }); this.spots.push({ type: 'camp', pos: [x + 1.3, CURB, z], yaw: Math.PI / 2 }, { type: 'camp', pos: [x - 1.3, CURB, z], yaw: -Math.PI / 2 }); }
  rubble(x, z, s = 1) { if (this.e26) return; const b = this.B(x, z), R = this.rand; for (let i = 0; i < 7; i++) b.box(x + (R() - 0.5) * 4 * s, 0, z + (R() - 0.5) * 4 * s, (0.5 + R() * 1.5) * s, (0.3 + R() * 0.9) * s, (0.5 + R() * 1.5) * s, [0.7, 0.68, 0.65], { rot: R() * 3, layer: L.CONCRETE }); this.col(x - 1.8 * s, z - 1.8 * s, x + 1.8 * s, z + 1.8 * s, 1.2 * s); }
  generator(x, z) { if (!this.old) return; const b = this.B(x, z); b.box(x, CURB, z, 1.1, 0.8, 0.7, [0.85, 0.6, 0.15], { layer: L.RUST }); this.col(x - 0.6, z - 0.4, x + 0.6, z + 0.4, 0.9); }

  // ---------- zonas especiales ----------
  rambla(R) {
    const { z0, z1, promenade: p } = RAMBLA;
    this.B(0, 0); // asegura chunk
    for (let z = z0; z < z1; z += CHUNK) { const zz = Math.min(z + CHUNK, z1); this.B(0, (z + zz) / 2).box(0, 0, (z + zz) / 2, p * 2, CURB, zz - z, [0.95, 0.94, 0.9], { layers: { top: L.PANOT, side: L.CONCRETE }, tile: [1.6, 1.6] }); }
    this.raise([-p, z0, p, z1], CURB); this.mapShapes.push({ rect: [-p, z0, p, z1], kind: 'promenade' });
    const isStreet = (z) => STREETS_EW.some((s) => Math.abs(z - s.z) < s.w / 2 + 2);
    for (let z = z0 + 6; z < z1 - 4; z += 10) {
      if (isStreet(z)) continue;
      for (const x of [-4.6, 4.6]) this.tree(x, z + (R() - 0.5), 8 + R() * 3, R() < 0.3 ? 0.6 : 0);
      if (R() < 0.6) this.bench(R() < 0.5 ? -2.2 : 2.2, z + 5, R() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    }
    for (let z = z0 + 10; z < z1; z += 24) if (!isStreet(z)) this.lamp(0, z, Math.PI / 2, true);
    // terraza del Bar La Rambla
    for (let i = 0; i < 4; i++) this.table(this.B(-4, 34), -5 + (i % 2) * 3, 31 + ((i / 2) | 0) * 4);
    this.B(-3.5, 33).box(-3.5, 2.5, 33, 6, 0.08, 9, [0.75, 0.2, 0.15], { layer: L.FABRIC }); for (const [px, pz] of [[-6.4, 29], [-0.6, 29], [-6.4, 37], [-0.6, 37]]) this.B(px, pz).cylinder(px, CURB, pz, 0.05, 2.4, 6, C.metal, 0, 0.05, false);
    this.generator(-1.5, 40); this.lights.push({ pos: [-3.5, 2.3, 33], radius: 10, color: [2.2, 1.5, 0.8], kind: 'indoor' });
    // quiosco
    const k = this.B(3, -10); k.box(3, CURB, -10, 2.6, 2.6, 2.6, [0.25, 0.45, 0.3], { layer: L.RUST }); k.box(3, CURB + 2.6, -10, 3.4, 0.15, 3.4, [0.2, 0.35, 0.25]); this.col(1.7, -11.3, 4.3, -8.7, 2.8);
    this.wallPanel(-3, -60, 4, 2.2, 0, L.POSTERS); if (this.old) this.wallPanel(3, 55, 4, 2.2, Math.PI / 2, L.GRAFFITI);
    for (const s of STREETS_EW) { if (s.z > 95) continue; this.sign(16.5, 2.4, s.z - s.w / 2 - 1.2, 2.4, 0.6, Math.PI / 2, 'rambla'); }
    // tráfico abandonado
    const cols = [[0.75, 0.75, 0.78], [0.2, 0.25, 0.5], [0.6, 0.12, 0.1], [0.9, 0.9, 0.88], [0.15, 0.15, 0.15], [0.5, 0.55, 0.3]];
    for (let z = z0 + 15; z < z1 - 10; z += 9 + R() * 14) { if (isStreet(z) || Math.abs(z + 69) < 6 || Math.abs(z + 110) < 6) continue; const side = R() < 0.5 ? -1 : 1; this.car(side * (8.6 + R() * 0.8), z, (side > 0 ? Math.PI : 0) + (R() - 0.5) * 0.5, cols[(R() * cols.length) | 0]); }
    this.bus(11, -28, Math.PI + 0.12);
    // carteles de zonas
    this.sign(0, 2.6, -188, 6, 1.5, 0, 'tintorer'); this.barricade(-15, -190, 15, -190);
  }
  streetProps(R) {
    const kinds = ['resto', 'vidre', 'paper', 'envasos'];
    for (const s of STREETS_EW) {
      for (let x = BOUNDS.x0 + 14; x < BOUNDS.x1 - 10; x += 28) { if (Math.abs(x) < 22) continue; this.lamp(x, s.z - s.w / 2 - 1.2, Math.PI); if (R() < 0.5) this.lamp(x + 14, s.z + s.w / 2 + 1.2, 0); }
      for (let x = BOUNDS.x0 + 8; x < BOUNDS.x1 - 8; x += 7 + R() * 16) { if (Math.abs(x) < 20 || STREETS_NS.some((n) => Math.abs(x - n.x) < n.w / 2 + 3)) continue; if (R() < 0.45) this.car(x, s.z + (R() < 0.5 ? -1 : 1) * (s.w / 2 - 1.6), Math.PI / 2 + (R() - 0.5) * 0.3, [0.3 + R() * 0.6, 0.3 + R() * 0.5, 0.3 + R() * 0.5]); }
      for (let i = 0; i < 3; i++) { const x = (R() < 0.5 ? -1 : 1) * (25 + R() * 110); this.container(x, s.z - s.w / 2 - 1.3, 0, kinds[(R() * 4) | 0]); }
    }
    for (const s of STREETS_NS) for (let z = -170; z < 90; z += 30) if (!STREETS_EW.some((e) => Math.abs(z - e.z) < e.w)) this.lamp(s.x - s.w / 2 - 1.2, z, Math.PI / 2);
    // contenedores junto al Paki y la casa (detalle de barrio)
    this.container(-14.8, -45, Math.PI / 2, 'resto'); this.container(-14.8, -96, Math.PI / 2, 'envasos'); this.container(14.8, -86, Math.PI / 2, 'paper');
    if (this.old) this.wallPanel(-17.15, -126, 6, 3.6, Math.PI / 2, L.GRAFFITI); this.wallPanel(-34.5, -40 + 5.5, 4, 2.4, 0, L.POSTERS);
    this.fireBarrel(-75, -60); this.fireBarrel(30, 5); this.generator(-36, -21);
    this.sign(-75, 2.8, -48, 2.4, 0.6, 0, 'major'); this.sign(-14.8, 2.6, -36, 2.4, 0.6, 0, 'perruq');
  }
  placaCatalunya(rect) {
    const [x0, z0, x1, z1] = rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, b = this.B(cx, cz);
    b.box(cx, CURB, cz, x1 - x0, 0.02, z1 - z0, [0.98, 0.96, 0.92], { layers: { top: L.PANOT }, tile: [1.6, 1.6], faces: { front: false, back: false, left: false, right: false } });
    b.cylinder(cx, CURB, cz, 4.2, 0.6, 24, [0.85, 0.83, 0.8], L.CONCRETE); b.cylinder(cx, CURB + 0.5, cz, 3.8, 0.12, 24, [0.25, 0.3, 0.28]); b.cylinder(cx, CURB, cz, 0.5, 2.4, 10, [0.8, 0.78, 0.74], L.CONCRETE);
    this.col(cx - 4.2, cz - 4.2, cx + 4.2, cz + 4.2, 0.8);
    for (let a = 0; a < 8; a++) { const ang = a / 8 * 6.283; this.tree(cx + Math.cos(ang) * 13, cz + Math.sin(ang) * 12, 7 + this.rand() * 2); if (a % 2 === 0) this.bench(cx + Math.cos(ang + 0.4) * 8, cz + Math.sin(ang + 0.4) * 8, -ang - Math.PI / 2 - 0.4); }
    // mesa de dominó de los abuelos
    const tx = x0 + 9, tz = z1 - 8; b.box(tx, CURB, tz, 1.1, 0.75, 1.1, [0.6, 0.5, 0.4], { layer: L.WOOD }); this.col(tx - 0.55, tz - 0.55, tx + 0.55, tz + 0.55, 0.8);
    for (let i = 0; i < 7; i++) b.box(tx - 0.3 + i * 0.1, CURB + 0.75, tz + (i % 2) * 0.1, 0.045, 0.02, 0.09, [0.95, 0.95, 0.92]);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, sx = tx + Math.cos(a) * 0.95, sz = tz + Math.sin(a) * 0.95; b.cylinder(sx, CURB, sz, 0.2, 0.45, 8, [0.4, 0.4, 0.45]); this.spots.push({ type: 'domino', pos: [sx, CURB, sz], yaw: Math.atan2(tx - sx, -(tz - sz)) }); }
    this.lamp(x0 + 2, z0 + 2, Math.PI * 0.75); this.lamp(x1 - 2, z1 - 2, -Math.PI / 4); this.lamp(x0 + 2, z1 - 2, Math.PI / 4); this.lamp(x1 - 2, z0 + 2, -Math.PI * 0.75);
    this.tent(x1 - 6, z0 + 6, 1, [0.5, 0.35, 0.25]); this.tent(x1 - 10, z0 + 5, 0.9); this.fireBarrel(x1 - 8, z0 + 10);
    this.sign(x0 + 1, 2.3, z0 + 0.5, 2.4, 0.6, Math.PI, 'placat'); this.wallPanel(x1 - 1, cz, 6, 2.5, Math.PI / 2, L.POSTERS);
    for (const [sx, sz] of [[x0 + 5, z0 + 5], [cx + 9, cz + 1], [cx - 9, cz - 3]]) this.spots.push({ type: 'chat', pos: [sx, CURB, sz], yaw: 0 });
    this.spots.push({ type: 'smoke', pos: [x0 + 3, CURB, cz], yaw: Math.PI / 2 }, { type: 'argue', pos: [cx + 6, CURB, z1 - 5], yaw: 0 });
  }
  placaBalmes(rect) {
    const [x0, z0, x1, z1] = rect, cx = (x0 + x1) / 2, b = this.B(cx, (z0 + z1) / 2);
    b.box(cx, CURB, (z0 + z1) / 2, x1 - x0, 0.02, z1 - z0, [0.95, 0.93, 0.9], { layers: { top: L.PANOT }, tile: [1.6, 1.6], faces: { front: false, back: false, left: false, right: false } });
    // Ajuntament: edificio noble con soportales
    const az1 = z0 + 13; b.box(cx, 0, (z0 + az1) / 2 - 1, x1 - x0 - 4, 11, az1 - z0 - 2, [1, 0.97, 0.9], { layers: { side: L.FACADE_D, top: L.ROOF }, tile: [3.5, 3.6] });
    b.box(cx, 11, (z0 + az1) / 2 - 1, x1 - x0 - 3.4, 0.6, az1 - z0 - 1.4, [0.85, 0.82, 0.76], { layer: L.CONCRETE });
    b.box(cx, 11.6, (z0 + az1) / 2, 6, 2.2, 1.5, [0.9, 0.88, 0.82], { layer: L.CONCRETE }); b.cylinder(cx, 11.6, (z0 + az1) / 2, 0.05, 6, 4, C.metal);
    b.box(cx + 0.7, 15.6, (z0 + az1) / 2, 1.4, 0.9, 0.02, [0.85, 0.7, 0.2]); for (let i = 0; i < 4; i++) b.box(cx + 0.7, 15.65 + i * 0.22, (z0 + az1) / 2 + 0.012, 1.4, 0.09, 0.01, [0.75, 0.12, 0.1]); // senyera hecha jirones
    for (let i = 0; i < 6; i++) b.cylinder(x0 + 5 + i * ((x1 - x0 - 10) / 5), CURB, az1 - 1.2, 0.3, 4, 10, [0.9, 0.88, 0.82], L.CONCRETE);
    this.col(x0 + 2, z0, x1 - 2, az1 - 2, 12);
    this.sign(cx, 4.4, az1 - 2.05, 7, 1.0, 0, 'ajuntament');
    // mercadillo clandestino
    for (let i = 0; i < 3; i++) { const sx = x0 + 7 + i * 10, sz = z1 - 8; b.box(sx, CURB, sz, 3, 0.9, 1.2, [0.6, 0.5, 0.35], { layer: L.WOOD }); b.box(sx, 2.3, sz, 3.6, 0.08, 2.2, [[0.7, 0.2, 0.15], [0.2, 0.4, 0.6], [0.8, 0.65, 0.2]][i], { layer: L.FABRIC }); for (const px of [-1.6, 1.6]) b.cylinder(sx + px, CURB, sz - 0.9, 0.04, 2.2, 5, C.metal, 0, 0.04, false); this.col(sx - 1.5, sz - 0.6, sx + 1.5, sz + 0.6, 1); this.spots.push({ type: 'vendor', pos: [sx, CURB, sz + 1.1], yaw: Math.PI }, { type: 'shop', pos: [sx, CURB, sz - 1.4], yaw: 0 }); }
    this.sign(x1 - 2, 2.6, z1 - 3, 2.6, 0.65, -Math.PI / 2, 'mercat');
    this.tree(x0 + 4, z1 - 3, 9); this.tree(x1 - 4, az1 + 4, 8); this.bench(cx, az1 + 7, 0); this.bench(cx - 8, az1 + 7, 0);
    this.lamp(x0 + 3, az1 + 2, Math.PI / 2); this.lamp(x1 - 3, z1 - 2, -Math.PI / 2);
    this.sign(x1 - 0.5, 2.3, az1 + 1, 2.4, 0.6, Math.PI / 2, 'balmes');
    this.spots.push({ type: 'chat', pos: [cx + 4, CURB, az1 + 10], yaw: 0 }, { type: 'smoke', pos: [x0 + 2, CURB, az1 + 5], yaw: 1.2 });
  }
  torreLluc(rect) {
    const [x0, z0, x1, z1] = rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, b = this.B(cx, cz);
    b.box(cx, 0, cz - 4, 7, 15, 7, [1, 0.95, 0.85], { layers: { side: L.FACADE_C, top: L.ROOF }, tile: [3.5, 3.1] });
    b.cylinder(cx, 15, cz - 4, 5.2, 3.5, 4, [0.6, 0.3, 0.2], L.ROOF, 0.05, false);
    b.box(cx + 3, 0, cz + 6, 14, 6, 9, [1, 0.95, 0.88], { layers: { side: L.FACADE_A, top: L.ROOF }, tile: [3.5, 3.1] });
    this.col(cx - 3.5, cz - 7.5, cx + 3.5, cz - 0.5, 18); this.col(cx - 4, cz + 1.5, cx + 10, cz + 10.5, 6);
    for (const [wx, wz, w, d] of [[cx, z0 + 0.3, x1 - x0, 0.4], [x0 + 0.3, cz, 0.4, z1 - z0], [x1 - 0.3, cz - 10, 0.4, z1 - z0 - 20]]) { b.box(wx, CURB, wz, w, 1.6, d, [0.95, 0.9, 0.8], { layer: L.FACADE_C, tile: [3.5, 3.1] }); this.col(wx - w / 2, wz - d / 2, wx + w / 2, wz + d / 2, 1.6); }
    this.tree(x0 + 4, z1 - 5, 9, 0.6); this.tree(x1 - 5, z0 + 5, 8, 0.6); this.bush(x0 + 6, z0 + 6, 1.5); this.bush(x1 - 4, z1 - 4, 1.8);
    this.sign(x1 - 0.3, 1.2, cz + 2, 2.6, 0.65, Math.PI / 2, 'lluc');
  }
  parc(rect) {
    const [x0, z0, x1, z1] = rect, R = this.rand;
    for (let i = 0; i < 9; i++) this.tree(x0 + 3 + R() * (x1 - x0 - 6), z0 + 3 + R() * (z1 - z0 - 6), 7 + R() * 4, 0.8);
    for (let i = 0; i < 10; i++) this.bush(x0 + 2 + R() * (x1 - x0 - 4), z0 + 2 + R() * (z1 - z0 - 4), 1 + R() * 1.2);
    if (R() < 0.7) { this.tent((x0 + x1) / 2 + 3, (z0 + z1) / 2, 1.1); this.fireBarrel((x0 + x1) / 2, (z0 + z1) / 2 + 3); }
    if (z0 === 21 && x0 === -114) this.sign(x1 - 0.4, 2, z0 + 3, 3, 0.75, Math.PI / 2, 'millenni');
    this.spots.push({ type: 'zspawn', pos: [(x0 + x1) / 2, CURB, (z0 + z1) / 2 - 6], yaw: 0 });
  }
  // Institut La Riera (2026). En 2032 queda en ruinas y cubierto de vegetación (ver ruinas)
  instituto(rect, ruined = false) {
    const [x0, z0, x1, z1] = rect, b = this.B((x0 + x1) / 2, (z0 + z1) / 2), R = this.rand;
    // ala norte (3 plantas) con entrada principal hacia el Carrer de Sant Isidre
    if (!ruined) this.building(x0 + 2, z0, x1 - 2, z0 + 11, 2, 'N', { facade: L.FACADE_BRICK, shop: L.FACADE_BRICK, tint: [1, 0.97, 0.94] });
    else { this.building(x0 + 2, z0, x0 + 16, z0 + 11, 2, 'N', { facade: L.FACADE_BRICK, shop: L.FACADE_BRICK, tint: [0.85, 0.8, 0.75] }); b.box(x0 + 22, 0, z0 + 0.4, 10, 4.5, 0.4, [0.8, 0.75, 0.7], { layer: L.FACADE_BRICK, tile: [3.5, 3.1] }); this.col(x0 + 17, z0, x0 + 27, z0 + 0.8, 4.5); for (let i = 0; i < 5; i++) this.rubble(x0 + 18 + R() * 12, z0 + 3 + R() * 7, 1 + R() * 0.6); }
    this.building(x1 - 12, z0 + 11, x1 - 2, z1 - 2, 1, 'E', { facade: L.FACADE_BRICK, shop: L.FACADE_BRICK, tint: ruined ? [0.82, 0.78, 0.72] : [1, 0.97, 0.94] });
    const ex = (x0 + x1) / 2;
    b.box(ex, 0, z0 - 0.06, 3.2, 2.6, 0.1, [0.18, 0.2, 0.22], { layer: L.GLASS }); b.box(ex, 2.6, z0 - 0.6, 4.2, 0.15, 1.3, [0.75, 0.75, 0.75], { layer: L.CONCRETE });
    for (let k = 0; k < 3; k++) b.box(ex, k * 0.06, z0 - 0.9 - k * 0.3, 4.4, 0.06 + k * 0.06, 0.4, [0.8, 0.8, 0.78], { layer: L.CONCRETE });
    if (!ruined) this.sign(ex, 3.0, z0 - 0.15, 6, 1.0, Math.PI, 'institut');
    else { const bb = this.B(ex - 4, z0 - 2); bb.box(ex - 4, 0.2, z0 - 2.2, 6, 0.06, 1.0, [1, 1, 1], { rot: 0.3, layers: { top: signLayer('institut'), side: L.CONCRETE } }); }
    // patio con pista de baloncesto, porterías y bancos
    const px0 = x0 + 2, pz0 = z0 + 12, px1 = x1 - 13, pz1 = z1 - 2, pcx = (px0 + px1) / 2, pcz = (pz0 + pz1) / 2;
    b.ground(px0, pz0, px1, pz1, CURB + 0.01, ruined ? [0.75, 0.75, 0.7] : [0.65, 0.42, 0.36], ruined ? L.CONCRETE : L.WHITE, 4);
    if (!ruined) for (const [w, d, dx, dz] of [[16, 0.12, 0, -10], [16, 0.12, 0, 10], [0.12, 20, -8, 0], [0.12, 20, 8, 0], [16, 0.12, 0, 0]]) b.box(pcx + dx, CURB + 0.02, pcz + dz, w, 0.005, d, [0.95, 0.95, 0.95], { faces: { front: false, back: false, left: false, right: false } });
    for (const dz of [-9.5, 9.5]) { b.cylinder(pcx, CURB, pcz + dz * 1.08, 0.06, 3.0, 6, [0.4, 0.4, 0.42]); b.box(pcx, 2.9, pcz + dz, 1.8, 1.05, 0.05, ruined ? [0.55, 0.5, 0.45] : [0.95, 0.95, 0.95], { rot: ruined && dz > 0 ? 0.4 : 0 }); this.col(pcx - 0.1, pcz + dz * 1.08 - 0.1, pcx + 0.1, pcz + dz * 1.08 + 0.1, 3); }
    for (let k = 0; k < 3; k++) this.bench(px0 + 1, pz0 + 4 + k * 6, -Math.PI / 2);
    // valla perimetral (rota en 2032)
    for (let z = z0 + 11; z < z1; z += 2.5) { if (ruined && R() < 0.3) continue; b.box(x0 + 0.3, CURB, z, 0.05, 2.0, 2.5, [0.5, 0.55, 0.52], { layer: L.RUST, rot: ruined ? (R() - 0.5) * 0.3 : 0 }); }
    this.col(x0, z0 + 11, x0 + 0.6, z1, 2); for (let x = x0; x < x1 - 12; x += 2.5) b.box(x + 1.25, CURB, z1 - 0.3, 2.5, 2.0, 0.05, [0.5, 0.55, 0.52], { layer: L.RUST }); this.col(x0, z1 - 0.6, x1 - 12, z1, 2);
    if (ruined) { for (let i = 0; i < 6; i++) this.tree(px0 + 3 + R() * (px1 - px0 - 6), pz0 + 3 + R() * (pz1 - pz0 - 6), 5 + R() * 4, 0.8); for (let i = 0; i < 12; i++) this.bush(px0 + R() * (px1 - px0), pz0 + R() * (pz1 - pz0), 1 + R()); this.grassRects.push([px0, pz0, px1, pz1]); this.wallPanel(x0 + 14, z1 - 0.4, 8, 2.4, 0, L.GRAFFITI); this.spots.push({ type: 'zspawn', pos: [pcx, CURB, pcz], yaw: 0 }); }
    else for (let i = 0; i < 4; i++) this.spots.push({ type: 'chat', pos: [pcx - 3 + i * 2, CURB, pcz + 3 + (i % 2)], yaw: i * 1.7 });
    this.mapShapes.push({ rect: [x0, z0, x1, z1], kind: 'interior', name: 'Institut La Riera' });
  }
  ruinas(rect) { this.instituto(rect, true); }
  // Zona del impacto del avión (2026 tras la caída y 2032)
  crashSite(rect) {
    const [x0, z0, x1, z1] = rect, R = this.rand, cx = 136, cz = 90, b = this.B(cx, cz);
    b.ground(x0 - 6, z0 - 4, x1 + 4, 112, 0.02, [1, 1, 1], L.SCORCH, 6); this.raise([x0, z0, x1, z1], CURB);
    // restos de los edificios alcanzados
    this.building(x0, z0, x0 + 8, z0 + 9, 1, 'N', { tint: [0.45, 0.42, 0.4], facade: L.FACADE_C });
    for (const [x, z, w, h, d] of [[x0 + 14, z0 + 1, 9, 7, 0.4], [x1 - 1, z0 + 6, 0.4, 5, 10], [x0 + 3, z1 - 1, 8, 3, 0.4]]) { b.box(x, 0, z, w, h, d, [0.4, 0.37, 0.35], { layer: L.FACADE_C, tile: [3.5, 3.1] }); this.col(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h); }
    for (let i = 0; i < 10; i++) this.rubble(x0 + 2 + R() * (x1 - x0 - 4), z0 + 2 + R() * (z1 - z0 + 14), 0.8 + R() * 0.8);
    const M = m4.create(); M[12] = cx; M[13] = 0.1; M[14] = cz + 2; m4.rotY(M, M, -0.6); this.B(cx, cz + 2).appendT(buildPlaneWreck(this.old), M);
    for (const [x, z, w, d] of [[cx - 2, cz + 2, 10, 6], [cx + 7, cz + 10, 6, 6], [cx - 9, cz - 5, 6, 5], [cx + 12, cz + 13, 3, 3]]) this.col(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 3);
    if (this.old) { for (let i = 0; i < 8; i++) this.bush(x0 + R() * (x1 - x0 + 6), z0 + R() * (z1 - z0 + 18), 1.2 + R()); this.tree(cx + 10, cz - 6, 6, 0.8); this.spots.push({ type: 'zspawn', pos: [cx + 4, CURB, cz - 8], yaw: 0 }); }
    else for (const [x, z] of [[cx - 3, cz + 1], [cx + 6, cz + 9], [cx - 9, cz - 4], [cx + 2, cz + 14], [cx - 14, cz + 8]]) { this.lights.push({ pos: [x, 2.5, z], radius: 18, color: [4, 1.7, 0.5], kind: 'fire' }); this.bulbs.push({ pos: [x, 1.2, z], size: [1.6, 1.4, 1.6], kind: 'fire' }); }
    this.crashPos = [cx, 0, cz];
    this.mapShapes.push({ rect: [x0, z0, x1, z1], kind: 'crash', name: 'Zona del impacto' });
  }
  station() {
    const S = STATION, [bx0, bz0, bx1, bz1] = S.building, cx = (bx0 + bx1) / 2, b = this.B(cx, 128);
    // plaza de la estación
    b.box(0, 0, 116.5, 90, CURB, 11, [0.95, 0.94, 0.9], { layers: { top: L.PANOT, side: L.CONCRETE }, tile: [1.6, 1.6] }); this.raise([-45, 111, 45, 122], CURB);
    // edificio: paredes con dos accesos
    const H = 6.5, t = 0.35, wallL = { side: L.STATION, top: L.CONCRETE };
    const seg = (x0, x1, z, y0 = 0, h = H) => { b.box((x0 + x1) / 2, y0, z, x1 - x0, h, t, [1, 1, 1], { layers: wallL, tile: [4, 4], aoBottom: 0.6 }); if (!y0) this.col(x0, z - t / 2, x1, z + t / 2, h); };
    seg(bx0, -3, bz0 + t / 2); seg(3, bx1, bz0 + t / 2); seg(-3, 3, bz0 + t / 2, 3, H - 3);
    seg(bx0, -3, bz1 - t / 2); seg(3, bx1, bz1 - t / 2); seg(-3, 3, bz1 - t / 2, 3, H - 3);
    for (const x of [bx0 + t / 2, bx1 - t / 2]) { b.box(x, 0, (bz0 + bz1) / 2, t, H, bz1 - bz0, [1, 1, 1], { layers: wallL, tile: [4, 4], aoBottom: 0.6 }); this.col(x - t / 2, bz0, x + t / 2, bz1, H); }
    b.box(cx, H, (bz0 + bz1) / 2, bx1 - bx0 + 1, 0.4, bz1 - bz0 + 1, [0.8, 0.8, 0.8], { layers: { side: L.CONCRETE, top: L.ROOF, bottom: L.CONCRETE }, faces: { bottom: true }, tile: [4, 4] });
    b.ground(bx0, bz0, bx1, bz1, CURB + 0.005, [0.9, 0.9, 0.88], L.TILE, 2); this.raise([bx0, bz0, bx1, bz1], CURB);
    this.sign(0, H - 1.6, bz0 - 0.1, 10, 1.4, Math.PI, 'estacio');
    // interior: taquillas, bancos, tornos, carteles
    b.box(-20, CURB, 136, 10, 1.2, 1.2, [0.6, 0.6, 0.62], { layer: L.WHITE }); this.col(-25, 135.4, -15, 136.6, 1.3);
    for (const x of [-8, -6.5, 6.5, 8]) { b.box(x, CURB, 134, 0.3, 1, 1.2, [0.7, 0.7, 0.72], { layer: L.WHITE }); this.col(x - 0.15, 133.4, x + 0.15, 134.6, 1); }
    this.bench(-22, 126, 0); this.bench(18, 126, 0); this.bench(22, 132, Math.PI);
    this.wallPanel(25, 137.6, 8, 3, 0, L.POSTERS); this.wallPanel(-28, 123, 6, 3, 0, L.POSTERS);
    for (let i = 0; i < 5; i++) b.box(-10 + this.rand() * 25, CURB, 125 + this.rand() * 10, 0.6, 0.4, 0.35, [[0.3, 0.2, 0.15], [0.15, 0.2, 0.35], [0.5, 0.1, 0.1]][i % 3], { layer: L.FABRIC, rot: this.rand() * 3 }); // maletas abandonadas
    this.lights.push({ pos: [-12, 5.5, 130], radius: 14, color: [1.2, 1.5, 1.3], kind: 'indoor', flicker: this.old }); this.bulbs.push({ pos: [-12, 6.2, 130], size: [1.4, 0.08, 0.2], kind: 'indoor', flicker: this.old });
    // andenes y vía
    const [p0, p1] = [S.platformN, S.platformS];
    for (const p of [p0, p1]) { const pcx = (p[0] + p[2]) / 2, pcz = (p[1] + p[3]) / 2; this.B(pcx, pcz).box(pcx, 0, pcz, p[2] - p[0], PLAT, p[3] - p[1], [0.9, 0.9, 0.88], { layers: { top: L.CONCRETE, side: L.CONCRETE }, tile: [4, 4] }); this.raise(p, PLAT); const ez = p === p0 ? p[3] - 0.4 : p[1] + 0.4; this.B(pcx, ez).box(pcx, PLAT, ez, p[2] - p[0], 0.01, 0.3, [0.95, 0.8, 0.1], { faces: { front: false, back: false, left: false, right: false } }); }
    const tz = (S.tracks[1] + S.tracks[3]) / 2;
    for (let x = S.tracks[0]; x < S.tracks[2]; x += CHUNK / 2) { const bb = this.B(x + 12, tz); bb.ground(x, S.tracks[1], x + CHUNK / 2, S.tracks[3], 0.02, [0.85, 0.82, 0.8], L.DIRT, 3); for (const rz of [tz - 0.72, tz + 0.72]) bb.box(x + 12, 0.02, rz, CHUNK / 2, 0.15, 0.08, [0.45, 0.4, 0.38]); for (let s = 0; s < CHUNK / 2; s += 0.8) bb.box(x + s, 0.02, tz, 0.22, 0.08, 2.4, [0.5, 0.42, 0.35], { layer: L.WOOD }); }
    // marquesina
    for (let x = -60; x <= 40; x += 10) { this.B(x, 141).cylinder(x, PLAT, 141, 0.1, 4, 6, [0.3, 0.32, 0.34]); this.col(x - 0.12, 140.88, x + 0.12, 141.12, 4); }
    this.B(-10, 141).box(-10, 4.3, 141.5, 110, 0.15, 6, [0.5, 0.52, 0.55], { layer: L.RUST });
    for (let x = -50; x <= 30; x += 20) this.lamp(x, 144.5, 0, false, this.rand() < 0.6);
    // tren abandonado (3 coches)
    if (this.old) for (let i = 0; i < 3; i++) {
      const x = -80 + i * 23, bb = this.B(x, tz);
      bb.box(x, 0.6, tz, 22, 3.4, 3.0, [1, 1, 1], { layers: { side: L.TRAIN, top: L.RUST }, tile: [6, 3.4], aoBottom: 0.7 });
      bb.box(x, 4.0, tz, 21.5, 0.25, 2.6, [0.55, 0.55, 0.58], { layer: L.RUST });
      for (const wx of [-8, 8]) for (const wz of [-1.2, 1.2]) bb.cylinder(x + wx, 0.1, tz + wz, 0.45, 0.25, 10, [0.15, 0.13, 0.12], L.RUST);
      this.col(x - 11, tz - 1.5, x + 11, tz + 1.5, 4.2, 0, 'train');
    }
    // vallas hacia Gavà Mar
    for (let x = -108; x < 108; x += 6) { this.B(x, 168).box(x, 0, 168, 6, 2.6, 0.06, [0.6, 0.62, 0.6], { layer: L.RUST }); }
    this.col(-110, 167.5, 110, 168.5, 3); this.sign(0, 1.2, 167.9, 3.2, 0.8, Math.PI, 'gavamar'); this.sign(-30, 1.2, 167.9, 3.2, 0.8, Math.PI, 'perill');
    this.barricade(-108, 140, -108, 166); this.barricade(108, 140, 108, 166);
    this.mapShapes.push({ rect: S.building, kind: 'station', name: 'Estació' }, { rect: S.tracks, kind: 'tracks' }, { rect: p0, kind: 'platform' }, { rect: p1, kind: 'platform' });
    this.spots.push({ type: 'zspawn', pos: [-60, PLAT, 142], yaw: 0 }, { type: 'zspawn', pos: [40, PLAT, 161], yaw: 0 }, { type: 'zsleep', pos: [-30, PLAT, 160], yaw: 0 }, { type: 'zsleep', pos: [10, 0.02, 150], yaw: 1 });
    this.lights.push({ pos: [0, 4, 118], radius: 12, color: [2, 1.4, 0.8], kind: 'street' });
  }
  edges() {
    const b = BOUNDS;
    for (const s of STREETS_EW) { this.barricade(b.x0 + 4, s.z - s.w / 2, b.x0 + 4, s.z + s.w / 2); this.barricade(b.x1 - 4, s.z - s.w / 2, b.x1 - 4, s.z + s.w / 2); }
    for (const s of STREETS_NS) this.barricade(s.x - s.w / 2, b.z0 + 10, s.x + s.w / 2, b.z0 + 10);
    const jc = STREETS_EW.find((s) => s.z === 100);
    this.sign(b.x0 + 9, 2.5, jc.z - 4, 3.2, 0.8, -Math.PI / 2, 'castell'); this.sign(b.x1 - 9, 2.5, jc.z - 4, 3.2, 0.8, Math.PI / 2, 'vilad');
    this.sign(b.x1 - 9, 2.5, 15 - 3, 3.2, 0.8, Math.PI / 2, 'barnasud'); this.sign(-60, 2.5, 106, 3, 0.75, Math.PI, 'jc1');
    this.bus(-60, 96, Math.PI / 2 - 0.2); this.car(40, 104, 1.3, [0.8, 0.8, 0.8], true); this.car(80, 95, 1.7, [0.2, 0.3, 0.6], true);
    for (const [x, z] of [[-130, 100], [130, -40], [60, 100]]) this.rubble(x, z, 0.8);
  }

  // ---------- consultas ----------
  buildGrid() {
    this.gridSize = 8; this.grid = new Map();
    this.colliders.forEach((c, i) => {
      for (let gx = Math.floor(c.x0 / 8); gx <= Math.floor(c.x1 / 8); gx++) for (let gz = Math.floor(c.z0 / 8); gz <= Math.floor(c.z1 / 8); gz++) {
        const k = gx * 10007 + gz; let a = this.grid.get(k); if (!a) { a = []; this.grid.set(k, a); } a.push(i);
      }
    });
  }
  nearColliders(x, z, r) {
    const out = new Set();
    for (let gx = Math.floor((x - r) / 8); gx <= Math.floor((x + r) / 8); gx++) for (let gz = Math.floor((z - r) / 8); gz <= Math.floor((z + r) / 8); gz++) { const a = this.grid.get(gx * 10007 + gz); if (a) for (const i of a) out.add(this.colliders[i]); }
    return out;
  }
  groundAt(x, z) { let h = 0; for (const r of this.raised) if (x >= r.r[0] && x <= r.r[2] && z >= r.r[1] && z <= r.r[3] && r.h > h) h = r.h; return h; }
  surfaceAt(x, z) { for (const g of this.grassRects) if (x >= g[0] && x <= g[2] && z >= g[1] && z <= g[3]) return 'grass'; return 'hard'; }
  // Empuja un círculo fuera de las cajas de colisión. Devuelve true si chocó.
  collide(p, radius, height = 1.8) {
    let hit = false;
    for (const c of this.nearColliders(p[0], p[2], radius + 1)) {
      if (p[1] + height < c.y0 || p[1] + 0.35 > c.y1) continue;
      const nx = clamp(p[0], c.x0, c.x1), nz = clamp(p[2], c.z0, c.z1);
      let dx = p[0] - nx, dz = p[2] - nz; const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        hit = true;
        if (d2 < 1e-8) { // dentro: sal por el lado más cercano
          const opts = [[c.x0 - radius - p[0], 0], [c.x1 + radius - p[0], 0], [0, c.z0 - radius - p[2]], [0, c.z1 + radius - p[2]]];
          opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1])); p[0] += opts[0][0]; p[2] += opts[0][1];
        } else { const d = Math.sqrt(d2); p[0] = nx + (dx / d) * radius; p[2] = nz + (dz / d) * radius; }
      }
    }
    return hit;
  }
  lineOfSight(a, b) {
    const d = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(d / 0.5);
    for (let i = 1; i < n; i++) { const t = i / n; if (this.nav.blockedAt(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t)) return false; }
    return true;
  }
  interiorAt(x, z) { for (const it of INTERIORS) { const r = it.rect; if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return it; } const s = STATION.building; if (x > s[0] && x < s[2] && z > s[1] && z < s[3]) return { id: 'estacio', name: 'Estació' }; return null; }
  activeLights(cam, night, t) {
    const out = [];
    for (const l of this.lights) {
      if (l.kind === 'street' && night < 0.25) continue;
      const d = (l.pos[0] - cam[0]) ** 2 + (l.pos[2] - cam[2]) ** 2; if (d > 90 * 90) continue;
      let k = l.kind === 'street' ? Math.min(1, (night - 0.25) * 2) : 1;
      if (l.kind === 'fire') k *= 0.8 + Math.sin(t * 13 + l.pos[0]) * 0.1 + Math.sin(t * 29 + l.pos[2]) * 0.1;
      if (l.flicker) k *= Math.sin(t * 40) > 0.6 || Math.sin(t * 3.1) > 0.9 ? 0.15 : 1;
      out.push({ ...l, color: l.color.map((c) => c * k), d });
    }
    out.sort((a, b) => a.d - b.d); return out.slice(0, 16);
  }
  drawBulbs(r, box, cam, night, t) {
    const M = m4.create();
    for (const b of this.bulbs) {
      if ((b.pos[0] - cam[0]) ** 2 + (b.pos[2] - cam[2]) ** 2 > 120 * 120) continue;
      let on = b.kind === 'street' ? (b.broken ? 0 : Math.min(1, Math.max(0, (night - 0.25) * 2))) : 1;
      if (b.kind === 'fire') on = 0.9 + Math.sin(t * 17 + b.pos[0]) * 0.1; if (b.flicker && (Math.sin(t * 40) > 0.6 || Math.sin(t * 3.1) > 0.9)) on = 0.1;
      m4.identity(M); M[12] = b.pos[0]; M[13] = b.pos[1]; M[14] = b.pos[2]; m4.scale(M, M, ...b.size);
      r.draw(box, M.slice(), b.kind === 'fire' ? [1, 0.5, 0.1] : [1, 0.85, 0.6], on * 2.5, false);
    }
  }
}
