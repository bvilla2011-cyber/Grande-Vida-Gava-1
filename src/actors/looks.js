// Aspecto de los personajes (estilo Mii: colores planos y siluetas claras).
import { rng } from '../engine/math.js';

const SKIN = [[0.98, 0.84, 0.72], [0.93, 0.76, 0.6], [0.85, 0.65, 0.5], [0.72, 0.52, 0.38], [0.55, 0.38, 0.27], [0.42, 0.29, 0.2]];
const HAIR = [[0.08, 0.06, 0.05], [0.22, 0.14, 0.08], [0.38, 0.25, 0.14], [0.62, 0.45, 0.25], [0.85, 0.75, 0.5], [0.55, 0.15, 0.08], [0.7, 0.7, 0.72]];
const CLOTH = [[0.2, 0.22, 0.25], [0.55, 0.12, 0.12], [0.15, 0.3, 0.55], [0.2, 0.45, 0.3], [0.75, 0.7, 0.6], [0.85, 0.55, 0.15], [0.45, 0.35, 0.55], [0.9, 0.9, 0.88], [0.3, 0.3, 0.32], [0.6, 0.5, 0.35]];
const PANTS = [[0.15, 0.18, 0.3], [0.12, 0.12, 0.13], [0.35, 0.33, 0.28], [0.25, 0.3, 0.45], [0.4, 0.38, 0.3]];

export const LOOKS = {
  salex: { skin: SKIN[1], hair: { style: 'fade', color: HAIR[1] }, shirt: [0.42, 0.44, 0.46], pants: [0.1, 0.1, 0.12], shoes: [0.95, 0.95, 0.95], hands: 'wrap', hood: true, sleeves: 'long', brow: 1.3 },
  gratrock: { skin: SKIN[2], hair: { style: 'bald', color: [0.5, 0.48, 0.45] }, beard: [0.45, 0.43, 0.4], shirt: [0.45, 0.08, 0.1], pants: [0.1, 0.1, 0.1], shoes: [0.15, 0.1, 0.08], hands: 'bare', chain: true, width: 1.28, height: 1.04, sleeves: 'long', brow: 1.6 },
  potri: { skin: SKIN[2], hair: { style: 'curly', color: HAIR[0] }, cap: [0.75, 0.12, 0.1], capBack: true, shirt: [0.1, 0.45, 0.25], pants: [0.1, 0.45, 0.25], shoes: [0.9, 0.9, 0.9], hands: 'bare', width: 0.88, height: 0.98, sleeves: 'long', holding: [0.85, 0.1, 0.1], eyeSize: 1.15 },
  gollais: { skin: SKIN[1], hair: { style: 'mohawk', color: HAIR[4] }, shirt: [0.08, 0.08, 0.09], pants: [0.32, 0.36, 0.22], shoes: [0.1, 0.1, 0.1], hands: 'glove', gloveColor: [0.1, 0.1, 0.12], width: 1.15, height: 1.03, sleeves: 'short', brow: 1.5 },
  dependiente: { skin: SKIN[4], hair: { style: 'short', color: HAIR[0] }, beard: HAIR[0], shirt: [0.2, 0.35, 0.6], apron: [0.85, 0.82, 0.75], pants: [0.25, 0.25, 0.28], shoes: [0.2, 0.2, 0.2], hands: 'bare', sleeves: 'short', width: 1.08 },
  matonA: { skin: SKIN[3], hair: { style: 'buzz', color: HAIR[0] }, shirt: [0.15, 0.15, 0.18], pants: [0.12, 0.12, 0.14], shoes: [0.1, 0.1, 0.1], hands: 'bare', hood: true, beanie: [0.12, 0.12, 0.12], width: 1.12, sleeves: 'long' },
  matonB: { skin: SKIN[1], hair: { style: 'short', color: HAIR[2] }, shirt: [0.35, 0.1, 0.1], pants: [0.2, 0.2, 0.22], shoes: [0.9, 0.9, 0.9], hands: 'bare', cap: [0.1, 0.1, 0.1], width: 1.05, sleeves: 'short' },
};

export function civilianLook(seed) {
  const r = rng(seed * 7919 + 13), P = (a) => a[(r() * a.length) | 0];
  const female = r() < 0.45, old = r() < 0.25;
  const hairStyles = female ? ['long', 'bun', 'short', 'curly'] : ['short', 'buzz', 'bald', 'curly', 'fade'];
  const look = {
    skin: P(SKIN), hair: { style: old && !female ? (r() < 0.5 ? 'grey' : 'bald') : P(hairStyles), color: old ? HAIR[6] : P(HAIR.slice(0, 6)) },
    shirt: P(CLOTH), pants: P(PANTS), shoes: P([[0.15, 0.12, 0.1], [0.9, 0.9, 0.9], [0.3, 0.3, 0.32], [0.45, 0.3, 0.2]]),
    hands: 'bare', sleeves: r() < 0.5 ? 'short' : 'long', height: (female ? 0.93 : 0.99) + (r() - 0.5) * 0.1 - (old ? 0.04 : 0), width: (female ? 0.9 : 1) + (r() - 0.3) * 0.22,
    female, old,
  };
  if (!female && !old && r() < 0.25) look.beard = look.hair.color;
  if (!female && old && r() < 0.4) look.beard = HAIR[6];
  if (r() < 0.15) look.cap = P(CLOTH); else if (r() < 0.1) look.beanie = P(CLOTH);
  if (r() < 0.2) look.hood = true;
  return look;
}

export function zombieLook(type, seed) {
  const r = rng(seed * 104729 + 7), base = civilianLook(seed);
  const rot = (c, k) => [c[0] * k * 0.7 + 0.08, c[1] * k * 0.75 + 0.1, c[2] * k * 0.6 + 0.05];
  const look = {
    ...base, zombie: true, skin: [0.56 + r() * 0.08, 0.62 + r() * 0.06, 0.5], shirt: rot(base.shirt, 0.7), pants: rot(base.pants, 0.7),
    hair: { style: base.hair.style === 'bald' ? 'bald' : 'short', color: [0.2, 0.2, 0.18] }, cap: undefined, beanie: undefined, hood: false, beard: undefined,
  };
  if (type === 'grandullon') { look.width = 1.55; look.height = 1.18; look.headScale = 0.95; look.sleeves = 'short'; look.shirt = [0.25, 0.22, 0.2]; }
  if (type === 'corredor') { look.width = 0.92; look.skin = [0.66, 0.58, 0.52]; }
  return look;
}
