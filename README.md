# GVG 1 — Grande Vida Gavà

> «En Gavà ya no manda la ley. Manda el que queda de pie».

RPG de boxeo en primera persona y mundo abierto, ambientado en una reinterpretación ficticia de Gavà (Baix Llobregat): el colapso empieza el **3 de diciembre de 2026** y la campaña transcurre en **2032**, seis años después. Hecho con JavaScript y WebGL2 **sin dependencias**: el motor 3D, las texturas, la animación, el audio y las voces se generan por código.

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
| T (mantener o tocar) | Rueda de armas: apunta con el ratón y suelta (o clic) para equipar; 1-8 elige directo |
| Esc · F5 | Pausa · Guardado rápido (fuera de misión) |

Todos los controles de teclado se pueden reasignar en Ajustes. Si el navegador no deja capturar el ratón, mantén pulsado y arrastra para mirar, o usa las flechas.

### Mando (Xbox, PlayStation o compatible; también en móvil/tablet por Bluetooth)

| Botón | Acción |
|---|---|
| Stick izq. · Stick der. | Moverse · Mirar |
| RB / R1 · LB / L1 | Directo · Jab |
| Stick izq. a un lado + RB/LB | Gancho |
| Y / Triángulo | Uppercut |
| LT / L2 (mantener) · RT / R2 | Guardia · Correr |
| B / Círculo (+ stick a la izquierda) | Esquivar derecha (izquierda) |
| A / Cruz · X / Cuadrado | Saltar y pasar diálogos/cinemáticas · Interactuar |
| Cruceta ← · → | Empujón · Personaje |
| Cruceta ↑ · ↓ | Inventario · Misiones |
| Start · Select | Pausa · Mapa |
| L3 (mantener) | Rueda de armas |
| R3 | Agacharse |

En menús: cruceta o stick para moverte, A para aceptar, B para volver.

Si tu mando no responde bien (algunos Bluetooth no son «estándar»): Ajustes → Controles → **Configurar mando**. Ahí ves en vivo qué botones y sticks detecta el navegador, puedes asignar cada acción pulsando el botón que quieras, detectar los sticks, y ajustar zona muerta, sensibilidad e inversión del eje Y. Pulsa un botón del mando para que el navegador lo detecte.

## Línea temporal y épocas

| Época | Cuándo | Cómo se ve |
|---|---|---|
| `2026` | Prólogo, antes del avión | Ciudad viva: tráfico con frenada, autobús, taxis, policía y ambulancias, estudiantes hacia el instituto, gente paseando perros, tiendas abiertas, obras en lugar de barricadas. Gradación cálida. |
| `2026b` | Prólogo, tras el impacto | La misma ciudad con el avión estrellado, fuego, columna de humo, alarmas, coches parados y vecinos en pánico. |
| `2032` | Campaña (misiones 1 y 2) | Gavà abandonada: persianas bajadas, pintadas, barricadas, coches calcinados, restos oxidados del avión, tren abandonado, campamentos. Gradación gris verdosa. |

El mundo se reconstruye por época (`game.setEra('2026' | '2026b' | '2032')`): mismas calles y edificios, distinto estado.

## Prólogo · «El último día normal»

Se juega al empezar una partida nueva (12–18 min). Alex tiene 15 años:

1. **Despertar** (07:12): alarma, el móvil, la mochila, las noticias en la tele, el desayuno y mamá.
2. **Camino al instituto**: llamada de Joel, ambulancia y policía, una persiana que no se abre, una discusión, la alerta ES-Alert.
3. **El avión**: pasa bajo y echando humo sobre la Rambla; el sonido del impacto llega con retraso según la distancia (velocidad del sonido), luego el temblor, los cristales, el polvo, las alarmas. Alex cae: pitido, visión borrosa y un desconocido le ayuda.
4. **Caos y primer infectado**: la llamada a mamá no entra; un hombre inmóvil en mitad de la calle y una mujer que se acerca a ayudarle.
5. **Demasiado tarde**: la casa vacía, la nota de mamá y la foto familiar.
6. **La evacuación**: el convoy sale de la estación sin él; la última llamada de mamá se corta.
7. **Gratrock**: «Vente conmigo». Plano de la columna de humo sobre Gavà, fundido a negro y el diálogo final.
8. **2032**: título GVG 1, montaje de los mismos lugares seis años después, «GAVÀ, 2032 · SEIS AÑOS DESPUÉS» y enlaza con la Misión 1.

Cada escena es un punto de control con autoguardado. **Repetir prólogo** (menú principal) lo juega en una ranura aparte (`prologo`): no toca las partidas de la campaña y, al terminar, vuelve al menú.

## Dirección de arte

- Estilo low-poly tipo GTA de la época de PS2, modernizado con iluminación (sombras, tonemapping ACES, niebla, gradación de color por época).
- Personajes con proporciones humanas, cara pintada (ojos, cejas, lunares, barba de pocos días), nariz y orejas, pelo con textura, manos con dedos y puño, zapatillas con suela y ropa con textura propia.
- **Salex**: Alex con 15 años (2026, mochila y sudadera) y con 21 (2032, vendas, bandolera, cicatrices).
- **Gratrock**: basado en la foto de referencia (cara alargada, pelo negro rizado arriba, cejas pobladas, lunares, sin barba); adulto en 2026 y más envejecido en 2032, estética drill británica.
- **Potri**, **Gollais**, la madre y el dependiente con aspecto propio; **más de 60 combinaciones de vecinos** por rol (estudiante, trabajador, jubilado, repartidor, policía, deportista…) y época; **bandas por color** (Gratrock negro/gris, Gollais negro/azul, contrabandistas oliva/marrón, Barnasud negro/rojo); **más de 20 variantes de infectados**.
- Vehículos con versión 2026 y versión abandonada: compacto, utilitario, SUV, taxi, policía, furgoneta, ambulancia, autobús, camión, tren y el avión.

## Qué incluye esta primera versión

- **Menú principal** con Gavà al atardecer y Salex de espaldas, ajustes gráficos/audio/controles, carga y créditos.
- **Mapa** con la Rambla de Pompeu Fabra de norte a sur, Plaça de Catalunya, Plaça de Jaume Balmes con el Ajuntament, Torre Lluc, Carrer Major, Parc del Mil·lenni, la estación con andenes y un tren oxidado, y accesos cortados hacia Can Tintorer, Barnasud, Castelldefels, Viladecans y Gavà Mar.
- **Interiores**: casa de Salex (sofá para dormir/guardar, armario), Gimnàs Gratrock (ring, sacos para entrenar), El Paki (tienda), Bar La Rambla y el vestíbulo de la estación.
- **Iluminación**: sol y luna con sombras, cielo dinámico con nubes y estrellas, niebla atmosférica, farolas (algunas rotas), barriles de fuego, ventanas que se encienden de noche, lluvia y tonemapping cinematográfico.
- **Combate en primera persona**: brazos y vendas visibles, jab, directo, gancho, uppercut, empujón, guardia, esquivas, contraataques, combos, fatiga, aturdimiento, derribos con caída tipo ragdoll y K.O.
- **NPC autónomos**: ~80 vecinos persistentes que se sientan en bancos y terrazas, juegan al dominó, fuman, charlan, discuten, compran, entrenan y pasean. Reaccionan según su personalidad (huyen, se encaran, piden ayuda, defienden a sus amigos, miran y comentan la pelea) y recuerdan las agresiones.
- **Infectados**: errantes, corredores, grandullones y dormidos. Más de noche. Persiguen también a los NPC.
- **Prólogo jugable** (ver arriba) y **misiones 1 y 2 completas** con cinemáticas, llamadas, diálogos, tutorial de combate, la caja con los documentos y la primera decisión narrativa (se guarda para siempre).
- **Progresión**: XP y niveles, 6 atributos, árbol de 8 habilidades, dinero, inventario, comida y bebida, ropa, entrenamiento, reputación y relaciones con facciones.
- **Guardado** en IndexedDB: 3 ranuras, autoguardado por etapa, guardado rápido, miniatura, fecha y tiempo jugado, y copia de seguridad automática si un guardado se daña.
- **Voces**: todos los diálogos tienen subtítulos y un murmullo sintetizado diferente para cada personaje (y para cada vecino). Las voces reales se añaden sin tocar código: ver [`docs/VOCES.md`](docs/VOCES.md).

## Estructura

```
index.html · css/style.css
src/
  main.js                 arranque
  engine/                 motor propio: renderer WebGL2, geometría, texturas procedurales (mundo y personajes: chartex.js), entrada, audio
  world/                  mapa de Gavà (mapData.js = trazado), construcción por época, vehículos, tráfico y trenes, navegación A*, ciclo día/noche
  actors/                 personajes con esqueleto y animación procedural, aspectos (looks.js), NPC, perros, zombis, población
  game/                   núcleo, jugador, combate, misiones, director de escenas, progresión, guardado, efectos
  data/                   diálogos, frases ambientales, misiones (todo editable sin tocar el motor)
  ui/                     HUD, minimapa, menús
assets/audio/             carpetas para voces y sonidos (voices/manifest.json)
docs/VOCES.md             guion de doblaje generado (node tools/gen-voices.mjs)
docs/capturas/            capturas reales (JPG) del juego, vista del mapa y vistas de personajes
tools/retratos.html       visor de personajes: ?set=main|civ|zombie&view=front|side|back|face
tools/avion.html          visor de vehículos (?set=plane para el avión y sus restos)
```

Los personajes, vehículos y edificios se generan por código, así que no hay archivos `.glb` en `assets/characters/`: cada personaje vive en `src/actors/looks.js` (forma, ropa, accesorios) y `src/engine/chartex.js` (cara y texturas de ropa).

## Ampliar el juego

- **Nueva misión**: añade sus diálogos en `src/data/dialogues.js`, su objeto en `src/data/missions.js` (etapas asíncronas con `D.objective`, `D.lines`, `D.fight`, `D.choice`…) y su id en `ORDER`. Cada etapa terminada crea un punto de control.
- **Nuevas calles o zonas**: `src/world/mapData.js` define calles, manzanas, interiores y puntos de interés; `world.js` construye cada tipo de manzana. Gavà Mar, Barnasud y Can Tintorer están cerradas con barricadas listas para abrirse.
- **Nuevos personajes**: aspecto en `src/actors/looks.js`, voz murmurada en `VOICE_PROFILES` (`src/engine/audio.js`), colocación en `NAMED` (`src/actors/population.js`).
- **Voces reales**: genera `docs/VOCES.md`, graba con esos nombres y lístalos en `assets/audio/voices/manifest.json`.

## Notas

- **Límites honestos de esta versión**: los cuerpos están hechos de piezas suavizadas articuladas (no son mallas con *skinning* ni capturas de movimiento), así que de cerca se nota la estructura por piezas; las caras son texturas pintadas sobre la cabeza. Para dar el salto a un acabado más realista, el siguiente paso sería sustituir `Humanoid` por modelos `.glb` riggeados manteniendo el mismo esqueleto y las mismas animaciones.

- El mapa es una reinterpretación ficticia hecha a partir de referencias cartográficas públicas; no usa modelos ni texturas de Google Maps. Personajes y negocios son ficción.
- Probado en Chromium (WebGL2 por software): menú, prólogo escena por escena (avión, impacto, casa, convoy, Gratrock y enlace con la Misión 1), repetir prólogo sin tocar la campaña, las dos misiones de principio a fin, peleas, infectados de noche, reacciones de NPC y guardado tras recargar la página, sin errores en consola. El objetivo de 60 FPS depende de la gráfica; el FPS se puede mostrar en Ajustes.
