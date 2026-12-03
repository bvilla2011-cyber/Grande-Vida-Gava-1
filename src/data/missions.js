// Misiones principales. Cada misión es una lista de etapas; al terminar cada etapa se guarda un punto de control.
// Para añadir una misión nueva: crea su objeto aquí, añade sus diálogos en dialogues.js y su condición de inicio en `trigger`.
import { M1, M2 } from './dialogues.js';
import { POI } from '../world/mapData.js';
import { distXZ } from '../engine/math.js';
import { PROLOGUE } from './prologue.js';

export const MISSIONS = {
  m0: PROLOGUE,
  m1: {
    id: 'm1', title: 'Déjaselo claro', desc: 'Encontrar al Potri en el Paki.', reward: { money: 75, xp: 150, rep: { gratrock: 10 } },
    setup(g, stage) {
      g.setEra('2032'); g.ui.dateLabel = null;
      g.placeNamed('gratrock', stage >= 2 ? 'gymStand' : 'gymChair');
      if (stage <= 3) g.placeNamed('potri', 'pakiWall');
    },
    stages: [
      // 0 · ESCENA 9 del prólogo: seis años después (título, montaje de los mismos lugares en 2032, despertar y llamada)
      async (D, g) => {
        D.lock(true); g.time_.hour = 9.05; g.teleport(POI.casaSofa, Math.PI / 2); g.player.pitch = 0.9; g.player.h.stance = 'sit';
        g.ui.fade('black', 0); g.ui.skipHint(true); g.audio.music('theme');
        await D.waitReal(1.5); await D.blackText('BOXING', 'LAS CALLES DE GAVÀ', 5);
        const shots = [
          [{ pos: [66, 2.2, -45], look: [92, 4, -22] }, { pos: [72, 2.6, -43], look: [95, 3, -18] }], // la calle del instituto, cubierta de vegetación
          [{ pos: [2, 1.8, -40], look: [11, 1.6, -28] }, { pos: [4, 2.0, -37], look: [11, 1.4, -27] }], // el autobús abandonado
          [{ pos: [4, 1.7, 26], look: [-4, 1.2, 36] }, { pos: [2.5, 1.9, 28], look: [-5, 1.0, 35] }], // la terraza donde desayunaban los vecinos
          [{ pos: [-40, 2.4, 142.5], look: [-75, 2, 152] }, { pos: [-48, 3.2, 143], look: [-62, 2.2, 152] }], // la estación destruida
          [{ pos: [112, 7, 68], look: [136, 2, 92] }, { pos: [118, 5, 72], look: [137, 1.5, 93] }], // los restos oxidados del avión
          [{ pos: [-4, 2.2, -100], look: [-17, 3, -110] }, { pos: [-7, 2.0, -103], look: [-17, 2.6, -110] }], // la antigua vivienda de Alex
          [{ pos: [-29.7, 1.5, -112.6], look: [-31, 1.55, -112.9] }, { pos: [-30.2, 1.52, -112.8], look: [-31, 1.55, -112.9] }], // la fotografía familiar cubierta de polvo
        ];
        for (const [a, b] of shots) { D.shot(a, b, 4.6, 0.9); await D.fade('clear', 0.9); await D.waitReal(2.8); await D.fade('black', 0.9); }
        await D.blackText('GAVÀ, 2032', 'SEIS AÑOS DESPUÉS', 4);
        D.cineSkip = false; g.ui.skipHint(false); D.release(); g.audio.music(null); g.player.pitch = 1.0; await D.fade('clear', 1.2);
        const t0 = performance.now(); await D.until(() => { const k = Math.min(1, (performance.now() - t0) / 2600); g.player.pitch = 1.0 - 0.85 * k * k * (3 - 2 * k); return k >= 1; });
        g.player.combatT = 3; // las manos vendadas entran en plano
        const r = await D.phone('gratrock', M1.call, { lock: true });
        g.player.h.stance = 'relaxed'; await D.lines(M1.wake);
        g.teleport([-27.2, 0.12, -113.4], Math.PI / 2 + 0.25); D.lock(false); g.player.pitch = 0; g.audio.music('explore');
      },
      // 1 · Ve al gimnasio
      async (D, g) => {
        const tips = ['WASD para moverte · Ratón para mirar', 'Mantén Shift para correr', 'M abre el mapa · J las misiones · Tab el inventario', 'El minimapa marca tu objetivo en amarillo'];
        tips.forEach((t, i) => setTimeout(() => g.mode === 'playing' && D.hint(t, 5), 800 + i * 6500));
        await D.objective('Ve al gimnasio de Gratrock', POI.gymInside, 3);
        const gr = D.npc('gratrock');
        D.shot({ pos: [26.5, 1.8, -59.5], look: [38.4, 1.1, -62] }, { pos: [32, 1.6, -60.6], look: [38.4, 1.2, -62] }, 9, 0.9);
        await D.wait(0.5); await D.lines(M1.gym.slice(0, 2), { look: false });
        g.placeNamed('gratrock', 'gymStand'); gr.faceTo(g.player.pos);
        D.release(); await D.lines(M1.gym.slice(2));
        gr.h.expression = 'smile'; await D.wait(0.6); gr.h.expression = 'neutral';
        await D.missionTitle('DÉJASELO CLARO', 'Misión 1');
      },
      // 2 · Encuentra al Potri
      async (D, g) => {
        const potri = D.npc('potri');
        await D.objective('Encuentra al Potri en El Paki', potri, 4, { label: 'Potri' });
        D.setObjective('Habla con el Potri', potri); await D.talk(potri, 'Hablar con el Potri');
        potri.h.stance = 'relaxed'; potri.faceTo(g.player.pos); await D.lines(M1.potri);
      },
      // 3 · Pelea tutorial
      async (D, g) => {
        const potri = D.npc('potri'), dep = D.npc('dependiente');
        D.setObjective('Enfréntate al Potri'); g.ui.clearMarker?.();
        const tut = g.tutorialFight(); potri.fighter = { skill: 0.25, aggression: 0.35, block: 0.25, dodge: 0.08, taunts: null };
        let depSaid = false; const off = g.events.on('hit', () => { if (!depSaid && dep) { depSaid = true; dep.h.stance = 'cower'; D.lines(M1.shopkeeper, { lock: false, look: false }).catch(() => {}); } });
        await D.fight([potri]); off(); tut.stop();
        potri.h.stance = 'cower'; potri.state = 'yield'; dep && (dep.h.stance = 'relaxed');
        await D.wait(0.8); await D.lines(M1.potriDown);
        g.flags.potriBeaten = true; g.prog.addXP(40, 'Pelea ganada');
      },
      // 4 · Informa a Gratrock
      async (D, g) => {
        const potri = D.npc('potri'); potri.state = 'alive'; potri.hp = potri.maxHp; potri.setMode('flee', { threat: g.player }); potri.scripted = false; potri.h.expression = 'sad';
        setTimeout(() => g.placeNamed('potri', 'placa'), 30000);
        const gr = D.npc('gratrock');
        await D.objective('Informa a Gratrock', gr, 2.6, { label: 'Gratrock' });
        gr.faceTo(g.player.pos); await D.lines(M1.report);
      },
    ],
  },
  m2: {
    id: 'm2', title: 'Viejos conocidos', desc: 'Encontrar a Gollais y recuperar la mercancía.', reward: { money: 150, xp: 300, rep: { gratrock: 5 } },
    trigger: (g) => g.missions.done.has('m1') && g.time - (g.flags.m1DoneAt || 0) > 40 && !g.world.interiorAt(g.player.pos[0], g.player.pos[2]) && g.mode === 'playing' && !g.dialogueActive,
    setup(g, stage) { g.setEra('2032'); g.placeNamed('gratrock', 'gymStand'); if (stage >= 3) { g.placeNamed('gollais', 'station'); g.placeNamed('matonA', 'station'); g.placeNamed('matonB', 'station'); } },
    stages: [
      async (D, g) => { await D.phone('gratrock', M2.call); },
      async (D, g) => {
        let r1 = false, r2 = false;
        const watch = D.until(() => { const z = g.player.pos[2]; if (!r1 && z > 50 && Math.abs(g.player.pos[0]) < 60) { r1 = true; D.lines(M2.road1, { lock: false, look: false }).catch(() => {}); } if (!r2 && z > 92) { r2 = true; D.lines(M2.road2, { lock: false, look: false }).catch(() => {}); } return r1 && r2; });
        watch.catch(() => {});
        g.audio.music('tension');
        await D.objective('Dirígete a la estación de Gavà', POI.station, 7);
      },
      async (D, g) => {
        await D.objective('Investiga la estación', POI.stationHall, 4);
        await D.objective('Sal al andén', POI.stationPlatform, 6);
        const zs = [g.spawnZombie('errante', [-34, 0.47, 143]), g.spawnZombie('errante', [-8, 0.02, 152]), g.spawnZombie('dormido', [-24, 0.47, 160.5])];
        zs.forEach((z) => { z.mode = z.type === 'dormido' ? 'sleep' : 'chase'; z.target = g.player; z.hunt = g.player; z.persistent = true; });
        setTimeout(() => { const c = g.spawnZombie('corredor', [30, 0.47, 143]); c.target = g.player; c.hunt = g.player; c.mode = 'chase'; c.persistent = true; zs.push(c); }, 3500);
        await D.lines(M2.zombies, { lock: false, look: false }); g.audio.music('fight');
        D.setObjective('Acaba con los infectados');
        await D.until(() => zs.length >= 4 && zs.filter((z) => z.type !== 'dormido' || z.mode !== 'sleep').every((z) => z.state === 'dead'));
        g.audio.music('tension'); await D.wait(1.2);
        g.placeNamed('gollais', 'station'); g.placeNamed('matonA', 'station'); g.placeNamed('matonB', 'station');
        const gol = D.npc('gollais'); g.audio.speak('gollais', M2.gollaisCall[0].text, { lineId: M2.gollaisCall[0].id, pos: gol.pos }); g.ui.subtitle('Gollais', M2.gollaisCall[0].text, 3, 'gollais');
        await D.wait(2.5);
      },
      async (D, g) => {
        const gol = D.npc('gollais'), ma = D.npc('matonA'), mb = D.npc('matonB');
        D.setObjective('Habla con Gollais', gol);
        await D.until(() => distXZ(g.player.pos, gol.pos) < 7);
        gol.faceTo(g.player.pos); await D.lines(M2.encounter);
        gol.fighter = { skill: 0.7, aggression: 0.65, block: 0.4, dodge: 0.22, taunts: M2.gollaisTaunts };
        D.setObjective('Enfréntate a Gollais');
        for (const m of [ma, mb]) { m.scripted = false; m.setMode('watch', { watchFocus: gol.pos }); m.isNamed = true; }
        let spawned = false;
        const offA = g.events.on('hit', (e) => { if (e.a === g.player && e.t === gol && !e.blocked && Math.random() < 0.18) { const l = M2.salexTaunts[(Math.random() * 3) | 0]; g.player.say(l.text, { lineId: l.id, cd: 6 }); } if (!spawned && gol.hp < gol.maxHp * 0.6) { spawned = true; g.ui.flash('¡Infectados en las vías!', 'bad'); for (const p of [[-62, 0.02, 150], [-70, 0.02, 154]]) { const z = g.spawnZombie('errante', p); z.mode = 'chase'; z.hunt = g.player; z.persistent = true; } } });
        const keepWatch = D.until(() => { for (const m of [ma, mb]) if (m.mode !== 'fight' && m.mode !== 'flee') { m.mode = 'watch'; m.watchFocus = gol.pos; m.modeT = 0; } return false; }); keepWatch.catch(() => {});
        await D.fight([gol]); offA();
        gol.state = 'yield'; g.prog.addXP(80, 'Gollais derrotado');
      },
      async (D, g) => {
        const gol = D.npc('gollais');
        await D.fade('black', 0.8);
        for (const z of g.zombies) if (distXZ(z.pos, gol.pos) < 30 && z.state !== 'dead') z.remove();
        g.placeNamed('gollais', 'wall'); g.teleport([-38.5, 0.47, 141.2], -2.6); g.player.pitch = -0.25; g.props.box = { pos: [-37.6, 0.47, 139.4], open: false };
        for (const id of ['matonA', 'matonB']) { const m = D.npc(id); if (m) { m.scripted = true; m.setMode('idle'); m.pos[0] = -48 - (id === 'matonA' ? 0 : 1.6); m.pos[2] = 141; m.h.stance = 'lean'; m.faceTo(gol.pos); } }
        g.audio.music('tension'); await D.fade('clear', 0.8);
        await D.lines(M2.box);
        await D.interact(g.props.box.pos, 'Abrir la caja', 2.2);
        g.props.box.open = true; g.audio.cutMusic(); g.player.pitch = -0.6; await D.wait(0.8);
        g.ui.docs(true); await D.until(() => !g.ui.docsOpen); g.player.pitch = -0.1;
        await D.lines(M2.reveal);
        const ans = await D.phone('gratrock', M2.answer.slice(0, 1), { askAnswer: true, lock: true });
        g.decisions.m2_phone = ans;
        if (ans === 'answer') await D.lines(M2.answer.slice(1)); else await D.lines(M2.ignore);
        const dec = await D.choice('¿Qué haces con lo que has encontrado?', [
          { key: 'entregar', label: 'Entregar todos los documentos', hint: 'Aumenta la confianza de Gratrock' },
          { key: 'foto', label: 'Guardarse la fotografía', hint: 'Desbloquea una investigación personal' },
          { key: 'mentir', label: 'Mentir sobre la mercancía', hint: 'Aumenta la desconfianza de Gratrock' },
          { key: 'gollais', label: 'Escuchar a Gollais', hint: 'Desbloquea una futura misión alternativa' },
        ]);
        g.decisions.m2_mercancia = dec;
        if (dec === 'entregar') { g.addRep('gratrock', 15); g.flags.gratrockTrust = true; }
        if (dec === 'foto') { g.prog.give('foto'); g.flags.personalInvestigation = true; }
        if (dec === 'mentir') { g.addRep('gratrock', -10); g.flags.gratrockDistrust = true; g.prog.give('documentos'); }
        if (dec === 'gollais') { await D.lines(M2.listen); g.addRep('gollais', 15); g.flags.gollaisPath = true; }
        await D.lines(M2.outro, { look: false });
        g.flags.estacioUnlocked = true; g.flags.zonasNarrativas = true;
      },
    ],
  },
};
export const ORDER = ['m0', 'm1', 'm2'];
export const UPCOMING = [
  ['¿Qué me estás ocultando?', 'Salex investiga el pasado de Gratrock.'], ['La noche de Barnasud', 'Primera visita al mercado de contrabandistas.'],
  ['A hostias se entiende la gente', 'Torneo clandestino de boxeo.'], ['Último tren a Barcelona', 'Investigación del convoy desaparecido.'],
  ['El rey de Can Tintorer', 'Aparición de un nuevo rival.'], ['Malas compañías', 'Salex debe decidir si confiar en Gollais.'],
  ['Gavà arde', 'Estalla una guerra entre facciones.'], ['Sangre de mi sangre', 'Revelación sobre la familia de Salex.'],
];
