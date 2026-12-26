// Animação procedural do rig de peças rígidas (jogador e vizinhos).
// Cada quadro monta uma pose do zero (valores somados ao repouso guardado): nada acumula.
//
// Sinais (regra da mão direita; modelo olha para +Z, esquerda dele = +X, braço pende para -Y):
//   rx < 0 em braço/perna = para a frente; rx > 0 em corpo/cabeça = inclina para a frente
//   rz > 0 abre o braço ESQUERDO; rz < 0 abre o DIREITO
//   ry > 0 vira para a esquerda do personagem
//   elbL/elbR > 0 dobra o cotovelo (antebraço vai para a frente); kneeL/kneeR > 0 dobra o joelho (canela para trás)
//
// Os membros continuam sendo uma peça só no GLB: cotovelo, joelho e tornozelo são dobras macias feitas nos
// vértices (makeLimb), sem emenda e sem desenho a mais. As pernas são resolvidas a partir do pé (solveLeg):
// quem anima diz onde a sola está; quadril, joelho e tornozelo se ajeitam.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, damp } from './core.js';
import { createFace } from './face.js';

const TAU = Math.PI * 2;
const FADE = 0.15;

// ---------- canais da pose ----------
const PARTS = ['root', 'body', 'head', 'armL', 'armR', 'legL', 'legR', 'tail', 'earL', 'earR', 'handR'];
const CH = ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'sq']; // sq = estica (+) ou amassa (-), mantendo o volume
const C = { eyes: PARTS.length * CH.length, mouth: PARTS.length * CH.length + 1 }; // 0 = normal, -1 = fechado
PARTS.forEach((p, i) => CH.forEach((c, j) => { C[p + '.' + c] = i * CH.length + j; }));
// canais avulsos: agachar (m), pés à frente (m) e juntas (rad)
['crouch', 'footL', 'footR', 'kneeL', 'kneeR', 'ankL', 'ankR', 'elbL', 'elbR'].forEach((c, i) => { C[c] = C.mouth + 1 + i; });
const SIZE = C.elbR + 1;

// ---------- medidas do corpo (blender/personagens.py) ----------
const HIP = 0.385;                // m: altura do quadril
const KNEE = 0.37, ANKLE = 0.74;  // joelho e tornozelo, em frações do quadril até o chão (coxa = canela)
const ARM = 24 * Math.PI / 180;   // quanto o braço abre em repouso
const ELBOW = 0.138;              // m do ombro ao cotovelo
const HEEL = 0.055, TOE = 0.1;     // m do tornozelo ao ponto em que a sola rola, atrás e à frente
const TOE_UP = 0.24;              // rad: ponta do pé erguida ao tocar o chão
const PASSO = 0.12;                // s de um passinho parado (pés plantados)
const DEITA = -1.52;              // rad: de costas na areia, com a cabeça um tico mais alta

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
      'head.rx': [0, 0, 0.12, 0.12, 0.2, -0.2, 0.5, 0],
      'root.sq': [0, 0, 0.12, 0.05, 0.2, -0.1, 0.33, 0.03, 0.5, 0],
      eyes: [0, 0, 0.14, 0, 0.2, -0.6, 0.3, -0.5, 0.4, 0],
      mouth: [0, 0, 0.14, 0, 0.2, -0.6, 0.38, -0.6, 0.45, 0],
      elbR: [0, 0, 0.12, 0.7, 0.2, 0.15, 0.29, 0.25, 0.39, 0.6, 0.5, 0], elbL: [0, 0, 0.12, 0.8, 0.2, 0.25, 0.29, 0.35, 0.39, 0.7, 0.5, 0],
      crouch: [0, 0, 0.12, 0, 0.2, 0.05, 0.3, 0.05, 0.5, 0],
      footL: [0, 0, 0.14, 0.07, 0.36, 0.07, 0.5, 0], footR: [0, 0, 0.14, -0.05, 0.36, -0.05, 0.5, 0],
    },
  },
  hoe: { // enxada: ergue, crava à frente e puxa a terra para si (o cabo segue a mesma trilha em empunha.js)
    dur: 0.68, hit: 0.29,
    tracks: {
      'armR.rx': [0, 0, 0.18, -1.9, 0.29, -0.7, 0.35, -0.7, 0.52, -0.5, 0.68, 0],
      'armL.rx': [0, 0, 0.18, -1.6, 0.29, -0.7, 0.35, -0.7, 0.52, -0.5, 0.68, 0],
      'body.rx': [0, 0, 0.18, -0.16, 0.29, 0.38, 0.35, 0.4, 0.52, 0.16, 0.68, 0],
      'body.ry': [0, 0, 0.18, -0.16, 0.29, 0.06, 0.52, -0.08, 0.68, 0],
      'body.pz': [0, 0, 0.18, -0.02, 0.29, 0.05, 0.35, 0.05, 0.52, -0.035, 0.68, 0],
      'head.rx': [0, 0, 0.18, 0.1, 0.29, -0.16, 0.35, -0.14, 0.52, 0.02, 0.68, 0],
      'root.sq': [0, 0, 0.18, 0.06, 0.29, -0.1, 0.37, 0.02, 0.52, -0.03, 0.6, 0.02, 0.68, 0],
      eyes: [0, 0, 0.2, 0, 0.27, -0.6, 0.48, -0.5, 0.56, 0],
      mouth: [0, 0, 0.2, 0, 0.27, -0.6, 0.46, -0.5, 0.54, 0.4, 0.68, 0],
      elbR: [0, 0, 0.18, 0.7, 0.29, 0.2, 0.52, 0.7, 0.68, 0], elbL: [0, 0, 0.18, 0.8, 0.29, 0.3, 0.52, 0.8, 0.68, 0],
      crouch: [0, 0, 0.18, 0, 0.29, 0.05, 0.36, 0.055, 0.52, 0.03, 0.68, 0],
      footL: [0, 0, 0.18, 0.09, 0.52, 0.09, 0.68, 0], footR: [0, 0, 0.18, -0.07, 0.52, -0.07, 0.68, 0],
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
      'head.rx': [0, 0, 0.1, -0.15, 0.2, 0.15, 0.5, 0],
      'root.sq': [0, 0, 0.1, -0.1, 0.2, 0.09, 0.32, -0.03, 0.5, 0],
      elbR: [0, 0, 0.1, 0.3, 0.2, 0.2, 0.3, 0.5, 0.5, 0], elbL: [0, 0, 0.1, 0.4, 0.2, 0.3, 0.3, 0.6, 0.5, 0],
      crouch: [0, 0, 0.1, 0.06, 0.2, 0, 0.5, 0],
    },
  },
  // Regador: aqui vão o braço, que o ergue ao lado do peito, e o corpo; quem tomba o bico e solta a água é player.js.
  water: {
    dur: 1.2, hit: 0.5,
    tracks: {
      'armR.rx': [0, 0, 0.12, 0.12, 0.36, -1.72, 0.84, -1.7, 1.2, 0],
      'armR.rz': [0, 0, 0.36, 0.02, 0.84, 0.02, 1.2, 0],
      'body.ry': [0, 0, 0.38, 0.24, 0.86, 0.24, 1.2, 0],
      'armL.rx': [0, 0, 0.36, -0.5, 0.86, -0.5, 1.1, 0], // a esquerda se apoia na coxa
      'armL.rz': [0, 0, 0.36, -0.3, 0.86, -0.3, 1.1, 0],
      'body.rx': [0, 0, 0.12, -0.05, 0.4, 0.28, 0.86, 0.28, 1.1, 0],
      crouch: [0, 0, 0.12, 0, 0.38, 0.06, 0.86, 0.06, 1.1, 0],
      'body.rz': [0, 0, 0.4, 0.05, 0.86, 0.05, 1.1, 0],
      'head.rx': [0, 0, 0.4, 0.02, 0.86, 0.02, 1.1, 0],
      'head.ry': [0, 0, 0.4, -0.2, 0.86, -0.2, 1.2, 0],
      'root.sq': [0, 0, 0.12, -0.03, 0.36, 0.04, 0.5, 0, 1.1, 0],
      elbR: [0, 0, 0.12, 0.25, 0.36, 0.2, 0.88, 0.22, 1.1, 0], elbL: [0, 0, 0.36, 0.12, 0.86, 0.12, 1.1, 0],
      footL: [0, 0, 0.3, 0.05, 0.88, 0.05, 1.1, 0], footR: [0, 0, 0.3, -0.05, 0.88, -0.05, 1.1, 0],
    },
  },
  encher: { // agacha na beira, mergulha o regador e o ergue cheio
    dur: 0.95, hit: 0.5,
    tracks: {
      'armR.rx': [0, 0, 0.36, -1.2, 0.54, -1.15, 0.76, -0.7, 0.95, 0],
      'armR.rz': [0, 0, 0.36, -0.1, 0.6, -0.1, 0.95, 0],
      'armL.rx': [0, 0, 0.36, -0.55, 0.56, -0.5, 0.95, 0],
      'body.rx': [0, 0, 0.36, 0.8, 0.54, 0.78, 0.76, -0.08, 0.95, 0],
      'body.pz': [0, 0, 0.36, 0.05, 0.54, 0.05, 0.76, 0], 'root.pz': [0, 0, 0.36, 0.1, 0.54, 0.1, 0.8, 0],
      'head.rx': [0, 0, 0.36, -0.34, 0.54, -0.32, 0.76, 0.06, 0.95, 0],
      'root.sq': [0, 0, 0.36, -0.05, 0.6, 0, 0.74, 0.05, 0.88, -0.02, 0.95, 0],
      mouth: [0, 0, 0.3, 0, 0.5, -0.5, 0.64, -0.5, 0.74, 0.4, 0.95, 0],
      elbR: [0, 0, 0.36, 0.1, 0.74, 0.5, 0.95, 0], elbL: [0, 0, 0.36, 0.5, 0.95, 0],
      crouch: [0, 0, 0.34, 0.21, 0.54, 0.21, 0.76, 0], footL: [0, 0, 0.3, 0.06, 0.6, 0.06, 0.9, 0], footR: [0, 0, 0.3, -0.05, 0.6, -0.05, 0.9, 0],
    },
  },
  plant: { // agacha, abre a terra e aperta com as duas mãos (elas vão até a célula: maosNoAlvo em player.js)
    dur: 0.8, hit: 0.36,
    tracks: {
      'armR.rx': [0, 0, 0.12, -0.6, 0.34, -1.3, 0.62, -1.3, 0.8, 0],
      'armL.rx': [0, 0, 0.12, -0.6, 0.34, -1.3, 0.62, -1.3, 0.8, 0],
      'armR.rz': [0, 0, 0.3, 0.2, 0.62, 0.2, 0.8, 0],
      'armL.rz': [0, 0, 0.3, -0.2, 0.62, -0.2, 0.8, 0],
      'body.rx': [0, 0, 0.26, 1.05, 0.6, 1.02, 0.8, 0],
      'head.rx': [0, 0, 0.28, -0.52, 0.6, -0.48, 0.8, 0],
      'root.sq': [0, 0, 0.34, -0.03, 0.68, 0.04, 0.8, 0],
      crouch: [0, 0, 0.26, 0.2, 0.6, 0.2, 0.8, 0],
      footL: [0, 0, 0.1, 0.05, 0.62, 0.05, 0.8, 0], footR: [0, 0, 0.1, -0.05, 0.62, -0.05, 0.8, 0],
    },
  },
  shake: {
    dur: 0.72, hit: 0.27,
    tracks: {
      'armR.rx': [0, 0, 0.12, -1.35, 0.57, -1.45, 0.72, 0],
      'armL.rx': [0, 0, 0.12, -1.35, 0.57, -1.45, 0.72, 0],
      'body.pz': [0, 0, 0.12, 0.05, 0.2, 0.07, 0.27, 0.03, 0.35, 0.07, 0.42, 0.03, 0.5, 0.07, 0.57, 0.04, 0.72, 0],
      'body.rx': [0, 0, 0.12, 0, 0.2, 0.1, 0.27, -0.06, 0.35, 0.1, 0.42, -0.06, 0.5, 0.1, 0.57, 0, 0.72, 0],
      'body.rz': [0, 0, 0.12, 0, 0.2, 0.09, 0.27, -0.09, 0.35, 0.09, 0.42, -0.09, 0.5, 0.07, 0.6, 0],
      // a cabeça responde um pouco depois do corpo
      'head.rx': [0, 0, 0.16, -0.05, 0.24, -0.16, 0.31, -0.02, 0.39, -0.16, 0.46, -0.02, 0.54, -0.12, 0.72, 0],
      'head.pz': [0, 0, 0.12, -0.04, 0.57, -0.04, 0.72, 0],
      'root.sq': [0, 0, 0.12, -0.06, 0.57, -0.03, 0.64, 0.03, 0.72, 0],
      eyes: [0, 0, 0.12, -0.55, 0.57, -0.55, 0.68, 0],
      elbR: [0, 0, 0.12, 0.35, 0.2, 0, 0.27, 0.4, 0.35, 0, 0.42, 0.4, 0.5, 0, 0.6, 0.3, 0.72, 0], elbL: [0, 0, 0.12, 0.35, 0.2, 0, 0.27, 0.4, 0.35, 0, 0.42, 0.4, 0.5, 0, 0.6, 0.3, 0.72, 0],
      crouch: [0, 0, 0.12, 0.03, 0.57, 0.03, 0.72, 0],
      footL: [0, 0, 0.1, 0.07, 0.57, 0.07, 0.72, 0], footR: [0, 0, 0.1, -0.06, 0.57, -0.06, 0.72, 0],
    },
  },
  pickup: { // agacha, a direita pega no chão (maosNoAlvo em player.js) e guarda na altura do peito
    dur: 0.7, hit: 0.28,
    tracks: {
      'armR.rx': [0, 0, 0.1, -0.4, 0.26, -1.3, 0.34, -1.2, 0.5, -1.35, 0.7, 0],
      'armR.rz': [0, 0, 0.26, 0.1, 0.5, 0.35, 0.7, 0],
      'armL.rx': [0, 0, 0.24, 0.2, 0.46, -0.1, 0.7, 0],
      'armL.rz': [0, 0, 0.24, 0.35, 0.46, 0.2, 0.7, 0],
      'body.rx': [0, 0, 0.24, 1.08, 0.32, 1.05, 0.52, 0, 0.7, 0],
      'body.ry': [0, 0, 0.24, 0.2, 0.32, 0.2, 0.52, 0],
      'head.rx': [0, 0, 0.24, -0.52, 0.32, -0.5, 0.52, 0.04, 0.7, 0],
      'root.sq': [0, 0, 0.26, -0.04, 0.46, 0.05, 0.58, -0.02, 0.7, 0],
      elbR: [0, 0, 0.26, 0.1, 0.36, 0.3, 0.5, 1.2, 0.7, 0], elbL: [0, 0, 0.24, 0.5, 0.7, 0],
      crouch: [0, 0, 0.24, 0.2, 0.32, 0.2, 0.5, 0, 0.7, 0],
      footL: [0, 0, 0.1, -0.03, 0.4, -0.03, 0.7, 0], footR: [0, 0, 0.1, 0.05, 0.4, 0.05, 0.7, 0],
    },
  },
  wave: {
    dur: 1.25, hit: 0.3,
    tracks: {
      // braço à frente e aberto, antebraço para cima: a mão acena ao lado do rosto, nunca atrás da cabeça
      'armR.rx': [0, 0, 0.08, 0.12, 0.24, -1.75, 0.95, -1.75, 1.25, 0],
      'armR.rz': [0, 0, 0.24, -1.3, 0.38, -0.8, 0.52, -1.35, 0.66, -0.8, 0.8, -1.35, 0.95, -0.9, 1.25, 0],
      elbR: [0, 0, 0.08, 0.3, 0.24, 1.0, 0.95, 1.0, 1.25, 0],
      'armL.rz': [0, 0, 0.24, 0.15, 0.95, 0.15, 1.25, 0],
      'body.rz': [0, 0, 0.24, -0.08, 0.95, -0.08, 1.25, 0],
      'body.ry': [0, 0, 0.24, 0.12, 0.95, 0.12, 1.25, 0],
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
      'root.py': [0, 0, 0.1, 0, 0.25, 0.26, 0.4, 0],
      'root.sq': [0, 0, 0.1, -0.07, 0.19, 0.1, 0.34, 0.04, 0.43, -0.07, 0.53, 0.03, 0.62, 0],
      crouch: [0, 0, 0.1, 0.07, 0.17, 0, 0.38, 0, 0.45, 0.06, 0.6, 0],
      'armL.rz': [0, 0, 0.1, 0.1, 0.22, 2, 0.4, 1.8, 0.62, 0],
      'armR.rz': [0, 0, 0.1, -0.1, 0.22, -2, 0.4, -1.8, 0.62, 0],
      'armL.rx': [0, 0, 0.1, 0.5, 0.22, -0.3, 0.4, -0.3, 0.62, 0],
      'armR.rx': [0, 0, 0.1, 0.5, 0.22, -0.3, 0.4, -0.3, 0.62, 0],
      elbL: [0, 0, 0.1, 0.8, 0.22, 0.25, 0.42, 0.5, 0.62, 0],
      elbR: [0, 0, 0.1, 0.8, 0.22, 0.25, 0.42, 0.5, 0.62, 0],
      'legL.rx': [0, 0, 0.13, 0, 0.25, -0.25, 0.38, 0],
      'legR.rx': [0, 0, 0.13, 0, 0.25, 0.1, 0.38, 0],
      kneeL: [0, 0, 0.13, 0, 0.25, 0.9, 0.38, 0],
      kneeR: [0, 0, 0.13, 0, 0.25, 1.1, 0.38, 0],
      'body.rx': [0, 0, 0.1, 0.16, 0.25, -0.1, 0.43, 0.1, 0.62, 0],
      'head.rx': [0, 0, 0.1, 0.08, 0.27, -0.2, 0.45, 0.05, 0.62, 0],
      eyes: [0, 0, 0.12, -0.75, 0.5, -0.75, 0.6, 0],
      mouth: [0, 0, 0.12, 0.8, 0.5, 0.8, 0.62, 0],
    },
  },
  sit: {
    // origem do grupo = superfície do assento. Joelhos dobrados, canelas pendendo, mãos no colo.
    dur: 0.35, hit: 0.2, hold: true,
    tracks: {
      'root.py': [0, 0, 0.14, 0.1, 0.28, 0],
      'root.sq': [0, 0, 0.07, -0.06, 0.16, 0.05, 0.28, -0.07, 0.35, 0],
      'legL.rx': [0, 0, 0.28, -1.42], 'legR.rx': [0, 0, 0.28, -1.42],
      'legL.rz': [0, 0, 0.28, 0.08], 'legR.rz': [0, 0, 0.28, -0.08],
      kneeL: [0, 0, 0.28, 0.8], kneeR: [0, 0, 0.28, 0.8],
      'armL.rx': [0, 0, 0.28, -0.42], 'armR.rx': [0, 0, 0.28, -0.42],
      'armL.rz': [0, 0, 0.28, -0.22], 'armR.rz': [0, 0, 0.28, 0.22],
      elbL: [0, 0, 0.28, 0.75], elbR: [0, 0, 0.28, 0.75],
      'body.rx': [0, 0, 0.2, 0.12, 0.35, -0.04],
    },
    loop(P, t) { // balança os pés
      const k = smooth((t - 0.6) / 0.8);
      P[C.kneeL] += 0.16 * Math.sin(t * 2.1) * k;
      P[C.kneeR] -= 0.16 * Math.sin(t * 2.1) * k;
    },
  },
  sit_chao: { // no chão: pernas esticadas e mãos apoiadas atrás
    dur: 0.35, hit: 0.2, hold: true,
    tracks: {
      'root.py': [0, 0, 0.14, 0.1, 0.28, 0],
      'root.sq': [0, 0, 0.07, -0.06, 0.16, 0.05, 0.28, -0.07, 0.35, 0],
      'legL.rx': [0, 0, 0.28, -1.72], 'legR.rx': [0, 0, 0.28, -1.5],
      'legL.rz': [0, 0, 0.28, 0.16], 'legR.rz': [0, 0, 0.28, -0.12],
      kneeL: [0, 0, 0.28, 0.55], kneeR: [0, 0, 0.28, 0.08],
      'armL.rx': [0, 0, 0.28, 0.62], 'armR.rx': [0, 0, 0.28, 0.62],
      'armL.rz': [0, 0, 0.28, 0.1], 'armR.rz': [0, 0, 0.28, -0.1],
      'body.rx': [0, 0, 0.2, 0.12, 0.35, -0.16],
      'head.rx': [0, 0, 0.35, 0.08],
    },
  },
  sleep: {
    // deita de costas com a origem nos pés; a cabeça vai para TRÁS (-Z do personagem).
    // lift = meia espessura do corpo, para não afundar no colchão.
    dur: 0.5, hit: 0.3, hold: true, lift: 0.14,
    tracks: {
      'root.rx': [0, 0, 0.4, -Math.PI / 2],
      'root.py': [0, 0, 0.18, 0.12, 0.4, 0],
      'armL.rz': [0, 0, 0.4, 0.1], 'armR.rz': [0, 0, 0.4, -0.1],
      'legL.rz': [0, 0, 0.4, 0.08], 'legR.rz': [0, 0, 0.4, -0.08],
      'head.rz': [0, 0, 0.5, 0.1],
      eyes: [0, 0, 0.2, 0, 0.4, -0.93],
      elbL: [0, 0, 0.4, 0.12], elbR: [0, 0, 0.4, 0.12],
    },
  },
  sleep_chao: {
    // cama de folhas: já nasce sentado na beirada dos pés, deita com a cabeça fora do telhadinho e escorrega para baixo dele.
    // Mesma origem de `sleep` (os pés de quem está deitado); quem põe o quadril no lugar é a trilha CAMA, em loop.
    dur: 1.5, hit: 0.7, hold: true, fade: 0.001,
    tracks: {
      'body.rx': [0, 0.08, 0.3, 0.12, 0.75, 0.05, 1, 0],
      'head.rx': [0, 0.1, 0.3, 0.14, 0.6, 0.3, 0.95, 0.12, 1.4, 0], 'head.rz': [0, 0, 1.1, 0, 1.5, 0.1],
      'armL.rx': [0, 0.35, 0.35, 0.45, 0.8, 0.1, 1.2, 0], 'armR.rx': [0, 0.35, 0.35, 0.45, 0.8, 0.1, 1.2, 0],
      'armL.rz': [0, 0.05, 0.6, 0.2, 1.2, 0.1], 'armR.rz': [0, -0.05, 0.6, -0.2, 1.2, -0.1],
      'legL.rz': [0, 0.06, 1.2, 0.08], 'legR.rz': [0, -0.06, 1.2, -0.08],
      kneeL: [0, 1.15, 0.35, 1.1, 0.75, 0.75, 0.95, 0.5, 1.3, 0], kneeR: [0, 1.15, 0.35, 1.1, 0.75, 0.6, 0.95, 0.8, 1.3, 0],
      eyes: [0, 0, 0.9, 0, 1.3, -0.93],
      mouth: [0, 0, 0.15, 0.3, 0.6, 0.1, 0.9, 0],
      elbL: [0, 0.1, 1.2, 0.12], elbR: [0, 0.1, 1.2, 0.12],
    },
    loop(P, t) { // [quanto está deitado (rad), quadril à frente e altura (m)]
      const a = sample([0, 0, 0.28, 0, 0.8, 1.42, 1.25, Math.PI / 2], t), z = sample([0, 0.42, 0.75, 0.42, 1.35, -HIP], t), y = sample([0, 0.12, 0.8, 0.13, 1.3, 0.14], t);
      P[C['root.rx']] -= a;
      P[C['root.py']] += y - HIP * Math.cos(a);
      P[C['root.pz']] += z + HIP * Math.sin(a);
      P[C['legL.rx']] += a - Math.PI / 2;
      P[C['legR.rx']] += a - Math.PI / 2;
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
      'head.rx': [0, 0, 0.17, 0.1, 0.27, -0.22, 0.42, -0.1, 0.62, 0],
      'root.sq': [0, 0, 0.16, 0.08, 0.27, -0.11, 0.38, 0.03, 0.5, 0],
      eyes: [0, 0, 0.18, 0, 0.26, -0.6, 0.4, -0.5, 0.5, 0],
      mouth: [0, 0, 0.14, 0.5, 0.3, 0.7, 0.45, 0.3, 0.6, 0],
      elbR: [0, 0, 0.17, 0.5, 0.27, 0.1, 0.42, 0.15, 0.62, 0.3], elbL: [0, 0, 0.17, 0.6, 0.27, 0.4, 0.42, 0.4, 0.62, 0],
      footL: [0, 0, 0.27, 0.12, 0.42, 0.1, 0.62, 0], footR: [0, 0, 0.27, -0.1, 0.42, -0.08, 0.62, 0],
      crouch: [0, 0, 0.17, 0, 0.27, 0.05, 0.42, 0.04, 0.62, 0],
    },
  },
  cast: { // termina na pose de `fishing`
    dur: 0.95, hit: 0.72,
    tracks: {
      'armR.rx': [0, 0, 0.3, -2.5, 0.38, -2.4, 0.48, -0.95, 0.62, -1.1, 0.95, -1],
      'armR.rz': [0, 0, 0.16, -0.6, 0.3, -0.95, 0.42, -0.85, 0.5, 0.1, 0.95, 0.15],
      'handR.rx': [0, 0, 0.3, -1.15, 0.38, -1.2, 0.48, -0.7, 0.6, -1.4, 0.95, -1.25],
      'armL.rx': [0, 0, 0.3, -0.6, 0.48, -0.95, 0.95, -0.85],
      'armL.rz': [0, 0, 0.3, 0.5, 0.48, -0.2, 0.95, -0.35],
      'body.rx': [0, 0, 0.3, -0.24, 0.38, -0.24, 0.48, 0.3, 0.66, 0.1, 0.95, 0],
      'body.ry': [0, 0, 0.3, -0.3, 0.48, 0.2, 0.7, 0.05, 0.95, 0],
      'head.rx': [0, 0, 0.3, 0.12, 0.48, -0.2, 0.7, 0.02, 0.95, 0],
      'root.sq': [0, 0, 0.3, 0.06, 0.38, 0.04, 0.48, -0.1, 0.62, 0.04, 0.78, 0],
      eyes: [0, 0, 0.36, 0, 0.42, -0.6, 0.52, -0.5, 0.6, 0],
      mouth: [0, 0, 0.36, 0, 0.44, 0.55, 0.62, 0.5, 0.8, 0],
      elbR: [0, 0, 0.3, 0.6, 0.38, 0.6, 0.48, 0.1, 0.62, 0.35, 0.95, 0.35], elbL: [0, 0, 0.3, 0.6, 0.48, 0.5, 0.95, 0.65],
      footL: [0, 0, 0.34, 0, 0.48, 0.08, 0.95, 0.03], footR: [0, 0, 0.34, 0, 0.48, -0.06, 0.95, -0.03],
    },
  },
  fishing: {
    dur: 0.25, hit: 0.1, hold: true,
    tracks: {
      'armR.rx': [0, -1], 'armR.rz': [0, 0.15], 'handR.rx': [0, -1.25],
      'armL.rx': [0, -0.85], 'armL.rz': [0, -0.35],
      elbR: [0, 0.35], elbL: [0, 0.65], footL: [0, 0.03], footR: [0, -0.03],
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
      'armR.rz': [0, 0.15, 0.14, -0.1, 0.34, -0.2, 0.48, -0.75, 0.62, -0.7, 0.8, -0.1],
      'handR.rx': [0, -1.25, 0.14, -1.35, 0.24, -1.1, 0.34, -0.9, 0.48, -1.1, 0.62, -0.95, 0.8, -1.2],
      // a mão esquerda gira a manivela
      'armL.rx': [0, -0.85, 0.07, -1.15, 0.14, -0.8, 0.21, -1.15, 0.28, -0.8, 0.36, -1.1, 0.48, -1.5, 0.62, -1.3, 0.8, 0],
      'armL.rz': [0, -0.35, 0.07, -0.15, 0.14, -0.45, 0.21, -0.15, 0.28, -0.45, 0.36, -0.2, 0.48, 0.2, 0.8, 0],
      'body.rx': [0, 0, 0.14, -0.2, 0.24, 0.02, 0.34, 0.2, 0.48, -0.32, 0.62, -0.2, 0.8, 0],
      'body.pz': [0, 0, 0.14, -0.03, 0.34, 0.02, 0.48, -0.06, 0.8, 0],
      'head.rx': [0, 0, 0.34, -0.05, 0.48, 0.06, 0.62, -0.15, 0.8, 0],
      'root.sq': [0, 0, 0.14, -0.06, 0.34, -0.1, 0.48, 0.1, 0.62, -0.03, 0.8, 0],
      eyes: [0, 0, 0.05, -0.6, 0.46, -0.6, 0.54, 0],
      mouth: [0, 0, 0.05, -0.6, 0.42, -0.6, 0.5, 0.6, 0.8, 0.6],
      elbR: [0, 0.35, 0.14, 0.6, 0.24, 0.35, 0.34, 0.4, 0.48, 0.5, 0.62, 0.5, 0.8, 0.2], elbL: [0, 0.65, 0.07, 0.9, 0.14, 0.6, 0.21, 0.9, 0.28, 0.6, 0.36, 0.8, 0.48, 0.6, 0.8, 0],
      footL: [0, 0.03, 0.14, 0.09, 0.62, 0.09, 0.8, 0], footR: [0, -0.03, 0.14, -0.08, 0.62, -0.08, 0.8, 0],
      crouch: [0, 0, 0.14, 0.03, 0.34, 0.06, 0.48, 0, 0.8, 0],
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
      elbR: [0, 0, 0.1, 0.7, 0.26, 0.15, 0.82, 0.2, 1, 0], elbL: [0, 0, 0.1, 0.7, 0.26, 0.15, 0.82, 0.2, 1, 0],
      crouch: [0, 0, 0.12, 0.07, 0.2, 0, 0.36, 0.05, 0.46, 0, 1, 0],
    },
  },
  eat: {
    dur: 1.15, hit: 0.34,
    tracks: {
      'armR.rx': [0, 0, 0.1, 0.12, 0.3, -1.25, 0.42, -1.2, 0.62, -0.5, 1.15, 0],
      'armR.rz': [0, 0, 0.3, 0.72, 0.42, 0.72, 0.62, 0.15, 1.15, 0],
      'armL.rx': [0, 0, 0.3, -0.35, 0.8, -0.35, 1.15, 0],
      'body.rx': [0, 0, 0.1, -0.06, 0.3, 0.08, 0.5, 0, 1.15, 0],
      'head.rx': [0, 0, 0.22, -0.16, 0.34, 0.14, 0.46, 0, 0.56, 0.06, 0.66, 0, 0.76, 0.06, 0.86, 0, 1.15, 0],
      'head.rz': [0, 0, 0.5, 0, 0.62, 0.05, 0.78, -0.05, 0.94, 0],
      'head.sq': [0, 0, 0.46, 0, 0.56, -0.035, 0.66, 0.01, 0.76, -0.035, 0.86, 0],
      'root.sq': [0, 0, 0.86, 0, 0.94, 0.04, 1.06, 0],
      eyes: [0, 0, 0.38, 0, 0.46, -0.75, 1.02, -0.75, 1.1, 0],
      // abre, morde, mastiga duas vezes e sorri
      mouth: [0, 0, 0.2, 0.7, 0.3, 0.75, 0.36, -0.6, 0.48, -0.6, 0.54, 0.1, 0.6, -0.6, 0.68, -0.6, 0.74, 0.1, 0.8, -0.6, 0.86, 0.6, 1.02, 0.6, 1.15, 0],
      elbR: [0, 0, 0.1, 0.5, 0.3, 1.55, 0.42, 1.5, 0.62, 0.9, 1.15, 0], elbL: [0, 0, 0.3, 0.6, 0.8, 0.6, 1.15, 0],
    },
  },
  // ---------- brincadeira de espada: leve, com antecipação, arco e volta ----------
  // Com o braço à frente (rx perto de -1,5), rz vira o leque do golpe: negativo = lado direito dele, positivo = esquerdo.
  slash: {
    dur: 0.32, hit: 0.1, fade: 0.045,
    tracks: {
      'armR.rx': [0, -0.5, 0.055, -1.15, 0.1, -1.5, 0.16, -1.45, 0.22, -1.15, 0.32, -0.3],
      'armR.rz': [0, -0.3, 0.055, -1.3, 0.1, -0.1, 0.16, 1.05, 0.22, 1.1, 0.32, 0.2],
      elbR: [0, 0.8, 0.055, 1.1, 0.1, 0.1, 0.16, 0.05, 0.22, 0.5, 0.32, 0.6],
      'handR.rz': [0, 0, 0.055, -0.5, 0.1, -0.25, 0.16, 0.5, 0.22, 0.4, 0.32, 0], // a ponta chega um tico depois
      'armL.rx': [0, 0, 0.055, -0.5, 0.16, 0.55, 0.32, 0],
      'armL.rz': [0, 0, 0.055, 0.1, 0.16, 0.45, 0.32, 0],
      elbL: [0, 0.4, 0.16, 0.7, 0.32, 0.4],
      'body.ry': [0, 0, 0.055, -0.45, 0.1, 0.05, 0.16, 0.5, 0.22, 0.42, 0.32, 0],
      'body.rx': [0, 0, 0.055, -0.1, 0.12, 0.22, 0.2, 0.18, 0.32, 0],
      'body.pz': [0, 0, 0.055, -0.03, 0.12, 0.07, 0.2, 0.06, 0.32, 0],
      'head.ry': [0, 0, 0.055, 0.3, 0.16, -0.35, 0.32, 0],
      'head.rx': [0, 0, 0.12, -0.14, 0.32, 0],
      footR: [0, 0, 0.055, 0, 0.1, 0.1, 0.22, 0.1, 0.32, 0],
      footL: [0, 0, 0.055, 0, 0.1, -0.07, 0.22, -0.07, 0.32, 0],
      crouch: [0, 0, 0.055, 0.02, 0.11, 0.045, 0.22, 0.035, 0.32, 0],
      'root.sq': [0, 0, 0.055, -0.05, 0.1, 0.05, 0.18, -0.03, 0.32, 0],
      mouth: [0, 0, 0.05, 0.5, 0.2, 0.5, 0.3, 0],
    },
  },
  slash2: { // de volta: começa onde o primeiro terminou
    dur: 0.32, hit: 0.1, fade: 0.045,
    tracks: {
      'armR.rx': [0, -0.6, 0.055, -1.2, 0.1, -1.45, 0.16, -1.4, 0.22, -1, 0.32, -0.3],
      'armR.rz': [0, 0.5, 0.055, 1.3, 0.1, 0.35, 0.16, -1, 0.22, -1.05, 0.32, -0.2],
      elbR: [0, 0.8, 0.055, 1.15, 0.1, 0.15, 0.16, 0.05, 0.22, 0.4, 0.32, 0.6],
      'handR.rz': [0, 0, 0.055, 0.5, 0.1, 0.25, 0.16, -0.5, 0.22, -0.35, 0.32, 0],
      'armL.rx': [0, 0, 0.055, 0.3, 0.16, -0.5, 0.32, 0],
      'armL.rz': [0, 0, 0.055, 0.1, 0.16, 0.4, 0.32, 0],
      elbL: [0, 0.4, 0.16, 0.8, 0.32, 0.4],
      'body.ry': [0, 0, 0.055, 0.5, 0.1, 0.05, 0.16, -0.5, 0.22, -0.4, 0.32, 0],
      'body.rx': [0, 0, 0.055, -0.08, 0.12, 0.18, 0.2, 0.14, 0.32, 0],
      'body.pz': [0, 0, 0.055, -0.02, 0.12, 0.06, 0.2, 0.05, 0.32, 0],
      'head.ry': [0, 0, 0.055, -0.35, 0.16, 0.35, 0.32, 0],
      'head.rx': [0, 0, 0.12, -0.12, 0.32, 0],
      footL: [0, 0, 0.055, 0, 0.1, 0.1, 0.22, 0.1, 0.32, 0],
      footR: [0, 0, 0.055, 0, 0.1, -0.07, 0.22, -0.07, 0.32, 0],
      crouch: [0, 0, 0.055, 0.02, 0.11, 0.045, 0.22, 0.035, 0.32, 0],
      'root.sq': [0, 0, 0.055, -0.05, 0.1, 0.05, 0.18, -0.03, 0.32, 0],
      mouth: [0, 0, 0.05, 0.5, 0.2, 0.5, 0.3, 0],
    },
  },
  hurt: { // "ops!": pulinho para trás e cara de susto
    dur: 0.35, hit: 0.05, fade: 0.05,
    tracks: {
      'root.py': [0, 0, 0.1, 0.07, 0.2, 0],
      'root.sq': [0, 0, 0.05, 0.08, 0.2, -0.1, 0.28, 0.03, 0.35, 0],
      'body.rx': [0, 0, 0.07, -0.34, 0.18, -0.2, 0.35, 0],
      'body.rz': [0, 0, 0.08, 0.1, 0.22, -0.05, 0.35, 0],
      'head.rx': [0, 0, 0.06, 0.22, 0.16, -0.2, 0.35, 0],
      'head.rz': [0, 0, 0.1, -0.12, 0.35, 0],
      'armL.rx': [0, 0, 0.08, -1.1, 0.2, -0.8, 0.35, 0], 'armR.rx': [0, 0, 0.08, -1.1, 0.2, -0.8, 0.35, 0],
      'armL.rz': [0, 0, 0.08, 0.7, 0.2, 0.5, 0.35, 0], 'armR.rz': [0, 0, 0.08, -0.7, 0.2, -0.5, 0.35, 0],
      elbL: [0, 0, 0.08, 0.7, 0.35, 0], elbR: [0, 0, 0.08, 0.7, 0.35, 0],
      'legL.rx': [0, 0, 0.09, -0.5, 0.2, 0], kneeL: [0, 0, 0.09, 0.5, 0.2, 0],
      footR: [0, 0, 0.18, -0.07, 0.35, 0],
      crouch: [0, 0, 0.12, 0, 0.21, 0.06, 0.35, 0],
      mouth: [0, 0, 0.03, 0.7, 0.28, 0.6, 0.35, 0],
    },
    olhos: 'surpreso',
  },
  faint: { // roda, amolece e senta no chão, tonto; fica assim até o jogo tirar
    dur: 1.2, hit: 0.75, hold: true,
    tracks: {
      'root.py': [0, 0, 0.42, 0.02, 0.52, 0.06, 0.74, -HIP + 0.07],
      'root.rz': [0, 0, 0.16, 0.12, 0.34, -0.14, 0.5, 0.05, 0.74, 0],
      'root.sq': [0, 0, 0.72, 0, 0.78, -0.14, 0.92, 0.05, 1.05, 0],
      'body.rx': [0, 0, 0.2, -0.1, 0.4, 0.1, 0.74, 0.16, 0.86, -0.02, 1.1, 0.08],
      'body.rz': [0, 0, 0.2, -0.1, 0.4, 0.1, 0.6, 0],
      'head.rx': [0, 0, 0.12, -0.12, 0.3, 0.16, 0.5, -0.06, 0.74, -0.1, 0.84, 0.26, 1.1, 0.1],
      'head.rz': [0, 0, 0.16, -0.24, 0.34, 0.26, 0.52, -0.2, 0.74, 0.1, 1.1, 0.16],
      'armL.rx': [0, 0, 0.3, -0.5, 0.52, -0.9, 0.78, 0.25], 'armR.rx': [0, 0, 0.3, -0.3, 0.52, -0.9, 0.78, 0.25],
      'armL.rz': [0, 0, 0.3, 0.5, 0.52, 0.9, 0.78, 0.25], 'armR.rz': [0, 0, 0.3, -0.5, 0.52, -0.9, 0.78, -0.25],
      elbL: [0, 0, 0.3, 0.6, 0.78, 0.15], elbR: [0, 0, 0.3, 0.6, 0.78, 0.15],
      'legL.rx': [0, 0, 0.46, 0, 0.72, -1.5], 'legR.rx': [0, 0, 0.46, 0, 0.72, -1.5],
      'legL.rz': [0, 0, 0.46, 0, 0.74, 0.3], 'legR.rz': [0, 0, 0.46, 0, 0.74, -0.3],
      kneeL: [0, 0, 0.3, 0.25, 0.5, 0.6, 0.74, 0.12], kneeR: [0, 0, 0.3, 0.1, 0.5, 0.6, 0.74, 0.12],
      mouth: [0, 0, 0.1, 0.5, 0.8, 0.5],
    },
    olhos: 'tonto',
    loop(P, t) { // sentado, a cabeça ainda gira devagar
      const k = smooth((t - 0.8) / 0.4) * 0.12;
      P[C['head.rz']] += k * Math.sin(t * 5);
      P[C['head.rx']] += k * Math.cos(t * 5);
      P[C['body.rz']] += k * 0.4 * Math.sin(t * 5 - 0.6);
    },
  },
  // ---------- a ilha da história (1.0) ----------
  // Machadinho e picareta: o cabo e as mãos seguem empunha.js; aqui vão o tronco, a cabeça e os pés.
  axe: { // de lado: recolhe por cima do ombro direito, gira o corpo e crava à frente
    dur: 0.65, hit: 0.33,
    tracks: {
      'armR.rx': [0, 0, 0.17, -1.9, 0.33, -1.2, 0.43, -1.2, 0.65, 0],
      'armL.rx': [0, 0, 0.17, -1.6, 0.33, -1.2, 0.43, -1.2, 0.65, 0],
      'body.ry': [0, 0, 0.17, -0.5, 0.33, 0.3, 0.43, 0.27, 0.65, 0],
      'body.rx': [0, 0, 0.17, -0.1, 0.33, 0.2, 0.43, 0.17, 0.65, 0],
      'body.rz': [0, 0, 0.17, -0.07, 0.33, 0.05, 0.65, 0],
      'body.pz': [0, 0, 0.17, -0.03, 0.33, 0.05, 0.43, 0.045, 0.65, 0],
      'head.ry': [0, 0, 0.17, 0.42, 0.33, -0.22, 0.43, -0.2, 0.65, 0], // o olhar não larga a árvore
      'head.rx': [0, 0, 0.17, 0.06, 0.33, -0.1, 0.65, 0],
      'root.sq': [0, 0, 0.17, 0.06, 0.33, -0.08, 0.397, 0.03, 0.521, 0],
      eyes: [0, 0, 0.218, 0, 0.298, -0.6, 0.443, -0.5, 0.521, 0],
      mouth: [0, 0, 0.186, 0, 0.282, -0.6, 0.43, -0.5, 0.521, 0],
      elbR: [0, 0, 0.17, 0.7, 0.33, 0.2, 0.65, 0], elbL: [0, 0, 0.17, 0.8, 0.33, 0.3, 0.65, 0],
      crouch: [0, 0, 0.17, 0.01, 0.33, 0.05, 0.443, 0.045, 0.65, 0],
      footL: [0, 0, 0.158, 0.08, 0.469, 0.08, 0.65, 0], footR: [0, 0, 0.158, -0.07, 0.469, -0.07, 0.65, 0],
    },
  },
  pick: { // de cima: ergue, desce com o peso do corpo e quica na pedra
    dur: 0.66, hit: 0.33,
    tracks: {
      'armR.rx': [0, 0, 0.18, -2, 0.33, -0.8, 0.45, -0.9, 0.66, 0],
      'armL.rx': [0, 0, 0.18, -1.7, 0.33, -0.8, 0.45, -0.9, 0.66, 0],
      'body.rx': [0, 0, 0.18, -0.2, 0.33, 0.4, 0.39, 0.34, 0.47, 0.3, 0.66, 0],
      'body.ry': [0, 0, 0.18, -0.16, 0.33, 0.06, 0.66, 0],
      'body.pz': [0, 0, 0.18, -0.03, 0.33, 0.05, 0.47, 0.03, 0.66, 0],
      'head.rx': [0, 0, 0.18, 0.12, 0.33, -0.18, 0.47, -0.12, 0.66, 0],
      'root.sq': [0, 0, 0.18, 0.08, 0.33, -0.12, 0.4, 0.05, 0.494, -0.02, 0.66, 0],
      eyes: [0, 0, 0.21, 0, 0.3, -0.6, 0.45, -0.5, 0.518, 0],
      mouth: [0, 0, 0.18, 0, 0.285, -0.6, 0.45, -0.5, 0.518, 0],
      elbR: [0, 0, 0.18, 0.7, 0.33, 0.2, 0.66, 0], elbL: [0, 0, 0.18, 0.8, 0.33, 0.3, 0.66, 0],
      crouch: [0, 0, 0.18, 0, 0.33, 0.06, 0.47, 0.045, 0.66, 0],
      footL: [0, 0, 0.16, 0.08, 0.494, 0.08, 0.66, 0], footR: [0, 0, 0.16, -0.07, 0.494, -0.07, 0.66, 0],
    },
  },
  martelar: { // três marteladas na estaca, que a esquerda segura. Martelo, estaca e mãos: player.js. O impacto avisado é o da primeira
    dur: 1.05, hit: 0.22,
    tracks: {
      'body.rx': [0, 0, 0.14, 0.24, 0.22, 0.42, 0.42, 0.28, 0.5, 0.44, 0.7, 0.26, 0.79, 0.48, 0.9, 0.42, 1.05, 0],
      'body.ry': [0, 0, 0.14, -0.14, 0.22, 0.05, 0.42, -0.1, 0.5, 0.05, 0.7, -0.14, 0.79, 0.07, 1.05, 0],
      'head.rx': [0, 0, 0.14, 0.02, 0.22, -0.12, 0.42, 0, 0.5, -0.12, 0.7, 0.02, 0.79, -0.14, 1.05, 0],
      'head.rz': [0, 0, 0.14, 0.1, 0.86, 0.1, 1.05, 0],
      'root.sq': [0, 0, 0.14, 0.03, 0.23, -0.05, 0.3, 0.01, 0.42, 0.03, 0.51, -0.05, 0.58, 0.01, 0.7, 0.04, 0.8, -0.07, 0.9, 0.02, 1.05, 0],
      eyes: [0, 0, 0.17, 0, 0.21, -0.6, 0.3, -0.5, 0.34, 0, 0.45, 0, 0.49, -0.6, 0.58, -0.5, 0.62, 0, 0.73, 0, 0.77, -0.6, 0.9, -0.5, 0.94, 0],
      mouth: [0, 0, 0.1, -0.6, 0.88, -0.6, 0.96, 0.4, 1.05, 0],
      crouch: [0, 0, 0.13, 0.1, 0.9, 0.11, 1.05, 0],
      footL: [0, 0, 0.12, 0.08, 0.88, 0.08, 1.05, 0], footR: [0, 0, 0.12, -0.07, 0.88, -0.07, 1.05, 0],
    },
  },
  mostra: { // "olha o que ganhei!": pulinho, a direita ergue a ferramenta (empunha.js) e a esquerda vai à cintura
    dur: 1.9, hit: 0.32,
    tracks: {
      'armR.rx': [0, 0, 0.14, -0.5, 0.32, -2.2, 1.6, -2.15, 1.9, 0],
      'armR.rz': [0, 0, 0.32, -0.45, 1.6, -0.45, 1.9, 0],
      elbR: [0, 0, 0.14, 0.7, 0.32, 0.2, 1.6, 0.25, 1.9, 0],
      'armL.rz': [0, 0, 0.32, 0.75, 1.6, 0.75, 1.9, 0],
      'armL.rx': [0, 0, 0.32, 0.7, 1.6, 0.7, 1.9, 0],
      'armL.ry': [0, 0, 0.32, -0.75, 1.6, -0.75, 1.9, 0],
      elbL: [0, 0, 0.32, 1.55, 1.6, 1.55, 1.9, 0],
      'root.py': [0, 0, 0.14, 0, 0.28, 0.14, 0.42, 0],
      'root.sq': [0, 0, 0.14, -0.1, 0.26, 0.11, 0.43, -0.09, 0.54, 0.04, 0.66, 0],
      'body.rx': [0, 0, 0.14, 0.18, 0.32, -0.12, 1.6, -0.1, 1.9, 0],
      'body.ry': [0, 0, 0.32, 0.2, 1.6, 0.2, 1.9, 0],
      'body.rz': [0, 0, 0.5, 0.05, 0.75, -0.04, 1, 0.05, 1.25, -0.04, 1.5, 0.03, 1.9, 0],
      'head.rx': [0, 0, 0.14, 0.1, 0.34, -0.14, 1.6, -0.1, 1.9, 0],
      'head.rz': [0, 0, 0.36, 0.1, 0.75, 0.16, 1, 0.07, 1.25, 0.16, 1.6, 0.1, 1.9, 0],
      eyes: [0, 0, 0.22, 0, 0.24, -0.75, 1.72, -0.75, 1.74, 0],
      mouth: [0, 0, 0.18, 0, 0.26, 0.8, 1.7, 0.8, 1.9, 0],
      crouch: [0, 0, 0.14, 0.07, 0.24, 0, 0.4, 0.05, 0.52, 0],
      footL: [0, 0, 0.4, 0, 0.46, 0.04, 1.6, 0.04, 1.9, 0], footR: [0, 0, 0.4, 0, 0.46, -0.04, 1.6, -0.04, 1.9, 0],
    },
  },
  // Deitado e acordar: o quadril fica sobre a origem do grupo; a cabeça vai para trás (-Z). Quem põe pernas e quadril no lugar é noChao().
  deitado: { // de costas na areia, um braço aberto e outro na barriga, respirando fundo
    dur: 0.4, hit: 0.2, hold: true,
    tracks: {
      'root.rx': [0, DEITA],
      'head.rx': [0, 0.16], 'head.rz': [0, 0.16], 'head.ry': [0, 0.12],
      'armL.rz': [0, 0.8], elbL: [0, 0.25],
      'armR.rx': [0, -0.2], 'armR.ry': [0, 1.25], 'armR.rz': [0, 0.1], elbR: [0, 1.5],
      'legL.rz': [0, 0.16], 'legR.rz': [0, -0.1], kneeR: [0, 0.12],
      eyes: [0, -0.95],
    },
    loop(P, t) {
      const b = Math.sin(t * 1.9);
      P[C['body.sq']] += 0.02 * b;
      P[C['armR.rx']] -= 0.05 * b;
      P[C['head.rx']] += 0.02 * Math.sin(t * 1.9 - 0.7);
      noChao(P, 0);
    },
  },
  acordar: { // pisca, abre os olhos, senta, sacode a areia do cabelo (impacto), olha em volta e levanta
    dur: 4.5, hit: 2.42,
    tracks: {
      'root.rx': [0, DEITA, 1.4, DEITA, 1.6, -1.36, 2, 0.05, 2.2, 0],
      'body.rx': [0, 0, 1.4, 0, 1.62, 0.24, 1.95, 0.34, 2.2, -0.02, 2.4, 0.06, 3.3, 0.04, 3.5, 0.12, 3.72, 0.55, 3.98, 0.3, 4.2, -0.08, 4.4, 0],
      'body.ry': [0, 0, 2.4, 0, 2.5, 0.12, 2.62, -0.14, 2.74, 0.14, 2.86, -0.12, 3, 0.06, 3.1, 0],
      'head.rx': [0, 0.16, 0.95, 0.16, 1.15, 0.36, 1.45, 0.42, 1.95, 0.05, 2.2, 0.16, 3, 0.12, 3.2, -0.06, 3.5, 0, 3.72, -0.24, 4.1, -0.05, 4.4, 0],
      'head.ry': [0, 0.12, 0.9, 0.12, 1.15, 0, 2.38, 0, 2.48, 0.5, 2.6, -0.55, 2.72, 0.55, 2.84, -0.5, 2.95, 0.3, 3.05, 0, 3.18, 0.5, 3.32, 0.5, 3.48, -0.3, 3.6, -0.25, 3.8, 0],
      'head.rz': [0, 0.16, 0.95, 0.16, 1.2, 0, 2.38, 0, 2.52, -0.14, 2.64, 0.14, 2.76, -0.14, 2.88, 0.12, 3.02, 0],
      // apoia as mãos atrás ao sentar e nos joelhos ao levantar
      'armL.rx': [0, 0, 1.4, 0, 1.75, 0.7, 2.15, 0.6, 3.45, 0.6, 3.7, -0.7, 3.95, -0.4, 4.3, 0],
      'armR.rx': [0, -0.2, 1.2, -0.2, 1.75, 0.7, 2.15, 0.6, 3.45, 0.6, 3.7, -0.7, 3.95, -0.4, 4.3, 0],
      'armL.rz': [0, 0.8, 1.4, 0.8, 1.9, 0.2, 2.38, 0.2, 2.5, 0.34, 3, 0.2, 3.6, 0.1, 4.05, 0.35, 4.4, 0],
      'armR.ry': [0, 1.25, 1.2, 1.25, 1.65, 0],
      'armR.rz': [0, 0.1, 1.2, 0.1, 1.75, -0.2, 2.38, -0.2, 2.5, -0.34, 3, -0.2, 3.6, -0.1, 4.05, -0.35, 4.4, 0],
      elbL: [0, 0.25, 1.4, 0.25, 1.9, 0, 3.45, 0, 3.7, 0.4, 4.4, 0], elbR: [0, 1.5, 1.2, 1.5, 1.7, 0, 3.45, 0, 3.7, 0.4, 4.4, 0],
      'legL.rz': [0, 0.16, 3.5, 0.16, 3.8, 0], 'legR.rz': [0, -0.1, 3.5, -0.1, 3.8, 0],
      kneeL: [0, 0, 1.5, 0, 2, 0.3, 3.45, 0.3, 3.6, 0.5, 3.82, 0], kneeR: [0, 0.12, 1.5, 0.12, 2, 0.1, 3.45, 0.1, 3.6, 0.5, 3.82, 0],
      'root.sq': [0, 0, 1.95, 0, 2.06, -0.07, 2.2, 0.02, 2.35, 0, 3.6, 0, 3.8, -0.07, 4.1, 0.08, 4.28, -0.03, 4.42, 0],
      crouch: [0, 0, 3.5, 0, 3.8, 0.21, 3.88, 0.2, 4.14, 0],
      eyes: [0, -0.95, 0.3, -0.95, 0.31, -0.5, 0.55, -0.5, 0.56, -0.95, 0.78, -0.95, 0.79, -0.5, 1, -0.5, 1.01, 0, 2.38, 0, 2.39, -0.95, 3.02, -0.95, 3.03, 0],
      mouth: [0, 0, 1.3, 0, 1.45, -0.6, 1.95, -0.5, 2.05, 0.3, 2.3, 0.1, 2.42, -0.6, 3, -0.6, 3.15, 0.4, 3.5, 0.4, 3.62, -0.6, 4, -0.5, 4.15, 0],
    },
    loop(P, t) { noChao(P, smooth((t - 3.5) / 0.3)); },
  },
};
/** Sentado ou deitado no chão: segura o quadril a um palmo da areia e as pernas esticadas, seja qual for a inclinação do tronco (root.rx). de pé: 0 = no chão, 1 = em pé. */
function noChao(P, dePe) {
  const k = 1 - dePe, a = -P[C['root.rx']];
  P[C['root.py']] += k * (0.11 - HIP * Math.cos(a));
  P[C['root.pz']] += k * HIP * Math.sin(a);
  P[C['legL.rx']] += k * (a - Math.PI / 2);
  P[C['legR.rx']] += k * (a - Math.PI / 2);
}
for (const a of Object.values(ACTIONS)) a.list = Object.entries(a.tracks).map(([k, v]) => [C[k], v]);

const HOP_SQ = [0, -0.04, 0.14, -0.1, 0.42, 0.13, 0.8, 0.06, 1, 0];

const eul = new Euler();
const quat = new Quaternion();
const eixo = new Vector3(), ponta = new Vector3();

/**
 * Membro de uma peça só que dobra macio. dir = [x, y] do pivô até a ponta; joints = [{ at, h }] da raiz para a
 * ponta (distância do pivô e meia largura da dobra). pose(a, b) gira cada junta no plano de dir e +Z.
 * punho = { at, r }: a mão, que pose(..., f) fecha (0..1) numa bola em volta do cabo.
 * Só mexe na malha quando o ângulo muda, e refaz a cópia se o guarda-roupa trocar a geometria da peça.
 */
function makeLimb(mesh, [dx, dy], joints, punho = null) {
  let own = null, base = null;
  const now = [0, 0, 0];
  const J0 = joints[0], J1 = joints[1];
  function prepare() {
    own?.dispose();
    const src = mesh.geometry;
    own = src.clone();
    own.boundingSphere = null;
    own.computeBoundingSphere();
    own.boundingSphere.radius *= 1.3; // dobrado continua dentro
    const p = own.attributes.position, m = own.attributes.normal, n = p.count, w = (s, j) => (j ? smooth((s - j.at + j.h) / (2 * j.h)) : 0);
    base = { i: [], s: [], t: [], ox: [], oy: [], ns: [], nt: [], nx: [], ny: [], a: [], b: [], k: [] };
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), s = x * dx + y * dy, a = w(s, J0);
      if (!a) continue; // acima da junta nada muda
      const u = m.getX(i), v = m.getY(i), ns = u * dx + v * dy;
      base.i.push(i); base.s.push(s); base.t.push(p.getZ(i)); base.ox.push(x - s * dx); base.oy.push(y - s * dy);
      base.ns.push(ns); base.nt.push(m.getZ(i)); base.nx.push(u - ns * dx); base.ny.push(v - ns * dy);
      base.a.push(a); base.b.push(w(s, J1));
      const mao = punho ? smooth((s - punho.at + 0.05) / 0.025) : 0, raio = mao && Math.hypot(s - punho.at, x - s * dx, y - s * dy, p.getZ(i) - punho.z);
      base.k.push(mao && raio > 0 ? mao * (punho.r / raio - 1) : 0); // quanto encolhe até a bola do punho
    }
    now[0] = now[1] = now[2] = 0;
    mesh.geometry = own;
  }
  return {
    mesh,
    pose(a, b = 0, f = 0) {
      if (mesh.geometry !== own) prepare();
      if (Math.abs(a - now[0]) < 0.002 && Math.abs(b - now[1]) < 0.002 && Math.abs(f - now[2]) < 0.01) return;
      now[0] = a; now[1] = b; now[2] = f;
      const p = own.attributes.position, m = own.attributes.normal, P = p.array, M = m.array, q = base;
      for (let k = 0; k < q.i.length; k++) {
        let s = q.s[k], t = q.t[k], u = q.ns[k], v = q.nt[k], c, d, e;
        const g = 1 + f * q.k[k];
        if (g !== 1) { s = punho.at + (s - punho.at) * g; t = punho.z + (t - punho.z) * g; }
        if (b && q.b[k]) {
          c = Math.cos(b * q.b[k]); d = Math.sin(b * q.b[k]); e = s - J1.at;
          s = J1.at + e * c - t * d; t = e * d + t * c;
          e = u; u = e * c - v * d; v = e * d + v * c;
        }
        c = Math.cos(a * q.a[k]); d = Math.sin(a * q.a[k]); e = s - J0.at;
        s = J0.at + e * c - t * d; t = e * d + t * c;
        e = u; u = e * c - v * d; v = e * d + v * c;
        const i = q.i[k] * 3;
        P[i] = q.ox[k] * g + s * dx; P[i + 1] = q.oy[k] * g + s * dy; P[i + 2] = t;
        M[i] = q.nx[k] + u * dx; M[i + 1] = q.ny[k] + u * dy; M[i + 2] = v;
      }
      p.needsUpdate = m.needsUpdate = true;
    },
    /** Leva um nó preso à ponta (posição de repouso em v, giro em q) junto com a dobra. */
    carry(v, q, a) {
      const s = v.x * dx + v.y * dy, t = v.z, e = s - J0.at, c = Math.cos(a), d = Math.sin(a);
      const S = J0.at + e * c - t * d;
      v.x += (S - s) * dx; v.y += (S - s) * dy; v.z = e * d + t * c;
      q.premultiply(quat.setFromAxisAngle(eixo.set(dy, -dx, 0), a));
    },
  };
}

export function createRig(group) {
  const parts = group.userData.parts || {};
  const nodes = []; // peças existentes, com o repouso guardado
  const addNode = (o, base) => {
    if (o) nodes.push({ o, base, pos: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
  };
  // 'root' é o modelo dentro do grupo: o grupo em si pertence a quem move o personagem.
  PARTS.forEach((name, i) => name !== 'handR' && addNode(name === 'root' ? group.children[0] : parts[name], i * CH.length));
  // Rosto em sprite: os canais eyes/mouth escolhem o desenho (ver faceFrames).
  const face = parts.face ? createFace(parts.face, group.name) : null;
  let mood = null, moodT = 0; // expressão forçada por um tempo (rig.mood)
  // sentar: desce o quadril até o assento, sobrando a meia espessura da perna
  const seatLift = 0.07 - (parts.legL ? parts.legL.position.y : HIP);

  const hip = parts.legL ? parts.legL.position.y : HIP;
  const bone = hip * KNEE, sole = hip * (1 - ANKLE); // coxa (= canela) e altura do tornozelo
  const legs = {}, arms = {};
  for (const s of ['L', 'R']) {
    const side = s === 'L' ? 1 : -1, leg = parts['leg' + s], arm = parts['arm' + s], hand = parts['hand' + s];
    if (leg?.isMesh) legs[s] = makeLimb(leg, [0, -1], [{ at: bone, h: 0.036 }, { at: bone * 2, h: 0.026 }]);
    if (arm?.isMesh) arms[s] = { ...makeLimb(arm, [Math.sin(ARM) * side, -Math.cos(ARM)], [{ at: ELBOW, h: 0.04 }], hand && { at: hand.position.x * Math.sin(ARM) * side - hand.position.y * Math.cos(ARM), z: hand.position.z, r: 0.042 }), hand, pos: hand?.position.clone(), q: hand?.quaternion.clone() };
  }
  const feet = { L: { x: 0, y: 0, a: 0, side: 0 }, R: { x: 0, y: 0, a: 0, side: 0 } }; // passo de cada pé: à frente, altura, giro

  const P = new Float32Array(SIZE);    // pose desejada
  const out = new Float32Array(SIZE);  // pose mostrada
  const from = new Float32Array(SIZE); // foto da pose no começo da transição
  let fade = 1, fadeS = FADE;

  let time = Math.random() * 10; // cada personagem respira fora de sincronia
  let stepW = 0; // 0..1: quanto o passo manda nos pés
  let phase = 0, moveW = 0, runW = 0, airW = 0, talkW = 0, lookW = 0;
  let lastRot = null, turnV = 0;                   // giro do grupo, rad/s
  let lastSpeed = 0, accel = 0, pitch = 0, pitchV = 0, bank = 0, glance = 0;
  let landT = 9, wasAir = false, guardW = 0;
  const holdW = { L: 0, R: 0 }; // quanto cada mão está no cabo
  // Pés plantados: parado ou agindo, o pé só muda de lugar com um passinho no ar; se o corpo anda, ele fica onde pisou.
  const pisa = { L: { x: 0, z: 0, x0: 0, z0: 0, q: -1, alto: 0, pulo: 0 }, R: { x: 0, z: 0, x0: 0, z0: 0, q: -1, alto: 0, pulo: 0 } };
  const era = new Vector3();
  let eraRaiz = 0, plantado = false;
  let punhoR = 0; // mão direita fechada numa ferramenta de uma mão só
  let blinkIn = 1 + Math.random() * 3, blinkT = 9;
  let lookIn = 2, lookY = 0, lookX = 0, headY = 0, headX = 0;
  let twitchIn = 3, twitchT = 9, twitchEar = 'earL.rz', twitchDir = 1;
  let spring = 0, springV = 0, lastDrive = null; // orelhas e rabo chegam atrasados
  let cur = null; // ação atual { def, name, t, hit, done, lift, onHit, onDone }

  const PERNAS = ['legL.rx', 'legR.rx', 'legL.rz', 'legR.rz', 'legL.py', 'legR.py', 'kneeL', 'kneeR', 'ankL', 'ankR'].map((c) => C[c]);
  let dePe = true; // a transição começou com os pés plantados?
  function beginFade(s = FADE) { dePe = plantado; from.set(out); fade = 0; fadeS = s; }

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

  /** opts.lift (opcional): ajuste fino da altura do modelo em sit/sleep. opts.chao: senta no chão, pernas esticadas. */
  function play(name, opts = {}) {
    const def = opts.chao && ACTIONS[name + '_chao'] || ACTIONS[name];
    if (!def) {
      console.warn('Animação desconhecida: ' + name);
      if (opts.onDone) opts.onDone();
      return false;
    }
    const old = cur;
    const lift = opts.lift ?? (name === 'sit' ? seatLift : def.lift ?? 0);
    cur = { def, name, t: 0, hit: false, done: false, lift, onHit: opts.onHit, onDone: opts.onDone };
    beginFade(def.fade);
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

  /**
   * Um pé no instante u (0..1) do ciclo: 0 = calcanhar toca o chão à frente; `duty` = parte do ciclo com o pé no chão.
   * S = quanto o chão recua durante o apoio (m): o pé fica parado no chão de verdade. Escreve o tornozelo em f.
   */
  function step(f, u, duty, S, lift, off, w, cx, sx) {
    const back = -0.028 * Math.min(1, S * 4);
    const roll = cx > 0.4 ? w : 0;           // de lado e de costas o pé vai chapado
    const ground = (q) => S * (0.5 - q);
    const flat = (q) => {                    // apoiado: bate o calcanhar, assenta, rola na ponta
      let a = 0, x = 0, y = sole;
      if (q < 0.18) {
        a = -TOE_UP * (1 - q / 0.18) * roll;
        x = -HEEL + HEEL * Math.cos(a) + sole * Math.sin(a);
        y = -HEEL * Math.sin(a) + sole * Math.cos(a);
      } else if (q > 0.5) {
        a = off * smooth((q - 0.5) / 0.55) * roll;
        x = TOE - TOE * Math.cos(a) + sole * Math.sin(a);
        y = TOE * Math.sin(a) + sole * Math.cos(a);
      }
      f.a = a; f.x = x; f.y = y;
    };
    let g;
    if (u < duty) { flat(u / duty); g = ground(u / duty); }
    else { // no ar: larga atrás, dobra o joelho e vai buscar o próximo apoio
      const q = (u - duty) / (1 - duty), q2 = q * q, q3 = q2 * q, m = -S * (1 - duty) / duty;
      flat(1); const x0 = f.x, y0 = f.y, a0 = f.a;
      flat(0); const x1 = f.x, y1 = f.y, a1 = f.a, e = 3 * q2 - 2 * q3;
      g = S * (e - 0.5) + m * (0.6 * (q3 - 2 * q2 + q) + 0.35 * (q3 - q2));
      f.x = lerp(x0, x1, e);
      f.y = lerp(y0, y1, e) + lift * Math.sin(Math.PI * Math.pow(q, 0.8)) * w;
      f.a = lerp(a0, a1, smooth(q * 1.15));
    }
    f.x = (g + back) * cx + f.x;
    f.side = g * sx;
  }

  /** Decide onde cada pé está quando não é o passo (locomotion) que manda. Troca os canais footL e footR. */
  function planta(dt, air) {
    const { position: g } = group, c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y), dx = g.x - era.x, dz = g.z - era.z;
    const raiz = P[C['root.pz']], lado = dx * c - dz * s, frente = dx * s + dz * c + raiz - eraRaiz;
    era.copy(g);
    eraRaiz = raiz;
    const livre = air || stepW > 0.05 || Math.abs(P[C['root.py']]) > 0.004 || Math.abs(P[C['root.rx']]) > 0.05 || (cur && cur.def.hold && cur.name !== 'fishing') || Math.hypot(lado, frente) > 0.5;
    plantado = !livre;
    for (const k of ['L', 'R']) {
      const f = pisa[k], quer = P[C['foot' + k]] + rig.vai;
      if (livre) { f.x = 0; f.z = P[C['foot' + k]]; f.q = -1; f.alto = 0; continue; }
      f.x -= lado; f.z -= frente; f.x0 -= lado; f.z0 -= frente;
      const longe = Math.hypot(f.x, f.z - quer);
      if (f.q < 0 && longe > 0.012 && pisa[k === 'L' ? 'R' : 'L'].q < 0) { f.q = 0; f.x0 = f.x; f.z0 = f.z; f.pulo = clamp(longe * 0.25, 0.012, 0.045); }
      if (f.q >= 0) {
        f.q = Math.min(1, f.q + dt / PASSO);
        const e = smooth(f.q);
        f.x = lerp(f.x0, 0, e); f.z = lerp(f.z0, quer, e);
        f.alto = f.pulo * Math.sin(Math.PI * f.q);
        if (f.q >= 1) { f.q = -1; f.alto = 0; }
      }
      P[C['foot' + k]] = f.z;
    }
  }

  /** Do pé para o quadril: dobra joelho e tornozelo para a sola ficar onde o passo (ou a ação) mandou. */
  function solveLeg(s, w) {
    const f = feet[s], leg = 'leg' + s;
    P[C[leg + '.py']] -= P[C.crouch];
    const x = f.x * w + P[C['foot' + s]] - P[C[leg + '.pz']];
    const y = hip + P[C[leg + '.py']] - lerp(sole, f.y, w) - (plantado ? pisa[s].alto : 0);
    const D = Math.min(Math.hypot(x, y), 2 * bone), half = Math.acos(D / (2 * bone)), a = Math.atan2(x, y);
    P[C[leg + '.rx']] -= a + half;
    P[C[leg + '.rz']] += Math.atan2(f.side * w + (plantado ? pisa[s].x : 0), hip);
    P[C['knee' + s]] += 2 * half;
    P[C['ank' + s]] -= f.a * w + a - half;
  }

  function locomotion(dt, speed, turn, run, grounded, dir) {
    // O ritmo sobe com a velocidade e o passo alonga junto. Girar parado também dá passinhos.
    const pace = Math.max(speed, Math.min(1, Math.abs(turn) * 0.12));
    const rate = 1.35 + 0.58 * Math.min(pace, 5); // ciclos por segundo
    if (pace > 0.05 && grounded) {
      const before = Math.floor(phase * 2);
      phase += rate * dt;
      // o pé esquerdo toca o chão em 0 e o direito em 0,5
      if (Math.floor(phase * 2) !== before && speed > 0.05 && rig.onStep) rig.onStep(run);
      phase %= 1;
    } else if (moveW < 0.05) phase = 0.8; // o próximo passo já começa com o pé no ar

    const w = moveW * (1 - airW);
    stepW = clamp(w * 2.2, 0, 1);
    if (w < 0.001) return;
    const cx = Math.cos(dir), sx = Math.sin(dir);
    const duty = lerp(0.52, 0.34, runW), lift = lerp(0.03, 0.075, runW), off = lerp(0.55, 0.85, runW);
    const S = Math.min(speed * duty / rate, 0.46);
    step(feet.L, phase, duty, S, lift, off, w, cx, sx);
    step(feet.R, (phase + 0.5) % 1, duty, S, lift, off, w, cx, sx);

    const mid = phase - duty / 2;              // 0 = meio do apoio do pé esquerdo
    const side = Math.cos(mid * TAU);          // +1 peso no esquerdo, -1 no direito
    const beat = Math.cos(2 * mid * TAU);      // +1 no meio de cada apoio
    const s = Math.cos(phase * TAU);           // +1 perna esquerda à frente
    const late = Math.cos((phase - 0.06) * TAU); // braços chegam um tico depois
    // andando o corpo sobe sobre a perna de apoio; correndo afunda nela e voa entre os passos
    const bob = lerp(-0.02 + 0.011 * beat, -0.02 - 0.028 * beat, runW) * w;
    P[C['body.py']] += bob;
    P[C['legL.py']] += bob; P[C['legR.py']] += bob;
    P[C['legL.pz']] += 0.016 * s * w; P[C['legR.pz']] -= 0.016 * s * w; // a bacia gira e alonga o passo
    P[C['body.sq']] += lerp(0.008, -0.022, runW) * Math.cos(2 * mid * TAU - 0.5) * w;
    P[C['body.px']] += side * lerp(0.012, 0.005, runW) * w;
    P[C['body.rz']] -= side * lerp(0.045, 0.03, runW) * w;
    P[C['body.ry']] += s * lerp(0.12, 0.2, runW) * w * cx;
    P[C['body.rx']] += lerp(0.04, 0.2, runW) * w * cx;
    // braços soltos, opostos às pernas; correndo, cotovelo dobrado
    const arm = lerp(0.52, 0.85, runW) * w * (0.4 + 0.6 * cx), carry = 1 - rig.load, open = lerp(0.02, 0.1, runW) * w;
    P[C['armL.rx']] += late * arm - 0.08 * runW * w;
    P[C['armR.rx']] -= (late * arm + 0.08 * runW * w) * carry;
    P[C['armL.rz']] += open + 0.08 * late * w;
    P[C['armR.rz']] -= open - 0.08 * late * w;
    P[C.elbL] += (lerp(0.3, 1.3, runW) - 0.24 * late) * w;
    P[C.elbR] += (lerp(0.3, 1.3, runW) + 0.24 * late) * w * lerp(1, carry, 0.6);
    // a cabeça compensa quase tudo: o olhar fica firme à frente
    P[C['head.ry']] -= s * lerp(0.1, 0.17, runW) * w * cx;
    P[C['head.rz']] += Math.cos(mid * TAU - 0.5) * lerp(0.03, 0.02, runW) * w;
    P[C['head.rx']] += (lerp(-0.03, -0.15, runW) - Math.cos(2 * mid * TAU - 0.9) * lerp(0.015, 0.035, runW)) * w;
    P[C['tail.ry']] -= Math.sin(phase * TAU - 0.8) * 0.3 * w;
    P[C['earL.rx']] -= 0.25 * runW * w;
    P[C['earR.rx']] -= 0.25 * runW * w;
  }

  /** Escudo erguido à frente com o braço esquerdo, por cima de qualquer passo. */
  function defend(dt) {
    guardW = damp(guardW, clamp(rig.guard, 0, 1), 30, dt);
    if (guardW < 0.001) return;
    const w = guardW, set = (c, v) => { P[C[c]] = lerp(P[C[c]], v, w); };
    set('armL.rx', -1.02); set('armL.rz', -0.5); set('elbL', 1.05);
    set('armR.rx', 0.3); set('armR.rz', -0.15); set('elbR', 0.9);
    set('body.ry', -0.16);
    P[C['body.rx']] += 0.14 * w;
    P[C['head.rx']] -= 0.06 * w;
    P[C['head.ry']] += 0.14 * w;
    P[C.crouch] += 0.035 * w;
    P[C.footL] += 0.06 * w * (1 - moveW);
    P[C.footR] -= 0.07 * w * (1 - moveW);
  }

  /** Peso do corpo: inclina ao arrancar, freia para trás, assenta com um leve balanço e deita nas curvas. */
  function inertia(dt, speed, turn, look, free) {
    const acc = clamp((speed - lastSpeed) / dt, -20, 20);
    lastSpeed = speed;
    accel = damp(accel, free ? acc : 0, 18, dt);
    pitchV += (150 * (accel * 0.018 - pitch) - 13 * pitchV) * dt;
    pitch = clamp(pitch + pitchV * dt, -0.22, 0.26);
    bank = damp(bank, free ? clamp(turn * speed * 0.009, -0.17, 0.17) : 0, 11, dt);
    glance = damp(glance, free ? clamp(look, -0.7, 0.7) : 0, 16, dt);
    P[C['body.rx']] += pitch;
    P[C['head.rx']] -= pitch * 0.55;
    P[C['root.rz']] -= bank * 0.5;
    P[C['body.rz']] -= bank * 0.7;
    P[C['head.rz']] += bank * 0.6;
    P[C['head.ry']] += glance * 0.6; // olha para onde vai antes de o corpo chegar
    P[C['body.ry']] += glance * 0.15;
  }

  function idle(dt, resting) {
    const b = Math.sin((time / 2.5) * TAU);
    const deep = cur && (cur.name === 'sleep' || cur.name === 'deitado') ? 2 : 1;
    P[C['body.sq']] += 0.014 * b * deep;
    P[C['armL.rz']] += 0.05 + 0.025 * b;
    P[C['armR.rz']] -= 0.05 + 0.025 * b;
    if (!cur) { P[C.elbL] += 0.16 + 0.03 * b; P[C.elbR] += 0.16 + 0.03 * b; }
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
    P[C['armR.rx']] -= (0.42 + 0.2 * Math.sin(time * 4.3)) * talkW;
    P[C['armL.rx']] -= (0.2 + 0.14 * Math.sin(time * 3.7 + 1)) * talkW;
    P[C.elbR] += (0.95 + 0.35 * Math.sin(time * 4.3 - 0.7)) * talkW;
    P[C.elbL] += (0.55 + 0.25 * Math.sin(time * 3.7 + 0.3)) * talkW;
    P[C['body.sq']] += 0.012 * Math.sin(time * 7.1 - 0.6) * talkW;
  }

  function jump(dt, air) {
    if (airW > 0.001) {
      P[C['root.sq']] += air ? sample(HOP_SQ, air) : 0;
      P[C['legL.rx']] -= 0.8 * airW;
      P[C.kneeL] += 1.05 * airW;
      P[C['legR.rx']] -= 0.1 * airW;
      P[C.kneeR] += 0.95 * airW;
      P[C.ankR] -= 0.4 * airW;
      P[C['armL.rz']] += 0.95 * airW;
      P[C['armR.rz']] -= 0.95 * airW;
      P[C.elbL] += 0.5 * airW;
      P[C.elbR] += 0.5 * airW;
      P[C['head.rx']] -= 0.1 * airW;
    }
    if (wasAir && !air) landT = 0;
    wasAir = !!air;
    if (landT < 0.5) { // amassa ao tocar o chão e volta com um leve quique
      const e = Math.exp(-9 * landT);
      P[C['root.sq']] -= 0.1 * e * Math.cos(16 * landT);
      P[C.crouch] += Math.max(0, 0.075 * e * Math.cos(13 * landT));
      P[C['body.rx']] += 0.12 * e;
      landT += dt;
    }
  }

  // ---------- mãos no cabo (rig.hold) ----------
  const palm = new Vector3(), pole = new Vector3(), side3 = new Vector3(), want = new Vector3(), quatB = new Quaternion(), quatC = new Quaternion();
  const mA = new Matrix4(), mB = new Matrix4(), palmas = { L: new Vector3(), R: new Vector3() };
  /** Onde a palma fica, no espaço do braço, com o cotovelo em e. */
  const palmAt = (arm, e) => { palm.copy(arm.pos); arm.carry(palm, quatC.identity(), e); return palm; };
  /** Leva a palma ao ponto `alvo` (espaço do tronco): dobra o cotovelo, que aponta para fora e para baixo, e gira o ombro. Devolve o cotovelo. */
  function grab(arm, node, side, alvo, e0, w) {
    want.copy(alvo).sub(node.position);
    const d = want.length();
    let lo = 0, hi = 2.5;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (palmAt(arm, m).length() > d) lo = m; else hi = m; }
    const e = (lo + hi) / 2;
    palmAt(arm, e).normalize();
    // base de cá: linha ombro-palma e o lado do cotovelo
    pole.set(Math.sin(ARM) * side, -Math.cos(ARM), 0);
    pole.addScaledVector(palm, -pole.dot(palm));
    if (pole.lengthSq() < 1e-6) pole.set(0, 0, -1).addScaledVector(palm, palm.z);
    pole.normalize();
    mA.makeBasis(palm, pole, side3.crossVectors(palm, pole)).transpose();
    // base de lá
    want.normalize();
    pole.set(0.75 * side, -0.65, -0.25);
    pole.addScaledVector(want, -pole.dot(want)).normalize();
    mB.makeBasis(want, pole, side3.crossVectors(want, pole));
    quatB.setFromRotationMatrix(mB.multiply(mA));
    node.quaternion.slerp(quatB, w);
    return lerp(e0, e, w);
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
    for (const s of ['L', 'R']) {
      legs[s]?.pose(-out[C['knee' + s]], out[C['ank' + s]]);
      const arm = arms[s];
      if (!arm) continue;
      let e = out[C['elb' + s]];
      if (holdW[s] > 0.001) e = grab(arm, parts['arm' + s], s === 'L' ? 1 : -1, palmas[s], e, holdW[s]);
      arm.pose(e, 0, s === 'R' ? Math.max(holdW.R, punhoR) : holdW.L);
      if (!arm.hand) continue;
      const h = arm.hand, b = s === 'R' ? PARTS.indexOf('handR') * CH.length : -1;
      h.position.copy(arm.pos);
      h.quaternion.copy(arm.q);
      if (b >= 0) h.quaternion.premultiply(quat.setFromEuler(eul.set(out[b + 3], out[b + 4], out[b + 5])));
      arm.carry(h.position, h.quaternion, e);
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
    if (cur?.def.olhos && !(cur.done && !cur.def.hold)) eyes = cur.def.olhos;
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
    guard: 0, // 0..1: escudo erguido à frente
    hold: null, // fn(dt) => { L, R } ou null: pontos (espaço do tronco) que as duas mãos seguram (null = essa mão está solta); ver empunha.js
    vai: 0, // m: quanto o corpo ainda vai andar para a frente nesta ação (o pé já pisa onde ele vai parar)
    abre: 0, // rad: braço direito mais aberto (o que ele leva não encosta na perna)
    load: 0, // 0..1: quanto a mão direita está ocupada (balança menos ao andar)
    onStep: null, // fn(run): chamada em cada contato do pé
    get playing() { return cur ? cur.name : null; },
    face,
    /** Força uma expressão por alguns segundos: { eyes, mouth, cheeks } (nomes em face.js). */
    mood(expr, seconds = 1.2) { mood = expr; moodT = expr ? seconds : 0; },
    /** Está sentado ou deitado, já acomodado? */
    get holding() { return !!(cur && cur.def.hold && cur.done); },
    play,
    stop,
    /** Balanço do corpo agora (para a bolsa acompanhar). */
    get sway() { return spring; },
    /** Segundos da ação em curso, e quanto ela dura. */
    get clock() { return cur ? cur.t : 0; },
    get length() { return cur ? cur.def.dur : 0; },
    /** Para quem segura algo balançar junto: corrida (0..1) e passada (-1..1). */
    get running() { return runW; },
    get beat() { return Math.sin(phase * TAU * 2) * moveW; },
    /** Giro do antebraço direito em relação ao corpo (rad, como armR.rx): quem segura algo compensa com ele. */
    get reach() { return out[C['armR.rx']] - out[C.elbR]; },
    /** air: 0/false no chão; 0..1 = progresso do pulinho (true vale 0,5). look: ângulo até para onde vai (vira a cabeça antes).
     *  dir: ângulo entre o corpo e o rumo (0 = para a frente; defendendo, anda de lado e de costas). */
    update(dt, { speed = 0, run = false, air = 0, talking = false, look = 0, dir = 0 } = {}) {
      if (dt <= 0) return;
      if (air === true) air = 0.5;
      time += dt;
      if (speed > 0.05 && rig.holding) stop();
      advance(dt);

      const ry = group.rotation.y;
      const spun = lastRot === null ? 0 : Math.atan2(Math.sin(ry - lastRot), Math.cos(ry - lastRot)) / dt;
      lastRot = ry;
      turnV = damp(turnV, clamp(spun, -14, 14), 25, dt);
      const pace = Math.max(speed > 0.05 ? clamp(speed / 1.7, 0.3, 1) : 0, clamp((Math.abs(turnV) - 1) * 0.12, 0, 0.45));
      moveW = damp(moveW, cur ? 0 : pace, pace > moveW ? 18 : 11, dt);
      runW = damp(runW, smooth((speed - 2.3) / 1.1), 14, dt); // trote e corrida vêm da velocidade real
      airW = damp(airW, air ? 1 : 0, 32, dt);
      talkW = damp(talkW, talking ? 1 : 0, 16, dt);

      P.fill(0);
      idle(dt, !rig.still && speed <= 0.05 && !talking && !air && (!cur || cur.name === 'sit' || cur.name === 'fishing'));
      locomotion(dt, speed, turnV, run, !air && !cur, dir);
      inertia(dt, speed, turnV, look, !cur);
      talk();
      jump(dt, air);
      if (cur) {
        for (const [i, keys] of cur.def.list) P[i] += sample(keys, cur.t);
        if (cur.def.loop) cur.def.loop(P, cur.t);
        if (cur.lift) P[C['root.py']] += cur.lift * smooth(cur.t / 0.28);
      }
      defend(dt);
      const pegando = rig.hold?.(dt);
      for (const s of ['L', 'R']) {
        if (pegando?.[s]) palmas[s].copy(pegando[s]);
        holdW[s] = damp(holdW[s], pegando?.[s] ? 1 : 0, 26, dt); // ao largar, as mãos descem macio
      }
      punhoR = damp(punhoR, rig.load > 0 ? 1 : 0, 26, dt);
      if (!cur) P[C['armR.rz']] -= rig.abre;
      P[C['body.py']] -= P[C.crouch];
      planta(dt, air);
      solveLeg('L', stepW);
      solveLeg('R', stepW);

      // orelhas e rabo: mola puxada pelo movimento da cabeça
      const drive = P[C['body.rx']] + P[C['head.rx']] - 1.5 * P[C['root.sq']];
      if (lastDrive !== null) springV -= (drive - lastDrive) * 7;
      lastDrive = drive;
      springV += (-170 * spring - 13 * springV) * dt;
      spring = clamp(spring + springV * dt, -0.5, 0.5);
      P[C['earL.rx']] += spring;
      P[C['earR.rx']] += spring;
      P[C['tail.rx']] += spring * 0.7;

      fade = Math.min(1, fade + dt / fadeS);
      const k = smooth(fade);
      for (let i = 0; i < SIZE; i++) out[i] = lerp(from[i], P[i], k);
      if (plantado && dePe) for (const i of PERNAS) out[i] = P[i]; // a transição não arrasta o pé pelo chão
      apply(dt);
    },
  };
  return rig;
}
