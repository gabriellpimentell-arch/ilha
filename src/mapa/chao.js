// Chão do mapa ilustrado: mar em tons, espuma, praia, pisos com cara de aquarela, relevo, píeres e pontes.
// Trabalha em células do chão (o pincel já está inclinado); a cor de cada estação entra aqui.
import { N, KINDS, PONTE, hash, inMap } from '../core.js';
import { NEVE, bola, caixa, clara, contorno, curvas, escura, macio, mistura, onda } from './pincel.js';

/** Pisos de baixo para cima: cada um cobre a beirada de quem vem antes. */
const ORDEM = ['areia', 'areia_rosa', 'grama_seca', 'grama_clara', 'grama', 'grama_florida', 'pisantes', 'rodelas', 'grama_mata', 'folhas', 'terra', 'arada', 'caminho', 'cascalho', 'seixos', 'pedra', 'tijolo', 'lajota', 'mosaico', 'parquet', 'madeira'];
const NIVEL = KINDS.map((k) => ORDEM.indexOf(k.id));
const VERDE = new Set(['grama_seca', 'grama_clara', 'grama', 'grama_florida', 'pisantes', 'rodelas', 'grama_mata', 'folhas']);
const SOLTO = new Set(['areia', 'areia_rosa', 'caminho', 'cascalho']);
const RETO = new Set(['tijolo', 'lajota', 'mosaico', 'parquet']); // praça e tacos: cantos mais retos

export const COR = {
  areia: '#f6e3b1', areia_rosa: '#f8cfc6', grama_seca: '#dccf72', grama_clara: '#b9dd7c', grama: '#97cf64', grama_florida: '#a3d671', pisantes: '#97cf64', rodelas: '#97cf64',
  grama_mata: '#6fb35c', folhas: '#d99a58', terra: '#b98a5c', arada: '#96643f', caminho: '#e6c795', cascalho: '#ddd3c2', seixos: '#b7c5ca', pedra: '#d2cdc3',
  tijolo: '#e0997a', lajota: '#f8ecd3', mosaico: '#78c3cf', parquet: '#d79c66', madeira: '#dda86c',
};
/** Para onde a estação puxa a grama: [cor, quanto]. */
const RELVA = [['#a8e05c', 0.16], ['#86bd3f', 0.12], ['#e0a94a', 0.44], ['#eff6fd', 0.93]];
/** E a areia e os caminhos (só a neve pega de verdade). */
const RESTO = [['#ffffff', 0], ['#ffe08a', 0.08], ['#e8b070', 0.1], ['#f3f6fb', 0.76]];
const MARES = [ // do fundo para o raso
  ['#49b2d2', '#5fc1da', '#7ad0e1', '#9be0e8', '#c4f0ea'],
  ['#36a9d3', '#4dbbdc', '#6bcde3', '#90e0ea', '#c0f2ec'],
  ['#4aa5c0', '#5fb4ca', '#7ac4d3', '#9bd5da', '#c6e8e0'],
  ['#6aa6c8', '#7fb6d3', '#98c7de', '#b5d9e8', '#d9eef3'],
];
export const cores = (est) => ({
  piso: (id) => { const [c, t] = est === 3 && !VERDE.has(id) && !id.startsWith('areia') ? ['#dfe6ee', id === 'caminho' || id === 'cascalho' ? 0.42 : 0.3] : (VERDE.has(id) ? RELVA : RESTO)[est]; return mistura(COR[id] ?? COR.grama, c, id === 'folhas' && est !== 3 ? 0 : id === 'grama_mata' && est === 3 ? t * 0.86 : t); },
  mar: MARES[est],
});

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ehPonte = (w, x, z) => inMap(x, z) && w.h(x, z) > 0 && w.kind(x, z) === PONTE;
const ehDeque = (w, x, z) => inMap(x, z) && w.h(x, z) > 0 && KINDS[w.kind(x, z)]?.id === 'madeira';
/** Deque sobre a água vira píer: não ganha praia em volta. */
function ehPier(w, x, z) {
  if (!ehDeque(w, x, z)) return false;
  for (const [a, c] of DIRS) if (w.h(x + a, z + c) > 0 && !ehDeque(w, x + a, z + c) && !ehPonte(w, x + a, z + c)) return false;
  for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if (!w.h(x + a, z + c)) return true;
  return false;
}
export const ehTerra = (w) => {
  const t = new Uint8Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) t[z * N + x] = w.h(x, z) > 0 && !ehPonte(w, x, z) && !ehPier(w, x, z) ? 1 : 0;
  return (x, z) => inMap(x, z) && t[z * N + x] === 1;
};

/** Distância (em células, quase redonda) de cada ponto do mar até a terra; vale até 11 células fora do mapa. */
export function distancia(terra) {
  const M = 11, L = N + M * 2, d = new Float32Array(L * L).fill(99);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (terra(x, z)) d[(z + M) * L + x + M] = 0;
  const passa = (i, j, v) => { if (d[j] + v < d[i]) d[i] = d[j] + v; };
  for (let z = 1; z < L; z++) for (let x = 1; x < L - 1; x++) { const i = z * L + x; passa(i, i - 1, 1); passa(i, i - L, 1); passa(i, i - L - 1, 1.41); passa(i, i - L + 1, 1.41); }
  for (let z = L - 2; z >= 0; z--) for (let x = L - 2; x > 0; x--) { const i = z * L + x; passa(i, i + 1, 1); passa(i, i + L, 1); passa(i, i + L + 1, 1.41); passa(i, i + L - 1, 1.41); }
  return (x, z) => (x >= -M && z >= -M && x < N + M && z < N + M ? d[(z + M) * L + x + M] : 99);
}

// ---------------------------------------------------------------- mar e praia
export function mar(b, c, area, terra, dist, costa) {
  const { g, pinta, risco } = b, [fundo, ...raso] = c.mar;
  g.fillStyle = fundo;
  g.fillRect(area.x, area.z, area.w, area.d);
  // manchas largas de aquarela, mais fundas longe da praia
  const manchas = new Path2D(), luzes = new Path2D();
  for (let z = Math.floor(area.z / 5); z < (area.z + area.d) / 5; z++) for (let x = Math.floor(area.x / 5); x < (area.x + area.w) / 5; x++) {
    bola((x + hash(x, z, 80)) * 5, (z + hash(x, z, 81)) * 5, 2 + hash(x, z, 82) * 3, 0.9 + hash(x, z, 83) * 1.1, 0, hash(x, z, 84) < 0.5 ? manchas : luzes);
  }
  g.globalAlpha = 0.13; pinta(manchas, escura(fundo, 0.3)); pinta(luzes, raso[1]); g.globalAlpha = 1;
  // faixas cada vez mais claras, cada uma com a beirada um pouco mais viva, como tinta que secou
  [7, 4.4, 2.5, 1.2].forEach((l, i) => {
    const p = contorno((x, z) => dist(x, z) <= l, 6, 0.38 - i * 0.07, i * 2.1);
    pinta(p, raso[i], mistura(raso[i], '#ffffff', 0.34), 0.14);
  });
  // ondinha que chega: linha branca partida
  const onda1 = contorno((x, z) => dist(x, z) <= 1.2, 7, 0.34, 9), tinta = 'rgba(255,255,255,.85)';
  g.setLineDash([3.2, 1.1, 1.3, 0.8, 5, 1.6]); risco(onda1, tinta, 0.17); g.setLineDash([]);
  // espuma encostada na areia: gominhos irregulares
  const espuma = new Path2D(), fofa = new Path2D();
  for (const r of costa) for (let i = 0; i < r.length; i++) {
    const [x, z] = r[i], k = hash(Math.round(x * 3), Math.round(z * 3), 90);
    bola(x, z, 0.46 + k * 0.24, 0.4 + k * 0.2, 0, espuma);
    if (k > 0.62) bola(x + onda(z, x) * 1.05, z + onda(x, z, 3) * 1.05, 0.11, 0.09, 0, fofa);
  }
  const linhaCosta = curvas(costa);
  risco(linhaCosta, '#ffffff', 0.62); pinta(espuma, '#ffffff'); pinta(fofa, '#ffffff');
  g.save(); g.translate(0, 0.3); pinta(linhaCosta, mistura(c.piso('areia'), '#8f6236', 0.42), mistura(c.piso('areia'), '#8f6236', 0.42), 0.12); g.restore(); // a praia tem espessura
  return linhaCosta;
}

// ---------------------------------------------------------------- pisos
/** Marquinhas de cada piso, somadas em poucos caminhos: { cor: Path2D }. */
function marcas(id, cor, celulas, est) {
  const m = new Map(), em = (c) => { let p = m.get(c); if (!p) m.set(c, p = new Path2D()); return p; }, linhas = new Map(), li = (c) => { let p = linhas.get(c); if (!p) linhas.set(c, p = new Path2D()); return p; };
  const junta = (x, z, a, d) => [[x - a, z - d], [x + a, z - d], [x + a, z + d], [x - a, z + d]];
  if (VERDE.has(id)) {
    const tufo = escura(mistura(cor, '#3f8f3c', est === 3 ? 0.18 : 0.3), 0.12), petalas = est === 3 ? ['#ffffff', '#dbe9f5'] : est === 2 ? ['#fff3d0', '#f0a24a', '#e8694a', '#c98ae0'] : ['#ffffff', '#ff9fc0', '#ffe066', '#c9a2f2'];
    for (const [x, z] of celulas) {
      const r = hash(x, z, 5);
      if (r < (id === 'grama_mata' ? 0.5 : 0.3)) { const a = x + 0.2 + hash(x, z, 6) * 0.6, c = z + 0.35 + hash(x, z, 7) * 0.5, p = li(tufo); p.moveTo(a - 0.22, c - 0.2); p.quadraticCurveTo(a - 0.06, c - 0.14, a, c); p.quadraticCurveTo(a + 0.01, c - 0.2, a + 0.05, c - 0.36); p.moveTo(a, c); p.quadraticCurveTo(a + 0.08, c - 0.14, a + 0.25, c - 0.17); }
      const n = id === 'grama_florida' ? 3 : r > 0.95 ? 1 : 0;
      for (let i = 0; i < n; i++) bola(x + 0.1 + hash(x, z, 11 + i) * 0.8, z + 0.1 + hash(x, z, 21 + i) * 0.8, 0.14, 0.13, 0, em(petalas[Math.floor(hash(x, z, 31 + i) * petalas.length)]));
      if (id === 'folhas' || (est === 2 && r > 0.4 && r < 0.62)) for (let i = 0; i < (id === 'folhas' ? 4 : 2); i++) bola(x + hash(x, z, 51 + i), z + hash(x, z, 55 + i), 0.17, 0.09, hash(x, z, 59 + i) * 3, em(['#eec05a', '#c9593a', '#f0a24a', '#b0703a'][i]));
      if (id === 'pisantes') { bola(x + 0.5, z + 0.58, 0.39, 0.34, 0, em(escura(cor, 0.24))); bola(x + 0.5, z + 0.48, 0.37, 0.31, 0, em('#dcd6c8')); }
      if (id === 'rodelas') { bola(x + 0.5, z + 0.56, 0.43, 0.39, 0, em('#8d5f3b')); bola(x + 0.5, z + 0.47, 0.4, 0.35, 0, em('#d3a06a')); bola(x + 0.5, z + 0.47, 0.2, 0.17, 0, li('#a06f42')); }
    }
  } else if (id === 'areia' || id === 'areia_rosa') {
    const g1 = escura(mistura(cor, '#c98f4a', 0.4), 0.08);
    for (const [x, z] of celulas) {
      if (hash(x, z, 24) < 0.7) bola(x + hash(x, z, 21), z + hash(x, z, 23), 0.065, 0.06, 0, em(g1));
      if (hash(x, z, 25) < 0.1) { const p = li(mistura(cor, '#b98a4a', 0.34)); p.moveTo(x, z + 0.5); p.quadraticCurveTo(x + 0.45, z + 0.2, x + 0.9, z + 0.5); p.quadraticCurveTo(x + 1.25, z + 0.72, x + 1.6, z + 0.48); }
    }
  } else if (id === 'terra' || id === 'arada') {
    const s = escura(cor, 0.2), l = clara(cor, 0.22);
    for (const [x, z] of celulas) for (const k of [0.27, 0.77]) { const p = li(s), q = li(l); p.moveTo(x, z + k); p.quadraticCurveTo(x + 0.5, z + k + 0.1, x + 1, z + k); q.moveTo(x, z + k - 0.17); q.quadraticCurveTo(x + 0.5, z + k - 0.07, x + 1, z + k - 0.17); }
  } else if (id === 'caminho' || id === 'cascalho') {
    const muito = id === 'cascalho';
    for (const [x, z] of celulas) for (let i = 0; i < (muito ? 4 : 2); i++) { // seixinhos claros e escuros
      const r = hash(x, z, 37 + i); if (!muito && r < 0.35) continue;
      const a = x + hash(x, z, 41 + i), c = z + hash(x, z, 45 + i), k = 0.09 + r * (muito ? 0.11 : 0.08);
      bola(a, c + 0.04, k, k * 0.8, 0, em(escura(cor, 0.17))); bola(a, c, k, k * 0.75, 0, em(i % 2 ? clara(cor, 0.62) : mistura(cor, '#a98f78', 0.3)));
    }
  } else if (id === 'pedra' || id === 'seixos') { // lajes desencontradas, uma por célula, cada uma com o seu tom
    const tons = [clara(cor, 0.5), mistura(cor, '#ffffff', 0.22), mistura(cor, '#8f9aa6', 0.2), mistura(cor, '#d9b48c', 0.24)], k = id === 'pedra' ? 1 : 0.8;
    for (const [x, z] of celulas) {
      const j = (s) => (hash(x, z, s) - 0.5) * 0.2, d = z % 2 ? 0.5 : 0, a = x + 0.5 + d * 0.9 + j(61), c = z + 0.5 + j(62), p = junta(a, c, 0.43 * k, 0.4 * k).map(([q, r], i) => [q + j(63 + i), r + j(67 + i)]);
      macio(p, 0.17, em(tons[Math.floor(hash(x, z, 72) * 4)]));
    }
  } else if (id === 'tijolo') {
    const p = li(mistura(cor, '#fff0dc', 0.62));
    for (const [x, z] of celulas) { if (hash(x, z, 73) < 0.3) caixa(x, z + 0.5, 0.75, 0.5, 0, em(escura(cor, 0.1))); if (hash(x, z, 74) < 0.3) caixa(x + 0.25, z, 0.75, 0.5, 0, em(clara(cor, 0.2))); for (const [a, c, d, e] of [[0, 0, 1, 0], [0, 0.5, 1, 0.5], [0.25, 0, 0.25, 0.5], [0.75, 0.5, 0.75, 1]]) { p.moveTo(x + a, z + c); p.lineTo(x + d, z + e); } }
  } else if (id === 'lajota') {
    const outra = mistura(cor, '#9ccfd0', 0.46);
    for (const [x, z] of celulas) if ((x + z) % 2) caixa(x + 0.02, z + 0.02, 0.96, 0.96, 0.06, em(outra));
    const p = li(mistura(cor, '#c9a77e', 0.35)); for (const [x, z] of celulas) { p.moveTo(x, z); p.lineTo(x + 1, z); p.moveTo(x, z); p.lineTo(x, z + 1); }
  } else if (id === 'mosaico') { // losangos
    const los = (x, z, r, p) => { p.moveTo(x, z - r); p.lineTo(x + r, z); p.lineTo(x, z + r); p.lineTo(x - r, z); p.closePath(); };
    for (const [x, z] of celulas) { los(x + 0.5, z + 0.5, 0.5, em((x + z) % 2 ? '#fbf1da' : '#4d9fbc')); los(x + 0.5, z + 0.5, 0.2, em((x + z) % 2 ? '#ec9a5c' : '#ffd873')); }
  } else if (id === 'parquet') {
    const p = li(escura(cor, 0.22));
    for (const [x, z] of celulas) { const v = (x + z) % 2; if (v) caixa(x, z, 1, 1, 0, em(clara(cor, 0.2))); for (const k of [0.33, 0.67]) { if (v) { p.moveTo(x + k, z); p.lineTo(x + k, z + 1); } else { p.moveTo(x, z + k); p.lineTo(x + 1, z + k); } } }
  }
  return [m, linhas];
}

/** Todos os pisos da terra firme, um por cima do outro, sem emenda aparecendo. */
export function pisos(b, w, c, est, terra, costa) {
  const { g, pinta, risco, dentro } = b, por = new Map();
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (terra(x, z)) { const k = w.kind(x, z), n = NIVEL[k] < 0 ? NIVEL[0] : NIVEL[k]; if (!por.has(n)) por.set(n, []); por.get(n).push([x, z]); }
  const areia = c.piso('areia');
  pinta(costa, areia, mistura(areia, '#ffffff', 0.55), 0.3);
  dentro(costa, () => {
    risco(costa, mistura(areia, '#cf9a55', 0.42), 0.85); risco(costa, mistura(areia, '#ffffff', 0.4), 0.5); // areia molhada, areia clara
    let verdeJa = false;
    for (const n of [...por.keys()].sort((p, q) => p - q)) {
      const id = ORDEM[n], celulas = por.get(n), verde = VERDE.has(id), cor = c.piso(id);
      if (id === 'madeira') continue;
      const nivel = (x, z) => { const k = NIVEL[w.kind(x, z)]; return k < 0 ? 0 : k; };
      const p = n === 0 ? costa : contorno((x, z) => terra(x, z) && nivel(x, z) >= n && nivel(x, z) < 20, RETO.has(id) ? 1 : 5, RETO.has(id) ? 0.02 : 0.16);
      if (n > 1) {
        if (verde && !verdeJa) { // onde a grama encontra a areia: beirada de capim
          g.save(); g.translate(0.08, 0.16); pinta(p, mistura(areia, '#b98a4a', 0.4)); g.restore();
          pinta(p, cor, escura(mistura(cor, '#4f9a45', est === 3 ? 0.1 : 0.4), 0.05), 0.3);
          verdeJa = true;
        } else if (verde) { g.globalAlpha = 0.3; pinta(p, null, cor, 1.1); g.globalAlpha = 0.45; pinta(p, null, cor, 0.55); g.globalAlpha = 1; pinta(p, cor); }
        else { g.globalAlpha = 0.5; pinta(p, null, escura(mistura(cor, '#8a6238', 0.4), 0.1), 0.36); g.globalAlpha = 1; pinta(p, cor, clara(cor, 0.35), 0.1); }
      }
      if (verde || id === 'caminho') dentro(p, () => { // manchas de aquarela
        const claro = new Path2D(), fundo = new Path2D();
        for (const [x, z] of celulas) { const r = hash(x, z, 91); if (r < 0.1) bola(x + 0.5, z + 0.5, 1 + hash(x, z, 92) * 1.3, 0.8 + hash(x, z, 93), 0, claro); else if (r > 0.91) bola(x + 0.5, z + 0.5, 1 + hash(x, z, 92) * 1.2, 0.8 + hash(x, z, 93) * 0.8, 0, fundo); }
        g.globalAlpha = verde ? 0.34 : 0.24; pinta(claro, clara(cor, 0.55)); pinta(fundo, escura(verde ? mistura(cor, est === 3 ? '#9cc0dc' : '#4f9a52', 0.5) : cor, 0.1)); g.globalAlpha = 1;
      });
      const riscaTudo = () => {
        const [cheias, linhas] = marcas(id, cor, celulas, est);
        for (const [k, q] of cheias) pinta(q, k);
        for (const [k, q] of linhas) risco(q, k, id === 'terra' || id === 'arada' ? 0.13 : Math.max(0.075, b.linha * 0.7));
      };
      // recortar custa caro: marquinha solta de grama e areia pode passar um fio da beirada, desenho emendado não
      if (verde || SOLTO.has(id)) riscaTudo(); else dentro(p, riscaTudo);
    }
  });
}

// ---------------------------------------------------------------- relevo
/** Um degrau de terra: sombra no chão, barranco ao sul e o topo (cópia do chão já pintado) mais alto. */
export function degrau(b, w, est, n, sobe, topoDe) {
  const { g, pinta, risco, dentro } = b;
  let algum = false;
  for (let i = 0; i < N * N && !algum; i++) algum = w.heights[i] >= n;
  if (!algum) return;
  const topo = contorno((x, z) => w.h(x, z) >= n, 4, 0.12), antes = -sobe * (n - 2);
  const desce = (dz, f, dx = 0) => { g.save(); g.translate(dx, antes + dz); f(); g.restore(); };
  g.globalAlpha = 0.24; desce(0.5, () => pinta(topo, '#3d4a55'), 0.5); g.globalAlpha = 1;
  const barro = est === 3 ? '#a58a80' : '#b98759';
  for (let k = 0; k <= 8; k++) desce(0.12 - (sobe + 0.12) * (k / 8), () => pinta(topo, mistura(escura(barro, 0.38), clara(barro, 0.14), k / 8), k ? null : traco2(barro), 0.16));
  // pedras e raízes no barranco
  const rugas = new Path2D(), pedras = new Path2D();
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (w.h(x, z) >= n && w.h(x, z + 1) < n) for (let i = 0; i < 2; i++) {
    const a = x + 0.2 + i * 0.5 + hash(x, z, 95 + i) * 0.2, y = z + 1 - sobe * 0.62;
    if (hash(x, z, 97 + i) < 0.6) { rugas.moveTo(a, y); rugas.lineTo(a - 0.04, y + sobe * 0.6); } else bola(a, y + sobe * 0.42, 0.19, 0.13, 0, pedras);
  }
  desce(0, () => { risco(rugas, escura(barro, 0.4), 0.08); pinta(pedras, clara(barro, 0.4), escura(barro, 0.4), 0.07); });
  desce(-sobe, () => {
    dentro(topo, () => { topoDe(sobe * (n - 1)); g.globalAlpha = 0.16; g.fillStyle = est === 3 ? '#ffffff' : '#fff7b8'; g.fillRect(0, 0, N, N); g.globalAlpha = 1; });
    pinta(topo, null, est === 3 ? '#ffffff' : 'rgba(250,255,215,.8)', 0.2);
    pinta(topo, null, est === 3 ? 'rgba(110,140,170,.6)' : 'rgba(92,92,52,.6)', Math.max(0.08, b.linha * 0.7));
  });
}
const traco2 = (c) => mistura(c, '#45262c', 0.55);

// ---------------------------------------------------------------- píeres e pontes
/** Para que lado se anda nesta célula de madeira: true = de leste a oeste. */
function deitada(ehMadeira, terra, x, z) {
  const corrida = (dx, dz) => { let n = 1; for (const s of [1, -1]) { let a = x + dx * s, c = z + dz * s; for (; ehMadeira(a, c); a += dx * s, c += dz * s) n++; if (terra(a, c)) n += 1.5; } return n; };
  return corrida(1, 0) >= corrida(0, 1);
}
export function madeiras(b, w, est, terra) {
  const { g, pinta, risco, dentro } = b, neve = est === 3;
  const faz = (eh, cor, sobe, ponte) => {
    const celulas = [];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (eh(x, z)) celulas.push([x, z]);
    if (!celulas.length) return;
    const forma = contorno(eh, 1, 0.02), fundo = escura(cor, 0.42);
    g.save(); g.translate(0.4, 0.75); pinta(forma, 'rgba(24,70,104,.3)'); g.restore();
    // estacas que descem na água
    const estacas = new Path2D();
    for (const [x, z] of celulas) if (!eh(x, z + 1) && !terra(x, z + 1)) for (const a of [0.12, 0.72]) caixa(x + a, z + 0.7, 0.18, 0.78, 0.08, estacas);
    pinta(estacas, escura(cor, 0.5));
    g.save(); g.translate(0, 0.26 - sobe); pinta(forma, fundo, traco2(cor), b.linha); g.restore();
    g.save(); g.translate(0, -sobe);
    pinta(forma, cor);
    dentro(forma, () => {
      const vaos = new Path2D(), claras = new Path2D(), pregos = new Path2D(), veios = new Path2D();
      for (const [x, z] of celulas) {
        const d = deitada(eh, terra, x, z);
        for (let i = 0; i < 2; i++) {
          const k = i * 0.5, r = hash(x * 2 + i, z, 88);
          if (d) { vaos.moveTo(x + k, z); vaos.lineTo(x + k, z + 1); if (r < 0.45) caixa(x + k, z, 0.5, 1, 0, claras); bola(x + k + 0.25, z + 0.14, 0.05, 0.05, 0, pregos); bola(x + k + 0.25, z + 0.86, 0.05, 0.05, 0, pregos); }
          else { vaos.moveTo(x, z + k); vaos.lineTo(x + 1, z + k); if (r < 0.45) caixa(x, z + k, 1, 0.5, 0, claras); if (r > 0.6) { veios.moveTo(x + 0.2, z + k + 0.25); veios.lineTo(x + 0.7, z + k + 0.25); } }
        }
      }
      pinta(claras, clara(cor, 0.3)); risco(veios, escura(cor, 0.16), 0.06); pinta(pregos, escura(cor, 0.34)); risco(vaos, escura(cor, 0.34), 0.09);
      if (neve) { g.globalAlpha = 0.5; pinta(forma, NEVE); g.globalAlpha = 1; }
    });
    pinta(forma, null, traco2(cor), Math.max(0.1, b.linha));
    // corrimão nos lados que dão para a água; no píer, só mourões
    const trilho = new Path2D(), postes = new Path2D();
    for (const [x, z] of celulas) for (const [dx, dz] of DIRS) {
      if (eh(x + dx, z + dz) || terra(x + dx, z + dz) || w.h(x + dx, z + dz) > 0) continue;
      const k = 0.42, h = ponte ? 0.42 : 0.24, em = (t) => [x + 0.5 + dx * k + (dz ? t : 0), z + 0.5 + dz * k + (dx ? t : 0)];
      if (ponte) { const [a, c] = em(-0.5), [e, f] = em(0.5); trilho.moveTo(a, c - h); trilho.lineTo(e, f - h); }
      if (ponte || (x + z) % 2) { const [a, c] = em(ponte ? (hash(x, z) < 0.5 ? -0.3 : 0.3) : 0); caixa(a - 0.1, c - h - 0.08, 0.2, h + 0.12, 0.07, postes); }
    }
    if (ponte) { risco(trilho, traco2(cor), 0.27); risco(trilho, neve ? NEVE : clara(cor, 0.35), 0.14); }
    pinta(postes, clara(cor, 0.12), traco2(cor), b.linha * 0.7);
    g.restore();
  };
  faz((x, z) => ehDeque(w, x, z), mistura(COR.madeira, '#ffffff', neve ? 0.2 : 0), 0.05, false);
  faz((x, z) => ehPonte(w, x, z), mistura('#d08a50', '#ffffff', neve ? 0.15 : 0), 0.12, true);
}

