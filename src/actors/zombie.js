// Infectados: errantes, corredores, grandullones y dormidos. Persiguen a jugador y NPC.
import { Actor } from './actor.js';
import { attack } from '../game/combat.js';
import { zombieLook } from './looks.js';
import { ZOMBIE_TYPES } from '../data/barks.js';
import { distXZ, rand } from '../engine/math.js';

export class Zombie extends Actor {
  constructor(game, type, pos, seed = (Math.random() * 1e6) | 0) {
    const T = ZOMBIE_TYPES[type];
    super(game, { look: zombieLook(type, seed), pos, hp: T.hp, kind: 'zombie', faction: 'infectados', stats: { power: type === 'grandullon' ? 1.3 : 1, speed: type === 'corredor' ? 1.3 : 0.8, reach: type === 'grandullon' ? 1.5 : 1.15 } });
    this.type = type; this.T = T; this.mode = type === 'dormido' ? 'sleep' : 'wander'; this.think = rand(0, 1); this.groanT = rand(2, 8);
    this.h.stance = type === 'dormido' ? 'lie' : 'zombie'; this.h.phase = seed; this.deadT = 0; this.repath = 0; this.yaw = rand(0, 6.28);
    if (type === 'grandullon') this.radius = 0.5;
  }
  update(dt) {
    this.tick(dt); const g = this.game;
    if (this.state === 'dead') { this.stop(dt); this.deadT += dt; this.physics(dt); this.h.update(dt); return; }
    if (this.h.down) { this.stop(dt); this.physics(dt); this.h.update(dt); return; }
    this.think -= dt; this.groanT -= dt;
    if (this.groanT <= 0) { this.groanT = rand(3, 9); if (distXZ(this.pos, g.player.pos) < 30) g.audio.groan(this.pos, this.type); }
    const night = g.time_.env.night;
    if (this.think <= 0) {
      this.think = rand(0.4, 0.8);
      const range = this.T.detect * (1 + night * 0.6) * (this.mode === 'sleep' ? 1 : 1);
      this.target = this.lockTarget && this.lockTarget.state === 'alive' && !this.lockTarget.removed ? this.lockTarget : g.findPrey(this, range);
      if (!this.target && this.hunt && this.mode !== 'sleep' && this.hunt.state === 'alive') this.target = this.hunt;
      if (this.target && this.mode === 'sleep') { this.mode = 'wake'; this.h.stance = 'zombie'; this.h.startFall(false, 0.2, false); this.h.fall.a = 1.48; this.h.fall.ground = true; this.h.getUp(); g.audio.groan(this.pos, 'corredor'); }
      else if (this.target) this.mode = 'chase'; else if (this.mode === 'chase') this.mode = 'wander';
    }
    if (this.mode === 'still') { this.stop(dt); this.physics(dt); this.h.update(dt); return; }
    if (this.mode === 'sleep') { this.stop(dt); }
    else if (this.mode === 'wake') { this.stop(dt); if (!this.h.down) this.mode = 'chase'; }
    else if (this.mode === 'chase' && this.target) {
      const t = this.target, d = distXZ(this.pos, t.pos) - t.radius;
      this.faceTo(t.pos, dt, this.type === 'corredor' ? 10 : 4);
      if (d < this.stats.reach * 0.9) { this.stop(dt); if (this.attackCd <= 0 && !this.h.busy) attack(g, this, this.T.move, 'L'); }
      else {
        const sp = this.type === 'corredor' ? this.T.run : this.T.speed * (1 + night * 0.3);
        if (g.world.lineOfSight(this.pos, t.pos) && d < 14) { this.steer(t.pos[0] - this.pos[0], t.pos[2] - this.pos[2], sp, dt, 4); this.path = null; }
        else { if (!this.path || this.repath <= 0) { this.path = g.world.nav.findPath(this.pos, t.pos, 8000); this.pathI = 0; this.repath = 1.2; } this.repath -= dt; this.follow(dt, sp); }
      }
      this.h.stance = this.type === 'corredor' && d > 2 ? 'relaxed' : 'zombie';
    } else { // vagar
      if (!this.wanderTo || this.think <= 0 && Math.random() < 0.05) { const p = g.world.nav.randomNear(this.pos[0], this.pos[2], 12); this.wanderTo = p; }
      if (this.wanderTo && distXZ(this.pos, [this.wanderTo[0], 0, this.wanderTo[1]]) > 0.8) { this.steer(this.wanderTo[0] - this.pos[0], this.wanderTo[1] - this.pos[2], this.T.speed * 0.6, dt, 3); this.faceTo([this.wanderTo[0], 0, this.wanderTo[1]], dt, 2); } else this.stop(dt);
    }
    this.physics(dt); this.h.update(dt);
  }
  follow(dt, sp) {
    if (!this.path || this.pathI >= this.path.length) { this.stop(dt); return; }
    const wp = this.path[this.pathI], dx = wp[0] - this.pos[0], dz = wp[1] - this.pos[2];
    if (Math.hypot(dx, dz) < 0.7) { this.pathI++; return; }
    this.steer(dx, dz, sp, dt, 4);
  }
  onAttacked(by) { if (this.mode === 'sleep') { this.mode = 'chase'; this.h.stance = 'zombie'; } this.target = by; if (this.type !== 'grandullon' && Math.random() < 0.5) this.h.play('stagger'); }
}
