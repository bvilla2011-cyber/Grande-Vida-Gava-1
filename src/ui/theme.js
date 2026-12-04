// Identidad visual de GVG 1 en clave GTA IV: sobria, oscura, tipografía estrecha en mayúsculas,
// acento azul claro, logo con «1» dorado y pantallas de carga con paneles de arte que se desplazan.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const TIPS = [
  'Q / E (o B en el mando) para esquivar. Justo después, contraataca: el golpe pega mucho más.',
  'Mantén R (LT en el mando) para cubrirte. Si te quedas sin resistencia, te rompen la guardia.',
  'A o D + clic lanza un gancho. Agachado, el golpe sale en uppercut.',
  'Mantén T (L3 en el mando) para abrir la rueda de armas.',
  'Encadena golpes seguidos para subir el combo: cada golpe del combo hace más daño.',
  'De noche salen más infectados. Los dormidos se despiertan si haces ruido cerca.',
  'El sofá de casa sirve para guardar y para dormir hasta la mañana.',
  'Entrena en los sacos del gimnasio de Gratrock para ganar experiencia.',
  'Los vecinos recuerdan quién les ha pegado. Y algunos tienen amigos.',
  'Si un mando no responde: Ajustes → Controles → Configurar mando.',
];
const ART = ['assets/ui/loading/l1.jpg', 'assets/ui/loading/l2.jpg', 'assets/ui/loading/l3.jpg', 'assets/ui/loading/l4.jpg'];
const TINTS = ['iv-t-blue', 'iv-t-amber', 'iv-t-green', 'iv-t-red'];

export function logoHTML(size = '') {
  return `<div class="iv-logo ${size}"><div class="iv-mark"><span class="iv-gvg">GVG</span><span class="iv-num">1</span></div><div class="iv-sub">GRANDE VIDA GAVÀ</div></div>`;
}

export function loaderHTML(title = 'Cargando') {
  const pick = [...ART].sort(() => Math.random() - 0.5).slice(0, 3), tints = [...TINTS].sort(() => Math.random() - 0.5);
  return `<div class="iv iv-load">
    <div class="iv-art">${pick.map((src, i) => `<div class="iv-pan p${i} ${tints[i]}"><img src="${src}" alt=""><i class="iv-dots"></i></div>`).join('')}</div>
    <div class="iv-vig"></div>
    <div class="iv-corner">${logoHTML('sm')}</div>
    <div class="iv-loadbar"><div class="iv-tip"></div><div class="iv-lrow"><span class="iv-spin"></span><span class="mx-title">${esc(title)}</span><span class="mx-pct">0%</span></div><div class="iv-track"><div class="mx-fill"></div></div></div>
  </div>`;
}

// anima el porcentaje y rota los consejos mientras está visible
export function runLoader(root, { minMs = 1400 } = {}) {
  const fill = root.querySelector('.mx-fill'), pct = root.querySelector('.mx-pct'), tipP = root.querySelector('.iv-tip');
  let v = 0, target = 0.82, done = false, ti = (Math.random() * TIPS.length) | 0; const t0 = performance.now();
  const setTip = () => { if (!tipP) return; tipP.classList.remove('in'); void tipP.offsetWidth; tipP.textContent = TIPS[ti]; tipP.classList.add('in'); };
  setTip(); const tipIv = setInterval(() => { ti = (ti + 1) % TIPS.length; setTip(); }, 4200);
  const tick = () => { if (!root.isConnected) return clearInterval(tipIv); v += (target - v) * 0.06; if (fill) fill.style.width = (v * 100).toFixed(1) + '%'; if (pct) pct.textContent = Math.round(v * 100) + '%'; if (!(done && v > 0.995)) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return {
    async finish() {
      const wait = minMs - (performance.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      done = true; target = 1; await new Promise((r) => setTimeout(r, 380)); clearInterval(tipIv);
    },
  };
}

// barra de ayuda de botones al pie de los menús (cambia entre teclado y mando)
export function hintsHTML(game, items) {
  const pad = game.input.pad.connected;
  const K = { ok: pad ? 'A' : 'Enter', back: pad ? 'B' : 'Esc', move: pad ? '✥' : '↑↓' };
  return `<div class="iv-hints">${items.map(([k, t]) => `<span><b class="${pad ? 'pad' : ''} k-${k}">${K[k] || k}</b>${esc(t)}</span>`).join('')}</div>`;
}

export const nextPaint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
