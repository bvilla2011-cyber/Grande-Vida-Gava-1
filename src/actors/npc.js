// NPC humanos: rutinas autónomas, reacciones según personalidad, espectadores, huida y combate.
import { Actor } from './actor.js';
import { attack } from '../game/combat.js';
import { CIVILIAN_BARKS, barkId } from '../data/barks.js';
import { distXZ, pick, rand, clamp, angleDiff } from '../engine/math.js';

const SIT = new Set(['bench', 'terrace', 'domino', 'sofa', 'gymChair', 'camp']);
const STANCE_FOR = { bench: 'sit', terrace: 'sit', domino: 'cards', camp: 'sit', smoke: 'smoke', chat: 'chat', argue: 'argue', bag: 'train', vendor: 'chat', shop: 'relaxed', shopkeeper: 'relaxed', bartender: 'relaxed', gymChair: 'count', lean: 'lean' };

export class NPC extends Actor {
  constructor(game, o) {
    super(game, o);
    this.personality = o.personality || 'calm'; this.friends = o.friends || []; this.spot = o.spot || null; this.mode = o.mode || 'routine';
    this.path = null; this.pathI = 0; this.repath = 0; this.think = rand(0, 1); this.modeT = 0; this.memory = o.memory || { aggr: 0 };
    this.fighter = { skill: 0.3, aggression: 0.5, block: 0.25, dodge: 0.1, taunts: null, ...(o.fighter || {}) };
    this.walkSpeed = o.look.old ? 0.95 : 1.25 + Math.random() * 0.25; this.scripted = false; this.watchFocus = null; this.lineGroup = o.lineGroup || 'civ';
    this.recoverAt = 0; this.yieldAt = o.yieldAt; this.isNamed = !!o.named;
  }
  setMode(m, data = {}) { this.mode = m; this.modeT = 0; Object.assign(this, data); this.path = null; if (m !== 'fight') this.blocking = false; }
  bark(group, force = false) { const arr = CIVILIAN_BARKS[group]; if (!arr) return; const i = (Math.random() * arr.length) | 0; this.say(arr[i], { lineId: barkId(group, i), force, cd: 5 }); }
  goTo(target, speed = this.walkSpeed) { this.dest = target; this.destSpeed = speed; this.path = this.game.world.nav.findPath(this.pos, target); this.pathI = 0; return !!this.path; }
  followPath(dt) {
    if (!this.path || this.pathI >= this.path.length) { this.stop(dt); return true; }
    const wp = this.path[this.pathI], dx = wp[0] - this.pos[0], dz = wp[1] - this.pos[2], d = Math.hypot(dx, dz);
    if (d < (this.pathI === this.path.length - 1 ? 0.25 : 0.6)) { this.pathI++; return this.pathI >= this.path.length; }
    this.steer(dx, dz, this.destSpeed * Math.min(1, d + 0.4), dt, 6); this.faceTo([wp[0], 0, wp[1]], dt, 8);
    return false;
  }
  update(dt) {
    this.tick(dt); this.modeT += dt; this.think -= dt;
    const g = this.game, p = g.player;
    if (this.state === 'ko' || this.state === 'yield') {
      this.stop(dt);
      if (this.state === 'ko' && !this.isNamed && this.recoverAt && g.time > this.recoverAt) { this.state = 'alive'; this.hp = this.maxHp * 0.4; this.h.getUp(); this.h.expression = 'sad'; this.downTimer = 0; this.setMode('flee', { threat: p }); this.bark('recovered', true); this.recoverAt = 0; }
      if (this.state === 'ko' && !this.recoverAt && !this.isNamed) this.recoverAt = g.time + rand(18, 30);
    } else if (this.h.down) this.stop(dt);
    else if (!this.scripted) this.brain(dt);
    else if (this.path) this.followPath(dt); else this.stop(dt);
    this.physics(dt); this.h.update(dt);
  }
  // ---------- cerebro ----------
  brain(dt) {
    const g = this.game;
    // amenazas: zombis cercanos
    if (this.think <= 0 && this.mode !== 'fight') {
      this.think = rand(0.4, 0.8);
      const z = g.nearestZombie(this.pos, 11);
      if (z && this.mode !== 'flee') { if (this.personality === 'brave' && Math.random() < 0.5) this.startFight(z); else { this.setMode('flee', { threat: z }); this.bark('zombie'); } }
    }
    switch (this.mode) {
      case 'routine': return this.routine(dt);
      case 'wander': if (this.followPath(dt) || this.modeT > 40) this.setMode('routine'); this.h.stance = this.walkStance || 'relaxed'; return;
      case 'flee': return this.flee(dt);
      case 'fight': return this.fight(dt);
      case 'watch': return this.watch(dt);
      case 'panic': return this.panic(dt);
      case 'walkTo': if (this.followPath(dt)) { this.h.stance = this.arriveStance || 'relaxed'; if (this.despawnAtEnd) this.remove(); else this.setMode('idle', { idleStance: this.arriveStance || 'relaxed' }); } else this.h.stance = this.walkStance || 'relaxed'; return;
      case 'cower': this.stop(dt); this.h.stance = 'cower'; if (this.modeT > 4) this.setMode('flee', { threat: this.threat }); return;
      case 'idle': default: this.stop(dt); this.h.stance = this.idleStance || 'relaxed'; if (this.faceTarget) this.faceTo(this.faceTarget.pos || this.faceTarget, dt, 4);
    }
  }
  routine(dt) {
    const s = this.spot;
    if (!s) { // sin sitio: pasea
      if (!this.path && this.think <= 0) { const t = this.game.world.nav.randomNear(this.pos[0], this.pos[2], 30); if (t) this.goTo([t[0], 0, t[1]]); this.think = rand(2, 6); }
      if (this.path) { this.h.stance = this.walkStance || 'relaxed'; if (this.followPath(dt)) { this.path = null; this.think = rand(3, 10); } } else { this.stop(dt); this.h.stance = this.h.phoneOut ? 'phoneLook' : 'relaxed'; }
      return;
    }
    const d = distXZ(this.pos, s.pos);
    if (d > 0.35) {
      if (!this.path && this.repath <= 0) { this.goTo(s.pos); this.repath = 2; }
      this.repath -= dt; this.h.stance = 'relaxed'; if (this.followPath(dt) && distXZ(this.pos, s.pos) > 0.4) { this.path = null; }
      if (d < 1.2 && !this.path) { this.steer(s.pos[0] - this.pos[0], s.pos[2] - this.pos[2], 0.8, dt); }
      if (this.modeT > 60 && d > 2) { this.pos[0] = s.pos[0]; this.pos[2] = s.pos[2]; } // atasco: recoloca
      return;
    }
    this.stop(dt, 20); this.pos[0] += (s.pos[0] - this.pos[0]) * Math.min(1, dt * 8); this.pos[2] += (s.pos[2] - this.pos[2]) * Math.min(1, dt * 8);
    this.yaw = this.yaw + angleDiff(this.yaw, s.yaw) * Math.min(1, dt * 6);
    this.h.stance = this.game.era === '2026' && (s.type === 'terrace' || s.type === 'domino') && this.resident && this.resident.seed % 2 ? 'eat' : STANCE_FOR[s.type] || 'relaxed';
    if (SIT.has(s.type) && this.h.stance === 'relaxed') this.h.stance = 'sit';
    // comentarios espontáneos con el jugador cerca
    const pd = distXZ(this.pos, this.game.player.pos);
    if (pd < 4 && this.think <= 0) { this.think = rand(8, 20); if (Math.random() < 0.5) this.bark(this.game.era === '2026' ? (this.game.flags.newsSpread && Math.random() < 0.5 ? 'phoneNews' : 'morning') : this.memory.aggr > 0 ? 'fear' : this.game.state.reputation > 30 ? 'greet' : 'idle'); }
    if (pd < 5) this.h.lookAt = this.game.player.h.headPos; else this.h.lookAt = null;
    if (s.type === 'chat' || s.type === 'argue') if (Math.random() < dt * 0.15) this.h.talking = 1.5;
  }
  flee(dt) {
    const t = this.threat; this.h.stance = 'relaxed';
    if (!t || t.removed || distXZ(this.pos, t.pos) > 28 || this.modeT > 25) { this.setMode('routine'); return; }
    if (!this.path || this.repath <= 0) {
      const dx = this.pos[0] - t.pos[0], dz = this.pos[2] - t.pos[2], l = Math.hypot(dx, dz) || 1;
      const tgt = this.game.world.nav.randomNear(this.pos[0] + dx / l * 18, this.pos[2] + dz / l * 18, 6);
      if (tgt) this.goTo([tgt[0], 0, tgt[1]], 4.2); this.repath = 1.5;
    }
    this.repath -= dt; this.followPath(dt);
  }
  // ---------- pánico (prólogo): correr, cubrirse, llamar, llorar, mirar el humo ----------
  panic(dt) {
    this.panicT = (this.panicT ?? rand(0, 2)) - dt;
    if (this.path) { this.h.stance = this.panicRun ? 'panic' : 'relaxed'; if (this.followPath(dt)) this.path = null; return; }
    this.stop(dt);
    if (this.panicT <= 0) {
      this.panicT = rand(4, 10); const r = Math.random(), from = this.game.panicFrom || this.pos;
      if (r < 0.45) { const dx = this.pos[0] - from[0], dz = this.pos[2] - from[2], l = Math.hypot(dx, dz) || 1; const t = this.game.world.nav.randomNear(this.pos[0] + dx / l * 25, this.pos[2] + dz / l * 25, 10); if (t) { this.goTo([t[0], 0, t[1]], rand(3.5, 5.2)); this.panicRun = Math.random() < 0.5; } }
      else this.h.stance = pick(['callPhoneS', 'cry', 'cower', 'point', 'lookUp', 'catchBreath', 'phoneLook']);
      if (this.h.stance === 'callPhoneS') { this.h.stance = 'phone'; this.h.play('callPhone'); }
      if (Math.random() < 0.35) this.bark(pick(['panicLines', 'zombie', 'flee']), true);
    }
    if (this.panicLook) this.h.lookAt = this.panicLook;
  }
  // ---------- espectador ----------
  watch(dt) {
    const f = this.watchFocus; if (!f || this.modeT > 14 || !this.game.fightNear(f, 12)) { this.setMode('routine'); return; }
    const d = distXZ(this.pos, f); this.faceTo(f, dt, 5); this.h.stance = 'relaxed';
    if (d < 3.5) { const dx = this.pos[0] - f[0], dz = this.pos[2] - f[2]; this.steer(dx, dz, 1.4, dt); } else if (d > 7) this.steer(f[0] - this.pos[0], f[2] - this.pos[2], 1.2, dt); else this.stop(dt);
    if (this.think <= 0) { this.think = rand(3, 7); if (Math.random() < 0.55) this.bark('watch'); if (Math.random() < 0.3) this.h.play('callHelp'); }
  }
  // ---------- reacción a una agresión ----------
  onAttacked(by) {
    if (this.scripted || this.mode === 'fight' && this.target === by) return;
    if (by.kind === 'zombie') { if (this.personality === 'brave') this.startFight(by); else this.setMode('flee', { threat: by }); return; }
    if (!by.isPlayer) { this.startFight(by); return; }
    this.memory.aggr++; this.game.onCivilianAggression(this);
    const pers = this.memory.aggr > 2 ? 'brave' : this.personality;
    if (pers === 'brave') { this.bark(this.memory.aggr > 1 ? 'hitAgain' : 'angry', true); this.startFight(by); }
    else if (pers === 'caller') { this.bark('help', true); this.h.play('callHelp'); this.game.callForHelp(this, by); this.setMode('flee', { threat: by }); }
    else if (pers === 'coward') { this.bark('flee', true); this.setMode(Math.random() < 0.4 ? 'cower' : 'flee', { threat: by }); }
    else { this.bark('hit', true); this.setMode('flee', { threat: by }); }
    for (const f of this.game.npcs) if (f !== this && this.friends.includes(f.id) && distXZ(f.pos, this.pos) < 12 && f.canAct && !f.scripted && (f.personality === 'brave' || f.personality === 'loyal')) { f.bark('defend', true); f.startFight(by); }
  }
  startFight(target) { this.setMode('fight', { target }); this.h.expression = 'angry'; this.fightT = 0; }
  // ---------- combate (también lo usan los rivales de las misiones) ----------
  fight(dt) {
    const t = this.target, F = this.fighter, g = this.game;
    if (!t || t.removed || !t.alive || t.state === 'ko' || (t.isPlayer && t.state !== 'alive')) { this.h.stance = 'relaxed'; this.h.expression = 'neutral'; this.setMode(this.isNamed ? 'idle' : 'routine'); return; }
    if (!this.isNamed && this.hp < this.maxHp * 0.25 && this.personality !== 'brave') { this.bark('flee', true); this.setMode('flee', { threat: t }); return; }
    if (!this.isNamed && distXZ(this.pos, t.pos) > 25) { this.setMode('routine'); return; }
    this.h.stance = 'guard'; this.fightT = (this.fightT || 0) + dt;
    const d = distXZ(this.pos, t.pos) - t.radius, ideal = t.isPlayer ? 1.0 : this.kind === 'human' ? 0.85 : 0.8;
    this.faceTo(t.pos, dt, 9 + F.skill * 6);
    // reacción defensiva a ataques del rival
    const incoming = t.h.action && t.h.action.type === 'punch' && t.h.action.t < (t.h.action.hitTime || 0.15) && d < 1.6;
    if (incoming && !this.reacted) {
      this.reacted = true; const r = Math.random();
      if (r < F.dodge * (this.sta > 15 ? 1 : 0.3)) { this.dodge = 0.35; this.h.play('dodge', { side: Math.random() < 0.5 ? 'L' : 'R' }); this.sta -= 6; }
      else if (r < F.dodge + F.block) { this.blocking = true; this.blockT = 0.55; }
    }
    if (!incoming) this.reacted = false;
    if (this.blocking) { this.blockT -= dt; if (this.blockT <= 0) this.blocking = false; }
    this.h.blocking = this.blocking;
    // movimiento: mantener distancia, rodear
    if (!this.strafeT || this.strafeT < 0) { this.strafeT = rand(0.8, 2); this.strafeDir = Math.random() < 0.5 ? -1 : 1; }
    this.strafeT -= dt;
    const f = this.forward(), right = [-f[1], f[0]];
    const tired = this.sta < 25;
    let want = tired ? ideal + 1.2 : ideal;
    let mv = [0, 0];
    if (d > want + 0.12) mv = [f[0], f[1]]; else if (d < want - 0.2) mv = [-f[0], -f[1]];
    mv[0] += right[0] * this.strafeDir * 0.6; mv[1] += right[1] * this.strafeDir * 0.6;
    if (d > 6) { if (!this.path || this.repath <= 0) { this.goTo(t.pos, 3.6); this.repath = 1; } this.repath -= dt; this.followPath(dt); }
    else this.steer(mv[0], mv[1], d > want + 0.12 ? 2.6 : 1.3, dt, 8);
    // ataque
    if (d < 1.12 * (this.stats.reach / 1.25) && this.attackCd <= 0 && !this.blocking && !this.h.busy && !tired && this.fightT > 0.6) {
      if (Math.random() < F.aggression * dt * 2.2) {
        const r = Math.random(), skill = F.skill;
        const seq = r < 0.4 ? ['jab', 'L'] : r < 0.65 ? ['cross', 'R'] : r < 0.85 ? ['hook', Math.random() < 0.5 ? 'L' : 'R'] : r < 0.95 && skill > 0.5 ? ['uppercut', 'R'] : ['push', 'L'];
        attack(g, this, seq[0], seq[1]);
        if (skill > 0.5 && Math.random() < skill * 0.6) this.attackCd *= 0.55; // combinaciones
      }
    }
    if (F.taunts && this.think <= 0) { this.think = rand(5, 9); if (Math.random() < 0.7 && d < 5) { const i = (Math.random() * F.taunts.length) | 0; this.say(F.taunts[i].text, { lineId: F.taunts[i].id, force: true }); if (Math.random() < 0.3 && d > 1.6) this.h.play('taunt'); } }
  }
}
