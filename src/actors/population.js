// Gestión de población: vecinos persistentes (aparecen/desaparecen según distancia), personajes con nombre e infectados.
import { NPC } from './npc.js';
import { Zombie } from './zombie.js';
import { LOOKS, civilianLook } from './looks.js';
import { civilianProfile, VOICE_PROFILES } from '../engine/audio.js';
import { rng, distXZ, pick, rand } from '../engine/math.js';
import { Dog } from './dog.js';
import { POI } from '../world/mapData.js';

const RESERVED = new Set(['sofa', 'gymChair', 'shopkeeper', 'zspawn', 'zsleep']);
const NIGHT_OK = new Set(['camp', 'bartender', 'terrace', 'bag', 'smoke']);

export const NAMED = {
  gratrock: { name: 'Gratrock', look: LOOKS.gratrock32, hp: 220, faction: 'gratrock', places: { gymChair: [[38.4, 0.12, -62], -Math.PI / 2, 'count'], gymStand: [[36.6, 0.12, -63.5], -Math.PI / 2 - 0.3, 'relaxed'] } },
  potri: { name: 'Potri', look: LOOKS.potri, hp: 70, yieldAt: 12, faction: 'vecinos', places: { pakiWall: [POI.pakiWall, Math.PI / 2, 'drink'], placa: [[40, 0.12, 31], 0.4, 'chat'] } },
  dependiente: { name: 'Dependiente', look: LOOKS.dependiente, hp: 80, faction: 'vecinos', places: { paki: [[-21.5, 0.12, -25.1], 0, 'relaxed'] } },
  gollais: { name: 'Gollais', look: LOOKS.gollais, hp: 150, yieldAt: 15, faction: 'gollais', places: { station: [POI.gollaisSpot, Math.PI / 2, 'relaxed'], wall: [[-39.6, 0.47, 138.75], Math.PI, 'sitGround'] } },
  madre: { name: 'Madre', look: LOOKS.madre, hp: 60, faction: 'vecinos', places: { kitchen: [[-29.7, 0.12, -108.6], -Math.PI / 2, 'relaxed'] } },
  gratrock26: { name: 'Gratrock', voice: 'gratrock26', look: LOOKS.gratrock26, hp: 200, faction: 'gratrock', places: { station: [[10, 0.12, 118], Math.PI, 'relaxed'] } },
  matonA: { name: 'Matón', voice: 'matón', look: LOOKS.matonA, hp: 90, faction: 'gollais', places: { station: [[-54, 0.47, 140.6], Math.PI / 2, 'lean'] } },
  matonB: { name: 'Matón', voice: 'matón', look: LOOKS.matonB, hp: 90, faction: 'gollais', places: { station: [[-54.6, 0.47, 143.6], Math.PI / 2 - 0.3, 'relaxed'] } },
};

export class Population {
  constructor(game) {
    this.g = game; this.timer = 0; this.residents = []; this.active = new Map();
    this.era = game.era || '2032'; const lookEra = this.era === '2032' ? '2032' : '2026';
    const r = rng(8850), spots = game.world.spots.filter((s) => !RESERVED.has(s.type));
    const pers = ['calm', 'calm', 'coward', 'coward', 'brave', 'caller', 'loyal'];
    spots.forEach((s, i) => {
      const seed = 100 + i, look = civilianLook(seed, { era: lookEra, role: s.type === 'bag' ? 'deportista' : s.type === 'terrace' && lookEra === '2026' ? pick(['trabajador', 'jubilado', 'joven']) : undefined });
      this.residents.push({ id: 'res_' + i, seed, look, spot: s, personality: pers[(r() * pers.length) | 0], profile: civilianProfile(seed, look.female), night: NIGHT_OK.has(s.type) || r() < 0.15 });
    });
    for (let i = 0; i < (lookEra === '2026' ? 40 : 24); i++) { const seed = 900 + i, look = civilianLook(seed, { era: lookEra }); this.residents.push({ id: 'walk_' + i, seed, look, spot: null, personality: pers[(r() * pers.length) | 0], profile: civilianProfile(seed, look.female), night: r() < 0.25 }); }
    // amigos: vecinos que comparten zona (mesa de dominó, terraza, corrillo)
    for (const a of this.residents) a.friends = this.residents.filter((b) => b !== a && a.spot && b.spot && distXZ(a.spot.pos, b.spot.pos) < 4).map((b) => b.id);
  }
  update(dt) {
    this.timer -= dt; if (this.timer > 0) return; this.timer = 0.75;
    const g = this.g, P = g.player.pos, night = g.time_.isNight, cam = g.lastCam;
    const visible = (p) => { if (!cam) return false; const dx = p[0] - cam.pos[0], dz = p[2] - cam.pos[2], d = Math.hypot(dx, dz); if (d < 12) return true; const f = [Math.sin(cam.yaw), -Math.cos(cam.yaw)]; return (dx * f[0] + dz * f[1]) / d > 0.45 && d < 70; };
    // vecinos
    let walkers = 0; for (const n of g.npcs) if (n.resident && !n.resident.spot) walkers++;
    const maxWalkers = this.era === '2026' ? 24 : this.era === '2026b' ? 14 : night ? 3 : 11;
    for (const res of this.residents) {
      const act = this.active.get(res.id);
      if (act) {
        const far = distXZ(act.pos, P) > 95 && !visible(act.pos);
        const sleep = night && !res.night && act.mode === 'routine' && !visible(act.pos) && distXZ(act.pos, P) > 30;
        if ((far || sleep) && act.mode !== 'fight') { g.removeActor(act); this.active.delete(res.id); }
        continue;
      }
      if (night && !res.night) continue;
      if (res.spot) {
        const d = distXZ(res.spot.pos, P); if (d > 80) continue;
        if (visible(res.spot.pos) && d > 14 && g.time > 3) continue; // no aparecer delante de la cámara
        if (g.mem(res.id).hostile) continue;
        this.spawnResident(res, res.spot.pos);
      } else if (walkers < maxWalkers) {
        const p = g.world.nav.randomNear(P[0], P[2], 70); if (!p) continue; const pos = [p[0], 0, p[1]];
        const d = distXZ(pos, P); if (d < 30 || visible(pos) || g.world.interiorAt(p[0], p[1])) continue;
        this.spawnResident(res, pos); walkers++;
      }
    }
    // infectados
    const missionCalm = g.missions.active && g.missions.active.id === 'm1';
    const target = this.era === '2026' ? 0 : this.era === '2026b' ? (g.flags.infectedLoose ? 4 : 0) : missionCalm ? 0 : night ? 13 : 4;
    let alive = 0; for (const z of g.zombies) { if (z.state !== 'dead') alive++; if (!z.persistent && ((z.state === 'dead' && z.deadT > 30) || distXZ(z.pos, P) > 110) && !visible(z.pos)) g.removeActor(z); }
    if (alive < target) {
      const spots = g.world.spots.filter((s) => s.type === 'zspawn' || s.type === 'zsleep');
      let pos = null, type = night ? pick(['errante', 'errante', 'corredor', 'grandullon', 'errante']) : pick(['errante', 'errante', 'dormido']);
      if (Math.random() < 0.5) { const s = pick(spots); pos = [...s.pos]; if (s.type === 'zsleep') type = 'dormido'; }
      else { const p = g.world.nav.randomNear(P[0], P[2], 85); if (p) pos = [p[0], 0, p[1]]; }
      if (pos && distXZ(pos, P) > 35 && !visible(pos) && !g.world.interiorAt(pos[0], pos[2])) { pos[1] = g.world.groundAt(pos[0], pos[2]); g.spawnZombie(type, pos); }
    }
  }
  spawnResident(res, pos) {
    const g = this.g, mem = g.mem(res.id);
    const n = new NPC(g, { id: res.id, look: res.look, pos: [pos[0], g.world.groundAt(pos[0], pos[2]), pos[2]], personality: res.personality, spot: res.spot, friends: res.friends, voiceProfile: res.profile, hp: res.look.old ? 55 : 80, memory: mem, fighter: { skill: 0.2 + (res.seed % 5) * 0.08, aggression: 0.45, block: 0.2, dodge: 0.08 } });
    n.voice = res.id; n.resident = res; n.yaw = res.spot ? res.spot.yaw : Math.random() * 6.28;
    if (res.spot && res.spot.type !== 'chat') n.h.stance = 'sit';
    if (this.era === '2026b') { n.setMode('panic'); n.spot = null; n.panicLook = g.world.crashPos ? [g.world.crashPos[0], 30, g.world.crashPos[2]] : null; }
    else if (this.era === '2026' && !res.spot) {
      if (res.look.role === 'estudiante' && Math.random() < 0.7) { n.goTo(POI.institutGate, 1.4); n.setMode('walkTo', { despawnAtEnd: true }); n.goTo(POI.institutGate, 1.35); }
      else if (Math.random() < 0.3) { n.walkStance = 'phoneLook'; n.h.phoneOut = true; }
      else if ((res.look.role === 'jubilado' || res.look.role === 'joven' || res.look.role === 'trabajador') && Math.random() < 0.45) { n.dog = new Dog(n, res.seed); n.walkStance = 'dogWalk'; g.dogs.push(n.dog); }
    }
    this.active.set(res.id, n); g.addActor(n); return n;
  }
  forget(actor) { if (actor.resident) this.active.delete(actor.resident.id); if (actor.dog) this.g.dogs = this.g.dogs.filter((d) => d !== actor.dog); }
}

export function makeNamed(game, id) {
  const d = NAMED[id];
  const n = new NPC(game, { id, name: d.name, look: d.look, hp: d.hp, faction: d.faction, voiceProfile: VOICE_PROFILES[d.voice || id], named: true, yieldAt: d.yieldAt, persistent: true, mode: 'idle' });
  n.voice = d.voice || id; n.isNamed = true; n.scripted = true; return n;
}
