// Ciclo de día y noche. 1 hora de juego = 40 s reales (un día completo ≈ 16 minutos).
import { clamp, lerp, smooth, v3 } from '../engine/math.js';

export const SECONDS_PER_HOUR = 40;

const KEYS = [ // por elevación del sol (seno)
  { e: -0.35, sun: [0.10, 0.13, 0.22], sky: [0.020, 0.028, 0.055], ground: [0.010, 0.010, 0.016], zen: [0.003, 0.005, 0.014], hor: [0.018, 0.026, 0.05], fog: [0.016, 0.022, 0.04], exp: 1.9 },
  { e: -0.08, sun: [0.12, 0.12, 0.2], sky: [0.06, 0.06, 0.11], ground: [0.025, 0.02, 0.025], zen: [0.02, 0.03, 0.08], hor: [0.25, 0.12, 0.1], fog: [0.12, 0.08, 0.09], exp: 1.5 },
  { e: 0.04, sun: [2.4, 0.85, 0.35], sky: [0.22, 0.2, 0.28], ground: [0.12, 0.07, 0.05], zen: [0.08, 0.12, 0.28], hor: [0.95, 0.45, 0.22], fog: [0.62, 0.37, 0.26], exp: 1.1 },
  { e: 0.25, sun: [2.7, 2.05, 1.45], sky: [0.3, 0.38, 0.5], ground: [0.15, 0.12, 0.09], zen: [0.14, 0.27, 0.55], hor: [0.62, 0.6, 0.56], fog: [0.55, 0.53, 0.5], exp: 1.0 },
  { e: 1.0, sun: [3.1, 2.85, 2.5], sky: [0.38, 0.47, 0.62], ground: [0.17, 0.15, 0.12], zen: [0.14, 0.3, 0.62], hor: [0.66, 0.68, 0.68], fog: [0.6, 0.6, 0.6], exp: 0.95 },
];

export class WorldTime {
  constructor(hour = 9) { this.offset = 0; this.hour = hour; this.day = 1; this.speed = 1; this.weather = { rain: 0, target: 0, next: 300 }; this.env = {}; this.t = 0; }
  update(dt) {
    this.t += dt;
    this.hour += (dt * this.speed) / SECONDS_PER_HOUR;
    if (this.hour >= 24) { this.hour -= 24; this.day++; }
    const w = this.weather; w.next -= dt;
    if (w.next <= 0) { w.target = Math.random() < 0.25 ? 1 : 0; w.next = 240 + Math.random() * 400; }
    w.rain += clamp(w.target - w.rain, -dt * 0.05, dt * 0.05);
    this.compute();
  }
  get isNight() { const h = this.hour - this.offset; return h < 6.5 || h > 20.5; }
  compute() {
    const a = ((this.hour - this.offset - 6) / 12) * Math.PI; // 6h amanecer, 18h atardecer (offset: diciembre amanece más tarde)
    const sun = v3.norm([Math.cos(a) * 0.75, Math.sin(a), -0.45]);
    const e = sun[1];
    let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++;
    const A = KEYS[i], B = KEYS[i + 1], t = smooth(clamp((e - A.e) / (B.e - A.e), 0, 1));
    const L = (k) => [lerp(A[k][0], B[k][0], t), lerp(A[k][1], B[k][1], t), lerp(A[k][2], B[k][2], t)];
    const night = smooth(clamp((0.05 - e) / 0.2, 0, 1));
    const moon = v3.norm([-sun[0] * 0.6 + 0.2, Math.max(0.35, -sun[1]), -0.4]);
    const rain = this.weather.rain;
    const grey = (c, k) => { const m = (c[0] + c[1] + c[2]) / 3; return c.map((x) => lerp(x, m * 0.8, k)); };
    const env = this.env;
    env.sunDir = e > 0.0 ? sun : moon;
    env.sunCol = grey(L('sun'), rain * 0.6).map((x) => x * (1 - rain * 0.55));
    env.skyCol = grey(L('sky'), rain * 0.5); env.groundCol = L('ground');
    env.zenith = grey(L('zen'), rain * 0.6); env.horizon = grey(L('hor'), rain * 0.5); env.fogCol = grey(L('fog'), rain * 0.5);
    env.fogDen = 0.0058 + rain * 0.006 + night * 0.002; env.exposure = A.exp + (B.exp - A.exp) * t;
    env.night = night; env.time = this.t; env.wet = rain; env.sunElevation = e;
    return env;
  }
  label() { const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
}
