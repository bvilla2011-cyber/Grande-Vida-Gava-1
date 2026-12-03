// Estilo maximalista para la pantalla de arranque, las pantallas de carga y los menús:
// collage callejero de Gavà (panot de flor, carteles pegados, cinta de obra, pegatinas, sellos y rótulos).
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const TIPS = [
  'Q / E (o B en el mando) para esquivar. Justo después, contraataca: el golpe pega mucho más.',
  'Mantén R (LT en el mando) para cubrirte. Si te quedas sin resistencia, te rompen la guardia.',
  'A o D + clic lanza un gancho. Agachado (Ctrl o C), el golpe sale en uppercut.',
  'Encadena golpes seguidos para subir el combo: cada golpe del combo hace más daño.',
  'De noche salen más infectados. Los dormidos se despiertan si haces ruido cerca.',
  'El sofá de casa sirve para guardar y para dormir hasta la mañana.',
  'Entrena en los sacos del gimnasio de Gratrock para ganar experiencia.',
  'Los vecinos recuerdan quién les ha pegado. Y algunos tienen amigos.',
  'Si un mando no responde: Ajustes → Controles → Configurar mando.',
  'Lo que decides en las misiones se guarda para siempre.',
];

const POSTERS = [
  ['EL PAKI', 'OBERT 24H · BEGUDES · TABAC', 'p-yel', -7, '6%', '9%'],
  ['GIMNÀS GRATROCK', 'BOXA · SACS · RING', 'p-pink', 5, '64%', '6%'],
  ['COMBOI 3', 'EVACUACIÓ · 03/12/2026', 'p-blue', -4, '72%', '58%'],
  ['BICHOS FORA', 'NO SURTIS DE NIT', 'p-red', 8, '3%', '66%'],
  ['TAPES', 'BAR LA RAMBLA', 'p-mint', -10, '46%', '74%'],
  ['R2 SUD', 'GAVÀ · VILADECANS · CASTELLDEFELS', 'p-cream', 3, '40%', '3%'],
];

export function logoHTML(small = false) {
  return `<div class="mx-logo${small ? ' sm' : ''}">
    <div class="mx-gvg" data-t="GVG">GVG</div>
    <div class="mx-burst"><span>1</span></div>
    <div class="mx-ribbon">GRANDE VIDA GAVÀ</div>
    <div class="mx-type">EST. 2026 · BAIX LLOBREGAT · 08850</div>
  </div>`;
}

export function decorHTML({ posters = true, dense = true, lite = false } = {}) {
  const ticker = 'GAVÀ 2032 ★ NO SURTIS DE NIT ★ EL PAKI OBERT ★ GIMNÀS GRATROCK ★ COMBOI 3 ★ R2 SUD ★ BICHOS FORA ★ GRANDE VIDA ★ ';
  const p = posters ? POSTERS.slice(0, dense ? 6 : 3).map(([t, s, c, r, x, y], i) =>
    `<div class="mx-poster ${c}" style="--r:${r}deg;left:${x};top:${y};--d:${i * 0.07}s"><b>${esc(t)}</b><i>${esc(s)}</i><u class="tape t1"></u><u class="tape t2"></u></div>`).join('') : '';
  if (lite) return `<div class="mx-bg"><div class="mx-panot"></div><div class="mx-glow"></div></div>
    <div class="mx-tape bot"><div class="mx-marq rev"><span>${ticker.repeat(4)}</span></div></div>`;
  return `<div class="mx-bg"><div class="mx-panot"></div><div class="mx-dots"></div><div class="mx-glow"></div></div>
    ${p}
    <div class="mx-stamp"><span>GAVÀ · 08850 · 2032 · GAVÀ · 08850 · 2032 ·</span></div>
    <div class="mx-barcode"><i></i><em>GVG-0001-2032</em></div>
    <div class="mx-tape top"><div class="mx-marq"><span>${ticker.repeat(4)}</span></div></div>
    <div class="mx-tape bot"><div class="mx-marq rev"><span>${ticker.repeat(4)}</span></div></div>`;
}

export function loaderHTML(title = 'LEVANTANDO GAVÀ', tip = TIPS[0]) {
  return `<div class="mx mx-load">${decorHTML()}
    <div class="mx-center">${logoHTML()}
      <div class="mx-bar"><div class="mx-fill"></div><div class="mx-bar-l"><span class="mx-title">${esc(title)}</span><span class="mx-pct">0%</span></div></div>
      <div class="mx-tip"><span class="mx-tag">CONSEJO</span><p>${esc(tip)}</p></div>
    </div></div>`;
}

// anima el porcentaje y cambia los consejos mientras está visible
export function runLoader(root, { minMs = 1400 } = {}) {
  const fill = root.querySelector('.mx-fill'), pct = root.querySelector('.mx-pct'), tipP = root.querySelector('.mx-tip p');
  let v = 0, target = 0.82, done = false, t0 = performance.now(), ti = (Math.random() * TIPS.length) | 0;
  if (tipP) tipP.textContent = TIPS[ti];
  const tipIv = setInterval(() => { ti = (ti + 1) % TIPS.length; if (tipP) { tipP.classList.remove('in'); void tipP.offsetWidth; tipP.textContent = TIPS[ti]; tipP.classList.add('in'); } }, 3800);
  const tick = () => { if (!root.isConnected) return clearInterval(tipIv); v += (target - v) * 0.06; if (fill) fill.style.width = (v * 100).toFixed(1) + '%'; if (pct) pct.textContent = Math.round(v * 100) + '%'; if (!(done && v > 0.995)) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return {
    async finish() {
      const wait = minMs - (performance.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      done = true; target = 1; await new Promise((r) => setTimeout(r, 380)); clearInterval(tipIv);
    },
  };
}

export const nextPaint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
