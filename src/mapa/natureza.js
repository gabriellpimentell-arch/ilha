// Plantas e enfeites do mapa ilustrado. Coordenadas de desenho: x em células, y já inclinado; (x, y) é o pé da coisa.
import { hash } from '../core.js';
import { NEVE, TAU, bola, caixa, clara, escura, fio, gomos, macio, mistura, poli, traco } from './pincel.js';

const COPA = {
  maca: { c: '#5fb04f', f: '#f0483f' }, orange: { c: '#469a52', f: '#ff9a2e' }, pear: { c: '#86bd4f', f: '#f0e463', alta: true },
  cherry: { c: '#f49abb', f: '#fff0f5', florida: true }, peach: { c: '#76bb5e', f: '#ffa07c', larga: true }, banana: { palma: true },
};
const OUTONO = ['#e79a3c', '#e2703a', '#efbf4a', '#cf5236', '#e3862f'];
const FLOR = { red: '#f0483f', yellow: '#ffcf3a', blue: '#5a9ff0', pink: '#f88fb0', white: '#ffffff', purple: '#a274de' };

export function natureza(b, est) {
  const { pinta, risco, dentro, g } = b, neve = est === 3, l = () => b.linha;
  const madeira = '#a3714a';

  function arvore(x, y, tipo, s, e = 1) {
    const k = COPA[tipo] ?? COPA.maca;
    if (k.palma) return palmeira(x, y, s, true);
    let cor = k.c;
    if (est === 2) cor = OUTONO[Math.floor(s * 5)];
    else if (est === 0 && !k.florida) cor = mistura(cor, '#a8e05c', 0.16);
    else if (est === 1) cor = k.florida ? '#7dbb58' : mistura(cor, '#2f8a3c', 0.12);
    else if (neve) cor = k.florida ? '#b9a5ba' : mistura(cor, '#7fa6a8', 0.35);
    const rx = (k.alta ? 0.82 : k.larga ? 1.16 : 1.04) * e, ry = (k.alta ? 1.12 : k.larga ? 0.84 : 0.95) * e, cy = y - 0.5 * e - ry * 0.82, giro = s * 2;
    const p = new Path2D(); p.moveTo(x - 0.2 * e, y); p.quadraticCurveTo(x - 0.1 * e, y - 0.4 * e, x - 0.13 * e, y - 0.9 * e); p.lineTo(x + 0.13 * e, y - 0.9 * e); p.quadraticCurveTo(x + 0.1 * e, y - 0.4 * e, x + 0.22 * e, y); p.closePath();
    pinta(p, madeira, traco(madeira), l() * 0.8);
    const copa = gomos(x, cy, rx, ry, k.alta ? 8 : 9, giro, 1.22);
    pinta(copa, cor, traco(cor), l());
    dentro(copa, () => {
      pinta(gomos(x + rx * 0.22, cy + ry * 0.62, rx * 1.02, ry * 0.62, 8, giro + 1), escura(cor, 0.17));
      pinta(gomos(x - rx * 0.1, cy - ry * 0.12, rx * 0.86, ry * 0.7, 8, giro), clara(cor, 0.16));
      pinta(gomos(x - rx * 0.28, cy - ry * 0.4, rx * 0.5, ry * 0.36, 7, giro), clara(cor, 0.48));
      if (neve) { pinta(gomos(x - rx * 0.05, cy - ry * 0.66, rx * 0.92, ry * 0.5, 8, giro), NEVE); }
    });
    if (neve) return undefined;
    if (k.florida ? est === 0 : est !== 2 || s > 0.5) {
      const frutas = new Path2D(), brilho = new Path2D(), r = k.florida ? 0.1 : 0.17;
      for (const [i, j] of k.florida ? [[-0.5, 0.2], [0.45, -0.1], [0.1, 0.5], [-0.15, -0.45], [0.55, 0.4], [-0.6, -0.2]] : [[-0.5, 0.28], [0.5, -0.06], [0.1, 0.5], [-0.08, -0.3]]) { bola(x + i * rx, cy + j * ry, r * e, r * e, 0, frutas); if (!k.florida) bola(x + i * rx - 0.05, cy + j * ry - 0.06, 0.05, 0.05, 0, brilho); }
      pinta(frutas, k.f, k.florida ? null : traco(k.f), l() * 0.5); pinta(brilho, 'rgba(255,255,255,.85)');
    }
    return undefined;
  }

  function palmeira(x, y, s, bananeira = false) {
    const v = s < 0.5 ? -1 : 1, tx = x + v * 0.24, ty = y - (bananeira ? 1 : 1.5), cor = neve ? '#7db396' : est === 2 ? '#8fb553' : bananeira ? '#68b84f' : '#53ad5c';
    const p = new Path2D(); p.moveTo(x, y); p.quadraticCurveTo(x - v * 0.12, y - 0.8, tx, ty);
    risco(p, traco('#b98455'), 0.34); risco(p, '#c4925f', 0.2);
    for (const [i, a] of [-0.35, 0.35, Math.PI + 0.35, Math.PI - 0.35, -1.15, Math.PI + 1.15, 1.2].entries()) {
      const c = Math.cos(a), q = Math.sin(a), ex = tx + c * 1.12, ey = ty + q * 0.62 + 0.24, f = new Path2D();
      f.moveTo(tx, ty); f.quadraticCurveTo(tx + c * 0.62 - q * 0.1, ty + q * 0.5 - 0.42, ex, ey); f.quadraticCurveTo(tx + c * 0.5 + q * 0.12, ty + q * 0.42 + 0.08, tx, ty);
      pinta(f, neve ? (i % 2 ? '#dcebe8' : '#a9cfc0') : i % 2 ? clara(cor, 0.36) : cor, traco(cor), l() * 0.75);
    }
    const c = bananeira ? '#ffd63f' : '#96603a', cocos = bola(tx - 0.1, ty + 0.1, 0.14); bola(tx + 0.12, ty + 0.12, 0.14, 0.14, 0, cocos);
    pinta(cocos, c, traco(c), l() * 0.5);
  }

  function pinheiro(x, y, s, e = 1) {
    const cor = neve ? '#4f8f7c' : mistura(['#3f8f66', '#4b9c62', '#378063'][Math.floor(s * 3)], '#7fae4a', est === 2 ? 0.25 : 0);
    pinta(caixa(x - 0.12 * e, y - 0.5 * e, 0.24 * e, 0.5 * e, 0.06), madeira, traco(madeira), l() * 0.8);
    [[0.32, 0.86, 1], [0.94, 0.7, 0.92], [1.5, 0.52, 0.95]].forEach(([h, r, t], i) => {
      const p = new Path2D(), a = y - h * e, w = r * e, q = t * e; // saia de galhos com a barra em ondas
      p.moveTo(x, a - q); p.quadraticCurveTo(x + w * 0.35, a - q * 0.35, x + w, a); p.quadraticCurveTo(x + w * 0.7, a + 0.2 * e, x + w * 0.4, a + 0.05 * e); p.quadraticCurveTo(x, a + 0.28 * e, x - w * 0.4, a + 0.05 * e); p.quadraticCurveTo(x - w * 0.7, a + 0.2 * e, x - w, a); p.quadraticCurveTo(x - w * 0.35, a - q * 0.35, x, a - q); p.closePath();
      const c = clara(cor, i * 0.14);
      pinta(p, c, traco(cor), l() * 0.85);
      const luz = new Path2D(); luz.moveTo(x - 0.02, a - q * 0.86); luz.quadraticCurveTo(x - w * 0.3, a - q * 0.3, x - w * 0.8, a); luz.quadraticCurveTo(x - w * 0.35, a - 0.08 * e, x - w * 0.12, a - q * 0.3); luz.closePath();
      pinta(luz, neve ? NEVE : clara(c, 0.34));
      if (neve) { const m = new Path2D(); m.moveTo(x, a - q); m.quadraticCurveTo(x + w * 0.3, a - q * 0.42, x + w * 0.55, a - q * 0.2); m.quadraticCurveTo(x + w * 0.1, a - q * 0.4, x - w * 0.55, a - q * 0.14); m.quadraticCurveTo(x - w * 0.3, a - q * 0.42, x, a - q); pinta(m, NEVE); }
    });
  }

  function moita(x, y, s, flores, e = 1) {
    const cor = neve ? '#8fb7a4' : est === 2 ? OUTONO[Math.floor(s * 4.9)] : '#66b555', p = gomos(x, y - 0.32 * e, 0.6 * e, 0.44 * e, 7, s * 3, 1.25);
    pinta(p, cor, traco(cor), l() * 0.85);
    dentro(p, () => { pinta(gomos(x + 0.1, y - 0.02, 0.66 * e, 0.24 * e, 6, s), escura(cor, 0.15)); pinta(bola(x - 0.16 * e, y - 0.5 * e, 0.36 * e, 0.22 * e), neve ? NEVE : clara(cor, 0.42)); if (neve) pinta(bola(x, y - 0.66 * e, 0.6 * e, 0.24 * e), NEVE); });
    if (flores && !neve) { const f = new Path2D(); for (const [i, j] of [[-0.3, 0.16], [0.28, 0.36], [0.02, 0.24], [0.1, 0.62]]) bola(x + i, y - j, 0.11, 0.11, 0, f); pinta(f, s < 0.5 ? '#ffd3e4' : '#d9c4ff'); }
  }

  function pedra(x, y, s) {
    const c = '#b4bcc0', p = macio([[x - 0.52, y], [x - 0.42, y - 0.42], [x - 0.02 + s * 0.1, y - 0.68], [x + 0.4, y - 0.4], [x + 0.54, y]], 0.14);
    pinta(p, c, traco(c), l() * 0.85);
    dentro(p, () => { pinta(poli([x - 0.05, y - 0.7], [x + 0.6, y - 0.5], [x + 0.6, y + 0.1], [x + 0.12, y + 0.1]), escura(c, 0.16)); pinta(bola(x - 0.16, y - 0.5, 0.3, 0.15, -0.4), neve ? NEVE : '#e3e8e8'); if (neve) pinta(bola(x, y - 0.62, 0.5, 0.2), NEVE); });
  }

  function flor(x, y, o, s) {
    const c = FLOR[o.type.slice(7)] ?? '#ffffff', muda = o.stage === 0;
    const caule = new Path2D(), petalas = new Path2D(), miolos = new Path2D(), n = muda ? 1 : 3;
    const pes = [[-0.24, -0.26], [0.24, -0.34], [0.02, -0.06]];
    for (let i = 0; i < n; i++) {
      const a = x + pes[i][0], q = y + pes[i][1]; caule.moveTo(a, q + 0.3); caule.lineTo(a, q);
      if (!muda) { for (let k = 0; k < 5; k++) bola(a + Math.cos((k * TAU) / 5 + s) * 0.125, q + Math.sin((k * TAU) / 5 + s) * 0.115, 0.105, 0.1, 0, petalas); bola(a, q, 0.085, 0.08, 0, miolos); }
    }
    risco(caule, neve ? '#7fae96' : '#4f9a45', 0.09);
    pinta(petalas, c, mistura(c, '#5a3040', 0.35), l() * 0.35); pinta(miolos, c === '#ffcf3a' ? '#f08a2e' : '#ffc93a');
    if (muda) pinta(bola(x - 0.24, y - 0.3, 0.14), '#8ed06a');
  }

  /** Cerca: mourão na célula e ripas até as vizinhas (liga = [leste, sul, oeste, norte]). */
  function cerca(x, y, o, K, liga) {
    const branca = o.type === 'fence_white', c = o.type === 'porteira' ? '#d99a55' : branca ? '#fffaf0' : '#c79461', t = traco(branca ? '#c9b8a8' : c), r = new Path2D();
    const v = (o.rot ?? 0) % 2, [le, su, oe, no] = liga;
    const h = 0.42;
    for (const k of [h, h * 0.45]) {
      if (le || oe || !v) { r.moveTo(x - (oe || !v ? 0.5 : 0), y - k); r.lineTo(x + (le || !v ? 0.5 : 0), y - k); }
      if (no || su || v) { r.moveTo(x, y - k - (no || v ? 0.5 * K : 0)); r.lineTo(x, y - k + (su || v ? 0.5 * K : 0)); }
    }
    risco(r, t, 0.23); risco(r, c, 0.12);
    if (o.type === 'porteira') { const p = fio(v ? [[x, y - h - 0.5 * K], [x, y + 0.4 * K]] : [[x - 0.5, y - h], [x + 0.5, y]]); risco(p, t, 0.23); risco(p, c, 0.12); return; }
    const m = branca ? macio([[x - 0.13, y + 0.06], [x - 0.13, y - 0.5], [x, y - 0.68], [x + 0.13, y - 0.5], [x + 0.13, y + 0.06]], 0.04) : caixa(x - 0.13, y - 0.6, 0.26, 0.66, 0.08);
    pinta(m, clara(c, 0.25), t, l() * 0.7);
    if (neve) pinta(bola(x, y - 0.58, 0.16, 0.08), NEVE);
  }

  // ---------------------------------------------------------------- história: o que sobrou da cidade, o que o mar traz e a horta
  function toco(x, y) {
    const c = '#b07c4e'; pinta(caixa(x - 0.34, y - 0.4, 0.68, 0.44, 0.14), c, traco(c), l() * 0.8); pinta(bola(x, y - 0.4, 0.34, 0.17), '#ecc791', traco(c), l() * 0.6); pinta(bola(x, y - 0.4, 0.17, 0.08), null, '#c4935c', 0.05);
  }
  function monte(x, y, cores) { cores.forEach((c, i) => { const [a, d, r] = [[-0.3, 0.02, 0.26], [0.28, 0.04, 0.27], [0.02, 0.1, 0.3], [-0.12, 0.36, 0.24], [0.18, 0.34, 0.2]][i]; pinta(macio([[x + a - r, y - d], [x + a - r * 0.7, y - d - r * 1.2], [x + a + r * 0.6, y - d - r * 1.1], [x + a + r, y - d]], 0.05), c, traco(c), l() * 0.6); }); }
  const HISTORIA = {
    galho(x, y) { risco([[x - 0.34, y - 0.02], [x + 0.32, y - 0.3]], '#6f4a30', 0.17); risco([[x - 0.34, y - 0.02], [x + 0.32, y - 0.3]], '#b98455', 0.09); risco([[x, y - 0.16], [x + 0.06, y - 0.42]], '#b98455', 0.08); },
    tronco(x, y) { const c = '#b98455'; pinta(caixa(x - 0.42, y - 0.32, 0.84, 0.32, 0.16), c, traco(c), l() * 0.7); pinta(bola(x + 0.3, y - 0.16, 0.1, 0.14), '#ecc791'); },
    pedrinha(x, y) { const p = bola(x - 0.12, y - 0.08, 0.17, 0.12); bola(x + 0.16, y - 0.05, 0.12, 0.09, 0, p); pinta(p, '#c9c5bf', traco('#a9a6a0'), l() * 0.6); },
    vidrinho(x, y) { pinta(poli([x - 0.17, y - 0.08], [x - 0.02, y - 0.28], [x + 0.18, y - 0.12], [x + 0.04, y]), '#7fe0cf', '#2f9a8c', l() * 0.6); },
    entulho_a(x, y) { monte(x, y, ['#d98a6a', '#d8d0c0', '#c9745a', '#d8a56c', '#d98a6a']); },
    entulho_b(x, y) { monte(x, y, ['#6e97cb', '#d98a6a', '#5b84b8', '#d8a56c', '#6e97cb']); },
    entulho_c(x, y) { monte(x, y, ['#e6dcc8', '#d8cdb8', '#efe6d4', '#d8a56c', '#e6dcc8']); },
    banco_quebrado(x, y) { risco([[x - 0.46, y - 0.38], [x + 0.36, y - 0.16]], '#7a5230', 0.24); risco([[x - 0.46, y - 0.38], [x + 0.36, y - 0.16]], '#d99e62', 0.14); risco([[x - 0.3, y], [x + 0.44, y - 0.44]], '#c0864e', 0.12); },
    poste_torto(x, y) { const p = new Path2D(); p.moveTo(x, y); p.quadraticCurveTo(x - 0.1, y - 1, x + 0.36, y - 1.12); risco(p, '#5a4a50', 0.13); pinta(bola(x + 0.42, y - 1.02, 0.17), '#d8cdb8', '#7a4a3a', l() * 0.6); pinta(poli([x + 0.2, y - 1.16], [x + 0.52, y - 1.4], [x + 0.66, y - 1.04]), '#ee7358', traco('#ee7358'), l() * 0.6); },
    vaso_quebrado(x, y) { pinta(poli([x - 0.32, y - 0.34], [x - 0.1, y - 0.2], [x + 0.06, y - 0.4], [x + 0.3, y - 0.3], [x + 0.2, y], [x - 0.22, y]), '#dd8a62', traco('#dd8a62'), l() * 0.7); pinta(bola(x, y - 0.44, 0.22, 0.14), neve ? NEVE : '#7cc65a'); },
    coluna_caida(x, y, o, s, K) { // 2 células: x e y já são o meio delas
      const v = (o.rot ?? 0) % 2, c = '#efe6d4', p = v ? caixa(x - 0.26, y - 0.5 * K - 0.62, 0.52, 1.9 * K, 0.12) : caixa(x - 0.92, y - 0.46, 1.84, 0.46, 0.12); pinta(p, c, traco('#b9ad98'), l() * 0.8);
      const f = new Path2D(); if (v) for (const i of [-0.1, 0.1]) { f.moveTo(x + i, y - 0.5 * K - 0.5); f.lineTo(x + i, y + K * 1.2 - 0.6); } else for (const i of [0.16, 0.31]) { f.moveTo(x - 0.8, y - i); f.lineTo(x + 0.8, y - i); } risco(f, '#c8bda6', 0.06); pinta(v ? caixa(x - 0.36, y - 0.5 * K - 0.72, 0.72, 0.26, 0.05) : caixa(x + 0.72, y - 0.56, 0.26, 0.64, 0.05), '#fbf4e4', traco('#b9ad98'), l() * 0.7);
    },
    bancada(x, y) { const c = '#c98f56'; for (const i of [-0.4, 0.4]) risco([[x + i, y], [x + i, y - 0.5]], traco(c), 0.14); pinta(caixa(x - 0.58, y - 0.72, 1.16, 0.34, 0.08), c, traco(c), l() * 0.8); risco([[x - 0.3, y - 0.82], [x + 0.1, y - 0.6]], '#7a5230', 0.09); pinta(caixa(x + 0.02, y - 0.72, 0.24, 0.16, 0.03), '#a9b4bd', '#59636b', l() * 0.5); },
    cama_folhas(x, y, o, s, K) { const v = (o.rot ?? 0) % 2; pinta(v ? gomos(x, y - 0.25, 0.92, 0.46, 9, s) : gomos(x, y - 0.3, 0.5, 0.95 * K, 9, s), '#8fc860', traco('#6fae4a'), l() * 0.8); pinta(v ? gomos(x, y - 0.27, 0.6, 0.26, 7, s) : gomos(x, y - 0.32, 0.3, 0.6 * K, 7, s), '#d6c07a'); },
    horta(x, y, o, s) { const c = { beterraba: '#c24b78', cenoura: '#ff9a3c', couve: '#6fc06a', strawberry: '#ef4a4f', tomate: '#ee5a42', milho: '#ffd048', watermelon: '#4f9f55', abobora: '#f08a34' }[o.planta] ?? '#7cc65a'; risco([[x, y], [x, y - 0.4]], '#4f9a45', 0.09); pinta(gomos(x, y - 0.42, 0.3, 0.2, 7, s), neve ? '#cfe6c8' : '#7cc65a', '#4f9a45', l() * 0.5); if (o.noites > 0) pinta(bola(x, y - 0.3, 0.15), c, traco(c), l() * 0.5); },
  };

  function miudeza(x, y, o, s, K) {
    const t = o.type, v = (o.rot ?? 0) % 2;
    if (Object.hasOwn(HISTORIA, t)) { HISTORIA[t](x, y, o, s, K); return; }
    if (t === 'flowerpot') { pinta(macio([[x - 0.28, y - 0.34], [x + 0.28, y - 0.34], [x + 0.2, y], [x - 0.2, y]], 0.06), '#dd8a62', traco('#dd8a62'), l() * 0.7); pinta(gomos(x, y - 0.5, 0.38, 0.27, 7, s), neve ? '#dfeef0' : '#7cc65a', traco('#5fae4d'), l() * 0.6); const f = new Path2D(); for (const [i, j] of [[-0.2, 0.5], [0.18, 0.44], [0, 0.68]]) bola(x + i, y - j, 0.11, 0.11, 0, f); pinta(f, s < 0.5 ? '#ff8fb4' : '#ffd05a'); }
    else if (t === 'lamp') { risco([[x, y], [x, y - 1.05]], '#5a4a50', 0.13); g.globalAlpha = 0.32; pinta(bola(x, y - 1.12, 0.42), '#fff0a8'); g.globalAlpha = 1; pinta(bola(x, y - 1.08, 0.18), '#ffe07a', '#7a4a3a', l() * 0.6); pinta(poli([x - 0.27, y - 1.16], [x, y - 1.44], [x + 0.27, y - 1.16]), neve ? NEVE : '#ee7358', traco('#ee7358'), l() * 0.6); }
    else if (t === 'bench') { const c = '#d99e62', p = v ? caixa(x - 0.24, y - 0.62, 0.48, 0.74, 0.08) : caixa(x - 0.5, y - 0.52, 1, 0.42, 0.09); pinta(p, c, traco(c), l() * 0.75); risco(v ? [[x, y - 0.56], [x, y + 0.06]] : [[x - 0.44, y - 0.3], [x + 0.44, y - 0.3]], escura(c, 0.3), 0.07); }
    else if (t === 'parasol') {
      risco([[x, y], [x, y - 0.6]], '#8a6a52', 0.1);
      const p = new Path2D(); p.moveTo(x - 0.86, y - 0.52); p.quadraticCurveTo(x, y - 1.75, x + 0.86, y - 0.52); p.quadraticCurveTo(x, y - 0.3, x - 0.86, y - 0.52); p.closePath();
      const c = ['#f0695f', '#4fa9d6', '#ffbf47'][Math.floor(s * 3)];
      pinta(p, '#fffaf0'); dentro(p, () => { for (const [a, q] of [[-0.86, -0.5], [-0.17, 0.17], [0.5, 0.86]]) { const f = new Path2D(); f.moveTo(x, y - 1.3); f.quadraticCurveTo(x + a * 0.8, y - 1, x + a, y - 0.3); f.lineTo(x + q, y - 0.3); f.quadraticCurveTo(x + q * 0.8, y - 1, x, y - 1.3); pinta(f, c); } if (neve) pinta(bola(x, y - 1.2, 0.6, 0.22), NEVE); });
      pinta(p, null, traco(c), l() * 0.85);
    }
    else if (t === 'sign') { const c = '#dfa468'; risco([[x, y], [x, y - 1]], traco(c), 0.17); pinta(poli([x - 0.36, y - 1], [x + 0.36, y - 1], [x + 0.56, y - 0.8], [x + 0.36, y - 0.6], [x - 0.36, y - 0.6]), c, traco(c), l() * 0.7); }
    else if (t === 'placa_ilha') { // a plaquinha que abre a edição da ilha: quadro com a ilha desenhada
      const c = '#d6985c'; for (const i of [-0.42, 0.42]) risco([[x + i, y], [x + i, y - 1]], traco(c), 0.17);
      pinta(caixa(x - 0.72, y - 1.5, 1.44, 1, 0.14), c, traco(c), l()); pinta(caixa(x - 0.56, y - 1.36, 1.12, 0.72, 0.08), '#8fd8e6'); pinta(gomos(x - 0.02, y - 1, 0.34, 0.2, 6, 0.4), '#8fd05f', '#f8e6b4', 0.09);
      const e = new Path2D(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - TAU / 4, r = i % 2 ? 0.17 : 0.38; e.lineTo(x + 0.6 + Math.cos(a) * r, y - 1.48 + Math.sin(a) * r); } e.closePath(); g.lineJoin = 'round'; pinta(e, '#ffcf3f', '#a8641c', l() * 0.7);
    }
    else if (t === 'cocho') { const c = '#b98455', p = v ? caixa(x - 0.24, y - 0.6, 0.48, 0.72, 0.1) : caixa(x - 0.5, y - 0.44, 1, 0.4, 0.1); pinta(p, c, traco(c), l() * 0.8); pinta(v ? caixa(x - 0.13, y - 0.52, 0.26, 0.54, 0.06) : caixa(x - 0.4, y - 0.42, 0.8, 0.18, 0.06), '#8fd8ea'); }
    else if (t === 'feno') { const c = '#f0c458', p = caixa(x - 0.5, y - 0.66, 1, 0.68, 0.2); pinta(p, c, traco(c), l() * 0.8); pinta(caixa(x - 0.42, y - 0.62, 0.84, 0.24, 0.1), neve ? NEVE : clara(c, 0.5)); for (const i of [-0.2, 0.2]) risco([[x + i, y - 0.64], [x + i, y]], '#c06a3a', 0.08); }
    else if (t === 'barrel') { const c = '#b57a4a', p = new Path2D(); p.moveTo(x - 0.25, y - 0.66); p.quadraticCurveTo(x - 0.4, y - 0.32, x - 0.25, y); p.lineTo(x + 0.25, y); p.quadraticCurveTo(x + 0.4, y - 0.32, x + 0.25, y - 0.66); p.closePath(); pinta(p, c, traco(c), l() * 0.75); risco([[x - 0.3, y - 0.46], [x + 0.3, y - 0.46]], '#6b5a5a', 0.07); risco([[x - 0.3, y - 0.18], [x + 0.3, y - 0.18]], '#6b5a5a', 0.07); pinta(bola(x, y - 0.66, 0.25, 0.1), clara(c, 0.35), traco(c), l() * 0.5); }
    else if (t === 'vila_canteiro') { pinta(caixa(x - 0.46, y - 0.34, 0.92, 0.36, 0.1), '#dd8a62', traco('#dd8a62'), l() * 0.7); for (const [i, h] of [[-0.24, 0.5], [0.24, 0.46], [0, 0.72]]) { pinta(caixa(x + i - 0.14, y - 0.3 - h, 0.28, h, 0.14), '#6fbf63', traco('#6fbf63'), l() * 0.6); pinta(bola(x + i, y - 0.3 - h, 0.12), '#ff7fae'); } }
    else if (t === 'vila_varal') {
      const em = (i, h) => (v ? [x, y + i * K - h] : [x + i, y - h]), pts = Array.from({ length: 9 }, (_, i) => em((i - 4) * 0.36, 1 - 0.26 * Math.sin((i / 8) * Math.PI)));
      for (const i of [-1.44, 1.44]) risco([em(i, 0), em(i, 1.05)], '#8a5c3c', 0.14);
      risco(pts, '#7a5230', 0.07); pts.slice(1, -1).forEach(([a, c], i) => pinta(poli([a - 0.17, c], [a + 0.17, c], [a, c + 0.36]), ['#ee6058', '#ffd05a', '#5a9ff0', '#7fcb57'][i % 4]));
    }
    else if (t === 'vila_estatua') { pinta(caixa(x - 0.46, y - 0.36, 0.92, 0.38, 0.08), '#ddd3bf', traco('#b9ad98'), l() * 0.75); pinta(bola(x, y - 0.6, 0.46, 0.34), '#e2b46a', traco('#e2b46a'), l() * 0.8); for (const i of [-0.16, 0.04, 0.24]) risco([[x + i, y - 0.9], [x + i + 0.05, y - 0.36]], '#b07f42', 0.06); pinta(bola(x - 0.4, y - 0.46, 0.17, 0.13), '#f0c88e', traco('#e2b46a'), l() * 0.6); }
    else if (t === 'shell') { const p = new Path2D(); p.moveTo(x, y); p.arc(x, y - 0.06, 0.24, Math.PI * 1.02, -0.02); p.closePath(); pinta(p, '#ffb3a0', traco('#ffb3a0'), l() * 0.6); risco([[x, y], [x, y - 0.26]], '#e58a78', 0.05); }
    else if (t === 'mailbox') { risco([[x, y], [x, y - 0.5]], '#8a6a52', 0.13); const p = new Path2D(); p.moveTo(x - 0.32, y - 0.45); p.lineTo(x - 0.32, y - 0.72); p.arc(x, y - 0.72, 0.32, Math.PI, 0); p.lineTo(x + 0.32, y - 0.45); p.closePath(); pinta(p, '#ee7358', traco('#ee7358'), l() * 0.75); }
    else if (t === 'sprout') pinta(bola(x, y - 0.12, 0.17, 0.12), '#8ed06a', '#4f9a45', l() * 0.5);
    else { const c = t === 'sellbox' ? '#f5bf52' : '#cf9660', p = caixa(x - 0.34, y - 0.62, 0.68, 0.62, 0.08); pinta(p, c, traco(c), l() * 0.75); pinta(caixa(x - 0.28, y - 0.58, 0.56, 0.18, 0.05), clara(c, 0.45)); risco([[x - 0.3, y - 0.22], [x + 0.3, y - 0.22]], escura(c, 0.25), 0.06); }
  }

  /** Desenha o objeto em (x, y). */
  function objeto(o, x, y, K, liga) {
    const t = o.type, s = hash(o.cx, o.cz, 7);
    if (o.corte !== undefined) { if (t === 'rock') HISTORIA.pedrinha(x, y); else toco(x, y); return; }
    if (t === 'tree' || t === 'pine' || t === 'palm' || t === 'bush') {
      const muda = (o.stage ?? 2) === 0, novo = (o.stage ?? 2) === 1;
      if (muda) { risco([[x, y], [x, y - 0.34]], '#4f9a45', 0.09); pinta(bola(x - 0.12, y - 0.36, 0.16, 0.09, 0.5), '#8ed06a'); pinta(bola(x + 0.13, y - 0.4, 0.16, 0.09, -0.5), '#a8de7c'); return; }
      const e = novo ? 0.62 : 1;
      if (t === 'tree') arvore(x, y, o.fruta ?? 'maca', s, e);
      else if (t === 'pine') pinheiro(x, y, s, e);
      else if (t === 'palm') palmeira(x, y, s);
      else moita(x, y, s, true, novo ? 0.6 : 1);
    } else if (t === 'rock') pedra(x, y, s);
    else if (t.startsWith('flower_')) flor(x, y, o, s);
    else if (t.startsWith('fence') || t === 'porteira') cerca(x, y, o, K, liga);
    else miudeza(x, y, o, s, K);
  }
  return { objeto, pinheiro, moita };
}

/** Meia largura da sombra no chão de cada objeto (0 = sem sombra). */
export const sombraDe = (o) => {
  if (o.corte !== undefined) return 0.36;
  const t = o.type, e = (o.stage ?? 2) === 1 ? 0.6 : (o.stage ?? 2) === 0 ? 0 : 1;
  return t === 'tree' ? 0.95 * e : t === 'pine' || t === 'palm' ? 0.8 * e : t === 'bush' ? 0.56 * e : t === 'parasol' || t === 'placa_ilha' ? 0.75 : t.startsWith('flower_') || t === 'sprout' ? 0 : ['shell', 'galho', 'pedrinha', 'vidrinho', 'horta'].includes(t) ? 0.22 : t.startsWith('fence') || t === 'porteira' ? 0.3 : 0.42;
};
