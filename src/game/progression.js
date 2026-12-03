// Experiencia, niveles, atributos, habilidades, dinero, inventario y relaciones.
export const ATTRS = {
  fuerza: 'Más daño por golpe', resistencia: 'Más salud y menos daño recibido', velocidad: 'Golpes más rápidos',
  agilidad: 'Esquivas más largas y sprint más rápido', aguante: 'Más resistencia y recuperación', carisma: 'Mejores precios y opciones de diálogo',
};
export const SKILLS = [
  { id: 'jab', name: 'Jab relámpago', desc: 'El jab sale un 15 % más rápido.', req: null, cost: 1 },
  { id: 'hook', name: 'Gancho de Gavà', desc: 'Los ganchos hacen un 20 % más de daño.', req: 'jab', cost: 1 },
  { id: 'counter', name: 'Contragolpe', desc: 'La ventana de contraataque tras esquivar dura un 30 % más.', req: 'jab', cost: 1 },
  { id: 'jaw', name: 'Mandíbula de hierro', desc: 'Recibes un 15 % menos de aturdimiento.', req: null, cost: 1 },
  { id: 'wind', name: 'Segundo aire', desc: 'Recuperas resistencia un 25 % más rápido.', req: 'jaw', cost: 1 },
  { id: 'feet', name: 'Pies ligeros', desc: 'Esquivar cuesta un 30 % menos de resistencia.', req: 'wind', cost: 2 },
  { id: 'gab', name: 'Pico de oro', desc: 'Un 15 % de descuento en tiendas.', req: null, cost: 1 },
  { id: 'finisher', name: 'Rematador', desc: '+50 % de experiencia al dejar KO.', req: 'hook', cost: 2 },
];
export const ITEMS = {
  agua: { name: 'Botella de agua', price: 1, sta: 25, hp: 0, desc: 'Agua de garrafa. Sabe a plástico.' },
  refresco: { name: 'Refresco', price: 2, sta: 40, hp: 5, desc: 'Caducado en 2032. Sigue con gas.' },
  barrita: { name: 'Barrita energética', price: 3, sta: 20, hp: 20, desc: 'De las de antes del colapso.' },
  bocadillo: { name: 'Bocadillo de fuet', price: 4, sta: 10, hp: 40, desc: 'El mejor invento de la humanidad.' },
  vendas: { name: 'Vendas y yodo', price: 6, sta: 0, hp: 65, desc: 'Para cuando la cosa se pone fea.' },
  foto: { name: 'Fotografía familiar', price: 0, key: true, desc: 'Tu madre, tu padre y tú, con 14 años, en la Rambla.' },
  nota: { name: 'Nota de mamá', price: 0, key: true, desc: 'Alex, nos están evacuando hacia la estación. Ven en cuanto puedas. Te estamos esperando. Te queremos.' },
  documentos: { name: 'Listado de evacuados 2026', price: 0, key: true, desc: 'Nombres, matrículas y un sello: «Comboi 3 — Gavà».' },
};
export const OUTFITS = [
  { id: 'gris', name: 'Sudadera gris', color: [0.42, 0.44, 0.46], price: 0 },
  { id: 'negra', name: 'Sudadera negra', color: [0.12, 0.12, 0.13], price: 12 },
  { id: 'roja', name: 'Sudadera roja', color: [0.62, 0.12, 0.12], price: 15 },
  { id: 'verde', name: 'Chándal verde', color: [0.12, 0.42, 0.25], price: 15 },
  { id: 'azul', name: 'Sudadera azul', color: [0.15, 0.28, 0.55], price: 15 },
  { id: 'blanca', name: 'Sudadera blanca', color: [0.88, 0.88, 0.86], price: 20 },
];

export class Progression {
  constructor(game) { this.game = game; this.reset(); }
  reset() {
    this.level = 1; this.xp = 0; this.points = 0; this.skillPoints = 0; this.money = 20; this.skills = new Set();
    this.attr = { fuerza: 1, resistencia: 1, velocidad: 1, agilidad: 1, aguante: 1, carisma: 1 };
    this.inventory = { agua: 2, bocadillo: 1 }; this.outfit = 'gris'; this.outfits = new Set(['gris']); this.trainedDay = -1; this.bagHits = 0;
  }
  has(id) { return this.skills.has(id); }
  need(l = this.level) { return Math.round(100 * l ** 1.5); }
  addXP(n, why) {
    if (n <= 0) return; this.xp += Math.round(n); this.game.ui.xp(Math.round(n), why);
    while (this.xp >= this.need()) { this.xp -= this.need(); this.level++; this.points += 2; this.skillPoints += 1; this.game.ui.levelUp(this.level); this.game.audio.ui('level'); }
  }
  addMoney(n) { this.money = Math.max(0, this.money + n); if (n > 0) this.game.audio.ui('cash'); this.game.ui.money(n); }
  price(p) { return Math.max(1, Math.round(p * (1 - (this.attr.carisma - 1) * 0.03) * (this.has('gab') ? 0.85 : 1))); }
  raise(attr) { if (this.points <= 0 || this.attr[attr] >= 10) return false; this.points--; this.attr[attr]++; this.game.player.refreshStats(); return true; }
  learn(id) { const s = SKILLS.find((k) => k.id === id); if (!s || this.has(id) || this.skillPoints < s.cost || (s.req && !this.has(s.req))) return false; this.skillPoints -= s.cost; this.skills.add(id); this.game.player.refreshStats(); return true; }
  give(item, n = 1) { this.inventory[item] = (this.inventory[item] || 0) + n; this.game.ui.notify(`+${n} ${ITEMS[item].name}`); }
  take(item, n = 1) { if ((this.inventory[item] || 0) < n) return false; this.inventory[item] -= n; if (!this.inventory[item]) delete this.inventory[item]; return true; }
  use(item) {
    const it = ITEMS[item]; if (!it || it.key || !this.take(item)) return false; const p = this.game.player;
    p.hp = Math.min(p.maxHp, p.hp + it.hp); p.sta = Math.min(p.maxSta, p.sta + it.sta); this.game.ui.notify(`Usas: ${it.name}`); return true;
  }
  toJSON() { return { level: this.level, xp: this.xp, points: this.points, skillPoints: this.skillPoints, money: this.money, skills: [...this.skills], attr: this.attr, inventory: this.inventory, outfit: this.outfit, outfits: [...this.outfits], trainedDay: this.trainedDay, bagHits: this.bagHits }; }
  fromJSON(j) { Object.assign(this, j); this.skills = new Set(j.skills || []); this.outfits = new Set(j.outfits || ['gris']); }
}
