// Som do jogo: tudo sintetizado em WebAudio, sem arquivos (receitas originais deste projeto).
// Os dados (volumes, receitas, regras) ficam no topo; o tocador, embaixo.
import { KINDS, clamp, lerp, hash, toCell } from './core.js';
import { isBuilding } from './data/buildings.js';
import { ITEMS } from './data/items.js';

// ---------------------------------------------------------------- DADOS

/** Volume final e de cada barramento; `max` = vozes simultâneas por barramento. */
const MASTER = 0.55;
const MAX_VOZES = 24;
const BUS = {
  musica: { vol: 0.26, max: 8 },
  ambiente: { vol: 0.34, max: 4 },
  perto: { vol: 0.34, max: 3 }, // ambiente ao lado do ouvido: não passa pelo filtro de dentro de casa (só na história)
  passos: { vol: 0.42, max: 4 },
  efeitos: { vol: 0.5, max: 8 },
  vozes: { vol: 0.34, max: 3 },
  interface: { vol: 0.34, max: 4 },
};

/** Volumes das Opções: cada grupo junta barramentos. No valor PADRAO tudo soa como sempre soou. */
const GRUPOS = { musica: ['musica'], efeitos: ['passos', 'efeitos', 'vozes', 'interface'], ambiente: ['ambiente', 'perto'] };
const PADRAO = 0.8;

// Camadas de uma receita. t = atraso, a = ataque, d = queda (s), v = volume, f -> to = Hz.
const tom = (f, to, d, v, x = {}) => ({ o: 'sine', f, to, a: 0.006, d, v, t: 0, ...x });
const ruido = (tipo, f, to, d, v, x = {}) => ({ n: tipo, f, to, a: 0.006, d, v, t: 0, q: 0.8, ...x });
const semi = (base, s) => base * 2 ** (s / 12);
/** Melodia: semitons a partir de `base`, um a cada `passo` s (null = pausa). */
const melodia = (base, notas, passo, d, v, x = {}) =>
  notas.flatMap((s, i) => (s === null ? [] : [tom(semi(base, s), 0, d, v, { t: i * passo, ...x })]));

/** Sino macio de barquinho: poucas parciais, sem ataque metálico. */
const sino = (f, t, v, d = 1.3) => [tom(f, 0, d, v, { a: 0.012, t }), tom(f * 2.01, 0, d * 0.55, v * 0.3, { a: 0.01, t }), tom(f * 2.76, 0, d * 0.22, v * 0.13, { t })];
/** Palmas: estalinhos de mão (cada um diferente) que crescem e somem; `ate` = segundos. */
const palmas = (t0, ate, n, v) => Array.from({ length: n }, (_, i) => {
  const k = (i + hash(i, 2, 5) * 0.9) / n, f = 850 + hash(i, 4, 9) * 750;
  return ruido('bandpass', f, f * 0.75, 0.045, v * (0.35 + 0.65 * Math.sin(Math.PI * (0.15 + 0.8 * k))) * (0.7 + 0.3 * hash(i, 6, 1)), { a: 0.004, q: 1.3, t: t0 + k * ate });
});

/**
 * Catálogo. bus = barramento; gap = intervalo mínimo (s) entre repetições;
 * varia = sorteio do tom (+-); abaixa = segundos com a música mais baixa.
 */
const SONS = {
  step_grama: { bus: 'passos', gap: 0.09, varia: 0.08, c: [ruido('bandpass', 1900, 1100, 0.075, 0.55), ruido('lowpass', 320, 200, 0.06, 0.9)] },
  step_areia: { bus: 'passos', gap: 0.09, varia: 0.08, c: [ruido('bandpass', 950, 520, 0.12, 0.8, { a: 0.018, q: 0.6 })] },
  step_caminho: { bus: 'passos', gap: 0.09, varia: 0.08, c: [tom(190, 110, 0.05, 0.32), ruido('bandpass', 2500, 1700, 0.035, 0.45)] },
  step_madeira: { bus: 'passos', gap: 0.09, varia: 0.08, c: [tom(255, 165, 0.075, 0.36), tom(540, 420, 0.03, 0.1), ruido('lowpass', 700, 400, 0.03, 0.5)] },
  step_neve: { bus: 'passos', gap: 0.09, varia: 0.08, c: [ruido('lowpass', 900, 380, 0.13, 0.62, { a: 0.03, q: 0.5 }), ruido('bandpass', 2600, 1700, 0.07, 0.12, { a: 0.025, t: 0.03 })] },

  jump: { bus: 'efeitos', gap: 0.12, varia: 0.05, c: [tom(300, 520, 0.11, 0.17), ruido('bandpass', 900, 1600, 0.09, 0.22, { a: 0.02 })] },
  land: { bus: 'efeitos', gap: 0.12, varia: 0.06, c: [tom(150, 85, 0.09, 0.38), ruido('lowpass', 600, 300, 0.08, 0.6)] },
  dig: { bus: 'efeitos', gap: 0.12, varia: 0.07, c: [ruido('bandpass', 1300, 480, 0.13, 0.85), tom(170, 80, 0.1, 0.34), ruido('bandpass', 2300, 1500, 0.07, 0.25, { t: 0.11 })] },
  build: { bus: 'efeitos', gap: 0.12, varia: 0.06, c: [tom(125, 215, 0.12, 0.42), ruido('lowpass', 750, 380, 0.1, 0.7), tom(392, 523, 0.1, 0.1, { t: 0.07 })] },
  splash: { bus: 'efeitos', gap: 0.15, varia: 0.08, c: [ruido('bandpass', 750, 1700, 0.26, 0.6, { a: 0.02 }), tom(420, 820, 0.07, 0.14, { t: 0.06 }), tom(560, 1050, 0.06, 0.1, { t: 0.16 })] },
  water: {
    bus: 'efeitos', gap: 0.25, varia: 0.05,
    c: [
      ruido('bandpass', 2500, 1900, 0.55, 0.28, { a: 0.09, q: 0.7 }),
      tom(900, 1350, 0.05, 0.06, { t: 0.12 }), tom(1150, 1600, 0.05, 0.05, { t: 0.25 }),
      tom(820, 1250, 0.05, 0.06, { t: 0.36 }), tom(1050, 1500, 0.05, 0.045, { t: 0.5 }),
    ],
  },
  plant: { bus: 'efeitos', gap: 0.15, varia: 0.04, c: [ruido('lowpass', 650, 350, 0.09, 0.75), tom(392, 0, 0.14, 0.15, { t: 0.09 }), tom(587, 0, 0.22, 0.14, { t: 0.18 })] },
  shake: {
    bus: 'efeitos', gap: 0.2, varia: 0.07,
    c: [
      ruido('bandpass', 3000, 2300, 0.11, 0.3, { a: 0.03 }), ruido('bandpass', 2500, 2000, 0.11, 0.34, { a: 0.03, t: 0.12 }),
      ruido('bandpass', 2900, 1800, 0.2, 0.26, { a: 0.03, t: 0.25 }),
    ],
  },
  pickup: { bus: 'efeitos', gap: 0.08, varia: 0.03, c: [tom(523, 660, 0.07, 0.2), tom(784, 0, 0.16, 0.17, { t: 0.065 })] },
  coin: { bus: 'efeitos', gap: 0.1, varia: 0.015, c: [tom(988, 0, 0.09, 0.13), tom(1319, 0, 0.28, 0.14, { t: 0.075 }), tom(2637, 0, 0.12, 0.025, { t: 0.075 })] },
  door: { bus: 'efeitos', gap: 1.2, varia: 0.04, c: [ruido('lowpass', 900, 500, 0.04, 0.6), tom(240, 310, 0.16, 0.09, { o: 'triangle', a: 0.05, t: 0.04 }), tom(140, 90, 0.11, 0.4, { t: 0.24 }), ruido('lowpass', 500, 260, 0.08, 0.6, { t: 0.24 })] },
  talk: { bus: 'interface', gap: 0.2, varia: 0.04, c: [tom(440, 0, 0.06, 0.18), tom(587, 0, 0.09, 0.18, { t: 0.06 })] },

  // Pesca e rede.
  cast: { bus: 'efeitos', gap: 0.3, varia: 0.05, c: [ruido('bandpass', 700, 2600, 0.2, 0.42, { a: 0.07, q: 1.2 }), ...[0, 1, 2, 3, 4].map((i) => tom(1500 - i * 90, 0, 0.018, 0.05, { o: 'triangle', t: 0.12 + i * 0.05 }))] },
  bite: { bus: 'efeitos', gap: 0.25, varia: 0.03, c: [tom(300, 900, 0.07, 0.34), ruido('bandpass', 800, 1700, 0.16, 0.6, { a: 0.015 }), tom(880, 0, 0.08, 0.16, { o: 'triangle', t: 0.08 }), tom(1175, 0, 0.16, 0.16, { o: 'triangle', t: 0.16 })] },
  reel: { bus: 'efeitos', gap: 0.3, varia: 0.05, c: [...Array.from({ length: 9 }, (_, i) => tom(620 + i * 55, 0, 0.022, 0.12, { o: 'triangle', t: i * 0.055 })), ruido('bandpass', 600, 1900, 0.4, 0.36, { a: 0.12 })] },
  catch: { bus: 'efeitos', gap: 0.5, varia: 0, abaixa: 1.2, c: [...melodia(587.33, [0, 5, 9, 12], 0.085, 0.24, 0.15, { o: 'triangle' }), tom(1760, 0, 0.5, 0.04, { t: 0.27 })] },
  net: { bus: 'efeitos', gap: 0.2, varia: 0.07, c: [ruido('bandpass', 600, 2300, 0.15, 0.6, { a: 0.05, q: 1.1 }), ruido('lowpass', 520, 260, 0.08, 0.6, { t: 0.17 })] },

  // Bolsinha: fecho e tecido ao abrir; ao fechar, o item cai no fundo e o fecho estala.
  bag_open: { bus: 'efeitos', gap: 0.2, varia: 0.04, c: [tom(900, 1250, 0.03, 0.12, { o: 'triangle' }), ruido('bandpass', 1300, 2600, 0.14, 0.36, { a: 0.04, t: 0.02 }), tom(330, 520, 0.11, 0.14, { t: 0.05 })] },
  bag_close: { bus: 'efeitos', gap: 0.2, varia: 0.04, c: [tom(230, 120, 0.09, 0.34), ruido('bandpass', 2100, 1000, 0.1, 0.34, { a: 0.02 }), tom(1250, 850, 0.03, 0.12, { o: 'triangle', t: 0.12 }), tom(784, 0, 0.16, 0.1, { t: 0.14 })] },

  // Três mordidinhas; goles de quem toma suco ou remédio.
  eat: { bus: 'efeitos', gap: 0.4, varia: 0.05, c: [0, 0.17, 0.33].flatMap((t, i) => [ruido('bandpass', 1700 - i * 250, 700, 0.075, 0.46, { t }), tom(260 - i * 25, 150, 0.06, 0.18, { t })]) },
  drink: { bus: 'efeitos', gap: 0.4, varia: 0.04, c: [...[0, 0.17, 0.34].map((t, i) => tom(240 + i * 25, 480 + i * 40, 0.09, 0.24, { t, a: 0.015 })), tom(784, 0, 0.25, 0.1, { t: 0.55 }), tom(1175, 0, 0.35, 0.08, { t: 0.63 })] },
  gift: { bus: 'efeitos', gap: 0.5, varia: 0, abaixa: 1.2, c: [ruido('bandpass', 2600, 3400, 0.12, 0.2, { a: 0.03 }), ...melodia(659.25, [0, 3, 8], 0.12, 0.35, 0.14, { a: 0.012, t0: 0.08 })] },
  prize: {
    bus: 'efeitos', gap: 0.8, varia: 0, abaixa: 2.4,
    c: [...melodia(392, [0, 0, 5, 9, 7, 12], 0.13, 0.32, 0.15, { o: 'triangle' }), tom(784, 0, 1, 0.09, { t: 0.78 }), tom(1174.7, 0, 1, 0.06, { t: 0.78 }), tom(196, 0, 0.9, 0.14, { t: 0.65 })],
  },

  // Deserto: tudo macio e engraçado, nada de susto.
  golpe: { bus: 'efeitos', gap: 0.1, varia: 0.06, c: [ruido('bandpass', 700, 2500, 0.11, 0.42, { a: 0.035, q: 1 }), tom(420, 620, 0.07, 0.05, { a: 0.02 })] },
  acerto: { bus: 'efeitos', gap: 0.05, varia: 0.06, c: [tom(330, 150, 0.1, 0.4), tom(760, 520, 0.05, 0.16, { o: 'triangle' }), ruido('lowpass', 1400, 500, 0.06, 0.7)] },
  escudo: { bus: 'efeitos', gap: 0.08, varia: 0.05, c: [tom(300, 230, 0.12, 0.34, { o: 'triangle' }), tom(610, 560, 0.09, 0.12), ruido('bandpass', 1500, 800, 0.05, 0.6)] },
  aparar: { bus: 'efeitos', gap: 0.1, varia: 0.02, c: [tom(300, 230, 0.1, 0.24, { o: 'triangle' }), tom(1175, 0, 0.35, 0.14), tom(1568, 0, 0.5, 0.12, { t: 0.06 }), tom(2349, 0, 0.4, 0.04, { t: 0.06 })] },
  dano: { bus: 'efeitos', gap: 0.2, varia: 0.04, c: [tom(520, 260, 0.14, 0.26, { o: 'triangle' }), tom(390, 200, 0.14, 0.22, { t: 0.09 }), ruido('lowpass', 700, 300, 0.07, 0.5)] },
  coracao: { bus: 'efeitos', gap: 0.1, varia: 0, c: [...melodia(784, [0, 5, 9], 0.07, 0.24, 0.14), tom(1568, 0, 0.3, 0.04, { t: 0.14 })] },
  monstro_puf: { bus: 'efeitos', gap: 0.1, varia: 0.06, c: [ruido('bandpass', 1200, 380, 0.24, 0.8, { a: 0.02, q: 0.6 }), tom(240, 520, 0.09, 0.16), tom(560, 180, 0.16, 0.12, { t: 0.05 })] },
  portal: { bus: 'efeitos', gap: 1.2, varia: 0, abaixa: 1.6, c: [ruido('bandpass', 400, 2400, 0.8, 0.3, { a: 0.35, q: 1.6 }), ...melodia(392, [0, 4, 7, 11, 14], 0.11, 0.6, 0.1, { a: 0.03 }), tom(196, 294, 0.9, 0.12, { a: 0.25 })] },
  vaso: { bus: 'efeitos', gap: 0.05, varia: 0.08, c: [ruido('bandpass', 2600, 1500, 0.09, 0.7), tom(720, 480, 0.05, 0.16, { o: 'triangle' }), tom(980, 760, 0.05, 0.1, { o: 'triangle', t: 0.05 }), tom(640, 520, 0.05, 0.09, { o: 'triangle', t: 0.11 })] },
  guardiao: { bus: 'efeitos', gap: 0.4, varia: 0.04, c: [tom(150, 95, 0.5, 0.36, { o: 'triangle', a: 0.08 }), tom(225, 130, 0.45, 0.14, { a: 0.1 }), ruido('lowpass', 420, 200, 0.45, 0.4, { a: 0.1 })] }, // bocejo resmungão
  percebe: { bus: 'efeitos', gap: 0.2, varia: 0.05, c: [tom(520, 880, 0.08, 0.16), tom(880, 1050, 0.09, 0.12, { t: 0.09 })] },
  pulo: { bus: 'efeitos', gap: 0.1, varia: 0.06, c: [tom(260, 640, 0.16, 0.2)] },
  bolinha: { bus: 'efeitos', gap: 0.1, varia: 0.05, c: [ruido('bandpass', 500, 1700, 0.2, 0.5, { a: 0.05 }), tom(480, 300, 0.14, 0.12)] },
  presente: { bus: 'efeitos', gap: 0.2, varia: 0, c: [...melodia(659.25, [0, 4, 7, 12], 0.07, 0.22, 0.12, { o: 'triangle' })] },

  // Horta: a lâmina entra na terra fofa e puxa; a muda cai com folhinhas e um plim.
  hoe: { bus: 'efeitos', gap: 0.12, varia: 0.07, c: [tom(150, 78, 0.09, 0.36), ruido('lowpass', 950, 380, 0.1, 0.8), ruido('bandpass', 800, 1500, 0.15, 0.4, { a: 0.04, t: 0.1, q: 0.6 })] },
  muda: { bus: 'efeitos', gap: 0.3, varia: 0.03, c: [ruido('bandpass', 3000, 2200, 0.09, 0.26, { a: 0.025 }), ruido('bandpass', 2600, 1700, 0.12, 0.24, { a: 0.03, t: 0.1 }), tom(784, 0, 0.12, 0.12, { t: 0.2 }), tom(1175, 0, 0.32, 0.13, { t: 0.27 })] },
  // Madeirinha: range de leve e encaixa.
  girar: { bus: 'efeitos', gap: 0.1, varia: 0.05, c: [tom(250, 340, 0.1, 0.12, { o: 'triangle', a: 0.03 }), ruido('bandpass', 850, 1300, 0.09, 0.3, { a: 0.03 }), tom(430, 300, 0.06, 0.28, { t: 0.11 }), ruido('lowpass', 900, 450, 0.035, 0.5, { t: 0.11 })] },

  // Modo edição. Terra e água repetem enquanto o pincel anda: curtinhos e baixos. `ed_poe` é o mesmo de pôr móvel (APELIDO).
  ed_pega: { bus: 'efeitos', gap: 0.1, varia: 0.04, c: [tom(300, 560, 0.09, 0.26), ruido('lowpass', 700, 1100, 0.06, 0.4, { a: 0.015 })] },
  ed_terra: { bus: 'efeitos', gap: 0.14, varia: 0.08, c: [tom(135, 195, 0.08, 0.3), ruido('lowpass', 800, 420, 0.09, 0.55)] },
  ed_agua: { bus: 'efeitos', gap: 0.16, varia: 0.08, c: [ruido('bandpass', 750, 1500, 0.15, 0.36, { a: 0.02 }), tom(430, 800, 0.07, 0.15, { t: 0.04 })] },
  ed_ponte: { bus: 'efeitos', gap: 0.18, varia: 0.05, c: [0, 0.09].flatMap((t, i) => [tom(230 + i * 45, 160 + i * 30, 0.08, 0.34, { t }), ruido('lowpass', 850, 420, 0.035, 0.5, { t })]) },

  // Bichos do cercado: fala mansa, curta e baixa.
  bicho_galinha: { bus: 'efeitos', gap: 0.5, varia: 0.08, c: [...[0, 0.13].map((t) => tom(560, 430, 0.06, 0.15, { o: 'sawtooth', lp: 1300, q: 3, t })), tom(520, 760, 0.17, 0.17, { o: 'sawtooth', lp: 1500, q: 3, a: 0.03, t: 0.27 })] },
  bicho_vaca: { bus: 'efeitos', gap: 0.9, varia: 0.05, c: [tom(165, 196, 0.24, 0.08, { o: 'sawtooth', lp: 330, a: 0.09 }), tom(196, 147, 0.75, 0.17, { o: 'sawtooth', lp: 620, q: 2, a: 0.2, t: 0.14 })] },
  bicho_boi: { bus: 'efeitos', gap: 0.9, varia: 0.05, c: [tom(110, 128, 0.24, 0.1, { o: 'sawtooth', lp: 280, a: 0.09 }), tom(128, 96, 0.85, 0.2, { o: 'sawtooth', lp: 480, q: 2, a: 0.22, t: 0.14 })] },
  bicho_porquinho: { bus: 'efeitos', gap: 0.5, varia: 0.08, c: [0, 0.19].flatMap((t, i) => [tom(210 + i * 30, 330 + i * 40, 0.1, 0.22, { o: 'sawtooth', lp: 950, q: 4, a: 0.025, t }), ruido('bandpass', 650, 1100, 0.08, 0.22, { a: 0.02, t })]) },

  camera: { bus: 'interface', gap: 0.2, varia: 0.02, c: [ruido('bandpass', 3400, 2400, 0.025, 0.8), tom(420, 260, 0.03, 0.2, { o: 'triangle' }), ruido('bandpass', 2500, 1500, 0.045, 0.7, { t: 0.09 })] },
  place_furniture: { bus: 'efeitos', gap: 0.12, varia: 0.05, c: [tom(165, 85, 0.1, 0.44), tom(330, 220, 0.05, 0.14, { o: 'triangle' }), ruido('lowpass', 600, 300, 0.08, 0.7)] },
  rotate: { bus: 'efeitos', gap: 0.08, varia: 0.04, c: [ruido('bandpass', 900, 1500, 0.1, 0.4, { a: 0.03 }), tom(420, 560, 0.06, 0.16, { o: 'triangle', t: 0.05 })] },

  ui_open: { bus: 'interface', gap: 0.06, varia: 0.02, c: [tom(380, 640, 0.1, 0.3)] },
  ui_close: { bus: 'interface', gap: 0.06, varia: 0.02, c: [tom(600, 350, 0.1, 0.28)] },
  ui_select: { bus: 'interface', gap: 0.04, varia: 0.03, c: [tom(620, 520, 0.05, 0.26)] },
  error: { bus: 'interface', gap: 0.22, varia: 0.02, c: [tom(250, 225, 0.08, 0.32, { o: 'triangle' }), tom(205, 180, 0.12, 0.32, { o: 'triangle', t: 0.1 })] },

  goal: {
    bus: 'efeitos', gap: 0.5, varia: 0, abaixa: 1.8,
    c: [...melodia(523.25, [0, 4, 7, 12], 0.11, 0.45, 0.15, { o: 'triangle' }), tom(1318.5, 0, 0.9, 0.06, { t: 0.45 }), tom(784, 0, 0.9, 0.08, { t: 0.45 })],
  },
  sleep: {
    bus: 'efeitos', gap: 2, varia: 0, abaixa: 4,
    c: [...melodia(392, [7, 4, 2, 0, -5], 0.36, 0.9, 0.14, { a: 0.03 }), tom(196, 0, 1.8, 0.1, { a: 0.25, t: 1.1 })],
  },
  // Vinheta de programa de TV: fala "enlatada" e um sininho.
  tv: {
    bus: 'efeitos', gap: 1, varia: 0.02, abaixa: 2.4,
    c: [
      ruido('bandpass', 2600, 1800, 0.09, 0.16),
      ...melodia(330, [0, 5, 3, 7, 5, null, 3, 8, 7, 2], 0.095, 0.07, 0.09, { o: 'triangle', t0: 0.12 }),
      ...melodia(659.25, [0, 3, 7], 0.13, 0.35, 0.08).map((n) => ({ ...n, t: n.t + 1.25 })),
    ],
  },
  // Trechinho de rádio: melodia saltitante com baixo.
  radio: {
    bus: 'efeitos', gap: 1.5, varia: 0, abaixa: 4.6,
    c: [
      ruido('bandpass', 1700, 2400, 0.14, 0.14, { a: 0.03 }),
      ...melodia(440, [0, null, 4, 7, 9, null, 7, 4, 2, null, 4, 2, -3, null, 0, null, 0], 0.22, 0.26, 0.11, { o: 'triangle' }),
      ...melodia(110, [0, null, 7, null, 5, null, 7, null, 0], 0.44, 0.34, 0.15),
    ],
  },

  // ---- Ilha do Recomeço (só a história usa). Repetem muito: curtos, graves e com o tom sorteado.
  machado: { bus: 'efeitos', gap: 0.12, varia: 0.07, c: [tom(235, 140, 0.09, 0.4), tom(520, 390, 0.05, 0.17, { o: 'triangle' }), ruido('bandpass', 1500, 800, 0.04, 0.55), ruido('bandpass', 2700, 2000, 0.15, 0.13, { a: 0.03, t: 0.07 })] },
  toco: { bus: 'efeitos', gap: 0.12, varia: 0.06, c: [tom(185, 105, 0.1, 0.44), tom(390, 290, 0.045, 0.14, { o: 'triangle' }), ruido('lowpass', 1000, 450, 0.05, 0.6)] },
  toco_sai: { bus: 'efeitos', gap: 0.2, varia: 0.05, c: [tom(130, 330, 0.12, 0.38), ruido('lowpass', 900, 380, 0.16, 0.75, { a: 0.02 }), ruido('bandpass', 2000, 1300, 0.08, 0.18, { t: 0.12 }), tom(523, 0, 0.16, 0.1, { t: 0.14 })] },
  // "Crec... tum": rangidos que apressam, a copa passa pelo ar, cai fofo aos 0,85 s e as folhas assentam.
  arvore_cai: {
    bus: 'efeitos', gap: 0.4, varia: 0.05,
    c: [
      ...[0.1, 0.24, 0.35, 0.44, 0.51].map((t, i) => tom(250 + i * 22, 185 + i * 14, 0.06, 0.17, { o: 'triangle', t })),
      tom(120, 175, 0.4, 0.1, { o: 'sawtooth', lp: 480, q: 2, a: 0.12, t: 0.1 }),
      ruido('bandpass', 800, 2300, 0.2, 0.4, { a: 0.38, t: 0.34, q: 0.6 }),
      tom(150, 72, 0.24, 0.4, { t: 0.85 }), tom(255, 150, 0.12, 0.2, { t: 0.85 }), ruido('lowpass', 620, 220, 0.2, 0.68, { t: 0.85 }),
      ruido('bandpass', 2700, 1900, 0.18, 0.34, { a: 0.02, t: 0.88 }), ruido('bandpass', 2400, 1800, 0.16, 0.2, { a: 0.03, t: 1.08 }), ruido('bandpass', 2800, 2000, 0.22, 0.13, { a: 0.04, t: 1.26 }),
    ],
  },
  picareta: { bus: 'efeitos', gap: 0.12, varia: 0.05, c: [tom(290, 170, 0.07, 0.34, { o: 'triangle' }), ruido('bandpass', 1900, 1000, 0.04, 0.55), tom(1175, 0, 0.24, 0.1), tom(1760, 0, 0.13, 0.035), tom(820, 640, 0.035, 0.07, { o: 'triangle', t: 0.12 })] },
  pedra_quebra: {
    bus: 'efeitos', gap: 0.3, varia: 0.05,
    c: [...[0, 0.09, 0.2, 0.33].flatMap((t, i) => [tom(260 - i * 18, 140, 0.08, 0.34 - i * 0.06, { o: 'triangle', t }), ruido('lowpass', 1300 - i * 150, 500, 0.07, 0.7 - i * 0.12, { t })]), tom(880, 0, 0.3, 0.1, { t: 0.36 }), tom(1319, 0, 0.36, 0.07, { t: 0.43 })],
  },
  cata_madeira: { bus: 'efeitos', gap: 0.08, varia: 0.06, c: [tom(400, 310, 0.045, 0.26, { o: 'triangle' }), tom(500, 400, 0.05, 0.22, { o: 'triangle', t: 0.07 }), ruido('lowpass', 1200, 600, 0.03, 0.4), tom(659, 0, 0.15, 0.13, { t: 0.09 })] },
  cata_pedra: { bus: 'efeitos', gap: 0.08, varia: 0.06, c: [tom(640, 480, 0.035, 0.24, { o: 'triangle' }), tom(560, 430, 0.04, 0.18, { o: 'triangle', t: 0.055 }), ruido('bandpass', 1700, 1100, 0.03, 0.45), tom(587, 0, 0.15, 0.14, { t: 0.09 })] },
  cata_vidro: { bus: 'efeitos', gap: 0.08, varia: 0.04, c: [tom(1047, 0, 0.12, 0.13), tom(1397, 0, 0.2, 0.09, { t: 0.05 }), tom(698, 0, 0.2, 0.11, { t: 0.09 })] },
  cata_fibra: { bus: 'efeitos', gap: 0.08, varia: 0.06, c: [ruido('bandpass', 1900, 1300, 0.1, 0.36, { a: 0.025 }), tom(330, 440, 0.06, 0.12), tom(622, 0, 0.15, 0.13, { t: 0.09 })] },
  arbusto: { bus: 'efeitos', gap: 0.2, varia: 0.08, c: [[0, 1900], [0.1, 1600], [0.19, 2100], [0.3, 1700]].map(([t, f], i) => ruido('bandpass', f, f * 0.75, 0.09 + i * 0.02, 0.42 - i * 0.05, { a: 0.025, t, q: 0.7 })) },

  // Bancada, terreno e obra. As notas são as do chamado da música (sol, dó, ré, mi).
  fazer: { bus: 'efeitos', gap: 0.3, varia: 0.03, c: [...[0, 0.15, 0.28].flatMap((t, i) => [tom(330 + i * 25, 215, 0.06, 0.34, { t }), ruido('lowpass', 1500, 700, 0.03, 0.55, { t })]), tom(1047, 0, 0.16, 0.12, { t: 0.44 }), tom(1568, 0, 0.4, 0.08, { t: 0.52 }), tom(784, 0, 0.4, 0.08, { t: 0.52 })] },
  ferramenta_nova: { bus: 'efeitos', gap: 0.5, varia: 0, abaixa: 1.4, c: [ruido('bandpass', 700, 1800, 0.12, 0.22, { a: 0.05 }), ...melodia(392, [0, 5, 7, 9], 0.1, 0.26, 0.15, { o: 'triangle', t0: 0.06 }), tom(784, 0, 0.8, 0.09, { t: 0.46 }), tom(1047, 0, 0.8, 0.07, { t: 0.46 })] },
  terreno: { bus: 'efeitos', gap: 0.3, varia: 0.04, c: [...[0, 0.17].flatMap((t, i) => [tom(210 + i * 20, 100, 0.1, 0.44, { t }), ruido('lowpass', 900, 380, 0.07, 0.7, { t })]), ruido('bandpass', 800, 1500, 0.12, 0.3, { a: 0.07, t: 0.31 }), tom(392, 0, 0.14, 0.12, { t: 0.46 }), tom(523, 0, 0.32, 0.13, { t: 0.55 })] },
  recolhe: { bus: 'efeitos', gap: 0.3, varia: 0.04, c: [tom(160, 330, 0.09, 0.32), ruido('lowpass', 800, 450, 0.08, 0.5), tom(190, 380, 0.09, 0.28, { t: 0.13 }), ruido('bandpass', 1500, 800, 0.13, 0.3, { a: 0.05, t: 0.22 })] },
  entrega: { bus: 'efeitos', gap: 0.15, varia: 0, c: [...[0, 0.09, 0.2].flatMap((t, i) => [tom(250 + i * 30, 165, 0.07, 0.34, { t }), ruido('lowpass', 1100, 500, 0.035, 0.5, { t })]), tom(523, 0, 0.14, 0.12, { t: 0.26 }), tom(784, 0, 0.32, 0.12, { t: 0.34 })] },
  festa: {
    bus: 'efeitos', gap: 2, varia: 0, abaixa: 3,
    c: [
      ...melodia(392, [0, 5, 7, 9, null, 7, 9, 12], 0.13, 0.32, 0.15, { o: 'triangle' }), tom(1047, 0, 1.1, 0.07, { t: 0.92 }), tom(659, 0, 1.1, 0.08, { t: 0.92 }),
      ...melodia(130.8, [0, null, 7, null, 12], 0.23, 0.34, 0.15),
      ...palmas(0.35, 2.4, 30, 0.62),
      ruido('bandpass', 2300, 1700, 0.7, 0.1, { a: 0.4, t: 0.7 }), // confete de folhas
    ],
  },

  // Água, horta e barquinho.
  encher: { bus: 'efeitos', gap: 0.5, varia: 0.04, c: [ruido('bandpass', 650, 1400, 0.62, 0.42, { a: 0.1 }), ...[0, 1, 2, 3, 4, 5].map((i) => tom(270 + i * 55, 430 + i * 75, 0.07, 0.19, { a: 0.012, t: 0.06 + i * 0.105 })), tom(784, 0, 0.25, 0.09, { t: 0.74 })] },
  colher: { bus: 'efeitos', gap: 0.1, varia: 0.06, c: [ruido('bandpass', 1900, 1300, 0.07, 0.3, { a: 0.02 }), tom(170, 600, 0.09, 0.42, { t: 0.06 }), ruido('lowpass', 800, 450, 0.06, 0.45, { t: 0.06 }), tom(784, 0, 0.18, 0.1, { t: 0.17 })] },
  sino: { bus: 'efeitos', gap: 2, varia: 0, abaixa: 1.6, c: [...sino(659.25, 0, 0.16), ...sino(523.25, 0.55, 0.16, 1.6)] },
  chegada: {
    bus: 'efeitos', gap: 2, varia: 0, abaixa: 2,
    c: [
      ruido('bandpass', 550, 1200, 0.45, 0.42, { a: 0.2 }), tom(200, 125, 0.11, 0.38, { t: 0.4 }), ruido('lowpass', 700, 350, 0.06, 0.6, { t: 0.4 }), tom(175, 115, 0.1, 0.2, { t: 0.62 }),
      ...sino(659.25, 0.6, 0.12), ...melodia(392, [0, 5, 9], 0.13, 0.4, 0.12, { o: 'triangle', t0: 0.95 }),
    ],
  },

  // Missões: papelzinho que desce; ao terminar, o chamado inteiro.
  missao_nova: { bus: 'efeitos', gap: 0.5, varia: 0, abaixa: 1, c: [ruido('bandpass', 1500, 2300, 0.13, 0.24, { a: 0.05 }), tom(392, 0, 0.2, 0.15, { o: 'triangle', t: 0.12 }), tom(587.3, 0, 0.5, 0.15, { o: 'triangle', t: 0.25 }), tom(784, 0, 0.5, 0.05, { t: 0.25 })] },
  missao_feita: { bus: 'efeitos', gap: 0.5, varia: 0, abaixa: 1.8, c: [...melodia(392, [0, 5, 7, 9, 12], 0.12, 0.34, 0.15, { o: 'triangle' }), tom(784, 0, 0.9, 0.08, { t: 0.5 }), tom(523.25, 0, 0.9, 0.1, { t: 0.5 }), tom(261.6, 0, 0.8, 0.12, { t: 0.5 })] },
  cadeado: { bus: 'efeitos', gap: 0.35, varia: 0.05, c: [0, 0.11].flatMap((t, i) => [tom(560 - i * 60, 430, 0.05, 0.28, { o: 'triangle', t }), tom(985, 0, 0.05, 0.05, { t }), ruido('bandpass', 1500, 900, 0.035, 0.5, { t })]) },
  cadeado_abre: { bus: 'efeitos', gap: 0.6, varia: 0, abaixa: 1.6, c: [...[0, 0.1, 0.2].map((t, i) => tom(480 + i * 60, 400, 0.03, 0.2, { o: 'triangle', t })), tom(330, 520, 0.07, 0.34, { t: 0.34 }), ruido('bandpass', 1500, 900, 0.045, 0.6, { t: 0.34 }), ...melodia(523.25, [0, 4, 7], 0.1, 0.42, 0.13, { o: 'triangle', t0: 0.5 })] },

  // Prefeitura em ruínas (pinga no balde) e abertura.
  goteira: { bus: 'perto', gap: 0.3, varia: 0.16, c: [tom(430, 820, 0.05, 0.3), tom(640, 560, 0.16, 0.07, { t: 0.02 }), tom(430, 780, 0.05, 0.07, { t: 0.19 })] },
  ondas: { bus: 'perto', gap: 6, varia: 0, abaixa: 6, c: [ruido('lowpass', 260, 620, 2.4, 1, { a: 1.5, q: 0.5 }), ruido('bandpass', 700, 1500, 2.2, 0.32, { a: 1.9, q: 0.5 }), ruido('lowpass', 260, 700, 2.8, 0.9, { a: 1.5, t: 3.2, q: 0.5 })] },
  olhos: { bus: 'efeitos', gap: 4, varia: 0, c: [tom(196, 0, 2.2, 0.12, { a: 0.7 }), tom(392, 0, 2, 0.09, { a: 0.9, t: 0.1 }), tom(587.3, 0, 1.9, 0.06, { a: 0.9, t: 0.5 }), tom(784, 0, 1.8, 0.04, { a: 0.8, t: 0.9 }), ruido('bandpass', 700, 1500, 0.9, 0.16, { a: 0.6 })] },
};
/** Nome novo que usa um som que já existe. */
const APELIDO = { ed_poe: 'place_furniture' };
const PISO_CASA = 9; // dentro de casa é sempre madeira
const BEBIDAS = /^(suco$|med_)/;

/** Evita som duplo: o da esquerda não toca se um da lista tocou há menos de JANELA s. */
const JANELA = 0.15;
/** Da história: quem já conta que entrou algo na mochila. */
const GANHOU = ['festa', 'missao_feita', 'ferramenta_nova', 'fazer', 'colher', 'terreno', 'recolhe', 'missao_nova'];
const CALADO_POR = {
  pickup: ['goal', 'coin', 'sleep', 'plant', 'prize', 'catch', 'bag_open', ...GANHOU], // a bolsinha já faz o som de guardar
  coin: ['goal', 'prize', 'festa', 'missao_feita'],
  catch: ['goal'],
  ui_select: ['ui_open', 'ui_close', 'coin', 'tv', 'radio', 'error'],
  ui_open: ['talk'],
  talk: ['ui_open'],
  entrega: ['festa'], sino: ['chegada'],
  cata_madeira: GANHOU, cata_pedra: GANHOU, cata_vidro: GANHOU, cata_fibra: GANHOU,
  goal: ['festa', 'missao_feita'],
  step_grama: ['land'], step_areia: ['land'], step_caminho: ['land'], step_madeira: ['land'], step_neve: ['land'],
};
/** Ordem de saída quando vários eventos chegam juntos (os mais importantes primeiro). */
const ORDEM = ['festa', 'fazer', 'ferramenta_nova', 'cadeado_abre', 'chegada', 'missao_feita', 'missao_nova', 'machado', 'toco', 'picareta', 'arvore_cai', 'toco_sai', 'pedra_quebra', 'arbusto', 'colher', 'terreno', 'recolhe', 'prize', 'goal', 'sleep', 'gift', 'catch', 'coin', 'plant', 'shake', 'muda', 'land'];
const MUDINHA = /^(muda|seed)_/; // itens que caem ao sacudir uma planta

/** Musiquinhas da história em fila, uma por vez: quanto cada uma ocupa (s). */
const FILA = { festa: 2.5, fazer: 0.6, ferramenta_nova: 1, cadeado_abre: 1.1, chegada: 1.6, missao_feita: 1.3, missao_nova: 0.8 };
const ESPERA_MAX = 6; // s; depois disso já não faz sentido tocar
const CATA = { tronco: 'madeira', galho: 'madeira', tabua: 'madeira', pedra: 'pedra', tijolo: 'pedra', ferro: 'pedra', prego: 'pedra', vidro: 'vidro' }; // o resto é macio (fibra)
const QUEDA = 0.95; // s: o que a árvore dá soa depois do "tum"

/** Paisagem sonora. Intervalos em segundos. */
const AMBIENTE = {
  marGrave: 1.0, marEspuma: 0.16, marLonge: 0.45, // marLonge = fração quando a água está longe
  alcanceMar: 5, // células
  dentro: { corte: 520, vol: 0.45 }, fora: { corte: 14000, vol: 1 },
  vento: { dia: 0.5, noite: 0.7, f: 430 }, // só no deserto, no lugar do mar
  passaro: [2.5, 8], grilo: [0.9, 2.6],
  chuva: { corpo: 0.42, brilho: 0.15, mar: 0.75, casa: 1.8, pingo: [0.18, 0.7] }, // mar = quanto sobra dele; casa = reforço no telhado (o filtro de dentro já abafa)
  neve: { vento: 0.26, mar: 0.5 }, inverno: { mar: 0.75 }, // no inverno tudo fica mais quieto
  ruina: { corte: 1500, vol: 0.55, goteira: [1.7, 4.2], chovendo: [0.7, 1.7] }, // prefeitura sem telhado: ouve-se mais de fora
  sono: { corte: 420, abre: 2.4, musica: 3.5 }, // abertura: tudo abafado até os olhos abrirem (sozinhos, após `abre` s); a música entra `musica` s depois
};

/** Música: acordes em semitons a partir do dó (quase só pentatônica). */
const MUSICA = {
  base: 261.63,
  acordes: [[0, 4, 7, 12], [-3, 0, 4, 9], [-7, 0, 4, 9], [-5, 2, 7, 9]],
  dia: { passo: 0.38, chance: 0.5, tom: 1, vol: 0.22 },
  noite: { passo: 0.6, chance: 0.32, tom: 0.75, vol: 0.18 },
  compasso: 8, frase: 8, // passos por compasso; compassos por frase
  pausa: [7, 15], // silêncio entre frases
  // Ilha do Recomeço: quanto menos cidade, mais vazia. Acordes abertos, passo lento e, no começo da frase, um chamado que sobe.
  vazio: {
    acordes: [[0, 7, 14, 16], [-5, 2, 7, 14], [-3, 4, 7, 12], [-7, 0, 7, 9]],
    passo: 1.35, chance: 0.5, cama: 0.7, pausa: 1.4,
    chamado: [-5, 0, 2, 4], chamadoVol: [0.1, 0.2],
    prefeitura: 0.3, cheia: 9, // a música volta 30% com a prefeitura e por inteiro com 9 construções prontas
  },
};

/** Murmúrio: "forma da boca" (Hz) por vogal. */
const BOCA = { a: 1000, e: 1250, i: 1600, o: 700, u: 480 };
const VOZ = { base: 235, dur: 0.075, gap: 0.045 };

// ------------------------------------------------------------- TOCADOR

const entre = ([a, b]) => a + Math.random() * (b - a);

export function createAudio(ctx) {
  let ac = null; // AudioContext, só nasce em unlock()
  let saida, filtroAmb, ganhoAmb, ganhoMar, ganhoVento, ganhoChuva, duck, chiado;
  const bus = {};
  const vozes = {};
  const volume = { musica: 1, efeitos: 1, ambiente: 1 }; // multiplicador de cada grupo
  let total = 0;
  const ultimo = {}; // nome -> instante do último toque
  const ultimoTom = {};
  const alvo = {}; // últimos alvos dos controles contínuos
  let ligado = false, abriuEm = 0, relogio = null;
  let fila = null;
  let tAmb = 0, proxPassaro = 2, proxGrilo = 1, proxPingo = 0;
  let proxGota = 1, livreEm = 0; // livreEm = quando acaba a última musiquinha da fila
  let sono = 0, dormiu = false; // sono > 0: abertura de olhos fechados, até esse instante
  let viva = 1; // 0 = ilha vazia, 1 = como na vila
  let proxNota = 1.5, passoMus = 0, notaAtual = 0, ultimaVoz = -1;

  const oculta = () => typeof document !== 'undefined' && document.hidden;
  const mudo = () => !!ctx.state?.muted;
  const pronto = () => !!ac && ligado && !mudo()
    && (ac.state === 'running' || performance.now() - abriuEm < 400);

  const historia = () => !!ctx.historia?.ativa;
  const naRuina = () => historia() && ctx.mode === 'dentro' && ctx.interior?.id === 'townhall' && !ctx.historia.pronta?.('townhall');

  /** Quanto da cidade já está de pé, de 0 a 1. Na vila é sempre 1. */
  function cidade() {
    if (!historia()) return 1;
    if (!ctx.historia.pronta?.('townhall')) return 0;
    let n = 0;
    for (const o of ctx.world?.objects ?? []) if (!o.obra && isBuilding(o.type)) n++;
    const V = MUSICA.vazio;
    return lerp(V.prefeitura, 1, clamp((n - 1) / (V.cheia - 1), 0, 1));
  }

  function noite() {
    const n = ctx.sky?.night;
    if (Number.isFinite(n)) return clamp(n, 0, 1);
    const h = ((ctx.state?.minutes ?? 480) / 60) % 24;
    return h >= 18 || h < 6 ? 1 : 0;
  }

  // ---- montagem
  function no(tipo, props, destino) {
    const n = ac[`create${tipo}`]();
    for (const k in props) {
      if (n[k] instanceof AudioParam) n[k].value = props[k];
      else n[k] = props[k];
    }
    if (destino) n.connect(destino);
    return n;
  }

  function montar() {
    saida = no('Gain', { gain: 0 }, ac.destination);
    const comp = no('DynamicsCompressor', { threshold: -18, knee: 12, ratio: 4, attack: 0.005, release: 0.2 }, saida);
    for (const g in GRUPOS) {
      for (const k of GRUPOS[g]) {
        bus[k] = no('Gain', { gain: BUS[k].vol * volume[g] });
        vozes[k] = 0;
      }
    }
    for (const k of ['passos', 'efeitos', 'vozes', 'interface']) bus[k].connect(comp);

    ganhoAmb = no('Gain', { gain: 1 }, comp);
    filtroAmb = no('BiquadFilter', { type: 'lowpass', frequency: AMBIENTE.fora.corte, Q: 0 }, ganhoAmb);
    bus.ambiente.connect(filtroAmb);
    bus.perto.connect(comp);

    // Música com um eco macio.
    duck = no('Gain', { gain: 1 }, comp);
    bus.musica.connect(duck);
    const eco = no('Delay', { delayTime: 0.41 });
    const ecoFiltro = no('BiquadFilter', { type: 'lowpass', frequency: 1500, Q: 0 }, eco);
    const volta = no('Gain', { gain: 0.3 }, ecoFiltro);
    bus.musica.connect(ecoFiltro);
    eco.connect(volta);
    eco.connect(no('Gain', { gain: 0.35 }, duck));

    // Ruído compartilhado por todos os sons.
    const n = ac.sampleRate * 3;
    chiado = ac.createBuffer(1, n, ac.sampleRate);
    const d = chiado.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

    // Mar: rumor grave + espuma, cada um ondulando num ritmo próprio.
    ganhoMar = no('Gain', { gain: 0.8 }, bus.ambiente);
    ondas('lowpass', 420, AMBIENTE.marGrave, 0.11);
    ondas('bandpass', 1500, AMBIENTE.marEspuma, 0.083);
    // Vento do deserto: sopro grave e um assobio, em rajadas lentas.
    ganhoVento = no('Gain', { gain: 0 }, bus.ambiente);
    ondas('bandpass', AMBIENTE.vento.f, 0.8, 0.07, ganhoVento);
    ondas('bandpass', AMBIENTE.vento.f * 2.6, 0.18, 0.13, ganhoVento);
    // Chuva macia: corpo grave e largo e um chiadinho fino, quase sem ondular.
    ganhoChuva = no('Gain', { gain: 0 }, bus.ambiente);
    ondas('lowpass', 900, AMBIENTE.chuva.corpo, 0.05, ganhoChuva, 0.12);
    ondas('bandpass', 3200, AMBIENTE.chuva.brilho, 0.09, ganhoChuva, 0.2);
  }

  /** Ruído contínuo; balanco = quanto o volume sobe e desce. */
  function ondas(tipo, f, v, ritmo, destino = ganhoMar, balanco = 0.4) {
    const g = no('Gain', { gain: v * (1 - balanco) }, destino);
    const filtro = no('BiquadFilter', { type: tipo, frequency: f, Q: 0.5 }, g);
    const fonte = no('BufferSource', { buffer: chiado, loop: true }, filtro);
    fonte.start(0, Math.random() * 2);
    const lfo = no('Oscillator', { frequency: ritmo }, no('Gain', { gain: v * balanco }, g.gain));
    lfo.start();
  }

  /** Liga/desliga com fade; parado, o contexto dorme e não gasta processador. */
  function sincronizar() {
    if (!ac) return;
    ligado = !mudo() && !oculta();
    clearTimeout(relogio);
    if (ligado) {
      abriuEm = performance.now();
      if (ac.state !== 'running') ac.resume().catch(() => {});
      saida.gain.setTargetAtTime(MASTER, ac.currentTime, 0.06);
    } else {
      saida.gain.setTargetAtTime(0, ac.currentTime, 0.04);
      relogio = setTimeout(() => { if (!ligado) ac.suspend().catch(() => {}); }, 250);
    }
  }

  // ---- uma voz = um conjunto de camadas; tudo é solto ao terminar
  function tocar(camadas, nomeBus, { vol = 1, pitch = 1, pan = 0, wait = 0 } = {}) {
    if (!camadas.length || total >= MAX_VOZES || vozes[nomeBus] >= BUS[nomeBus].max) return false;
    const t0 = ac.currentTime + 0.005 + wait;
    const grupo = no('Gain', { gain: vol }, pan ? null : bus[nomeBus]);
    let lado = null;
    if (pan) {
      lado = ac.createStereoPanner ? no('StereoPanner', { pan }, bus[nomeBus]) : bus[nomeBus];
      grupo.connect(lado);
    }
    total++;
    vozes[nomeBus]++;
    let restam = camadas.length;

    for (const c of camadas) {
      const t = t0 + c.t + (c.t0 || 0);
      const fim = t + c.a + c.d;
      const g = no('Gain', { gain: 0 }, grupo);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(c.v, t + c.a);
      g.gain.exponentialRampToValueAtTime(0.0001, fim);

      let fonte, filtro = null, freq;
      const tipoFiltro = c.n || c.lp;
      if (tipoFiltro) filtro = no('BiquadFilter', { type: c.n || 'lowpass', Q: c.q ?? 0.8 }, g);
      if (c.n) {
        fonte = no('BufferSource', { buffer: chiado, loop: true }, filtro);
        freq = filtro.frequency;
      } else {
        fonte = no('Oscillator', { type: c.o }, filtro || g);
        freq = fonte.frequency;
        if (filtro) filtro.frequency.value = c.lp;
      }
      freq.setValueAtTime(clamp(c.f * pitch, 20, 16000), t);
      if (c.to) freq.exponentialRampToValueAtTime(clamp(c.to * pitch, 20, 16000), fim);

      fonte.onended = () => {
        fonte.onended = null;
        fonte.disconnect();
        filtro?.disconnect();
        g.disconnect();
        if (--restam === 0) {
          grupo.disconnect();
          if (lado && lado !== bus[nomeBus]) lado.disconnect();
          total--;
          vozes[nomeBus]--;
        }
      };
      if (c.n) fonte.start(t, Math.random() * 2.5); // trecho sorteado: nunca sai igual
      else fonte.start(t);
      fonte.stop(fim + 0.02);
    }
    return true;
  }

  /** Tom sorteado, sempre diferente do anterior. */
  function sortearTom(nome, varia) {
    if (!varia) return 1;
    let p = 1 + (Math.random() * 2 - 1) * varia;
    const antes = ultimoTom[nome];
    if (antes && Math.abs(p - antes) < varia * 0.25) p = antes > 1 ? antes - varia * 0.6 : antes + varia * 0.6;
    ultimoTom[nome] = p;
    return p;
  }

  function play(nome, { vol = 1, pitch = 1, wait = 0 } = {}) {
    nome = APELIDO[nome] ?? nome;
    const s = SONS[nome];
    if (!s || !pronto()) return;
    const agora = ac.currentTime;
    if (agora - (ultimo[nome] ?? -99) < s.gap) return;
    const caladores = CALADO_POR[nome];
    if (caladores) for (const c of caladores) if (agora - (ultimo[c] ?? -99) < JANELA) return;
    const v = vol * (0.88 + Math.random() * 0.24);
    if (!tocar(s.c, s.bus, { vol: v, pitch: pitch * sortearTom(nome, s.varia), wait })) return;
    ultimo[nome] = agora;
    if (nome === 'ondas') { sono = agora + AMBIENTE.sono.abre; dormiu = true; tAmb = 0; }
    if (nome === 'olhos') { sono = 0; dormiu = true; tAmb = 0; proxNota = Math.max(proxNota, agora + AMBIENTE.sono.musica); }
    if (s.abaixa) {
      duck.gain.cancelScheduledValues(agora);
      duck.gain.setTargetAtTime(0.2, agora, 0.12);
      duck.gain.setTargetAtTime(1, agora + wait + s.abaixa, 0.7);
    }
  }

  /** Murmúrio de uma letra. Espaço e pontuação são pausas; "?" sobe o tom. */
  function voice(char, pitch = 1) {
    if (!char || !pronto()) return;
    const agora = ac.currentTime;
    if (agora - ultimaVoz < VOZ.gap) return;
    const l = String(char).normalize('NFD')[0].toLowerCase();
    const pergunta = l === '?';
    if (!pergunta && !/[a-z0-9]/.test(l)) return;
    ultimaVoz = agora;
    const cod = l.charCodeAt(0);
    const vogal = BOCA[l];
    const boca = vogal || 450 + hash(cod, 7) * 600;
    const p = clamp(Number(pitch) || 1, 0.4, 2.5);
    // Cada letra tem sua nota; um sorteio pequeno dá entonação.
    const f = VOZ.base * p * (0.92 + hash(cod, 3) * 0.2) * (0.97 + Math.random() * 0.06);
    tocar([{
      o: 'sawtooth', f, to: f * (pergunta ? 1.45 : vogal ? 1.05 : 0.93),
      a: 0.014, d: pergunta ? 0.14 : VOZ.dur, v: vogal || pergunta ? 0.3 : 0.2, t: 0,
      lp: boca * (0.8 + p * 0.2), q: 7,
    }], 'vozes');
  }

  // ---- ambiente
  function deslizar(chave, param, valor, tempo) {
    const antes = alvo[chave] ?? -99;
    if (antes === valor || (valor !== 0 && Math.abs(antes - valor) < 0.02)) return; // o zero sempre passa: nada fica chiando baixinho
    alvo[chave] = valor;
    param.setTargetAtTime(valor, ac.currentTime, tempo);
  }

  /** 1 = ao lado da água, marLonge = longe dela. Segue o terreno editado. */
  function pertoDoMar() {
    const pos = ctx.player?.pos, w = ctx.world;
    if (!pos || !w?.h) return 0.8;
    const cx = toCell(pos.x), cz = toCell(pos.z), r = AMBIENTE.alcanceMar;
    let melhor = r;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const d = Math.hypot(dx, dz);
        if (d < melhor && w.h(cx + dx, cz + dz) === 0) melhor = d;
      }
    }
    return lerp(1, AMBIENTE.marLonge, clamp((melhor - 1) / (r - 1), 0, 1));
  }

  function passaro() {
    const base = 1900 + Math.random() * 1300;
    const n = 2 + Math.floor(Math.random() * 4);
    const passo = 0.09 + Math.random() * 0.07;
    const sobe = Math.random() < 0.5;
    const c = [];
    for (let i = 0; i < n; i++) {
      const f = base * (1 + (Math.random() - 0.5) * 0.22);
      c.push(tom(f, f * (sobe ? 1.25 : 0.8), passo * 0.75, 0.09, { a: 0.015, t: i * passo }));
    }
    tocar(c, 'ambiente', { vol: 0.5 + Math.random() * 0.5, pan: Math.random() * 1.4 - 0.7 });
  }

  function grilo() {
    const f = 3700 + Math.random() * 700;
    const n = 3 + Math.floor(Math.random() * 3);
    const c = [];
    for (let i = 0; i < n; i++) c.push(tom(f, 0, 0.035, 0.05, { a: 0.012, t: i * 0.062 }));
    tocar(c, 'ambiente', { vol: 0.5 + Math.random() * 0.5, pan: Math.random() * 1.6 - 0.8 });
  }

  /** Pingo solto; dentro de casa, um toque grave no telhado (o filtro come os agudos). */
  function pingo(dentro, forca) {
    const f = dentro ? 260 + Math.random() * 160 : 900 + Math.random() * 1100;
    tocar([tom(f, f * (dentro ? 0.7 : 1.35), 0.045, dentro ? 0.16 : 0.035)], 'ambiente', { vol: forca * (0.4 + Math.random() * 0.6), pan: Math.random() * 1.4 - 0.7 });
  }

  function atualizarAmbiente(dt, n) {
    const agora = ac.currentTime;
    const deserto = ctx.mode === 'dentro' && !!ctx.interior?.aberto, dentro = ctx.mode === 'dentro' && !deserto;
    // No deserto não há estação nem chuva.
    const A = AMBIENTE, estacao = deserto ? 1 : ctx.tempo?.estacao ?? 0, cai = deserto ? 0 : clamp(ctx.tempo?.cai ?? 0, 0, 1);
    const inverno = estacao === 3, chuva = inverno ? 0 : cai, neve = inverno ? cai : 0;
    const ruina = naRuina();
    if (sono && agora >= sono) play('olhos'); // ninguém chamou: abrem sozinhos
    tAmb -= dt;
    if (tAmb <= 0) {
      tAmb = 0.4;
      const a = ruina ? A.ruina : dentro ? AMBIENTE.dentro : AMBIENTE.fora;
      const abrindo = historia() && !sono && agora - (ultimo.olhos ?? -99) < 4;
      deslizar('corte', filtroAmb.frequency, sono ? A.sono.corte : a.corte, abrindo ? 0.9 : 0.25);
      deslizar('amb', ganhoAmb.gain, a.vol, 0.3);
      deslizar('vento', ganhoVento.gain, deserto ? lerp(A.vento.dia, A.vento.noite, n) : neve * A.neve.vento, 0.6);
      deslizar('chuva', ganhoChuva.gain, chuva * (dentro ? A.chuva.casa : 1), 0.5);
      const calma = inverno ? lerp(A.inverno.mar, A.neve.mar, neve) : lerp(1, A.chuva.mar, chuva);
      if (deserto) deslizar('mar', ganhoMar.gain, 0, 0.4);
      else if (!dentro) deslizar('mar', ganhoMar.gain, pertoDoMar() * lerp(1, 0.85, n) * calma, 0.8);
    }
    // Dentro de casa eles seriam inaudíveis pelo filtro: nem criamos.
    if (agora >= proxPassaro) {
      proxPassaro = agora + entre(AMBIENTE.passaro);
      if (!dentro && !inverno && Math.random() > n * 1.2 + chuva * 2 + (deserto ? 0.6 : 0)) passaro();
    }
    if (agora >= proxGrilo) {
      proxGrilo = agora + entre(AMBIENTE.grilo);
      if (!dentro && estacao < 2 && Math.random() < n - chuva * 2) grilo(); // só na primavera e no verão
    }
    if (ruina && agora >= proxGota) {
      proxGota = agora + entre(chuva > 0.15 ? A.ruina.chovendo : A.ruina.goteira);
      play('goteira', { vol: 0.7 + Math.random() * 0.3 });
    }
    if (chuva > 0.15 && agora >= proxPingo) {
      proxPingo = agora + entre(A.chuva.pingo);
      pingo(dentro, chuva);
    }
  }

  // ---- música
  function atualizarMusica(n) {
    const agora = ac.currentTime;
    if (agora < proxNota - 0.08 || sono) return;
    const wait = Math.max(0, proxNota - agora);
    const M = MUSICA;
    const estilo = n > 0.5 ? M.noite : M.dia;
    const pos = passoMus % M.compasso;
    const compasso = Math.floor(passoMus / M.compasso);
    if (pos === 0) viva = cidade();
    const V = M.vazio, vazio = 1 - viva; // 0 na vila: nada muda
    const acordes = vazio > 0.5 ? V.acordes : M.acordes;
    const acorde = acordes[Math.floor(compasso / 2) % acordes.length];
    const base = M.base * estilo.tom;

    if (pos === 0 && compasso % 2 === 0) {
      // Cama grave, entra e sai devagar.
      tocar([
        tom(semi(base / 2, acorde[0]), 0, 3.6, 0.2, { a: 0.9 }),
        tom(semi(base / 2, acorde[2]), 0, 3.2, 0.1, { a: 1.1 }),
      ], 'musica', { wait, vol: lerp(1, V.cama, vazio) });
    }
    const chama = vazio > 0.1 && compasso % 4 === 0 && pos < V.chamado.length;
    if (chama) {
      // O chamado: as mesmas notas de "missão feita" e da festa, que um dia enchem a ilha.
      const f = semi(base, V.chamado[pos]), v = lerp(...V.chamadoVol, vazio);
      tocar([tom(f, 0, pos === 3 ? 2.6 : 1.4, v, { o: 'triangle', a: 0.03 }), tom(f * 2, 0, 0.8, v * 0.2, { a: 0.03 })], 'musica', { wait });
    } else if (pos === 0 || Math.random() < estilo.chance * (pos % 2 ? 0.6 : 1) * lerp(1, V.chance, vazio)) {
      notaAtual = (notaAtual + 1 + Math.floor(Math.random() * 2)) % acorde.length;
      const f = semi(base, acorde[notaAtual] + (n <= 0.5 && Math.random() < 0.2 ? 12 : 0));
      const v = estilo.vol * (0.7 + Math.random() * 0.3);
      tocar([
        tom(f, 0, 1.5, v, { o: 'triangle', a: 0.018 }),
        tom(f * 2, 0, 0.5, v * 0.18, { a: 0.012 }),
      ], 'musica', { wait });
    }

    passoMus++;
    // Se o jogo engasgou, recomeça do agora em vez de despejar notas atrasadas.
    proxNota = Math.max(proxNota, agora - 0.1) + estilo.passo * lerp(1, V.passo, vazio);
    if (passoMus >= M.compasso * M.frase) {
      passoMus = 0;
      proxNota += entre(M.pausa) * lerp(1, V.pausa, vazio);
    }
  }

  // ---- eventos: juntam-se os do mesmo instante e sai um som só
  function pedir(nome, opts = {}) {
    if (!pronto()) return;
    if (!fila) {
      fila = new Map();
      queueMicrotask(esvaziar);
    }
    if (!fila.has(nome)) fila.set(nome, opts);
  }

  function esvaziar() {
    const f = fila;
    fila = null;
    if (f.has('muda')) {
      if (f.has('shake')) f.get('muda').wait = 0.35; // cai depois das folhas
      else { f.delete('muda'); f.set('pickup', {}); } // comprada ou guardada: um item como outro
    }
    if (f.has('shake') && f.has('pickup')) f.get('pickup').wait = 0.3; // folhas, depois o item
    if (historia()) arrumar(f);
    for (const nome of ORDEM) {
      if (f.has(nome)) {
        if (FILA[nome] && !emFila(nome, f.get(nome))) { f.delete(nome); continue; }
        play(nome, f.get(nome));
        f.delete(nome);
      }
    }
    for (const [nome, opts] of f) play(nome, opts);
  }

  /** História: o que caiu soa depois da queda (ou das folhas); de vários materiais juntos saem dois sons, um atrás do outro. */
  function arrumar(f) {
    const depois = f.has('arvore_cai') ? QUEDA : f.has('pedra_quebra') ? 0.5 : f.has('shake') || f.has('arbusto') ? 0.3 : f.has('toco_sai') ? 0.22 : 0;
    const itens = [...f.keys()].filter((k) => k.startsWith('cata_') || (depois && k === 'pickup'));
    itens.forEach((k, i) => { if (i > 1) f.delete(k); else f.set(k, { ...f.get(k), wait: depois + i * 0.11 }); });
  }
  /** Marca a vez de uma musiquinha: ela espera a anterior acabar. false = esperaria demais. */
  function emFila(nome, opts) {
    if (!pronto()) return false;
    const agora = ac.currentTime, wait = Math.max(opts.wait ?? 0, livreEm - agora);
    if (wait > ESPERA_MAX) return false;
    opts.wait = wait;
    livreEm = agora + wait + FILA[nome];
    return true;
  }

  const ev = ctx.events;
  ev.on('step', ({ kind, run }) => {
    const dentro = ctx.mode === 'dentro', piso = KINDS[dentro ? ctx.interior?.piso ?? PISO_CASA : kind];
    const som = !dentro && ctx.tempo?.neve && piso?.grama ? 'neve' : piso?.som ?? 'grama'; // no inverno a grama tem neve
    pedir(`step_${som}`, run ? { vol: 1.25, pitch: 1.06 } : {});
  });
  ev.on('jump', () => pedir('jump'));
  ev.on('land', () => pedir('land'));
  ev.on('terrain', ({ op, cx, cz }) => {
    if (ctx.editor?.ativo) return; // o modo edição toca os próprios sons
    if (op === 'land' || op === 'beach') { // pá da história: encher o mar
      pedir('build', { vol: 0.8 });
      const w = ctx.world;
      if (w?.h && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, z]) => w.h(cx + x, cz + z) === 0)) pedir('splash', { vol: 0.4, wait: 0.03 });
      return;
    }
    if (op === 'bridge') { pedir('ed_ponte'); return; }
    if (op === 'till' || op === 'untill') { pedir('hoe', op === 'till' ? {} : { vol: 0.8, pitch: 0.9 }); return; }
    const h = ctx.world?.h?.(cx, cz);
    if (op === 'raise') {
      pedir('build');
      if (h === 1) pedir('splash', { vol: 0.5, wait: 0.02 }); // era água
    } else if (op === 'lower') {
      pedir('dig');
      if (h === 0) pedir('splash', { wait: 0.12 }); // virou água
    } else pedir('build', { vol: 0.65, pitch: 1.3 });
  });
  ev.on('water', () => pedir('water'));
  ev.on('plant', () => pedir('plant'));
  ev.on('shake', ({ obj } = {}) => pedir(historia() && /^bush/.test(obj?.type) ? 'arbusto' : 'shake'));
  ev.on('item', ({ id } = {}) => {
    if (historia() && ITEMS[id]?.tipo === 'material') pedir(`cata_${CATA[id] ?? 'fibra'}`, {});
    else pedir(MUDINHA.test(id) ? 'muda' : 'pickup', {});
  });
  ev.on('coins', () => pedir('coin'));
  ev.on('sell', () => pedir('coin'));
  ev.on('buy', () => pedir('coin'));
  const passagem = (e) => pedir(e?.onde === 'portal' ? 'portal' : 'door');
  ev.on('enter', passagem);
  ev.on('exit', passagem);
  ev.on('talk', () => pedir('talk'));
  ev.on('goal', () => pedir('goal'));
  ev.on('sleep', () => pedir('sleep'));
  ev.on('eat', ({ id }) => pedir(BEBIDAS.test(id) ? 'drink' : 'eat'));
  ev.on('gift', () => pedir('gift'));
  ev.on('prize', () => pedir('prize'));
  // Peixe: fishing.js já tocou `catch` ao mostrar; aqui só o bicho pego na rede.
  ev.on('catch', ({ id }) => { if (String(id).startsWith('bicho_')) pedir('catch', { pitch: 1.12 }); });

  // Ilha do Recomeço (contrato 1.0, seção 5). Na vila estes eventos não existem.
  ev.on('golpe', ({ obj, falta, material } = {}) => {
    const pitch = 1 + 0.03 * clamp(Number(falta) || 0, 0, 4); // desce um pouquinho a cada batida: está quase
    if (material === 'pedra') pedir('picareta', { pitch });
    else pedir(obj?.corte !== undefined ? 'toco' : 'machado', { pitch });
  });
  ev.on('corte', ({ obj, resto } = {}) => {
    if (obj?.type === 'rock') pedir('pedra_quebra', resto ? { vol: 0.7, pitch: 1.15 } : {});
    else pedir(resto ? 'toco_sai' : 'arvore_cai');
  });
  ev.on('fazer', () => pedir('fazer'));
  ev.on('ferramenta', () => pedir('ferramenta_nova'));
  ev.on('obra', ({ obj, fase } = {}) => {
    if (fase === 'terreno') pedir('terreno');
    else if (fase === 'recolhida') pedir('recolhe');
    else if (fase === 'pronta') pedir('festa');
    else if (fase === 'material') pedir('entrega', { pitch: 0.94 + 0.25 * clamp(ctx.obra?.progresso?.(obj) || 0, 0, 1) }); // sobe conforme a obra enche
  });
  ev.on('historia', ({ id, fase } = {}) => {
    if (sono || (id === 'acordar' && fase === 'aberta')) return; // acordar não tem fanfarra
    if (fase === 'feita') pedir('missao_feita');
    else if (fase === 'aberta') pedir('missao_nova'); // 'conta' fica em silêncio: o material já fez o som dele
  });
  ev.on('encheu', () => pedir('encher'));
  ev.on('colheita', () => pedir('colher'));
  ev.on('barco', () => pedir('sino'));
  ev.on('chegada', () => pedir('chegada'));
  ev.on('abriu', ({ chave } = {}) => { if (chave === 'placa') pedir('cadeado_abre'); });
  ev.on('acordou', () => { if (sono) play('olhos'); }); // pulou a abertura

  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', sincronizar);

  return {
    /** Chamar em todo primeiro gesto (pode repetir sem problema). */
    unlock() {
      if (!ac) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return;
        try {
          ac = new AC();
          montar();
        } catch (e) {
          console.warn('Som indisponível:', e);
          ac?.close?.().catch(() => {});
          ac = null;
          return;
        }
        sincronizar();
      } else if (!ligado || ac.state !== 'running') sincronizar();
    },
    play,
    voice,
    /** O mudo do jogo e a opção de som são uma coisa só. */
    setMuted(b) {
      if (ctx.state) ctx.state.muted = !!b;
      sincronizar();
      ctx.options?.set('som', !b);
    },
    /** grupo: 'musica' | 'efeitos' | 'ambiente'; v: 0..1. */
    setVolume(grupo, v) {
      if (!GRUPOS[grupo] || !Number.isFinite(v)) return;
      volume[grupo] = (clamp(v, 0, 1) / PADRAO) ** 1.6; // o ouvido percebe em curva
      if (ac) for (const k of GRUPOS[grupo]) bus[k].gain.setTargetAtTime(BUS[k].vol * volume[grupo], ac.currentTime, 0.04);
    },
    update(dt) {
      if (!ac) return;
      if (ligado === (mudo() || oculta())) { // state.muted mudou por fora
        sincronizar();
        ctx.options?.set('som', !mudo());
      }
      if (!ligado || ac.state !== 'running') return;
      const n = noite();
      if (!dormiu && historia() && ctx.save && ctx.abertura?.deve) { dormiu = true; play('ondas'); } // a abertura começou
      atualizarAmbiente(dt, n);
      atualizarMusica(n);
    },
    /** Para teste no console: vozes ativas. */
    info: () => ({ estado: ac?.state ?? 'sem contexto', total, ...vozes, volume: { ...volume } }),
  };
}
