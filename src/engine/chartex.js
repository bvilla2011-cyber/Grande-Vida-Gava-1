// Texturas de personaje (256 px): caras pintadas al estilo PS2 y prendas. Índices de capa a partir de 100.
// La cabeza y el torso son esferas: el frente está en u = 0.75 (x = 192 px); el ecuador en y = 128.
import { rng } from './math.js';

const S = 256;
export const SKINS = ['#f2d3bd', '#e6bf9f', '#d2a07c', '#b07a55', '#8a5a3c', '#5e3d29'];

// ---------- caras ----------
// Coordenadas en milímetros sobre la superficie de la cabeza (x a la derecha del espectador, y hacia arriba).
export const FACES = {
  salex26: { skin: '#e3b896', eye: '#3b2616', brow: '#2a1a10', browW: 4.5, lip: '#b9786a', young: 1, moles: [[-14, -22]] },
  salex32: { skin: '#d9ad8a', eye: '#3b2616', brow: '#221510', browW: 5.5, lip: '#a96a5c', stubble: 0.35, tired: 0.6, scars: [[30, 30, 12, 0.5], [-8, -55, 7, 1.2]], moles: [[-14, -22]] },
  // Gratrock: óvalo alargado, tez clara, cejas oscuras y pobladas, ojos marrón oscuro, nariz recta, labios definidos, lunares; sin barba
  gratrock26: { skin: '#d9ad8e', eye: '#2a170c', brow: '#120c08', browW: 9, browArch: 3, lip: '#b8756c', lipW: 1.15, moles: [[18, -28], [-30, -48], [26, -60], [-6, 6]], jaw: 0.5, long: 1 },
  gratrock32: { skin: '#d2a586', eye: '#2a170c', brow: '#120c08', browW: 9.5, browArch: 3, lip: '#a9675f', lipW: 1.15, moles: [[18, -28], [-30, -48], [26, -60], [-6, 6]], jaw: 0.6, long: 1, age: 0.45, stubble: 0.12, tired: 0.3 },
  potri: { skin: '#c99872', eye: '#2a1a10', brow: '#1a120c', browW: 4, lip: '#9d5f52', grin: 1, moles: [] },
  gollais: { skin: '#e0b896', eye: '#4a3a24', brow: '#5a4428', browW: 5, browAngry: 1, lip: '#a8695e', stubble: 0.25, scars: [[-26, 22, 14, -0.4]], jaw: 0.8, smirk: 1 },
  madre: { skin: '#e8c2a4', eye: '#3a2414', brow: '#3a2418', browW: 3, lip: '#b85a62', female: 1, age: 0.25, blush: 0.5 },
  joel: { skin: '#b07a55', eye: '#24160c', brow: '#140c08', browW: 4.5, lip: '#8f5345', young: 1 },
  dependiente: { skin: '#8a5a3c', eye: '#20140a', brow: '#120c08', browW: 5, lip: '#6e3e33', stubble: 0.5 },
};
// Caras genéricas para civiles: 6 tonos de piel × (joven, mayor, mujer, mujer mayor)
const GENERIC = [];
SKINS.forEach((skin, si) => {
  GENERIC.push(['civ' + si + 'm', { skin, eye: si > 2 ? '#1c120a' : '#3d2a18', brow: si > 3 ? '#140c08' : '#3a2818', browW: 4.5, lip: si > 3 ? '#6e3e33' : '#b07868', stubble: 0.2 }]);
  GENERIC.push(['civ' + si + 'o', { skin, eye: '#3d2a18', brow: '#9a9a96', browW: 4, lip: si > 3 ? '#6e3e33' : '#a86e62', age: 0.9 }]);
  GENERIC.push(['civ' + si + 'f', { skin, eye: si > 2 ? '#1c120a' : '#4a3424', brow: si > 3 ? '#140c08' : '#4a3020', browW: 3, lip: '#b8575e', female: 1, blush: 0.4 }]);
  GENERIC.push(['civ' + si + 'g', { skin, eye: '#4a3424', brow: '#9a9a96', browW: 2.5, lip: '#a8606a', female: 1, age: 0.85 }]);
});
const ZOMBIE = [['zom0', { skin: '#a7b09a', zombie: 1 }], ['zom1', { skin: '#9aa48e', zombie: 1, blood: 1 }], ['zom2', { skin: '#b4b2a0', zombie: 1, wound: 1 }], ['zom3', { skin: '#7c7a68', zombie: 1, blood: 1, wound: 1 }]];

function drawFace(ctx, f, seed) {
  f = { lip: '#8a6a62', eye: '#3a2a1a', brow: '#2a1a10', ...f };
  const r = rng(seed);
  ctx.fillStyle = f.skin; ctx.fillRect(0, 0, S, S);
  ctx.save(); ctx.translate(192, 128); ctx.scale(-0.4075, 0.668);
  const E = (x, y, rx, ry, c, a = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); ctx.fill(); };
  const shade = (x, y, rx, ry, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.save(); ctx.translate(x, y); ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); ctx.translate(-x, -y); ctx.fillStyle = g; ctx.fillRect(x - Math.max(rx, ry), y - Math.max(rx, ry), Math.max(rx, ry) * 2, Math.max(rx, ry) * 2); ctx.restore(); };
  // volumen: sombra de mandíbula, sienes, cuencas y luz en pómulos y frente
  shade(-62, -40, 26, 60, 'rgba(60,30,20,0.28)'); shade(62, -40, 26, 60, 'rgba(60,30,20,0.28)');
  shade(0, -96, 46, 16, `rgba(60,30,20,${0.12 + (f.jaw || 0) * 0.08})`);
  shade(-32, 14, 22, 14, `rgba(70,40,30,${0.18 + (f.tired || 0) * 0.25})`); shade(32, 14, 22, 14, `rgba(70,40,30,${0.18 + (f.tired || 0) * 0.25})`);
  shade(0, 52, 46, 26, 'rgba(255,240,225,0.18)'); shade(-34, -16, 18, 12, 'rgba(255,235,220,0.15)'); shade(34, -16, 18, 12, 'rgba(255,235,220,0.15)');
  if (f.blush) { shade(-38, -20, 16, 10, `rgba(220,90,90,${0.18 * f.blush})`); shade(38, -20, 16, 10, `rgba(220,90,90,${0.18 * f.blush})`); }
  if (f.zombie) { shade(-32, 12, 22, 16, 'rgba(40,30,40,0.7)'); shade(32, 12, 22, 16, 'rgba(40,30,40,0.7)'); ctx.strokeStyle = 'rgba(70,60,110,0.45)'; ctx.lineWidth = 1.5; for (let i = 0; i < 9; i++) { ctx.beginPath(); let x = (r() - 0.5) * 120, y = (r() - 0.5) * 120; ctx.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 18; y += (r() - 0.5) * 18; ctx.lineTo(x, y); } ctx.stroke(); } }
  // barba de varios días
  if (f.stubble) for (let i = 0; i < 900 * f.stubble; i++) { const a = r() * Math.PI, d = 40 + r() * 52; const x = Math.cos(a) * d * 0.9, y = -30 - Math.sin(a) * d * 0.75; if (Math.abs(x) < 26 && y > -34 && y < -26) continue; ctx.fillStyle = `rgba(30,20,15,${0.25 + r() * 0.3})`; ctx.fillRect(x, y, 1.6, 1.2); }
  // ojos
  const eh = f.female ? 7 : 6, ew = 14;
  for (const sx of [-1, 1]) {
    const x = sx * 32, y = 14;
    if (f.zombie) { E(x, y, ew, eh, '#c9c6a8'); E(x, y, 4.5, 4.5, '#8f8b6a'); }
    else { E(x, y, ew, eh, '#f4efe6'); E(x + sx * -1, y, 5, 5, f.eye); E(x + sx * -1, y, 2.2, 2.2, '#0a0605'); E(x + sx * -2.5, y + 2, 1.2, 1.2, '#ffffff'); }
    ctx.strokeStyle = f.zombie ? 'rgba(50,30,30,0.8)' : '#2a1a14'; ctx.lineWidth = f.female ? 2.6 : 1.8; ctx.beginPath(); ctx.ellipse(x, y, ew, eh, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke(); // párpado superior
    ctx.strokeStyle = 'rgba(80,40,30,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 1, ew + 1, eh + 3, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); // pliegue
    if (f.age) { ctx.strokeStyle = `rgba(90,50,40,${0.3 * f.age})`; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + sx * 14, y - 2 + k * 3); ctx.lineTo(x + sx * 20, y - 4 + k * 5); ctx.stroke(); } }
    // ceja
    if (!f.zombie || r() < 2) {
      ctx.fillStyle = f.brow || '#2a1a10'; const bw = f.browW || 4, arch = f.browArch || 1.5, ang = (f.browAngry ? -0.18 : 0.05) * sx;
      ctx.save(); ctx.translate(x, 27); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(-15 * -sx, 0); ctx.quadraticCurveTo(0, arch + bw * 0.6, 16 * -sx, -2); ctx.lineTo(16 * -sx, -2 - bw * 0.5); ctx.quadraticCurveTo(0, arch - bw * 0.5, -15 * -sx, -bw); ctx.closePath(); ctx.fill();
      for (let k = 0; k < 30; k++) { ctx.fillStyle = 'rgba(15,10,8,0.5)'; ctx.fillRect((r() - 0.5) * 32, (r() - 0.6) * bw * 1.2, 2, 0.8); } ctx.restore();
    }
  }
  // nariz: puente iluminado, aletas y orificios
  shade(0, 4, 6, 26, 'rgba(255,240,230,0.25)'); shade(-9, -12, 6, 10, 'rgba(90,50,40,0.3)'); shade(9, -12, 6, 10, 'rgba(90,50,40,0.3)');
  E(-5, -21, 3.2, 1.8, 'rgba(60,30,25,0.65)'); E(5, -21, 3.2, 1.8, 'rgba(60,30,25,0.65)'); shade(0, -26, 12, 4, 'rgba(70,35,30,0.35)');
  // boca
  const lw = 19 * (f.lipW || 1), my = -42;
  ctx.strokeStyle = 'rgba(80,40,35,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3, -28); ctx.lineTo(-2, my + 5); ctx.moveTo(3, -28); ctx.lineTo(2, my + 5); ctx.stroke(); // surco nasolabial
  ctx.fillStyle = shadeColor(f.lip, -0.15); ctx.beginPath(); ctx.moveTo(-lw, my); ctx.quadraticCurveTo(-lw * 0.4, my + 6, 0, my + 3.5); ctx.quadraticCurveTo(lw * 0.4, my + 6, lw, my); ctx.quadraticCurveTo(0, my - 0.5, -lw, my); ctx.fill();
  ctx.fillStyle = f.lip; ctx.beginPath(); ctx.moveTo(-lw * 0.9, my - 0.5); ctx.quadraticCurveTo(0, my - 8, lw * 0.9, my - 0.5); ctx.quadraticCurveTo(0, my - 1.5, -lw * 0.9, my - 0.5); ctx.fill();
  ctx.strokeStyle = 'rgba(50,20,18,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-lw, my); ctx.quadraticCurveTo(0, my - (f.grin ? 3 : 1), lw, my + (f.smirk ? 3 : 0)); ctx.stroke();
  if (f.grin || f.smirk) { ctx.beginPath(); ctx.moveTo(lw, my + (f.smirk ? 3 : 0)); ctx.lineTo(lw + 3, my + 4); ctx.stroke(); }
  shade(0, my - 13, 14, 5, 'rgba(80,40,30,0.2)'); // sombra bajo el labio
  if (f.zombie && f.blood) { ctx.fillStyle = 'rgba(110,15,10,0.75)'; for (let i = 0; i < 8; i++) ctx.fillRect(-14 + r() * 28, my - 2 - r() * 20, 2 + r() * 3, 4 + r() * 16); }
  if (f.wound) { E(36, -30, 10, 7, 'rgba(110,20,15,0.8)'); E(36, -30, 5, 3, 'rgba(60,5,5,0.9)'); }
  // lunares y cicatrices
  for (const [x, y] of f.moles || []) E(x, y, 1.8, 1.8, 'rgba(70,40,30,0.85)');
  for (const [x, y, l, a] of f.scars || []) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = 'rgba(240,200,190,0.8)'; ctx.fillRect(-l / 2, -1, l, 2.2); ctx.fillStyle = 'rgba(150,80,70,0.5)'; ctx.fillRect(-l / 2, 1, l, 0.8); ctx.restore(); }
  if (f.age) { ctx.strokeStyle = `rgba(90,50,40,${0.25 * f.age})`; ctx.lineWidth = 1.2; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 14, -18); ctx.quadraticCurveTo(sx * 24, -32, sx * 22, -50); ctx.stroke(); } for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-22, 44 + k * 6); ctx.lineTo(22, 44 + k * 6); ctx.stroke(); } }
  ctx.restore();
  // poros y textura de piel
  for (let i = 0; i < 1400; i++) { const v = r() < 0.5 ? 0 : 255; ctx.fillStyle = `rgba(${v},${v},${v},0.03)`; ctx.fillRect(r() * S, r() * S, 1, 1); }
}
function shadeColor(hex, k) { const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * (1 + k))))); return `rgb(${c.join(',')})`; }

// ---------- prendas ----------
// kind: hoodie | puffer | jersey | track | tee | cargo | denim | shirt | cardigan | police | hivis | dress | tank | jacket
export const CLOTHES = {
  salex26_top: { kind: 'hoodie', base: '#6f7780', accent: '#2a5aa0' }, salex26_legs: { kind: 'track', base: '#1f2a44', accent: '#e8e8e8' },
  salex32_top: { kind: 'hoodie', base: '#2b2e33', accent: '#3a3e44', worn: 1 }, salex32_legs: { kind: 'track', base: '#26272b', accent: '#4a4a50', worn: 1 },
  gratrock26_top: { kind: 'track', base: '#2a2b2f', accent: '#9a9ca2', zip: 1 }, gratrock26_legs: { kind: 'track', base: '#303136', accent: '#8c8e94' },
  gratrock32_top: { kind: 'puffer', base: '#24252a', accent: '#3c3e44' }, gratrock32_legs: { kind: 'cargo', base: '#3a3b3f', accent: '#2a2b2f' },
  potri_top: { kind: 'jersey', base: '#f2f2f0', accent: '#1f7a3a', num: '10' }, potri_legs: { kind: 'track', base: '#55585c', accent: '#111' },
  gollais_top: { kind: 'jacket', base: '#22252b', accent: '#1f5fbf', zip: 1 }, gollais_legs: { kind: 'cargo', base: '#2c3138', accent: '#1d2126' },
  madre_top: { kind: 'cardigan', base: '#c9b08e', accent: '#a58c6a' }, madre_legs: { kind: 'denim', base: '#3c5679' },
  joel_top: { kind: 'jacket', base: '#7a1d1d', accent: '#f0f0f0', zip: 1 }, joel_legs: { kind: 'denim', base: '#2f4466' },
  dependiente_top: { kind: 'shirt', base: '#3a5a8c', accent: '#2a4670' },
  gang_gratrock: { kind: 'puffer', base: '#1a1a1c', accent: '#3a3a3e' }, gang_gollais: { kind: 'track', base: '#101216', accent: '#1f5fbf', zip: 1 },
  gang_contra: { kind: 'jacket', base: '#4a5233', accent: '#5e4630', zip: 1 }, gang_barnasud: { kind: 'track', base: '#121212', accent: '#c41f1f', zip: 1 },
  cargo_dark: { kind: 'cargo', base: '#24262a', accent: '#18191c' }, cargo_olive: { kind: 'cargo', base: '#4a5233', accent: '#3a4026' },
  police: { kind: 'police', base: '#1d2c4a', accent: '#e8e8e8' }, hivis: { kind: 'hivis', base: '#d9e02a', accent: '#c0c0c0' },
  denim_blue: { kind: 'denim', base: '#3a557d' }, denim_dark: { kind: 'denim', base: '#232a38' }, denim_light: { kind: 'denim', base: '#7e98b8' },
  tee_white: { kind: 'tee', base: '#ecebe6', accent: '#c02a2a' }, tee_black: { kind: 'tee', base: '#1c1c1e', accent: '#e0b020' }, tee_grey: { kind: 'tee', base: '#8a8c90', accent: '#2a2a2a' },
  shirt_check: { kind: 'shirt', base: '#8a2a2a', accent: '#2a2a3a', check: 1 }, shirt_blue: { kind: 'shirt', base: '#9ab4d8', accent: '#7a94b8' },
  cardigan_grey: { kind: 'cardigan', base: '#8e8e8a', accent: '#6e6e6a' }, jacket_leather: { kind: 'jacket', base: '#3a2618', accent: '#2a1a10', zip: 1 },
  hoodie_red: { kind: 'hoodie', base: '#8a2020', accent: '#6a1818' }, hoodie_green: { kind: 'hoodie', base: '#2e5a3e', accent: '#1e4a2e' }, hoodie_navy: { kind: 'hoodie', base: '#1e2a48', accent: '#121a30' },
  dress_floral: { kind: 'dress', base: '#5a3a6a', accent: '#e8a0b8' }, dress_navy: { kind: 'dress', base: '#1e2a48', accent: '#e8e8e8' },
  track_grey: { kind: 'track', base: '#6a6c70', accent: '#ffffff' }, track_blue: { kind: 'track', base: '#1e3a8a', accent: '#ffffff' },
  school_polo: { kind: 'tee', base: '#2f5f8a', accent: '#ffffff', logo: 1 }, coat_camel: { kind: 'jacket', base: '#a07a4a', accent: '#7a5a34' },
  sport_run: { kind: 'tank', base: '#e8562a', accent: '#202020' },
};

function drawCloth(ctx, c, seed) {
  const r = rng(seed); ctx.fillStyle = c.base; ctx.fillRect(0, 0, S, S);
  const line = (x0, y0, x1, y1, col, w = 1) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  // y crece hacia arriba de la pieza (la textura está volteada): fila 0 = parte baja
  switch (c.kind) {
    case 'hoodie':
      ctx.fillStyle = c.accent; ctx.fillRect(0, 0, S, 16); // puño elástico
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(150, 40); ctx.lineTo(234, 40); ctx.lineTo(222, 100); ctx.lineTo(162, 100); ctx.closePath(); ctx.fill(); // bolsillo canguro
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
      line(186, 180, 184, 130, '#dcdcdc', 2); line(198, 180, 200, 126, '#dcdcdc', 2); // cordones
      line(0, 128, S, 128, 'rgba(0,0,0,0.18)', 1); line(64, 0, 64, S, 'rgba(0,0,0,0.15)', 1);
      break;
    case 'puffer':
      for (let y = 4; y < S; y += 18) { const g = ctx.createLinearGradient(0, y, 0, y + 18); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.5, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); ctx.fillStyle = g; ctx.fillRect(0, y, S, 18); }
      line(192, 0, 192, S, '#77797e', 2); ctx.fillStyle = '#9a9ca0'; ctx.fillRect(189, 200, 6, 10); // cremallera
      break;
    case 'jacket': case 'track':
      line(192, 0, 192, S, c.zip ? '#8a8c90' : 'rgba(0,0,0,0.2)', c.zip ? 2 : 1);
      for (const x of [0, 128, 256]) { ctx.fillStyle = c.accent; ctx.fillRect(x - 6, 0, 12, S); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x - 6, 0, 3, S); } // franjas laterales
      if (c.kind === 'jacket') { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(150, 60, 30, 4); ctx.fillRect(204, 60, 30, 4); }
      ctx.fillStyle = c.accent; ctx.fillRect(0, 0, S, 10);
      break;
    case 'jersey':
      ctx.fillStyle = c.accent; ctx.fillRect(176, 0, 32, S); ctx.fillRect(0, 0, S, 12); ctx.fillRect(0, S - 14, S, 14);
      for (let x = 0; x < S; x += 6) { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(x, 0, 2, S); }
      ctx.save(); ctx.translate(64, 120); ctx.scale(1, -1); ctx.fillStyle = c.accent; ctx.font = 'bold 60px Arial Black, Arial'; ctx.textAlign = 'center'; ctx.fillText(c.num || '7', 0, 20); ctx.restore(); // dorsal
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(215, 170, 9, 0, 7); ctx.fill(); // escudo ficticio
      break;
    case 'tee': case 'tank':
      line(0, S - 10, S, S - 10, 'rgba(0,0,0,0.2)', 2);
      if (c.logo) { ctx.fillStyle = c.accent; ctx.fillRect(208, 160, 16, 12); }
      else if (r() < 0.7) { ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(192, 120, 22, 0, 7); ctx.fill(); ctx.fillStyle = c.base; ctx.beginPath(); ctx.arc(192, 120, 12, 0, 7); ctx.fill(); }
      break;
    case 'cargo':
      for (const x of [20, 108, 148, 236]) { ctx.fillStyle = c.accent; ctx.fillRect(x, 90, 34, 40); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, 124, 34, 6); } // bolsillos laterales
      for (let y = 0; y < S; y += 3) { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(0, y, S, 1); }
      break;
    case 'denim':
      for (let i = 0; i < 4000; i++) { ctx.fillStyle = `rgba(255,255,255,${r() * 0.08})`; ctx.fillRect(r() * S, r() * S, 2, 1); }
      for (const x of [0, 128]) line(x + 2, 0, x + 2, S, 'rgba(230,180,90,0.5)', 1.5);
      break;
    case 'shirt':
      if (c.check) for (let k = 0; k < S; k += 24) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(k, 0, 8, S); ctx.fillRect(0, k, S, 8); }
      line(192, 0, 192, S, 'rgba(0,0,0,0.3)', 1); for (let y = 30; y < S; y += 40) { ctx.fillStyle = '#e8e8e0'; ctx.beginPath(); ctx.arc(196, y, 3, 0, 7); ctx.fill(); }
      break;
    case 'cardigan':
      for (let y = 0; y < S; y += 4) { ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(0, y, S, 2); }
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(186, 0, 12, S); for (let y = 30; y < 200; y += 36) { ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(192, y, 4, 0, 7); ctx.fill(); }
      break;
    case 'police':
      ctx.fillStyle = c.accent; ctx.fillRect(0, 150, S, 10); ctx.fillStyle = '#e0c040'; ctx.fillRect(150, 165, 18, 22); ctx.save(); ctx.translate(64, 130); ctx.scale(1, -1); ctx.fillStyle = '#e8e8e8'; ctx.font = 'bold 26px Arial'; ctx.textAlign = 'center'; ctx.fillText('POLICIA', 0, 10); ctx.restore();
      break;
    case 'hivis':
      for (const y of [60, 130]) { ctx.fillStyle = c.accent; ctx.fillRect(0, y, S, 14); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(0, y + 4, S, 4); }
      break;
    case 'dress':
      for (let i = 0; i < 160; i++) { ctx.fillStyle = c.accent; const x = r() * S, y = r() * S; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x + Math.cos(k * 1.26) * 4, y + Math.sin(k * 1.26) * 4, 2.5, 0, 7); ctx.fill(); } }
      break;
  }
  // pliegues y desgaste
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 2; for (let i = 0; i < 14; i++) { const x = r() * S, y = r() * S; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 10, y + 6, x + 20 + r() * 20, y + r() * 10); ctx.stroke(); }
  if (c.worn) { for (let i = 0; i < 30; i++) { ctx.fillStyle = `rgba(200,190,170,${0.05 + r() * 0.1})`; ctx.beginPath(); ctx.arc(r() * S, r() * S, 4 + r() * 14, 0, 7); ctx.fill(); } }
  for (let i = 0; i < 2500; i++) { const v = r() < 0.5 ? 0 : 255; ctx.fillStyle = `rgba(${v},${v},${v},0.035)`; ctx.fillRect(r() * S, r() * S, 1, 1); }
}

// ---------- registro de capas ----------
export const CL = {};
const ORDERED = [];
for (const k of Object.keys(FACES)) ORDERED.push(['face_' + k, (c, i) => drawFace(c, FACES[k], 77 + i)]);
for (const [k, f] of GENERIC) ORDERED.push(['face_' + k, (c, i) => drawFace(c, f, 300 + i)]);
for (const [k, f] of ZOMBIE) ORDERED.push(['face_' + k, (c, i) => drawFace(c, f, 600 + i)]);
for (const k of Object.keys(CLOTHES)) ORDERED.push(['cloth_' + k, (c, i) => drawCloth(c, CLOTHES[k], 900 + i)]);
// pelo: base clara que se tiñe con el color del personaje
ORDERED.push(['hair_curly', (c, i) => { const r = rng(4242); c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, S, S); for (let k = 0; k < 900; k++) { const x = r() * S, y = r() * S, rr = 3 + r() * 5; c.strokeStyle = `rgba(0,0,0,${0.25 + r() * 0.35})`; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, rr, r() * 6, r() * 6 + 3.5); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x - 1, y - 1, rr * 0.6, 3.6, 5); c.stroke(); } }]);
ORDERED.push(['hair_short', (c, i) => { const r = rng(4343); c.fillStyle = '#cfcfcf'; c.fillRect(0, 0, S, S); for (let k = 0; k < 2600; k++) { const x = r() * S, y = r() * S; c.strokeStyle = `rgba(0,0,0,${0.15 + r() * 0.3})`; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y + 4 + r() * 6); c.stroke(); } }]);
ORDERED.forEach(([k], i) => { CL[k] = 100 + i; });
export const civFace = (skinIdx, female, old) => CL[`face_civ${skinIdx}${female ? (old ? 'g' : 'f') : (old ? 'o' : 'm')}`];

export function buildCharTextures(gl) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const ctx = cv.getContext('2d', { willReadFrequently: true });
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, gl.SRGB8_ALPHA8, S, S, ORDERED.length);
  ORDERED.forEach(([, fn], i) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, S, S); fn(ctx, i); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, ctx.getImageData(0, 0, S, S).data); });
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return tex;
}
