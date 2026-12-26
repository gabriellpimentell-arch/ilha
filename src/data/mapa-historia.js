// Mapa da Ilha do Recomeço (contrato 1.0, seção 4). Letras de data/map.js. Dono: level.
// PROVISÓRIO: uma ilha lisa com a prefeitura em ruínas, só para o jogo abrir.
import { MAP } from './map.js';

const N = 64, C = 32;
const rows = Array.from({ length: N }, (_, z) => Array.from({ length: N }, (_, x) => {
  const d = Math.hypot((x - C) / 26, (z - C) / 24);
  return d < 0.86 ? 'g' : d < 1 ? 'a' : '.';
}).join(''));
const many = (type, cells, extra) => cells.map(([cx, cz]) => ({ type, cx, cz, rot: 0, ...extra }));

/** Ponto → construção a cuja porta ele acompanha. Nomes trocados em npcs.js: esquilo casaCoruja, tartaruga casaCapivara, pinguim casaUrso. */
const moradas = {
  prefeitura: { type: 'townhall' }, farmacia: { type: 'pharmacy' }, floricultura: { type: 'florist' }, hortifruti: { type: 'grocer' },
  pesca: { type: 'stall_fish' }, lanches: { type: 'stall_food' },
  casaCoelho: { type: 'cottage_a', dono: 'coelho' }, casaCoruja: { type: 'cottage_a', dono: 'esquilo' },
  casaRaposa: { type: 'cottage_b', dono: 'raposa' }, casaCapivara: { type: 'cottage_b', dono: 'tartaruga' },
  casaCachorra: { type: 'cottage_c', dono: 'cachorra' }, casaUrso: { type: 'cottage_c', dono: 'pinguim' },
};

export const MAPA_HISTORIA = {
  versao: 1,
  raiz: 'townhall', // a construção que este mundo exige (no MAP, a casa)
  rows,
  objects: [
    { type: 'townhall', cx: 29, cz: 18, rot: 0, obra: {} },
    { type: 'placa_ilha', cx: 36, cz: 27, rot: 0 },
    ...many('tree', [[20, 24], [44, 24], [22, 34], [42, 36]], { stage: 2, fruit: 3 }),
    ...many('pine', [[18, 28], [46, 30], [25, 20], [40, 19]]),
    ...many('rock', [[24, 15], [41, 15]]),
    ...many('bush', [[27, 25], [38, 25]]),
  ],
  obras: [],
  spawn: { cx: 32, cz: 53 },
  points: {
    ...Object.fromEntries(Object.keys(MAP.points).map((k) => [k, { cx: 32, cz: 30 }])),
    praia: { cx: 32, cz: 53 }, chegada: { cx: 36, cz: 52 }, pedreira: { cx: 33, cz: 12 },
  },
  moradas,
};
