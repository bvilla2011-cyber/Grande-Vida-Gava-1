// Texturas procedurales generadas con Canvas 2D (sin recursos externos).
// Canal alfa: 1 = superficie opaca, 0 = cristal (refleja el cielo de día y se ilumina de noche).
import { rng } from './math.js';

export const SIZE = 512;
export const L = {
  WHITE: 0, FACADE_A: 1, FACADE_B: 2, FACADE_C: 3, SHUTTER: 4, SHOP: 5, ASPHALT: 6, PANOT: 7, GRASS: 8,
  CONCRETE: 9, GRAFFITI: 10, WOOD: 11, TILE: 12, RUST: 13, POSTERS: 14, ROOF: 15, DIRT: 16, ASPHALT_LANE: 17,
  GYM: 18, RING: 19, TRAIN: 20, STATION: 21, BRICK: 22, FACADE_D: 23, PLASTER_IN: 24, FABRIC: 25, LEAVES: 26,
  SIGN0: 27,
};

export const SIGNS = [
  { id: 'paki', t: 'EL PAKI', s: 'ALIMENTACIÓ · 24H', bg: '#1d6b3a', fg: '#ffd640' },
  { id: 'gym', t: 'GIMNÀS GRATROCK', s: 'BOXA · DES DE 2009', bg: '#141414', fg: '#e8312b' },
  { id: 'estacio', t: 'ESTACIÓ DE GAVÀ', s: 'Rodalies · Línia R2 Sud', bg: '#f2f2f2', fg: '#1b3d8f' },
  { id: 'ajuntament', t: 'AJUNTAMENT DE GAVÀ', s: '', bg: '#e9e1cf', fg: '#3b2f22', plaque: true },
  { id: 'rambla', t: 'Rambla de Pompeu Fabra', s: 'Gavà', bg: '#f4f4f0', fg: '#1a1a1a', street: true },
  { id: 'placat', t: 'Plaça de Catalunya', s: 'Gavà', bg: '#f4f4f0', fg: '#1a1a1a', street: true },
  { id: 'balmes', t: 'Plaça de Jaume Balmes', s: 'Gavà', bg: '#f4f4f0', fg: '#1a1a1a', street: true },
  { id: 'bar', t: 'BAR LA RAMBLA', s: 'TAPES · CERVESA · GENERADOR', bg: '#7a1f1f', fg: '#ffe9c4' },
  { id: 'farmacia', t: '✚ FARMÀCIA', s: 'TANCADA', bg: '#0f6d3c', fg: '#ffffff' },
  { id: 'forn', t: 'FORN DE PA', s: 'Pa del dia · si n\'hi ha', bg: '#b8742c', fg: '#fff6e0' },
  { id: 'castell', t: '← CASTELLDEFELS', s: 'Carretera tallada', bg: '#1f4fa0', fg: '#ffffff' },
  { id: 'vilad', t: 'VILADECANS →', s: 'Pas restringit', bg: '#1f4fa0', fg: '#ffffff' },
  { id: 'barnasud', t: 'BARNASUD', s: 'MERCAT · NOMÉS AMB PERMÍS', bg: '#d8501e', fg: '#ffffff' },
  { id: 'tintorer', t: 'CAN TINTORER', s: 'ZONA ESPORTIVA', bg: '#2b2b6b', fg: '#ffffff' },
  { id: 'millenni', t: 'PARC DEL MIL·LENNI', s: 'No hi entris de nit', bg: '#3a5a2a', fg: '#f0f0d0' },
  { id: 'lluc', t: 'TORRE LLUC', s: 'MUSEU DE GAVÀ', bg: '#e9e1cf', fg: '#3b2f22', plaque: true },
  { id: 'perill', t: 'PERILL · PELIGRO', s: 'INFECTATS — NO PASSAR', bg: '#f2c200', fg: '#111111', warn: true },
  { id: 'gavamar', t: 'GAVÀ MAR', s: 'ZONA AÏLLADA', bg: '#f2c200', fg: '#111111', warn: true },
  { id: 'major', t: 'Carrer Major', s: 'Gavà', bg: '#f4f4f0', fg: '#1a1a1a', street: true },
  { id: 'jc1', t: 'Av. de Joan Carles I', s: 'Gavà', bg: '#f4f4f0', fg: '#1a1a1a', street: true },
  { id: 'perruq', t: 'PERRUQUERIA LOLI', s: 'Tallem amb tisores', bg: '#c2387a', fg: '#ffffff' },
  { id: 'mercat', t: 'MERCAT CLANDESTÍ', s: 'Es canvia de tot', bg: '#333', fg: '#ffcc33' },
  { id: 'salex', t: 'Portal 14', s: 'Família Carpio — 1r 2a', bg: '#d9d4c7', fg: '#222', plaque: true },
];
export const signLayer = (id) => L.SIGN0 + SIGNS.findIndex((s) => s.id === id);
export const LAYER_COUNT = L.SIGN0 + SIGNS.length;

function noise(ctx, r, amount, alpha = 0.08, size = 2) {
  for (let i = 0; i < amount; i++) {
    const v = (r() * 255) | 0; ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(r() * SIZE, r() * SIZE, size * (0.5 + r()), size * (0.5 + r()));
  }
}
function stains(ctx, r, n, color, maxR = 80) {
  for (let i = 0; i < n; i++) {
    const x = r() * SIZE, y = r() * SIZE, rr = 10 + r() * maxR;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
}
function drips(ctx, r, n) { // churretes de humedad bajo ventanas
  for (let i = 0; i < n; i++) { ctx.fillStyle = `rgba(40,35,30,${0.05 + r() * 0.08})`; ctx.fillRect(r() * SIZE, r() * SIZE, 2 + r() * 6, 40 + r() * 160); }
}
function setAlphaRect(ctx, x, y, w, h) { // marca cristal en el canal alfa
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,1)'; ctx.fillRect(x, y, w, h); ctx.restore();
}

function facade(ctx, r, wall, opts = {}) {
  ctx.fillStyle = wall; ctx.fillRect(0, 0, SIZE, SIZE);
  noise(ctx, r, 2500, 0.05, 3); stains(ctx, r, 10, 'rgba(60,50,40,0.12)'); drips(ctx, r, 12);
  // Ventana / balconera mediterránea centrada en la baldosa (1 vano x 1 planta)
  const wx = 150, wy = 70, ww = 212, wh = 330;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(wx - 14, wy - 14, ww + 28, wh + 20); // marco
  ctx.fillStyle = opts.frame || '#d8d2c4'; ctx.fillRect(wx - 10, wy - 10, ww + 20, wh + 14);
  const closed = opts.shutters === 'closed' || (opts.shutters === 'mix' && r() < 0.4);
  if (closed) { // persiana enrollable bajada
    ctx.fillStyle = opts.shutterColor || '#8a6a3c'; ctx.fillRect(wx, wy, ww, wh);
    for (let y = wy; y < wy + wh; y += 9) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(wx, y, ww, 2); }
  } else {
    ctx.fillStyle = '#2b3440'; ctx.fillRect(wx, wy, ww, wh);
    setAlphaRect(ctx, wx + 6, wy + 6, ww - 12, wh * 0.55);
    // persiana medio subida
    ctx.fillStyle = opts.shutterColor || '#8a6a3c'; ctx.fillRect(wx, wy, ww, wh * 0.4);
    for (let y = wy; y < wy + wh * 0.4; y += 9) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(wx, y, ww, 2); }
    ctx.fillStyle = '#d8d2c4'; ctx.fillRect(wx + ww / 2 - 3, wy + wh * 0.4, 6, wh * 0.6);
  }
  // Balcón de hierro
  if (opts.balcony !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(wx - 40, wy + wh - 6, ww + 80, 16);
    ctx.fillStyle = '#3d3a36'; ctx.fillRect(wx - 40, wy + wh - 110, ww + 80, 6);
    for (let x = wx - 40; x <= wx + ww + 40; x += 14) ctx.fillRect(x, wy + wh - 110, 3, 104);
    if (r() < 0.55) { // ropa tendida
      ctx.strokeStyle = '#555'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx - 30, wy + wh - 160); ctx.lineTo(wx + ww + 30, wy + wh - 160); ctx.stroke();
      const cols = ['#c94a4a', '#4a7ac9', '#e8e2d0', '#d9b63a', '#5a9a5a', '#9a5ab0', '#222'];
      for (let x = wx - 20; x < wx + ww + 10; x += 30 + r() * 25) {
        ctx.fillStyle = cols[(r() * cols.length) | 0]; const w = 18 + r() * 26, h = 30 + r() * 50; ctx.fillRect(x, wy + wh - 160, w, h);
        ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(x, wy + wh - 160 + h - 6, w, 6);
      }
    }
    if (r() < 0.3) { ctx.fillStyle = '#5c3b22'; ctx.fillRect(wx + ww - 20, wy + wh - 60, 40, 50); ctx.fillStyle = '#4c7a2e'; ctx.beginPath(); ctx.arc(wx + ww, wy + wh - 70, 26, 0, Math.PI * 2); ctx.fill(); }
  }
  // franja de forjado
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, SIZE - 22, SIZE, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, SIZE - 26, SIZE, 4);
}

function drawLayer(ctx, layer, r) {
  ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, SIZE, SIZE);
  switch (layer) {
    case L.WHITE: ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, SIZE, SIZE); break;
    case L.FACADE_A: facade(ctx, r, '#d9c7a4', { shutters: 'mix' }); break;
    case L.FACADE_B: facade(ctx, r, '#c48a5c', { shutters: 'mix', shutterColor: '#6d5a44' }); break;
    case L.FACADE_C: facade(ctx, r, '#9d9a92', { shutters: 'closed', shutterColor: '#7b7e80' }); break;
    case L.FACADE_D: facade(ctx, r, '#e6e1d8', { shutters: 'mix', balcony: true, shutterColor: '#9aa0a3', frame: '#bfc3c4' }); break;
    case L.SHUTTER: {
      ctx.fillStyle = '#3c3a37'; ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#8d8f91'; ctx.fillRect(40, 60, SIZE - 80, SIZE - 60);
      for (let y = 60; y < SIZE; y += 12) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(40, y, SIZE - 80, 3); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(40, y + 3, SIZE - 80, 2); }
      stains(ctx, r, 8, 'rgba(120,60,20,0.25)', 60); graffitiTags(ctx, r, 3); break;
    }
    case L.SHOP: {
      ctx.fillStyle = '#2d2a26'; ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#5a564f'; ctx.fillRect(30, 40, SIZE - 60, SIZE - 40);
      ctx.fillStyle = '#c9a25a'; ctx.fillRect(40, 50, SIZE - 80, SIZE - 50);
      setAlphaRect(ctx, 46, 56, SIZE - 92, SIZE - 120);
      ctx.fillStyle = '#8d8f91'; ctx.fillRect(40, 50, SIZE - 80, 60);
      for (let y = 50; y < 110; y += 12) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(40, y, SIZE - 80, 3); }
      break;
    }
    case L.ASPHALT: case L.ASPHALT_LANE: {
      ctx.fillStyle = '#3e3f41'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 9000, 0.12, 2);
      stains(ctx, r, 6, 'rgba(0,0,0,0.25)', 90);
      ctx.strokeStyle = 'rgba(20,20,20,0.6)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) { ctx.beginPath(); let x = r() * SIZE, y = r() * SIZE; ctx.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; ctx.lineTo(x, y); } ctx.stroke(); }
      if (layer === L.ASPHALT_LANE) { ctx.fillStyle = 'rgba(225,220,200,0.75)'; ctx.fillRect(SIZE / 2 - 6, 0, 12, SIZE * 0.55); }
      for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(80,110,50,0.5)'; ctx.fillRect(r() * SIZE, r() * SIZE, 6 + r() * 20, 3 + r() * 6); }
      break;
    }
    case L.PANOT: { // baldosa de la flor de Barcelona
      ctx.fillStyle = '#a9a59c'; ctx.fillRect(0, 0, SIZE, SIZE);
      const n = 8, s = SIZE / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = i * s, y = j * s, sh = 150 + ((r() * 30) | 0);
        ctx.fillStyle = `rgb(${sh},${sh - 4},${sh - 12})`; ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.fillStyle = 'rgba(0,0,0,0.07)';
        for (const [cx, cy] of [[x, y], [x + s, y], [x, y + s], [x + s, y + s]]) { ctx.beginPath(); ctx.arc(cx, cy, s * 0.32, 0, Math.PI * 2); ctx.fill(); }
        ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.12, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; ctx.beginPath(); ctx.ellipse(x + s / 2 + Math.cos(a) * s * 0.22, y + s / 2 + Math.sin(a) * s * 0.22, s * 0.09, s * 0.05, a, 0, Math.PI * 2); ctx.fill(); }
      }
      noise(ctx, r, 4000, 0.08, 2); stains(ctx, r, 5, 'rgba(40,40,30,0.18)', 70);
      for (let i = 0; i < 10; i++) { ctx.fillStyle = 'rgba(70,100,40,0.45)'; ctx.fillRect(((r() * n) | 0) * s - 1, r() * SIZE, 3, 8 + r() * 30); }
      break;
    }
    case L.GRASS: {
      ctx.fillStyle = '#4b5a2c'; ctx.fillRect(0, 0, SIZE, SIZE);
      for (let i = 0; i < 9000; i++) { const g = 70 + r() * 70; ctx.fillStyle = `rgba(${g * 0.7},${g},${g * 0.4},0.7)`; ctx.fillRect(r() * SIZE, r() * SIZE, 2, 4 + r() * 8); }
      stains(ctx, r, 8, 'rgba(90,70,40,0.35)', 60); break;
    }
    case L.LEAVES: {
      ctx.fillStyle = '#3d5a24'; ctx.fillRect(0, 0, SIZE, SIZE);
      for (let i = 0; i < 2500; i++) { const g = 60 + r() * 90; ctx.fillStyle = `rgba(${g * 0.6},${g},${g * 0.35},0.8)`; ctx.beginPath(); ctx.ellipse(r() * SIZE, r() * SIZE, 6, 3, r() * 3, 0, 7); ctx.fill(); }
      break;
    }
    case L.DIRT: { ctx.fillStyle = '#6e5c45'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 8000, 0.15, 3); stains(ctx, r, 10, 'rgba(40,30,20,0.3)'); break; }
    case L.CONCRETE: case L.STATION: {
      ctx.fillStyle = layer === L.STATION ? '#bdb7aa' : '#8f8c86'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 6000, 0.08, 3);
      stains(ctx, r, 10, 'rgba(50,45,40,0.2)'); drips(ctx, r, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (let y = 0; y < SIZE; y += 128) ctx.fillRect(0, y, SIZE, 2);
      if (layer === L.STATION) graffitiTags(ctx, r, 2);
      break;
    }
    case L.BRICK: {
      ctx.fillStyle = '#7b5a48'; ctx.fillRect(0, 0, SIZE, SIZE);
      for (let y = 0, row = 0; y < SIZE; y += 32, row++) for (let x = (row % 2) * -32; x < SIZE; x += 64) {
        const c = 120 + r() * 50; ctx.fillStyle = `rgb(${c},${c * 0.55},${c * 0.4})`; ctx.fillRect(x + 2, y + 2, 60, 28);
      }
      noise(ctx, r, 3000, 0.1); break;
    }
    case L.GRAFFITI: {
      ctx.fillStyle = '#b7b1a5'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 4000, 0.08, 3); graffitiTags(ctx, r, 6, true); break;
    }
    case L.WOOD: {
      ctx.fillStyle = '#7a5434'; ctx.fillRect(0, 0, SIZE, SIZE);
      for (let y = 0; y < SIZE; y += 64) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(0, y, SIZE, 3); for (let k = 0; k < 30; k++) { ctx.fillStyle = `rgba(40,20,10,${r() * 0.2})`; ctx.fillRect(r() * SIZE, y + r() * 60, 40 + r() * 120, 2); } }
      break;
    }
    case L.TILE: case L.GYM: {
      const a = layer === L.TILE ? '#cfc7b6' : '#2a2a2c', b = layer === L.TILE ? '#b9ae98' : '#333336';
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { ctx.fillStyle = (i + j) % 2 ? a : b; ctx.fillRect(i * 64, j * 64, 64, 64); }
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i <= 8; i++) { ctx.fillRect(i * 64 - 1, 0, 2, SIZE); ctx.fillRect(0, i * 64 - 1, SIZE, 2); }
      noise(ctx, r, 3000, 0.06); stains(ctx, r, 5, 'rgba(0,0,0,0.12)'); break;
    }
    case L.RING: {
      ctx.fillStyle = '#2f4f8f'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 5000, 0.07); stains(ctx, r, 6, 'rgba(90,20,20,0.25)', 40);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 60px Arial Black, Arial'; ctx.textAlign = 'center'; ctx.fillText('GRATROCK', SIZE / 2, SIZE / 2 + 20); break;
    }
    case L.RUST: { ctx.fillStyle = '#6b4a35'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 6000, 0.18, 4); stains(ctx, r, 14, 'rgba(150,70,20,0.35)'); break; }
    case L.TRAIN: {
      ctx.fillStyle = '#c9ccce'; ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#c8261f'; ctx.fillRect(0, SIZE * 0.68, SIZE, 30);
      for (let x = 30; x < SIZE; x += 120) { ctx.fillStyle = '#24282c'; ctx.fillRect(x, 120, 80, 150); setAlphaRect(ctx, x + 4, 124, 72, 142); }
      stains(ctx, r, 12, 'rgba(110,60,20,0.35)'); graffitiTags(ctx, r, 4, true); break;
    }
    case L.POSTERS: {
      ctx.fillStyle = '#9b958a'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 3000, 0.08);
      for (let i = 0; i < 9; i++) {
        const x = 20 + (i % 3) * 165 + r() * 10, y = 20 + ((i / 3) | 0) * 165 + r() * 10;
        ctx.save(); ctx.translate(x + 70, y + 70); ctx.rotate((r() - 0.5) * 0.2);
        ctx.fillStyle = `rgb(${235 - r() * 30},${230 - r() * 30},${210 - r() * 40})`; ctx.fillRect(-70, -70, 140, 145);
        ctx.fillStyle = '#222'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center'; ctx.fillText(r() < 0.5 ? 'DESAPAREGUT' : 'DESAPARECIDO', 0, -50);
        ctx.fillStyle = '#777'; ctx.fillRect(-32, -40, 64, 64); ctx.fillStyle = '#bbb'; ctx.beginPath(); ctx.arc(0, -16, 14, 0, 7); ctx.fill(); ctx.fillRect(-20, 2, 40, 22);
        ctx.fillStyle = '#333'; ctx.font = '11px Arial'; ctx.fillText('Comboi 2031 · Gavà', 0, 42); ctx.fillText('Si el veus, avisa', 0, 58); ctx.restore();
      }
      break;
    }
    case L.ROOF: { ctx.fillStyle = '#76716a'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 9000, 0.15, 3); stains(ctx, r, 8, 'rgba(30,30,30,0.25)'); break; }
    case L.PLASTER_IN: { ctx.fillStyle = '#d7cfbd'; ctx.fillRect(0, 0, SIZE, SIZE); noise(ctx, r, 3000, 0.05, 3); stains(ctx, r, 4, 'rgba(90,70,40,0.06)'); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, SIZE - 30, SIZE, 30); break; }
    case L.FABRIC: { ctx.fillStyle = '#888'; ctx.fillRect(0, 0, SIZE, SIZE); for (let i = 0; i < SIZE; i += 4) { ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(i, 0, 2, SIZE); ctx.fillRect(0, i, SIZE, 2); } break; }
    default: {
      const s = SIGNS[layer - L.SIGN0]; if (s) drawSign(ctx, s, r);
    }
  }
}

function graffitiTags(ctx, r, n, big = false) {
  const words = ['SALEX', 'GVÀ 08850', 'POTRI KING', 'ON SÓN?', '2031', 'NO ET RINDIS', 'BICHOS FORA', 'GOLLAIS', 'R2 SUD', 'FUCK EL COMBOI', 'CT CREW', 'ZOMBIS NO'];
  const cols = ['#e33b3b', '#2c8fd6', '#f0c419', '#4cc36b', '#e85ad6', '#ffffff', '#111'];
  for (let i = 0; i < n; i++) {
    ctx.save(); ctx.translate(40 + r() * (SIZE - 80), 80 + r() * (SIZE - 120)); ctx.rotate((r() - 0.5) * 0.5);
    const sz = big ? 40 + r() * 50 : 22 + r() * 22; ctx.font = `italic bold ${sz}px Impact, Arial Black, Arial`;
    const w = words[(r() * words.length) | 0];
    ctx.lineWidth = sz / 7; ctx.strokeStyle = cols[(r() * cols.length) | 0]; ctx.strokeText(w, 0, 0);
    ctx.fillStyle = cols[(r() * cols.length) | 0]; ctx.fillText(w, 0, 0); ctx.restore();
  }
}

// Los carteles ocupan 4:1; el canvas es cuadrado, así que se dibuja estirado verticalmente.
function drawSign(ctx, s, r) {
  ctx.save(); ctx.scale(1, 4);
  const H = SIZE / 4;
  ctx.fillStyle = s.bg; ctx.fillRect(0, 0, SIZE, H);
  if (s.street) { ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 4; ctx.strokeRect(8, 6, SIZE - 16, H - 12); }
  if (s.warn) { for (let x = -40; x < SIZE; x += 40) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 20, 0); ctx.lineTo(x + 6, 12); ctx.lineTo(x - 14, 12); ctx.fill(); } }
  ctx.fillStyle = s.fg; ctx.textAlign = 'center';
  const big = s.street ? 'bold 34px Georgia, serif' : 'bold 46px Arial Black, Impact, Arial';
  ctx.font = big; let tw = ctx.measureText(s.t).width; const k = Math.min(1, (SIZE - 30) / tw);
  ctx.save(); ctx.translate(SIZE / 2, s.s ? H * 0.58 : H * 0.7); ctx.scale(k, 1); ctx.fillText(s.t, 0, 0); ctx.restore();
  if (s.s) { ctx.font = s.street ? 'italic 18px Georgia, serif' : 'bold 18px Arial'; ctx.fillText(s.s, SIZE / 2, H * 0.88); }
  ctx.restore();
  noise(ctx, r, 1500, 0.06, 3); stains(ctx, r, 3, 'rgba(60,40,20,0.2)', 60);
}

export function buildTextureArray(gl) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(SIZE) + 1, gl.SRGB8_ALPHA8, SIZE, SIZE, LAYER_COUNT);
  for (let l = 0; l < LAYER_COUNT; l++) {
    const r = rng(1000 + l * 77);
    drawLayer(ctx, l, r);
    const img = ctx.getImageData(0, 0, SIZE, SIZE);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, img.data);
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return tex;
}
