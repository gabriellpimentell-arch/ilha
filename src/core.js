// Constantes e utilidades comuns. Sem THREE nem DOM (roda também nos testes em Node).
export const N = 24;
export const LEVEL_H = 0.5;
export const WATER_Y = 0.3;

export const cellX = (cx) => cx - N / 2 + 0.5;
export const cellZ = (cz) => cz - N / 2 + 0.5;
export const toCell = (v) => Math.floor(v + N / 2);
export const idx = (cx, cz) => cz * N + cx;
export const inMap = (cx, cz) => cx >= 0 && cz >= 0 && cx < N && cz < N;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Aproxima a de b de forma suave, independente do FPS. */
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export function dampAngle(a, b, k, dt) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * (1 - Math.exp(-k * dt));
}

/** Aleatório fixo 0..1 a partir de coordenadas. */
export function hash(x, y = 0, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function makeEvents() {
  const map = new Map();
  return {
    on(name, fn) {
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(fn);
    },
    emit(name, data = {}) {
      const list = map.get(name);
      if (list) for (const fn of list) fn(data);
    },
  };
}
