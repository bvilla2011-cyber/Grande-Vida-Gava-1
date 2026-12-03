// Genera docs/VOCES.md con cada frase, personaje, emoción y nombre exacto del archivo de voz.
// Uso: node tools/gen-voices.mjs
import { writeFileSync } from 'node:fs';
import { M1, M2, P0, GRATROCK_IDLE, SHOP_LINES, SPEAKERS } from '../src/data/dialogues.js';
import { CIVILIAN_BARKS, SALEX_BARKS, barkId } from '../src/data/barks.js';

const rows = [];
const add = (ctx, l) => rows.push({ who: l.who, id: l.id, text: l.text, emo: l.emo, ctx });
const P0_NAMES = { wake: 'Despertar', kitchen: 'Cocina', tv: 'Noticias', tvMom: 'Noticias (mamá)', bye: 'Despedida', call: 'Llamada de Joel', argue: 'Discusión en la calle', sky: 'El avión', stranger: 'Desconocido', afterCrash: 'Tras el impacto', callMom: 'Llamada a mamá', infected: 'Primer infectado', home: 'Casa vacía', tvAlert: 'Alerta en la tele', wait: 'El convoy', momCall: 'Última llamada', gratrock: 'Gratrock', ending: 'Final' };
for (const [k, list] of Object.entries(P0)) if (Array.isArray(list)) list.forEach((l) => l && l.id && add(`Prólogo · ${P0_NAMES[k] || k}`, l));
const scenes = { 'M1 · Llamada': M1.call, 'M1 · Despertar': M1.wake, 'M1 · Gimnasio': M1.gym, 'M1 · El Paki': M1.potri, 'M1 · Dependiente': M1.shopkeeper, 'M1 · Potri derrotado': M1.potriDown, 'M1 · Informe': M1.report,
  'M2 · Llamada': M2.call, 'M2 · Camino 1': M2.road1, 'M2 · Camino 2': M2.road2, 'M2 · Infectados': M2.zombies, 'M2 · Voz de Gollais': M2.gollaisCall, 'M2 · Encuentro': M2.encounter,
  'M2 · Pullas de Gollais (pelea)': M2.gollaisTaunts, 'M2 · Pullas de Salex (pelea)': M2.salexTaunts, 'M2 · La caja': M2.box, 'M2 · Revelación': M2.reveal, 'M2 · Contestar a Gratrock': M2.answer, 'M2 · Ignorar a Gratrock': M2.ignore, 'M2 · Escuchar a Gollais': M2.listen, 'M2 · Final': M2.outro,
  'Gratrock en exploración (base)': GRATROCK_IDLE.base, 'Gratrock (confía)': GRATROCK_IDLE.trust, 'Gratrock (desconfía)': GRATROCK_IDLE.doubt, 'Dependiente · saludo': SHOP_LINES.hello, 'Dependiente · despedida': SHOP_LINES.bye };
for (const [ctx, list] of Object.entries(scenes)) list.forEach((l) => add(ctx, l));
const EMO_SALEX = { walk: 'irónico, para sí mismo', tired: 'jadeando', zombie: 'hastiado', afterFight: 'seco', rain: 'resignado', home: 'aliviado' };
for (const [g, arr] of Object.entries(SALEX_BARKS)) arr.forEach((t, i) => rows.push({ who: 'salex', id: barkId(g, i), text: t, emo: EMO_SALEX[g], ctx: `Comentario espontáneo · ${g}` }));
const EMO_CIV = { panicLines: 'pánico', morning: 'cotidiano, tranquilo', phoneNews: 'preocupado, comentando', skyLook: 'incrédulo, mirando al cielo',  hit: 'indignado', hitAgain: 'furioso', angry: 'amenazante', flee: 'asustado', help: 'pidiendo ayuda a gritos', defend: 'protector', watch: 'espectador, animado', noise: 'susurro enfadado', zombie: 'pánico', idle: 'charla de barrio', greet: 'saludo', fear: 'en voz baja, con miedo', recovered: 'aturdido' };
for (const [g, arr] of Object.entries(CIVILIAN_BARKS)) arr.forEach((t, i) => rows.push({ who: 'civilians', id: barkId(g, i), text: t, emo: EMO_CIV[g], ctx: `Vecinos · ${g}` }));

const byWho = {}; for (const r of rows) (byWho[r.who] ||= []).push(r);
let md = `# Guion de voces — GVG 1: Grande Vida Gavà\n\nGenerado automáticamente con \`node tools/gen-voices.mjs\`. ${rows.length} frases.\n\n` +
`Mientras no exista el archivo, el juego reproduce un **murmullo sintetizado distinto para cada personaje** (tono, ritmo, timbre y formantes propios; cada vecino tiene el suyo).\n\n` +
`## Cómo añadir una voz\n\n1. Graba o genera el audio (MP3, mono, 44,1 kHz, sin silencios largos al principio).\n2. Guárdalo con el **nombre exacto** de la tabla en \`assets/audio/voices/<personaje>/\`.\n3. Añade la ruta relativa a \`assets/audio/voices/manifest.json\`, por ejemplo:\n\n\`\`\`json\n{ "files": ["salex/m1_call_01.mp3"], "durations": { "salex/m1_call_01.mp3": 1.2 } }\n\`\`\`\n\nEl juego solo intenta cargar los archivos que aparecen en el manifiesto, así no hay errores 404 en consola. La duración (segundos) sirve para que el subtítulo y el diálogo esperen justo lo que dura el audio.\n\n` +
`Las frases de vecinos (\`civilians/\`) se comparten entre todos los civiles; si quieres variedad, más adelante se pueden duplicar por voz (hombre/mujer/mayor).\n\n`;
for (const [who, list] of Object.entries(byWho)) {
  md += `## ${SPEAKERS[who]?.name || (who === 'civilians' ? 'Vecinos (civiles)' : who)} — \`assets/audio/voices/${who}/\`\n\n| Archivo | Frase | Emoción | Contexto |\n|---|---|---|---|\n`;
  for (const r of list) md += `| \`${r.id}.mp3\` | ${r.text.replace(/\|/g, '\\|')} | ${r.emo || ''} | ${r.ctx} |\n`;
  md += '\n';
}
writeFileSync(new URL('../docs/VOCES.md', import.meta.url), md);
console.log(`docs/VOCES.md: ${rows.length} frases`);
