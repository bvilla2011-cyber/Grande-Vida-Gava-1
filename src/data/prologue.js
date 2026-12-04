// PRÓLOGO · «El último día normal». Gavà, 3 de diciembre de 2026.
// Etapas (cada una es un punto de control): 0 casa · 1 camino al instituto y caída del avión · 2 caos · 3 casa vacía · 4 evacuación · 5 Gratrock.
import { P0, NOTE_TEXT } from './dialogues.js';
import { POI } from '../world/mapData.js';
import { distXZ, rand, pick, m4, clamp, lerp } from '../engine/math.js';
import { PlaneCrash } from '../game/cinema.js';
import { Train } from '../world/traffic.js';
import { NPC } from '../actors/npc.js';
import { Zombie } from '../actors/zombie.js';
import { civilianLook } from '../actors/looks.js';
import { civilianProfile } from '../engine/audio.js';

const HOME = [-27.2, 0.12, -113.4];

// Objeto de escena dibujable: mochila, nota, tele…
function prop(draw) { return { draw }; }
function boxAt(r, U, p, s, c, em = 0, rotY = 0) { const M = m4.create(); M[12] = p[0]; M[13] = p[1]; M[14] = p[2]; if (rotY) m4.rotY(M, M, rotY); m4.scale(M, M, s[0], s[1], s[2]); r.draw(U.box, M, c, em, true); }

function spawnExtra(g, look, pos, opts = {}) {
  const n = new NPC(g, { id: opts.id || 'extra' + Math.random(), look, pos: [pos[0], g.world.groundAt(pos[0], pos[2]), pos[2]], personality: opts.personality || 'coward', voiceProfile: opts.profile || civilianProfile((Math.random() * 1e6) | 0, look.female), hp: 80, named: !!opts.named });
  n.voice = opts.voice || n.id; if (opts.named) { n.isNamed = true; n.scripted = true; n.setMode('idle'); }
  g.addActor(n); return n;
}
// carril de tráfico que pasa más cerca del jugador
function laneNear(g) {
  let best = null, bd = 1e9; const P = g.player.pos;
  for (const l of g.traffic.lanes) { const t = clamp((P[0] - l.a[0]) * l.dir[0] + (P[2] - l.a[1]) * l.dir[1], 0, l.len), x = l.a[0] + l.dir[0] * t, z = l.a[1] + l.dir[1] * t, d = Math.hypot(P[0] - x, P[2] - z); if (d < bd) { bd = d; best = { l, t }; } }
  return best;
}
function lanePath(l, t0, t1) { const pts = []; for (let t = t0; t <= t1; t += 20) pts.push([l.a[0] + l.dir[0] * t, l.a[1] + l.dir[1] * t]); return pts; }

export const PROLOGUE = {
  id: 'm0', title: 'El último día normal', desc: 'Gavà, 3 de diciembre de 2026.', noComplete: true, reward: { money: 0, xp: 0 }, next: 'm1',
  setup(g, stage) {
    g.setEra(stage <= 1 ? '2026' : '2026b'); g.time_.hour = [7.2, 7.45, 7.9, 8.1, 8.3, 8.6][stage] || 7.2; g.player.state = 'alive';
    if (stage === 0) g.placeNamed('madre', 'kitchen');
    if (stage >= 2) { g.fx.smokeColumn(g.world.crashPos || POI.crash, 1.2); g.audio.music(null); g.flags.newsSpread = true; }
    if (stage >= 3) g.flags.infectedLoose = true;
    g.ui.dateLabel = 'GAVÀ · 03/12/2026';
  },
  stages: [
    // ---------- ESCENA 1 · Una mañana cualquiera ----------
    async (D, g) => {
      const A = g.world.anchors; D.lock(true); g.ui.fade('black', 0); g.ui.skipHint(true); g.player.look.backpack = undefined;
      g.teleport([A.bed[0] + 0.9, 0.12, A.bed[2]], -Math.PI / 2); g.player.h.visible = false;
      g.audio.alarmClock(); await D.waitReal(2.5);
      await D.blackText('GAVÀ, BARCELONA', '3 DE DICIEMBRE DE 2026 · 07:12 H', 4.5);
      D.cineSkip = false; g.ui.skipHint(false);
      D.shot({ pos: [A.bed[0], 0.78, A.bed[2] - 0.6], look: [A.bed[0] + 0.3, 2.4, A.bed[2] + 1.5] }, { pos: [A.bed[0], 0.85, A.bed[2] - 0.5], look: [A.bed[0] + 0.6, 2.0, A.bed[2] + 2] }, 8, 1.0);
      await D.fade('clear', 2.2);
      const mom = D.npc('madre'); await D.lines(P0.wake.slice(0, 2), { look: false });
      g.player.h.phoneOut = true; D.shot({ pos: [A.bed[0], 0.85, A.bed[2] - 0.5], look: [A.bed[0] + 0.6, 2.0, A.bed[2] + 2] }, { pos: [A.bed[0] + 0.2, 0.95, A.bed[2] - 0.3], look: [A.bed[0] + 0.25, 0.75, A.bed[2] + 0.05] }, 2.2, 0.9);
      g.ui.phone({ name: '07:14', ringing: false, status: 'Sin notificaciones nuevas' }); await D.wait(1.2);
      await D.lines(P0.wake.slice(2), { look: false }); g.ui.phone(null); g.player.h.phoneOut = false;
      await D.fade('black', 0.8); D.release(); g.player.h.visible = true; g.teleport([A.bed[0] + 1.0, 0.12, A.bed[2] + 0.6], Math.PI * 0.85); g.player.pitch = -0.1; D.lock(false); await D.fade('clear', 0.8);
      D.hint('WASD para moverte · Ratón para mirar · F para interactuar', 7);
      g.audio.music('calm');
      // objetivo: levántate (ya), recoge la mochila
      g.props.backpack = prop((r, U) => { const p = A.backpack; boxAt(r, U, [p[0], p[1] + 0.22, p[2]], [0.32, 0.42, 0.18], [0.16, 0.22, 0.38]); boxAt(r, U, [p[0], p[1] + 0.12, p[2] - 0.1], [0.26, 0.16, 0.06], [0.12, 0.17, 0.3]); });
      D.setObjective('Recoge tu mochila', A.backpack); await D.interact(A.backpack, 'Coger la mochila', 1.6);
      delete g.props.backpack; g.player.look.backpack = [0.16, 0.22, 0.38]; g.audio.ui('click');
      // TV: noticia aparentemente secundaria
      let tvMode = 'news'; g.props.tv = prop((r, U) => { const t = A.tv; const M = m4.create(); M[12] = t[0] - 0.035; M[13] = t[1]; M[14] = t[2]; m4.scale(M, M, 0.01, 0.6, 1.08); r.draw(U.box, M, tvMode === 'off' ? [0.03, 0.03, 0.035] : tvMode === 'alert' ? [1, 0.25, 0.2] : [1, 1, 1], tvMode === 'off' ? 0 : 0.9, false, tvMode === 'news' ? 34 : -1); });
      g.props.tvState = { set: (m) => (tvMode = m) };
      const tvPos = [A.tv[0] + 1.2, 0.12, A.tv[2]];
      D.setObjective('Desayuna en la cocina', A.table);
      let tvDone = false;
      const tvWatch = D.until(() => { if (!tvDone && distXZ(g.player.pos, tvPos) < 4.5 && !g.dialogueActive) { tvDone = true; (async () => { await D.lines(P0.tv, { lock: false, look: false }); await D.lines(P0.tvMom, { lock: false }); tvMode = 'cartoon'; })().catch(() => {}); } return tvDone; }); tvWatch.catch(() => {});
      await D.until(() => distXZ(g.player.pos, A.table) < 4 || tvDone);
      if (!g.dialogueActive) await D.lines(P0.kitchen, { lock: false });
      await D.interact([A.table[0] + 0.9, 0.12, A.table[2]], 'Desayunar', 1.6);
      await D.fade('black', 0.6); g.player.hp = g.player.maxHp; g.player.sta = g.player.maxSta; g.time_.hour += 0.1; await D.wait(0.5); await D.fade('clear', 0.6);
      if (!tvDone) { tvDone = true; await D.lines(P0.tv, { lock: false, look: false }); await D.lines(P0.tvMom, { lock: false }); }
      tvMode = 'cartoon';
      D.setObjective('Sal de casa', POI.casaDoor);
      await D.until(() => distXZ(g.player.pos, POI.casaDoor) < 5.5);
      const momN = D.npc('madre'); momN.faceTo(g.player.pos); await D.lines(P0.bye, { lock: false });
      await D.objective('Sal de casa', POI.casaDoor, 1.6);
    },
    // ---------- ESCENAS 2-4 · Camino al instituto, algo va mal, la caída del avión ----------
    async (D, g) => {
      g.audio.music('calm'); const birds = g.audio.loop('birds', null); birds.set(0.8); g.effects.push({ update() { birds.update(); }, draw() {}, stop() { birds.stop(); }, done: false, kill() { this.done = true; birds.stop(); } });
      D.setObjective('Ve al instituto', POI.institutGate);
      const t0 = g.time;
      await D.until(() => g.time - t0 > 14 || distXZ(g.player.pos, POI.casaDoor) > 30);
      await D.phone('joel', P0.call);
      g.flags.calledJoel = true; D.setObjective('Ve al instituto', POI.institutGate);
      // ESCENA 3: algo va mal (al acercarse o pasado un rato)
      await D.until(() => g.player.pos[0] > 25 || distXZ(g.player.pos, POI.institutGate) < 75 || g.time - t0 > 150);
      const ln = laneNear(g);
      if (ln) g.traffic.scripted('ambulancia', lanePath(ln.l, Math.max(0, ln.t - 90), Math.min(ln.l.len, ln.t + 140)), 15, { siren: true, vanish: true });
      g.audio.music(null);
      await D.wait(5);
      const ln2 = laneNear(g); if (ln2) g.traffic.scripted('policia', lanePath(ln2.l, Math.max(0, ln2.t - 110), Math.min(ln2.l.len, ln2.t + 140)), 17, { siren: true, vanish: true });
      g.flags.newsSpread = true;
      for (const n of g.npcs) if (!n.isNamed && distXZ(n.pos, g.player.pos) < 35 && Math.random() < 0.55) { n.h.phoneOut = true; n.walkStance = 'phoneLook'; if (n.mode === 'routine' && !n.spot) n.h.stance = 'phoneLook'; }
      const nb = g.npcs.find((n) => !n.isNamed && distXZ(n.pos, g.player.pos) < 12); nb && nb.bark('phoneNews', true);
      g.audio.shutter([g.player.pos[0] + 14, 0, g.player.pos[2] + 6]);
      await D.wait(4);
      const far = [g.player.pos[0] - 38, 0, g.player.pos[2] + 25];
      g.audio.speak('vecino', P0.argue[0].text, { lineId: P0.argue[0].id, pos: far, volume: 0.7 }); await D.wait(2.2); g.audio.speak('vecina', P0.argue[1].text, { lineId: P0.argue[1].id, pos: far, volume: 0.7 });
      await D.wait(3);
      // notificación de emergencia… que no da tiempo a leer
      g.audio.esAlert(); g.ui.alertBanner('ES-ALERT · PROTECCIÓ CIVIL', 'Missatge d’emergència: es recomana a la població…');
      await D.wait(1.6);
      // ESCENA 4: el avión. La trayectoria se calcula para pasar sobre el jugador y caer en Joan Carles I
      const I = g.world.crashPos || POI.crash, P = g.player.pos;
      const over = [P[0] - 18, 0, P[2] - 22], dir = (() => { const dx = over[0] - I[0], dz = over[2] - I[2], l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
      const plane = new PlaneCrash(g, [I[0], 0, I[2]]);
      const K = [[over[0] + dir[0] * 560, 300, over[2] + dir[1] * 560], [over[0] + dir[0] * 330, 185, over[2] + dir[1] * 330], [over[0] + dir[0] * 150, 112, over[2] + dir[1] * 150], [over[0], 80, over[2]]];
      for (const k of [0.3, 0.55, 0.8]) K.push([lerp(over[0], I[0], k), [82, 72, 38][[0.3, 0.55, 0.8].indexOf(k)], lerp(over[2], I[2], k)]);
      K.push([I[0], 2, I[2]], [I[0] - dir[0] * 20, -10, I[2] - dir[1] * 20]);
      const T = [0]; for (let i = 1; i < K.length; i++) T.push(T[i - 1] + Math.hypot(K[i][0] - K[i - 1][0], K[i][1] - K[i - 1][1], K[i][2] - K[i - 1][2]) / (i < 4 ? 62 : i === 5 ? 48 : 56));
      plane.keys = K; plane.times = T; g.effects.push(plane);
      // la gente se para y mira al cielo
      const lookers = g.npcs.filter((n) => !n.isNamed && distXZ(n.pos, P) < 90);
      const watch = D.until(() => { for (const n of lookers) { if (n.removed || n.h.down) continue; n.h.lookAt = plane.pos; if (n.mode !== 'panic') { n.setMode('idle', { idleStance: Math.random() < 0.3 ? 'point' : 'lookUp' }); } } return plane.hit; }); watch.catch(() => {});
      g.traffic.panic = true;
      await D.until(() => plane.t > T[2]);
      const sp = lookers.filter((n) => !n.removed).sort((a, b) => distXZ(a.pos, P) - distXZ(b.pos, P));
      if (sp[0]) { sp[0].say(P0.sky[0].text, { lineId: P0.sky[0].id, folder: 'vecino', force: true }); g.ui.subtitle('Vecino', P0.sky[0].text, 3, 'vecino'); }
      await D.wait(2.4);
      if (sp[1]) { sp[1].say(P0.sky[1].text, { lineId: P0.sky[1].id, folder: 'vecina', force: true }); g.ui.subtitle('Vecina', P0.sky[1].text, 3, 'vecina'); }
      g.lookAssist = plane;
      // impacto: el sonido llega con retraso según la distancia
      const imp = await D.until(() => plane.hit && plane.hitAt);
      g.lookAssist = null; g.ui.whiteFlash(0.5);
      await D.wait(Math.max(0.25, distXZ(g.player.pos, I) / 343));
      g.player.shake = 1; g.fx.glassShower(70); g.audio.glass(g.player.pos); g.traffic.stopAll(); g.fx.dustWave(I, 45);
      for (const n of lookers) if (!n.removed) { if (Math.random() < 0.35) { n.h.startFall(Math.random() < 0.5, 1); n.downTimer = rand(2, 5); } else n.h.play('startle'); n.h.lookAt = null; }
      // Alex cae: pitido, visión borrosa, sonido amortiguado
      g.player.h.startFall(true, 1.2); g.player.knockT = -99; D.lock(true); g.cinematicBlur(7); g.audio.muffle(1, 0.3); g.audio.tinnitus(9);
      await D.wait(3.5);
      // mientras Alex está aturdido la ciudad pasa a «2026 tras el impacto»
      g.setEra('2026b'); g.fx.smokeColumn(I, 1.2);
      await D.wait(1.5);
      const stranger = spawnExtra(g, civilianLook(4242, { era: '2026', role: 'trabajador' }), [g.player.pos[0] + 1.6, 0, g.player.pos[2] + 0.6], { id: 'desconocido', voice: 'desconocido', named: true });
      stranger.faceTo(g.player.pos); stranger.h.play('helpUp'); stranger.h.lookAt = g.player.h.headPos;
      await D.lines(P0.stranger, { look: false });
      g.audio.muffle(0, 5); g.cinematicBlur(2.5); const crowd = g.audio.loop('crowd', [I[0] * 0.3 + g.player.pos[0] * 0.7, 0, I[2] * 0.3 + g.player.pos[2] * 0.7]); crowd.set(0.8);
      let sirens = g.audio.loop('siren', [g.player.pos[0] + 120, 0, g.player.pos[2] - 60]); sirens.set(0.5);
      g.effects.push({ t: 0, update(dt = 1 / 60) { this.t += dt; crowd.update(); if (sirens) { sirens.set(Math.max(0, 0.5 * (1 - (this.t - 25) / 20))); if (this.t > 45) { sirens.stop(); sirens = null; } } }, draw() {}, done: false, stop() { crowd.stop(); sirens?.stop(); } });
      await D.wait(2.5); g.player.h.getUp(); await D.wait(1.2); g.cinematicBlur(0);
      await D.lines(P0.afterCrash, { look: false });
      stranger.setMode('panic'); stranger.scripted = false; stranger.isNamed = false;
      D.lock(false); g.player.knockT = 0;
    },
    // ---------- ESCENA 5 · El inicio del caos ----------
    async (D, g) => {
      g.ui.objective('Vuelve a casa'); g.marker = { target: POI.casaDoor };
      g.player.h.phoneOut = true; await D.callOut('Mamá', 4.5); g.player.h.phoneOut = false;
      await D.lines(P0.callMom, { lock: false, look: false });
      // el primer infectado: un hombre inmóvil en mitad de la calle
      const inCasa = () => g.world.interiorAt(g.player.pos[0], g.player.pos[2])?.id === 'casa';
      const nearHome = () => inCasa() || distXZ(g.player.pos, POI.casaDoor) < 4;
      const cands = [[3, 0.12, -44], [-8, 0.12, -96], [40, 0.12, -40], [-4, 0.12, -70]];
      // el infectado aparece cuando el jugador pasa cerca de uno de los puntos, o al llegar a la calle de casa
      await D.until(() => nearHome() || distXZ(g.player.pos, POI.casaDoor) < 24 || cands.some((c) => distXZ(g.player.pos, c) < 22));
      if (nearHome()) { // llegó a casa sin cruzarse con nada: seguimos con la historia
        g.flags.infectedLoose = true; return;
      }
      const P0p = g.player.pos, spot = [...(cands.filter((c) => distXZ(c, P0p) > 10).sort((a, b) => distXZ(a, P0p) - distXZ(b, P0p))[0] || cands[1])];
      const z = new Zombie(g, 'errante', [...spot], 777); z.mode = 'still'; z.h.stance = 'relaxed'; z.look.clothTint = [0.95, 0.95, 0.95]; g.addActor(z); z.persistent = true;
      const woman = spawnExtra(g, civilianLook(5151, { era: '2026', role: 'trabajador' }), [spot[0] + 9, 0, spot[2] + 5], { id: 'mujer', voice: 'mujer', personality: 'coward' });
      woman.voiceProfile = undefined; woman.scripted = true; woman.goTo([spot[0] + 0.9, 0, spot[2] + 0.5], 1.4); woman.h.lookAt = z.h.headPos;
      let wt = 0; await D.until(() => (wt += 1 / 30) > 9 || distXZ(woman.pos, spot) < 1.4 || woman.path === null || woman.pathI >= (woman.path?.length || 0));
      if (distXZ(woman.pos, spot) > 2.5) { woman.pos[0] = spot[0] + 0.9; woman.pos[2] = spot[2] + 0.5; }
      woman.path = null; woman.faceTo(z.pos); await D.lines(P0.infected.slice(0, 1), { lock: false, look: false });
      await D.wait(1.6);
      z.mode = 'chase'; z.target = woman; z.h.stance = 'zombie'; g.audio.groan(z.pos, 'corredor');
      let ct = 0; await D.until(() => (ct += 1 / 30) > 5 || woman.h.down || woman.hp < woman.maxHp * 0.7 || distXZ(z.pos, woman.pos) < 0.9);
      z.h.play('bite', {}); g.audio.groan(z.pos, 'corredor');
      woman.hp = 0; woman.state = 'ko'; woman.h.startFall(true, 1); woman.isNamed = true;
      for (const n of g.npcs) if (n !== woman && distXZ(n.pos, z.pos) < 30) { n.setMode('panic'); n.panicT = 0; }
      g.panicFrom = [...z.pos]; g.flags.infectedLoose = true;
      await D.lines(P0.infected.slice(1), { lock: false, look: false });
      z.target = null; z.hunt = null;
      g.ui.objective('Vuelve a casa'); g.marker = { target: POI.casaDoor, label: 'Casa' };
      await D.until(nearHome); g.marker = null;
    },
    // ---------- ESCENA 6 · Demasiado tarde ----------
    async (D, g) => {
      const A = g.world.anchors; let tvMode = 'alert';
      g.props.tv = prop((r, U) => { const t = A.tv; const M = m4.create(); M[12] = t[0] - 0.035; M[13] = t[1]; M[14] = t[2]; m4.scale(M, M, 0.01, 0.6, 1.08); r.draw(U.box, M, [1, 0.2, 0.15], 1.2 + Math.sin(g.time * 6) * 0.3, false); });
      g.props.breakfast = prop((r, U) => { const t = A.table; boxAt(r, U, [t[0] + 0.2, t[1] + 0.8, t[2] - 0.2], [0.09, 0.1, 0.09], [0.9, 0.9, 0.88]); boxAt(r, U, [t[0] - 0.2, t[1] + 0.77, t[2] + 0.15], [0.25, 0.02, 0.25], [0.95, 0.95, 0.95]); boxAt(r, U, [t[0] - 0.2, t[1] + 0.79, t[2] + 0.15], [0.14, 0.03, 0.08], [0.8, 0.55, 0.3]); boxAt(r, U, [t[0] + 0.3, t[1] + 0.84, t[2] + 0.25], [0.08, 0.2, 0.08], [1, 0.6, 0.1]); });
      const notePos = [A.table[0] + 0.1, A.table[1] + 0.78, A.table[2] - 0.05];
      g.props.note = prop((r, U) => boxAt(r, U, notePos, [0.2, 0.004, 0.14], [0.98, 0.97, 0.9], 0.2, 0.3));
      g.ui.objective('Entra en casa'); g.marker = { target: POI.casaDoor, label: 'Casa' };
      await D.until(() => g.world.interiorAt(g.player.pos[0], g.player.pos[2])?.id === 'casa' || distXZ(g.player.pos, POI.casaDoor) < 2.5); g.marker = null;
      g.audio.music(null); await D.wait(0.6);
      await D.lines(P0.home.slice(0, 1), { lock: false, look: false }); await D.wait(3);
      await D.lines(P0.home.slice(1), { lock: false, look: false });
      const tvL = D.until(() => distXZ(g.player.pos, [A.tv[0] + 1.5, 0, A.tv[2]]) < 5).then(() => D.lines(P0.tvAlert, { lock: false, look: false })); tvL.catch(() => {});
      D.setObjective('Busca a tu familia por la casa', [A.table[0], 0.12, A.table[2]]);
      await D.interact([A.table[0] + 0.8, 0.12, A.table[2]], 'Leer la nota', 1.7);
      delete g.props.note; g.ui.note(NOTE_TEXT); await D.until(() => !g.ui.noteOpen); g.prog.give('nota');
      D.setObjective('Mira la fotografía familiar', A.photo);
      await D.interact([A.photo[0] + 0.9, 0.12, A.photo[2]], 'Mirar la fotografía', 1.8);
      g.audio.music('theme'); g.ui.photo(); await D.waitReal(5.5); g.ui.closeOverlay(); g.input.lock(); g.audio.music(null);
      await D.objective('Encuentra a tu familia: ve a la estación', POI.casaDoor, 2, { keep: true });
    },
    // ---------- ESCENA 7 · La evacuación ----------
    async (D, g) => {
      g.ui.objective('Encuentra a tu familia: ve a la estación'); g.marker = { target: POI.stationEntrance };
      // tren del convoy esperando en el andén
      const train = new Train(g, -30); g.trains.push(train);
      // emergencias y multitudes hacia la estación
      g.traffic.scripted('ambulancia', [[-14, 112], [-12, 116]], 2, { siren: true }); g.traffic.scripted('policia', [[18, 111], [14, 115]], 2, { siren: true });
      let spawnT = 0; const crowdFlow = D.until(() => { spawnT -= 1 / 30; if (spawnT <= 0 && g.npcs.length < 70) { spawnT = 1.2; const P = g.player.pos, a = rand(0, 6.28), d = rand(25, 45); const p = g.world.nav.randomNear(P[0] + Math.cos(a) * d, P[2] + Math.sin(a) * d, 8); if (p && p[1] < 118) { const n = spawnExtra(g, civilianLook((Math.random() * 1e6) | 0, { era: '2026' }), [p[0], 0, p[1]], { personality: 'coward' }); n.setMode('walkTo', { despawnAtEnd: true, walkStance: Math.random() < 0.3 ? 'panic' : 'relaxed' }); n.goTo([rand(-20, 20), 0, rand(124, 134)], rand(2.2, 3.6)); } } return false; }); crowdFlow.catch(() => {});
      for (let i = 0; i < 3; i++) { const p = g.world.nav.randomNear(0, 40 + i * 25, 20); if (p) { const z = g.spawnZombie(i === 2 ? 'corredor' : 'errante', [p[0], 0.12, p[1]]); z.persistent = true; } }
      g.audio.music('tension');
      await D.until(() => distXZ(g.player.pos, POI.stationHall) < 9 || (g.player.pos[2] > 118 && Math.abs(g.player.pos[0]) < 40));
      train.depart(0.9);
      g.ui.objective('¡Alcanza el convoy!'); g.marker = { target: () => [train.x + 25, 0.47, train.z - 5] };
      await D.wait(1.5); await D.lines(P0.wait, { lock: false, look: false });
      await D.until(() => train.gone || train.x < -150);
      g.marker = null; g.ui.clearObjective(); g.audio.music(null);
      await D.wait(1.5);
      // llamada de mamá con interferencias
      g.audio.radioStatic(9);
      await D.phone('madre', P0.momCall.slice(0, 1), { lock: true });
      g.ui.phone({ name: 'MAMÁ', ringing: false, status: 'Interferencias…' }); await D.lines(P0.momCall.slice(1, 2), { phone: true, look: false });
      g.audio.speak('mujer', '¡Aaaah! ¡No, no, no!', { profile: { pitch: 260, rate: 15, wave: 'sawtooth', formant: 1.2, rasp: 0.6, var: 0.5, vol: 0.5 } });
      await D.lines(P0.momCall.slice(2), { phone: true, look: false });
      g.ui.phone({ name: 'MAMÁ', ringing: false, status: 'Llamada finalizada' }); await D.waitReal(1.5);
      await D.callOut('Mamá', 3, 'Sin cobertura'); g.ui.phone(null);
      g.trains = g.trains.filter((t) => t !== train);
    },
    // ---------- ESCENA 8 · Gratrock ----------
    async (D, g) => {
      const P = g.player.pos;
      const gr = g.placeNamed('gratrock26', 'station'); const sp = g.world.nav.randomNear(P[0] + 7, P[2] - 4, 3) || [P[0] + 6, P[2] - 3];
      gr.pos[0] = sp[0]; gr.pos[2] = sp[1]; gr.pos[1] = g.world.groundAt(sp[0], sp[1]);
      gr.faceTo(P); gr.h.lookAt = g.player.h.headPos;
      await D.lines(P0.gratrock.slice(0, 1), { look: true });
      gr.goTo([P[0] + 1.3, 0, P[2] - 0.6], 1.6); await D.until(() => !gr.path || gr.pathI >= gr.path.length || distXZ(gr.pos, g.player.pos) < 1.8); gr.path = null; gr.faceTo(g.player.pos);
      await D.lines(P0.gratrock.slice(1, 3));
      gr.h.lookAt = [-200, 1.5, 152]; gr.h.expression = 'sad'; await D.wait(2.2); gr.h.lookAt = g.player.h.headPos; gr.h.expression = 'neutral';
      await D.lines(P0.gratrock.slice(3));
      gr.h.expression = 'smile'; await D.wait(0.8); gr.h.expression = 'neutral';
      D.setObjective('Sigue a Gratrock', gr);
      gr.scripted = true; gr.goTo([6, 0.12, 116], 1.5); gr.setMode('walkTo', { arriveStance: 'crossArms' }); gr.goTo([6, 0.12, 116], 1.5); gr.scripted = false;
      await D.until(() => distXZ(g.player.pos, [6, 0, 116]) < 8 || distXZ(g.player.pos, gr.pos) < 3 && distXZ(gr.pos, [6, 0, 116]) < 4);
      g.marker = null; g.ui.clearObjective();
      // plano final: la columna de humo sobre Gavà
      const I = g.world.crashPos || POI.crash; D.lock(true); g.audio.music('theme');
      D.shot({ pos: [2, 2.2, 112], look: [I[0] * 0.6, 30, I[2] * 0.4 + 30] }, { pos: [0, 3.2, 110], look: [I[0] * 0.8, 55, I[2] * 0.6] }, 9, 0.85);
      await D.waitReal(8); await D.fade('black', 2.5); D.release();
      g.audio.music(null); await D.waitReal(1.5);
      await D.lines(P0.ending.slice(0, 1), { look: false, gesture: false }); await D.waitReal(2.5);
      await D.lines(P0.ending.slice(1), { look: false, gesture: false });
      g.audio.muffle(1, 0.5); await D.waitReal(3.5); g.audio.muffle(0, 0.1);
      g.flags.prologueDone = true; D.lock(false);
    },
  ],
};
