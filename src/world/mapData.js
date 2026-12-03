// Trazado de la reinterpretación ficticia de Gavà (metros; x = este, z = sur, norte = -z).
// Eje principal: Rambla de Pompeu Fabra (norte → Can Tintorer, sur → Estació).
// Al oeste, el casco antiguo (Plaça de Jaume Balmes, Ajuntament, Torre Lluc, Carrer Major).
// Al este, Plaça de Catalunya y la salida hacia Barnasud / Viladecans.

export const BOUNDS = { x0: -160, x1: 160, z0: -200, z1: 185 };
export const RAMBLA = { x0: -17, x1: 17, z0: -192, z1: 112, promenade: 7 };
export const SIDEWALK = 2.5;

// Calles este-oeste (centro z, anchura) y norte-sur (centro x, anchura)
export const STREETS_EW = [
  { z: -150, w: 12, name: 'Carrer de Sant Pere' },
  { z: -95, w: 12, name: 'Carrer de Sant Lluís' },
  { z: -40, w: 12, name: 'Carrer de Sant Isidre' },
  { z: 15, w: 12, name: 'Carrer de Barcelona' },
  { z: 65, w: 12, name: 'Carrer de Centelles' },
  { z: 100, w: 20, name: 'Av. de Joan Carles I' },
];
export const STREETS_NS = [
  { x: -120, w: 12, name: 'Carrer del Raval' },
  { x: -75, w: 8, name: 'Carrer Major' },
  { x: 75, w: 8, name: 'Carrer de la Riera' },
  { x: 120, w: 12, name: 'Carrer de Viladecans' },
];
export const XB = [[-150, -126], [-114, -79], [-71, -17], [17, 71], [79, 114], [126, 150]];
export const ZB = [[-190, -156], [-144, -101], [-89, -46], [-34, 9], [21, 59], [71, 90]];

// Manzanas especiales (por índice [xi, zi])
export const SPECIAL_BLOCKS = {
  '3,4': 'placa_catalunya',
  '1,3': 'placa_balmes',
  '0,2': 'torre_lluc',
  '0,4': 'parc', '1,4': 'parc', '0,5': 'parc', '1,5': 'parc',
  '4,3': 'ruinas',
};

// Edificios con interior jugable (planta baja). door: lado y posición a lo largo de la fachada.
export const INTERIORS = [
  { id: 'casa', name: 'Casa de Salex', rect: [-31, -122, -17, -104], door: { side: 'E', at: -110, w: 1.6 }, floors: 5, facade: 1, sign: 'salex' },
  { id: 'gym', name: 'Gimnàs Gratrock', rect: [17, -82, 43, -56], door: { side: 'W', at: -69, w: 2.4 }, floors: 3, facade: 3, sign: 'gym' },
  { id: 'paki', name: 'El Paki', rect: [-33, -34, -17, -22], door: { side: 'N', at: -22, w: 2.0 }, floors: 6, facade: 2, sign: 'paki' },
  { id: 'bar', name: 'Bar La Rambla', rect: [-35, 30, -17, 44], door: { side: 'E', at: 37, w: 2.2 }, floors: 4, facade: 23, sign: 'bar' },
];
// Estación (fuera de la cuadrícula de manzanas)
export const STATION = { building: [-32, 122, 32, 138], platformN: [-90, 138, 70, 146], tracks: [-110, 146, 110, 158], platformS: [-90, 158, 70, 164] };

export const ZONES = [
  { id: 'centro', name: 'Centro', rect: [-71, -101, 71, 59] },
  { id: 'rambla', name: 'La Rambla', rect: [-17, -192, 17, 112] },
  { id: 'casc', name: 'Casc Antic', rect: [-150, -144, -71, 9] },
  { id: 'millenni', name: 'Parc del Mil·lenni', rect: [-150, 21, -79, 90] },
  { id: 'estacio', name: 'Estació', rect: [-110, 110, 110, 175] },
  { id: 'tintorer', name: 'Can Tintorer (norte)', rect: [-150, -200, 150, -156] },
  { id: 'barnasud', name: 'Hacia Barnasud', rect: [114, -190, 160, 110] },
];
export const zoneAt = (x, z) => { for (const zn of ZONES) { const [a, b, c, d] = zn.rect; if (x >= a && x <= c && z >= b && z <= d && zn.id !== 'centro') return zn; } const c = ZONES[0].rect; return x >= c[0] && x <= c[2] && z >= c[1] && z <= c[3] ? ZONES[0] : { id: 'calles', name: 'Gavà' }; };

// Puntos de referencia usados por misiones y spawns
export const POI = {
  casaSofa: [-27.5, 0.12, -116], casaDoor: [-15.3, 0.12, -110], casaSpawn: [-25, 0.12, -112],
  gymDoor: [15.3, 0.12, -69], gymChair: [36, 0.12, -62], gymInside: [24, 0.12, -69],
  pakiDoor: [-22, 0.12, -36.5], pakiInside: [-24, 0.12, -29], pakiWall: [-31.3, 0.12, -26], pakiCounter: [-19.6, 0.12, -27],
  station: [0, 0.12, 117], stationHall: [0, 0.12, 130], stationPlatform: [-20, 0.47, 142], gollaisSpot: [-52, 0.47, 142],
  placaCat: [44, 0.12, 40], balmes: [-96, 0.12, -6],
  institutGate: [96.5, 0.12, -37.5], crash: [136, 0, 90], convoyPlatform: [-10, 0.47, 143], stationEntrance: [0, 0.12, 120],
};
