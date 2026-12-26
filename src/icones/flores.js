// Flores, sementes (envelopes) e mudas (torrão com raiz). As flores são as mesmas do jardim:
// tulipa vermelha, girassol amarelo, nemofila azul, cosmos rosa, margarida branca e lavanda roxa.
import { B, COR, D, DESENHOS, F, G, L, LINHA, O, R, V, claro, elip, escala, escuro, espelho, folha, fundo, mini, mix, n1, nuvem, par, repete, roda, sombra, tracejado, tubo } from './pincel.js';

// ---------------------------------------------------------------- FLORES
/** Flor de pétalas soltas. perto = cor junto do miolo; larg = largura da pétala; dente = ponta recortada. */
export function flor(x, y, r, c, { miolo = COR.sol, n = 5, larg = 0.62, perto = sombra(c), giro = 0, dente = false, raioMiolo = 0.3, w = LINHA, camadas = 1, liso = false, halo = 0.72 } = {}) {
  const P = (a, k, q = 0) => `${n1(x + Math.cos(a) * r * k - Math.sin(a) * r * q)} ${n1(y + Math.sin(a) * r * k + Math.cos(a) * r * q)}`;
  const petala = (a, k = 1) => (dente ? `M${P(a, 0)}C${P(a, 0.35 * k, -larg)} ${P(a, 0.85 * k, -larg)} ${P(a, 0.96 * k, -larg * 0.42)}L${P(a, 0.86 * k, -larg * 0.2)}L${P(a, 1.02 * k, 0)}L${P(a, 0.86 * k, larg * 0.2)}L${P(a, 0.96 * k, larg * 0.42)}C${P(a, 0.85 * k, larg)} ${P(a, 0.35 * k, larg)} ${P(a, 0)}z`
    : `M${P(a, 0)}C${P(a, 0.3 * k, -larg)} ${P(a, 1.02 * k, -larg)} ${P(a, k)}C${P(a, 1.02 * k, larg)} ${P(a, 0.3 * k, larg)} ${P(a, 0)}z`);
  let s = '';
  for (let j = camadas - 1; j >= 0; j--) {
    const q = Array.from({ length: n }, (_, i) => (i + j * 0.5) / n * Math.PI * 2 - Math.PI / 2 + giro), k = 1 + j * 0.1, base = j ? sombra(c) : c, ps = q.map((a) => petala(a, k));
    s += L(ps.join(''), escuro(c), w * 1.8);
    q.forEach((a, i) => {
      const luz = Math.cos(a + 2.25); // 1 = pétala virada para a luz
      s += `<path d="${ps[i]}" fill="${luz > 0 ? mix(base, claro(base), luz * 0.75) : mix(base, sombra(base), -luz * 0.8)}" stroke="${sombra(base)}" stroke-width="${n1(r * 0.045)}"/>`;
      if (!liso) s += L(`M${P(a, 0.36 * k)}L${P(a, 0.74 * k)}`, mix(sombra(base), base, 0.25), r * 0.07, 0.8) + (luz > 0.1 ? L(`M${P(a, 0.68 * k, -larg * 0.34)}L${P(a, 0.84 * k, -larg * 0.24)}`, '#fff', r * 0.1, 0.8) : '');
    });
  }
  s += nuvem(x, y, r * halo, perto, r * halo, 0.95);
  return s + O(x, y, r * raioMiolo, miolo, r * raioMiolo * 0.94, { w: w * 0.75, b: 0.35, tipo: 'bola' }) + (r > 7 ? [[-0.1, 0.05], [0.08, 0.1], [0.05, -0.08], [-0.06, -0.1]].map(([a, b]) => D(x + a * r, y + b * r, r * 0.03, fundo(miolo))).join('') : '');
}
const margarida = (x, y, r, o) => flor(x, y, r, '#fffaf4', { n: 11, larg: 0.23, perto: '#e6d3ee', raioMiolo: 0.36, liso: r < 9, ...o });
const cosmos = (x, y, r, o) => flor(x, y, r, '#fb7fb2', { n: 8, larg: 0.42, perto: '#c92f78', raioMiolo: 0.25, dente: true, ...o });
const nemofila = (x, y, r, o) => flor(x, y, r, '#4f8df0', { n: 5, larg: 0.66, perto: '#ffffff', raioMiolo: 0.2, halo: 1.02, miolo: '#ffe58a', ...o });
const girassol = (x, y, r, o) => flor(x, y, r, '#ffc526', { n: 11, larg: 0.27, camadas: 2, perto: '#e07a14', miolo: '#7a4526', raioMiolo: 0.42, liso: true, ...o })
  + [0, 1, 2, 3, 4, 5, 6].map((i) => D(x + Math.cos(i * 0.9) * r * 0.24, y + Math.sin(i * 0.9) * r * 0.24, r * 0.045, '#e8a850')).join('');
/** Tulipa de lado; (x,y) é o pé da corola. */
export const tulipa = (x, y, k = 1, c = '#f0443f') => escala(k, x, y, () => V('M-8-3c-4-6-3-14 0-19 3 1 5 3 6.5 6C-1-19 0-21 .5-22 2-20 3-18 3.5-15.5 5-18 7-20 9.5-21.5 12-16 12-9 8.5-3 5 1-4 1-8-3z', c, { dentro: nuvem(-4, -14, 6, '#ffb08a', 8, 0.6) })
  + V('M-7.5-4c-2-5-1-10 0-13 3 2 5 5 7.5 11C2-12 4-15.5 7.5-17.5c1.5 5 1 9.5-.5 13.5C4 0-4 0-7.5-4z', mix(c, claro(c), 0.25), { b: 0.5, w: 1.3, dentro: L('M-4-3c-1-3-1.5-6-1.5-9M4-3c1-3 1.5-6 1.5-9M0-2v-4', sombra(c), 1.1, 0.7) }));
/** Ramo de lavanda; (x,y) é o pé do cabo. */
export function lavanda(x, y, k = 1, a = 0) {
  return escala(k, x, y, () => roda(a, 0, 0, () => {
    let s = L('M0 0V-30', '#3f7d4a', 3) + L('M0 0V-30', '#8cc46a', 1.3), d = '';
    for (let i = 0; i < 6; i++) { const y0 = -13 - i * 5, q = 4.9 - i * 0.5; d += `${elip(-q * 0.8, y0, q * 0.78, 3.2)}${elip(q * 0.8, y0, q * 0.78, 3.2)}`; }
    d += elip(0, -43, 2.3, 3.6);
    s += L(d, escuro('#9a62dc'), 3.2) + F(d, '#9a62dc');
    for (let i = 0; i < 6; i++) { const y0 = -13 - i * 5, q = 4.9 - i * 0.5, c = mix('#8a50d0', '#d9b5fb', i / 6); s += D(-q * 0.8, y0, q * 0.7, mix(c, '#ffffff', 0.18), 2.7) + D(q * 0.8, y0, q * 0.7, c, 2.7) + D(-q * 0.9, y0 - 0.8, q * 0.26, '#fff', 0.8, 0.7) + D(0, y0 + 1.5, 1.3, mix(c, '#4a2a90', 0.4), 1.1); }
    return s + D(0, -43, 1.9, '#e3c8ff', 3.2);
  }));
}
const cabinho = (d, w = 2) => L(d, escuro(COR.folhaE), w + 2.6) + L(d, COR.folhaE, w) + L(d, claro(COR.folhaE), w * 0.35, 0.8);

// ---------------------------------------------------------------- ENVELOPES DE SEMENTE
const semente = (x, y, a, c, k = 1) => G(`translate(${x} ${y}) rotate(${a}) scale(${k})`, `<path d="M-3.2 0C-2.5-2.6 1.5-2.8 3.6 0 1.5 2.8-2.5 2.6-3.2 0z" fill="${c}" stroke="${escuro(c)}" stroke-width="1.3"/>` + L('M-1.2-.8q1.3-.7 2.5-.2', '#fff', 0.9, 0.8));
/** Envelope de papel com a aba dobrada, costura e janela com o desenho. */
export function envelope(cor, corpo, aba, janela, graos) {
  return V('M12 16.5h40l1.5 38c.1 2-1.2 3.5-3.2 3.5H13.7c-2 0-3.3-1.5-3.2-3.5z', corpo, { tipo: 'plano', dentro: nuvem(52, 56, 26, sombra(cor), 22, 0.2) + L('M15.5 20v35M48.5 20v35', '#fff', 1, 0.45) + L('M11 54.5h42', fundo(corpo), 1, 0.5) })
    + janela
    + F('M13 20.5q19 6 38 0v3q-19 6-38 0z', fundo(corpo), 0.35)
    + V('M13.5 5.5h37c1.5 0 2.5 1 2.7 2.5l1 9.5c.2 1.8-.6 2.8-2.3 3.2-13 3-26.8 3-39.8 0-1.7-.4-2.5-1.4-2.3-3.2l1-9.5c.2-1.5 1.2-2.5 2.7-2.5z', aba, { b: 0.7, dentro: F('M8 4h48v5H8z', claro(aba), 0.55) + L('M11 9.2h42', sombra(aba), 1.1, 0.8) + tracejado('3 2.6', 'M14 15.5q18 4.5 36 0', '#fff', 1.5, 0.9) })
    + graos;
}
const janelaOval = (dentro, papel = '#fff8e4') => (dentro ? O(32, 38.5, 17, papel, 17.5, { b: 0.35, w: 1.4 }) + dentro : '');
const pacoteFlor = (c, corpo, desenho) => envelope(c, corpo, c, janelaOval(desenho), semente(13, 57.5, -20, '#7a5238', 0.72) + semente(52, 58, 15, '#7a5238', 0.72) + semente(47, 59.3, -10, '#9a6a44', 0.66));
const pacoteFruta = (c, id, k = 0.55, x = 14.5, y = 20.5, caroco = '#8a5630') => envelope(c, '#ecca90', c, R(14.5, 22, 35, 32, 6, '#fff8e4', { b: 0.35, w: 1.4 }) + mini(id, x, y, k), semente(12.5, 57, -30, caroco, 1.1) + semente(52, 57.5, 24, caroco, 1.1));

// ---------------------------------------------------------------- MUDAS
/** Torrão embrulhado em juta, com barbante e raízes aparecendo. */
const torrao = () => tubo('M23 55c-3 1-5 2-8 1.5M41 55c3 .5 5 2.5 8 2M28 57c-1 2-3 2.5-5 3M37 57c1 1.5 2 2.5 5 2.5', '#b98a5c', 1.4)
  + V('M20 45c-5 4-6.5 9-3 12.5 7 3 23 3 30 0 3.5-3.5 2-8.5-3-12.5z', '#d3a466', { dentro: L('M12 48.5q20 5 40 0M12 53q20 5 40 0M12 57.5q20 4 40 0', '#96662f', 1, 0.5) + L('M20 42q-4 8-2 18M26 42q-2 8-1 18M32 42v18M38 42q2 8 1 18M44 42q4 8 2 18', '#fff0c4', 1, 0.5) + nuvem(46, 57, 12, '#8a4f2c', 9, 0.5) })
  + D(32, 43.5, 11, '#4a2c22', 3) + D(32, 43, 10, '#7a4f35', 2.3) + D(28, 42.8, 1, '#b98a5e') + D(36, 43.5, 1.2, '#b98a5e')
  + L('M20.5 46q11.5 4 23 0', '#7a4a22', 3.8) + L('M20.5 46q11.5 4 23 0', '#f3d79a', 1.8) + L('M39 47.5c4-3 7 0 4 1.5s-3 3-1 5', '#7a4a22', 3) + L('M39 47.5c4-3 7 0 4 1.5s-3 3-1 5', '#f3d79a', 1.3);
/** Copa de folhas: bolotas de volume e folhinhas pintadas por cima. */
function copa(x, y, rx, ry, c, semear = 1) {
  const d = `M${n1(x - rx)} ${n1(y + ry * 0.3)}c${n1(-rx * 0.3)}${n1(-ry * 0.6)} ${n1(rx * 0.05)}${n1(-ry * 1.05)} ${n1(rx * 0.4)}${n1(-ry * 0.95)}c${n1(rx * 0.1)}${n1(-ry * 0.6)} ${n1(rx * 1.05)}${n1(-ry * 0.65)} ${n1(rx * 1.25)}${n1(-ry * 0.02)}c${n1(rx * 0.5)}${n1(-ry * 0.02)} ${n1(rx * 0.6)} ${n1(ry * 0.6)} ${n1(rx * 0.32)} ${n1(ry * 0.95)}c${n1(rx * 0.05)} ${n1(ry * 0.6)}${n1(-rx * 0.55)} ${n1(ry * 0.8)}${n1(-rx * 0.85)} ${n1(ry * 0.45)}c${n1(-rx * 0.4)} ${n1(ry * 0.5)}${n1(-rx * 1.05)} ${n1(ry * 0.2)}${n1(-rx * 1.12)}${n1(-ry * 0.43)}z`;
  let f = '';
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4 + semear, r = Math.sqrt((i + 0.5) / 26), px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r, l = (px - x) / rx + (py - y) / ry;
    f += `<path d="M0 0q3.2-4.6 7.8-2.8-1.5 4.6-7.8 2.8z" fill="${l < -0.25 ? claro(c) : l > 0.45 ? fundo(c) : i % 2 ? sombra(c) : claro(c)}" opacity="${l > 0.45 ? 0.55 : 0.8}" transform="translate(${n1(px - 3)} ${n1(py)}) rotate(${n1((a * 57) % 70 - 35)})"/>`;
  }
  return V(d, c, { dentro: f });
}
const galho = (d = 'M32 44V28') => tubo(d, COR.tronco, 3.4);
const muda = (pe, cima) => pe + torrao() + cima;
const frutinhas = (id, k, l) => repete(() => mini(id, -32 * k, -34 * k, k), l);
const florada = (l, r, c, m) => repete(() => flor(0, 0, r, c, { liso: true, w: 1.3, larg: 0.6, miolo: m ?? COR.sol, raioMiolo: 0.34 }), l);
const pa = (x, y, a, k, c) => escala(k, x, y, () => roda(a, 0, 0, () => V('M0 0C-9-8-10-26 0-36 10-26 9-8 0 0z', c, { tipo: 'plano', b: 0.6, dentro: F('M0 0C9-8 10-26 0-36z', sombra(c), 0.45) + L('M0 0V-33', claro(c), 1.9) + L('M0-8l-7-4M0-15l-8-5M0-22l-7-5M0-8l7-4M0-15l8-5M0-22l7-5', sombra(c), 1.2, 0.8) })));

Object.assign(DESENHOS, {
  flower: () => cabinho('M31 34c1 9 2 15-1 24', 3) + folha(32, 52, -22, 0.95) + espelho(31, () => folha(31, 55, -14, 0.85, COR.folhaE)) + flor(31.5, 22, 17.5, '#ff6f91', { larg: 0.64, perto: '#c42a5c' }) + B(22, 12, 1.9, -40, false),

  bouquet: () => folha(19.5, 33, 208, 0.7, COR.folhaE) + folha(46, 33, -28, 0.75, COR.folhaE) + lavanda(21, 40, 0.68, -16) + lavanda(45, 40, 0.64, 18) + tulipa(31, 23, 0.8) + girassol(16.5, 27, 9, { w: 1.6 }) + margarida(47.5, 26.5, 9, { w: 1.6 })
    + V('M9 32c4 3 8 0 12 2s7 1 11 1 8 1 12-1 8 1 11-2L38 58.5c-1 1-11 1-12 0z', '#a9d8f6', { b: 0.7, dentro: F('M32 34 9 32l18 27z', '#e4f5ff', 0.85) + F('M55 32 37 59l10-26z', '#5f9fd8', 0.45) + L('M32 36l-3 22M46 34 35 58', '#5f9fd8', 1.2, 0.7) + [[18, 37], [24, 44], [40, 40], [28, 52], [46, 38], [36, 48]].map(([x, y]) => D(x, y, 1.2, '#fff')).join('') })
    + cosmos(31.5, 31.5, 9.5, { w: 1.6 }) + par(32, () => V('M31.5 48.5c-3-6-13-8-13-1 0 6.5 9 7 13 1z', '#ff5f88', { b: 0.5, tipo: 'bola' }) + V('M30.5 49.5l-7.5 8.5 4.5.5 4.5-7z', '#ff5f88', { b: 0.35 })) + O(32, 48.5, 3.3, '#ff5f88', 3.3, { b: 0.4 }),

  // ---- sementes
  seed_tree: () => pacoteFruta('#e8483f', 'fruit', 0.5, 16, 21, '#5c3322'),
  seed_orange: () => pacoteFruta('#ff9324', 'orange', 0.5, 16.5, 20.5, '#f0dca8'),
  seed_pear: () => pacoteFruta('#8fb92e', 'pear', 0.52, 15.5, 21.5, '#4a3226'),
  seed_cherry: () => pacoteFruta('#e0447a', 'cherry', 0.5, 16, 21, '#d9a066'),
  seed_peach: () => pacoteFruta('#ff8f6e', 'peach', 0.5, 16, 21.5, '#a8543a'),
  seed_banana: () => pacoteFruta('#3f9f58', 'banana', 0.52, 15, 21, '#6b5a3a'),
  seed_red: () => pacoteFlor('#ee4640', '#ffb9a4', cabinho('M32 42v11') + folha(32.5, 52, -52, 0.68) + espelho(32, () => folha(32.5, 52, -52, 0.6, COR.folhaE)) + tulipa(32, 44, 0.92)),
  seed_yellow: () => pacoteFlor('#ffbe2a', '#ffe49a', cabinho('M32 46v8') + folha(33, 53.5, -12, 0.55) + espelho(32, () => folha(33, 53.5, -12, 0.55, COR.folhaE)) + girassol(32, 37, 11.5)),
  seed_blue: () => pacoteFlor('#4a88ee', '#b5d5ff', cabinho('M32 47v7M24 46l7 8') + nemofila(24, 45.5, 5.5, { w: 1.4, liso: true }) + folha(33, 53.5, -16, 0.55) + nemofila(34, 36, 11.5)),
  seed_pink: () => pacoteFlor('#fb79a8', '#ffcfdf', cabinho('M32 46v8') + folha(33, 53.5, -10, 0.5) + espelho(32, () => folha(33, 53.5, -10, 0.5, COR.folhaE)) + cosmos(32, 37, 12.5)),
  seed_white: () => envelope('#b9a3c4', '#fffaf0', '#fff6e4', janelaOval(cabinho('M32 47v8') + folha(33, 53.5, -14, 0.55) + espelho(32, () => folha(33, 53.5, -14, 0.55, COR.folhaE)) + margarida(32, 37, 13), '#bfe3c8'), semente(13, 57.5, -20, '#7a5238', 0.72) + semente(52, 58, 15, '#7a5238', 0.72) + semente(47, 59.3, -10, '#9a6a44', 0.66)),
  seed_purple: () => pacoteFlor('#9a62dc', '#dcc5fa', lavanda(26, 53.5, 0.62, -13) + lavanda(38, 53.5, 0.62, 13) + lavanda(32, 54.5, 0.7)),

  // ---- mudas
  muda_tree: () => muda(galho(), copa(32, 21, 21, 15, '#6fbf45', 1) + frutinhas('fruit', 0.27, [[20, 22], [43, 21], [32, 31]])),
  muda_orange: () => muda(galho('M32 44V32'), copa(32, 21, 19, 16, '#3f9a4a', 2) + [[21, 19], [41, 15], [44, 29], [29, 30]].map(([x, y]) => O(x, y, 5, '#ff9524', 5, { b: 0.45, tipo: 'bola', w: 1.5 }) + D(x, y - 4.5, 1.1, '#2f6f3a') + D(x - 1.6, y - 1.8, 1.2, '#fff', 0.8, 0.9)).join('') + florada([[31, 11.5], [33, 21]], 3.3, '#fffaf2')),
  muda_pear: () => muda(galho(), copa(32, 20, 16, 17, '#4fa24c', 3) + frutinhas('pear', 0.28, [[23, 20], [40, 17], [34, 32]])),
  muda_cherry: () => muda(galho('M32 44c0-6-1-9 0-16M32 38l7-7'), copa(32, 20, 21, 14, '#ff9fc0', 4) + florada([[18, 15], [33, 9], [46, 16], [26, 23]], 3.6, '#fff0f5', '#f0709a') + frutinhas('cherry', 0.3, [[19, 28], [42, 27]])),
  muda_peach: () => muda(galho('M32 44c0-5-1-8-1-10M31 38l-11-10M31 37l12-10'), copa(18, 23, 11, 9, '#7fae3c', 5) + copa(46, 22, 11, 9, '#7fae3c', 6) + copa(32, 14, 13, 10, '#94c14a', 7) + florada([[25, 9], [51, 17], [12, 20]], 3.6, '#ff8fb2') + frutinhas('peach', 0.27, [[20, 28], [35, 18], [46, 27]])),
  muda_banana: () => muda(V('M27 44c1-8 2-14 3-20h5c1 6 2 12 3 20z', '#a9c25a', { b: 0.5, dentro: L('M32 24l-2 20M35 28l-1 16', '#6f8a35', 1.2) }), pa(31, 28, -74, 0.62, COR.folhaE) + pa(34, 28, 74, 0.62, COR.folhaE) + pa(31, 27, -36, 0.72, '#63b94a') + pa(34, 27, 36, 0.72, '#63b94a') + pa(32.5, 27, 0, 0.7, '#8ed24e') + mini('banana', 33, 24, 0.33)),
  muda_pine: () => muda(galho('M32 45v-8'), [['M32 17c5 7 11 14 18 20-5 3.5-8 2-10 1-3 3-5 3-8 1-3 2-5 2-8-1-2 1-5 2.5-10-1 7-6 13-13 18-20z', '#2f8258'], ['M32 9c4 7 9 13 14.5 18-4 3-7 2-8.5 1-2 2.5-4 2.5-6 1-2 1.5-4 1.5-6-1-1.5 1-4.5 2-8.5-1C23 22 28 16 32 9z', '#3a9562'], ['M32 1.5c3 6 6.5 10.5 11 15-3 2.5-5.5 2-7 1-1.5 2-2.5 2-4 .5-1.5 1.5-2.5 1.5-4-.5-1.5 1-4 1.5-7-1C25.5 12 29 7.5 32 1.5z', '#4fae70']].map(([d, c], j) => V(d, c, { b: 0.8, tipo: 'bola', dentro: L([[-9, 0], [-3, 2], [4, 1], [9, 3], [-6, -6], [1, -5], [6, -4]].map(([a, b]) => `M${32 + a} ${33 - j * 10 + b}l-1.5 4M${32 + a} ${33 - j * 10 + b}l1.5 4`).join(''), claro(c), 1.2, 0.7) })).join('') + O(39, 34, 2.9, '#a8683a', 3.7, { b: 0.35, w: 1.4, dentro: L('M36 33h6M36 35.5h6', '#5f3522', 0.9) }) + O(26.5, 25, 2.5, '#a8683a', 3.2, { b: 0.35, w: 1.4, dentro: L('M24 24h5M24 26.5h5', '#5f3522', 0.9) })),
  muda_palm: () => {
    const fronde = (a, k, c) => escala(k, 33, 21, () => roda(a, 0, 0, () => V('M0 0C5-9 17-12 28-3c-2.5 0-4 .6-5 2-2-1.5-4-1.5-5.5.5-2-1.5-4-1-5.5 1-2-1.2-4-.6-5.5 1.2C4 1.5 2 1 0 0z', c, { tipo: 'plano', b: 0.55, dentro: L('M0 0C6-7 16-9 26-4', claro(c), 1.5) + L('M7-5l1 4M12-7l1.5 5M18-7l1 5', sombra(c), 1.1) })));
    return muda(V('M29.5 45c-1-9 0-16 2-24h4c-1 8-1.5 15 .5 24z', '#c08f5c', { b: 0.5, dentro: L('M27 41h11M27 36.5h11M28 32h10M29 27.5h9', '#7a4f2f', 1.4) }), espelho(33, () => fronde(38, 0.92, COR.folhaE)) + fronde(38, 0.92, COR.folhaE) + espelho(33, () => fronde(2, 1, '#5cb84e')) + fronde(2, 1, '#5cb84e') + espelho(33, () => fronde(-42, 0.85, '#8bd052')) + fronde(-42, 0.85, '#8bd052') + O(29.5, 24, 4, '#8a5832', 4.2, { b: 0.45, tipo: 'bola', w: 1.5 }) + O(37, 24.5, 4, '#9a6438', 4.2, { b: 0.45, tipo: 'bola', w: 1.5 }) + D(28.3, 22.5, 1.1, '#fff', 0.8, 0.8) + D(35.8, 23, 1.1, '#fff', 0.8, 0.8));
  },
  muda_bush: () => muda('', copa(32, 30, 22, 14, '#5fb84c', 8) + copa(32, 25, 14, 11, '#7ccb52', 9) + florada([[17, 31], [31, 35], [46, 30], [25, 22], [39, 20]], 4.6, '#ff8f9c')),
});
