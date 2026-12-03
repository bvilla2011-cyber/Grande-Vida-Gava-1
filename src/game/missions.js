// Ejecuta las misiones por etapas, guarda puntos de control y lanza la siguiente cuando se cumple su condición.
import { MISSIONS, ORDER } from '../data/missions.js';
import { ABORT } from './director.js';

export class MissionManager {
  constructor(game) { this.g = game; this.active = null; this.done = new Set(); this.run = 0; }
  start(id, stage = 0) {
    const def = MISSIONS[id]; if (!def) return; const run = ++this.run;
    this.active = { id, stage }; def.setup && def.setup(this.g, stage);
    this.loop(def, run).catch((e) => { if (e !== ABORT) { console.error(e); this.g.ui.flash('Error en la misión: ' + e.message, 'bad'); } });
  }
  async loop(def, run) {
    const g = this.g, D = g.director;
    for (let i = this.active.stage; i < def.stages.length; i++) {
      if (run !== this.run) return;
      this.active.stage = i; g.events.emit('stage', { id: def.id, stage: i });
      await def.stages[i](D, g);
      if (run !== this.run) return;
      if (i < def.stages.length - 1) { this.active.stage = i + 1; g.autosave(); }
    }
    this.complete(def);
  }
  complete(def) {
    const g = this.g; this.done.add(def.id); this.active = null; g.flags[def.id + 'DoneAt'] = g.time;
    if (def.noComplete) {
      g.ui.clearObjective(); g.marker = null;
      if (g.replayPrologue) { g.replayPrologue = false; g.saves.remove('prologo').catch(() => {}).then(() => { g.mode = 'menu'; g.ui.mainMenu(true); g.ui.notify('Prólogo completado. Tu campaña sigue intacta.'); }); return; }
      if (def.next) { this.start(def.next, 0); g.autosave(); }
      return;
    }
    g.director.reward(def.reward); g.ui.missionComplete(def.title, def.reward); g.audio.ui('complete'); g.ui.clearObjective(); g.marker = null;
    g.audio.music('explore'); setTimeout(() => g.autosave(), 1500);
  }
  update() {
    if (this.active || this.g.mode !== 'playing') return;
    for (const id of ORDER) { if (this.done.has(id)) continue; const t = MISSIONS[id].trigger; if (!t) continue; if (t(this.g)) this.start(id); break; }
  }
  abort() { this.run++; this.active = null; this.g.director.abortAll(); }
  toJSON() { return { active: this.active, done: [...this.done] }; }
  fromJSON(j) { this.done = new Set(j.done || []); this.active = null; if (j.active) this.start(j.active.id, j.active.stage); }
}
