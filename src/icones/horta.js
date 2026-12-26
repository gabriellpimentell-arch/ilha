// Horta da Ilha do Recomeço: colheitas e envelopes de semente (morango e melancia usam os desenhos de frutas.js).
import { B, COR, D, DESENHOS, F, L, O, R, V, bri, claro, escala, espelho, folha, fundo, mini, nuvem, repete, roda, sombra, tubo } from './pincel.js';
import { envelope } from './flores.js';

/** Folha comprida de pé, com talo colorido (beterraba). */
const ramo = (a, k, c, talo) => escala(k, 32, 27, () => roda(a, 0, 0, () => V('M0 1C-5-4-11-9-10-17c.8-6 6-9.5 10-11.5 4 2 9.2 5.5 10 11.5 1 8-5 13-10 18z', c, { tipo: 'plano', b: 0.6, dentro: F('M0 2C5-4 11-9 10-17 9-23 4-26 0-29z', sombra(c), 0.5) + L('M0-9l-6-5M0-15l-6-5M0-9l6-5M0-15l6-5', claro(c), 1.1, 0.8) }) + L('M0 2V-23', fundo(talo), 3.4) + L('M0 2V-23', talo, 1.9)));
/** Gominhos de abóbora: do fundo para a frente. */
const gomo = (x, rx, c, o) => V(`M${x} 18c${-rx * 1.35} 0 ${-rx * 1.35} 40 0 40s${rx * 1.35}-40 0-40z`, c, { b: 0.8, tipo: 'bola', ...o });

Object.assign(DESENHOS, {
  beterraba: () => ramo(-38, 0.86, COR.folhaE, '#c22a63') + ramo(38, 0.86, COR.folhaE, '#c22a63') + ramo(0, 0.96, COR.folha, '#e0447a')
    + V('M32 24c12.5 0 20.5 6.5 20.5 16S44 55.5 36.5 57c-2 .5-2.8 1.5-3.2 4-.2 1.2-1.7 1.2-1.9 0-.4-2.5-1.4-3.5-3.4-4C20 55.5 11.5 49.5 11.5 40S20 24 32 24z', '#c42a68', { dentro: nuvem(21, 33, 13, '#ff8fb4', 9, 0.6) + nuvem(32, 24, 13, '#6d0f3a', 5, 0.8) + L('M12 44q20 8 40 0M16 50q16 6 32 0', '#8a1448', 1.5, 0.55) + L('M12 45.3q20 8 40 0', '#ff9fc0', 1, 0.5) }) + B(19.5, 34, 4, -50),

  cenoura: () => roda(38, 32, 32, () => [[-34, 0.8], [30, 0.8], [-12, 0.95], [12, 0.95]].map(([a, k], i) => escala(k, 32, 19, () => roda(a, 0, 0, () => tubo('M0 2V-16', '#5cb84a', 2.2) + [[0, -20, 5], [-4.5, -15, 4], [4.5, -15, 4], [-4, -9, 3.2], [4, -9, 3.2]].map(([x, y, r]) => O(x, y, r, i % 2 ? '#7ccb4c' : '#5cb84a', r, { b: 0.35, w: 1.5, tipo: 'bola' })).join('')))).join('')
    + V('M32 17c8 0 12.5 3 12 9.5C43 41 38 55 33.5 63.5c-.8 1.5-2.2 1.5-3 0C26 55 21 41 20 26.5 19.5 20 24 17 32 17z', '#ff8a24', { dentro: nuvem(25, 27, 9, '#ffd98a', 13, 0.6) + L('M18 28q6 3 12 1M36 24.5q5 0 9-2M23 38q4 2 8 .5M35 44q4-.5 7-2M28 52q3 1 5 0', '#c9520f', 1.7, 0.75) + L('M18 29.4q6 3 12 1M23 39.4q4 2 8 .5M35 45.4q4-.5 7-2', '#ffd9a0', 0.9, 0.7) + nuvem(32, 17, 10, '#a83e0c', 4, 0.7) }) + bri('M25.5 25l1.5 12', 2.6)),

  couve: () => { // folhas de fora abertas e o miolo redondo
    const aba = (a, k, c) => escala(k, 32, 41, () => roda(a, 0, 0, () => V('M0 4C-10 0-15-8-13-17c1-3 4-3.5 5-6 2-3 5-1.5 8-3.5 3 2 6 .5 8 3.5 1 2.5 4 3 5 6 2 9-3 17-13 21z', c, { tipo: 'plano', b: 0.6, dentro: F('M0 4C10 0 15-8 13-17 11-23 6-25 0-27z', sombra(c), 0.4) + L('M0 3V-22M0-4l-8-7M0-11l-7-6M0-4l8-7M0-11l7-6', '#eafbe0', 1.5, 0.85) })));
    return aba(-74, 1.05, '#5fae7c') + aba(74, 1.05, '#5fae7c') + aba(-34, 1.12, '#72bd86') + aba(34, 1.12, '#72bd86')
      + O(32, 34, 19.5, '#b9e29a', 18, { dentro: nuvem(24, 24, 14, '#f6ffe0', 11, 0.85) + L('M32 17c-3 9-3 20 0 34M32 30c-7-6-12-5-17-1M32 38c-6-5-11-4-16 1M33 27c6-6 11-5 16-1M33 36c6-5 11-4 16 1', '#6fae72', 1.5, 0.8) + L('M33.3 17c-3 9-3 20 0 34', '#fbfff0', 1.1, 0.8) })
      + V('M11 40c9-3 17 2 21 14 4-12 12-17 21-14 0 11-9 18.5-21 18.5S11 51 11 40z', '#82c98e', { b: 0.7, tipo: 'plano', dentro: L('M32 57C28 48 21 43 13 42.5M32 57c4-9 11-14 19-14.5M23 47l-6 4M41 47l6 4', '#eafbe0', 1.5, 0.85) }) + B(23, 25.5, 3.2, -45, false);
  },

  tomate: () => {
    const um = (x, y, k) => escala(k, x, y, () => V('M0-15C7-19 21-17 21.5-1 22 12 12 18.5 0 18.5S-22 12-21.5-1C-21-17-7-19 0-15z', '#f0412f', { dentro: nuvem(-9, -8, 13, '#ffb27a', 10, 0.6) + nuvem(9, 14, 13, '#a3142c', 9, 0.4) + L('M-9-14c-4 7-5 14-3 22M9-14c4 7 5 14 3 22', '#a3142c', 1.5, 0.35) + nuvem(0, -14, 10, '#7a1020', 5, 0.8) })
      + V('M0-11C-3-6-7-5-9-7-12-6-15-8-16-10-12-14-6-15-2-14.5L0-20l2 5.5c4-.5 10 .5 14 4.5-1 2-4 4-7 3-2 2-6 1-9-4z', COR.folhaE, { b: 0.5, dentro: L('M-1-13q-7 0-13 3M1-13q7 0 13 3', claro(COR.folhaE), 1.1) }) + tubo('M0-14c0-3 1-5 3-6.5', '#4f8f3a', 2.6) + B(-12.5, -3, 3.3, -62, false));
    return um(25, 29, 1) + um(45, 45, 0.72);
  },

  milho: () => roda(28, 32, 32, () => V('M32 2c7 4 11 13 11 25S39 50 32 54c-7-4-11-15-11-27S25 6 32 2z', '#ffc62e', { dentro: Array.from({ length: 11 }, (_, j) => [-2, -1, 0, 1, 2].map((i) => { const x = 32 + i * 4.7 + (j % 2) * 0.6, y = 7 + j * 4.3; return D(x + 0.5, y + 0.8, 2.3, '#c9801a', 2.1, 0.75) + D(x, y, 2.1, i < 0 ? '#ffe06a' : '#ffcf40', 1.9) + D(x - 0.6, y - 0.6, 0.7, '#fffbe0', 0.6, 0.9); }).join('')).join('') + nuvem(43, 34, 8, '#d9741a', 24, 0.45) })
    + V('M32 62c-11-3-17-14-15.5-31C23 36 29 44 32 55z', '#5cb84a', { b: 0.7, tipo: 'plano', dentro: L('M31 60C27 50 23 41 18 34M28 58c-5-5-8-12-9.5-20', claro('#5cb84a'), 1.3) }) + V('M32 62c11-3 17-14 15.5-31C41 36 35 44 32 55z', '#7ccb4c', { b: 0.7, tipo: 'plano', dentro: L('M33 60c4-10 8-19 13-26M36 58c5-5 8-12 9.5-20', '#2f8f4c', 1.2, 0.7) })
    + V('M27 60h10l-1.5 5h-7z', '#a9c96a', { b: 0.4, w: 1.7 }) + bri('M26.5 13c-1.5 4-2 8-2 12', 2.3)),

  abobora: () => folha(36, 13, -8, 0.9, COR.folhaE) + gomo(12.5, 7.5, '#e0701a') + gomo(51.5, 7.5, '#d9661a') + gomo(20.5, 10, '#f5862a') + gomo(43.5, 10, '#ee7a22') + gomo(32, 11.5, '#ff9a35', { dentro: nuvem(28, 28, 8, '#ffe0a0', 12, 0.7) })
    + nuvem(32, 20, 11, '#8a3a10', 4, 0.7) + V('M27.5 20.5c1.5-5 .5-9-2.5-13 2-3 6-3 8.5-1.5 1 5 1.5 9.5 4 14-3 2.5-7 2.5-10 .5z', '#7fae3c', { b: 0.5, dentro: L('M29 7c2 4 2.5 8 2 13', '#4f7a2a', 1.3, 0.8) }) + L('M39 14c6-1 6 5 11 3.5', '#22643a', 3) + L('M39 14c6-1 6 5 11 3.5', '#7ccb4c', 1.4) + B(20, 29, 3.6, -70, false),
});

/** Envelope da horta: a janela mostra a colheita saindo da terra arada. */
const pacote = (c, id, grao, k = 0.5, x = 32 - 32 * k, y = 20.5) => envelope(c, '#ecca90', c, R(13.5, 22, 37, 32.5, 6, '#dff3f5', { b: 0.35, w: 1.4, dentro: F('M8 46q8-4 16 0t16 0 16 0v14H8z', '#8f5c3c') + F('M8 46q8-4 16 0t16 0 16 0v2.5q-8 4-16 0t-16 0-16 0z', '#b98a5e') })
  + mini(id, x, y, k) + F('M14.5 51q4.5-3 9 0t9 0 9 0 8 0v2.5h-35z', '#8f5c3c', 0.95), repete(() => `<path d="M-3 0C-2-3 2-3 3.5 0 2 3-2 3-3 0z" fill="${grao}" stroke="#4a2c22" stroke-width="1.3"/>` + D(-0.6, -0.8, 0.8, '#fff', 0.6, 0.8), [[12, 57.5, -30], [17.5, 59.5, 20], [52, 57.5, 24]]));

Object.assign(DESENHOS, {
  semente_beterraba: () => pacote('#c2306c', 'beterraba', '#a8744a'),
  semente_cenoura: () => pacote('#ff9430', 'cenoura', '#c9a05c'),
  semente_couve: () => pacote('#57b592', 'couve', '#5c3f34', 0.52, 15.4, 19.5),
  semente_strawberry: () => pacote('#ff6d96', 'strawberry', '#ffd95e', 0.48, 16.6, 21),
  semente_tomate: () => pacote('#e8492f', 'tomate', '#f0dca8', 0.52, 14.5, 20.5),
  semente_milho: () => pacote('#ffc22e', 'milho', '#ffc62e', 0.52, 15.4, 19.8),
  semente_watermelon: () => pacote('#2c8f52', 'watermelon', '#3d1a26', 0.5, 15.5, 21.5),
  semente_abobora: () => pacote('#b8581c', 'abobora', '#fff0d2', 0.5, 16, 21),
});
