// Construções da Ilha do Recomeço, para a plaquinha da obra (obra_<tipo>), e os terrenos com estacas (lote_*).
// As cores e os sinais são os dos modelos 3D. Casa de vizinho com dono traz o rosto dele.
import { B, COR, D, DESENHOS, F, G, L, O, R, V, bochecha, bri, elip, escala, escuro, espelho, estrelinha, folha, fundo, mini, n1, nuvem, olho, par, repete, roda, sombra, tubo } from './pincel.js';
import { flor } from './flores.js';

// ---------------------------------------------------------------- PEÇAS
const PAREDE = '#fff0d2', PEDRA = '#c9c2b4';
/** Escamas de telha: fileiras de meias-luas. */
const telhas = (c, y0 = 4, n = 6) => L(Array.from({ length: n }, (_, j) => `M${-4 + (j % 2) * 4} ${y0 + j * 6}${'q4 4.5 8 0'.repeat(9)}`).join(''), fundo(c), 1.5, 0.6);
const pe = (x = 9, w = 46) => R(x, 55, w, 5, 2, PEDRA, { b: 0.4, w: 1.7, dentro: L(`M${x + 9} 54v7M${x + 19} 54v7M${x + 28} 54v7M${x + 38} 54v7`, '#8d8792', 1.1, 0.7) });
const janela = (x, y, w = 9, h = 9.5, c = '#fff8e8') => R(x, y, w, h, 2, '#8fe0f5', { w: 1.7, b: 0.4, dentro: L(`M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}`, c, 1.5) });
const floreira = (x, y, w = 11) => R(x, y, w, 3.6, 1.2, '#b8703c', { w: 1.3, b: 0.2 }) + D(x + 2.3, y - 0.4, 1.8, '#ff6f91') + D(x + w / 2, y - 0.8, 1.8, '#ffc53a') + D(x + w - 2.3, y - 0.4, 1.8, '#ff6f91');
/** Porta em arco; (x) é o meio, o pé fica em y = 59. */
const porta = (x, c, w = 13, h = 20, aro = '') => { const d = (q) => `M${n1(x - w / 2 - q)} 59V${n1(59 - h + w / 2)}a${n1(w / 2 + q)} ${n1(w / 2 + q)} 0 0 1 ${n1(w + q * 2)} 0V59z`; return (aro ? V(d(2.6), aro, { b: 0.4, tipo: 'plano', w: 1.7 }) : '') + V(d(0), c, { b: 0.5, tipo: 'plano', w: 1.7, dentro: L(`M${x} ${59 - h}v${h}`, fundo(c), 1.2, 0.7) }) + D(x + w * 0.27, 51, 1.4, '#ffd84f'); };
/** Telhado abaulado visto de frente (casa, farmacinha, celeiro). */
const arco = (c, y = 0) => G(`translate(0 ${y})`, V('M2 35C4 14 16 4.5 32 4.5S60 14 62 35c.2 2.7-1.3 4-3.6 4h-3.8c-2 0-3-1.1-3.4-3C49.5 25.5 42.5 19.5 32 19.5S14.5 25.5 12.8 36c-.4 1.9-1.4 3-3.4 3H5.6C3.3 39 1.8 37.7 2 35z', c, { dentro: telhas(c) + nuvem(20, 10, 16, '#ffffff', 7, 0.35) }));
/** Telhado de duas águas visto de frente. */
const aguas = (c) => V('M27.5 5c3-2.3 6-2.3 9 0L61 28.5c2.3 2.2 2.4 5 .3 7.2l-1.8 1.8c-2 1.9-4.5 1.9-6.5.1L32 19.5 11 37.6c-2 1.8-4.5 1.8-6.5-.1l-1.8-1.8C.6 33.5.7 30.7 3 28.5z', c, { dentro: telhas(c) + nuvem(20, 14, 14, '#ffffff', 7, 0.35) });
const chamine = (x, y) => R(x, y, 8, 14, 1.5, '#c9785a', { b: 0.5, w: 1.7, dentro: L(`M${x} ${y + 5}h8M${x} ${y + 9.5}h8`, '#7d3c30', 1, 0.7) }) + R(x - 1.3, y - 2, 10.6, 4.2, 1.3, '#e09a78', { b: 0.3, w: 1.7 });
/** Toldo listrado de barra recortada: n faixas de largura w/n. */
function toldo(x, y, w, h, c, n = 6, abre = 3) {
  const f = w / n; let d = `M${x + abre} ${y}h${w - abre * 2}L${x + w} ${n1(y + h)}`, faixas = '';
  for (let i = n - 1; i >= 0; i--) d += `a${n1(f / 2)} ${n1(f * 0.52)} 0 0 1 ${n1(-f)} 0`;
  for (let i = 0; i < n; i += 2) { const t = (w - abre * 2) / n; faixas += F(`M${n1(x + abre + i * t)} ${y}h${n1(t)}L${n1(x + (i + 1) * f)} ${n1(y + h)}v8h${n1(-f)}v-8z`, c); }
  return nuvem(x + w / 2, y + h + 5, w * 0.5, '#4a2440', 4, 0.4) + V(`${d}z`, '#fffaf0', { b: 0.6, tipo: 'plano', dentro: faixas + L(`M${x} ${y + 1.5}h${w}`, '#fff', 1.5, 0.6), linha: escuro(c) });
}
/** Placa redonda da loja. */
const placa = (x, y, r, aro, dentro, papel = '#fffaf0') => O(x, y, r, aro, r, { b: 0.5, w: 1.7 }) + O(x, y, r * 0.74, papel, r * 0.74, { b: 0.2, w: 0 }) + dentro;
const cruz = (x, y, r, c) => L(`M${x - r} ${y}h${r * 2}M${x} ${y - r}v${r * 2}`, c, r * 0.9);
const barraca = (c, balcao, sinal, em_cima) => R(8, 26, 4.5, 33, 1.5, '#a86c40', { b: 0.4 }) + R(51.5, 26, 4.5, 33, 1.5, '#a86c40', { b: 0.4 }) + F('M12 28h40v16H12z', '#6b3f30', 0.85) + em_cima
  + R(6, 43, 52, 16.5, 3, balcao, { tipo: 'plano', dentro: L('M16.5 47v13M27 47v13M37 47v13M47.5 47v13', fundo(balcao), 1.3, 0.6) }) + R(3.5, 40, 57, 6, 2.5, '#e3a964', { b: 0.5 }) + toldo(2, 9, 60, 17, c, 7, 5) + sinal;

// ---------------------------------------------------------------- CONSTRUÇÕES
const azul = '#4583c4', mostarda = '#eda32f', roxo = '#a45fc4';
const casaAzul = () => chamine(44, 7) + V('M11 58V32L32 13l21 19v26z', PAREDE, { tipo: 'plano', b: 0.7, dentro: L('M10 38h44M24 38l8-20 8 20', '#8a5638', 2.4) }) + O(32, 28.5, 4, '#8fe0f5', 4, { b: 0.3, w: 1.7 }) + pe() + porta(23, '#eeb03a', 13, 18.5, PEDRA) + janela(38, 42, 10, 9) + floreira(37.5, 51.5) + aguas(azul);
const casaMostarda = () => chamine(45, 3) + R(10, 32, 44, 27, 2, '#d9efdc', { b: 0.7, dentro: L('M10 42h44M10 47h44M10 52h44', '#9ac4a8', 1.1, 0.7) }) + pe() + porta(40, '#c8503f', 13, 18.5, '#fff6e2') + janela(17, 41, 10, 9.5) + R(13.5, 40.5, 3.5, 10.5, 0.8, '#3f9f7c', { b: 0.2, w: 1.3 }) + R(27, 40.5, 3.5, 10.5, 0.8, '#3f9f7c', { b: 0.2, w: 1.3 }) + floreira(16.5, 51.5)
  + V('M14 9.5h36c2.6 0 4.4 1 5.5 3.3L62 31c1.2 3-.6 5.5-3.5 5.5h-53C2.6 36.5.8 34 2 31l6.5-18.2C9.6 10.5 11.4 9.5 14 9.5z', mostarda, { dentro: telhas(mostarda, 10, 5) }) + V('M15.5 32V23l8-6.5 8 6.5v9z', '#fffaf0', { b: 0.4, tipo: 'plano', w: 1.7 }) + O(23.5, 26, 3.2, '#8fe0f5', 3.5, { b: 0.3, w: 1.5 }) + V('M22 12.5c1-.9 2-.9 3 0l9.5 8c1.5 1.6.3 3.7-1.7 3.2L23.5 17l-9.3 6.7c-2 .5-3.2-1.6-1.7-3.2z', mostarda, { b: 0.5, w: 1.7 });
const casaCogumelo = () => V('M13 32h38l2.5 27h-43z', PAREDE, { tipo: 'plano', b: 0.7 }) + pe(9.5, 45) + porta(24, '#2f9d8c', 13, 19, PEDRA) + janela(38, 42, 10, 9) + floreira(37.5, 51.5)
  + R(44, 1.5, 6, 9, 1.5, '#e8d8c0', { b: 0.4, w: 1.7 }) + V('M41.5 3.5c1-3.5 10-3.5 11 0z', '#7a3f9a', { b: 0.3, w: 1.7 }) + V('M2.5 34C1 14 15 4 32 4s31 10 29.5 30c-.2 3-2 4.5-5 5-15 2.5-34 2.5-49 0-3-.5-4.8-2-5-5z', roxo, { dentro: nuvem(18, 13, 17, '#ffd0ff', 10, 0.5) + [[32, 16, 6.5, 5.5], [15, 22, 4.5, 5], [49, 21, 4.5, 5], [23, 32, 3.5, 2.8], [42, 32, 3.8, 2.8], [22, 9, 3, 2], [43, 9, 2.6, 1.8], [57, 32, 2, 3], [7, 33, 2, 2.5]].map(([x, y, a, b]) => D(x + 0.6, y + 1, a, '#6d3590', b, 0.6) + D(x, y, a, '#fffaf0', b)).join('') });

Object.assign(DESENHOS, {
  obra_house: () => chamine(42, 3) + V('M11 58V35C12.5 22 21 16 32 16s19.5 6 21 19v23z', PAREDE, { tipo: 'plano', b: 0.7, dentro: L('M10 38.5h44', '#a86c40', 2.6) }) + O(32, 27.5, 4.3, '#8fe0f5', 4.3, { b: 0.3, w: 1.7, dentro: L('M32 22v11M27 27.5h10', '#fff8e8', 1.3) }) + pe() + porta(32, '#a8623c', 13, 18.5, PEDRA)
    + [14, 42.5].map((x) => janela(x, 42, 8, 8.5) + floreira(x - 1, 51, 10)).join('') + arco('#e8503f'),

  obra_townhall: () => L('M50 21V8', '#7a5238', 2.3) + V('M50 7.5l9 3-9 3.5z', '#f0503f', { b: 0.3, w: 1.5 }) + R(7, 34, 50, 24, 1.5, PAREDE, { b: 0.7 }) + [11, 45].map((x) => janela(x, 41, 8, 10)).join('')
    + V('M11 21h42l8 11c1.5 2.5.5 4.5-2 4.5H5c-2.5 0-3.5-2-2-4.5z', azul, { dentro: telhas(azul, 20, 4) }) + R(24.5, 11, 15, 15, 1, PAREDE, { b: 0.5 }) + O(32, 18, 4.7, '#fffaf0', 4.7, { b: 0.2, w: 2, linha: '#a86c40' }) + L('M32 15.5V18l2 1.3', '#43313a', 1.4) + V('M32 1c.8 0 1.3.4 1.8 1.2L43 12c1 1.4.3 2.8-1.4 2.8H22.4c-1.7 0-2.4-1.4-1.4-2.8l9.2-9.8C30.7 1.4 31.2 1 32 1z', azul, { b: 0.7 })
    + V('M32 28.5 49 38.5c1.3 1 .8 2.5-.8 2.5H15.8c-1.6 0-2.1-1.5-.8-2.5z', '#fff8e8', { b: 0.6, tipo: 'plano' }) + O(32, 36.5, 2.6, '#59c0a0', 2.6, { b: 0.2, w: 1.3 }) + F('M18 41h28v16H18z', '#d9c0a0') + porta(32, '#a04a38', 11, 15.5) + [18, 24, 37.5, 43.5].map((x) => R(x - 1.5, 40.5, 5, 16, 1, '#fffaf0', { b: 0.4, w: 1.5 })).join('') + R(12, 55.5, 40, 4.5, 1.5, PEDRA, { b: 0.4, w: 1.7 }),

  obra_florist: () => V('M11 58V32L32 13l21 19v26z', '#fff6ec', { tipo: 'plano', b: 0.7 }) + pe() + porta(32, '#8a55c0', 13, 19) + janela(13, 42, 9, 9) + janela(42, 42, 9, 9) + aguas('#f0689c') + placa(32, 23.5, 7, '#d9447c', flor(32, 23.5, 5, '#ff86b0', { w: 1.1, liso: true })) + toldo(6, 32, 52, 7, '#f77aa8', 7, 2)
    + [[14, 56, '#ffc53a'], [20, 57.5, '#ff6f91'], [45, 57.5, '#a676e6'], [51, 56, '#ff6f91']].map(([x, y, c]) => D(x, y + 2.5, 4.3, '#3f9a4a', 2.6) + flor(x, y - 1, 4, c, { w: 1.2, liso: true })).join(''),

  obra_pharmacy: () => V('M11 58V35C12.5 22 21 16 32 16s19.5 6 21 19v23z', '#fbfaf2', { tipo: 'plano', b: 0.7 }) + pe() + porta(32, '#2f9d80', 13, 19) + janela(13, 42, 9, 9) + janela(42, 42, 9, 9) + arco('#3fae86') + placa(32, 26, 8, '#2f9d72', cruz(32, 26, 3.7, '#2fa86c')) + toldo(6, 34, 52, 6.5, '#4fc08f', 7, 2)
    + [15, 49].map((x) => R(x - 2.5, 55, 5, 4.5, 1, '#d97248', { b: 0.3, w: 1.3 }) + O(x, 52, 4, '#4fa84c', 4, { b: 0.4, w: 1.5, tipo: 'bola' })).join(''),

  obra_grocer: () => V('M13 12h38l7 16H6z', '#58b04a', { dentro: telhas('#58b04a', 12, 3) }) + R(8, 30, 48, 28, 2, PAREDE, { b: 0.7 }) + pe() + V('M4.5 35V24c0-2 1.5-3.5 3.5-3.5h6C19 20.5 20 8 32 8s13 12.5 18 12.5h6c2 0 3.5 1.5 3.5 3.5v11z', '#fff3da', { b: 0.7, linha: escuro('#ee8f35') }) + L('M7 33.5V24.5c0-1 .5-1.5 1.5-1.5H14C21 23 21.5 10.5 32 10.5S43 23 50 23h5.5c1 0 1.5.5 1.5 1.5v9', '#f59a3a', 3)
    + mini('fruit', 23.5, 13, 0.27) + porta(32, '#3f9a4a', 12, 18.5) + toldo(4, 32.5, 56, 7, '#ff9040', 7, 2) + [[8, ['#ff9324', '#ffc53a', '#ff9324']], [40, ['#e8483f', '#8fc93e', '#e8483f']]].map(([x, cs]) => cs.map((c, i) => O(x + 3.5 + i * 4.7, 50, 3, c, 3, { b: 0.35, w: 1.4, tipo: 'bola' })).join('') + R(x - 1, 51, 18, 8.5, 1.5, '#c07a42', { b: 0.4, w: 1.7, dentro: L(`M${x - 1} 55h18`, '#7a4a26', 1.3, 0.7) })).join(''),

  obra_stall_fish: () => barraca('#3f94cc', '#4a9ccc', placa(32, 17, 9, '#a86c40', escala(0.8, 32.5, 17, () => V('M-5 0-10-4.5v9z', '#ff8a3c', { w: 1.3, b: 0.3 }) + V('M-6 0c3.5-6.5 11-6.5 15 0-4 6.5-11.5 6.5-15 0z', '#ff9a45', { w: 1.3, b: 0.4 }) + D(5, -1, 1.2)), '#c5ecfa'), [[18, '#8fd0f5'], [32, '#ffb0a0'], [46, '#8fd0f5']].map(([x, c]) => V(`M${x - 6} 38.5c3-5 8-5 11-1l3-2.5v7l-3-2.5c-3 3-8 3-11-1z`, c, { b: 0.35, w: 1.4 }) + D(x - 2.5, 37.7, 0.9)).join('')),

  obra_stall_food: () => barraca('#f0603a', '#c8483a', placa(32, 17, 9, '#a86c40', V('M26 16.5c0-7 12-7 12 0z', '#eda04a', { b: 0.4, w: 1.3 }) + L('M26 18.7h12', '#4f9a3a', 2) + R(26, 19.5, 12, 3.5, 1.5, '#b5653a', { b: 0.2, w: 1.2 })), [[18, 0], [46, 0]].map(([x]) => V(`M${x - 6} 37c0-7 12-7 12 0z`, '#eda04a', { b: 0.4, w: 1.5 }) + L(`M${x - 6} 38h12`, '#6abf45', 2.2) + D(x - 2, 33.5, 0.7, '#fff3c0') + D(x + 1.5, 33, 0.7, '#fff3c0')).join('') + V('M28 29h8l-1 11.5h-6z', '#ffcf45', { b: 0.4, w: 1.5, tipo: 'plano' }) + L('M32.5 29l1.5-3.5', '#f0503f', 1.7)),

  obra_cottage_a: casaAzul, obra_cottage_b: casaMostarda, obra_cottage_c: casaCogumelo,

  obra_fountain: () => D(32, 55, 28, '#8d8792', 6) + V('M4 45c0-6 13-9.5 28-9.5S60 39 60 45v7c0 5.5-13 8.5-28 8.5S4 57.5 4 52z', '#d9d0c0', { dentro: L('M12 50v9M22 52v9M32 53v9M42 52v9M52 50v9', '#8d8792', 1.5, 0.7) }) + O(32, 44.5, 24.5, '#59c9e4', 6.3, { b: 0.4, w: 1.7, dentro: L('M14 44q5 3 10 1M40 47q5 1 9-2M27 48q5 1.5 10 0', '#e4fbff', 1.5, 0.9) })
    + L('M21 26c-5 2-8 8-8.5 16M43 26c5 2 8 8 8.5 16M26 24c-3 5-4.5 12-4.5 21M38 24c3 5 4.5 12 4.5 21', '#3a9cc8', 4) + L('M21 26c-5 2-8 8-8.5 16M43 26c5 2 8 8 8.5 16M26 24c-3 5-4.5 12-4.5 21M38 24c3 5 4.5 12 4.5 21', '#c9f4ff', 2.2)
    + V('M28.5 24h7l1.5 19h-10z', '#d9d0c0', { b: 0.5, tipo: 'plano' }) + V('M15 22.5h34c0 6-8 8.5-17 8.5s-17-2.5-17-8.5z', '#e4dccb', { b: 0.6 }) + O(32, 22.5, 17, '#6fd4ec', 3.6, { b: 0.3, w: 1.7 }) + V('M29.5 11h5l1 11h-7z', '#d9d0c0', { b: 0.4, tipo: 'plano' }) + L('M32 9.5c-5-4-9 0-9.5 9M32 9.5c5-4 9 0 9.5 9', '#3a9cc8', 3.8) + L('M32 9.5c-5-4-9 0-9.5 9M32 9.5c5-4 9 0 9.5 9', '#d9f8ff', 2) + O(32, 7, 4, '#ffc53a', 4, { b: 0.4, tipo: 'bola', w: 1.7 }),

  obra_celeiro: () => V('M10 58V35C12 22 21 14.5 32 14.5S52 22 54 35v23z', '#cf4030', { tipo: 'plano', b: 0.7, dentro: L('M17 20v40M24.5 16v44M39.5 16v44M47 20v40', '#8f2028', 1.4, 0.6) + L('M8 38.5h48', '#fff3dc', 3) }) + V('M26 34v-6c0-7 12-7 12 0v6z', '#fff3dc', { b: 0.3, w: 1.7 }) + V('M28.5 33.5v-5c0-4 7-4 7 0v5z', '#8a5230', { b: 0.2, w: 0 }) + D(32, 33, 3.5, '#ffcf5a', 1.8)
    + R(17, 41.5, 30, 17.5, 1, '#fff6e2', { b: 0.5, dentro: F('M20 44.5h10.5V57H20zM33.5 44.5H44V57H33.5z', '#c8392e') + L('M20 44.5 30.5 57M30.5 44.5 20 57M33.5 44.5 44 57M44 44.5 33.5 57', '#fff6e2', 2.2) + L('M32 41v19', '#8d6a5c', 1.3) }) + arco('#8f5a40') + V('M26.5 3.5C29 5 31 3 33 .3c1 1.3 2.5 1.7 4.5 1.2C37 5 34.5 7 31.5 7s-4.5-1.5-5-3.5z', '#ffc53a', { b: 0.3, w: 1.3 }),

  obra_porto: () => V('M1 50c4-3 7-3 10.5 0s7 3 10.5 0 7-3 10.5 0 7 3 10.5 0 7-3 10.5 0 6 2 9.5 0v5c-3 5-14 7-31 7S4 60 1 55z', '#3fbfe6', { b: 0.6, tipo: 'plano', dentro: L('M4 57q5-3 10 0t10 0 10 0 10 0 10 0', '#d9f8ff', 1.5, 0.9) }) + [8, 25, 42, 56].map((x) => R(x - 2.5, 45, 5, 12, 1.5, '#8a5638', { b: 0.3, w: 1.7 })).join('')
    + L('M44 18.5q7 5 13.5 1', '#8a5638', 1.5) + [[47, 20, '#f0503f'], [51, 21, '#ffc53a'], [54.5, 20.5, '#3fae86']].map(([x, y, c]) => F(`M${x} ${y}h3.6l-1.8 4.5z`, c)).join('') + R(55, 13, 4.5, 33, 1.5, '#a86c40', { b: 0.4 })
    + V('M9 45V24L25 10l16 14v21z', '#5aa9b8', { tipo: 'plano', b: 0.6, dentro: L('M15 14v32M21 10v36M29 10v36M35 14v32', '#2f7080', 1.2, 0.6) }) + R(12.5, 29, 10, 16, 1.2, '#d98a45', { b: 0.4, w: 1.7 }) + D(20, 37.5, 1.2, '#5f3420') + janela(27, 32, 10.5, 7.5) + toldo(25.5, 27, 14, 4.5, '#f0503f', 4, 1)
    + V('M22.5 4.5c1.8-1.5 3.8-1.5 5.5 0L46.5 21c2.5 2.8-.2 7-4 5L25.2 12.5 8 26c-3.8 2-6.5-2.2-4-5z', '#c98548', { b: 0.7, dentro: telhas('#c98548', 5, 4) }) + O(25.2, 21.5, 5, '#fffaf0', 5, { b: 0.3, w: 1.5 }) + L('M25.2 18.3v6.4M22.2 22q.5 3 3 3t3-3M23.7 19.8h3', '#2f6fa8', 1.5) + R(2, 43.5, 60, 6, 2.5, '#e3a964', { b: 0.5, dentro: L('M12 43v7M22 43v7M32 43v7M42 43v7M52 43v7', '#8a5228', 1.2, 0.6) }) + R(46, 35.5, 7.5, 8.5, 1.8, '#a86c40', { b: 0.4, w: 1.6, dentro: L('M45 38.5h9M45 41.5h9', '#5f7a90', 1.3) }),
});

// ---------------------------------------------------------------- ROSTOS (só a cabecinha, em volta de (0,0), raio 12)
const cara = (c, dentro = '') => V('M0-11.5c8 0 13 5 13 12S7.5 12 0 12-13 7.5-13 .5-8-11.5 0-11.5z', c, { b: 0.7, tipo: 'bola', w: 1.9, tinta: false, dentro });
const olhos = (y = 0.5, x = 5) => olho(-x, y, 2.1) + olho(x, y, 2.1) + bochecha(-9, y + 4, 2) + bochecha(9, y + 4, 2);
const focinho = (nariz = '#43313a') => D(0, 4.8, 1.9, nariz, 1.3) + L('M-2.5 7.2q1.3 1.5 2.5 0 1.3 1.5 2.5 0', '#43313a', 1.3);
const bochechudo = F('M-14 5Q-7 1-3.5 3.5 0 1 3.5 3.5 7 1 14 5v9h-28z', '#fff3dc');
const ROSTOS = {
  esquilo: () => par(0, () => V('M-11-6c-2-5-1.5-9 0-12 4 1.5 6 5 6.5 9z', '#c8642a', { b: 0.4, w: 1.7, dentro: F('M-9.5-7c-1-3-.5-6 0-8 2 1.5 3 4 3.5 6z', '#ffb0a0') })) + cara('#dc7a34', bochechudo) + olhos() + focinho() + V('M-12-5c0-6 5-9.5 12-9.5S12-11 12-5c-7-2.5-17-2.5-24 0z', '#3f86c4', { b: 0.5, w: 1.7 }) + L('M-13-4.5q13-5 26 0', '#28588f', 2.6) + D(0, -10, 1.9, '#ffd84f'),
  coelho: () => [[-5, -16], [6, 14]].map(([x, a]) => roda(a, x, -8, () => V(`M${x} -6c-5-4-5-16 0-19 5 3 5 15 0 19z`, '#fff3dc', { b: 0.4, w: 1.8, dentro: D(x, -14, 1.9, '#ff9f9f', 7) }))).join('') + cara('#fff3dc') + olhos() + focinho('#f0707f'),
  raposa: () => par(0, () => V('M-12.5-3c-1.5-7-.5-12 .5-16C-7-17-4-14-3-10z', '#f58a32', { b: 0.4, w: 1.7, dentro: F('M-15-20h12l-1.5 5.5q-5 1.5-9.5 1z', '#5a3a34') })) + cara('#f98f35', bochechudo) + olhos() + focinho(),
  cachorra: () => par(0, () => V('M-9.5-9.5c-5-1-8 3-8 9 0 5 3 7.5 5.5 6 3-2 3-8 4.5-12z', '#b5703c', { b: 0.4, w: 1.7 })) + cara('#ffeccb', F('M1-8c5-4 10-1 10.5 4S9 6 5 5.5.5 0 0-3-.5-6.5 1-8z', '#c9834a')) + olhos() + focinho() + V('M-7-11c-3.5-3.5-8-3-8 0s4 4.5 8 1.5c1 3.5 7 3 7-1s-5-5-7-.5z', '#4a9ae0', { b: 0.4, w: 1.7 }),
  tartaruga: () => cara('#7fcf94') + olhos() + `<circle cx="-5" cy=".8" r="4" stroke="#b8781a" stroke-width="1.5"/><circle cx="5" cy=".8" r="4" stroke="#b8781a" stroke-width="1.5"/>` + L('M-1 .5h2', '#b8781a', 1.5) + L('M-3.5 7.5q3.5 2.5 7 0', '#43313a', 1.4) + O(0, -14.5, 4.7, '#fffaf0', 4.5, { b: 0.4, w: 1.7, tipo: 'bola' }) + V('M-12.5-4c-2-3 .5-6 3-5.5 1-3.5 5-4 6.5-2 1.5-2 4.5-2 6 0 1.5-2 5.5-1.5 6.5 2 2.5-.5 5 2.5 3 5.5-3-3.5-6-3-8-1.5-2.5-2-6.5-2-9 0-2-1.5-5-2-8 1.5z', '#fffaf0', { b: 0.4, w: 1.7 }),
  pinguim: () => cara('#3f5478', F('M0-3C3-8 11-7 10.5 1 10 8 5 12.5 0 12.5S-10 8-10.5 1C-11-7-3-8 0-3z', '#fffaf0')) + olhos() + V('M-3 4c1.5-1.5 4.5-1.5 6 0-1 2-2 3-3 3s-2-1-3-3z', '#ffa52e', { b: 0.3, w: 1.3 }) + V('M-12-6C-12-14-6-17 0-17s12 3 12 11z', '#4fc0b0', { b: 0.5, w: 1.7, dentro: L('M-13-11.5q13-3 26 0', '#fffaf0', 2.6) }) + R(-13.5, -8.5, 27, 5, 2.5, '#fff6e2', { b: 0.4, w: 1.7 }) + O(0, -18.5, 3.2, '#f0503f', 3.2, { b: 0.4, w: 1.6, tipo: 'bola' }),
};
const DONOS = { 'cottage_a:esquilo': casaAzul, 'cottage_a:coelho': casaAzul, 'cottage_b:raposa': casaMostarda, 'cottage_b:tartaruga': casaMostarda, 'cottage_c:cachorra': casaCogumelo, 'cottage_c:pinguim': casaCogumelo };
/** Medalhinha com o rosto do dono. */
const medalhinha = (dono, x, y, k = 1) => D(x, y + 14 * k, 13 * k, '#4a2440', 4 * k, 0.3) + escala(k, x, y, ROSTOS[dono]);
for (const chave of Object.keys(DONOS)) DESENHOS[`obra_${chave}`] = () => escala(0.9, 0, 0, DONOS[chave]) + medalhinha(chave.split(':')[1], 45, 46.5, 1.08);

// ---------------------------------------------------------------- TERRENOS
/** Estaca de ponta vermelha com nó de corda; (x,y) é o pé. */
const estaca = (x, y, k = 1) => escala(k, x, y, () => D(1.5, 0.5, 4.5, '#4a2440', 1.8, 0.35) + V('M-2.6-13h5.2V-.6q-2.6 1.8-5.2 0z', '#c98a4c', { b: 0.45, tipo: 'plano', w: 1.7 }) + V('M-3-12.5v-3.3c0-3.5 6-3.5 6 0v3.3q-3 1.5-6 0z', '#f0503f', { b: 0.4, w: 1.7 }) + L('M-3.2-8.3q3.2 1.6 6.4 0', '#fff0c8', 2.2));
const corda = (d) => L(d, '#7a4a22', 4) + L(d, '#f3d79a', 2.1);
/** Base comum: terra limpa com capim na beirada, corda, estacas e a construção no meio. */
const lote = (obra, dono) => () => V('M29 27.5q3-1.5 6 0L60 41q3.5 2 0 4L35 60q-3 1.7-6 0L4 45q-3.5-2 0-4z', '#7ccb4c', { b: 0.7, tipo: 'plano', dentro: L('M6 47l1.5-3M13 51l1.5-3M20 55l1.5-3M44 54l-1.5-3M51 50l-1.5-3M57 46.5l-1-3', '#d5f59a', 1.5, 0.9) }) + V('M30 31q2-1 4 0l20.5 11q2 1 0 2L34 56q-2 1.2-4 0L9.5 44q-2-1 0-2z', '#d9a870', { b: 0.4, tipo: 'plano', w: 1.5, dentro: [[16, 43], [22, 48], [44, 48], [49, 43], [33, 53], [27, 51]].map(([x, y]) => D(x, y, 1.1, '#8f5c3c', 0.8, 0.7)).join('') })
  + D(32, 45, 19, '#4a2440', 5.5, 0.3) + escala(0.72, 9, 0.8, DESENHOS[`obra_${obra}`]) + corda('M6 36.5Q17 47 32 50.5M58 36.5Q47 47 32 50.5') + estaca(6, 45, 0.95) + (dono ? '' : estaca(58, 45, 0.95)) + estaca(32, 60, 0.95) + (dono ? medalhinha(dono, 47, 48, 0.98) : '');
Object.assign(DESENHOS, {
  lote_casa: lote('house'), lote_chafariz: lote('fountain'), lote_porto: lote('porto'), lote_floricultura: lote('florist'), lote_farmacinha: lote('pharmacy'), lote_pesca: lote('stall_fish'), lote_celeiro: lote('celeiro'), lote_hortifruti: lote('grocer'), lote_lanches: lote('stall_food'),
  lote_zeca: lote('cottage_a', 'esquilo'), lote_pipoca: lote('cottage_a', 'coelho'), lote_tobias: lote('cottage_b', 'raposa'), lote_lentilha: lote('cottage_b', 'tartaruga'), lote_mel: lote('cottage_c', 'cachorra'), lote_picole: lote('cottage_c', 'pinguim'),
});

// ---------------------------------------------------------------- AS DUAS ILHAS DO MENU
const ilha = (dentro, areia = '#ffe7a8') => D(32, 48, 31, '#3fa8dc', 13.5) + D(32, 47, 29.5, '#6fd4f2', 12) + L('M4 50q4 2.5 8 0M52 53q4 2.5 8-.5M24 58.5q4 1.5 8 0', '#fff', 1.5, 0.9) + V(elip(32, 45.5, 25.5, 9.8), areia, { b: 0.5, tipo: 'plano' }) + V('M10.5 43c0-6 10-9 21.5-9s21.5 3 21.5 9-10 8.5-21.5 8.5-21.5-2.5-21.5-8.5z', '#7ccb54', { b: 0.6, tipo: 'plano' }) + dentro;
const coqueiro = (x, y, k) => escala(k, x, y, () => tubo('M0 0c-1-8 0-14 3-20', '#b5804c', 3.6) + [-160, -115, -65, -20, 15, 195].map((a, i) => roda(a, 3, -21, () => V('M3-21c4-4.5 11-4.5 16 .5-5 .5-10 3-16-.5z', i % 2 ? COR.folha : COR.folhaE, { b: 0.35, w: 1.7 }))).join('') + D(1.5, -18.5, 2, '#7a4a2a') + D(5, -18.5, 2, '#8a5832'));
Object.assign(DESENHOS, {
  ui_ilha_vila: () => ilha(coqueiro(11, 45, 0.75) + escala(0.52, 26.5, 9, DESENHOS.obra_townhall) + escala(0.46, 7.5, 20, DESENHOS.obra_florist) + escala(0.48, 32, 24, DESENHOS.obra_house) + L('M36 53q-3-2.5-6-3', '#e8c48a', 3.5)),
  // prefeitura pela metade: o lado direito caiu, ficaram os caibros e a fumacinha da chaleira
  ui_ilha_historia: () => ilha(coqueiro(8.5, 46, 0.66) + L('M45 18c-6-4 4-5 0-9-3-3 1-4 0-6', '#8fb0c0', 6) + L('M45 18c-6-4 4-5 0-9-3-3 1-4 0-6', '#fffdf8', 3.6)
    + [['M36 46V30l5 3 1 5 5 1 1 4 4 1v5H36z', PAREDE]].map(([d, c]) => V(d, c, { b: 0.6, tipo: 'plano', dentro: L('M41 45l-2-4 3-3M47 47l-1-4', '#a88a78', 1.4, 0.8) })).join('') + L('M33 18 53 36M39 23.5V35M46 30v9M38 30h9', '#7a4a26', 4) + L('M33 18 53 36M39 23.5V35M46 30v9M38 30h9', '#dca566', 2.2)
    + `<defs><clipPath id="§ruina"><path d="M0-4H35V18l5 1-3 2 3 5-5 6 4 6-4 7 2 5-2 20H0z"/></clipPath></defs><g clip-path="url(#§ruina)">${roda(-5, 26, 45, () => escala(0.68, 9, 6.5, DESENHOS.obra_townhall))}</g>` + L('M37 24l-2 6 4 6-4 7 2 5', escuro(PAREDE), 2)
    + [[45, 49, 4, '#cfc8ba'], [51, 46.5, 3, '#e4dccb'], [39.5, 50.5, 3, '#c9785a'], [15, 50, 3, '#cfc8ba'], [54, 50, 2.2, '#5a93d0']].map(([x, y, r, c]) => O(x, y, r, c, r * 0.78, { b: 0.35, w: 1.7 })).join(''), '#f6dca0'),
});
