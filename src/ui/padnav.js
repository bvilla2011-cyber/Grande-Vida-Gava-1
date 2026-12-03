// Navegación de menús con mando: cruceta o stick izquierdo para moverse, A para aceptar, B para volver.
// Funciona en menús, pausa, inventario, elecciones, la nota y cualquier ventana con botones.
export class PadNav {
  constructor(game) {
    this.g = game; this.prev = []; this.idx = 0; this.repeatT = 0; this.lastDir = 0; this.connected = false;
    addEventListener('gamepadconnected', () => { this.connected = true; this.g.ui?.flash?.('Mando conectado', ''); });
    addEventListener('gamepaddisconnected', () => { this.connected = false; });
    const loop = (t) => { this.tick(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  pad() { const ps = navigator.getGamepads ? navigator.getGamepads() : []; return ps && [...ps].find((p) => p); }
  items() {
    const root = document.getElementById('ui'); if (!root) return [];
    return [...root.querySelectorAll('[data-a], input[type=range], select')].filter((e) => e.offsetParent !== null && !e.disabled && getComputedStyle(e).visibility !== 'hidden');
  }
  active() { return this.g.mode !== 'playing' || !!this.g.ui?.overlay; }
  tick(t) {
    const p = this.pad(); if (!p) { this.prev = []; return; }
    const b = p.buttons.map((x) => x.pressed), hit = (i) => b[i] && !this.prev[i];
    const ay = p.axes[1] || 0, ax = p.axes[0] || 0;
    const dir = b[12] || ay < -0.5 ? -1 : b[13] || ay > 0.5 ? 1 : 0, side = b[14] || ax < -0.5 ? -1 : b[15] || ax > 0.5 ? 1 : 0;
    if (this.g.mode !== this.lastMode) { this.lastMode = this.g.mode; this.modeT = performance.now(); }
    const settled = performance.now() - (this.modeT || 0) > 300;
    if (this.active()) {
      const list = this.items();
      if (list.length) {
        let cur = list.indexOf(document.activeElement); if (cur < 0) cur = Math.min(this.idx, list.length - 1);
        const step = dir || side * (list[cur]?.type === 'range' || list[cur]?.tagName === 'SELECT' ? 0 : 1);
        const now = performance.now();
        if (step && (step !== this.lastDir || now > this.repeatT)) {
          cur = (cur + step + list.length) % list.length; this.repeatT = now + (step !== this.lastDir ? 380 : 140);
          this.g.audio?.ui?.('hover');
        }
        this.lastDir = step;
        const el = list[cur]; this.idx = cur;
        if (el && document.activeElement !== el) { el.focus({ preventScroll: false }); el.scrollIntoView?.({ block: 'nearest' }); }
        if (el && side && (el.type === 'range') && (side !== this.lastSide || now > this.sideT)) {
          const st = +el.step || 1; el.value = +el.value + side * st; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
          this.sideT = now + 120;
        }
        if (el && side && el.tagName === 'SELECT' && side !== this.lastSide) {
          el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + side)); el.dispatchEvent(new Event('change', { bubbles: true }));
        }
        this.lastSide = side;
        if (hit(0) && el && settled) el.click();
      }
      if (settled && (hit(1) || (hit(9) && this.g.mode === 'paused'))) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
    } else {
      // en juego: A o X pasan las frases de los diálogos y las cinemáticas
      if ((hit(0) || hit(2)) && this.g.dialogueActive) this.g.director.skip = true;
      if (hit(0) && document.getElementById('skiphint')?.style.display === 'block') this.g.director.cineSkip = true;
    }
    this.prev = b;
  }
}
