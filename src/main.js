// Punto de entrada.
import { Game } from './game/game.js';
import { PadNav } from './ui/padnav.js';

const msg = document.getElementById('bootmsg');
try {
  const game = new Game(document.getElementById('game'));
  window.game = game; // útil para depurar desde la consola
  await game.init();
  game.padNav = new PadNav(game);
  // El navegador solo deja arrancar el sonido tras un toque, clic o tecla (el mando no cuenta).
  const unlock = () => { game.audio.init().then(() => game.audio.applyVolumes()); const c = game.audio.ctx; if (c && c.state === 'suspended' && game.mode !== 'paused') c.resume(); };
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'mousedown']) addEventListener(ev, unlock, { capture: true });
  const tip = document.createElement('div'); tip.id = 'soundtip'; tip.textContent = '🔇 Toca la pantalla para activar el sonido'; tip.onclick = unlock; document.body.appendChild(tip);
  setInterval(() => { const c = game.audio.ctx, off = !c || c.state !== 'running'; tip.style.display = off && game.mode !== 'paused' ? 'block' : 'none'; }, 500);
  document.getElementById('boot').classList.add('gone');
} catch (e) {
  console.error(e);
  msg.textContent = 'No se pudo iniciar: ' + e.message;
}
