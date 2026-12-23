// Ícones do jogo: SVG desenhados à mão, sem arquivos nem ids internos (vários cabem na mesma página).
import { KINDS } from './core.js';

// ---------------------------------------------------------------- PINCÉIS (tela de 48 x 48)
const T = '#4a3a35'; // contorno
const COR = {
  folha: '#7cc65a', folhaE: '#58a84f', madeira: '#d8a56c', tronco: '#9a6b45', terra: '#b98a5a',
  sol: '#ffcf5a', tijolo: '#e2705a', creme: '#fbf0d9', agua: '#59c9d6', rosa: '#f79ab8',
  pele: '#f7d0ae', cinza: '#b9c4cc', branco: '#ffffff',
};
/** Forma cheia com contorno. */
const P = (d, f = 'none', x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
/** Só traço. */
const L = (d, c = T, w = 2) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
/** Traço grosso com contorno (cabos, hastes). */
const H = (d, c, w = 4) => L(d, T, w + 3.6) + L(d, c, w);
const O = (x, y, rx, f, ry = rx, e = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${e}/>`;
const R = (x, y, w, h, r, f, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
const SEM = 'stroke="none"';
/** Ponto sem contorno. */
const D = (x, y, r, f = T, ry = r) => O(x, y, r, f, ry, SEM);
/** Brilho. */
const B = (d, w = 2.6) => `<path d="${d}" stroke="#fff" stroke-width="${w}" opacity=".75"/>`;
const G = (t, ...s) => `<g transform="${t}">${s.join('')}</g>`;
const olho = (x, y, r = 2.4) => D(x, y, r) + D(x + r * 0.3, y - r * 0.35, r * 0.38, '#fff');

// ---------------------------------------------------------------- PEÇAS QUE SE REPETEM
function flor(x, y, r, cor, miolo = COR.sol, n = 5) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    s += O((x + Math.cos(a) * r).toFixed(1), (y + Math.sin(a) * r).toFixed(1), +(r * 0.72).toFixed(1), cor);
  }
  return s + O(x, y, +(r * 0.55).toFixed(1), miolo);
}
const folha = (x, y, giro = 0, c = COR.folha, k = 1) => G(`translate(${x} ${y}) rotate(${giro}) scale(${k})`, P('M0 0c2-6 8-7 13-6-1 6-7 10-13 6z', c));

/** Saquinho de semente com um desenho na frente. */
const saquinho = (faixa, desenho) => [
  P('M11 15h26l3 24c0 3-2 5-5 5H13c-3 0-5-2-5-5z', '#f1dcb2'),
  P('M12 5l4 3 4-3 4 3 4-3 4 3 4-3 1 11H11z', faixa),
  L('M15 12h18', '#fff', 2), desenho, B('M13 24l-1 12'),
].join('');
const semente = (cor, miolo) => saquinho(cor, flor(24, 30, 6, cor, miolo));

/** Frasco: vidro, tampa e rótulo. */
const frasco = (vidro, d, tampa, tampaCor, brilho, rotulo) => P(tampa, tampaCor) + P(d, vidro) + rotulo + B(brilho);

const borboleta = (cor, clara) => [
  L('M23 14c-1-5-4-8-8-8M25 14c1-5 4-8 8-8'),
  P('M23 21C19 9 5 7 4 15c-1 7 5 12 19 10z', cor), P('M25 21C29 9 43 7 44 15c1 7-5 12-19 10z', cor),
  P('M23 25c-13-1-16 6-13 12 4 6 12 2 13-8z', clara), P('M25 25c13-1 16 6 13 12-4 6-12 2-13-8z', clara),
  D(12, 16, 3, clara), D(36, 16, 3, clara), D(15, 33, 2.4, cor), D(33, 33, 2.4, cor),
  R(21.5, 13, 5, 25, 2.5, '#6b5148'), B('M7 14c1-2 3-2 4-2', 2),
].join('');

/** Peixe de lado, olhando para a direita: cauda, barbatanas, corpo, enfeites. */
const peixe = (corpo, cor, { cauda, barbatana = '', corB = cor, extra = '', olhoEm = [36, 22], brilho }) => [
  P(cauda, corB), barbatana && P(barbatana, corB), P(corpo, cor), extra, olho(...olhoEm), brilho ? B(brilho) : '',
].join('');

const seta = (d, cor) => L(d, T, 8) + L(d, cor, 4.4);
const bloco = (dy) => G(`translate(0 ${dy})`,
  P('M6 28h36v11c0 3-2 5-5 5H11c-3 0-5-2-5-5z', COR.terra),
  P('M9 22h30c3 0 5 2 5 5s-2 5-4 5c-3 0-3-2-5-2s-3 3-6 3-3-3-6-3-3 2-6 2-3-2-5-2-3 2-5 2-3-2-3-5 2-5 5-5z', COR.folha));
const altoFalante = P('M6 18h8l11-9v30l-11-9H6c-1 0-2-1-2-2v-8c0-1 1-2 2-2z', COR.sol) + B('M8 22h5');

// ---------------------------------------------------------------- DESENHOS
const DESENHOS = {
  // frutas
  fruit: () => P('M24 15c-4-4-17-3-17 10 0 10 7 18 13 18 2 0 3-1 4-1s2 1 4 1c6 0 13-8 13-18 0-13-13-14-17-10z', '#ee5a4f')
    + L('M24 16c0-4 0-7 2-10') + folha(26, 12, 0) + B('M12 25c0-4 2-6 5-6'),
  orange: () => O(24, 27, 17, '#ffa33a') + L('M24 14v-4') + folha(24, 12, 5, COR.folhaE)
    + D(30, 34, 1.1, '#d97a1c') + D(35, 28, 1.1, '#d97a1c') + D(24, 38, 1.1, '#d97a1c') + D(33, 22, 1.1, '#d97a1c') + B('M12 27c0-5 3-8 6-9'),
  pear: () => P('M24 11c-6 0-6 6-7 10-1 5-8 7-8 14s7 9 15 9 15-2 15-9-7-9-8-14c-1-4-1-10-7-10z', '#cfdc55')
    + L('M24 12c0-3 1-5 3-7') + folha(26, 11, 5, COR.folhaE, 0.85) + B('M14 34c0-3 2-5 4-7'),
  grape: () => L('M24 14V5') + P('M24 11C18 3 9 5 8 12c5 5 12 4 16-1z', COR.folha)
    + [[13, 19], [24, 18], [35, 19], [18.5, 27], [29.5, 27], [24, 36]].map(([x, y]) => O(x, y, 6.6, '#9a6bd0') + D(x - 2, y - 2.4, 1.6, '#e3d0f7')).join(''),
  banana: () => P('M31 6c3-2 6-1 6 2 0 3-1 4-1 7 1 14-9 27-26 27-5 0-6-5-2-6 14-4 21-14 23-30z', '#ffd84d')
    + P('M31 6c3-2 6-1 6 2l-1 5-5-1z', '#8b6a3f') + L('M33 16c-1 11-8 19-19 23', '#d9a92c') + B('M29 20c-2 6-6 10-11 13'),
  watermelon: () => G('rotate(-14 24 26)', P('M3 17h42c0 14-9 23-21 23S3 31 3 17z', COR.folhaE), P('M7 17h34c0 11-7 18-17 18S7 28 7 17z', '#eaf6c8', SEM),
    P('M9.5 17h29c0 9-6 15-14.5 15S9.5 26 9.5 17z', '#f2655f', SEM), L('M3 17h42'),
    D(17, 22, 1.3, T, 1.9), D(24, 21, 1.3, T, 1.9), D(31, 22, 1.3, T, 1.9), D(21, 27, 1.3, T, 1.9), D(28, 27, 1.3, T, 1.9)),
  strawberry: () => P('M24 44C13 41 5 28 8 20c3-7 11-7 16-4 5-3 13-3 16 4 3 8-5 21-16 24z', '#f0525a')
    + P('M24 18c-3 4-7 4-9 1-2 0-4-1-5-3 3-3 7-4 10-3l4-6 4 6c3-1 7 0 10 3-1 2-3 3-5 3-2 3-6 3-9-1z', COR.folha)
    + [[16, 27], [24, 25], [32, 27], [20, 33], [28, 33], [24, 38]].map(([x, y]) => D(x, y, 1.2, COR.sol, 1.7)).join('') + B('M11 23c0 3 1 5 2 7'),

  // lanches
  suco: () => H('M26 20l5-15h7', '#f79ab8', 2.4) + P('M10 14h26l-3 27c0 2-2 3-4 3H17c-2 0-4-1-4-3z', '#eaf7f8')
    + P('M12 21h22l-2 19c0 1-1 2-3 2H17c-2 0-3-1-3-2z', '#ffb03a', SEM) + L('M10 14h26l-3 27c0 2-2 3-4 3H17c-2 0-4-1-4-3z')
    + O(12, 14, 8, '#ffa33a') + D(12, 14, 5, '#ffe0a0') + L('M12 9.500v9M7.5 14h9', '#ffa33a', 1.6) + B('M17 27l1 10'),
  sanduiche: () => R(5, 34, 38, 9, 4.5, '#e8b46f') + P('M5 30h38v4H5z', '#f49a8f') + P('M8 26h33l-7 8-7-6H8z', COR.sol)
    + P('M4 25c3-3 5 0 8-1s5-1 8 0 5 1 8 0 5-1 8 0 5-1 8 1c0 4-3 4-6 3-3 2-5 2-8 0-3 2-5 2-8 0-3 2-5 2-8 0-4 2-10 1-10-3z', COR.folha)
    + P('M5 20c0-7 8-10 19-10s19 3 19 10c0 3-2 4-4 4H9c-2 0-4-1-4-4z', '#e8b46f') + L('M24 10V4') + O(24, 5, 3, '#9dbb3f') + B('M11 17c2-2 5-3 8-3'),
  sorvete: () => P('M14 26h20l-9 18c-.5 1-1.5 1-2 0z', COR.madeira) + L('M18 27l8 11M30 27l-8 11', '#a9743f', 1.6)
    + O(24, 21, 12, '#fff1d6', 9.5) + O(24, 13, 9, '#f79ab8') + O(27, 5, 3, '#ee5a4f') + B('M18 13c0-2 1-4 3-5') + B('M15 22c0-1 1-2 1-3', 2),

  // remédios
  med_vitamina: () => frasco('#ff9d42', 'M11 16h26c1 1 2 2 2 4v20c0 2-2 4-4 4H13c-2 0-4-2-4-4V20c0-2 1-3 2-4z', 'M11 6h26v10H11z', '#fff', 'M13 21v4',
    R(9, 25, 30, 13, 0, '#fff7e6') + G('rotate(-25 24 31.5)', R(15, 28, 18, 7, 3.5, '#ee5a4f'), P('M24 28h5.500a3.5 3.5 0 0 1 0 7H24z', '#fff'))) + L('M17 8.500v5M24 8.500v5M31 8.500v5', '#c9c0b6', 1.6),
  med_cha: () => frasco('#8fdccb', 'M20 12v7C12 21 7 26 7 32c0 8 8 12 17 12s17-4 17-12c0-6-5-11-13-13v-7z', 'M18 4h12v8H18z', COR.tronco, 'M12 31c0-3 2-5 4-6',
    P('M24 40c-8-3-8-12 0-17 8 5 8 14 0 17z', COR.folhaE) + L('M24 39V28', '#d9f2b0', 1.8)),
  med_tonico: () => frasco('#b48ae6', 'M19 14v5c-4 2-6 4-6 8v13c0 2 2 4 4 4h14c2 0 4-2 4-4V27c0-4-2-6-6-8v-5z', 'M17 4h14v10H17z', COR.sol, 'M18 24l1-1',
    P('M17 33c2-4 7-4 9 0l3.5-3v6L26 33c-2 4-7 4-9 0z', '#fff', 'stroke-width="1.6"')),
  med_adubo: () => P('M9 18h30l2 22c0 2-2 4-4 4H11c-2 0-4-2-4-4z', '#8bbf5a') + R(7, 11, 34, 8, 3, '#6a4a34')
    + O(24, 31, 9.5, '#fff7e6') + L('M24 37v-8', COR.folhaE, 2.4) + folha(24, 30, 0, COR.folha, 0.6) + G('translate(48 0) scale(-1 1)', folha(24, 32, 0, COR.folha, 0.6))
    + P('M14 11c1-4 4-3 5-5 2-3 7-3 8 0 2 1 5 1 6 5z', '#a5764c') + B('M12 24v12'),

  // achados
  shell: () => P('M24 42c-3 0-4-1-6-3C9 36 3 27 5 19c1-3 4-4 6-3 0-4 4-7 7-5 1-4 11-4 12 0 3-2 7 1 7 5 2-1 5 0 6 3 2 8-4 17-13 20-2 2-3 3-6 3z', '#ffb9a6')
    + L('M24 38V13M20 37L13 18M28 37l7-19M17 36L8 24M31 36l9-12', '#e07f72') + P('M17 38c4-2 10-2 14 0l-2 5c-3 1-7 1-10 0z', '#fff1e2') + B('M10 20c1-1 2-1 3-1'),
  flower: () => H('M24 26v18', COR.folhaE, 2) + folha(25, 41, 0, COR.folha, 0.95) + G('translate(48 0) scale(-1 1)', folha(25, 41, 0, COR.folha, 0.95)) + flor(24, 17, 9, '#f77f9f') + B('M20 7c1-1 3-2 5-1', 2),
  boot: () => P('M13 6h17v17c2 5 13 4 13 12v4H13z', '#a87850') + R(11, 5, 21, 7, 3, '#c79768') + P('M12 38h31v3c0 2-1 3-3 3H15c-2 0-3-1-3-3z', '#6b5148')
    + P('M15 27l8-2 2 8-8 2z', '#7fb0c9') + L('M24 17h7M25 22h6', '#fbf0d9', 2) + L('M34 30l3-3') + B('M17 16v7'),
  bouquet: () => folha(10, 23, 200, COR.folhaE, 0.7) + P('M9 23h30L27 44h-6z', '#cfe6f5') + flor(14, 17, 5.5, '#ffd35c', '#e2705a') + flor(34, 17, 5.5, '#b48ae6')
    + flor(24, 11, 5.5, '#ee5a4f') + flor(24, 22, 5.5, '#ffffff') + P('M24 35c-4-5-9-4-8 0 0 3 5 3 8 0 3 3 8 3 8 0 1-4-4-5-8 0z', '#f77f9f'),

  // sementes
  seed_tree: () => saquinho(COR.folhaE, R(22, 32, 4.5, 8, 1, COR.tronco) + O(24, 27, 8, COR.folha, 6.5) + D(21, 26, 1.5, '#ee5a4f') + D(27, 28, 1.5, '#ee5a4f')),
  seed_red: () => semente('#ee5a4f'),
  seed_yellow: () => semente('#ffcf3f', '#c9793a'),
  seed_blue: () => semente('#5b9df0'),
  seed_pink: () => semente('#f79ab8'),
  seed_white: () => semente('#fffdf6'),
  seed_purple: () => semente('#a878dc'),

  // enfeites
  fence: () => R(2, 17, 44, 6, 3, COR.madeira) + R(2, 30, 44, 6, 3, COR.madeira) + R(8, 8, 9, 36, 4, '#c08e58') + R(31, 8, 9, 36, 4, '#c08e58')
    + D(12.5, 20, 1.4) + D(12.5, 33, 1.4) + D(35.5, 20, 1.4) + D(35.5, 33, 1.4) + B('M11.5 12v3') + B('M34.5 12v3'),
  fence_white: () => R(2, 19, 44, 5, 2, '#e4ded2') + R(2, 33, 44, 5, 2, '#e4ded2') + [5, 19, 33].map((x) => P(`M${x} 14l5-7 5 7v30H${x}z`, '#fffdf6')).join('') + L('M14 17v24M28 17v24M42 17v24', '#d5ccbd', 1.6),
  lamp: () => P('M16 44c0-3 3-4 5-4h6c2 0 5 1 5 4z', '#6d7f86') + R(22, 24, 4, 17, 1, '#6d7f86') + P('M15 12h18l-3 13H18z', '#ffe58a') + P('M12 12c2-5 7-7 12-7s10 2 12 7z', '#6d7f86') + O(24, 4.5, 2, '#6d7f86')
    + L('M8 19H4M40 19h4M10 27l-3 2M38 27l3 2', COR.sol, 2.6) + B('M20 15l1 6'),
  bench: () => P('M9 30h5v13H9zM34 30h5v13h-5z', '#6d7f86') + R(9, 12, 4, 20, 1, '#6d7f86') + R(35, 12, 4, 20, 1, '#6d7f86') + R(5, 11, 38, 6, 3, COR.madeira) + R(5, 19, 38, 6, 3, COR.madeira) + R(3, 28, 42, 7, 3, '#c08e58') + B('M9 14h8', 2),
  flowerpot: () => L('M24 28V18M16 28l-3-7M32 28l3-7', COR.folhaE, 3) + flor(12, 17, 4.8, '#ffcf3f', '#c9793a') + flor(36, 17, 4.8, '#b48ae6') + flor(24, 11, 5.5, '#f77f9f') + P('M11 32h26l-3 10c0 1-2 2-3 2H17c-1 0-3-1-3-2z', '#d9805c') + R(8, 27, 32, 7, 3, '#e8946e') + B('M12 30h6', 2),
  parasol: () => H('M24 20v23', '#fff7e6', 2) + P('M3 24C5 11 13 6 24 6s19 5 21 18c-4-3-8-3-11 0-3-3-7-3-10 0-3-3-7-3-10 0-3-3-7-3-11 0z', '#fffdf6')
    + P('M24 6c-6 3-10 9-10 18 3-3 7-3 10 0 3-3 7-3 10 0 0-9-4-15-10-18z', '#ee6a5a') + P('M24 6v18') + O(24, 5, 2, COR.sol) + L('M14 44h20', '#e8d19b', 4) + B('M8 18c1-3 3-5 5-6'),

  isca: () => H('M23 26c0-6-6-8-4-14 2-5 9-5 12-1 2 3 5 3 8 0', '#f28c94', 5.4) + L('M18.5 17l4-1.500M24 9.500l1 3.600M31 12.500l2-2.6', '#cf5f6c', 1.6) + D(38, 11, 1.3)
    + P('M8 27h32v13c0 3-7 4-16 4S8 43 8 40z', '#9fc3d6') + P('M8 27c2-5 7-3 9-5 4-2 8 1 12-1 4 0 9 1 11 6-4 4-28 4-32 0z', '#7a5238') + R(8, 33, 32, 6, 0, '#f4c04e') + B('M13 30.500h4', 2),

  // peixes
  fish_sardinha: () => peixe('M9 24c7-8 26-10 36 0-10 9-29 8-36 0z', '#9fc4dc', { cauda: 'M12 24L2 15c1 6 1 12 0 18z', barbatana: 'M22 18l5-6 4 7zM24 30l3 5 4-6z', corB: '#6f9fc0',
    extra: P('M12 25c9 5 23 5 31 0-9 8-25 8-31 0z', '#eef6fa', SEM) + L('M14 22h1M19 21h1M24 20.500h1M29 21h1', '#4f7fa3', 2.6) + L('M35 19c-2 3-2 7 0 10', '#4f7fa3'), olhoEm: [39, 23, 2] }),
  fish_tilapia: () => peixe('M10 26c4-12 13-16 21-15 8 1 14 8 14 14s-7 14-16 14c-8 0-15-4-19-13z', '#a7b79a', { cauda: 'M13 26L3 14c-1 8-1 16 0 24z', corB: '#7f9478',
    barbatana: 'M14 17l1-9 5 4 2-7 5 4 3-5 4 7v6zM22 36l2 8 8-6z', extra: L('M18 18v14M24 16v18M30 16v4', '#7f9478', 2.4) + L('M34 18c-2 4-2 9 0 13', '#66795f'), olhoEm: [38, 22], brilho: 'M27 14.500h4' }),
  fish_palhaco: () => peixe('M9 25c4-10 11-13 19-13 10 0 17 6 17 13s-7 13-17 13c-8 0-15-3-19-13z', '#ff8a3a', { cauda: 'M12 25c-3-7-10-10-10-3 0 2 1 2 1 3s-1 1-1 3c0 7 7 4 10-3z', barbatana: 'M19 14c1-8 8-8 14-1zM20 36c1 8 8 7 12 1z',
    extra: P('M29 12c5 6 5 20 0 26h5c5-7 5-19 0-26z', '#fff') + P('M15 16c4 5 4 13 0 18l5 2.500c4-6 4-17 0-23z', '#fff') + P('M23 24c4-3 6 4 1 5z', '#ff8a3a'), olhoEm: [40, 22] }),
  fish_baiacu: () => {
    let s = '';
    for (let i = 0; i < 12; i++) s += G(`rotate(${i * 30 + 15} 25 25)`, P('M21 10l4-8 4 8z', '#f0b93e'));
    return P('M11 25L2 18v14z', '#f0b93e') + s + O(25, 25, 16.5, '#ffd766') + P('M10 30c8 4 22 4 30 0-3 7-9 11-15 11s-12-4-15-11z', '#fff7e6', SEM) + D(18, 18, 2, '#d99a2e') + D(24, 14.5, 2, '#d99a2e') + D(16, 25, 1.6, '#d99a2e')
      + olho(29, 22, 2.6) + olho(38, 22, 2.2) + O(35, 28.5, 2.6, '#f28c94', 1.9) + P('M20 27c-5-1-7 5-2 7z', '#f0b93e');
  },
  fish_dourado: () => peixe('M13 24c5-7 12-10 19-9 7 0 12 4 14 10-3 5-9 9-16 9-7 0-13-4-17-10z', '#ffc531', { cauda: 'M16 24C10 20 6 9 2 7c1 7 2 12 5 17-3 5-4 10-5 17 4-2 8-13 14-17z', corB: '#f0952e',
    barbatana: 'M20 18c2-9 11-12 18-9l-4 8zM22 31c0 7 5 9 9 9l1-7z', extra: L('M20 23q2 2 0 4M25 20q2 2 0 4M25 27q2 2 0 4M30 23q2 2 0 4', '#d98a1f'), olhoEm: [39, 22.5], brilho: 'M24 18c3-1 5-1 8-1' })
    + P('M7 4l1 2.500L10.5 7.5 8 8.5 7 11 6 8.5 3.5 7.5 6 6.500z', '#fff', 'stroke-width="1" transform="translate(36 -1)"'),
  fish_polvo: () => P('M13 24c-1 6-9 5-9 11 0 4 5 4 6 1 1 3 0 8 5 8 4 0 4-4 4-7 1 3 1 7 5 7s4-4 5-7c0 3 0 7 4 7 5 0 4-5 5-8 1 3 6 3 6-1 0-6-8-5-9-11z', '#e0708f')
    + P('M9 19C9 9 15 4 24 4s15 5 15 15c0 7-4 13-15 13S9 26 9 19z', '#f088a4') + O(18, 21, 3.5, '#fff') + O(30, 21, 3.5, '#fff') + D(18.5, 21.5, 1.9) + D(29.5, 21.5, 1.9) + L('M22 27q2 2 4 0')
    + D(15, 38, 1.2, '#ffd0dc') + D(24, 38, 1.2, '#ffd0dc') + D(33, 38, 1.2, '#ffd0dc') + B('M14 14c1-3 3-5 6-6'),
  fish_lua: () => P('M17 14C15 9 13 4 9 2c-1 6 1 12 4 17zM17 34c-2 5-4 10-8 12-1-6 1-12 4-17z', '#7f93b5') + P('M12 11c-6 5-8 21 0 26 3 3 8 4 13 4 12 0 20-7 20-17S37 7 25 7c-5 0-10 1-13 4z', '#a9b9d6')
    + P('M12 11c-6 5-8 21 0 26-2-4 1-5 0-9-1-2 1-3 0-6-1-4 2-7 0-11z', '#7f93b5') + D(21, 15, 2.4, '#dfe7f5') + D(29, 33, 3, '#dfe7f5') + D(20, 32, 1.8, '#dfe7f5') + D(27, 14, 1.5, '#dfe7f5')
    + P('M22 23c-6-1-7 6-1 6z', '#7f93b5') + olho(36, 20, 2.8) + O(43, 26, 1.8, '#f28c94', 2.2),
  fish_tubarao: () => P('M12 25L2 11c0 7 1 11 3 15-2 3-3 6-3 11z', '#7d92a3') + P('M20 18c0-7 3-12 8-15 0 6 2 10 5 14z', '#7d92a3') + P('M9 25c8-9 27-13 37-2-1 9-9 14-17 13-8 0-15-4-20-11z', '#94a9b8')
    + P('M13 28c10 4 20 4 32-1-3 6-9 9-16 9-6 0-12-3-16-8z', '#f4f7f8', SEM) + P('M22 31c-1 6-4 9-8 11 5 1 12-1 15-8z', '#7d92a3') + L('M29 20v5M26 20v5', '#5f7686') + P('M34 28c4 1 8 0 11-2-2 4-7 6-11 2z', '#fff', 'stroke-width="1.5"') + olho(38, 21, 2),

  // bichos
  bicho_pato: () => P('M5 27c4 2 9 1 14-1 3-1 4-3 3-6h15c2 5 5 8 4 14-1 6-7 9-16 9S5 39 5 27z', '#fffdf6') + O(31, 14, 9.5, '#fffdf6') + P('M39 13c4 0 7 1 7 3s-4 4-8 3z', '#ffa33a') + P('M14 31c5-3 12-3 15 0-1 6-11 8-15 0z', '#e9e2d3') + olho(33, 12) + B('M25 11c1-2 2-3 4-3', 2) + D(31, 18, 2, '#f9b9b0', 1.4),
  bicho_borboleta: () => borboleta('#ffab45', '#ffe08a'),
  bicho_borboleta_azul: () => borboleta('#4f8fe8', '#a9dcf7'),
  bicho_caranguejo: () => L('M12 34l-7 5M14 38l-5 6M36 34l7 5M34 38l5 6', T, 3) + H('M12 27L8 20M36 27l4-7', '#ee6a4f', 2) + P('M9 21C2 20 1 10 7 6l1 6 5-5c4 5 3 13-4 14zM39 21c7-1 8-11 2-15l-1 6-5-5c-4 5-3 13 4 14z', '#ee6a4f')
    + L('M19 24v-6M29 24v-6') + O(24, 32, 15, '#ee6a4f', 10.5) + O(19, 16, 3.4, '#fff') + O(29, 16, 3.4, '#fff') + D(19, 16.5, 1.7) + D(29, 16.5, 1.7) + L('M20 34q4 4 8 0') + B('M13 29c1-2 3-3 5-4'),
  bicho_passarinho: () => L('M22 40v5M28 40v5', '#e08a2e', 2.6) + P('M12 29L2 33l2 5 12-1z', '#3f7fc4') + P('M9 27C9 14 16 6 26 6c9 0 15 6 15 14 0 13-5 21-16 21-10 0-16-6-16-14z', '#5fa8ea') + P('M39 16l8 4-8 4z', COR.sol)
    + P('M20 40c-3-9 6-16 18-13-2 9-7 15-18 13z', '#fff1d6', SEM) + P('M11 25c7-3 14 0 14 5-5 5-13 3-14-5z', '#3f7fc4') + olho(33, 17, 2.6) + D(29, 22, 2.2, '#f9a9a0', 1.5) + L('M24 6c0-3 2-4 4-4') + B('M17 14c1-2 3-3 5-4'),
  bicho_joaninha: () => L('M9 22l-5-3M8 30H3M10 37l-5 4M39 22l5-3M40 30h5M38 37l5 4', T, 2.6) + L('M20 9c0-4-3-6-6-6M28 9c0-4 3-6 6-6') + O(24, 13, 9, '#5a4640', 8) + O(24, 28, 16, '#ee4f45') + L('M24 13v31', T, 2.4)
    + D(16, 23, 3) + D(32, 23, 3) + D(14.5, 32, 2.6) + D(33.5, 32, 2.6) + D(20, 38, 2) + D(28, 38, 2) + D(20.5, 9.5, 1.7, '#fff') + D(27.5, 9.5, 1.7, '#fff') + B('M12 22c1-2 2-3 4-4', 2),
  bicho_libelula: () => G('translate(3 3) scale(.88) rotate(35 24 24)', O(12, 16, 12, '#c9eef5', 4), O(36, 16, 12, '#c9eef5', 4), O(13, 23, 11, '#e2f7fa', 3.6), O(35, 23, 11, '#e2f7fa', 3.6), R(21.8, 20, 4.4, 27, 2.2, '#3fae9c'), L('M22 28h4M22 34h4M22 40h4', T, 1.5), R(20, 11, 8, 13, 4, '#58c7ae'), O(20.5, 8, 4, '#ee6a4f'), O(27.5, 8, 4, '#ee6a4f'), B('M4 15h6', 1.6)),
  bicho_besouro: () => L('M11 24l-7-4M10 32H3M13 39l-6 5M37 24l7-4M38 32h7M35 39l6 5', T, 2.8) + P('M22 14l-1-7c-3 0-5-1-5-4 2 0 4-1 5-1h6c1 0 3 1 5 1 0 3-2 4-5 4l-1 7z', '#7a4f8f')
    + P('M12 20c2-7 7-9 12-9s10 2 12 9z', '#7a4f8f') + P('M9 30c0-7 1-10 3-11h24c2 1 3 4 3 11 0 9-7 15-15 15S9 39 9 30z', '#9a68b5') + L('M24 19v26M12 19h24') + olho(17, 16, 1.8) + olho(31, 16, 1.8) + B('M14 25c-1 3-1 6 0 9'),
  bicho_vagalume: () => D(24, 34, 14, '#fff3a0', 13) + L('M22 9c0-4-3-5-6-6M26 9c0-4 3-5 6-6') + P('M14 25h20c1 12-3 19-10 19s-11-7-10-19z', '#ffe23f') + L('M15 32h18M17 38h14', '#e0ab1f') + P('M22 17C12 14 4 20 5 30c8 2 15-2 17-11zM26 17c10-3 18 3 17 13-8 2-15-2-17-11z', '#6b5a78')
    + O(24, 18, 7, '#7d6a8c') + O(24, 11, 7, '#e2705a', 5.5) + D(21, 11, 1.7) + D(27, 11, 1.7) + L('M4 36l-2 1M44 36l2 1M8 42l-2 2M40 42l2 2', '#ffcf3f', 2.6),
  bicho_sapo: () => P('M8 34c-6 1-6 9-1 9h9zM40 34c6 1 6 9 1 9h-9z', COR.folhaE) + P('M4 27C4 16 12 12 24 12s20 4 20 15c0 10-8 16-20 16S4 37 4 27z', COR.folha) + O(13, 12, 7, COR.folha) + O(35, 12, 7, COR.folha) + O(13, 12, 4, '#fff') + O(35, 12, 4, '#fff') + D(13.5, 12.5, 2.2) + D(34.5, 12.5, 2.2)
    + P('M13 36c4-4 18-4 22 0-3 5-19 5-22 0z', '#e4f3b4', SEM) + L('M11 26c7 6 19 6 26 0') + D(10, 30, 2.4, '#f9a9a0', 1.6) + D(38, 30, 2.4, '#f9a9a0', 1.6) + D(22, 20, 0.9) + D(26, 20, 0.9),
  bicho_caracol: () => L('M37 22l-2-9M41 22l3-8') + D(35, 12, 2.2) + D(44, 13, 2.2) + P('M3 41c5-1 8-5 14-6l14 0c2-4 1-14 8-14 6 0 7 6 5 12-2 7-6 10-12 10H6c-2 0-4-1-3-2z', '#ffd9a8')
    + O(20, 25, 14.5, '#e58a63') + L('M20 25c0-3 5-3 5 1 0 6-10 6-10-1 0-9 15-9 15 1 0 7-5 10-10 10', '#8f4a35', 2.6) + D(41, 27, 1.6) + L('M38 32q2 2 4 0', T, 1.6) + B('M10 21c1-3 3-5 6-6'),
  bicho_abelha: () => P('M8 27l-7 2 7 3z', T) + O(18, 13, 7, '#e2f5fb', 10, 'transform="rotate(-25 18 13)"') + O(29, 12, 7, '#e2f5fb', 10, 'transform="rotate(18 29 12)"') + O(25, 29, 18, '#ffcf3f', 13.5)
    + P('M14 18.500c-3 5-3 16 0 21l5 2c-3-7-3-18 0-25zM24 15.500c-3 7-3 20 0 27h6c-3-7-3-20 0-26.500z', '#5a4640', 'stroke-width="1"') + O(25, 29, 18, 'none', 13.5) + olho(37, 26, 2.4) + L('M35 32q2 2 4 0', T, 1.8) + L('M36 17c0-4 2-6 5-7M40 19c1-3 3-4 6-4') + D(33.5, 30, 2, '#f79a80', 1.4),

  // ferramentas
  tool_hand: () => P('M15 45V34C10 31 5 26 3 22c-1-4 4-6 7-3l5 5V13C15 6 20 3 26 3s13 3 13 11v14c0 4-2 6-4 8v9z', COR.pele) + L('M15 24c2 2 3 4 3 7') + R(12, 37, 26, 8, 3, '#e2705a') + B('M21 10c1-2 2-3 5-3'),
  tool_shovel: () => G('rotate(40 24 24)', H('M24 6v23', COR.madeira, 3.6), H('M18 3h12', '#e2705a', 3.6), P('M14 27h20v9c0 6-5 10-10 13-5-3-10-7-10-13z', '#b9c9d2'), L('M24 31v9', '#8fa4b0'), B('M18 31v6')),
  tool_can: () => H('M12 21C4 18 1 32 13 35', '#4f9fc9', 2.6) + P('M34 31l8-15 4 2-8 21h-5z', '#63b8dd') + P('M38 14l3-4 7 4-1 5z', COR.sol, 'transform="translate(-1 0)"') + P('M11 19h24l2 21c0 2-1 4-4 4H13c-3 0-4-2-4-4z', '#63b8dd') + L('M14 19c0-13 18-13 18 0', T, 6) + L('M14 19c0-13 18-13 18 0', '#4f9fc9', 2.6) + R(10, 18, 26, 5, 2.5, '#8fd3ee') + flor(23, 33, 4, '#fff') + B('M14 28l-1 9', 2),
  tool_net: () => H('M24 27L7 43', COR.madeira, 3.6) + P('M22 12c-5 9-1 17 6 21 6 3 14 6 16 11 3-9 3-20-1-29z', '#f3fbfd') + L('M27 17l14 21M34 14l9 18M23 21l12 4 9 3M27 30l9-5 7-9', '#a9c9d4', 1.5) + G('rotate(-12 32 14)', O(32, 14, 12, 'none', 8, 'stroke-width="5.6"'), O(32, 14, 12, 'none', 8, 'stroke="#ee6a5a" stroke-width="2.4"')),
  tool_rod: () => L('M40 5c4 8 3 16 2 24', '#8aa0ab', 1.8) + H('M6 43L40 5', COR.madeira, 2.4) + H('M6 43l10-11', '#6b5148', 3.6) + O(21, 32, 5, '#9fb4c0') + D(21, 32, 1.6) + P('M36 34a6 6 0 0 1 12 0z', '#ee5a4f', 'transform="translate(-1 0)"') + P('M36 34a6 6 0 0 0 12 0z', '#fff', 'transform="translate(-1 0)"') + L('M41 28v-2'),

  // interface
  ui_raise: () => bloco(2) + seta('M24 19V6M17 12l7-7 7 7', COR.sol),
  ui_lower: () => bloco(2) + seta('M24 4v13M17 11l7 7 7-7', '#ff8f6b'),
  ui_floor: () => P('M24 6l21 13-21 13L3 19z', '#f4e7cf') + P('M24 6l10.5 6.500L24 19l-10.5-6.500z', '#d98a6a') + P('M24 19l10.5 6.500L24 32l-10.5-6.500z', '#d98a6a') + P('M3 19l21 13v10L3 29z', '#c08e58') + P('M45 19L24 32v10l21-13z', '#a5764c'),
  ui_bag: () => L('M12 20C12 2 36 2 36 20', T, 6) + L('M12 20C12 2 36 2 36 20', '#c4814f', 2.6) + R(5, 16, 38, 28, 8, '#e0a062') + P('M5 24c0-5 3-8 8-8h22c5 0 8 3 8 8-1 6-9 9-19 9S6 30 5 24z', '#c4814f') + R(20, 28, 8, 9, 3, COR.sol) + B('M11 22c1-2 2-2 4-2'),
  ui_edit: () => G('rotate(45 24 24)', R(18, 0, 12, 9, 3, '#f79ab8'), R(18, 7, 12, 5, 0, '#b9c9d2'), R(18, 12, 12, 23, 0, COR.sol), P('M18 35h12l-6 12z', COR.pele), P('M22 43h4l-2 4z', T), L('M24 14v19', '#e0a52e'), B('M21 15v13', 2)),
  ui_rotate: () => seta('M37 32A15 15 0 1 1 38 17', '#59c9d6') + P('M43 7l1 15-14-4z', '#59c9d6'),
  ui_check: () => seta('M8 25l11 11L40 12', '#7cc65a').replace('stroke-width="8"', 'stroke-width="11"').replace('stroke-width="4.4"', 'stroke-width="7"'),
  ui_close: () => H('M11 11l26 26M37 11L11 37', '#ee6a5a', 7),
  ui_reset: () => seta('M11 32A15 15 0 1 0 10 17', COR.sol) + P('M5 7L4 22l14-4z', COR.sol) + P('M17 25l8-7 8 7v8H17z', '#fff'),
  ui_sound: () => altoFalante + L('M31 18c3 4 3 8 0 12M37 13c6 7 6 15 0 22', T, 3.6),
  ui_mute: () => altoFalante + H('M32 18l11 12M43 18L32 30', '#ee6a5a', 2.6),
  ui_book: () => P('M4 11c7-3 14-3 20 1 6-4 13-4 20-1v29c-7-3-14-3-20 1-6-4-13-4-20-1z', '#e2705a') + P('M8 9c6-2 11-1 16 3v25c-5-3-10-4-16-2zM40 9c-6-2-11-1-16 3v25c5-3 10-4 16-2z', '#fff7e6') + L('M12 17c3-.5 5 0 8 1.500M12 23c3-.5 5 0 8 1.500M12 29c3-.5 5 0 8 1.5', '#cdbca2') + G('translate(32 22)', P('M0 7c-9-5-6-11-2-10l2 2 2-2c4-1 7 5-2 10z', '#f77f9f')),
  ui_star: () => P('M24 4l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 19l14-2z', COR.sol) + B('M21 17l2-5'),
  ui_empty: () => R(8, 8, 32, 32, 9, 'none', 'stroke="#bfae97" stroke-dasharray="5 5" opacity=".7"'),
};

/** Reserva para ids sem desenho: um pacotinho. */
const PACOTE = () => R(6, 18, 36, 26, 4, COR.madeira) + R(4, 12, 40, 10, 3, '#e8bd88') + P('M20 12h8v32h-8z', '#ee6a5a') + P('M24 12c-3-9-13-9-12-3 1 4 8 4 12 3 4 1 11 1 12-3 1-6-9-6-12 3z', '#ee6a5a') + B('M10 26v9');

// ---------------------------------------------------------------- API
const envelope = (corpo, px) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 48 48" fill="none" stroke="${T}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corpo}</svg>`;
const corpos = new Map();
function corpo(id) {
  if (!corpos.has(id)) corpos.set(id, (Object.hasOwn(DESENHOS, id) ? DESENHOS[id] : PACOTE)());
  return corpos.get(id);
}

/** Ícone como texto SVG, para pôr dentro da página. */
export const icon = (id, px = 40) => envelope(corpo(id), px);

const urls = new Map();
/** Ícone como data URL de 128 px (serve para <img> e para textura). */
export function iconURL(id) {
  if (!urls.has(id)) urls.set(id, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(icon(id, 128))}`);
  return urls.get(id);
}

/** Ids com desenho próprio (para testes). */
export const ICON_IDS = Object.keys(DESENHOS);

// ---------------------------------------------------------------- PISOS
const tufos = (c) => L('M11 17l2-4 2 4M29 15l2-4 2 4M19 29l2-4 2 4M33 34l2-4 2 4M9 37l2-4 2 4', c, 2.2);
const pintas = (c) => [[13, 14], [27, 11], [36, 21], [19, 25], [31, 33], [12, 35], [23, 38]].map(([x, y], i) => D(x, y, i % 2 ? 1.3 : 1.9, c)).join('');
const PADRAO = {
  areia: ([, b]) => pintas('#cfb274') + L('M12 21q4-3 8 0M26 28q4-3 8 0', b, 2.4),
  caminho: () => pintas('#a98758'),
  grama_florida: ([, b]) => tufos(b) + [[14, 24, '#fff'], [34, 24, '#f79ab8'], [25, 12, '#ffe58a'], [25, 36, '#fff']].map(([x, y, c]) => D(x - 2.4, y, 2.2, c) + D(x + 2.4, y, 2.2, c) + D(x, y - 2.4, 2.2, c) + D(x, y + 2.4, 2.2, c) + D(x, y, 1.6, '#f0a92e')).join(''),
  pedra: ([, b]) => [[8, 8, 15, 12], [26, 8, 14, 16], [8, 23, 15, 17], [26, 27, 14, 13]].map(([x, y, w, h]) => R(x, y, w, h, 4, b, SEM)).join('') + B('M11 11h5M29 11h4M11 26h5M29 30h4', 1.8),
  tijolo: () => L('M5 16h38M5 27h38M5 37h38M18 5v11M33 5v11M11 16v11M26 16v11M39 16v11M18 27v10M33 27v10', '#f3d3bf', 2),
  madeira: ([, b]) => L('M5 14.500h38M5 24h38M5 33.500h38M28 5v9M16 15v9M33 24.500v9M20 34v9', '#93663a', 1.8) + L('M10 10h9M22 19h8M10 29h10M26 38h9', b, 1.8),
  lajota: ([, b]) => P('M5 24h19V5H12a7 7 0 0 0-7 7zM43 24H24v19h12a7 7 0 0 0 7-7z', b, SEM) + L('M24 5v38M5 24h38', '#b9b3a4', 1.8),
  terra: ([, b]) => L('M9 15q5-4 10 0t10 0 10 0M9 26q5-4 10 0t10 0 10 0M9 37q5-4 10 0t10 0 10 0', '#6f4a2c', 2.4) + D(16, 20, 1.4, b) + D(31, 31, 1.4, b),
};
/** Amostra do piso k (índice em KINDS). */
export function kindIcon(k, px = 40) {
  const d = KINDS[k];
  if (!d) return icon('ui_empty', px);
  const desenho = PADRAO[d.id]?.(d.cor) ?? tufos(d.cor[1]);
  return envelope(R(5, 5, 38, 38, 7, d.cor[0], SEM) + desenho + R(5, 5, 38, 38, 7, 'none'), px);
}
