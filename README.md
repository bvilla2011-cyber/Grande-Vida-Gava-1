# BOXING — Las calles de Gavà

> «En Gavà ya no manda la ley. Manda el que queda de pie».

RPG de boxeo en primera persona y mundo abierto, ambientado en una reinterpretación ficticia y postapocalíptica de Gavà (Baix Llobregat) en 2037. Hecho con JavaScript y WebGL2 **sin dependencias**: el motor 3D, las texturas, la animación, el audio y las voces se generan por código.

**by @bvilla**

## Cómo jugar

El juego usa módulos de JavaScript, así que necesita un servidor local (abrir `index.html` con doble clic no funciona).

```bash
# Opción 1 · Python (ya viene en macOS y Linux)
python3 -m http.server 8080
# Opción 2 · Node
npx http-server -c-1 -p 8080
```

Abre <http://localhost:8080> en Chrome, Edge o Firefox actualizados. En Windows puedes hacer doble clic en `jugar.bat` (usa Python).

Requisitos: navegador con WebGL2 y una gráfica dedicada o integrada reciente. Si va lento: Ajustes → Calidad «Media» o «Baja».

## Controles

| Tecla | Acción |
|---|---|
| WASD | Moverse |
| Ratón | Mirar |
| Clic izquierdo / derecho | Golpe izquierdo (jab) / derecho (directo) |
| A o D + clic | Gancho |
| Ctrl o C + clic | Uppercut (Ctrl alterna agacharse) |
| R (mantener) | Guardia |
| Q / E | Esquiva izquierda / derecha (y contraataque) |
| V | Empujón |
| Espacio · Shift | Saltar · Correr |
| F | Interactuar |
| Tab · M · J · K | Inventario · Mapa · Misiones · Personaje y habilidades |
| Esc · F5 | Pausa · Guardado rápido (fuera de misión) |

Todos los controles se pueden reasignar en Ajustes. Mando compatible (LB/RB golpes, LT guardia, RT correr, A saltar, B esquivar, X interactuar). Si el navegador no deja capturar el ratón, mantén pulsado y arrastra para mirar, o usa las flechas.

## Qué incluye esta primera versión

- **Menú principal** con Gavà al atardecer y Salex de espaldas, ajustes gráficos/audio/controles, carga y créditos.
- **Mapa** con la Rambla de Pompeu Fabra de norte a sur, Plaça de Catalunya, Plaça de Jaume Balmes con el Ajuntament, Torre Lluc, Carrer Major, Parc del Mil·lenni, la estación con andenes y un tren oxidado, y accesos cortados hacia Can Tintorer, Barnasud, Castelldefels, Viladecans y Gavà Mar.
- **Interiores**: casa de Salex (sofá para dormir/guardar, armario), Gimnàs Gratrock (ring, sacos para entrenar), El Paki (tienda), Bar La Rambla y el vestíbulo de la estación.
- **Iluminación**: sol y luna con sombras, cielo dinámico con nubes y estrellas, niebla atmosférica, farolas (algunas rotas), barriles de fuego, ventanas que se encienden de noche, lluvia y tonemapping cinematográfico.
- **Combate en primera persona**: brazos y vendas visibles, jab, directo, gancho, uppercut, empujón, guardia, esquivas, contraataques, combos, fatiga, aturdimiento, derribos con caída tipo ragdoll y K.O.
- **NPC autónomos**: ~80 vecinos persistentes que se sientan en bancos y terrazas, juegan al dominó, fuman, charlan, discuten, compran, entrenan y pasean. Reaccionan según su personalidad (huyen, se encaran, piden ayuda, defienden a sus amigos, miran y comentan la pelea) y recuerdan las agresiones.
- **Infectados**: errantes, corredores, grandullones y dormidos. Más de noche. Persiguen también a los NPC.
- **Misiones 1 y 2 completas** con cinemáticas, llamadas, diálogos, tutorial de combate, la caja con los documentos y la primera decisión narrativa (se guarda para siempre).
- **Progresión**: XP y niveles, 6 atributos, árbol de 8 habilidades, dinero, inventario, comida y bebida, ropa, entrenamiento, reputación y relaciones con facciones.
- **Guardado** en IndexedDB: 3 ranuras, autoguardado por etapa, guardado rápido, miniatura, fecha y tiempo jugado, y copia de seguridad automática si un guardado se daña.
- **Voces**: todos los diálogos tienen subtítulos y un murmullo sintetizado diferente para cada personaje (y para cada vecino). Las voces reales se añaden sin tocar código: ver [`docs/VOCES.md`](docs/VOCES.md).

## Estructura

```
index.html · css/style.css
src/
  main.js                 arranque
  engine/                 motor propio: renderer WebGL2, geometría, texturas procedurales, entrada, audio
  world/                  mapa de Gavà (mapData.js = trazado), construcción, navegación A*, ciclo día/noche
  actors/                 personajes estilo Mii con esqueleto y animación procedural, NPC, zombis, población
  game/                   núcleo, jugador, combate, misiones, director de escenas, progresión, guardado, efectos
  data/                   diálogos, frases ambientales, misiones (todo editable sin tocar el motor)
  ui/                     HUD, minimapa, menús
assets/audio/             carpetas para voces y sonidos (voices/manifest.json)
docs/VOCES.md             guion de doblaje generado (node tools/gen-voices.mjs)
```

## Ampliar el juego

- **Nueva misión**: añade sus diálogos en `src/data/dialogues.js`, su objeto en `src/data/missions.js` (etapas asíncronas con `D.objective`, `D.lines`, `D.fight`, `D.choice`…) y su id en `ORDER`. Cada etapa terminada crea un punto de control.
- **Nuevas calles o zonas**: `src/world/mapData.js` define calles, manzanas, interiores y puntos de interés; `world.js` construye cada tipo de manzana. Gavà Mar, Barnasud y Can Tintorer están cerradas con barricadas listas para abrirse.
- **Nuevos personajes**: aspecto en `src/actors/looks.js`, voz murmurada en `VOICE_PROFILES` (`src/engine/audio.js`), colocación en `NAMED` (`src/actors/population.js`).
- **Voces reales**: genera `docs/VOCES.md`, graba con esos nombres y lístalos en `assets/audio/voices/manifest.json`.

## Notas

- El mapa es una reinterpretación ficticia hecha a partir de referencias cartográficas públicas; no usa modelos ni texturas de Google Maps. Personajes y negocios son ficción.
- Probado en Chromium (WebGL2 por software): menú, intro, las dos misiones de principio a fin, peleas, infectados de noche, reacciones de NPC y guardado tras recargar la página, sin errores en consola. El objetivo de 60 FPS depende de la gráfica; el FPS se puede mostrar en Ajustes.
