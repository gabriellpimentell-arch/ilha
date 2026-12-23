// Animação procedural do rig de peças rígidas (jogador e vizinhos).
// Cada quadro monta uma pose do zero (valores somados ao repouso guardado): nada acumula.
//
// Sinais (regra da mão direita; modelo olha para +Z, esquerda dele = +X, braço pende para -Y):
//   rx < 0 em braço/perna = para a frente; rx > 0 em corpo/cabeça = inclina para a frente
//   rz > 0 abre o braço ESQUERDO; rz < 0 abre o DIREITO
//   ry > 0 vira para a esquerda do personagem
import { Euler, Quaternion } from 'three';
import { clamp, lerp, damp } from './core.js';
import { createFace } from './face.js';

const TAU = Math.PI * 2;
const FADE = 0.15;

// ---------- canais da pose ----------
const PARTS = ['root', 'body', 'head', 'armL', 'armR', 'legL', 'legR', 'tail', 'earL', 'earR', 'handR'];
const CH = ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'sq']; // sq = estica (+) ou amassa (-), mantendo o volume
const C = { eyes: PARTS.length * CH.length, mouth: PARTS.length * CH.length + 1 }; // 0 = normal, -1 = fechado
PARTS.forEach((p, i) => CH.forEach((c, j) => { C[p + '.' + c] = i * CH.length + j; }));
const SIZE = C.mouth + 1;

const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** Lê uma trilha [t0,v0, t1,v1, ...] com suavização; depois do fim mantém o último valor. */
function sample(k, t) {
  if (t <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) {
    if (t < k[i]) return lerp(k[i - 1], k[i + 1], smooth((t - k[i - 2]) / (k[i] - k[i - 2])));
  }
  return k[k.length - 1];
}

// ---------- ações: duração, instante do impacto e trilhas ----------
// hold = a pose fica até mover, outra ação ou rig.stop() (onDone avisa quando terminou de entrar nela).
// loop(P, t) = movimento contínuo somado enquanto a ação durar.
const ACTIONS = {
  dig: {
    dur: 0.5, hit: 0.2,
    tracks: {
      'armR.rx': [0, 0, 0.12, -2.3, 0.2, -0.55, 0.29, -0.6, 0.39, -1.15, 0.5, 0],
      'armL.rx': [0, 0, 0.12, -2.1, 0.2, -0.65, 0.29, -0.7, 0.39, -1.15, 0.5, 0],
      'armR.rz': [0, 0, 0.1, 0.18, 0.39, 0.18, 0.5, 0],
      'armL.rz': [0, 0, 0.1, -0.35, 0.39, -0.35, 0.5, 0],
      'body.rx': [0, 0, 0.12, -0.18, 0.2, 0.42, 0.29, 0.38, 0.5, 0],
      'body.py': [0, 0, 0.12, 0.01, 0.2, -0.04, 0.29, -0.04, 0.5, 0],
      'head.rx': [0, 0, 0.12, 0.12, 0.2, -0.2, 0.5, 0],
      'root.sq': [0, 0, 0.12, 0.05, 0.2, -0.1, 0.33, 0.03, 0.5, 0],
      eyes: [0, 0, 0.14, 0, 0.2, -0.6, 0.3, -0.5, 0.4, 0],
      mouth: [0, 0, 0.14, 0, 0.2, -0.6, 0.38, -0.6, 0.45, 0],
    },
  },
  build: {
    dur: 0.5, hit: 0.2,
    tracks: {
      'armR.rx': [0, 0, 0.1, 0.55, 0.2, -1.75, 0.3, -1.6, 0.5, 0],
      'armL.rx': [0, 0, 0.1, 0.4, 0.2, -1.6, 0.3, -1.45, 0.5, 0],
      'armL.rz': [0, 0, 0.2, -0.25, 0.3, -0.25, 0.5, 0],
      'body.rx': [0, 0, 0.1, 0.34, 0.2, -0.12, 0.3, -0.08, 0.5, 0],
      'body.ry': [0, 0, 0.1, -0.25, 0.2, 0.12, 0.5, 0],
      'body.py': [0, 0, 0.1, -0.05, 0.2, 0.01, 0.5, 0],
      'head.rx': [0, 0, 0.1, -0.15, 0.2, 0.15, 0.5, 0],
      'root.sq': [0, 0, 0.1, -0.1, 0.2, 0.09, 0.32, -0.03, 0.5, 0],
    },
  },
  water: {
    dur: 1.1, hit: 0.45,
    tracks: {
      'armR.rx': [0, 0, 0.14, 0.2, 0.36, -1.25, 0.85, -1.2, 1.1, 0],
      'armL.rx': [0, 0, 0.36, 0.2, 0.85, 0.2, 1.1, 0],
      'armL.rz': [0, 0, 0.36, 0.4, 0.85, 0.35, 1.1, 0],
      // compensa o braço e tomba o bico do regador para a frente e para baixo
      'handR.rx': [0, 0, 0.14, 0, 0.36, 1.2, 0.46, 1.8, 0.58, 1.65, 0.7, 1.85, 0.82, 1.7, 1.02, 0],
      'body.rx': [0, 0, 0.14, -0.06, 0.4, 0.2, 0.85, 0.2, 1.1, 0],
      'body.ry': [0, 0, 0.4, 0.14, 0.6, 0.02, 0.82, 0.16, 1.1, 0],
      'head.rx': [0, 0, 0.4, 0.14, 0.85, 0.14, 1.1, 0],
      'head.rz': [0, 0, 0.4, 0.1, 0.85, 0.1, 1.1, 0],
    },
  },
  plant: {
    dur: 0.8, hit: 0.36,
    tracks: {
      'armR.rx': [0, 0, 0.12, -0.5, 0.34, -1.15, 0.45, -0.85, 0.54, -1.15, 0.62, -0.9, 0.8, 0],
      'armL.rx': [0, 0, 0.12, -0.5, 0.34, -1.15, 0.45, -1.15, 0.54, -0.9, 0.62, -1.15, 0.8, 0],
      'armR.rz': [0, 0, 0.3, 0.2, 0.62, 0.2, 0.8, 0],
      'armL.rz': [0, 0, 0.3, -0.2, 0.62, -0.2, 0.8, 0],
      'body.rx': [0, 0, 0.1, -0.08, 0.34, 0.7, 0.62, 0.66, 0.8, 0],
      'body.py': [0, 0, 0.34, -0.07, 0.62, -0.07, 0.8, 0],
      'body.pz': [0, 0, 0.34, -0.05, 0.62, -0.05, 0.8, 0],
      'head.rx': [0, 0, 0.34, -0.15, 0.62, -0.1, 0.8, 0],
      'root.sq': [0, 0, 0.34, -0.07, 0.45, -0.03, 0.54, -0.07, 0.68, 0.04, 0.8, 0],
    },
  },
  shake: {
    dur: 0.72, hit: 0.27,
    tracks: {
      'armR.rx': [0, 0, 0.12, -1.35, 0.57, -1.45, 0.72, 0],
      'armL.rx': [0, 0, 0.12, -1.35, 0.57, -1.45, 0.72, 0],
      'body.pz': [0, 0, 0.12, -0.06, 0.2, 0.07, 0.27, -0.05, 0.35, 0.07, 0.42, -0.05, 0.5, 0.06, 0.57, -0.03, 0.72, 0],
      'body.rx': [0, 0, 0.12, -0.14, 0.2, 0.2, 0.27, -0.1, 0.35, 0.2, 0.42, -0.1, 0.5, 0.18, 0.57, -0.04, 0.72, 0],
      // a cabeça responde um pouco depois do corpo
      'head.rx': [0, 0, 0.16, 0.1, 0.24, -0.16, 0.31, 0.12, 0.39, -0.16, 0.46, 0.12, 0.54, -0.12, 0.72, 0],
      'root.sq': [0, 0, 0.12, -0.06, 0.57, -0.03, 0.64, 0.03, 0.72, 0],
      eyes: [0, 0, 0.12, -0.55, 0.57, -0.55, 0.68, 0],
    },
  },
  pickup: {
    dur: 0.65, hit: 0.24,
    tracks: {
      'armR.rx': [0, 0, 0.08, 0.2, 0.24, -0.95, 0.4, -2.2, 0.52, -2.1, 0.65, 0],
      'armR.rz': [0, 0, 0.24, 0.15, 0.4, 0, 0.65, 0],
      'armL.rx': [0, 0, 0.24, 0.35, 0.4, -0.15, 0.65, 0],
      'armL.rz': [0, 0, 0.24, 0.3, 0.4, 0.2, 0.65, 0],
      'body.rx': [0, 0, 0.08, -0.06, 0.24, 0.68, 0.4, -0.08, 0.65, 0],
      'body.py': [0, 0, 0.24, -0.07, 0.4, 0.01, 0.65, 0],
      'head.rx': [0, 0, 0.24, -0.1, 0.4, -0.18, 0.52, -0.16, 0.65, 0],
      'root.sq': [0, 0, 0.24, -0.08, 0.38, 0.08, 0.5, -0.02, 0.65, 0],
    },
  },
  wave: {
    dur: 1.25, hit: 0.3,
    tracks: {
      // aberto para o lado e à frente: mais alto, a mão some atrás da cabeça grande
      'armR.rz': [0, 0, 0.08, 0.12, 0.24, -1.7, 0.38, -0.95, 0.52, -1.7, 0.66, -0.95, 0.8, -1.7, 0.95, -1.2, 1.25, 0],
      'armR.rx': [0, 0, 0.24, -0.5, 0.95, -0.5, 1.25, 0],
      'armL.rz': [0, 0, 0.24, 0.2, 0.95, 0.2, 1.25, 0],
      'body.rz': [0, 0, 0.24, -0.08, 0.95, -0.08, 1.25, 0],
      'head.rz': [0, 0, 0.28, 0.14, 0.6, 0.08, 0.95, 0.14, 1.25, 0],
      'head.rx': [0, 0, 0.28, -0.1, 0.95, -0.1, 1.25, 0],
      'root.sq': [0, 0, 0.08, -0.05, 0.22, 0.05, 0.36, 0, 1.25, 0],
      eyes: [0, 0, 0.3, 0, 0.36, -0.75, 0.85, -0.75, 0.92, 0],
      mouth: [0, 0, 0.24, 0.6, 0.95, 0.6, 1.2, 0],
    },
  },
  happy: {
    dur: 0.62, hit: 0.1,
    tracks: {
      'root.py': [0, 0, 0.1, 0, 0.25, 0.28, 0.4, 0],
      'root.sq': [0, 0, 0.1, -0.12, 0.19, 0.12, 0.34, 0.05, 0.43, -0.12, 0.53, 0.04, 0.62, 0],
      'armL.rz': [0, 0, 0.1, 0.15, 0.22, 2.2, 0.4, 2, 0.62, 0],
      'armR.rz': [0, 0, 0.1, -0.15, 0.22, -2.2, 0.4, -2, 0.62, 0],
      'legL.rx': [0, 0, 0.1, 0, 0.25, 0.5, 0.4, 0],
      'legR.rx': [0, 0, 0.1, 0, 0.25, 0.5, 0.4, 0],
      'body.rx': [0, 0, 0.1, 0.16, 0.25, -0.1, 0.43, 0.1, 0.62, 0],
      'head.rx': [0, 0, 0.1, 0.08, 0.27, -0.2, 0.45, 0.05, 0.62, 0],
      eyes: [0, 0, 0.12, -0.75, 0.5, -0.75, 0.6, 0],
      mouth: [0, 0, 0.12, 0.8, 0.5, 0.8, 0.62, 0],
    },
  },
  sit: {
    // origem do grupo = superfície do assento (ou o chão, para sentar no chão)
    dur: 0.35, hit: 0.2, hold: true,
    tracks: {
      'root.py': [0, 0, 0.14, 0.1, 0.28, 0],
      'root.sq': [0, 0, 0.07, -0.06, 0.16, 0.05, 0.28, -0.07, 0.35, 0],
      'legL.rx': [0, 0, 0.28, -1.42], 'legR.rx': [0, 0, 0.28, -1.42],
      'legL.rz': [0, 0, 0.28, 0.1], 'legR.rz': [0, 0, 0.28, -0.1],
      'armL.rx': [0, 0, 0.28, -0.5], 'armR.rx': [0, 0, 0.28, -0.5],
      'body.rx': [0, 0, 0.2, 0.12, 0.35, -0.06],
    },
  },
  sleep: {
    // deita de costas com a origem nos pés; a cabeça vai para TRÁS (-Z do personagem).
    // lift = meia espessura do corpo, para não afundar no colchão.
    dur: 0.5, hit: 0.3, hold: true, lift: 0.14,
    tracks: {
      'root.rx': [0, 0, 0.4, -Math.PI / 2],
      'root.py': [0, 0, 0.18, 0.12, 0.4, 0],
      'armL.rz': [0, 0, 0.4, 0.28], 'armR.rz': [0, 0, 0.4, -0.28],
      'legL.rz': [0, 0, 0.4, 0.08], 'legR.rz': [0, 0, 0.4, -0.08],
      'head.rz': [0, 0, 0.5, 0.1],
      eyes: [0, 0, 0.2, 0, 0.4, -0.93],
    },
  },
  // Rede e vara pendem da mão (-Y). O ângulo final delas é braço + mão + corpo: 0 = para baixo,
  // -1,57 = para a frente, -3,14 = para cima.
  net: {
    dur: 0.62, hit: 0.27,
    tracks: {
      'armR.rx': [0, 0, 0.17, -2.45, 0.27, -1.15, 0.42, -1.1, 0.62, -0.9],
      'armR.rz': [0, 0, 0.17, -0.3, 0.27, 0.2, 0.42, 0.2, 0.62, 0],
      'handR.rx': [0, 0, 0.17, -0.9, 0.27, -0.25, 0.34, -0.4, 0.42, -0.35, 0.62, -1.5], // termina com a rede erguida
      'armL.rx': [0, 0, 0.17, -1.2, 0.27, -0.75, 0.42, -0.7, 0.62, 0],
      'armL.rz': [0, 0, 0.17, 0.35, 0.27, 0.1, 0.42, 0.1, 0.62, 0],
      'body.rx': [0, 0, 0.17, -0.24, 0.27, 0.42, 0.42, 0.36, 0.62, 0],
      'body.ry': [0, 0, 0.17, -0.3, 0.27, 0.22, 0.42, 0.18, 0.62, 0],
      'body.py': [0, 0, 0.17, 0.02, 0.27, -0.05, 0.42, -0.04, 0.62, 0],
      'head.rx': [0, 0, 0.17, 0.1, 0.27, -0.22, 0.42, -0.1, 0.62, 0],
      'legL.rx': [0, 0, 0.27, -0.4, 0.42, -0.35, 0.62, 0],
      'legR.rx': [0, 0, 0.27, 0.35, 0.42, 0.3, 0.62, 0],
      'root.sq': [0, 0, 0.16, 0.08, 0.27, -0.11, 0.38, 0.03, 0.5, 0],
      eyes: [0, 0, 0.18, 0, 0.26, -0.6, 0.4, -0.5, 0.5, 0],
      mouth: [0, 0, 0.14, 0.5, 0.3, 0.7, 0.45, 0.3, 0.6, 0],
    },
  },
  cast: { // termina na pose de `fishing`
    dur: 0.95, hit: 0.72,
    tracks: {
      'armR.rx': [0, 0, 0.3, -2.5, 0.38, -2.4, 0.48, -0.95, 0.62, -1.1, 0.95, -1],
      'armR.rz': [0, 0, 0.3, -0.3, 0.48, 0.15, 0.95, 0.15],
      'handR.rx': [0, 0, 0.3, -1.15, 0.38, -1.2, 0.48, -0.7, 0.6, -1.4, 0.95, -1.25],
      'armL.rx': [0, 0, 0.3, -0.6, 0.48, -0.95, 0.95, -0.85],
      'armL.rz': [0, 0, 0.3, 0.5, 0.48, -0.2, 0.95, -0.35],
      'body.rx': [0, 0, 0.3, -0.24, 0.38, -0.24, 0.48, 0.3, 0.66, 0.1, 0.95, 0],
      'body.ry': [0, 0, 0.3, -0.3, 0.48, 0.2, 0.7, 0.05, 0.95, 0],
      'head.rx': [0, 0, 0.3, 0.12, 0.48, -0.2, 0.7, 0.02, 0.95, 0],
      'root.sq': [0, 0, 0.3, 0.06, 0.38, 0.04, 0.48, -0.1, 0.62, 0.04, 0.78, 0],
      eyes: [0, 0, 0.36, 0, 0.42, -0.6, 0.52, -0.5, 0.6, 0],
      mouth: [0, 0, 0.36, 0, 0.44, 0.55, 0.62, 0.5, 0.8, 0],
    },
  },
  fishing: {
    dur: 0.25, hit: 0.1, hold: true,
    tracks: {
      'armR.rx': [0, -1], 'armR.rz': [0, 0.15], 'handR.rx': [0, -1.25],
      'armL.rx': [0, -0.85], 'armL.rz': [0, -0.35],
    },
    loop(P, t) { // a vara respira e o peso troca de lado bem devagar
      P[C['handR.rx']] += 0.05 * Math.sin(t * 1.7);
      P[C['armR.rx']] += 0.03 * Math.sin(t * 1.7 - 0.5);
      P[C['body.rz']] += 0.025 * Math.sin(t * 0.8);
      P[C['tail.ry']] += 0.12 * Math.sin(t * 2.1);
    },
  },
  reel: { // dois puxões; no impacto o que estiver no anzol sai da água
    dur: 0.8, hit: 0.46,
    tracks: {
      'armR.rx': [0, -1, 0.14, -1.45, 0.24, -1.1, 0.34, -1.25, 0.48, -2.15, 0.62, -2, 0.8, -1.4],
      'armR.rz': [0, 0.15, 0.34, 0.15, 0.48, -0.15, 0.8, 0],
      'handR.rx': [0, -1.25, 0.14, -1.35, 0.24, -1.1, 0.34, -0.9, 0.48, -1.1, 0.62, -0.95, 0.8, -1.2],
      // a mão esquerda gira a manivela
      'armL.rx': [0, -0.85, 0.07, -1.15, 0.14, -0.8, 0.21, -1.15, 0.28, -0.8, 0.36, -1.1, 0.48, -1.5, 0.62, -1.3, 0.8, 0],
      'armL.rz': [0, -0.35, 0.07, -0.15, 0.14, -0.45, 0.21, -0.15, 0.28, -0.45, 0.36, -0.2, 0.48, 0.2, 0.8, 0],
      'body.rx': [0, 0, 0.14, -0.2, 0.24, 0.02, 0.34, 0.2, 0.48, -0.32, 0.62, -0.2, 0.8, 0],
      'body.pz': [0, 0, 0.14, -0.03, 0.34, 0.02, 0.48, -0.06, 0.8, 0],
      'head.rx': [0, 0, 0.34, -0.05, 0.48, 0.06, 0.62, -0.15, 0.8, 0],
      'legL.rx': [0, 0, 0.14, -0.25, 0.62, -0.3, 0.8, 0],
      'legR.rx': [0, 0, 0.14, 0.15, 0.62, 0.2, 0.8, 0],
      'root.sq': [0, 0, 0.14, -0.06, 0.34, -0.1, 0.48, 0.1, 0.62, -0.03, 0.8, 0],
      eyes: [0, 0, 0.05, -0.6, 0.46, -0.6, 0.54, 0],
      mouth: [0, 0, 0.05, -0.6, 0.42, -0.6, 0.5, 0.6, 0.8, 0.6],
    },
  },
  show: { // ergue com as duas mãos o que pegou
    dur: 1, hit: 0.24,
    tracks: {
      'armR.rx': [0, 0, 0.1, -0.5, 0.26, -2.75, 0.82, -2.65, 1, 0],
      'armL.rx': [0, 0, 0.1, -0.5, 0.26, -2.75, 0.82, -2.65, 1, 0],
      'armR.rz': [0, 0, 0.26, -0.42, 0.82, -0.42, 1, 0],
      'armL.rz': [0, 0, 0.26, 0.42, 0.82, 0.42, 1, 0],
      'root.py': [0, 0, 0.12, 0, 0.24, 0.12, 0.36, 0],
      'root.sq': [0, 0, 0.12, -0.13, 0.23, 0.13, 0.37, -0.09, 0.48, 0.04, 0.6, 0],
      'body.rx': [0, 0, 0.12, 0.2, 0.26, -0.12, 0.82, -0.08, 1, 0],
      'body.rz': [0, 0, 0.4, 0, 0.52, 0.06, 0.66, -0.06, 0.8, 0],
      'head.rx': [0, 0, 0.12, 0.1, 0.28, -0.16, 0.82, -0.12, 1, 0],
      'head.rz': [0, 0, 0.4, 0, 0.54, -0.07, 0.68, 0.07, 0.82, 0],
      eyes: [0, 0, 0.16, 0, 0.24, -0.75, 0.9, -0.75, 1, 0],
      mouth: [0, 0, 0.16, 0, 0.24, 0.8, 0.88, 0.8, 1, 0],
    },
  },
  bag: { // segura a bolsa à frente do corpo, espia dentro e sorri (a bolsa em si é de bag.js)
    dur: 1.1, hit: 0.55,
    tracks: {
      'armR.rx': [0, 0, 0.18, -1.12, 0.52, -1.15, 0.6, -0.92, 0.7, -1.15, 0.88, -1.05, 1.1, 0],
      'armL.rx': [0, 0, 0.18, -1.12, 0.52, -1.15, 0.6, -0.92, 0.7, -1.15, 0.88, -1.05, 1.1, 0],
      'armR.rz': [0, 0, 0.18, 0.22, 0.3, 0.12, 0.88, 0.16, 1.1, 0],
      'armL.rz': [0, 0, 0.18, -0.22, 0.3, -0.12, 0.88, -0.16, 1.1, 0],
      'body.rx': [0, 0, 0.08, 0.05, 0.22, -0.1, 0.5, -0.06, 0.6, 0.08, 0.72, -0.04, 1.1, 0],
      'head.rx': [0, 0, 0.18, 0.06, 0.34, 0.16, 0.5, 0.12, 0.62, 0.08, 0.74, -0.14, 0.92, -0.1, 1.1, 0],
      'head.rz': [0, 0, 0.62, 0, 0.76, 0.1, 0.94, 0.08, 1.1, 0],
      'root.sq': [0, 0, 0.1, -0.05, 0.22, 0.04, 0.5, 0.02, 0.6, -0.07, 0.71, 0.05, 0.84, 0],
      eyes: [0, 0, 0.62, 0, 0.68, -0.75, 1.02, -0.75, 1.1, 0],
      mouth: [0, 0, 0.2, 0.45, 0.54, 0.5, 0.64, 0.8, 1, 0.8, 1.1, 0],
    },
  },
  eat: {
    dur: 1.15, hit: 0.34,
    tracks: {
      'armR.rx': [0, 0, 0.1, 0.12, 0.3, -2.3, 0.42, -2.2, 0.62, -0.7, 1.15, 0],
      'armR.rz': [0, 0, 0.3, 0.5, 0.42, 0.5, 0.62, 0.1, 1.15, 0],
      'armL.rx': [0, 0, 0.3, -0.35, 0.8, -0.35, 1.15, 0],
      'body.rx': [0, 0, 0.1, -0.06, 0.3, 0.08, 0.5, 0, 1.15, 0],
      'head.rx': [0, 0, 0.22, -0.16, 0.34, 0.14, 0.46, 0, 0.56, 0.06, 0.66, 0, 0.76, 0.06, 0.86, 0, 1.15, 0],
      'head.rz': [0, 0, 0.5, 0, 0.62, 0.05, 0.78, -0.05, 0.94, 0],
      'head.sq': [0, 0, 0.46, 0, 0.56, -0.035, 0.66, 0.01, 0.76, -0.035, 0.86, 0],
      'root.sq': [0, 0, 0.86, 0, 0.94, 0.04, 1.06, 0],
      eyes: [0, 0, 0.38, 0, 0.46, -0.75, 1.02, -0.75, 1.1, 0],
      // abre, morde, mastiga duas vezes e sorri
      mouth: [0, 0, 0.2, 0.7, 0.3, 0.75, 0.36, -0.6, 0.48, -0.6, 0.54, 0.1, 0.6, -0.6, 0.68, -0.6, 0.74, 0.1, 0.8, -0.6, 0.86, 0.6, 1.02, 0.6, 1.15, 0],
    },
  },
};
for (const a of Object.values(ACTIONS)) a.list = Object.entries(a.tracks).map(([k, v]) => [C[k], v]);

const HOP_SQ = [0, -0.04, 0.14, -0.1, 0.42, 0.13, 0.8, 0.06, 1, 0];

const eul = new Euler();
const quat = new Quaternion();

export function createRig(group) {
  const parts = group.userData.parts || {};
  const nodes = []; // peças existentes, com o repouso guardado
  const addNode = (o, base) => {
    if (o) nodes.push({ o, base, pos: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
  };
  // 'root' é o modelo dentro do grupo: o grupo em si pertence a quem move o personagem.
  PARTS.forEach((name, i) => addNode(name === 'root' ? group.children[0] : parts[name], i * CH.length));
  // Rosto em sprite: os canais eyes/mouth escolhem o desenho (ver faceFrames).
  const face = parts.face ? createFace(parts.face, group.name) : null;
  let mood = null, moodT = 0; // expressão forçada por um tempo (rig.mood)
  // sentar: desce o quadril até o assento, sobrando a meia espessura da perna
  const seatLift = 0.07 - (parts.legL ? parts.legL.position.y : 0.2);

  const P = new Float32Array(SIZE);    // pose desejada
  const out = new Float32Array(SIZE);  // pose mostrada
  const from = new Float32Array(SIZE); // foto da pose no começo da transição
  let fade = 1;

  let time = Math.random() * 10; // cada personagem respira fora de sincronia
  let phase = 0, moveW = 0, runW = 0, airW = 0, talkW = 0, lookW = 0;
  let landT = 9, wasAir = false;
  let blinkIn = 1 + Math.random() * 3, blinkT = 9;
  let lookIn = 2, lookY = 0, lookX = 0, headY = 0, headX = 0;
  let twitchIn = 3, twitchT = 9, twitchEar = 'earL.rz', twitchDir = 1;
  let spring = 0, springV = 0, lastDrive = null; // orelhas e rabo chegam atrasados
  let cur = null; // ação atual { def, name, t, hit, done, lift, onHit, onDone }

  function beginFade() { from.set(out); fade = 0; }

  /** Encerra a ação. Sempre avisa onDone (uma vez), para ninguém ficar esperando. */
  function stop() {
    const a = cur;
    if (!a) return;
    cur = null;
    beginFade();
    finish(a);
  }
  function finish(a) {
    if (a.done) return;
    a.done = true;
    if (a.onDone) a.onDone();
  }

  /** opts.lift (opcional): ajuste fino da altura do modelo em sit/sleep. */
  function play(name, opts = {}) {
    const def = ACTIONS[name];
    if (!def) {
      console.warn('Animação desconhecida: ' + name);
      if (opts.onDone) opts.onDone();
      return false;
    }
    const old = cur;
    const lift = opts.lift ?? (name === 'sit' ? seatLift : def.lift ?? 0);
    cur = { def, name, t: 0, hit: false, done: false, lift, onHit: opts.onHit, onDone: opts.onDone };
    beginFade();
    if (old) finish(old);
    return true;
  }

  function advance(dt) {
    const a = cur;
    if (!a) return;
    a.t += dt;
    if (!a.hit && a.t >= a.def.hit) {
      a.hit = true;
      if (a.onHit) a.onHit();
      if (cur !== a) return; // onHit trocou a ação
    }
    if (!a.done && a.t >= a.def.dur) {
      if (a.def.hold) finish(a);
      else stop();
    }
  }

  function locomotion(dt, speed, run, grounded) {
    // Passada cresce com a velocidade: o pé acompanha o chão e não patina.
    // 2,2 m/s -> ciclo 0,50 s; 3,8 m/s -> ciclo 0,34 s.
    const stride = lerp(lerp(0.6, 1.1, clamp(speed / 2.2, 0, 1)), 1.29, runW);
    if (speed > 0.05 && grounded) {
      const before = Math.floor((phase + 0.25) * 2);
      phase += (speed / stride) * dt;
      // contato do pé esquerdo em 0,25 e do direito em 0,75
      if (Math.floor((phase + 0.25) * 2) !== before && rig.onStep) rig.onStep(run);
      if (phase >= 1) phase -= 1;
    } else if (moveW < 0.05) phase = 0;

    const w = moveW * (1 - airW);
    if (w < 0.001) return;
    const s = Math.sin(phase * TAU), c = Math.cos(phase * TAU);
    const leg = lerp(0.62, 0.95, runW) * w, arm = lerp(0.55, 1.05, runW) * w;
    P[C['legL.rx']] -= s * leg;
    P[C['legR.rx']] += s * leg;
    P[C['armL.rx']] += s * arm - 0.25 * runW * w;
    P[C['armR.rx']] -= s * arm + 0.25 * runW * w;
    P[C['armL.rz']] += lerp(0.1, 0.35, runW) * w;
    P[C['armR.rz']] -= lerp(0.1, 0.35, runW) * w;
    // sobe e desce duas vezes por ciclo: baixo no contato, alto na passagem
    P[C['root.py']] += lerp(-0.025 + 0.047 * c * c, -0.045 + 0.1 * c * c, runW) * w;
    P[C['root.sq']] += lerp(0.02, 0.045, runW) * (2 * c * c - 1) * w;
    // peso passa para o pé de apoio
    P[C['body.px']] -= c * lerp(0.016, 0.008, runW) * w;
    P[C['body.rz']] += c * lerp(0.075, 0.04, runW) * w;
    P[C['body.ry']] += s * lerp(0.1, 0.16, runW) * w;
    P[C['body.rx']] += lerp(0.04, 0.21, runW) * w; // ~12 graus correndo
    // cabeça compensa o corpo e balança com atraso
    P[C['head.ry']] -= s * lerp(0.08, 0.13, runW) * w;
    P[C['head.rz']] -= Math.cos(phase * TAU - 0.7) * 0.05 * w;
    P[C['head.rx']] += (lerp(-0.02, -0.13, runW) + Math.cos(2 * phase * TAU - 1.1) * lerp(0.035, 0.06, runW)) * w;
    P[C['tail.ry']] -= Math.sin(phase * TAU - 0.8) * 0.3 * w;
    P[C['earL.rx']] -= 0.25 * runW * w;
    P[C['earR.rx']] -= 0.25 * runW * w;
  }

  function idle(dt, resting) {
    const b = Math.sin((time / 2.5) * TAU);
    const deep = cur && cur.name === 'sleep' ? 2 : 1;
    P[C['body.sq']] += 0.014 * b * deep;
    P[C['armL.rz']] += 0.05 + 0.025 * b;
    P[C['armR.rz']] -= 0.05 + 0.025 * b;
    P[C['head.rx']] += 0.02 * Math.sin((time / 2.5) * TAU - 0.8);
    P[C['body.rz']] += 0.014 * Math.sin(time * 0.9) * (1 - moveW) * (cur ? 0 : 1);
    P[C['tail.ry']] += (0.16 + 0.2 * talkW) * Math.sin(time * (cur && cur.name === 'happy' ? 16 : 3.2));

    // olhar em volta
    lookIn -= dt;
    if (lookIn <= 0) {
      const rest = Math.random() < 0.45;
      lookY = rest ? 0 : (Math.random() * 2 - 1) * 0.65;
      lookX = rest ? 0 : Math.random() * 0.25 - 0.15;
      lookIn = 1.2 + Math.random() * 2.6;
    }
    headY = damp(headY, lookY, 7, dt);
    headX = damp(headX, lookX, 7, dt);
    lookW = damp(lookW, resting ? 1 : 0, 12, dt);
    P[C['head.ry']] += headY * lookW;
    P[C['head.rx']] += headX * lookW;
    P[C['body.ry']] += headY * 0.15 * lookW;

    // tremidinha de uma orelha
    twitchIn -= dt;
    if (twitchIn <= 0) {
      twitchIn = 2.5 + Math.random() * 4;
      twitchT = 0;
      const left = Math.random() < 0.5;
      twitchEar = left ? 'earL.rz' : 'earR.rz';
      twitchDir = left ? -1 : 1;
    }
    twitchT += dt;
    if (twitchT < 0.3) P[C[twitchEar]] += twitchDir * 0.3 * Math.sin((twitchT / 0.3) * TAU) * (1 - twitchT / 0.3);
  }

  function talk() {
    if (talkW < 0.001) return;
    const a = Math.abs(Math.sin(time * 12.5)) * (0.65 + 0.35 * Math.sin(time * 5.3));
    P[C.mouth] += (0.15 + 1.1 * a) * talkW;
    P[C['head.rx']] += (0.06 * Math.sin(time * 7.1) + 0.03 * Math.sin(time * 11.7)) * talkW;
    P[C['head.rz']] += 0.06 * Math.sin(time * 2.9) * talkW;
    P[C['armR.rx']] -= (0.3 + 0.22 * Math.sin(time * 4.3)) * talkW;
    P[C['armL.rx']] -= (0.18 + 0.16 * Math.sin(time * 3.7 + 1)) * talkW;
    P[C['body.sq']] += 0.012 * Math.sin(time * 7.1 - 0.6) * talkW;
  }

  function jump(dt, air) {
    if (airW > 0.001) {
      P[C['root.sq']] += air ? sample(HOP_SQ, air) : 0;
      P[C['legL.rx']] -= 0.55 * airW;
      P[C['legR.rx']] += 0.4 * airW;
      P[C['armL.rz']] += 1.15 * airW;
      P[C['armR.rz']] -= 1.15 * airW;
      P[C['head.rx']] -= 0.1 * airW;
    }
    if (wasAir && !air) landT = 0;
    wasAir = !!air;
    if (landT < 0.5) { // amassa ao tocar o chão e volta com um leve quique
      const e = Math.exp(-9 * landT);
      P[C['root.sq']] -= 0.17 * e * Math.cos(16 * landT);
      P[C['body.rx']] += 0.12 * e;
      landT += dt;
    }
  }

  function apply(dt) {
    for (const n of nodes) {
      const { o, base: b, pos, s } = n;
      o.position.set(pos.x + out[b], pos.y + out[b + 1], pos.z + out[b + 2]);
      eul.set(out[b + 3], out[b + 4], out[b + 5]);
      // giro nos eixos do pai, aplicado sobre o repouso
      o.quaternion.copy(quat.setFromEuler(eul)).multiply(n.q);
      const y = Math.max(0.5, 1 + out[b + 6]), xz = 1 / Math.sqrt(y);
      o.scale.set(s.x * xz, s.y * y, s.z * xz);
    }
    blinkIn -= dt;
    if (blinkIn <= 0) { blinkIn = 3 + Math.random() * 2; blinkT = 0; }
    const open = blinkT < 0.12 ? Math.abs((blinkT / 0.12) * 2 - 1) : 1;
    blinkT += dt;
    if (moodT > 0) moodT -= dt;
    if (face) faceFrames(open);
  }

  /** Canais -> desenhos. eyes: 0 aberto, -0,6 esforço, -0,75 feliz, -0,93 dormindo. mouth: <0 reta, >0 aberta. */
  function faceFrames(open) {
    const e = out[C.eyes], m = out[C.mouth];
    let eyes = e > -0.3 ? 'aberto' : e > -0.68 ? 'meio' : e > -0.86 ? 'feliz' : 'fechado';
    let mouth = m < -0.3 ? 'reta' : m < 0.25 ? 'sorriso' : eyes === 'feliz' && m > 0.4 ? 'risada' : m < 0.62 ? 'aberta' : 'aberta2';
    let cheeks = eyes === 'feliz' ? 'forte' : 'normal';
    if (moodT > 0 && mood) {
      eyes = mood.eyes ?? eyes;
      mouth = mood.mouth ?? mouth;
      cheeks = mood.cheeks ?? cheeks;
    }
    // piscar só fecha olho aberto
    if (eyes === 'aberto' || eyes === 'surpreso' || eyes === 'triste') eyes = open < 0.35 ? 'fechado' : open < 0.8 ? 'meio' : eyes;
    face.set(eyes, mouth, cheeks);
  }

  const rig = {
    group,
    parts,
    still: false, // true: não fica olhando em volta (guarda-roupa)
    onStep: null, // fn(run): chamada em cada contato do pé
    get playing() { return cur ? cur.name : null; },
    face,
    /** Força uma expressão por alguns segundos: { eyes, mouth, cheeks } (nomes em face.js). */
    mood(expr, seconds = 1.2) { mood = expr; moodT = expr ? seconds : 0; },
    /** Está sentado ou deitado, já acomodado? */
    get holding() { return !!(cur && cur.def.hold && cur.done); },
    play,
    stop,
    /** air: 0/false no chão; 0..1 = progresso do pulinho (true vale 0,5). */
    update(dt, { speed = 0, run = false, air = 0, talking = false } = {}) {
      if (air === true) air = 0.5;
      time += dt;
      if (speed > 0.05 && rig.holding) stop();
      advance(dt);

      moveW = damp(moveW, speed > 0.05 && !cur ? clamp(speed / 1.4, 0.35, 1) : 0, 18, dt);
      runW = damp(runW, run && speed > 0.05 ? 1 : 0, 16, dt);
      airW = damp(airW, air ? 1 : 0, 32, dt);
      talkW = damp(talkW, talking ? 1 : 0, 16, dt);

      P.fill(0);
      idle(dt, !rig.still && speed <= 0.05 && !talking && !air && (!cur || cur.name === 'sit' || cur.name === 'fishing'));
      locomotion(dt, speed, run, !air && !cur);
      talk();
      jump(dt, air);
      if (cur) {
        for (const [i, keys] of cur.def.list) P[i] += sample(keys, cur.t);
        if (cur.def.loop) cur.def.loop(P, cur.t);
        if (cur.lift) P[C['root.py']] += cur.lift * smooth(cur.t / 0.28);
      }

      // orelhas e rabo: mola puxada pelo movimento da cabeça
      const drive = P[C['body.rx']] + P[C['head.rx']] - 1.5 * P[C['root.sq']];
      if (lastDrive !== null) springV -= (drive - lastDrive) * 7;
      lastDrive = drive;
      springV += (-170 * spring - 13 * springV) * dt;
      spring = clamp(spring + springV * dt, -0.5, 0.5);
      P[C['earL.rx']] += spring;
      P[C['earR.rx']] += spring;
      P[C['tail.rx']] += spring * 0.7;

      fade = Math.min(1, fade + dt / FADE);
      const k = smooth(fade);
      for (let i = 0; i < SIZE; i++) out[i] = lerp(from[i], P[i], k);
      apply(dt);
    },
  };
  return rig;
}
