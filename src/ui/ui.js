// Interfaz: HUD discreto (minimapa con anillos de salud/resistencia), subtítulos, menús y pantallas.
import { SPEAKERS } from '../data/dialogues.js';
import { ITEMS, ATTRS, SKILLS, OUTFITS } from '../game/progression.js';
import { SLOTS, SLOT_NAMES } from '../game/save.js';
import { PAD_LABELS, ACTION_LABELS } from '../engine/input.js';
import { MISSIONS, ORDER, UPCOMING } from '../data/missions.js';
import { BOUNDS, ZONES, zoneAt, POI } from '../world/mapData.js';
import { clamp } from '../engine/math.js';
import { loaderHTML, runLoader, nextPaint, logoHTML, hintsHTML } from './theme.js';
import { weaponIcon, SLOTS as WSLOTS } from './weapons.js';

const $ = (sel, el = document) => el.querySelector(sel);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PX = 2; // píxeles por metro en el mapa pre-renderizado

export class UI {
  constructor(game) {
    this.g = game; this.root = $('#ui'); this.floating = []; this.notifs = []; this.overlay = null; this.onChoice = null; this.docsOpen = false;
    this.root.innerHTML = `
      <div id="fade"></div><div id="hurt"></div><div class="lb top"></div><div class="lb bottom"></div>
      <div id="hud">
        <div id="objective"></div><div id="hints"></div>
        <div id="topright"><div id="money">0 €</div><div id="weapon"></div><div id="clock">09:00</div></div><div id="zone"></div>
        <div id="radar"><canvas width="220" height="220"></canvas></div>
        <div id="prompt"></div><div id="notifs"></div><div id="combo"></div><div id="flash"></div><div id="hitdir"></div><div id="crosshair"></div>
      </div>
      <div id="floating"></div><div id="subs"></div><div id="phone"></div><div id="center"></div><div id="mtitle"></div><div id="overlay"></div>`;
    this.radar = $('#radar canvas', this.root).getContext('2d'); setTimeout(() => this.weaponHud(), 0);
    this.mapCanvas = this.renderMap();
  }
  // ---------- HUD ----------
  show(v) { $('#hud', this.root).style.display = v ? '' : 'none'; }
  objective(t) { const o = $('#objective', this.root); o.innerHTML = `<span>${esc(t)}</span>`; o.classList.remove('pop'); void o.offsetWidth; o.classList.add('pop'); this.currentObjective = t; }
  clearObjective() { $('#objective', this.root).innerHTML = ''; this.currentObjective = null; }
  hint(t, dur = 5) { if ([...$('#hints', this.root).children].some((c) => c.textContent === t && !c.classList.contains('out'))) return; const el = h(`<div class="hint">${esc(t)}</div>`); $('#hints', this.root).append(el); setTimeout(() => el.classList.add('out'), dur * 1000); setTimeout(() => el.remove(), dur * 1000 + 600); }
  notify(t, cls = '') { const el = h(`<div class="notif ${cls}">${esc(t)}</div>`); $('#notifs', this.root).append(el); setTimeout(() => el.classList.add('out'), 3200); setTimeout(() => el.remove(), 3800); }
  xp(n, why) { this.notify(`+${n} XP${why ? ' · ' + why : ''}`, 'xp'); }
  money(n) { this.notify(`${n > 0 ? '+' : ''}${n} €`, n > 0 ? 'cash' : 'bad'); }
  levelUp(l) { this.notify(`¡NIVEL ${l}! Tienes puntos para mejorar (K)`, 'level'); }
  flash(t, cls = '') { const f = $('#flash', this.root); f.textContent = t; f.className = 'show ' + cls; clearTimeout(this.flashT); this.flashT = setTimeout(() => (f.className = ''), 1300); }
  hitMarker(blocked) { const c = $('#crosshair', this.root); c.classList.remove('hit', 'blk'); void c.offsetWidth; c.classList.add(blocked ? 'blk' : 'hit'); }
  combo(n) { const c = $('#combo', this.root); c.textContent = `COMBO x${n}`; c.className = 'show'; clearTimeout(this.comboT); this.comboT = setTimeout(() => (c.className = ''), 900); }
  hitDir(a) { const el = $('#hitdir', this.root); el.style.transform = `translate(-50%,-50%) rotate(${a}rad)`; el.className = 'show'; clearTimeout(this.hdT); this.hdT = setTimeout(() => (el.className = ''), 500); }
  prompt(t) { const p = $('#prompt', this.root); if (t) { p.innerHTML = `<b>${esc(this.g.input.keyName(this.g.input.bindings.interact))}</b> ${esc(t)}`; p.style.display = 'block'; } else p.style.display = 'none'; }
  subtitle(name, text, dur = 3, who = '', phone = false) {
    const s = $('#subs', this.root); clearTimeout(this.subT);
    if (!name) { s.innerHTML = ''; return; }
    const col = SPEAKERS[who]?.color || '#fff';
    s.innerHTML = `<div class="sub">${phone ? '<i class="ph">📱</i>' : ''}<b style="color:${col}">${esc(name)}:</b> ${esc(text)}</div>`;
    this.subT = setTimeout(() => (s.innerHTML = ''), dur * 1000);
  }
  bark(actor, text, dur) { // frase ambiental sobre la cabeza del NPC
    if (!actor || actor.isPlayer || actor.removed) return;
    this.floating = this.floating.filter((f) => { if (f.actor === actor) { f.el.remove(); return false; } return true; });
    const el = h(`<div class="bubble">${esc(text)}</div>`); el.style.display = 'none'; $('#floating', this.root).append(el);
    this.floating.push({ actor, el, born: performance.now(), until: performance.now() + Math.min(7, Math.max(2.2, dur)) * 1000 });
  }
  clearBubbles() { for (const f of this.floating) f.el.remove(); this.floating = []; }
  // Se llama en cada fotograma, después de dibujar (cámara actual), en cualquier modo de juego
  updateBubbles() {
    const g = this.g, p = g.player, now = performance.now();
    const show = (g.mode === 'playing' || g.mode === 'choice') && !g.cinematic;
    const myRoom = g.world.interiorAt(p.pos[0], p.pos[2])?.id || null, cam = g.player.camera().pos;
    const cand = [];
    this.floating = this.floating.filter((f) => {
      const a = f.actor;
      if (now > f.until || a.removed || a.state === 'dead' || !g.npcs.includes(a) && !g.zombies.includes(a)) { f.el.remove(); return false; }
      f.el.style.display = 'none'; if (!show) return true;
      const d = Math.hypot(a.pos[0] - cam[0], a.pos[2] - cam[2]);
      if (d > 18 || (g.world.interiorAt(a.pos[0], a.pos[2])?.id || null) !== myRoom) return true;
      // altura: cabeza real si está en el suelo; si no, por la estatura (no depende de que se haya dibujado)
      const top = a.h.down ? [a.h.headPos[0], a.h.headPos[1] + 0.35, a.h.headPos[2]] : [a.pos[0], a.pos[1] + 1.78 * (a.h.s || 1) + 0.32, a.pos[2]];
      const pr = g.renderer.project(top); if (!pr.visible) return true;
      cand.push({ f, d, x: pr.x, y: pr.y }); return true;
    });
    // los más cercanos primero; máximo 4 a la vez y sin pisarse (se apilan hacia arriba)
    cand.sort((a, b) => a.d - b.d); const placed = [];
    for (const c of cand.slice(0, 4)) {
      const el = c.f.el, sc = Math.max(0.72, 1 - c.d / 40); el.style.display = 'block';
      const w = el.offsetWidth * sc, hh = el.offsetHeight * sc; let y = c.y;
      for (let k = 0; k < 6; k++) { const hit = placed.find((r) => Math.abs(r.x - c.x) < (r.w + w) / 2 + 4 && Math.abs(r.y - y) < (r.h + hh) / 2 + 3); if (!hit) break; y = hit.y - (hit.h + hh) / 2 - 4; }
      placed.push({ x: c.x, y, w, h: hh });
      const age = (performance.now() - c.f.born) / 1000, left = (c.f.until - performance.now()) / 1000;
      el.style.opacity = String(Math.min(1, age * 6, left * 3));
      el.style.transform = `translate(${c.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${sc.toFixed(2)})`;
    }
  }
  phone(p) {
    const el = $('#phone', this.root); if (!p) { el.className = ''; el.innerHTML = ''; return; }
    el.className = 'show' + (p.ringing ? ' ring' : ''); el.innerHTML = `<div class="ph-scr"><div class="ph-t">${p.status ? esc(p.status) : p.ringing ? 'Llamada entrante' : 'En llamada'}</div><div class="ph-n">${esc(p.name)}</div><div class="ph-i">${p.ringing ? '📞' : '🔊'}</div></div>`;
  }
  letterbox(v) { this.root.classList.toggle('cine', v); }
  skipHint(v) { let el = $('#skiphint', this.root); if (!el) { el = h('<div id="skiphint">Espacio · saltar cinemática</div>'); this.root.append(el); } el.style.display = v ? 'block' : 'none'; }
  fade(to, dur = 0.8) { const f = $('#fade', this.root); f.style.transition = `opacity ${dur}s`; f.style.opacity = to === 'black' ? 1 : 0; }
  centerText(big, small) { const c = $('#center', this.root); if (!big) { c.className = ''; return; } c.innerHTML = `<div class="big">${esc(big)}</div><div class="small">${esc(small || '')}</div>`; c.className = 'show'; }
  missionTitle(t, sub) { const m = $('#mtitle', this.root); m.innerHTML = `<div class="sub">${esc(sub || '')}</div><div class="t">${esc(t)}</div>`; m.className = 'show'; setTimeout(() => (m.className = ''), 3000); }
  missionComplete(title, r) {
    const m = $('#mtitle', this.root); m.innerHTML = `<div class="t ok">MISIÓN SUPERADA</div><div class="sub">${esc(title)}</div><div class="rw">+${r.money} € · +${r.xp} XP · Reputación con Gratrock</div>`;
    m.className = 'show done'; setTimeout(() => (m.className = ''), 4500);
  }
  docs(v) {
    this.docsOpen = v; if (!v) { this.closeOverlay(); return; }
    this.openOverlay(`<div class="docs"><div class="paper list"><h3>COMBOI 3 · GAVÀ — EVACUATS 03/12/2026</h3><ol>
      <li>Martí Puig, Joan — 54</li><li>Sánchez Ruiz, Carmen — 47</li><li>El Idrissi, Yasmina — 31</li><li><mark>Carpio Molina, Antonio — 49</mark></li><li><mark>Gil Ortega, Rosa — 46</mark></li><li>Ferrer Bosch, Pau — 12</li><li>Romero Vidal, Lucía — 68</li><li>…</li></ol>
      <p class="stamp">REVISAT · G.</p></div>
      <div class="paper photo"><div class="pic"><span></span><span></span><span class="kid"></span></div><p>Rambla, 2025. «Per l'Alex, que mai deixi de lluitar.»</p></div></div>
      <button class="btn" data-a="close">Guardar en la memoria (continuar)</button>`, { cls: 'docs-ov', onAction: (a) => a === 'close' && this.docs(false), modal: true });
  }
  note(text) { this.noteOpen = true; this.openOverlay(`<div class="docs"><div class="paper note"><p>${esc(text)}</p><p class="sig">— Mamá</p></div></div><button class="btn" data-a="close">Guardar la nota</button>`, { cls: 'docs-ov', modal: true, onAction: () => { this.noteOpen = false; this.closeOverlay(); this.g.input.lock(); } }); }
  photo() { this.openOverlay(`<div class="docs"><div class="paper photo big"><div class="pic"><span></span><span></span><span class="kid"></span></div><p>Rambla, 2025. Los tres.</p></div></div>`, { cls: 'docs-ov photo-ov', modal: true }); }
  alertBanner(title, text) { let el = $('#esalert', this.root); if (!el) { el = h('<div id="esalert"></div>'); this.root.append(el); } el.innerHTML = `<b>${esc(title)}</b><span>${esc(text)}</span>`; el.className = 'show'; clearTimeout(this.alertT); this.alertT = setTimeout(() => (el.className = ''), 2600); }
  whiteFlash(dur = 0.4) { const f = $('#fade', this.root); f.style.transition = 'none'; f.style.background = '#fff'; f.style.opacity = 0.95; requestAnimationFrame(() => { f.style.transition = `opacity ${dur * 3}s`; f.style.opacity = 0; setTimeout(() => (f.style.background = '#000'), dur * 3000 + 50); }); }
  choiceOpen(title, options) {
    this.openOverlay(`<div class="choice"><h2>${esc(title)}</h2>${options.map((o) => `<button class="btn big" data-a="${o.key}">${esc(o.label)}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</button>`).join('')}</div>`,
      { modal: true, onAction: (a) => this.onChoice && this.onChoice(a) });
  }
  choiceClose() { if (this.overlay?.modal) this.closeOverlay(); }
  // ---------- actualización por fotograma ----------
  update(dt) {
    const g = this.g, p = g.player;
    $('#money', this.root).textContent = `${g.prog.money} €`; $('#clock', this.root).textContent = g.time_.label() + (g.time_.isNight ? ' 🌙' : '');
    const z = zoneAt(p.pos[0], p.pos[2]), it = g.world.interiorAt(p.pos[0], p.pos[2]); $('#zone', this.root).textContent = it ? it.name : z.name;
    $('#hurt', this.root).style.opacity = Math.max(p.hurtFlash * 0.6, p.hp < p.maxHp * 0.25 ? 0.25 + Math.sin(g.time * 6) * 0.1 : 0);
    $('#crosshair', this.root).style.display = p.combatT > 0 ? 'block' : 'none';
    this.drawRadar();
    const now = performance.now();
  }
  drawRadar() {
    const g = this.g, c = this.radar, W = 220, R = 92, cx = W / 2, cy = W / 2, p = g.player, scale = 1.6;
    c.clearRect(0, 0, W, W);
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip(); c.fillStyle = '#18212a'; c.fillRect(0, 0, W, W);
    c.translate(cx, cy); c.rotate(-p.yaw); c.scale(scale / PX, scale / PX);
    c.drawImage(this.mapCanvas, -(p.pos[0] - BOUNDS.x0) * PX, -(p.pos[2] - BOUNDS.z0) * PX);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'color'; c.fillStyle = '#3d6f96'; c.fillRect(0, 0, W, W); // radar monocromo gris azulado
    c.globalCompositeOperation = 'source-over'; const vg = c.createRadialGradient(cx, cy, R * 0.55, cx, cy, R); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, W);
    c.restore();
    const toR = (x, z) => { const dx = (x - p.pos[0]) * scale, dz = (z - p.pos[2]) * scale, cs = Math.cos(-p.yaw), sn = Math.sin(-p.yaw); return [cx + dx * cs - dz * sn, cy + dx * sn + dz * cs]; };
    // actores
    for (const a of g.actorsNear(p.pos, 60)) {
      if (a.isPlayer || a.removed) continue; const [x, y] = toR(a.pos[0], a.pos[2]); if (Math.hypot(x - cx, y - cy) > R - 4) continue;
      c.fillStyle = a.kind === 'zombie' ? (a.state === 'dead' ? '#334' : '#7dff6a') : a.mode === 'fight' || a.state === 'ko' ? '#ff4a3a' : a.isNamed ? '#5ab0ff' : 'rgba(220,220,220,0.55)';
      c.beginPath(); c.arc(x, y, a.isNamed || a.kind === 'zombie' ? 3.4 : 2.4, 0, 7); c.fill();
    }
    // iconos fijos
    for (const [pos, ch, col] of [[POI.gymDoor, 'G', '#ff6b4a'], [POI.pakiDoor, '€', '#7fe07f'], [POI.casaDoor, 'H', '#7fd1ff'], [POI.station, 'R', '#ffd84a']]) {
      let [x, y] = toR(pos[0], pos[2]); const d = Math.hypot(x - cx, y - cy); if (d > R - 8) continue;
      c.fillStyle = '#111'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); c.fillStyle = col; c.font = 'bold 11px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, x, y + 0.5);
    }
    // objetivo
    const m = g.marker && g.director.resolve(g.marker.target);
    if (m) { let [x, y] = toR(m[0], m[2]); const d = Math.hypot(x - cx, y - cy); if (d > R - 7) { x = cx + (x - cx) / d * (R - 7); y = cy + (y - cy) / d * (R - 7); } c.fillStyle = '#ffd400'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.stroke(); }
    // jugador
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx, cy - 8); c.lineTo(cx + 6, cy + 6); c.lineTo(cx, cy + 3); c.lineTo(cx - 6, cy + 6); c.closePath(); c.fill();
    // anillos de salud (izquierda) y resistencia (derecha)
    c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.9)'; c.beginPath(); c.arc(cx, cy, R + 1, 0, 7); c.stroke();
    const ring = (from, to, frac, col) => { c.lineWidth = 8; c.strokeStyle = 'rgba(10,14,18,0.8)'; c.beginPath(); c.arc(cx, cy, R + 7, from, to); c.stroke(); c.lineWidth = 6; c.strokeStyle = col; c.beginPath(); c.arc(cx, cy, R + 7, to - (to - from) * clamp(frac, 0, 1), to); c.stroke(); };
    ring(Math.PI * 0.55, Math.PI * 1.45, p.hp / p.maxHp, p.hp < p.maxHp * 0.25 ? (Math.sin(performance.now() / 120) > 0 ? '#d23a2e' : '#7a1d18') : '#6fae4a');
    ring(-Math.PI * 0.45, Math.PI * 0.45, p.sta / p.maxSta, '#5a9fd6');
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = 'bold 11px Arial'; c.textAlign = 'center'; c.fillText('N', cx + Math.sin(-p.yaw) * (R - 10), cy - Math.cos(-p.yaw) * (R - 10) + 4);
  }
  renderMap() {
    const w = this.g.world, cv = document.createElement('canvas'); cv.width = (BOUNDS.x1 - BOUNDS.x0) * PX; cv.height = (BOUNDS.z1 - BOUNDS.z0) * PX;
    const c = cv.getContext('2d'); c.fillStyle = '#2a2c2e'; c.fillRect(0, 0, cv.width, cv.height);
    const R = (r) => [(r[0] - BOUNDS.x0) * PX, (r[1] - BOUNDS.z0) * PX, (r[2] - r[0]) * PX, (r[3] - r[1]) * PX];
    const col = { road: '#4a4c4f', block: '#77736c', plaza: '#a39a86', park: '#4f6a3c', interior: '#b98a4a', station: '#8c8f99', tracks: '#55433a', platform: '#9a9a9a', promenade: '#8f887a' };
    for (const k of ['road', 'promenade', 'block', 'plaza', 'park', 'platform', 'tracks', 'station', 'interior']) for (const s of w.mapShapes) if (s.kind === k) { c.fillStyle = col[k]; c.fillRect(...R(s.rect)); }
    return cv;
  }
  // ---------- capas modales ----------
  openOverlay(html, opts = {}) {
    const o = $('#overlay', this.root); o.innerHTML = `<div class="panel ${opts.cls || ''}">${html}</div>`; o.className = 'show'; this.overlay = opts;
    o.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b && opts.onAction) { this.g.audio.ui('click'); opts.onAction(b.dataset.a, b); } };
    this.g.input.unlock();
  }
  closeOverlay() { this.stopPadLive && this.stopPadLive(); const o = $('#overlay', this.root); o.className = ''; o.innerHTML = ''; const was = this.overlay; this.overlay = null; return was; }
  get overlayOpen() { return !!this.overlay; }

  mainMenu(hasSave) {
    this.show(false);
    this.openOverlay(`<div class="menu iv-menu"><div class="iv-side">${logoHTML()}
      <div class="items">
        ${hasSave ? '<button class="mi" data-a="continue">Continuar</button>' : ''}
        <button class="mi" data-a="new">Nueva partida</button>${hasSave ? '<button class="mi" data-a="prologue">Repetir prólogo</button>' : ''}<button class="mi" data-a="load">Cargar partida</button>
        <button class="mi" data-a="settings">Ajustes</button><button class="mi" data-a="credits">Créditos</button><button class="mi" data-a="quit">Salir</button>
      </div>${hintsHTML(this.g, [['move', 'Elegir'], ['ok', 'Aceptar']])}</div>
      <div class="foot">«En Gavà ya no manda la ley. Manda el que queda de pie».</div></div>`, { cls: 'main', onAction: (a) => this.g.menuAction(a) });
  }
  pauseMenu() {
    const g = this.g, p = g.player, z = zoneAt(p.pos[0], p.pos[2]), it = g.world.interiorAt(p.pos[0], p.pos[2]);
    this.openOverlay(`<div class="menu small iv-pause"><div class="iv-bar">${logoHTML('xs')}<div class="iv-crumb">Pausa</div>
      <div class="iv-info"><span>${esc(g.time_.label())}</span><span>${esc(it ? it.name : z.name)}</span><span class="iv-cash">${g.prog.money} €</span></div></div>
      <div class="items">
      <button class="mi" data-a="resume">Continuar</button><button class="mi" data-a="save">Guardar partida</button><button class="mi" data-a="load">Cargar partida</button>
      <button class="mi" data-a="missions">Misiones</button><button class="mi" data-a="map">Mapa</button><button class="mi" data-a="settings">Ajustes</button><button class="mi" data-a="quitMenu">Salir al menú principal</button></div>
      ${hintsHTML(g, [['move', 'Elegir'], ['ok', 'Aceptar'], ['back', 'Volver']])}</div>`,
      { cls: 'pause', onAction: (a) => this.g.menuAction(a) });
  }
  weaponHud(slot) {
    const s = slot || WSLOTS.find((x) => x.id === (this.g.player.weapon || 'fists')) || WSLOTS[0], el = $('#weapon', this.root);
    el.innerHTML = `${weaponIcon(s.id)}<span>${esc(s.name)}</span>`; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }
  // pantalla de carga (al empezar, cargar o repetir el prólogo)
  async loading(title = 'LEVANTANDO GAVÀ') {
    const holder = document.createElement('div'); holder.innerHTML = loaderHTML(title); const node = holder.firstElementChild; node.style.zIndex = 60;
    document.body.appendChild(node); const run = runLoader(node); await nextPaint();
    return { async done() { await run.finish(); node.classList.add('gone'); setTimeout(() => node.remove(), 550); } };
  }
  credits() {
    this.openOverlay(`<div class="credits"><h1>GVG 1</h1><h3>Grande Vida Gavà</h3><p class="by">by @bvilla</p>
      <p>Una reinterpretación ficticia de Gavà (Baix Llobregat). Todos los personajes, negocios y hechos son ficción.</p>
      <p>Motor 3D, iluminación, mapa, animación procedural, audio sintetizado y voces murmuradas hechos a mano para este proyecto, sin recursos externos.</p>
      <button class="btn" data-a="back">Volver</button></div>`, { onAction: () => this.g.backFromSub() });
  }
  async savesMenu(mode) {
    const list = await this.g.saves.list(); const fmt = (m) => { if (!m) return '<i>Vacía</i>'; if (m.corrupt) return '<i class="bad">Dañada</i>'; const d = new Date(m.savedAt); return `<b>${esc(m.mission || 'Exploración libre')}</b><br>${d.toLocaleDateString('es-ES')} ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · ${fmtTime(m.playtime)} jugado · Nivel ${m.level}${m.recoverable ? ' · <i>se recuperará la copia</i>' : ''}`; };
    const slots = mode === 'save' ? ['slot1', 'slot2', 'slot3'] : SLOTS;
    this.openOverlay(`<div class="saves"><h2>${mode === 'save' ? 'Guardar partida' : 'Cargar partida'}</h2>
      ${slots.map((s) => `<div class="slot ${list[s] ? '' : 'empty'}" data-a="${s}">${list[s]?.thumb ? `<img src="${list[s].thumb}">` : '<div class="noimg"></div>'}<div><div class="sn">${SLOT_NAMES[s]}</div><div class="smeta">${fmt(list[s])}</div></div></div>`).join('')}
      <button class="btn" data-a="back">Volver</button></div>`, { onAction: (a) => (a === 'back' ? this.g.backFromSub() : this.g.slotAction(mode, a, list[a])) });
  }
  padSettings() {
    const inp = this.g.input, c = inp.cfg;
    const rows = Object.keys(PAD_LABELS).map((k) => `<div class="bind"><span>${PAD_LABELS[k]}</span><button class="btn sm" data-a="padBtn:${k}">Botón ${c.btn[k]}</button></div>`).join('');
    this.openOverlay(`<div class="settings"><h2>Configurar mando</h2>
      <p class="note" id="padStatus">Buscando mando… pulsa cualquier botón del mando.</p>
      <div class="cols"><div><h4>Botones</h4><div class="binds">${rows}</div></div>
      <div><h4>Sticks y ajustes</h4>
        <div class="bind"><span>Stick izq. (X, Y)</span><b>ejes ${c.axes.lx}, ${c.axes.ly}</b></div><div class="bind"><span>Stick der. (X, Y)</span><b>ejes ${c.axes.rx}, ${c.axes.ry}</b></div>
        <button class="btn sm" data-a="padAxes">Detectar sticks</button>
        <label class="row"><span>Zona muerta</span><input type="range" data-pk="dead" min="0.05" max="0.5" step="0.01" value="${c.dead}"><b class="v">${c.dead}</b></label>
        <label class="row"><span>Sensibilidad de la cámara</span><input type="range" data-pk="sens" min="0.3" max="3" step="0.05" value="${c.sens}"><b class="v">${c.sens}</b></label>
        <label class="row"><span>Invertir eje Y</span><input type="checkbox" data-pk="invertY" ${c.invertY ? 'checked' : ''}></label>
        <h4>Prueba en vivo</h4><div id="padLive" class="note">—</div>
        <button class="btn sm" data-a="padReset">Restablecer mando</button></div></div>
      <button class="btn" data-a="padBack">Volver</button></div>`, { cls: 'padcfg', onAction: (a, el) => { this.stopPadLive(); this.g.settingsAction(a, el); } });
    $('#overlay', this.root).oninput = (e) => { const k = e.target.dataset.pk; if (!k) return; const v = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; inp.cfg[k] = v; this.g.settings.pad = JSON.parse(JSON.stringify(inp.cfg)); this.g.saves.saveSettings(this.g.settings); const b = e.target.parentElement.querySelector('.v'); if (b) b.textContent = e.target.value; };
    this.stopPadLive(); this.padLive = setInterval(() => {
      const P = inp.pad, st = document.getElementById('padStatus'), lv = document.getElementById('padLive'); if (!st || !lv) return this.stopPadLive();
      if (!inp.padListen && !inp.padListenAxis) st.textContent = P.connected ? `Mando detectado: ${P.id.slice(0, 60)}${P.mapping === 'standard' ? ' (estándar)' : ' (no estándar: asigna los botones si no responde bien)'}` : 'No se detecta ningún mando. Pulsa un botón del mando; si sigue sin aparecer, reconéctalo por Bluetooth.';
      const on = P.buttons.map((b, i) => b ? i : -1).filter((i) => i >= 0);
      lv.textContent = `Botones pulsados: ${on.length ? on.join(', ') : '—'} · Stick izq: ${P.axes[0].toFixed(2)}, ${P.axes[1].toFixed(2)} · Stick der: ${P.axes[2].toFixed(2)}, ${P.axes[3].toFixed(2)}`;
    }, 120);
  }
  stopPadLive() { if (this.padLive) { clearInterval(this.padLive); this.padLive = null; } }
  padPrompt(msg) { const st = document.getElementById('padStatus'); if (st) st.innerHTML = `<b style="color:#ffcc33">${msg}</b> <button class="btn sm" data-a="padCancel">Cancelar</button>`; }
  settings() {
    const s = this.g.settings, b = this.g.input.bindings;
    this.openOverlay(`<div class="settings"><h2>Ajustes</h2><div class="cols">
      <div><h4>Gráficos</h4>
        ${sel('quality', 'Calidad', [['low', 'Baja'], ['medium', 'Media'], ['high', 'Alta'], ['ultra', 'Ultra']], s.quality)}
        ${sel('shadows', 'Sombras', [['0', 'Desactivadas'], ['1024', 'Bajas'], ['2048', 'Altas'], ['4096', 'Ultra']], String(s.shadows))}
        ${rng_('renderScale', 'Escala de render', 0.5, 1, 0.05, s.renderScale)}${rng_('drawDistance', 'Distancia de dibujado', 120, 320, 10, s.drawDistance)}
        <label class="row"><span>Pantalla completa</span><button class="btn sm" data-a="fullscreen">Alternar</button></label>
        <label class="row"><span>Mostrar FPS</span><input type="checkbox" data-k="showFps" ${s.showFps ? 'checked' : ''}></label>
        <h4>Audio</h4>${rng_('vol_master', 'General', 0, 1, 0.05, s.vol_master)}${rng_('vol_music', 'Música', 0, 1, 0.05, s.vol_music)}${rng_('vol_sfx', 'Efectos', 0, 1, 0.05, s.vol_sfx)}${rng_('vol_voice', 'Voces', 0, 1, 0.05, s.vol_voice)}
      </div>
      <div><h4>Controles</h4>${rng_('sensitivity', 'Sensibilidad del ratón', 0.2, 3, 0.05, s.sensitivity)}
        <label class="row"><span>Invertir eje Y</span><input type="checkbox" data-k="invertY" ${s.invertY ? 'checked' : ''}></label>
        <div class="binds">${Object.keys(ACTION_LABELS).map((k) => `<div class="bind"><span>${ACTION_LABELS[k]}</span><button class="btn sm" data-a="bind:${k}">${esc(this.g.input.keyName(b[k]))}</button></div>`).join('')}
        <div class="bind"><span>Golpe izquierdo / derecho</span><span class="k">Clic izq. / Clic der.</span></div><div class="bind"><span>Gancho / Uppercut</span><span class="k">A·D + clic / Ctrl·C + clic</span></div></div>
        <button class="btn sm" data-a="padSettings">🎮 Configurar mando</button> <button class="btn sm" data-a="resetBinds">Restablecer controles</button><p class="note">¿Tu mando no responde bien? Pulsa «Configurar mando» y asigna cada botón.</p></div></div>
      <button class="btn" data-a="back">Volver</button></div>`, { onAction: (a, el) => this.g.settingsAction(a, el) });
    $('#overlay', this.root).oninput = (e) => { const k = e.target.dataset.k; if (k) this.g.setSetting(k, e.target.type === 'checkbox' ? e.target.checked : e.target.tagName === 'SELECT' ? e.target.value : +e.target.value); const v = e.target.parentElement.querySelector('.v'); if (v) v.textContent = e.target.value; };
  }
  inventory() {
    const g = this.g, inv = g.prog.inventory;
    this.openOverlay(`<div class="inv"><h2>Inventario <small>${g.prog.money} €</small></h2><div class="grid">
      ${Object.keys(inv).map((k) => `<div class="item"><div class="ic">${ICON[k] || '📦'}</div><b>${esc(ITEMS[k].name)} ×${inv[k]}</b><small>${esc(ITEMS[k].desc)}</small>${ITEMS[k].key ? '<span class="tag">Objeto clave</span>' : `<button class="btn sm" data-a="use:${k}">Usar</button>`}</div>`).join('') || '<p>No llevas nada.</p>'}
      </div><button class="btn" data-a="back">Cerrar (Tab)</button></div>`, { onAction: (a) => { if (a.startsWith('use:')) { g.prog.use(a.slice(4)); this.inventory(); } else g.closeMenus(); } });
  }
  shop(title, items) {
    const g = this.g;
    this.openOverlay(`<div class="inv"><h2>${esc(title)} <small>${g.prog.money} €</small></h2><div class="grid">
      ${items.map((k) => `<div class="item"><div class="ic">${ICON[k] || '📦'}</div><b>${esc(ITEMS[k].name)}</b><small>${esc(ITEMS[k].desc)}</small><button class="btn sm" data-a="buy:${k}">Comprar · ${g.prog.price(ITEMS[k].price)} €</button></div>`).join('')}
      </div><button class="btn" data-a="back">Salir</button></div>`, { onAction: (a) => { if (a.startsWith('buy:')) { const k = a.slice(4), p = g.prog.price(ITEMS[k].price); if (g.prog.money >= p) { g.prog.addMoney(-p); g.prog.give(k); } else this.flash('No te llega el dinero', 'bad'); this.shop(title, items); } else g.closeMenus(); } });
  }
  wardrobe(buy) {
    const g = this.g;
    this.openOverlay(`<div class="inv"><h2>${buy ? 'Puesto de ropa' : 'Armario'} <small>${g.prog.money} €</small></h2><div class="grid">
      ${OUTFITS.map((o) => { const own = g.prog.outfits.has(o.id), cur = g.prog.outfit === o.id; return `<div class="item"><div class="sw" style="background:rgb(${o.color.map((c) => Math.round(c * 255)).join(',')})"></div><b>${esc(o.name)}</b>${cur ? '<span class="tag">Puesta</span>' : own ? `<button class="btn sm" data-a="wear:${o.id}">Ponérsela</button>` : buy ? `<button class="btn sm" data-a="buy:${o.id}">Comprar · ${g.prog.price(o.price)} €</button>` : '<small>No la tienes</small>'}</div>`; }).join('')}
      </div><button class="btn" data-a="back">Salir</button></div>`, { onAction: (a) => {
      const [k, id] = a.split(':'); const o = OUTFITS.find((x) => x.id === id);
      if (k === 'buy') { const p = g.prog.price(o.price); if (g.prog.money >= p) { g.prog.addMoney(-p); g.prog.outfits.add(id); g.wearOutfit(id); } else this.flash('No te llega el dinero', 'bad'); this.wardrobe(buy); }
      else if (k === 'wear') { g.wearOutfit(id); this.wardrobe(buy); } else g.closeMenus();
    } });
  }
  stats() {
    const g = this.g, P = g.prog, pl = g.player;
    this.openOverlay(`<div class="stats"><h2>Salex <small>Alex Carpio · 21 años · Nivel ${P.level}</small></h2>
      <div class="xpbar"><div style="width:${(P.xp / P.need()) * 100}%"></div><span>${P.xp} / ${P.need()} XP</span></div>
      <div class="cols"><div><h4>Atributos <small>${P.points} puntos</small></h4>
      ${Object.keys(ATTRS).map((k) => `<div class="attr"><span>${k[0].toUpperCase() + k.slice(1)}<small>${ATTRS[k]}</small></span><div class="pips">${'<i class="on"></i>'.repeat(P.attr[k])}${'<i></i>'.repeat(10 - P.attr[k])}</div><button class="btn sm" data-a="raise:${k}" ${P.points ? '' : 'disabled'}>+</button></div>`).join('')}
      <div class="attr"><span>Reputación<small>Cómo te ve la calle</small></span><div class="rep">${Math.round(g.state.reputation)}</div></div>
      <h4>Relaciones</h4>${Object.entries(g.state.rel).map(([k, v]) => `<div class="attr"><span>${esc(FACTION[k] || k)}</span><div class="relbar"><div style="left:50%;width:${Math.abs(v) / 2}%;${v < 0 ? 'transform:translateX(-100%);background:#ff5a4a' : ''}"></div></div><b>${v}</b></div>`).join('')}
      </div><div><h4>Habilidades <small>${P.skillPoints} puntos</small></h4>
      ${SKILLS.map((s) => { const has = P.has(s.id), can = !has && P.skillPoints >= s.cost && (!s.req || P.has(s.req)); return `<div class="skill ${has ? 'has' : can ? 'can' : ''}"><b>${esc(s.name)}</b> <small>(${s.cost} pt${s.req ? ` · requiere ${esc(SKILLS.find((x) => x.id === s.req).name)}` : ''})</small><p>${esc(s.desc)}</p>${has ? '<span class="tag">Aprendida</span>' : `<button class="btn sm" data-a="learn:${s.id}" ${can ? '' : 'disabled'}>Aprender</button>`}</div>`; }).join('')}
      <h4>Estado</h4><p>Salud ${Math.round(pl.hp)}/${pl.maxHp} · Resistencia ${Math.round(pl.sta)}/${pl.maxSta}</p></div></div>
      <button class="btn" data-a="back">Cerrar (K)</button></div>`, { onAction: (a) => { const [k, id] = a.split(':'); if (k === 'raise') { P.raise(id); this.stats(); } else if (k === 'learn') { P.learn(id); this.stats(); } else g.closeMenus(); } });
  }
  missions() {
    const g = this.g, m = g.missions, act = m.active ? MISSIONS[m.active.id] : null;
    const dec = g.decisions, DEC = { entregar: 'Entregaste todos los documentos a Gratrock.', foto: 'Te guardaste la fotografía familiar.', mentir: 'Mentiste a Gratrock sobre la mercancía.', gollais: 'Escuchaste a Gollais.' };
    this.openOverlay(`<div class="missions"><h2>Misiones</h2>
      ${act ? `<div class="mis active"><b>${esc(act.title)}</b><p>${esc(act.desc)}</p><p class="obj">▶ ${esc(this.currentObjective || '…')}</p></div>` : '<div class="mis"><p>Sin misión activa. Explora Gavà: alguien te llamará.</p></div>'}
      <h4>Completadas</h4>${ORDER.filter((id) => m.done.has(id)).map((id) => `<div class="mis done"><b>✔ ${esc(MISSIONS[id].title)}</b><p>${esc(MISSIONS[id].desc)}</p></div>`).join('') || '<p>Ninguna todavía.</p>'}
      ${dec.m2_mercancia ? `<h4>Decisiones</h4><p>${esc(DEC[dec.m2_mercancia])}${dec.m2_phone ? ` ${dec.m2_phone === 'answer' ? 'Contestaste' : 'Ignoraste'} la llamada de Gratrock.` : ''}</p>` : ''}
      <h4>Próximamente</h4>${UPCOMING.map(([t, d], i) => `<div class="mis locked"><b>${i + 3}. ${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}
      <button class="btn" data-a="back">Cerrar (J)</button></div>`, { onAction: () => g.closeMenus() });
  }
  map() {
    const g = this.g;
    this.openOverlay(`<div class="bigmap"><h2>Gavà <small>Reinterpretación ficticia · ${this.g.era === '2032' ? '2032' : '2026'}</small></h2><canvas width="960" height="1100"></canvas><div class="legend"><span class="lg y">● Objetivo</span><span class="lg">G Gimnasio</span><span class="lg">€ El Paki</span><span class="lg">H Casa</span><span class="lg">R Estació</span></div><button class="btn" data-a="back">Cerrar (M)</button></div>`, { cls: 'mapov', onAction: () => g.closeMenus() });
    const cv = $('.bigmap canvas', this.root), c = cv.getContext('2d'), k = Math.min(cv.width / this.mapCanvas.width, cv.height / this.mapCanvas.height);
    c.fillStyle = '#16181a'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(this.mapCanvas, 0, 0, this.mapCanvas.width * k, this.mapCanvas.height * k);
    const T = (x, z) => [(x - BOUNDS.x0) * PX * k, (z - BOUNDS.z0) * PX * k];
    c.font = 'bold 15px Arial'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,0.75)';
    for (const z of ZONES) { if (z.id === 'centro') continue; const [x, y] = T((z.rect[0] + z.rect[2]) / 2, (z.rect[1] + z.rect[3]) / 2); c.fillText(z.name.toUpperCase(), x, y); }
    c.font = '12px Arial'; c.fillStyle = '#fff';
    for (const [p, t] of [[POI.gymDoor, 'G · Gimnàs Gratrock'], [POI.pakiDoor, '€ · El Paki'], [POI.casaDoor, 'H · Casa de Salex'], [POI.station, 'R · Estació'], [POI.placaCat, 'Plaça de Catalunya'], [POI.balmes, 'Pl. Jaume Balmes · Ajuntament'], [[-138, 0, -70], 'Torre Lluc'], [[0, 0, 160], 'GAVÀ MAR (cerrado)']]) { const [x, y] = T(p[0], p[2]); c.fillText(t, x, y); }
    const m = g.marker && g.director.resolve(g.marker.target); if (m) { const [x, y] = T(m[0], m[2]); c.fillStyle = '#ffd400'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
    const [px, py] = T(g.player.pos[0], g.player.pos[2]); c.save(); c.translate(px, py); c.rotate(g.player.yaw); c.fillStyle = '#7fd1ff'; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 8); c.lineTo(0, 4); c.lineTo(-8, 8); c.fill(); c.restore();
  }
  defeated(text) { this.openOverlay(`<div class="dead"><div class="t">K.O.</div><p>${esc(text)}</p><button class="btn" data-a="retry">Levantarse</button></div>`, { cls: 'deadov', modal: true, onAction: () => this.g.respawn() }); }
}
const ICON = { agua: '💧', refresco: '🥤', barrita: '🍫', bocadillo: '🥖', vendas: '🩹', foto: '🖼️', documentos: '📄' };
const FACTION = { gratrock: 'Gratrock', vecinos: 'Vecinos de Gavà', gollais: 'Gente de Gollais', contrabandistas: 'Contrabandistas de Barnasud' };
function sel(k, label, opts, v) { return `<label class="row"><span>${label}</span><select data-k="${k}">${opts.map(([a, b]) => `<option value="${a}" ${String(v) === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`; }
function rng_(k, label, min, max, step, v) { return `<label class="row"><span>${label}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><b class="v">${v}</b></label>`; }
export function fmtTime(s = 0) { const m = Math.floor(s / 60), hh = Math.floor(m / 60); return hh ? `${hh} h ${m % 60} min` : `${m} min`; }
