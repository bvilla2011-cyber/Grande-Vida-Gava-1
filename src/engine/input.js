// Entrada: teclado reasignable, ratón con bloqueo de puntero y mando (Gamepad API).
export const DEFAULT_BINDINGS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', crouch: 'ControlLeft',
  interact: 'KeyF', guard: 'KeyR', dodgeL: 'KeyQ', dodgeR: 'KeyE', push: 'KeyV', inventory: 'Tab', map: 'KeyM',
  missions: 'KeyJ', stats: 'KeyK', pause: 'Escape', quicksave: 'F5',
};
export const ACTION_LABELS = {
  forward: 'Avanzar', back: 'Retroceder', left: 'Izquierda', right: 'Derecha', jump: 'Saltar', sprint: 'Correr', crouch: 'Agacharse',
  interact: 'Interactuar', guard: 'Guardia', dodgeL: 'Esquiva izquierda', dodgeR: 'Esquiva derecha', push: 'Empujón', inventory: 'Inventario',
  map: 'Mapa', missions: 'Misiones', stats: 'Personaje y habilidades', pause: 'Pausa', quicksave: 'Guardado rápido',
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.bindings = { ...DEFAULT_BINDINGS };
    this.keys = new Set(); this.pressed = new Set(); this.mouse = { dx: 0, dy: 0, buttons: new Set(), clicked: new Set() };
    this.sensitivity = 1; this.invertY = false; this.locked = false; this.enabled = true; this.listening = null;
    this.pad = { buttons: [], prev: [], axes: [0, 0, 0, 0] };
    addEventListener('keydown', (e) => {
      if (this.listening) { e.preventDefault(); const cb = this.listening; this.listening = null; cb(e.code); return; }
      if (['Tab', 'Space', 'F5'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.ctrlKey && e.code === 'KeyW') e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code); this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    addEventListener('blur', () => { this.keys.clear(); this.mouse.buttons.clear(); });
    canvas.addEventListener('mousedown', (e) => { this.mouse.buttons.add(e.button); this.mouse.clicked.add(e.button); });
    addEventListener('mouseup', (e) => this.mouse.buttons.delete(e.button));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // sin bloqueo de puntero (p. ej. dentro de un iframe que no lo permite): se mira arrastrando
    addEventListener('mousemove', (e) => { if (this.locked || (!this.locked && this.dragLook && e.buttons)) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    document.addEventListener('pointerlockerror', () => { this.dragLook = true; this.onLockError && this.onLockError(); });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
  }
  lock() { if (!this.locked && this.canvas.requestPointerLock) { try { const r = this.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { this.dragLook = true; this.onLockError && this.onLockError(); }); } catch (e) { this.dragLook = true; } } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(action) { return this.enabled && (this.keys.has(this.bindings[action]) || (action === 'sprint' && this.keys.has('ShiftRight')) || (action === 'crouch' && this.keys.has('KeyC')) || this.padDown(action)); }
  hit(action) { return this.enabled && (this.pressed.has(this.bindings[action]) || (action === 'crouch' && this.pressed.has('KeyC')) || this.padHit(action)); }
  punch(side) { const b = side === 'L' ? 0 : 2; return this.enabled && (this.mouse.clicked.has(b) || this.padHit(side === 'L' ? 'punchL' : 'punchR') || (side === 'R' && this.padHit('upper'))); }
  padUpper() { return this.padHit('upper'); }
  padStrafe() { return Math.abs(this.pad.axes[0] || 0) > 0.55; }
  axis() {
    let x = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0), y = (this.down('forward') ? 1 : 0) - (this.down('back') ? 1 : 0);
    const a = this.pad.axes; if (Math.abs(a[0]) > 0.2) x = a[0]; if (Math.abs(a[1]) > 0.2) y = -a[1];
    return [x, y];
  }
  look() {
    let dx = this.mouse.dx * 0.0022 * this.sensitivity, dy = this.mouse.dy * 0.0022 * this.sensitivity * (this.invertY ? -1 : 1);
    if (this.keys.has('ArrowLeft')) dx -= 0.03 * this.sensitivity; if (this.keys.has('ArrowRight')) dx += 0.03 * this.sensitivity;
    if (this.keys.has('ArrowUp')) dy -= 0.02 * this.sensitivity; if (this.keys.has('ArrowDown')) dy += 0.02 * this.sensitivity;
    const a = this.pad.axes; if (Math.abs(a[2]) > 0.15) dx += a[2] * 0.045 * this.sensitivity; if (Math.abs(a[3]) > 0.15) dy += a[3] * 0.035 * this.sensitivity;
    return this.enabled ? [dx, dy] : [0, 0];
  }
  // Mando estándar: A=salto, B=esquivar, X=interactuar, Y=empujón, LB/RB=golpes, LT=guardia, RT=correr, Start=pausa
  static PAD = { jump: 0, dodge: 1, interact: 2, upper: 3, punchL: 4, punchR: 5, guard: 6, sprint: 7, map: 8, pause: 9, crouch: 10, inventory: 12, missions: 13, push: 14, stats: 15 };
  padDown(a) { const i = Input.PAD[a]; return i !== undefined && !!this.pad.buttons[i]; }
  padHit(a) { if (a === 'dodgeL' || a === 'dodgeR') { const i = Input.PAD.dodge, x = this.pad.axes[0] || 0; return !!this.pad.buttons[i] && !this.pad.prev[i] && (a === 'dodgeL' ? x < -0.3 : x >= -0.3); } const i = Input.PAD[a]; return i !== undefined && !!this.pad.buttons[i] && !this.pad.prev[i]; }
  poll() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; const p = pads && [...pads].find((x) => x);
    this.pad.prev = this.pad.buttons;
    if (p) { this.pad.buttons = p.buttons.map((b) => b.pressed); this.pad.axes = [...p.axes]; } else { this.pad.buttons = []; this.pad.axes = [0, 0, 0, 0]; }
  }
  endFrame() { this.pressed.clear(); this.mouse.clicked.clear(); this.mouse.dx = this.mouse.dy = 0; }
  keyName(code) { return (code || '').replace('Key', '').replace('Digit', '').replace('Left', ' izq.').replace('Right', ' der.').replace('Space', 'Espacio').replace('Escape', 'Esc').replace('Control', 'Ctrl'); }
}
