// Aspecto de los personajes: proporciones humanas, cara pintada (chartex.js) y prendas con textura.
import { rng } from '../engine/math.js';
import { CL, FACES, SKINS, civFace } from '../engine/chartex.js';

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const SKIN_RGB = SKINS.map(hex);
const HAIR = [[0.06, 0.045, 0.04], [0.2, 0.13, 0.08], [0.36, 0.24, 0.14], [0.6, 0.44, 0.26], [0.82, 0.72, 0.5], [0.5, 0.16, 0.08], [0.68, 0.68, 0.7]];
const top = (k) => ({ topLayer: CL['cloth_' + k] }), leg = (k) => ({ legLayer: CL['cloth_' + k] });
const face = (k) => ({ faceLayer: CL['face_' + k], skin: hex(FACES[k].skin) });

export const LOOKS = {
  // Alex con 15 años (2026): complexión juvenil, sudadera deportiva, mochila y móvil
  salex26: { ...face('salex26'), ...top('salex26_top'), ...leg('salex26_legs'), hair: { style: 'fade', color: HAIR[1] }, shirt: hex('#6f7780'), pants: hex('#1f2a44'), shoes: [0.95, 0.95, 0.95], shoeAccent: [0.16, 0.35, 0.7], hands: 'bare', hood: true, sleeves: 'long', height: 0.93, width: 0.88, backpack: [0.16, 0.22, 0.38] },
  // Salex con 21 años (2032): boxeador, vendas, sudadera oscura gastada, bandolera
  salex32: { ...face('salex32'), ...top('salex32_top'), ...leg('salex32_legs'), hair: { style: 'fade', color: HAIR[1] }, shirt: hex('#2b2e33'), pants: hex('#141416'), shoes: [0.32, 0.32, 0.34], sole: [0.62, 0.6, 0.56], hands: 'wrap', hood: true, sleeves: 'long', height: 1.0, width: 1.06, strap: true },
  // Gratrock (referencia facial del usuario): óvalo alargado, pelo negro rizado arriba y laterales cortos, sin barba
  gratrock26: { ...face('gratrock26'), ...top('gratrock26_top'), ...leg('gratrock26_legs'), hair: { style: 'curlyTop', color: HAIR[0] }, shirt: hex('#121214'), pants: hex('#121214'), shoes: [0.06, 0.06, 0.07], sole: [0.1, 0.1, 0.11], shoeAccent: [0.55, 0.56, 0.6], hands: 'bare', sleeves: 'long', height: 1.03, width: 1.04, longFace: true, jaw: 0.6, chain: true, watch: true, strap: true },
  gratrock32: { ...face('gratrock32'), ...top('gratrock32_top'), ...leg('gratrock32_legs'), hair: { style: 'curlyTop', color: HAIR[0] }, shirt: hex('#141416'), pants: hex('#2a2b2e'), shoes: [0.05, 0.05, 0.06], sole: [0.08, 0.08, 0.09], shoeAccent: [0.5, 0.5, 0.54], hands: 'glove', gloveColor: [0.06, 0.06, 0.07], sleeves: 'long', height: 1.03, width: 1.1, longFace: true, jaw: 0.7, puffer: true, chain: true, watch: true, strap: true },
  potri: { ...face('potri'), ...top('potri_top'), ...leg('potri_legs'), hair: { style: 'fade', color: HAIR[0] }, shirt: hex('#f2f2f0'), pants: hex('#55585c'), shoes: [0.88, 0.87, 0.84], sole: [0.75, 0.72, 0.66], hands: 'bare', sleeves: 'short', height: 0.97, width: 0.86, strap: true, chain: true, chainColor: [0.85, 0.75, 0.4], holding: [0.85, 0.1, 0.1] },
  gollais: { ...face('gollais'), ...top('gollais_top'), ...leg('gollais_legs'), hair: { style: 'fade', color: HAIR[3] }, shirt: hex('#121418'), pants: hex('#2c3138'), shoes: [0.1, 0.1, 0.12], sole: [0.85, 0.85, 0.85], shoeAccent: [0.12, 0.37, 0.75], hands: 'bare', sleeves: 'long', height: 1.02, width: 1.13, jaw: 0.9 },
  madre: { ...face('madre'), ...top('madre_top'), ...leg('madre_legs'), hair: { style: 'bun', color: HAIR[2] }, shirt: hex('#c9b08e'), pants: hex('#3c5679'), shoes: [0.45, 0.3, 0.22], hands: 'bare', sleeves: 'long', height: 0.95, width: 0.9, female: true },
  dependiente: { ...face('dependiente'), ...top('dependiente_top'), hair: { style: 'short', color: HAIR[0] }, shirt: hex('#3a5a8c'), pants: [0.25, 0.25, 0.28], shoes: [0.2, 0.2, 0.2], hands: 'bare', sleeves: 'short', width: 1.08, apron: [0.85, 0.82, 0.75] },
  matonA: null, matonB: null,
};

// Roles civiles y de banda: prendas posibles para cada uno
const ROLES = {
  estudiante: { tops: ['hoodie_navy', 'hoodie_red', 'hoodie_green', 'school_polo', 'tee_white', 'track_blue', 'joel_top'], legs: ['denim_blue', 'denim_light', 'track_grey', 'denim_dark'], backpack: 1, young: 1 },
  joven: { tops: ['hoodie_navy', 'tee_black', 'tee_white', 'jacket_leather', 'track_grey', 'hoodie_green'], legs: ['denim_dark', 'denim_blue', 'track_grey', 'cargo_dark'] },
  trabajador: { tops: ['shirt_blue', 'shirt_check', 'jacket_leather', 'coat_camel', 'tee_grey'], legs: ['denim_blue', 'denim_dark', 'cargo_dark'] },
  jubilado: { tops: ['cardigan_grey', 'shirt_check', 'coat_camel', 'madre_top'], legs: ['denim_dark', 'cargo_dark', 'denim_blue'], old: 1 },
  comerciante: { tops: ['shirt_blue', 'tee_white', 'dependiente_top'], legs: ['denim_dark', 'denim_blue'], apron: 1 },
  camarero: { tops: ['tee_white', 'shirt_blue'], legs: ['denim_dark'], apron: 2 },
  deportista: { tops: ['sport_run', 'track_blue', 'track_grey', 'tee_white'], legs: ['track_grey', 'track_blue'], shorts: 0.5 },
  repartidor: { tops: ['hivis'], legs: ['cargo_dark', 'denim_dark'] },
  policia: { tops: ['police'], legs: ['denim_dark'], cap: [0.1, 0.13, 0.22] },
  gang_gratrock: { tops: ['gang_gratrock', 'gratrock26_top'], legs: ['cargo_dark', 'gratrock26_legs'], gang: [0.08, 0.08, 0.09] },
  gang_gollais: { tops: ['gang_gollais', 'gollais_top'], legs: ['cargo_dark', 'gollais_legs'], gang: [0.08, 0.15, 0.4] },
  gang_contra: { tops: ['gang_contra'], legs: ['cargo_olive'], gang: [0.25, 0.28, 0.16] },
  gang_barnasud: { tops: ['gang_barnasud'], legs: ['cargo_dark', 'track_grey'], gang: [0.5, 0.06, 0.06] },
  superviviente: { tops: ['hoodie_navy', 'jacket_leather', 'cardigan_grey', 'shirt_check', 'coat_camel', 'tee_grey', 'hoodie_green'], legs: ['denim_dark', 'cargo_dark', 'cargo_olive', 'denim_blue'], worn: 1 },
};
const ROLE_BAG_2026 = ['estudiante', 'estudiante', 'joven', 'trabajador', 'trabajador', 'jubilado', 'jubilado', 'deportista', 'repartidor', 'comerciante', 'joven'];
const ROLE_BAG_2032 = ['superviviente', 'superviviente', 'superviviente', 'jubilado', 'trabajador', 'joven', 'gang_gratrock', 'gang_gollais', 'gang_contra', 'gang_barnasud'];

export function civilianLook(seed, opts = {}) {
  const r = rng(Math.imul(seed + 1, 2654435761) ^ 0x9e3779b9), P = (a) => a[(r() * a.length) | 0]; r(); r();
  const era = opts.era || '2032', role = opts.role || P(era === '2026' ? ROLE_BAG_2026 : ROLE_BAG_2032), R = ROLES[role] || ROLES.joven;
  const gang = role.startsWith('gang');
  const female = !gang && role !== 'policia' && r() < 0.45 && role !== 'repartidor' || (role === 'repartidor' && r() < 0.15);
  const old = !!R.old || (!R.young && !gang && r() < 0.12);
  const si = (() => { const x = r(); return x < 0.35 ? 0 : x < 0.65 ? 1 : x < 0.82 ? 2 : x < 0.9 ? 3 : x < 0.96 ? 4 : 5; })();
  const t = P(R.tops), l = P(R.legs);
  let tops = t;
  if (female && !gang && r() < 0.3 && era === '2026' && role !== 'deportista' && role !== 'estudiante') tops = P(['dress_floral', 'dress_navy', 'madre_top', 'cardigan_grey']);
  const look = {
    faceLayer: civFace(si, female, old), skin: SKIN_RGB[si], topLayer: CL['cloth_' + tops], legLayer: CL['cloth_' + l],
    hair: { style: old ? (female ? 'bun' : r() < 0.5 ? 'grey' : 'bald') : female ? P(['long', 'ponytail', 'bun', 'short', 'curly']) : P(['short', 'fade', 'buzz', 'curly', 'fade', 'short']), color: old ? HAIR[6] : P(HAIR.slice(0, 6)) },
    shirt: [0.5, 0.5, 0.5], pants: [0.25, 0.28, 0.35], shoes: P([[0.15, 0.12, 0.1], [0.92, 0.92, 0.9], [0.2, 0.2, 0.22], [0.45, 0.3, 0.2]]), sole: [0.85, 0.85, 0.82],
    hands: 'bare', sleeves: tops.startsWith('tee') || tops === 'sport_run' || tops === 'potri_top' ? 'short' : tops === 'sport_run' ? 'none' : 'long',
    height: (R.young ? 0.92 : female ? 0.94 : 1.0) + (r() - 0.5) * 0.08 - (old ? 0.03 : 0), width: (female ? 0.88 : 1) + (r() - 0.35) * 0.2,
    female, old, role, dress: tops.startsWith('dress'),
  };
  if (R.backpack) look.backpack = P([[0.16, 0.22, 0.38], [0.5, 0.12, 0.12], [0.12, 0.12, 0.13], [0.2, 0.4, 0.3]]);
  if (R.apron) look.apron = R.apron === 2 ? [0.1, 0.1, 0.1] : [0.85, 0.82, 0.75];
  if (R.shorts && r() < R.shorts) look.shorts = true;
  if (R.cap) look.cap = R.cap;
  if (gang) { look.strap = r() < 0.7; look.chain = r() < 0.5; if (r() < 0.35) look.cap = R.gang; else if (r() < 0.25) look.balaclava = [0.06, 0.06, 0.07]; else if (r() < 0.3) look.beanie = R.gang; look.hands = r() < 0.4 ? 'glove' : 'bare'; look.shoes = [0.06, 0.06, 0.07]; look.hood = true; }
  else { if (r() < 0.1) look.cap = P([[0.2, 0.2, 0.22], [0.6, 0.12, 0.1], [0.15, 0.3, 0.55]]); if (!female && !old && r() < 0.2) look.hood = true; }
  if (R.worn || era === '2032') look.clothTint = [0.84 + r() * 0.1, 0.82 + r() * 0.08, 0.76 + r() * 0.08];
  return look;
}

// 20+ variantes de infectado a partir de antiguos vecinos (estudiantes, policías, repartidores…)
const Z_ROLES = ['estudiante', 'trabajador', 'deportista', 'comerciante', 'policia', 'repartidor', 'jubilado', 'joven', 'camarero'];
export function zombieLook(type, seed) {
  const r = rng(seed * 104729 + 7), base = civilianLook(seed, { era: '2026', role: Z_ROLES[(r() * Z_ROLES.length) | 0] });
  const look = { ...base, zombie: true, faceLayer: CL['face_zom' + ((r() * 4) | 0)], skin: [0.62 + r() * 0.06, 0.66 + r() * 0.04, 0.56], clothTint: [0.6 + r() * 0.1, 0.55 + r() * 0.08, 0.45 + r() * 0.08], hair: { ...base.hair, color: base.hair.color.map((c) => c * 0.6 + 0.05) }, cap: undefined, beanie: undefined, sleeves: r() < 0.3 ? 'short' : base.sleeves };
  if (type === 'grandullon') { look.width = 1.5; look.height = 1.15; look.topLayer = CL.cloth_tee_grey; look.sleeves = 'short'; }
  if (type === 'corredor') { look.width = 0.9; }
  return look;
}

export function gangLook(faction, seed) { return civilianLook(seed, { era: '2032', role: 'gang_' + faction }); }
LOOKS.matonA = { ...gangLook('gollais', 41), balaclava: undefined, beanie: [0.08, 0.15, 0.4] };
LOOKS.matonB = { ...gangLook('gollais', 77), cap: [0.08, 0.15, 0.4] };
