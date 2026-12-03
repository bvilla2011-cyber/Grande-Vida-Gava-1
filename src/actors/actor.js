// Base común para jugador, NPC y zombis: física, salud, resistencia, aturdimiento y habla.
import { Humanoid } from './humanoid.js';
import { clamp, damp, dampAngle, distXZ } from '../engine/math.js';

let NEXT_ID = 1;
export class Actor {
  constructor(game, o) {
    this.game = game; this.uid = NEXT_ID++; this.id = o.id || 'actor' + this.uid; this.name = o.name || '';
    this.h = new Humanoid(o.look); this.look = o.look; this.voice = o.voice || this.id; this.voiceProfile = o.voiceProfile;
    this.h.pos = [...(o.pos || [0, 0, 0])]; this.h.yaw = o.yaw || 0;
    this.vel = [0, 0]; this.radius = 0.32 * (o.look.width || 1); this.height = 1.75 * (o.look.height || 1);
    this.maxHp = o.hp || 100; this.hp = this.maxHp; this.maxSta = o.sta || 100; this.sta = this.maxSta;
    this.stun = 0; this.state = 'alive'; this.faction = o.faction || 'vecinos'; this.kind = o.kind || 'human';
    this.stats = { power: 1, speed: 1, defense: 1, reach: 1.25, ...(o.stats || {}) };
    this.blocking = false; this.dodge = 0; this.dodgeSide = 0; this.counterWindow = 0; this.attackCd = 0; this.combo = 0; this.lastLand = -9;
    this.downTimer = 0; this.invuln = 0; this.target = null; this.persistent = !!o.persistent; this.lastHitBy = null; this.lastHurt = -99;
    this.speechCd = 0; this.onGround = true; this.vy = 0; this.removed = false;
    this.h.stepCb = (run) => { if (this.game.audio && distXZ(this.pos, this.game.player.pos) < 18) this.game.audio.step(this.pos, this.game.world.surfaceAt(this.pos[0], this.pos[2]), 0.5 + run * 0.5); };
    this.h.onImpact = () => { this.game.audio.thud(this.pos, 1); this.game.fx.dust(this.pos); };
  }
  setLook(look) {
    const old = this.h, h = new Humanoid(look); h.pos = old.pos; h.yaw = old.yaw; h.stepCb = old.stepCb; h.onImpact = old.onImpact; h.hideHead = old.hideHead; h.hideArms = old.hideArms;
    this.h = h; this.look = look; this.radius = 0.32 * (look.width || 1); this.height = 1.75 * (look.height || 1);
  }
  get pos() { return this.h.pos; }
  get yaw() { return this.h.yaw; }
  set yaw(v) { this.h.yaw = v; }
  get alive() { return this.state !== 'dead'; }
  get canAct() { return this.state === 'alive' && !this.h.down; }
  forward() { return [Math.sin(this.yaw), -Math.cos(this.yaw)]; }
  faceTo(p, dt = 1, k = 10) { const a = Math.atan2(p[0] - this.pos[0], -(p[2] - this.pos[2])); this.yaw = dt >= 1 ? a : dampAngle(this.yaw, a, k, dt); }
  angleTo(p) { const a = Math.atan2(p[0] - this.pos[0], -(p[2] - this.pos[2])); let d = a - this.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
  // velocidad deseada en el plano (m/s)
  steer(dx, dz, speed, dt, accel = 10) { const l = Math.hypot(dx, dz) || 1; this.vel[0] = damp(this.vel[0], (dx / l) * speed, accel, dt); this.vel[1] = damp(this.vel[1], (dz / l) * speed, accel, dt); }
  stop(dt, k = 10) { this.vel[0] = damp(this.vel[0], 0, k, dt); this.vel[1] = damp(this.vel[1], 0, k, dt); }
  physics(dt) {
    const p = this.pos, w = this.game.world;
    if (this.h.down && !this.h.fall?.getUp) { this.vel[0] *= Math.exp(-6 * dt); this.vel[1] *= Math.exp(-6 * dt); }
    p[0] += this.vel[0] * dt; p[2] += this.vel[1] * dt;
    // separación entre personajes
    for (const o of this.game.actorsNear(p, 1.2)) {
      if (o === this || o.removed || (o.h.down && this.h.down)) continue;
      const dx = p[0] - o.pos[0], dz = p[2] - o.pos[2], d = Math.hypot(dx, dz), m = this.radius + o.radius;
      if (d < m && d > 1e-4) { const push = (m - d) * (o.isPlayer ? 1 : 0.5); p[0] += (dx / d) * push; p[2] += (dz / d) * push; }
    }
    w.collide(p, this.radius, this.height);
    this.game.traffic.collide(this); for (const t of this.game.trains) t.collide(this);
    const g = w.groundAt(p[0], p[2]);
    if (this.vy !== 0 || p[1] > g + 0.01) { this.vy -= 22 * dt; p[1] += this.vy * dt; if (p[1] <= g) { p[1] = g; this.vy = 0; this.onGround = true; } else this.onGround = false; }
    else { p[1] = damp(p[1], g, 25, dt); this.onGround = true; }
    this.h.speed = Math.hypot(this.vel[0], this.vel[1]);
  }
  tick(dt) {
    this.attackCd -= dt; this.dodge -= dt; this.counterWindow -= dt; this.invuln -= dt; this.speechCd -= dt;
    if (this.state === 'alive') { this.stun = Math.max(0, this.stun - dt * 12); if (!this.blocking && this.attackCd < -0.4) this.sta = Math.min(this.maxSta, this.sta + dt * 14 * (this.staRegen || 1)); }
    if (this.h.down && this.state !== 'dead') { this.downTimer -= dt; if (this.downTimer <= 0 && this.state === 'alive' && !this.h.fall.getUp) this.h.getUp(); }
  }
  say(text, opts = {}) {
    if (this.speechCd > 0 && !opts.force) return 0;
    this.speechCd = opts.cd ?? 4;
    const audio = this.game.audio.speak(this.voice, text, { pos: this.pos, profile: this.voiceProfile, lineId: opts.lineId, folder: opts.folder ?? (this.resident ? 'civilians' : undefined) });
    this.h.talking = audio.duration; this.game.ui.bark(this, text, audio.duration + 0.6);
    return audio.duration;
  }
  remove() { this.removed = true; }
}
