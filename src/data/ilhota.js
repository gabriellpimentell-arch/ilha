// A ilha do começo da história (1.0): pequena de propósito. Quem a faz crescer é o jogador, com a pá.
// Mesmo formato e mesmas letras de data/map.js, que continua sendo o mapa de quem já tinha a vila pronta.
import { MAP } from './map.js';

const X = 22, Z = 23; // canto da ilhota na grade 64x64
const ILHOTA = [
  '.......aaaaaa.......', // 23
  '.....aaggggggaa.....',
  '...aaggggggggggaa...', // 25
  '..aagggggggggggggaa.',
  '..aggggggggggggggga.',
  '.aaggggggggggggggga.',
  '.agggggggggggggggga.',
  '.agggggggggggggggga.', // 30
  '.aggggggcccccggggga.',
  'aagggggggcccgggggaa.',
  'aaggggggcccccggggaa.',
  '.aggggggcccccgggaaa.',
  '.aagggggggcggggaaa..', // 35
  '..aaggggggcgggaaa...',
  '...aaagggacaaaaa....',
  '....aaaaaaaaaaa.....',
  '......aaaaaaa.......', // 39
];
const SEA = '.'.repeat(MAP.rows[0].length);
const rows = MAP.rows.map((_, cz) => {
  const row = ILHOTA[cz - Z];
  return row ? SEA.slice(0, X) + row + SEA.slice(X + row.length) : SEA;
});

const many = (type, cells, extra) => cells.map(([cx, cz, rot = 0]) => ({ type, cx, cz, rot, ...extra }));
const GROWN = { stage: 2, fruit: 3 }, OPEN = { stage: 1 };

/** Lugares da ilhota. Os de `moradas` andam: ficam ao lado da porta da construção de cada um (antes dela, da prefeitura). */
const PONTOS = {
  praca: [32, 33], vila: [32, 34], mirante: [32, 25], jardim: [27, 32], praia: [32, 38], pier: [29, 38],
  bosque: [26, 29], lago: [38, 31], pomar: [37, 27], praiaLeste: [39, 33], pierLeste: [39, 29], praiaRosa: [23, 33],
  portal: [34, 33], fazenda: [36, 34], praiaFazenda: [35, 37], ponteLonga: [28, 37],
};
export const MORADAS = {
  prefeitura: { type: 'townhall' }, farmacia: { type: 'pharmacy' }, floricultura: { type: 'florist' }, hortifruti: { type: 'grocer' },
  pesca: { type: 'stall_fish' }, lanches: { type: 'stall_food' }, porto: { type: 'porto' },
  casaCoelho: { type: 'cottage_a', dono: 'coelho' }, casaRaposa: { type: 'cottage_b', dono: 'raposa' }, casaCachorra: { type: 'cottage_c', dono: 'cachorra' },
  casaEsquilo: { type: 'cottage_a', dono: 'esquilo' }, casaTartaruga: { type: 'cottage_b', dono: 'tartaruga' }, casaPinguim: { type: 'cottage_c', dono: 'pinguim' },
};

export const MAPA_HISTORIA = {
  versao: MAP.versao,
  rows,
  objects: [
    { type: 'townhall', cx: 29, cz: 26, rot: 0, obra: {} }, // a prefeitura que a enchente derrubou
    ...many('tree', [[26, 27], [25, 30, 1], [38, 28, 2]], GROWN),
    ...many('tree', [[27, 34, 3]], { ...GROWN, fruta: 'orange' }),
    ...many('pine', [[28, 25], [37, 26, 1]]),
    ...many('palm', [[24, 34, 1], [38, 34]]),
    ...many('rock', [[39, 30], [25, 32, 1], [36, 36, 2]]),
    ...many('bush', [[37, 31], [28, 35, 1]]),
    ...many('galho', [[30, 34], [35, 33, 1], [28, 31, 2], [33, 37], [37, 33, 3], [26, 32, 1], [30, 37, 2], [36, 28, 1], [25, 28, 2], [31, 38, 1]]),
    ...many('pedrinha', [[34, 36], [29, 36, 1], [38, 32, 2], [24, 31], [27, 29, 3], [36, 25]]),
    ...many('crate', [[36, 31, 1]]),
    ...many('barrel', [[28, 30]]),
    ...many('flower_red', [[29, 33]], OPEN),
    ...many('flower_yellow', [[36, 32, 1], [27, 26]], OPEN),
    ...many('flower_white', [[33, 35, 2]], OPEN),
    ...many('shell', [[27, 37], [36, 37, 1], [23, 32, 2]]),
  ],
  obras: [],
  spawn: { cx: 32, cz: 36 },
  moradas: MORADAS,
  points: Object.fromEntries([...Object.entries(PONTOS), ...Object.keys(MORADAS).map((k) => [k, [32, 32]])].map(([k, [cx, cz]]) => [k, { cx, cz }])),
};
/** Mapa de cada save: a história começa na ilhota; sem história (saves até a 0.9), a vila pronta de data/map.js. */
export const mapaDe = (state) => (state?.historia ? MAPA_HISTORIA : MAP);
