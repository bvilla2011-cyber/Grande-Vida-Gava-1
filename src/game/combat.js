// Resolución de golpes compartida por jugador, NPC y zombis.
import { distXZ, clamp, pick } from '../engine/math.js';

export const MOVES = {
  jab: { dmg: 6, sta: 6, stun: 10, cd: 0.32, reach: 1.25 },
  cross: { dmg: 9, sta: 8, stun: 14, cd: 0.42, reach: 1.3 },
  hook: { dmg: 12, sta: 11, stun: 24, cd: 0.5, reach: 1.1 },
  uppercut: { dmg: 14, sta: 13, stun: 30, cd: 0.58, reach: 1.0 },
  push: { dmg: 0, sta: 9, stun: 6, cd: 0.6, reach: 1.25 },
  bite: { dmg: 9, sta: 0, stun: 12, cd: 1.2, reach: 1.15 },
  slam: { dmg: 22, sta: 0, stun: 60, cd: 2.2, reach: 1.7 },
};

// Lanza un ataque: anima y, en el fotograma activo, busca objetivos en el cono frontal
export function attack(game, a, kind, side = 'L') {
  const mv = MOVES[kind]; if (!a.canAct || a.attackCd > 0 || (a.h.busy && !a.isPlayer)) return false;
  const tired = a.sta < mv.sta;
  if (tired && a.isPlayer) { game.player.outOfBreath(); return false; }
  a.sta = Math.max(0, a.sta - mv.sta); a.attackCd = mv.cd / (a.stats.speed * (tired ? 0.7 : 1)); a.blocking = false;
  const speed = a.stats.speed * (tired ? 0.75 : 1) * (a.isPlayer && kind === 'jab' && game.prog.has('jab') ? 1.15 : 1);
  const onHit = () => resolve(game, a, kind, side, tired);
  // el jugador: el golpe conecta cuando llega el puño que se ve en pantalla (player.vmUpdate); el cuerpo solo anima la sombra
  if (a.isPlayer) { a.pendingHit = onHit; if (!a.h.busy) a.h.play(kind === 'push' ? 'push' : 'punch', { side, kind, speed }); }
  else if (kind === 'push') a.h.play('push', { onHit });
  else if (kind === 'bite') a.h.play('bite', { onHit });
  else if (kind === 'slam') a.h.play('slam', { onHit });
  else a.h.play('punch', { side, kind, speed, onHit });
  game.audio.whoosh(a.pos, 1 + (kind === 'hook') * 0.3);
  game.events.emit('attack', { a, kind });
  return true;
}

function resolve(game, a, kind, side, tired) {
  if (!a.canAct) return;
  const mv = MOVES[kind], reach = mv.reach * (a.stats.reach / 1.25) + (a.isPlayer ? 0.35 : 0);
  const f = a.forward(); let best = null, bestScore = 1e9;
  for (const t of game.actorsNear(a.pos, reach + 1)) {
    if (t === a || !t.alive || t.removed || (t.h.down && kind !== 'slam')) continue;
    if (a.kind === 'zombie' && t.kind === 'zombie') continue;
    const dx = t.pos[0] - a.pos[0], dz = t.pos[2] - a.pos[2], d = Math.hypot(dx, dz) - t.radius;
    if (d > reach) continue;
    const dot = (dx * f[0] + dz * f[1]) / (Math.hypot(dx, dz) || 1);
    if (dot < (kind === 'slam' ? 0.2 : 0.6)) continue;
    const score = d - dot; if (score < bestScore) { bestScore = score; best = t; }
  }
  if (kind === 'slam') { for (const t of game.actorsNear(a.pos, reach + 0.6)) if (t !== a && t.kind !== 'zombie' && t.alive && distXZ(t.pos, a.pos) < reach + 0.5) hit(game, a, t, kind, side, tired); game.fx.shake(a.pos, 0.6); game.audio.thud(a.pos, 1.6); return; }
  if (!best) { game.events.emit('miss', { a, kind }); return; }
  hit(game, a, best, kind, side, tired);
}

export function hit(game, a, t, kind, side, tired) {
  const mv = MOVES[kind], now = game.time;
  const facing = Math.abs(t.angleTo(a.pos)) < 1.25;
  // esquiva a tiempo: fallo + ventana de contraataque
  if (t.dodge > 0 && kind !== 'slam') {
    t.counterWindow = 0.7 * (t.isPlayer && game.prog.has('counter') ? 1.3 : 1); game.audio.whoosh(t.pos, 1.4);
    game.events.emit('dodged', { a, t }); if (t.isPlayer) game.ui.flash('¡Esquiva! Contraataca', 'good'); return;
  }
  let dmg = mv.dmg * a.stats.power * (tired ? 0.6 : 1), stun = mv.stun * (a.stats.power * 0.5 + 0.5);
  if (a.isPlayer) { dmg *= game.player.damageMult(kind); stun *= game.player.damageMult(kind); }
  // combo y contraataque
  if (now - a.lastLand < 0.95) a.combo = Math.min(a.combo + 1, 5); else a.combo = 0;
  let counter = false;
  if (a.counterWindow > 0) { counter = true; dmg *= 1.6; stun *= 1.8; a.counterWindow = 0; }
  dmg *= 1 + a.combo * 0.12;
  const blocked = t.blocking && facing && t.canAct && kind !== 'slam' && kind !== 'bite';
  if (blocked) {
    t.sta -= mv.sta * 1.3 / (t.stats.defense || 1); dmg *= 0.12; stun *= 0.25;
    game.audio.punch(t.pos, 0.6, true); t.h.hitReact(0, 0.3, 0.4);
    if (t.sta <= 0) { t.sta = 0; t.blocking = false; t.stun += 45; t.h.play('stunned'); game.events.emit('guardBreak', { a, t }); if (t.isPlayer) game.ui.flash('¡Te han roto la guardia!', 'bad'); }
    game.events.emit('blocked', { a, t, kind });
  } else {
    game.audio.punch(t.pos, kind === 'push' ? 0.5 : 0.8 + dmg / 25, false);
    const lx = side === 'L' ? 1 : -1, dir = kind === 'hook' ? lx : kind === 'uppercut' ? 0 : lx * 0.2;
    t.h.hitReact(dir, kind === 'uppercut' ? -1.2 : 1, 0.6 + dmg / 15);
    game.fx.impact(kind === 'jab' || kind === 'cross' || kind === 'hook' || kind === 'uppercut' ? t.h.headPos : t.h.chestPos, dmg);
    if (kind === 'push') { const f = a.forward(); t.vel[0] += f[0] * 5.5; t.vel[1] += f[1] * 5.5; t.h.play('stagger'); }
    else { const f = a.forward(); t.vel[0] += f[0] * (1 + dmg / 8); t.vel[1] += f[1] * (1 + dmg / 8); }
  }
  if (t.isPlayer) { dmg *= game.player.defenseMult(); stun *= game.prog.has('jaw') ? 0.85 : 1; game.player.hurt(dmg, a); }
  t.hp -= dmg; t.stun += stun; t.lastHitBy = a; t.lastHurt = now; a.lastLand = now;
  if (counter && a.isPlayer) game.ui.flash('¡CONTRAATAQUE!', 'good');
  if (a.combo >= 2 && a.isPlayer && !blocked) game.ui.combo(a.combo + 1);
  if (a.isPlayer) { game.fx.slowmo(blocked ? 0.35 : 0.06, blocked ? 0.04 : 0.07 + dmg / 300); game.player.shake = Math.min(1, game.player.shake + (blocked ? 0.06 : 0.12 + dmg / 120)); game.ui.hitMarker && game.ui.hitMarker(blocked); }
  game.events.emit('hit', { a, t, kind, dmg, blocked, counter });
  if (t.hp <= 0) knockout(game, t, a);
  else if (t.stun >= 100) knockdown(game, t, a);
  else if (!blocked && t.stun > 60 && Math.random() < 0.35) t.h.play('stunned');
}

export function knockdown(game, t, a, dur = 3.2) {
  t.stun = 0; t.blocking = false; t.downTimer = dur;
  const back = Math.abs(t.angleTo(a.pos)) < Math.PI / 2;
  t.h.startFall(back, 1, true); game.events.emit('knockdown', { a, t });
  if (t.isPlayer) game.player.knockedDown(); else game.fx.slowmo(0.35, 0.5);
}
export function knockout(game, t, a) {
  t.hp = 0; t.blocking = false;
  const back = Math.abs(t.angleTo(a.pos)) < Math.PI / 2;
  t.h.startFall(back, 1.4, true); t.h.expression = 'ko';
  t.state = t.kind === 'zombie' ? 'dead' : 'ko'; t.downTimer = 9999;
  game.events.emit('ko', { a, t });
  if (!t.isPlayer) { game.fx.slowmo(0.25, 0.9); game.audio.thud(t.pos, 1.3); } else setTimeout(() => game.onPlayerDefeated(a), 1800);
}
export const reviveIn = (t, sec) => { t.downTimer = sec; };
export { pick, clamp };
