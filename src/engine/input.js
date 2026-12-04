// Entrada: teclado reasignable, ratón con bloqueo de puntero y mando (Gamepad API).
export const DEFAULT_BINDINGS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', crouch: 'ControlLeft',
  interact: 'KeyF', guard: 'KeyR', dodgeL: 'KeyQ', dodgeR: 'KeyE', push: 'KeyV', inventory: 'Tab', map: 'KeyM',
  missions: 'KeyJ', stats: 'KeyK', pause: 'Escape', quicksave: 'F5', weapons: 'KeyT',
};
export const ACTION_LABELS = {
  forward: 'Avanzar', back: 'Retroceder', left: 'Izquierda', right: 'Derecha', jump: 'Saltar', sprint: 'Correr', crouch: 'Agacharse',
  interact: 'Interactuar', guard: 'Guardia', dodgeL: 'Esquiva izquierda', dodgeR: 'Esquiva derecha', push: 'Empujón', inventory: 'Inventario',
  map: 'Mapa', missions: 'Misiones', stats: 'Personaje y habilidades', pause: 'Pausa', quicksave: 'Guardado rápido', weapons: 'Rueda de armas (mantener)',
};

export const DEFAULT_PAD = {
  btn: { jump: 0, dodge: 1, interact: 2, upper: 3, punchL: 4, punchR: 5, guard: 6, sprint: 7, map: 8, pause: 9, weapons: 10, crouch: 11, inventory: 12, missions: 13, push: 14, stats: 15, dpadU: 12, dpadD: 13, dpadL: 14, dpadR: 15 },
  axes: { lx: 0, ly: 1, rx: 2, ry: 3 }, dead: 0.2, sens: 1, invertY: false,
};
export const PAD_LABELS = {
  punchL: 'Jab (izquierda)', punchR: 'Directo (derecha)', upper: 'Uppercut', guard: 'Guardia (mantener)', dodge: 'Esquivar', sprint: 'Correr', jump: 'Saltar / Aceptar', interact: 'Interactuar',
  weapons: 'Rueda de armas (mantener)', crouch: 'Agacharse', push: 'Empujón', inventory: 'Inventario', missions: 'Misiones', stats: 'Personaje', map: 'Mapa', pause: 'Pausa / Atrás',
  dpadU: 'Menús: arriba', dpadD: 'Menús: abajo', dpadL: 'Menús: izquierda', dpadR: 'Menús: derecha',
};
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.bindings = { ...DEFAULT_BINDINGS };
    this.keys = new Set(); this.pressed = new Set(); this.mouse = { dx: 0, dy: 0, buttons: new Set(), clicked: new Set() };
    this.sensitivity = 1; this.invertY = false; this.locked = false; this.enabled = true; this.listening = null;
    this.pad = { buttons: [], values: [], prev: [], axes: [0, 0, 0, 0], raw: [], id: '', mapping: '', connected: false }; this.cfg = JSON.parse(JSON.stringify(DEFAULT_PAD)); this.padIdx = null; this.padListen = null; this.padListenAxis = null;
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
    const a = this.pad.axes; if (a[0]) x = a[0]; if (a[1]) y = -a[1];
    return [x, y];
  }
  look() {
    let dx = this.mouse.dx * 0.0022 * this.sensitivity, dy = this.mouse.dy * 0.0022 * this.sensitivity * (this.invertY ? -1 : 1);
    if (this.keys.has('ArrowLeft')) dx -= 0.03 * this.sensitivity; if (this.keys.has('ArrowRight')) dx += 0.03 * this.sensitivity;
    if (this.keys.has('ArrowUp')) dy -= 0.02 * this.sensitivity; if (this.keys.has('ArrowDown')) dy += 0.02 * this.sensitivity;
    const a = this.pad.axes; const ps = this.cfg.sens; if (a[2]) dx += a[2] * 0.045 * this.sensitivity * ps; if (a[3]) dy += a[3] * 0.035 * this.sensitivity * ps * (this.cfg.invertY ? -1 : 1);
    return this.enabled ? [dx, dy] : [0, 0];
  }
  // Configuración del mando (editable en Ajustes → Configurar mando)
  setPadConfig(c) { const d = JSON.parse(JSON.stringify(DEFAULT_PAD)); this.cfg = { ...d, ...(c || {}), btn: { ...d.btn, ...(c?.btn || {}) }, axes: { ...d.axes, ...(c?.axes || {}) } }; if (c?.btn && c.btn.weapons === undefined && this.cfg.btn.crouch === 10) this.cfg.btn.crouch = 11; /* L3 pasa a la rueda de armas */ }
  padDown(a) { const i = this.cfg.btn[a]; return i !== undefined && !!this.pad.buttons[i]; }
  padHit(a) {
    if (a === 'dodgeL' || a === 'dodgeR') { const i = this.cfg.btn.dodge, x = this.pad.axes[0] || 0; return !!this.pad.buttons[i] && !this.pad.prev[i] && (a === 'dodgeL' ? x < -0.3 : x >= -0.3); }
    const i = this.cfg.btn[a]; return i !== undefined && !!this.pad.buttons[i] && !this.pad.prev[i];
  }
  // Elige el mando: el que se acaba de usar, o el estándar, o el primero
  getPad() {
    const ps = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((x) => x && x.connected !== false);
    let p = this.padIdx != null ? ps.find((x) => x.index === this.padIdx) : null;
    for (const x of ps) if (x.buttons.some((b) => b.pressed) || x.axes.some((a) => Math.abs(a) > 0.85)) { if (!p || x.index !== p.index) { p = x; this.padIdx = x.index; } break; }
    return p || ps.find((x) => x.mapping === 'standard') || ps[0] || null;
  }
  poll() {
    const p = this.getPad(), P = this.pad; P.prev = P.buttons;
    if (!p) { P.buttons = []; P.values = []; P.raw = []; P.axes = [0, 0, 0, 0]; P.connected = false; P.id = ''; return; }
    P.connected = true; P.id = p.id; P.mapping = p.mapping || '';
    P.buttons = p.buttons.map((b) => b.pressed || b.value > 0.55); P.values = p.buttons.map((b) => b.value); P.raw = [...p.axes];
    const A = this.cfg.axes, g = (i) => { const v = p.axes[i] || 0; return Math.abs(v) < this.cfg.dead ? 0 : v; };
    P.axes = [g(A.lx), g(A.ly), g(A.rx), g(A.ry)];
    if (this.padListen) { const i = P.buttons.findIndex((b, k) => b && !P.prev[k]); if (i >= 0) { const cb = this.padListen; this.padListen = null; cb(i); } }
    if (this.padListenAxis) { let bi = -1, bv = 0.6; P.raw.forEach((v, k) => { if (Math.abs(v) > bv) { bv = Math.abs(v); bi = k; } }); if (bi >= 0) { const cb = this.padListenAxis; this.padListenAxis = null; cb(bi); } }
  }
  endFrame() { this.pressed.clear(); this.mouse.clicked.clear(); this.mouse.dx = this.mouse.dy = 0; }
  keyName(code) { return (code || '').replace('Key', '').replace('Digit', '').replace('Left', ' izq.').replace('Right', ' der.').replace('Space', 'Espacio').replace('Escape', 'Esc').replace('Control', 'Ctrl'); }
}
