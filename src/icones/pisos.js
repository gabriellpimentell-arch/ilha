// Pisos: bloquinhos isométricos fofos. O topo é desenhado num quadrado chato de 40 x 40.
import { COR, D, DESENHOS, F, G, L, LINHA, V, cai, claro, elip, escuro, fundo, mix, n1, nuvem, ret, roda, sombra, estrelinha } from './pincel.js';
import { flor } from './flores.js';

const ISO = 'matrix(.72 .375 -.72 .375 32 7)';
export const iso = (x, y) => [n1(32 + (x - y) * 0.72), n1(7 + (x + y) * 0.375)];
const TOPO = 'M6 20.5 29 8.5q3-1.5 6 0L58 20.5q3 1.5 0 3L35 35.5q-3 1.5-6 0L6 23.5q-3-1.5 0-3z';
const CORPO = 'M6 20.5 29 8.5q3-1.5 6 0L58 20.5q2.5 1.3 2.5 3.5v11.5q0 2.3-2.5 3.6L35 51.5q-3 1.6-6 0L6 39.1q-2.5-1.3-2.5-3.6V24q0-2.2 2.5-3.5z';
/** Bloco. topo: no quadrado de 40; faces: por cima dos lados; emPe: por cima de tudo; franja: cor da grama que escorre. */
export function cubo(c, lado, topo = '', { emPe = '', faces = '', franja = '' } = {}) {
  const k = `§k${Math.round(c.length)}`; // um bloco por ícone
  let s = nuvem(32, 42.5, 31.5, '#4a2440', 14, 0.6) + `<defs><clipPath id="${k}t"><path d="${TOPO}"/></clipPath><clipPath id="${k}c"><path d="${CORPO}"/></clipPath></defs><g clip-path="url(#${k}c)">`
    + `<path d="M0 0H32V64H0z" fill="${cai(mix(lado, claro(lado), 0.25), sombra(lado))}"/><path d="M32 0H64V64H32z" fill="${cai(sombra(lado), fundo(lado))}"/>${faces}`
    + L('M32 37v17', claro(lado), 1.4, 0.5) + L('M4.5 38 30 51.3q2 1 4 0L59.5 38', claro(lado), 1.3, 0.35) + '</g>';
  if (franja) {
    let d = 'M4.5 21.5'; const n = 5;
    for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) {
      const p = (t) => (l ? [32 + 27.5 * t, 37 - 14.5 * t] : [4.5 + 27.5 * t, 22.5 + 14.5 * t]), a = p((i + 1) / n), m = p((i + 0.5) / n), h = [6.5, 8.5, 6, 9, 7][i];
      d += `Q${n1(m[0] - 1)} ${n1(m[1] + h * 1.7)} ${n1(a[0])} ${n1(a[1] + 2)}`;
    }
    s += V(`${d}L32 8z`, sombra(franja), { b: 0.5, tipo: 'plano', w: 1.6 });
  }
  return s + `<path d="${TOPO}" fill="${c}"/><g clip-path="url(#${k}t)">${nuvem(20, 14, 26, claro(c), 14, 0.75)}${nuvem(46, 33, 22, sombra(c), 11, 0.55)}${G(ISO, topo)}</g>`
    + L('M5.5 23 30 35.3q2 .9 4 0L58.5 23', claro(c), 1.4, 0.65) + (franja ? '' : L(TOPO, escuro(c), 0.9, 0.35)) + L(CORPO, escuro(franja ? mix(lado, franja, 0.25) : mix(lado, c, 0.3)), LINHA) + emPe;
}
/** Pedra ou peça chata, com relevo (no quadrado de 40). */
const peca = (d, c, k = 1) => G(`translate(${k} ${k})`, F(d, fundo(c), 0.6)) + F(d, c) + `<path d="${d}" fill="none" stroke="${claro(c)}" stroke-width="1" opacity=".75"/>`;
const pr = (x, y, w, h, r, c, k) => peca(ret(x, y, w, h, r), c, k);
const po = (x, y, r, c, ry = r, k) => peca(elip(x, y, r, ry), c, k) + D(x - r * 0.25, y - ry * 0.3, r * 0.45, '#fff', ry * 0.3, 0.35);
/** Tufo de grama em pé, no ponto (x,y) do quadrado. */
export function tufo(x, y, c, k = 1) {
  const [a, b] = iso(x, y);
  return G(`translate(${a} ${b}) scale(${k})`, `<path d="M-4.5 1.5C-5.5-2-7.5-4.5-9-5.5c4-.5 6 1.5 6.8 3.5C-2.5-6-1.5-9 1-11c1 3 1.5 6 1 8.5C3.5-5 6-6.5 9-6.5 6.5-4 5.5-1.5 4.5 1.5z" fill="${cai(claro(c), c)}" stroke="${mix(escuro(c), c, 0.12)}" stroke-width="1.3"/>` + L('M.5-8C0-5-.5-3-.5 0M-6-4.5c2 1 3 3 3.5 5M6-5C4-3.5 3-2 2.8 0', mix(c, sombra(c), 0.7), 0.8, 0.8));
}
const florzinha = (x, y, c, m = COR.sol, r = 4.4) => { const [a, b] = iso(x, y); return L(`M${a} ${b}v-4`, '#2f7a42', 2) + flor(a, n1(b - 6), r, c, { liso: true, w: 1.1, larg: 0.6, miolo: m, raioMiolo: 0.34 }); };
const GRAOS = [[5, 8], [12, 4], [20, 7], [29, 5], [36, 11], [8, 18], [16, 14], [25, 15], [34, 20], [5, 28], [13, 25], [21, 23], [30, 28], [37, 31], [9, 35], [18, 33], [26, 36]];
const graos = (c, r = 0.9, o = 0.8) => GRAOS.map(([x, y], i) => D(x, y, r * (i % 3 ? 1 : 1.5), c, undefined, o)).join('');
const TERRA = '#a8704a';
/** Terra cortada: camadas, pedrinhas e uma raiz. */
const corte = L('M4 33q8 7 15 9t13 7M60 32q-9 4-15 9t-13 6', '#5c3424', 1.6, 0.4) + [[10, 34, 2], [21, 45, 2.4], [26, 41, 1.3], [40, 46, 2.2], [50, 38, 1.7], [55, 35, 1.2], [14, 40, 1.2], [45, 41, 1.2]].map(([x, y, r]) => D(x + 0.3, y + 0.6, r, '#4a2820', r * 0.8, 0.6) + D(x, y, r, '#d9b48a', r * 0.75) + D(x - r * 0.3, y - r * 0.25, r * 0.35, '#fff', r * 0.25, 0.7)).join('');
const gramado = ([a, b], emPe, topo = '') => cubo(a, TERRA, `${D(12, 27, 9, b, 7, 0.5)}${D(29, 12, 8, b, 6, 0.5)}${L('M6 12l2-3M10 14l2-3M22 26l2-3M26 28l2-3M33 27l2-3M16 7l2-3M19 35l2-3', claro(a), 1.3, 0.9)}${topo}`, { franja: a, faces: corte, emPe });
const onda = (c, o = 1) => L('M-2 8q6-4 12 0t12 0 12 0 12 0M-6 17q6-4 12 0t12 0 12 0 12 0M-2 26q6-4 12 0t12 0 12 0 12 0M-6 35q6-4 12 0t12 0 12 0 12 0', c, 1.6, o);
const areal = (a, b, emPe) => cubo(a, b, G('translate(.9 1.4)', onda(sombra(b), 0.6)) + onda(claro(a), 0.95) + graos(fundo(b), 0.6, 0.6), { faces: L('M4 30q7 6 14 7t13 9M60 29q-8 6-14 8t-13 8', claro(b), 1.7, 0.6) + L('M4 35q7 6 14 7t13 7M60 34q-8 6-14 8t-13 6', fundo(b), 1.4, 0.4), emPe });
const deitada = (x, y, k, s, a = 0) => { const [p, q] = iso(x, y); return D(p + 1, q + 1.5, 20 * k, '#4a2440', 7 * k, 0.22) + G(`translate(${n1(p - 32 * k)} ${n1(q - 40 * k)}) scale(${k})`, a ? `<g transform="rotate(${a} 32 32)">${s}</g>` : s); };
const folhinha = (x, y, a, c, k = 1) => G(`translate(${x} ${y}) rotate(${a}) scale(${k})`, F('M1 1.3C3-5 9-6 13-2 10 5 5 6 1 1.3z', '#4a2418', 0.4) + F('M0 0C2-6 8-7 12-3 9 4 4 5 0 0z', c) + F('M0 0Q6-1 12-3 9 4 4 5 0 0z', sombra(c), 0.55) + L('M0 0Q6-1 11-2.8', claro(c), 0.9));
const junta = (c, w = 1.5, o = 0.5) => L('M4 31l28 14.5L60 31M18 31v7.5M46 31v7.5M25 41.5v8M39 41.5v8M11 34.5v7.5M53 34.5v7.500', c, w, o);
const varia = (c, i) => [c, mix(c, claro(c), 0.4), mix(c, sombra(c), 0.4)][i % 3];
const agua = (emPe = '', c = '#4cc3e6') => cubo(c, '#2f9ccc', G('translate(.8 1.3)', onda('#1f7fb8', 0.55)) + onda('#d9f8ff', 0.95), { faces: L('M4 30q5 6 9 5t8 6 10 5M60 30q-5 6-9 5t-8 6-10 5', '#a5ecfa', 1.7, 0.6), emPe });

/** Tábuas de uma ponte por cima da água, com corrimão. */
const ponte = ([a, b]) => {
  let t = '';
  for (let i = 0; i < 6; i++) t += pr(5, i * 7.2 - 1.5, 30, 6.2, 0.8, varia(a, i), 1.3) + L(`M9 ${n1(i * 7.2 + 1)}h12M20 ${n1(i * 7.2 + 2.8)}h10`, fundo(b), 0.8, 0.5) + D(8, i * 7.2 + 1.6, 0.8, '#4b2f28') + D(32, i * 7.2 + 1.6, 0.8, '#4b2f28');
  const poste = (x, y) => { const [p, q] = iso(x, y); return V(`M${n1(p - 2.2)} ${n1(q - 9)}q2.2-2 4.4 0v10h-4.4z`, b, { b: 0.35, w: 1.5, tipo: 'plano' }); };
  const corda = (x) => { const [p, q] = iso(x, 1), [r, s] = iso(x, 39); const d = `M${p} ${n1(q - 7)}Q${n1((p + r) / 2)} ${n1((q + s) / 2 - 3)} ${r} ${n1(s - 7)}`; return L(d, escuro('#e8c48a'), 3.4) + L(d, '#f0d29a', 1.6); };
  return agua(corda(4) + poste(4, 1) + poste(4, 39) + corda(36) + poste(36, 1) + poste(36, 39)).replace('</g></g><path d="M5.5 23', `</g>${G(ISO, t)}</g><path d="M5.5 23`);
};

export const PISOS = {
  grama: ([a, b]) => gramado([a, b], tufo(8, 9, a) + tufo(28, 7, a, 1.1) + tufo(18, 20, b, 1.1) + tufo(34, 22, a) + tufo(8, 31, a, 1.1) + tufo(25, 34, b)),
  grama_clara: ([a, b]) => gramado([a, b], tufo(10, 8, a, 0.8) + tufo(29, 8, a, 0.8) + florzinha(32, 19, '#fffaf4') + tufo(20, 20, b, 0.8) + tufo(7, 27, a, 0.8) + florzinha(14, 31, '#fffaf4') + tufo(26, 34, b, 0.8)),
  grama_mata: ([a, b]) => { const [x, y] = iso(27, 26); return gramado([a, b], tufo(8, 8, a, 1.35) + tufo(23, 4, b, 1.35) + tufo(35, 14, a, 1.35) + tufo(13, 20, b, 1.35) + tufo(6, 33, a, 1.35) + G(`translate(${x} ${y}) scale(1.250)`, V('M-2.8 2.5v-7h5.6v7z', '#fff0d2', { w: 1.3, b: 0.3 }) + V('M-8-3c0-10.5 16-10.5 16 0-4 1.5-12 1.5-16 0z', '#ee4640', { w: 1.5, b: 0.5, tipo: 'bola', dentro: D(-3, -6.5, 1.5, '#fff') + D(2.6, -7.5, 1.2, '#fff') + D(5, -4, 1, '#fff') })) + tufo(20, 35, a, 1.2)); },
  grama_florida: ([a, b]) => gramado([a, b], florzinha(12, 6, '#ff86b0') + florzinha(29, 6, '#fffaf4') + tufo(20, 13, b, 0.9) + florzinha(7, 20, '#a676e6') + florzinha(34, 20, '#ffc935', '#a8561c') + florzinha(20, 24, '#ff6a5a') + tufo(6, 32, a, 0.9) + florzinha(17, 36, '#fffaf4') + tufo(33, 33, a, 0.9)),
  grama_seca: ([a, b]) => gramado([a, b], tufo(8, 8, a, 1.25) + tufo(25, 5, b, 1.25) + tufo(35, 16, a, 1.25) + tufo(16, 19, a, 1.25) + tufo(28, 27, b, 1.25) + tufo(7, 31, b, 1.25) + tufo(19, 36, a, 1.25)),
  areia: ([a, b]) => areal(a, b, deitada(27, 15, 0.3, DESENHOS.shell(), 10) + D(...iso(10, 26), 1.7, '#fff', 1.1) + D(...iso(14, 30), 1.2, '#e8a07a', 0.8)),
  areia_rosa: ([a, b]) => { const [x, y] = iso(19, 23); return areal(a, b, D(x + 1, y + 1.5, 10, '#4a2440', 5, 0.2) + G(`translate(${x} ${y}) scale(1 .72)`, estrelinha(0, 0, 11, '#ff8a55', { w: 1.7, b: 0.5 }) + [[0, 0], [0, -5], [4.5, -1.5], [-4.5, -1.5], [2.8, 4], [-2.8, 4]].map(([p, q]) => D(p, q, 0.9, '#fff0d2')).join('')) + D(...iso(33, 11), 1.7, '#fff', 1.1) + D(...iso(9, 9), 1.3, '#fff', 0.9)); },
  caminho: ([a, b]) => cubo(a, sombra(b), D(18, 18, 17, claro(a), 12, 0.55) + D(33, 32, 8, sombra(b), 5, 0.35) + graos(fundo(b), 0.8, 0.6) + [[8, 13, -20], [16, 19, -20], [19, 28, -20], [28, 32, -20]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})">${D(x + 0.5, y + 0.6, 4.2, claro(a), 2.5)}${D(x, y, 4, fundo(b), 2.3, 0.8)}${D(x + 5.6, y, 1.6, fundo(b), 1.8, 0.8)}</g>`).join('') + po(32, 10, 3.6, '#eadfca', 2.9, 1) + po(7, 32, 3.8, '#eadfca', 3, 1) + po(36, 20, 2.3, '#cdb594', 1.9, 0.8), { faces: corte }),
  pedra: ([a, b]) => cubo(fundo(b), sombra(b), [['M1 1h14l2 9-5 7H1z', 0], ['M19 1h11l1 11-10 2-2-5z', 1], ['M34 1h5v14l-6 1z', 2], ['M1 21h11l3 5-3 8H1z', 1], ['M17 17l14-1 3 10-8 6-9-5z', 0], ['M36 20h3v12l-3-3z', 1], ['M1 37h12l2 3H1z', 2], ['M17 31l8 4v5h-6l-3-4z', 2], ['M30 32l9 4v4H29z', 0]].map(([d, i]) => peca(d, [a, mix(a, '#ffffff', 0.4), mix(a, b, 0.8)][i], 1.3)).join('') + L('M5 5l4 1M22 21l5 2M22 5l4-1M4 26l3 1', '#fff', 1.2, 0.7), { faces: junta(fundo(b), 1.9, 0.7) + L('M5 33.5l5 2.5M20 40l4 2M41 41l4-2M55 34l3-1.5', claro(b), 1.1, 0.7), emPe: tufo(38, 38, '#7ccb4c', 0.55) }),
  tijolo: ([a, b]) => { let s = ''; for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) s += pr(i * 16 + (j % 2) * 8 + 1, j * 10 + 1, 14, 8, 1.4, varia([a, a, b][(i * 2 + j * 5 + 9) % 3], i + j + 3), 1.2); return cubo('#f3dcc4', b, s, { faces: L('M4 31l28 14.5L60 31M18 31v7.5M46 31v7.5M25 41.5v8M39 41.5v8M11 34.5v7.5M53 34.5v7.500', '#f3dcc4', 1.7, 0.85) }); },
  madeira: ([a, b]) => cubo(escuro(b), b, [0, 1, 2, 3].map((i) => pr(-2, i * 10 + 0.6, 44, 8.8, 0.8, varia(a, i * 2), 1) + L(`M${3 + i * 4} ${i * 10 + 3.2}h11M${20 - i * 2} ${i * 10 + 6.6}h13`, fundo(b), 0.9, 0.7) + `<ellipse cx="${28 - i * 6}" cy="${i * 10 + 4.8}" rx="2.2" ry="1.3" stroke="${fundo(b)}" stroke-width=".9" opacity=".7"/>` + D(2.5, i * 10 + 5, 1, escuro(b)) + D(37.5, i * 10 + 5, 1, escuro(b))).join(''), { faces: L('M10.5 26v16M17.7 30v16M25 34v16', escuro(b), 1.7, 0.6) + L('M34 43.5 60 30', escuro(b), 1.5, 0.45) + L('M36 47 54 37.5', claro(b), 0.9, 0.4) }),
  lajota: ([a, b]) => cubo('#b3a692', '#dccbae', [0, 1].map((i) => [0, 1].map((j) => { const c = (i + j) % 2 ? b : a; return pr(i * 20 + 1, j * 20 + 1, 18, 18, 2.5, c, 1.3) + F(`M${i * 20 + 10} ${j * 20 + 4.5}l5.5 5.5-5.5 5.5-5.5-5.5z`, (i + j) % 2 ? mix(b, '#4fa8a4', 0.4) : mix(a, '#e8a868', 0.4), 0.7) + L(`M${i * 20 + 3.5} ${j * 20 + 8}l4.5-4.5`, '#fff', 1.6, 0.95); }).join('')).join(''), { faces: L('M17.6 31v16M46.4 31v16', '#94805f', 1.6, 0.6) }),
  terra: ([a, b]) => { const br = (x, y, k = 1) => { const [p, q] = iso(x, y), f = 'M0 0C1-6 7-7 10.5-5.5 9.5 0 4 2.5 0 0z', u = (s) => G(`translate(${p} ${n1(q - 5)}) scale(${s * k} ${k})`, `<path d="${f}" fill="${cai('#b5ec6e', '#5cb84a')}" stroke="#22643a" stroke-width="1.3"/>${L('M1-.5Q5-3 9-5', '#e4fbb0', 0.8)}`); return L(`M${p} ${q}v-5`, '#22643a', 2.8) + L(`M${p} ${q}v-5`, '#7ccb4c', 1.2) + u(1) + u(-1); }; return cubo(sombra(b), b, [0, 1, 2, 3].map((i) => pr(-2, i * 10 + 1.3, 44, 7.6, 3.6, a, 1.9) + D(8 + i * 6, i * 10 + 5, 1.3, fundo(b)) + D(27 - i * 3, i * 10 + 4, 1.6, claro(a), 1.1, 0.8)).join(''), { faces: corte, emPe: br(12, 6) + br(31, 15) + br(9, 25) + br(28, 35) }); },
  cascalho: ([a, b]) => { let s = ''; for (let i = 0; i < 34; i++) { const x = (i * 17.3) % 41, y = (i * 9.7 + (i % 5) * 3.1) % 41; s += po(x, y, 2.9 + (i % 3) * 0.6, [a, mix(b, '#8f9ab0', 0.4), mix(a, '#ffffff', 0.55), '#cfae88'][i % 4], 2.6 + (i % 2) * 0.5, 1); } return cubo(fundo(b), sombra(b), s, { faces: [[9, 32], [16, 39], [23, 41], [28, 48], [37, 45], [44, 42], [51, 35], [57, 32], [12, 38], [41, 48], [19, 45], [49, 41]].map(([x, y], i) => D(x + 0.4, y + 0.8, 2.6, fundo(b), 2, 0.7) + D(x, y, 2.5, i % 3 ? a : '#cfae88', 1.9) + D(x - 0.7, y - 0.6, 0.8, '#fff', 0.5, 0.7)).join('') }); },
  seixos: ([a, b]) => cubo(mix(b, '#3f5264', 0.65), sombra(b), [[8, 7, 7, 6], [25, 7, 8, 5.5], [37, 16, 5, 6.5], [7, 22, 6, 7], [21, 21, 7.5, 6.5], [8, 36, 6.5, 5], [22, 35, 6, 5.5], [35, 31, 6.5, 6.5], [15.5, 14, 2.4, 2.2], [31, 23, 2.2, 2.4], [14, 29, 2.5, 2.4], [29, 38.5, 2.2, 2]].map(([x, y, r, q], i) => po(x, y, r, [a, '#eef2f0', mix(b, '#5f86b0', 0.35), '#dcc6a4'][i % 4], q, 1.6)).join(''), { faces: [[12, 35, 4], [24, 44, 4], [40, 44, 4], [53, 36, 4]].map(([x, y, r], i) => D(x + 0.5, y + 1, r, fundo(b), r * 0.7, 0.7) + D(x, y, r, i % 2 ? a : mix(b, '#5f86b0', 0.35), r * 0.65) + D(x - 1.2, y - 1, 1.3, '#fff', 0.7, 0.6)).join('') }),
  mosaico: ([a, b]) => { let s = ''; const c = [b, a, '#ffc04a', '#f0705a', '#3f86b8']; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const r = Math.abs(i - 2) + Math.abs(j - 2); s += pr(i * 8 + 0.7, j * 8 + 0.7, 6.7, 6.7, 1.3, c[[2, 3, 1, 0, 4][r]], 0.8); } return cubo('#7d949c', mix(a, '#ffffff', 0.12), s + L('M3 5l2-2M19 5l2-2M11 13l2-2M35 21l2-2M19 37l2-2', '#fff', 1, 0.8), { faces: L('M4 31l28 14.5L60 31M10.5 26v16M17.6 30v16M25 34v16M39 34v16M46.4 30v16M53.5 26v16', '#f7efdc', 1.6, 0.85) }); },
  rodelas: ([a, b]) => gramado([b, sombra(b)], tufo(20, 2, b, 0.8) + tufo(38, 21, b, 0.8) + tufo(20, 38, b, 0.8), [[10, 10, 9.5], [30, 12, 8.5], [11, 31, 8.5], [30, 31, 10]].map(([x, y, r]) => G('translate(1.3 1.6)', D(x, y, r, '#3a2a20', r, 0.45)) + D(x, y, r, '#7d4f32') + D(x, y, r - 1.6, a) + D(x - r * 0.2, y - r * 0.2, r * 0.6, claro(a), r * 0.6, 0.7) + [0.72, 0.46, 0.2].map((k) => `<circle cx="${x}" cy="${y}" r="${n1((r - 1.6) * k)}" stroke="#8f5a2c" stroke-width="1.1"/>`).join('') + L(`M${x} ${y}l${n1(r * 0.6)} ${n1(-r * 0.5)}M${x} ${y}l${n1(-r * 0.5)} ${n1(r * 0.3)}`, '#8f5a2c', 1)).join('')),
  parquet: ([a, b]) => { let s = ''; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { const x = i * 13.4, y = j * 13.4, c = [a, mix(a, b, 0.8), mix(a, '#ffdf9f', 0.45)][(i + j + k) % 3], v = (i + j) % 2; s += v ? pr(x + 0.5, y + k * 6.7 + 0.5, 12.4, 5.7, 0.7, c, 0.8) + L(`M${n1(x + 3)} ${n1(y + k * 6.7 + 3)}h6`, fundo(b), 0.8, 0.5) : pr(x + k * 6.7 + 0.5, y + 0.5, 5.7, 12.4, 0.7, c, 0.8) + L(`M${n1(x + k * 6.7 + 3)} ${n1(y + 3)}v6`, fundo(b), 0.8, 0.5); } return cubo(escuro(b), b, s + L('M2 14 14 2M24 38 38 24', '#fff', 2.5, 0.28), { faces: L('M4 32l28 14.5L60 32', escuro(b), 1.5, 0.5) }); },
  pisantes: ([a, b]) => gramado([a, sombra(a)], tufo(23, 3, a, 0.8) + tufo(38, 27, a, 0.8) + tufo(4, 21, a, 0.8) + tufo(23, 38, a, 0.8), po(11, 9, 8.5, b, 7, 2) + po(29, 17, 8.5, mix(b, '#ffffff', 0.35), 7.5, 2) + po(12, 30, 9, b, 7, 2) + po(32, 34, 6, b, 5, 1.8) + L('M8 7l6 1M26 15l5 3M9 31l5-2', fundo(b), 1.1, 0.7)),
  folhas: ([a, b]) => cubo(b, '#8f5c40', [[1, 7, 20], [13, 6, -30], [25, 8, 30], [33, 3, 10], [3, 19, -40], [16, 17, 15], [28, 20, -20], [0, 30, 30], [13, 29, -15], [25, 31, 40], [34, 30, -10], [6, 39, -30], [20, 40, 10]].map(([x, y, g], i) => folhinha(x, y, g, [a, '#ffc04a', '#d9482f', '#b8703c', '#f0a03c'][i % 5], 1.35)).join(''), { faces: corte, emPe: (() => { const [x, y] = iso(24, 14); return D(x + 2, y + 2, 9, '#4a2440', 3, 0.25) + G(`translate(${n1(x - 8)} ${n1(y + 1)}) scale(.85)`, roda(-14, 0, 0, () => V('M0 0C0-8 8-14 22-11 23-2 13 7 0 0z', '#ff9a30', { b: 0.5, tipo: 'plano', dentro: F('M0 0Q11-3 22-11 23-2 13 7 0 0z', '#d9482f', 0.5) + L('M0 0Q11-3 20.5-10M6.5-1.8l1.6-5.6M12-4l2.5-5M7-1.6l5.6 3', '#ffe09a', 1.2) }))); })() }),
  arada: ([a, b]) => cubo(fundo(b), b, [0, 1, 2, 3].map((i) => { // leiras de torrões, com vala funda entre elas
    const q = Array.from({ length: 9 }, (_, k) => [k * 5 + (i % 2) * 2 - 1, i * 10 + 4 + ((k * 7 + i * 3) % 3) * 0.6, 3.6 + ((k * 5 + i) % 3) * 0.35]), t = (dx, dy, c, m, o) => q.map(([x, y, r]) => D(x + dx, y + dy, r * m, c, r * m, o)).join('');
    return t(1.6, 2.4, '#2f1a18', 1.05, 0.85) + t(0, 0, a, 1) + t(-0.7, -0.9, mix(a, claro(a), 0.42), 0.68) + t(-1.3, -1.5, claro(a), 0.3, 0.95);
  }).join(''), { faces: corte }),
  ponte,
};

/** Bloquinhos da edição da ilha e da pá. */
export const bloco = { agua, gramado: () => PISOS.grama(['#8fcf5f', '#74b84e']), relva: (emPe) => gramado(['#8fcf5f', '#74b84e'], emPe), terra: (emPe) => cubo('#c08a58', '#9c6a44', graos('#6f4630', 0.9) + po(30, 10, 3, '#eadfca', 2.4, 0.9) + po(8, 30, 3.2, '#eadfca', 2.5, 0.9), { faces: corte, emPe }), praia: (emPe) => areal('#f6dfa4', '#e6bd78', emPe), xadrez: (emPe) => cubo('#fff0d2', '#c98b5a', [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => pr(i * 10 + 0.5, j * 10 + 0.5, 9, 9, 1.2, (i + j) % 2 ? '#ee7a5c' : '#fff3da', 0.9)).join('')).join('') + L('M3 5l2-2M23 5l2-2M13 15l2-2M33 15l2-2M3 25l2-2M23 25l2-2', '#fff', 1, 0.9), { faces: L('M17.6 31v16M46.4 31v16', '#8a5228', 1.5, 0.6), emPe }), ponte: () => ponte(['#c9935c', '#a87343']) };
