// Persistencia con IndexedDB (respaldo en localStorage). Ranuras manuales, autoguardado y guardado rápido.
// Cada guardado lleva suma de verificación y se conserva la versión anterior como copia de seguridad.
const DB = 'boxing-gava', STORE = 'saves', VERSION = 1;
export const SLOTS = ['slot1', 'slot2', 'slot3', 'auto', 'quick'];
export const ALL_SLOTS = [...SLOTS, 'prologo'];
export const SLOT_NAMES = { slot1: 'Ranura 1', slot2: 'Ranura 2', slot3: 'Ranura 3', auto: 'Autoguardado', quick: 'Guardado rápido', prologo: 'Prólogo (repetición)' };

function checksum(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); }

export class SaveSystem {
  constructor() { this.db = null; this.ready = this.open(); }
  async open() {
    if (!window.indexedDB) return null;
    try {
      this.db = await new Promise((res, rej) => { const r = indexedDB.open(DB, VERSION); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    } catch (e) { console.warn('IndexedDB no disponible, se usa localStorage', e); this.db = null; }
    return this.db;
  }
  async raw(op, key, val) {
    await this.ready;
    if (!this.db) { const k = `${DB}:${key}`; if (op === 'get') { const v = localStorage.getItem(k); return v ? JSON.parse(v) : undefined; } if (op === 'put') { localStorage.setItem(k, JSON.stringify(val)); return; } if (op === 'del') { localStorage.removeItem(k); return; } }
    return new Promise((res, rej) => {
      const tx = this.db.transaction(STORE, op === 'get' ? 'readonly' : 'readwrite'), st = tx.objectStore(STORE);
      const r = op === 'get' ? st.get(key) : op === 'put' ? st.put(val, key) : st.delete(key);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async save(slot, data, meta) {
    const body = JSON.stringify(data);
    const rec = { v: VERSION, meta: { ...meta, savedAt: Date.now() }, body, sum: checksum(body) };
    const prev = await this.raw('get', slot).catch(() => undefined);
    if (prev && this.valid(prev)) await this.raw('put', slot + '.bak', prev);
    await this.raw('put', slot, rec);
    const back = await this.raw('get', slot); if (!this.valid(back)) throw new Error('El guardado no se pudo verificar');
    return rec.meta;
  }
  valid(rec) { return rec && typeof rec.body === 'string' && checksum(rec.body) === rec.sum; }
  // Carga verificando integridad; si falla, recupera la copia anterior
  async load(slot) {
    const rec = await this.raw('get', slot).catch(() => undefined);
    if (this.valid(rec)) return { data: JSON.parse(rec.body), meta: rec.meta, recovered: false };
    const bak = await this.raw('get', slot + '.bak').catch(() => undefined);
    if (this.valid(bak)) { await this.raw('put', slot, bak); return { data: JSON.parse(bak.body), meta: bak.meta, recovered: true }; }
    if (rec) throw new Error('Guardado dañado y sin copia de seguridad');
    return null;
  }
  async list() {
    const out = {};
    for (const s of SLOTS) { const rec = await this.raw('get', s).catch(() => undefined); out[s] = rec ? (this.valid(rec) ? rec.meta : { corrupt: true }) : null; if (out[s]?.corrupt) { const b = await this.raw('get', s + '.bak').catch(() => undefined); if (this.valid(b)) out[s] = { ...b.meta, recoverable: true }; } }
    return out;
  }
  async latest() { const l = await this.list(); let best = null; for (const s of SLOTS) if (l[s] && !l[s].corrupt && (!best || l[s].savedAt > l[best].savedAt)) best = s; return best; }
  async remove(slot) { await this.raw('del', slot); await this.raw('del', slot + '.bak'); }
  // Ajustes (gráficos, audio, controles)
  async saveSettings(s) { try { localStorage.setItem(`${DB}:settings`, JSON.stringify(s)); } catch (e) { /* */ } await this.raw('put', 'settings', s).catch(() => {}); }
  async loadSettings() { let s = await this.raw('get', 'settings').catch(() => undefined); if (!s) { try { s = JSON.parse(localStorage.getItem(`${DB}:settings`)); } catch (e) { s = null; } } return s; }
}
