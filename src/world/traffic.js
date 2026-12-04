// Tráfico de 2026: coches, taxis, furgonetas y autobuses que circulan por carriles, frenan ante peatones y otros vehículos.
// Tras la caída del avión (pánico) se detienen y quedan abandonados. También mueve vehículos con guion (ambulancia, policía, tren).
import { buildVehicle, buildTrainCar, VEHICLE_TYPES } from './vehicles.js';
import { STREETS_EW, STREETS_NS, BOUNDS, STATION } from './mapData.js';
import { m4, rand, pick, distXZ, clamp } from '../engine/math.js';

const PAINTS = [[0.75, 0.76, 0.78], [0.12, 0.12, 0.13], [0.62, 0.08, 0.08], [0.15, 0.25, 0.5], [0.92, 0.92, 0.9], [0.35, 0.37, 0.4], [0.55, 0.45, 0.3], [0.2, 0.4, 0.3]];

export class Traffic {
  constructor(game) {
    this.g = game; this.cars = []; this.meshes = {}; this.enabled = false; this.panic = false; this.timer = 0;
    // carriles: [x0,z0] → [x1,z1]
    this.lanes = [];
    this.lanes.push({ a: [9.6, -186], b: [9.6, 108], bus: true }, { a: [-9.6, 108], b: [-9.6, -186] });
    for (const s of STREETS_EW) { const off = s.w > 14 ? 3.5 : 1.7; this.lanes.push({ a: [BOUNDS.x0 + 6, s.z + off], b: [BOUNDS.x1 - 6, s.z + off], bus: s.w > 14 }, { a: [BOUNDS.x1 - 6, s.z - off], b: [BOUNDS.x0 + 6, s.z - off] }); }
    for (const s of STREETS_NS.filter((n) => n.w >= 12)) this.lanes.push({ a: [s.x - 1.7, -186], b: [s.x - 1.7, 108] }, { a: [s.x + 1.7, 108], b: [s.x + 1.7, -186] });
    for (const l of this.lanes) { l.len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]); l.dir = [(l.b[0] - l.a[0]) / l.len, (l.b[1] - l.a[1]) / l.len]; l.yaw = Math.atan2(l.dir[0], -l.dir[1]); }
  }
  mesh(type, paint) {
    const k = type + paint.join(','); if (!this.meshes[k]) this.meshes[k] = this.g.renderer.createMesh(buildVehicle(type, { paint, seed: 3 }));
    return this.meshes[k];
  }
  clear() { this.stopSounds(); this.cars = []; }
  spawn(o) {
    const T = VEHICLE_TYPES[o.type]; const c = { speed: 0, maxSpeed: 9, t: 0, siren: false, lights: true, alarm: false, ...o, half: [T.wid / 2, T.len / 2], mesh: this.mesh(o.type, o.paint || [0.7, 0.7, 0.72]) };
    this.cars.push(c); return c;
  }
  update(dt) {
    const g = this.g, P = g.player.pos;
    if (this.enabled && !this.panic) {
      this.timer -= dt;
      const near = this.cars.filter((c) => c.lane && distXZ(c.pos, P) < 120).length;
      if (this.timer <= 0 && near < 16) {
        this.timer = 0.6;
        const lane = pick(this.lanes), t = rand(0, lane.len);
        const pos = [lane.a[0] + lane.dir[0] * t, 0, lane.a[1] + lane.dir[1] * t], d = distXZ(pos, P);
        const cam = g.lastCam, f = cam ? [Math.sin(cam.yaw), -Math.cos(cam.yaw)] : [0, 1], dot = ((pos[0] - P[0]) * f[0] + (pos[2] - P[2]) * f[1]) / (d || 1);
        if (d > 35 && d < 110 && (dot < 0.3 || d > 70) && !this.cars.some((c) => distXZ(c.pos, pos) < 12)) {
          const bus = lane.bus && Math.random() < 0.18, type = bus ? 'bus' : pick(['compacto', 'compacto', 'utilitario', 'suv', 'taxi', 'furgoneta', 'compacto']);
          this.spawn({ type, paint: pick(PAINTS), lane, t, pos, yaw: lane.yaw, maxSpeed: bus ? 7 : rand(8, 11) });
        }
      }
    }
    for (const c of this.cars) {
      if (c.path) { this.followPath(c, dt); continue; }
      if (!c.lane || this.panic || c.parked) { c.speed = Math.max(0, c.speed - 9 * dt); this.advance(c, dt); continue; }
      // frenar ante obstáculos delante (vehículos, peatones, jugador)
      const f = c.lane.dir; let block = 99;
      for (const o of this.cars) { if (o === c) continue; const dx = o.pos[0] - c.pos[0], dz = o.pos[2] - c.pos[2], ahead = dx * f[0] + dz * f[1], side = Math.abs(dx * f[1] - dz * f[0]); if (ahead > 0 && ahead < 14 && side < 2.2) block = Math.min(block, ahead - o.half[1] - c.half[1]); }
      for (const a of g.actorsNear(c.pos, 14)) { if (a.removed || (a.h.down && !a.isPlayer)) continue; const dx = a.pos[0] - c.pos[0], dz = a.pos[2] - c.pos[2], ahead = dx * f[0] + dz * f[1], side = Math.abs(dx * f[1] - dz * f[0]); if (ahead > 0 && ahead < 12 && side < 1.8) block = Math.min(block, ahead - c.half[1] - 0.6); }
      const target = block < 2 ? 0 : block < 10 ? c.maxSpeed * (block - 2) / 8 : c.maxSpeed;
      c.speed += clamp(target - c.speed, -12 * dt, 3.5 * dt);
      if (block < 3 && c.speed < 0.5 && !c.honked && Math.random() < dt * 0.4) { c.honked = true; g.audio.horn(c.pos); setTimeout(() => (c.honked = false), 4000); }
      c.t += c.speed * dt; this.advance(c, dt);
      if (c.t > c.lane.len) c.remove = true;
    }
    this.cars = this.cars.filter((c) => { const keep = !c.remove && (c.path || c.parked || !c.lane || distXZ(c.pos, P) < 140 || this.panic); if (!keep) { c.sirenSound?.stop(); c.alarmSound?.stop(); c.sirenSound = c.alarmSound = null; } return keep; });
    // sirenas y alarmas
    for (const c of this.cars) { if (c.sirenSound) c.sirenSound.update(c.pos); if (c.alarmSound) c.alarmSound.update(c.pos); }
  }
  advance(c, dt) { if (c.lane) { c.pos[0] = c.lane.a[0] + c.lane.dir[0] * c.t; c.pos[2] = c.lane.a[1] + c.lane.dir[1] * c.t; } }
  // vehículo con guion: sigue una polilínea a velocidad dada; al final se queda parado (o desaparece)
  scripted(type, pts, speed, opts = {}) {
    const c = this.spawn({ type, paint: opts.paint, pos: [pts[0][0], 0, pts[0][1]], yaw: 0, path: pts, pi: 1, maxSpeed: speed, speed, ...opts });
    if (opts.siren) { c.sirenSound = this.g.audio.loop('siren', c.pos); }
    return c;
  }
  followPath(c, dt) {
    // límite de vida: nada con sirena se queda sonando indefinidamente (p. ej. atascado detrás de otro coche)
    c.life = (c.life || 0) + dt;
    if (c.vanish && c.life > 45) { c.remove = true; c.sirenSound?.stop(); c.sirenSound = null; return; }
    if (!c.vanish && c.sirenSound && c.life > 40) { c.sirenSound.stop(); c.sirenSound = null; c.siren = true; }
    const wp = c.path[c.pi]; if (!wp) { c.speed = Math.max(0, c.speed - 8 * dt); if (c.vanish && c.speed === 0) { c.remove = true; c.sirenSound?.stop(); } return; }
    const dx = wp[0] - c.pos[0], dz = wp[1] - c.pos[2], d = Math.hypot(dx, dz);
    if (d < 1.5) { c.pi++; return; }
    const ty = Math.atan2(dx, -dz); let dy = ty - c.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; c.yaw += dy * Math.min(1, dt * 3);
    c.speed += clamp(c.maxSpeed - c.speed, -10 * dt, 4 * dt);
    c.pos[0] += Math.sin(c.yaw) * c.speed * dt; c.pos[2] += -Math.cos(c.yaw) * c.speed * dt;
  }
  stopAll() { this.panic = true; for (const c of this.cars) { if (!c.path) { c.lane = null; c.parked = true; } } for (const c of this.cars.slice(0, 4)) if (!c.path && Math.random() < 0.7) c.alarmSound = this.g.audio.loop('alarm', c.pos); }
  stopSounds() { for (const c of this.cars) { c.sirenSound?.stop(); c.alarmSound?.stop(); c.sirenSound = c.alarmSound = null; } }
  // empuja actores fuera de los vehículos (caja orientada)
  collide(a) {
    for (const c of this.cars) {
      const dx = a.pos[0] - c.pos[0], dz = a.pos[2] - c.pos[2]; if (dx * dx + dz * dz > 49) continue;
      const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), lx = dx * cs + dz * sn, lz = -dx * sn + dz * cs;
      const hx = c.half[0] + a.radius, hz = c.half[1] + a.radius; if (Math.abs(lx) > hx || Math.abs(lz) > hz) continue;
      let nlx = lx, nlz = lz; if (hx - Math.abs(lx) < hz - Math.abs(lz)) nlx = Math.sign(lx || 1) * hx; else nlz = Math.sign(lz || 1) * hz;
      a.pos[0] = c.pos[0] + nlx * cs - nlz * sn; a.pos[2] = c.pos[2] + nlx * sn + nlz * cs;
      if (c.speed > 4 && !a.isPlayer && a.canAct && a.h && !a.h.down) { a.h.startFall(true, 1.2); a.downTimer = 4; }
      if (c.speed > 4 && a.isPlayer) { a.vel[0] += Math.sin(c.yaw) * 6; a.vel[1] += -Math.cos(c.yaw) * 6; }
    }
  }
  draw(r, U, night, t) {
    const M = m4.create();
    for (const c of this.cars) {
      m4.identity(M); M[12] = c.pos[0]; M[13] = 0; M[14] = c.pos[2]; m4.rotY(M, M, -c.yaw); r.draw(c.mesh, M.slice(), [1, 1, 1], 0, true);
      const T = VEHICLE_TYPES[c.type];
      if (c.siren || c.type === 'policia' && c.sirenSound || c.type === 'ambulancia' && c.sirenSound) { const on = Math.sin(t * 14) > 0; const L2 = m4.create(); L2.set(M); L2[13] = T.h + 0.08 + (T.high || 0); m4.translate(L2, L2, on ? -0.3 : 0.3, 0, c.type === 'ambulancia' ? -T.len / 2 + 1.1 : -0.2); m4.scale(L2, L2, 0.35, 0.12, 0.25); r.draw(U.box, L2, on ? [0.3, 0.4, 1] : [1, 0.2, 0.15], 3, false); }
      if (night > 0.3 && c.lights && !this.panic) for (const sx of [-1, 1]) { const L2 = m4.create(); L2.set(M); m4.translate(L2, L2, sx * (T.wid / 2 - 0.3), 0.65, -T.len / 2 - 0.03); m4.scale(L2, L2, 0.32, 0.12, 0.03); r.draw(U.box, L2, [1, 0.95, 0.8], 3, false); }
    }
  }
  lights() { return this.cars.filter((c) => c.sirenSound).map((c) => ({ pos: [c.pos[0], 2.2, c.pos[2]], radius: 14, color: Math.sin(performance.now() / 70) > 0 ? [0.4, 0.6, 3] : [3, 0.4, 0.3], kind: 'siren' })); }
}

// Tren del convoy de evacuación: tres coches que arrancan y se alejan hacia Castelldefels
export class Train {
  constructor(game, x, rusty = false) { this.g = game; this.x = x; this.speed = 0; this.acc = 0; this.mesh = game.renderer.createMesh(buildTrainCar(rusty)); this.z = (STATION.tracks[1] + STATION.tracks[3]) / 2; this.cars = 3; }
  depart(acc = 0.9) { this.acc = acc; this.g.audio.trainHorn([this.x, 0, this.z]); }
  update(dt) { this.speed = Math.min(16, this.speed + this.acc * dt); this.x -= this.speed * dt; }
  get gone() { return this.x < -260; }
  draw(r) { const M = m4.create(); for (let i = 0; i < this.cars; i++) { m4.identity(M); M[12] = this.x + i * 23; M[14] = this.z; m4.rotY(M, M, Math.PI / 2); r.draw(this.mesh, M.slice(), [1, 1, 1], 0, true); } }
  collide(a) { const z0 = this.z - 1.6, z1 = this.z + 1.6, x0 = this.x - 12, x1 = this.x + 12 + 23 * (this.cars - 1); if (a.pos[0] > x0 && a.pos[0] < x1 && a.pos[2] > z0 - a.radius && a.pos[2] < z1 + a.radius) a.pos[2] = a.pos[2] < this.z ? z0 - a.radius : z1 + a.radius; }
}
