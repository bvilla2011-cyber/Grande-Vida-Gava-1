// Punto de entrada.
import { Game } from './game/game.js';

const msg = document.getElementById('bootmsg');
try {
  const game = new Game(document.getElementById('game'));
  window.game = game; // útil para depurar desde la consola
  await game.init();
  document.getElementById('boot').classList.add('gone');
} catch (e) {
  console.error(e);
  msg.textContent = 'No se pudo iniciar: ' + e.message;
}
