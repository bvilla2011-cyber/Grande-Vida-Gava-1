// Biblioteca de vehículos inspirados en el parque español (diseños originales). Todos miran hacia -z, origen a ras de suelo.
import { Builder } from '../engine/geometry.js';
import { L } from '../engine/textures.js';
import { m4, rng } from '../engine/math.js';

const BLACK = [0.06, 0.06, 0.065], CHROME = [0.7, 0.72, 0.75], LIGHT = [1.6, 1.55, 1.35], TAIL = [1.2, 0.1, 0.08], PLASTIC = [0.13, 0.13, 0.14];
export const VEHICLE_TYPES = {
  compacto: { len: 4.0, wid: 1.76, h: 1.45, cab: [0.55, 0.42], hood: 0.95 },
  utilitario: { len: 3.65, wid: 1.66, h: 1.52, cab: [0.6, 0.5], hood: 0.75 },
  suv: { len: 4.5, wid: 1.86, h: 1.7, cab: [0.58, 0.45], hood: 1.05, high: 0.22 },
  taxi: { len: 4.4, wid: 1.78, h: 1.48, cab: [0.52, 0.42], hood: 1.05 },
  policia: { len: 4.4, wid: 1.8, h: 1.5, cab: [0.52, 0.42], hood: 1.05 },
  furgoneta: { len: 5.0, wid: 1.95, h: 2.25, van: true, hood: 0.7 },
  ambulancia: { len: 5.4, wid: 2.05, h: 2.6, van: true, hood: 0.75 },
  bus: { len: 12, wid: 2.55, h: 3.1, bus: true },
  camion: { len: 7.5, wid: 2.4, h: 3.2, truck: true },
};
const wheelGeo = (() => { const w = new Builder(); w.cylinder(0, -0.12, 0, 0.33, 0.24, 14, [0.07, 0.07, 0.07], L.WHITE, 0.33, true); w.cylinder(0, 0.121, 0, 0.2, 0.004, 10, [0.6, 0.6, 0.62], L.WHITE, 0.2, true); return w; })();

function wheel(b, x, z, r = 0.33, flat = false) {
  const M = m4.create(); M[12] = x; M[13] = flat ? r * 0.75 : r; M[14] = z; m4.rotZ(M, M, Math.PI / 2 * (x > 0 ? -1 : 1)); m4.scale(M, M, r / 0.33, 1, r / 0.33); b.appendT(wheelGeo, M);
}

// opts: paint [r,g,b], wreck (2032), seed
export function buildVehicle(type, opts = {}) {
  const T = VEHICLE_TYPES[type], b = new Builder(), R = rng(opts.seed || 1), wreck = !!opts.wreck;
  const rust = (c) => (wreck ? [c[0] * 0.55 + 0.12, c[1] * 0.5 + 0.08, c[2] * 0.45 + 0.05] : c);
  let paint = opts.paint || [0.7, 0.7, 0.72];
  if (type === 'taxi') paint = [0.06, 0.06, 0.07]; if (type === 'policia') paint = [0.92, 0.93, 0.95]; if (type === 'ambulancia') paint = [0.94, 0.94, 0.9]; if (type === 'bus') paint = [0.78, 0.1, 0.1];
  const P = rust(paint), bodyL = wreck ? L.RUST : L.WHITE, glassL = wreck && R() < 0.6 ? null : L.GLASS;
  const { len, wid, h } = T, hl = len / 2, hw = wid / 2, base = 0.32 + (T.high || 0);
  if (T.bus || T.truck) {
    const bodyH = h - 0.35;
    b.box(0, 0.35, 0, wid, bodyH, len, P, { layer: bodyL, aoBottom: 0.6 });
    if (T.bus) { b.box(0, 1.35, 0, wid + 0.02, 1.15, len - 0.8, P, { layers: { side: glassL ?? L.WHITE, top: bodyL }, faces: { top: false, bottom: false } }); b.box(0, 0.36, -hl - 0.01, wid - 0.2, 2.4, 0.02, [1, 1, 1], { layer: glassL ?? L.WHITE }); b.box(0, 2.6, -hl - 0.02, wid - 0.4, 0.3, 0.02, [0.1, 0.1, 0.1]); b.box(0, 0.35, hl - 0.5, wid + 0.03, 0.25, 0.4, [0.95, 0.85, 0.1]); }
    else { b.box(0, 0.35, -hl + 1.1, wid, 2.6, 2.2, rust([0.85, 0.85, 0.85]), { layer: bodyL }); b.box(0, 1.6, -hl - 0.01, wid - 0.25, 1.0, 0.02, [1, 1, 1], { layer: glassL ?? L.WHITE }); b.box(0, 0.6, 1.2, wid, h - 0.6, len - 2.4, rust([0.7, 0.7, 0.72]), { layer: bodyL }); }
    for (const z of T.bus ? [-hl + 2.2, hl - 2.8] : [-hl + 1.1, hl - 1.5, hl - 2.6]) for (const x of [-hw + 0.1, hw - 0.1]) wheel(b, x, z, 0.5, wreck && R() < 0.5);
    for (const x of [-hw + 0.3, hw - 0.3]) { b.box(x, 0.55, -hl - 0.02, 0.35, 0.18, 0.03, wreck ? PLASTIC : LIGHT); b.box(x, 0.6, hl + 0.02, 0.25, 0.25, 0.03, TAIL); }
    return b;
  }
  if (T.van) {
    b.box(0, base, 0.2, wid, h - base, len - 0.4 - T.hood, P, { layer: bodyL, aoBottom: 0.6 });
    b.box(0, base, -hl + T.hood / 2 + 0.1, wid, 0.75, T.hood + 0.2, P, { layer: bodyL }); // morro
    joinGlass(b, 0, base + 0.78, -hl + T.hood + 0.25, wid - 0.1, 0.85, 0.05, glassL, -0.35);
    for (const x of [-hw - 0.005, hw + 0.005]) b.box(x, base + 0.85, -hl + T.hood + 0.65, 0.01, 0.65, 0.8, [1, 1, 1], { layer: glassL ?? L.WHITE });
    if (type === 'ambulancia') { for (const x of [-hw - 0.01, hw + 0.01]) { b.box(x, base + 0.5, 0.5, 0.01, 0.22, len - 1.8, [0.85, 0.1, 0.1]); b.box(x, base + 0.3, 0.5, 0.01, 0.2, len - 1.8, [0.95, 0.75, 0.1]); } b.box(0, h, -hl + T.hood + 0.4, 1.0, 0.12, 0.25, [0.2, 0.3, 1.2]); }
  } else {
    // turismo: caja inferior, capó, cabina acristalada y techo
    b.box(0, base, 0, wid, 0.62, len, P, { layer: bodyL, aoBottom: 0.55 });
    const cl = len * T.cab[0], cz = -len * 0.02 + (T.cab[1] - 0.45) * len * 0.3, ch = h - base - 0.62 - 0.06;
    b.box(0, base + 0.62, cz, wid - 0.12, ch, cl, [1, 1, 1], { layers: { side: glassL ?? L.WHITE, top: bodyL }, faces: { top: false, bottom: false } });
    for (const sx of [-1, 1]) for (const k of [-0.5, 0, 0.5]) b.box(sx * (hw - 0.07), base + 0.62, cz + k * cl * 0.98, 0.06, ch, 0.07, P, { layer: bodyL }); // pilares
    b.box(0, base + 0.62 + ch, cz, wid - 0.1, 0.07, cl + 0.05, P, { layer: bodyL }); // techo
    b.box(0, base + 0.6, -hl + 0.4, wid - 0.06, 0.05, 0.8, P.map((c) => c * 0.95), { layer: bodyL }); // capó
    for (const sx of [-1, 1]) b.box(sx * (hw + 0.08), base + 0.75, cz - cl / 2 + 0.1, 0.16, 0.1, 0.06, PLASTIC); // retrovisores
    if (type === 'taxi') for (const sx of [-1, 1]) b.box(sx * (hw + 0.004), base + 0.05, cz, 0.008, 0.55, cl, [0.95, 0.78, 0.05]); // puertas amarillas (taxi de Barcelona)
    if (type === 'taxi') b.box(0, base + 0.69 + ch, cz, 0.35, 0.12, 0.15, [0.3, 1.2, 0.3]);
    if (type === 'policia') { for (const sx of [-1, 1]) { for (let k = 0; k < 8; k++) b.box(sx * (hw + 0.004), base + 0.25, -hl + 0.4 + k * len / 8, 0.008, 0.18, len / 16, k % 2 ? [0.1, 0.2, 0.7] : [0.95, 0.95, 0.95]); } b.box(0, base + 0.69 + ch, cz, 1.0, 0.1, 0.25, [0.2, 0.3, 1.2]); }
  }
  // paragolpes, faros, matrícula, interior simplificado
  b.box(0, base - 0.05, -hl - 0.03, wid - 0.05, 0.22, 0.08, wreck ? [0.18, 0.15, 0.12] : PLASTIC);
  b.box(0, base - 0.05, hl + 0.03, wid - 0.05, 0.22, 0.08, wreck ? [0.18, 0.15, 0.12] : PLASTIC);
  for (const sx of [-1, 1]) { b.box(sx * (hw - 0.3), base + 0.32, -hl - 0.005, 0.38, 0.14, 0.02, wreck ? [0.25, 0.25, 0.22] : LIGHT); b.box(sx * (hw - 0.25), base + 0.35, hl + 0.005, 0.3, 0.14, 0.02, wreck ? [0.3, 0.1, 0.08] : TAIL); }
  b.box(0, base + 0.08, -hl - 0.07, 0.52, 0.11, 0.01, [0.95, 0.95, 0.95]); b.box(0, base + 0.08, hl + 0.07, 0.52, 0.11, 0.01, [0.95, 0.95, 0.95]);
  if (!T.van) { b.box(0, base + 0.62, 0.1, wid - 0.3, 0.35, 0.5, [0.2, 0.18, 0.17]); b.box(0, base + 0.62, -0.7, wid - 0.3, 0.3, 0.45, [0.2, 0.18, 0.17]); }
  const wz = T.van ? [-hl + 0.75, hl - 0.85] : [-hl + 0.78, hl - 0.75];
  for (const z of wz) for (const x of [-hw + 0.12, hw - 0.12]) if (!(wreck && R() < 0.25)) wheel(b, x, z, T.van ? 0.36 : 0.32, wreck && R() < 0.5);
  if (wreck) { b.box((R() - 0.5) * wid * 0.6, base + 0.63, (R() - 0.5) * len * 0.3, 0.6, 0.02, 0.8, [0.22, 0.16, 0.1], { rot: R() * 3 }); }
  return b;
}
function joinGlass(b, x, y, z, w, h, d, layer, tilt) { const t = new Builder(); t.box(0, 0, 0, w, h, d, [1, 1, 1], { layer: layer ?? L.WHITE }); const M = m4.create(); M[12] = x; M[13] = y; M[14] = z; m4.rotX(M, M, tilt); b.appendT(t, M); }

// Tren de cercanías (un coche de 22 m). rusty para 2032
export function buildTrainCar(rusty = false) {
  const b = new Builder();
  b.box(0, 0.6, 0, 3.0, 3.4, 22, [1, 1, 1], { layers: { side: rusty ? L.TRAIN : L.TRAIN26, top: rusty ? L.RUST : L.CONCRETE }, tile: [6, 3.4], aoBottom: 0.7 });
  b.box(0, 4.0, 0, 2.6, 0.25, 21.5, rusty ? [0.55, 0.55, 0.58] : [0.75, 0.76, 0.78], { layer: rusty ? L.RUST : L.WHITE });
  for (const wz of [-8, 8]) for (const wx of [-1.2, 1.2]) b.cylinder(wx, 0.1, wz, 0.45, 0.25, 10, [0.15, 0.13, 0.12], L.RUST);
  b.box(0, 1.6, -11.01, 2.4, 1.3, 0.02, [1, 1, 1], { layer: L.GLASS }); b.box(0, 0.3, -11.05, 2.8, 0.3, 0.1, [0.15, 0.15, 0.16]);
  return b;
}

// Avión comercial de pasillo único (librea ficticia AEROMED). Morro hacia -z. Longitud ≈ 38 m
export function buildPlane() {
  const b = new Builder(), F = new Builder();
  F.cylinder(0, -17, 0, 2.0, 34, 18, [1, 1, 1], L.PLANE, 2.0, false);
  const M = m4.create(); m4.rotX(M, M, -Math.PI / 2); b.appendT(F, M);
  b.sphere(0, 0, -17.2, 2.0, 2.0, 3.6, 14, [0.94, 0.95, 0.96]); // morro
  b.box(0, 0.55, -19.6, 1.6, 0.6, 0.9, [1, 1, 1], { layer: L.GLASS }); // cabina
  const tail = new Builder(); tail.cylinder(0, 0, 0, 2.0, 7, 14, [0.94, 0.95, 0.96], L.WHITE, 0.6, false); const Mt = m4.create(); Mt[13] = 0.7; Mt[14] = 17; m4.rotX(Mt, Mt, Math.PI / 2 - 0.08); b.appendT(tail, Mt);
  // alas en flecha, motores, deriva y estabilizadores
  for (const sx of [-1, 1]) {
    const w = new Builder(); w.box(0, 0, 0, 15, 0.35, 4.2, [0.9, 0.91, 0.93]); const Mw = m4.create(); Mw[12] = sx * 9; Mw[13] = -0.9; Mw[14] = 1.5; m4.rotY(Mw, Mw, sx * 0.42); m4.rotZ(Mw, Mw, sx * 0.08); b.appendT(w, Mw);
    const e = new Builder(); e.cylinder(0, -1.8, 0, 0.95, 3.6, 14, [0.85, 0.86, 0.88], L.WHITE, 0.8, true); const Me = m4.create(); Me[12] = sx * 5.8; Me[13] = -2.0; Me[14] = -1.2; m4.rotX(Me, Me, -Math.PI / 2); b.appendT(e, Me);
    const st = new Builder(); st.box(0, 0, 0, 5.5, 0.22, 2.3, [0.9, 0.91, 0.93]); const Ms = m4.create(); Ms[12] = sx * 3.2; Ms[13] = 1.2; Ms[14] = 21.5; m4.rotY(Ms, Ms, sx * 0.45); b.appendT(st, Ms);
  }
  const fin = new Builder(); fin.box(0, 0, 0, 0.3, 6, 3.4, [0.11, 0.31, 0.57]); const Mf = m4.create(); Mf[13] = 1.6; Mf[14] = 21.2; m4.rotX(Mf, Mf, 0.45); b.appendT(fin, Mf);
  return b;
}

// Restos del avión estrellado (2026 tras el impacto y 2032, oxidado y con vegetación)
export function buildPlaneWreck(old = false) {
  const b = new Builder(), R = rng(911), hull = old ? [0.55, 0.5, 0.45] : [0.42, 0.4, 0.38], burnt = [0.12, 0.1, 0.09];
  const seg = (x, y, z, l, rx, ry, rz, r = 2) => { const f = new Builder(); f.cylinder(0, -l / 2, 0, r, l, 16, hull, old ? L.RUST : L.PLANE, r, false); const M = m4.create(); M[12] = x; M[13] = y; M[14] = z; m4.rotY(M, M, ry); m4.rotX(M, M, rx); m4.rotZ(M, M, rz); b.appendT(f, M); };
  seg(0, 1.4, 0, 14, Math.PI / 2 + 0.06, 0.4, 0.15); seg(9, 1.2, 10, 10, Math.PI / 2 - 0.1, -0.5, -0.4); seg(-7, 0.9, -9, 7, Math.PI / 2, 1.1, 0.8, 1.9);
  const fin = new Builder(); fin.box(0, 0, 0, 0.3, 6, 3.4, old ? [0.25, 0.3, 0.38] : [0.11, 0.31, 0.57], { layer: old ? L.RUST : L.WHITE }); const Mf = m4.create(); Mf[12] = 14; Mf[13] = 0; Mf[14] = 15; m4.rotY(Mf, Mf, 0.9); m4.rotZ(Mf, Mf, 0.35); b.appendT(fin, Mf);
  const wing = new Builder(); wing.box(0, 0, 0, 14, 0.35, 4, [0.6, 0.6, 0.6], { layer: old ? L.RUST : L.SCORCH }); const Mw = m4.create(); Mw[12] = -10; Mw[13] = 0.6; Mw[14] = 6; m4.rotY(Mw, Mw, 2.2); m4.rotZ(Mw, Mw, 0.18); b.appendT(wing, Mw);
  for (let i = 0; i < 26; i++) b.box((R() - 0.5) * 36, 0, (R() - 0.5) * 30, 0.4 + R() * 2.2, 0.15 + R() * 0.8, 0.4 + R() * 2.2, R() < 0.5 ? burnt : hull, { rot: R() * 3, layer: R() < 0.5 ? L.SCORCH : L.RUST });
  return b;
}
