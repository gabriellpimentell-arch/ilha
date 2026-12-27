// Ferramentas de duas mãos (pá, enxada, rede, machadinho e picareta): onde o cabo fica e para onde aponta. As mãos vão atrás dele (rig.hold em anim.js).
// Medidas no espaço do tronco (nó `body`): quadril em y = 0, chão em y = -0,37, ombros em (±0,09; 0,287; 0). +Z = frente.
// Pose = [mx,my,mz, ax,ay,az]: ponta do cabo (mão esquerda) e direção dela até a lâmina ou o aro. Só importa a direção de a.
// A frente do modelo (+Z dele: face que cava, boca da rede) olha sempre para a frente do corpo, ou para baixo no golpe.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, damp, lerp } from './core.js';

const OMBRO = [-0.09, 0.287, 0], ALCANCE = 0.268; // do ombro à palma, com um fio de folga
export const DUAS_MAOS = {
  shovel: {
    pega: 0.25, minimo: 0.06, // m da mão esquerda à direita, ao longo do cabo; ela escorrega até onde o braço alcança
    parado: [0.03, 0.25, 0.135, -0.6, -0.78, 0.14],
    correndo: [0.05, 0.24, 0.135, -0.84, -0.5, 0.16],
    acoes: {
      // ergue, crava à frente, alavanca e tira a terra
      dig: [
        [0.12, 0.05, 0.27, 0.15, -0.3, -0.75, 0.55], [0.2, 0.05, 0.175, 0.13, -0.2, -0.72, 0.68], [0.27, 0.05, 0.165, 0.13, -0.2, -0.7, 0.7],
        [0.38, 0.06, 0.12, 0.1, -0.28, -0.1, 0.95],
      ],
      // enche a lâmina embaixo e joga o bloco à frente
      build: [
        [0.1, 0.07, 0.17, 0.1, -0.34, -0.62, 0.72], [0.2, 0.05, 0.13, 0.13, -0.2, 0.34, 0.92], [0.3, 0.05, 0.14, 0.13, -0.22, 0.18, 0.95],
      ],
    },
  },
  hoe: {
    pega: 0.25, minimo: 0.06, baixo: true, // a lâmina olha para a frente; com o cabo apontado para a frente, morde o chão
    parado: [0.03, 0.25, 0.135, -0.6, -0.78, 0.14],
    correndo: [0.05, 0.24, 0.135, -0.84, -0.5, 0.16],
    acoes: {
      // ergue ao lado da cabeça, desce no chão à frente, morde e puxa a terra para si
      hoe: [
        [0.18, 0, 0.2, 0.15, -0.76, 0.63, -0.02], [0.29, 0.05, 0.17, 0.15, -0.16, -0.42, 0.89], [0.35, 0.05, 0.165, 0.145, -0.16, -0.45, 0.87],
        [0.52, 0.05, 0.15, 0.11, -0.2, -0.68, 0.62],
      ],
    },
  },
  net: {
    pega: 0.17, baixo: true, minimo: 0.06,
    parado: [0.03, 0.07, 0.15, -0.76, 0.62, 0.16],
    correndo: [0.06, 0.09, 0.15, -0.76, 0.62, 0.16],
    acoes: {
      // recolhe por cima do ombro e baixa a boca da rede no chão à frente
      net: [
        [0.17, -0.03, 0.21, 0.14, -0.76, 0.62, -0.18], [0.27, 0.05, 0.18, 0.13, -0.12, -0.2, 0.97], [0.42, 0.05, 0.17, 0.13, -0.14, -0.24, 0.96],
      ],
    },
  },
  // Machadinho e picareta (1.0): medidas da pá. fio: para onde a lâmina olha, quando não é a regra de cima; a pose pode trazer o seu nos 3 últimos.
  axe: {
    pega: 0.2, minimo: 0.06, fio: [-0.5, -0.25, 1], cai: true, // cai: a descida acelera até bater
    parado: [0.05, 0.05, 0.15, -0.72, 0.67, 0.2], // lâmina para cima, ao lado do ombro (pedido do criador)
    correndo: [0.07, 0.07, 0.15, -0.74, 0.64, 0.22],
    acoes: {
      // deita atrás do ombro direito, varre de lado e crava o fio no tronco, que está em frente; fica preso um instante
      axe: [
        [0.17, -0.01, 0.21, 0.15, -0.84, 0.52, -0.14, 0.3, 0.2, 1], [0.33, 0.11, 0.2, 0.1, -0.68, 0.18, 0.72, 0.72, -0.2, 0.68], [0.43, 0.11, 0.195, 0.1, -0.66, 0.17, 0.74, 0.72, -0.2, 0.68],
      ],
    },
  },
  pick: {
    pega: 0.25, minimo: 0.06, baixo: true, cai: true,
    parado: [0.05, 0.05, 0.15, -0.78, 0.58, 0.24], // ponta para cima, como o machadinho; mais aberta por causa das duas pontas
    correndo: [0.07, 0.07, 0.15, -0.8, 0.55, 0.26],
    acoes: {
      // ergue ao lado da cabeça, crava a ponta e dá um pulinho para trás
      pick: [
        [0.18, -0.03, 0.22, 0.155, -0.84, 0.54, -0.04], [0.33, 0.05, 0.2, 0.15, -0.14, 0.36, 0.92], [0.39, 0.05, 0.21, 0.15, -0.15, 0.48, 0.86], [0.47, 0.05, 0.2, 0.145, -0.16, 0.34, 0.92],
      ],
    },
  },
};
/** "Olha o que ganhei!" (ação `mostra`): só a mão direita, com a ferramenta para o alto e longe da cabeça. Vale para todas. */
const MOSTRA = [[0.32, -0.255, 0.27, 0.13, -0.42, 0.87, 0.26], [1.6, -0.26, 0.275, 0.125, -0.45, 0.86, 0.24]], PUNHO = 0.1;

const suave = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const eixoX = new Vector3(), eixoY = new Vector3(), eixoZ = new Vector3(), base = new Matrix4();

/** Uma por personagem. update() escreve a pose do cabo e os pontos das duas mãos, tudo no espaço do tronco. */
export function createGrip() {
  const agora = new Float64Array(6), inicio = new Float64Array(6), descanso = new Float64Array(6);
  const fio = new Float64Array(3), fioInicio = new Float64Array(3);
  let acao = null, novo = true;
  const g = {
    pos: new Vector3(), quat: new Quaternion(), L: new Vector3(), R: new Vector3(),
    /** Ferramenta recém-pega: aparece já no lugar. */
    reset() { novo = true; acao = null; },
    /** def: de DUAS_MAOS. nome e t: ação em curso (ou null) e segundos dela; dur: quanto dura. corre: 0..1. passo: -1..1, balanço. baixo: 0..1, o alvo é rasteiro (toco, pedrinha). */
    update(def, dt, { nome = null, t = 0, dur = 0.5, corre = 0, passo = 0, baixo = 0 }) {
      const mostra = nome === 'mostra', chaves = mostra ? MOSTRA : nome && def.acoes[nome];
      for (let i = 0; i < 6; i++) descanso[i] = lerp(def.parado[i], def.correndo[i], corre);
      descanso[1] += 0.012 * passo;
      descanso[3] += 0.05 * passo;
      if (novo) { agora.set(descanso); if (def.fio) fio.set(def.fio); novo = false; }
      if (chaves) {
        if (acao !== nome || t < g.t) { inicio.set(agora); fioInicio.set(fio); }
        let de = inicio, t0 = 0, ate = descanso, t1 = dur, k = 0;
        for (const c of chaves) {
          if (t < c[0]) { ate = c; t1 = c[0]; k = 1; break; }
          de = c; t0 = c[0];
        }
        const q = clamp((t - t0) / Math.max(1e-3, t1 - t0), 0, 1), w = def.cai && de === chaves[0] ? q * q * (1.6 - 0.6 * q) : suave(q), d = de === inicio ? 0 : 1;
        const v = (i, c, j) => c[i + j] - (baixo && j && i === 4 && c !== chaves[0] ? 0.32 * baixo : 0); // rasteiro: o cabo desce mais no golpe
        for (let i = 0; i < 6; i++) agora[i] = lerp(v(i, de, d), v(i, ate, k), w);
        if (def.fio) for (let i = 0; i < 3; i++) fio[i] = lerp(d ? de[7 + i] ?? def.fio[i] : fioInicio[i], k ? ate[7 + i] ?? def.fio[i] : def.fio[i], w);
      } else {
        for (let i = 0; i < 6; i++) agora[i] = damp(agora[i], descanso[i], 16, dt);
        if (def.fio) for (let i = 0; i < 3; i++) fio[i] = damp(fio[i], def.fio[i], 16, dt);
      }
      acao = chaves ? nome : null;
      g.t = t;

      // -Y do modelo = direção do cabo; +Z = o mais à frente possível (e para baixo quando o cabo aponta para a frente)
      const a = eixoY.set(agora[3], agora[4], agora[5]).normalize();
      g.pos.set(agora[0], agora[1], agora[2]);
      if (def.fio) eixoZ.fromArray(fio);
      else eixoZ.set(0, def.baixo ? -Math.max(0, a.z) : Math.max(0, a.z), 1 - Math.max(0, a.z) * 0.9);
      eixoZ.addScaledVector(a, -eixoZ.dot(a)).normalize();
      eixoY.negate();
      eixoX.crossVectors(eixoY, eixoZ);
      g.quat.setFromRotationMatrix(base.makeBasis(eixoX, eixoY, eixoZ));
      eixoY.negate();
      g.L.copy(g.pos).addScaledVector(eixoY, mostra ? 0 : 0.035); // o pomo aparece acima da mão
      // mão direita: o ponto do cabo mais perto da pega que o braço alcança
      const vx = g.pos.x - OMBRO[0], vy = g.pos.y - OMBRO[1], vz = g.pos.z - OMBRO[2];
      const b = vx * eixoY.x + vy * eixoY.y + vz * eixoY.z, c = vx * vx + vy * vy + vz * vz - ALCANCE * ALCANCE;
      const raiz = b * b - c, longe = raiz > 0 ? -b + Math.sqrt(raiz) : -b;
      g.R.copy(g.pos).addScaledVector(eixoY, mostra ? PUNHO : clamp(longe, def.minimo, def.pega));
      return g;
    },
    t: 0,
  };
  return g;
}
