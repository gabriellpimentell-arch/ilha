// Constantes e utilidades comuns. Sem THREE nem DOM (roda também nos testes em Node).
export const N = 64;
export const LEVEL_H = 0.5;
export const WATER_Y = 0.3;

/**
 * Pisos. O índice é o que fica salvo no mundo: só acrescente no fim.
 * grama: nela as plantas crescem. som: sufixo de step_* no áudio.
 */
export const KINDS = [
  { id: 'grama', nome: 'Grama', grama: true, cor: ['#8fcf5f', '#74b84e'], som: 'grama' },
  { id: 'areia', nome: 'Areia', cor: ['#f2dfae', '#e8d19b'], som: 'areia' },
  { id: 'caminho', nome: 'Terra batida', cor: ['#d9b98a', '#cba877'], som: 'caminho' },
  { id: 'grama_clara', nome: 'Grama clara', grama: true, cor: ['#b7e07a', '#9fd165'], som: 'grama' },
  { id: 'grama_mata', nome: 'Grama da mata', grama: true, cor: ['#5fa850', '#4b9145'], som: 'grama' },
  { id: 'grama_florida', nome: 'Grama florida', grama: true, cor: ['#94d468', '#7cc258'], som: 'grama' },
  { id: 'grama_seca', nome: 'Grama dourada', grama: true, cor: ['#dccb6a', '#c9b457'], som: 'grama' },
  { id: 'pedra', nome: 'Pedra', cor: ['#c3c1bb', '#a9a7a3'], som: 'caminho' },
  { id: 'tijolo', nome: 'Tijolinho', cor: ['#d98a6a', '#c47457'], som: 'caminho' },
  { id: 'madeira', nome: 'Deque de madeira', cor: ['#d8a56c', '#c08e58'], som: 'madeira' },
  { id: 'lajota', nome: 'Lajota clara', cor: ['#f4e7cf', '#cfe0dc'], som: 'caminho' },
  { id: 'terra', nome: 'Terra fofa', cor: ['#a5764c', '#8d623e'], som: 'areia' },
  // 0.7
  { id: 'cascalho', nome: 'Cascalho', cor: ['#d6cfc2', '#b9b0a2'], som: 'caminho' },
  { id: 'seixos', nome: 'Seixos', cor: ['#a9b7bd', '#8d9ba3'], som: 'caminho' },
  { id: 'mosaico', nome: 'Mosaico', cor: ['#5fb3c4', '#f3ead6'], som: 'caminho' },
  { id: 'rodelas', nome: 'Rodelas de tronco', cor: ['#c9935c', '#8fbf62'], som: 'madeira' },
  { id: 'parquet', nome: 'Taco de madeira', cor: ['#c88a55', '#b0713f'], som: 'madeira' },
  { id: 'pisantes', nome: 'Pedras na grama', cor: ['#8fcf5f', '#cfcabd'], som: 'caminho' },
  { id: 'folhas', nome: 'Folhas secas', cor: ['#d98f4a', '#b9683a'], som: 'grama' },
  { id: 'areia_rosa', nome: 'Areia rosa', cor: ['#f8cfc8', '#efb8b2'], som: 'areia' },
  // 0.9: só a enxada faz (oculto: não aparece na lista de pisos)
  { id: 'arada', nome: 'Terra arada', cor: ['#8a5a38', '#6f4629'], som: 'areia', oculto: true },
  // célula de água atravessável: nível 1 para andar, mas o terreno a desenha como água; as tábuas são de props.js. Só o modo edição põe e tira.
  { id: 'ponte', nome: 'Ponte', cor: ['#c9935c', '#a87343'], som: 'madeira', oculto: true },
];
export const PONTE = KINDS.findIndex((k) => k.id === 'ponte');
export const ARADA = KINDS.findIndex((k) => k.id === 'arada');
/** Terra que a enxada consegue arar: grama, terra batida e terra fofa. */
export const isTillable = (k) => isGrass(k) || KINDS[k]?.id === 'caminho' || KINDS[k]?.id === 'terra';
export const isGrass = (k) => !!KINDS[k]?.grama;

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
