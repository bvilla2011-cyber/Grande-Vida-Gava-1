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
  pad() { return this.g.input.getPad(); }
  items() {
    const root = document.getElementById('ui'); if (!root) return [];
    return [...root.querySelectorAll('[data-a], input[type=range], select')].filter((e) => e.offsetParent !== null && !e.disabled && getComputedStyle(e).visibility !== 'hidden');
  }
  active() { return this.g.mode !== 'playing' || !!this.g.ui?.overlay; }
  tick(t) {
    const p = this.pad(); if (!p) { this.prev = []; return; }
    const inp = this.g.input, C = inp.cfg, b = p.buttons.map((x) => x.pressed || x.value > 0.55), hit = (i) => b[i] && !this.prev[i];
    const rx = (i) => p.axes[i] || 0, ay = rx(C.axes.ly), ax = rx(C.axes.lx);
    const B = C.btn, dir = b[B.dpadU] || ay < -0.5 ? -1 : b[B.dpadD] || ay > 0.5 ? 1 : 0, side = b[B.dpadL] || ax < -0.5 ? -1 : b[B.dpadR] || ax > 0.5 ? 1 : 0;
    if (inp.padListen || inp.padListenAxis) { this.prev = b; return; } // se está asignando un botón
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
        if (hit(B.jump) && el && settled) el.click();
      }
      if (settled && (hit(B.dodge) || (hit(B.pause) && this.g.mode === 'paused'))) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
    } else {
      // en juego: A o X pasan las frases de los diálogos y las cinemáticas
      if ((hit(B.jump) || hit(B.interact)) && this.g.dialogueActive) this.g.director.skip = true;
      if (hit(B.jump) && document.getElementById('skiphint')?.style.display === 'block') this.g.director.cineSkip = true;
    }
    this.prev = b;
  }
}
