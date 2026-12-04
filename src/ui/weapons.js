// Rueda de armas: mantén T (teclado) o L3 (mando). Apunta con el ratón o un stick y suelta para equipar.
// Una pulsación corta la deja abierta: elige con clic / A y ciérrala con T, Esc o B.
// Solo una ranura seleccionada a la vez: al elegir otra, la anterior se deselecciona. De momento solo hay puños.
const ICONS = {
  fists: '<path d="M14 30c0-6 3-9 7-9h18c4 0 7 3 7 7v6c0 9-6 15-15 15h-4c-8 0-13-6-13-12z M18 21v-4c0-2 2-4 4-4s4 2 4 4v4 M26 21v-6c0-2 2-4 4-4s4 2 4 4v6 M34 21v-5c0-2 2-4 4-4s4 2 4 4v8"/>',
  melee: '<path d="M10 50 L40 20 L46 14 L50 18 L44 24 L14 54 Z M38 22 l6 6"/>',
  pistol: '<path d="M8 22h38v8H30l-3 4h-6l-3 14h-8l3-18H8z"/>',
  smg: '<path d="M6 22h44v7H38v6h-6v-6h-6l-2 14h-7l2-14H6z M50 24h6"/>',
  shotgun: '<path d="M4 24h50v5H30l-4 3H14l-6 8H4l4-10H4z"/>',
  rifle: '<path d="M4 23h40v5H34v10h-5V28H22l-8 10H8l5-10H4z M44 24h12"/>',
  sniper: '<path d="M2 26h54v4H30l-6 8h-6l4-8H2z M20 18h14v6H20z"/>',
  thrown: '<path d="M30 18a14 14 0 1 1-0.1 0z M26 12h8v6h-8z M34 13l6-4"/>',
};
export const SLOTS = [
  { id: 'fists', name: 'Puños', has: true },
  { id: 'melee', name: 'Cuerpo a cuerpo' },
  { id: 'pistol', name: 'Pistolas' },
  { id: 'smg', name: 'Subfusiles' },
  { id: 'shotgun', name: 'Escopetas' },
  { id: 'rifle', name: 'Fusiles' },
  { id: 'sniper', name: 'Francotirador' },
  { id: 'thrown', name: 'Arrojadizas' },
];
export const weaponIcon = (id) => `<svg viewBox="0 0 60 60" class="wic">${ICONS[id] || ''}</svg>`;

export class WeaponWheel {
  constructor(game) {
    this.g = game; this.open = false; this.hover = -1; this.cursor = [0, 0]; this.heldSince = 0; this.sticky = false;
    const N = SLOTS.length, R = 150, r0 = 62;
    const seg = (i) => { // sector anular en SVG
      const a0 = (i - 0.5) / N * Math.PI * 2 - Math.PI / 2 + 0.012, a1 = (i + 0.5) / N * Math.PI * 2 - Math.PI / 2 - 0.012;
      const p = (a, rr) => `${(200 + Math.cos(a) * rr).toFixed(1)} ${(200 + Math.sin(a) * rr).toFixed(1)}`;
      return `M${p(a0, r0)} L${p(a0, R)} A${R} ${R} 0 0 1 ${p(a1, R)} L${p(a1, r0)} A${r0} ${r0} 0 0 0 ${p(a0, r0)}Z`;
    };
    const el = document.createElement('div'); el.id = 'wheel';
    el.innerHTML = `<div class="wh-dim"></div><div class="wh-box">
      <svg viewBox="0 0 400 400" class="wh-svg">${SLOTS.map((s, i) => { const a = i / N * Math.PI * 2 - Math.PI / 2, x = 200 + Math.cos(a) * 106, y = 200 + Math.sin(a) * 106;
        return `<g class="wh-seg${s.has ? '' : ' empty'}" data-i="${i}"><path d="${seg(i)}"/><g transform="translate(${(x - 21).toFixed(1)} ${(y - 21).toFixed(1)}) scale(0.7)" class="wh-ic">${ICONS[s.id]}</g></g>`; }).join('')}
        <circle cx="200" cy="200" r="56" class="wh-core"/></svg>
      <div class="wh-center"><div class="wh-name"></div><div class="wh-state"></div></div></div>
      <div class="wh-help"></div>`;
    game.ui.root.appendChild(el); this.el = el;
    el.querySelectorAll('.wh-seg').forEach((g) => {
      g.addEventListener('pointerenter', () => this.setHover(+g.dataset.i));
      g.addEventListener('click', () => { this.setHover(+g.dataset.i); this.choose(); this.close(); });
    });
    el.querySelector('.wh-dim').addEventListener('click', () => this.close());
    this.render();
  }
  get equipped() { return this.g.player.weapon || 'fists'; }
  setHover(i) { if (i === this.hover) return; this.hover = i; this.g.audio.ui?.('hover'); this.render(); }
  show() {
    if (this.open || this.g.mode !== 'playing' || this.g.cinematic || this.g.dialogueActive) return;
    this.open = true; this.cursor = [0, 0]; this.hover = SLOTS.findIndex((s) => s.id === this.equipped); this.heldSince = performance.now(); this.sticky = false;
    this.el.classList.add('show'); this.g.audio.ui?.('open'); this.render();
  }
  close() { if (!this.open) return; this.open = false; this.el.classList.remove('show'); this.g.fx.slowmo(1, 0); }
  choose() {
    const s = SLOTS[this.hover]; if (!s) return;
    if (!s.has) { this.g.ui.notify(`No tienes ${s.name.toLowerCase()}`, 'bad'); return; }
    this.g.player.weapon = s.id; // radio: la anterior queda deseleccionada
    this.g.ui.weaponHud?.(s); this.render();
  }
  render() {
    const eq = this.equipped;
    this.el.querySelectorAll('.wh-seg').forEach((g) => { const i = +g.dataset.i; g.classList.toggle('hov', i === this.hover); g.classList.toggle('eq', SLOTS[i].id === eq); });
    const s = SLOTS[this.hover] || SLOTS[0];
    this.el.querySelector('.wh-name').textContent = s.name;
    this.el.querySelector('.wh-state').textContent = s.id === eq ? 'Equipado' : s.has ? 'Disponible' : 'Vacío';
    const pad = this.g.input.pad.connected;
    this.el.querySelector('.wh-help').innerHTML = pad ? '<b>Stick</b> elegir · <b>Suelta L3</b> equipar · <b>B</b> cerrar' : '<b>Ratón</b> elegir · <b>Suelta T</b> o <b>clic</b> equipar · <b>Esc</b> cerrar';
  }
  // cada fotograma (también desde Game.update)
  update() {
    const g = this.g, inp = g.input, key = inp.bindings.weapons || 'KeyT';
    const kHeld = inp.keys.has(key), pHeld = inp.padDown('weapons');
    if (!this.open) { if ((inp.pressed.has(key) || inp.padHit('weapons'))) this.show(); return; }
    g.fx.slowmo(0.2, 0.12); // el tiempo va a cámara lenta mientras eliges
    // pulsación corta → se queda abierta; mantenida → al soltar equipa
    const held = kHeld || pHeld, longHold = performance.now() - this.heldSince > 260;
    if (!held && !this.sticky) { if (longHold) { this.choose(); this.close(); return; } this.sticky = true; }
    if (this.sticky && (inp.pressed.has(key) || inp.padHit('weapons'))) { this.close(); return; }
    if (inp.pressed.has('Escape') || inp.padHit('dodge')) { inp.pressed.delete('Escape'); this.close(); return; }
    if (this.sticky && (inp.mouse.clicked.has(0) || inp.padHit('jump') || inp.pressed.has('Enter'))) { this.choose(); this.close(); return; }
    // cursor: ratón (relativo) y sticks
    const m = inp.mouse; this.cursor[0] += m.dx * 0.9; this.cursor[1] += m.dy * 0.9;
    const A = inp.pad.axes, sx = Math.abs(A[2]) + Math.abs(A[3]) > Math.abs(A[0]) + Math.abs(A[1]) ? [A[2], A[3]] : [A[0], A[1]];
    if (Math.hypot(sx[0], sx[1]) > 0.5) this.cursor = [sx[0] * 100, sx[1] * 100];
    const len = Math.hypot(...this.cursor); if (len > 100) this.cursor = this.cursor.map((v) => v / len * 100);
    if (len > 28) { let a = Math.atan2(this.cursor[1], this.cursor[0]) + Math.PI / 2; a = (a + Math.PI * 2) % (Math.PI * 2); this.setHover(Math.round(a / (Math.PI * 2) * SLOTS.length) % SLOTS.length); }
    for (let i = 0; i < SLOTS.length; i++) if (inp.pressed.has('Digit' + (i + 1))) { this.setHover(i); this.choose(); this.close(); return; }
  }
}
