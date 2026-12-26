// Rosto em sprite: olhos (com sobrancelha), boca e bochechas são desenhos num atlas (canvas), colados em
// adesivos da cabeça (malha "face" do GLB). Trocar a expressão = trocar o UV dos adesivos.
// O jogador tem um atlas só dele, redesenhado ao trocar o estilo; os vizinhos dividem outro.
import { CanvasTexture, Color, MeshLambertMaterial, SRGBColorSpace } from 'three';
import { curve } from './material.js';

export const EYES = ['aberto', 'meio', 'fechado', 'feliz', 'surpreso', 'triste', 'tonto'];
export const MOUTHS = ['sorriso', 'aberta', 'aberta2', 'risada', 'o', 'reta', 'triste'];
export const CHEEKS = ['normal', 'forte', 'nada'];
export const EYE_STYLES = ['redondo', 'brilhante', 'gatinho', 'sonolento', 'pontinho', 'estrela', 'cilios', 'sereno'];
const DEFAULT_COLOR = '#6b4030';

// Olhos dos vizinhos: [estilo, cor, giro] (giro em rad desfaz a inclinação do adesivo num rosto largo: sem ele o prefeito parece bravo) de cada linha do atlas deles e a linha de cada modelo.
const NPC_EYES = [['redondo', '#6b4030'], ['gatinho', '#4f9a63'], ['redondo', '#5a3a2c', 0.42], ['cilios', '#5a6fae'], ['sereno', '#4f6f4a'], ['brilhante', '#3f6f9a']];
const NPC_ROW = { gato: 1, capivara: 2, urso: 0, ovelha: 3, cachorra: 3, coruja: 0, esquilo: 0, tartaruga: 4, pinguim: 5 };

// Vagas dos adesivos (igual a VAGA em blender/personagens.py).
const BOCHECHA_L = 3; // 0 e 1 olhos, 2 boca, 3 e 4 bochechas

const ESCURO = '#2b201e', TRACO = '#3a2a27', PELO = 'rgba(92,62,50,0.9)';
const LABIO = '#a04c40', GOELA = '#7a2e2a', LINGUA = '#f08a8a';

// ---------- desenho: cada quadro numa folha de 256x256 ----------
// Olho ESQUERDO do personagem: canto de fora à direita. O direito sai espelhado (m = -1),
// menos os brilhos, que ficam do mesmo lado nos dois.
const X = 128, Y = 160;
const tone = (hex, k) => { // k < 0 escurece, k > 0 clareia (em sRGB)
  const c = new Color(hex).convertLinearToSRGB(), t = k < 0 ? 0 : 1, a = Math.abs(k);
  const f = (v) => Math.round((v + (t - v) * a) * 255);
  return `rgb(${f(c.r)},${f(c.g)},${f(c.b)})`;
};
function oval(g, cx, cy, rx, ry, fill, rot = 0) {
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
}
function arc(g, x0, y0, xm, ym, x1, y1, w = 12, color = TRACO) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(xm, ym, x1, y1);
  g.lineWidth = w;
  g.lineCap = 'round';
  g.strokeStyle = color;
  g.stroke();
}
/** Traço que afina na ponta (cílio, rabinho do gatinho). */
function lash(g, x0, y0, xm, ym, x1, y1, w) {
  g.beginPath();
  g.moveTo(x0 - w * 0.5, y0 - w * 0.4);
  g.quadraticCurveTo(xm, ym - w * 0.5, x1, y1);
  g.quadraticCurveTo(xm + w * 0.5, ym + w * 0.6, x0 + w * 0.3, y0 + w * 0.6);
  g.closePath();
  g.fillStyle = TRACO;
  g.fill();
}
function star(g, cx, cy, r, fill, n = 5, inner = 0.45) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, q = i % 2 ? r * inner : r;
    g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
  }
  g.closePath();
  g.fillStyle = fill;
  g.strokeStyle = fill;
  g.lineJoin = 'round';
  g.lineWidth = r * 0.22;
  g.fill();
  g.stroke();
}
function vgrad(g, y0, y1, ...stops) {
  const q = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([t, c]) => q.addColorStop(t, c));
  return q;
}
/** Íris da cor escolhida: escura em cima, clara embaixo, com pupila. */
function iris(g, cx, cy, rx, ry, color, pupil = 0.5) {
  oval(g, cx, cy, rx, ry, vgrad(g, cy - ry, cy + ry, [0, tone(color, -0.62)], [0.45, tone(color, -0.18)], [1, tone(color, 0.42)]));
  if (pupil) oval(g, cx, cy - ry * 0.06, rx * pupil, ry * pupil, tone(color, -0.8));
}

// Olho aberto de cada estilo. o = { color, m }.
const OPEN = {
  redondo(g, { color, m }) {
    oval(g, X, Y + 1, 57, 68, 'rgba(255,250,240,0.92)');
    oval(g, X, Y, 51, 64, ESCURO);
    oval(g, X, Y + 3, 45, 57, vgrad(g, Y - 56, Y + 62, [0, ESCURO], [0.42, tone(color, -0.55)], [1, tone(color, 0.18)]));
    oval(g, X, Y - 2, 24, 31, ESCURO);
    oval(g, X + 16 * m, Y - 25, 15, 19, '#fff');
    oval(g, X - 18 * m, Y + 29, 8, 10, 'rgba(255,255,255,0.9)');
  },
  brilhante(g, { color, m }) {
    oval(g, X, Y, 56, 70, ESCURO);
    iris(g, X, Y + 5, 49, 61, color, 0.46);
    oval(g, X, Y + 44, 30, 15, tone(color, 0.62));
    oval(g, X + 19 * m, Y - 30, 20, 24, '#fff');
    oval(g, X - 24 * m, Y + 20, 11, 13, '#fff');
    oval(g, X + 25 * m, Y + 26, 6, 7, 'rgba(255,255,255,0.9)');
    arc(g, X - 52, Y - 38, X, Y - 98, X + 54, Y - 36, 12);
  },
  gatinho(g, { color, m }) {
    const shape = () => {
      g.beginPath();
      g.moveTo(X - 58, Y + 24);
      g.quadraticCurveTo(X - 40, Y - 52, X + 20, Y - 50);
      g.quadraticCurveTo(X + 52, Y - 46, X + 62, Y - 26);
      g.quadraticCurveTo(X + 52, Y + 50, X - 4, Y + 52);
      g.quadraticCurveTo(X - 42, Y + 50, X - 58, Y + 24);
      g.closePath();
    };
    shape();
    g.fillStyle = '#fffaf0';
    g.fill();
    g.save();
    g.clip();
    oval(g, X + 2, Y, 44, 56, vgrad(g, Y - 56, Y + 56, [0, tone(color, -0.5)], [0.5, color], [1, tone(color, 0.5)]));
    oval(g, X + 2, Y, 14, 44, ESCURO);
    g.restore();
    oval(g, X + 2 + 18 * m, Y - 22, 12, 15, '#fff');
    oval(g, X + 2 - 18 * m, Y + 24, 6, 7, 'rgba(255,255,255,0.9)');
    arc(g, X - 58, Y + 24, X - 42, Y + 50, X - 4, Y + 52, 4);
    // delineado que sobe para fora
    g.beginPath();
    g.moveTo(X - 62, Y + 28);
    g.quadraticCurveTo(X - 42, Y - 56, X + 20, Y - 55);
    g.quadraticCurveTo(X + 56, Y - 54, X + 94, Y - 64);
    g.quadraticCurveTo(X + 82, Y - 32, X + 58, Y - 20);
    g.quadraticCurveTo(X + 46, Y - 40, X + 18, Y - 40);
    g.quadraticCurveTo(X - 34, Y - 38, X - 62, Y + 28);
    g.closePath();
    g.fillStyle = TRACO;
    g.fill();
  },
  sonolento(g, { color, m }) {
    g.save();
    g.beginPath();
    g.rect(X - 80, Y - 12, 160, 110);
    g.clip();
    oval(g, X, Y + 2, 50, 58, ESCURO);
    iris(g, X, Y + 5, 43, 50, color, 0.5);
    g.restore();
    oval(g, X + 17 * m, Y + 6, 11, 10, '#fff');
    oval(g, X - 16 * m, Y + 34, 6, 6, 'rgba(255,255,255,0.85)');
    arc(g, X - 58, Y - 6, X, Y - 22, X + 60, Y - 2, 14);
    arc(g, X - 34, Y - 36, X, Y - 46, X + 36, Y - 34, 6, 'rgba(92,62,50,0.55)'); // dobra da pálpebra
  },
  pontinho(g, { color, m }) {
    oval(g, X, Y + 4, 29, 37, tone(color, -0.52));
    oval(g, X + 9 * m, Y - 9, 9, 11, '#fff');
  },
  estrela(g, { color, m }) {
    oval(g, X, Y, 55, 67, ESCURO);
    iris(g, X, Y + 4, 48, 59, color, 0);
    star(g, X, Y + 6, 34, '#fff3b0');
    oval(g, X + 25 * m, Y - 36, 11, 13, '#fff');
    oval(g, X - 28 * m, Y + 34, 6, 7, 'rgba(255,255,255,0.9)');
  },
  cilios(g, o) {
    lash(g, X + 26, Y - 52, X + 48, Y - 66, X + 60, Y - 88, 14);
    lash(g, X + 38, Y - 38, X + 64, Y - 44, X + 82, Y - 60, 14);
    lash(g, X + 44, Y - 20, X + 70, Y - 18, X + 90, Y - 28, 13);
    OPEN.redondo(g, o);
    arc(g, X - 44, Y - 28, X - 20, Y - 76, X + 14, Y - 66, 10);
    arc(g, X + 14, Y - 66, X + 40, Y - 56, X + 48, Y - 22, 12);
  },
  sereno(g, { color, m }) {
    oval(g, X, Y + 2, 58, 52, '#fffaf0');
    g.save();
    g.clip();
    iris(g, X, Y + 2, 36, 46, color, 0.5);
    g.fillStyle = 'rgba(58,42,39,0.18)';
    g.fillRect(X - 70, Y - 60, 140, 34);
    g.restore();
    oval(g, X + 13 * m, Y - 16, 11, 13, '#fff');
    oval(g, X - 12 * m, Y + 22, 6, 6, 'rgba(255,255,255,0.9)');
    arc(g, X - 60, Y - 2, X - 48, Y - 58, X + 2, Y - 54, 11);
    arc(g, X + 2, Y - 54, X + 48, Y - 52, X + 64, Y - 8, 13);
    arc(g, X - 34, Y + 50, X, Y + 60, X + 34, Y + 50, 4, 'rgba(92,62,50,0.6)');
  },
};
// Largura dos traços de olho fechado de cada estilo.
const WIDE = { pontinho: 36, redondo: 48, sonolento: 54 };

function brow(g, eyes) {
  const [y0, c, y1] = {
    aberto: [56, 34, 66], meio: [60, 40, 68], fechado: [60, 40, 70],
    feliz: [54, 24, 54], surpreso: [48, 14, 48], triste: [44, 42, 74], tonto: [52, 40, 70],
  }[eyes];
  arc(g, X - 42, y0, X + 2, c, X + 48, y1, 9, PELO);
}
function outerLashes(g, y, up) {
  lash(g, X + 38, y, X + 58, y + 6 * up, X + 76, y + 20 * up, 11);
  lash(g, X + 26, y + 12, X + 44, y + 12 + 14 * up, X + 56, y + 12 + 30 * up, 11);
}
const EYE = {
  aberto: (g, style, o) => OPEN[style](g, o),
  meio(g, style, o) { // pálpebra desce até o meio
    if (style === 'sonolento') { arc(g, X - 54, Y + 14, X, Y + 34, X + 56, Y + 14, 14); return; }
    const w = WIDE[style] ?? 54;
    g.save();
    g.beginPath();
    g.rect(0, Y - 8, 256, 120);
    g.clip();
    OPEN[style](g, o);
    g.restore();
    arc(g, X - w - 4, Y - 2, X, Y - 20, X + w + 4, Y - 2, 12);
    if (style === 'gatinho') lash(g, X + 52, Y - 4, X + 74, Y - 8, X + 92, Y - 24, 13);
    if (style === 'cilios') outerLashes(g, Y - 6, -0.7);
  },
  fechado(g, style) { // ‿
    const w = WIDE[style] ?? 54;
    arc(g, X - w, Y, X, Y + w * 0.8, X + w, Y, 13);
    if (style === 'cilios') outerLashes(g, Y + 8, 0.9);
    if (style === 'gatinho') lash(g, X + w - 4, Y + 2, X + w + 18, Y - 4, X + w + 34, Y - 18, 13);
  },
  feliz(g, style) { // ∩
    const w = WIDE[style] ?? 54;
    arc(g, X - w, Y + 22, X, Y - w * 1.05, X + w, Y + 22, 14);
    if (style === 'cilios') outerLashes(g, Y - 6, -0.9);
    if (style === 'gatinho') lash(g, X + w - 6, Y + 14, X + w + 16, Y + 6, X + w + 32, Y - 10, 13);
  },
  surpreso(g, style, o) {
    if (style === 'pontinho') { oval(g, X, Y, 24, 30, tone(o.color, -0.52)); oval(g, X + 7 * o.m, Y - 11, 7, 9, '#fff'); return; }
    oval(g, X, Y, 54, 66, '#fffaf2');
    g.lineWidth = 9;
    g.strokeStyle = TRACO;
    g.stroke();
    if (style === 'gatinho') oval(g, X, Y + 4, 10, 30, ESCURO);
    else { iris(g, X, Y + 4, 25, 31, o.color, 0.55); if (style === 'estrela') star(g, X, Y + 5, 15, '#fff3b0'); }
    oval(g, X + 9 * o.m, Y - 9, 8, 10, '#fff');
    if (style === 'cilios') { lash(g, X + 36, Y - 48, X + 54, Y - 60, X + 66, Y - 78, 12); lash(g, X + 48, Y - 28, X + 70, Y - 34, X + 86, Y - 46, 12); }
  },
  tonto(g) { // espiral
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 3.7, q = 3 + (i / 60) * 57;
      g.lineTo(X + Math.cos(a) * q * 0.9, Y + Math.sin(a) * q);
    }
    g.lineWidth = 13;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = TRACO;
    g.stroke();
  },
  triste(g, style, o) { // canto de fora caído
    const top = style === 'sonolento' ? 12 : 0;
    g.save();
    g.beginPath();
    g.moveTo(0, Y - 62 + top);
    g.lineTo(256, Y + 4 + top);
    g.lineTo(256, 256);
    g.lineTo(0, 256);
    g.closePath();
    g.clip();
    g.translate(X, Y + 6);
    g.scale(0.94, 0.94);
    g.translate(-X, -Y);
    OPEN[style](g, o);
    g.restore();
    if (style !== 'pontinho') arc(g, X - 48, Y - 42 + top, X + 6, Y - 42 + top, X + 54, Y - 12 + top, 11);
    oval(g, X - 14 * o.m, Y + 46, 9, 7, 'rgba(255,255,255,0.75)'); // olho marejado
  },
};
function drawEye(g, style, color, eyes, m) {
  g.save();
  if (m < 0) { g.translate(256, 0); g.scale(-1, 1); }
  EYE[eyes](g, style, { color, m });
  brow(g, eyes);
  g.restore();
}

/** Boca aberta; devolve o y do centro da borda de cima (para o dentinho). */
function openMouth(g, cx, cy, w, h, top = 0, tongue = true) {
  const shape = () => {
    g.beginPath();
    g.moveTo(cx - w, cy);
    g.quadraticCurveTo(cx, cy - top, cx + w, cy);
    g.bezierCurveTo(cx + w * 0.98, cy + h * 0.75, cx + w * 0.55, cy + h, cx, cy + h);
    g.bezierCurveTo(cx - w * 0.55, cy + h, cx - w * 0.98, cy + h * 0.75, cx - w, cy);
    g.closePath();
  };
  shape();
  g.fillStyle = GOELA;
  g.fill();
  if (tongue) {
    g.save();
    g.clip();
    oval(g, cx, cy + h * 1.0, w * 0.66, h * 0.48, LINGUA);
    g.restore();
    shape(); // a língua trocou o contorno
  }
  g.lineWidth = 8;
  g.lineJoin = 'round';
  g.strokeStyle = '#6b2a25';
  g.stroke();
  return cy - top / 2;
}
let smile = 13; // traço do sorriso: fino no jogador, cuja boca ocupa uma vaga maior
const MOUTH = {
  sorriso(g, cx, cy) { arc(g, cx - 66, cy - 12, cx, cy + 42, cx + 66, cy - 12, smile, LABIO); return cy + 14; },
  aberta: (g, cx, cy) => openMouth(g, cx, cy - 18, 50, 58),
  aberta2: (g, cx, cy) => openMouth(g, cx, cy - 30, 60, 90),
  risada: (g, cx, cy) => openMouth(g, cx, cy - 26, 82, 82, 18),
  o(g, cx, cy) {
    oval(g, cx, cy + 8, 27, 35, GOELA);
    g.lineWidth = 8;
    g.strokeStyle = '#6b2a25';
    g.stroke();
    return cy - 27;
  },
  reta(g, cx, cy) { arc(g, cx - 44, cy + 8, cx, cy + 12, cx + 44, cy + 8, 13, LABIO); return cy + 10; },
  triste(g, cx, cy) { arc(g, cx - 50, cy + 28, cx, cy - 22, cx + 50, cy + 28, 13, LABIO); return cy + 3; },
};
function tooth(g, cx, y) {
  g.beginPath();
  g.roundRect(cx - 17, y + 2, 34, 34, [4, 4, 11, 11]);
  g.fillStyle = '#ffffff';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#d9c7bd';
  g.stroke();
}
function blush(g, a, rgb = '245,138,128') {
  const r = g.createRadialGradient(X, X, 8, X, X, 104);
  r.addColorStop(0, `rgba(${rgb},${a})`);
  r.addColorStop(0.55, `rgba(${rgb},${a * 0.7})`);
  r.addColorStop(1, `rgba(${rgb},0)`);
  g.save();
  g.translate(0, 40);
  g.scale(1, 0.69);
  g.fillStyle = r;
  g.fillRect(16, 16, 224, 224);
  g.restore();
}
const CHEEK = {
  normal: (g, k) => blush(g, 0.62, k),
  forte(g, k) {
    blush(g, 0.95, k);
    for (const dx of [-38, 0, 38]) arc(g, X + dx - 10, X + 16, X + dx, X, X + dx + 10, X - 16, 8, '#e2705a');
  },
  nada() {},
};

// ---------- boca e bochecha à escolha (só no jogador) ----------
/** Jeito da boca: muda o sorriso e o que aparece nele. m = nome do quadro. */
const BOCAS = {
  normal: (g, m) => { MOUTH[m](g, X, X); },
  dentinho: (g, m) => tooth(g, X, MOUTH[m](g, X, X)),
  presinha(g, m) {
    const y = MOUTH[m](g, X, X);
    g.beginPath();
    g.moveTo(X + 16, y - 2);
    g.lineTo(X + 42, y - 6);
    g.lineTo(X + 31, y + 25);
    g.closePath();
    g.fillStyle = '#fff';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.strokeStyle = '#c9b3a8';
    g.stroke();
    g.fill();
  },
  gatinho(g, m) {
    if (m !== 'sorriso' && m !== 'reta') { MOUTH[m](g, X, X); return; }
    for (const k of [-1, 1]) arc(g, X + 62 * k, X - 10, X + 40 * k, X + 48, X, X - 8, 11, LABIO);
  },
  linguinha(g, m) {
    if (m === 'sorriso') {
      g.beginPath();
      g.moveTo(X + 2, X + 12);
      g.lineTo(X + 42, X + 6);
      g.bezierCurveTo(X + 48, X + 50, X + 8, X + 56, X + 2, X + 12);
      g.fillStyle = LINGUA;
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = '#c4605e';
      g.stroke();
    }
    MOUTH[m](g, X, X);
  },
};
const pinta = (g, cor, pts, r) => { for (const [x, y] of pts) oval(g, X + x, X + y, r, r, cor); };
/** Enfeite da bochecha, por cima do corado. cor = '#rrggbb'. */
const BOCHECHAS = {
  rosada() {},
  nada() {},
  sardas: (g, cor) => pinta(g, tone(cor, -0.35), [[-52, 2], [-20, 14], [12, 0], [44, 12], [-36, 34], [-2, 38], [30, 36]], 8.5),
  risquinhos(g, cor) { for (const y of [-26, 6, 38]) arc(g, X - 46, X + y, X, X + y - 5, X + 50, X + y - 12, 11, tone(cor, -0.1)); },
  coracao(g, cor) {
    g.beginPath();
    g.moveTo(X, X + 48);
    g.bezierCurveTo(X - 92, X - 6, X - 44, X - 66, X, X - 24);
    g.bezierCurveTo(X + 44, X - 66, X + 92, X - 6, X, X + 48);
    g.fillStyle = cor;
    g.fill();
  },
  estrela: (g, cor) => star(g, X, X + 4, 52, cor),
  bolinha: (g, cor) => oval(g, X, X + 6, 52, 46, cor),
};
export const BOCA_ESTILOS = Object.keys(BOCAS), BOCHECHA_ESTILOS = Object.keys(BOCHECHAS);
const rgbDe = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join();

// ---------- atlas ----------
/**
 * Folha de quadros. cell(nome) = casa de cada quadro ("e0L:aberto", "m:sorriso", "d:sorriso" com dentinho, "c:normal").
 * sets = [[estilo, cor], ...]: um jogo de olhos por linha.
 */
function makeAtlas(sets, size, teeth) {
  let extra = null; // { boca, bochecha, cor }: só no atlas do jogador
  const cells = new Map(), draw = [];
  const add = (name, fn) => { cells.set(name, draw.length); draw.push(fn); };
  sets.forEach((_, s) => {
    const olho = (e, m) => (g) => {
      const [estilo, cor, giro = 0] = sets[s];
      if (giro) { g.translate(X, X); g.rotate(giro * m); g.translate(-X, -X); }
      drawEye(g, estilo, cor, e, m);
    };
    for (const e of EYES) add(`e${s}L:${e}`, olho(e, 1));
    for (const e of EYES) add(`e${s}R:${e}`, olho(e, -1));
  });
  const eyeCells = draw.length;
  for (const n of MOUTHS) add('m:' + n, (g) => BOCAS[extra?.boca ?? 'normal'](g, n));
  if (teeth) for (const n of MOUTHS) add('d:' + n, (g) => tooth(g, X, MOUTH[n](g, X, X)));
  for (const n of CHEEKS) {
    add('c:' + n, (g) => {
      const b = extra?.bochecha ?? 'rosada', cor = extra?.cor;
      if (b === 'rosada' || (n === 'forte' && b !== 'nada')) CHEEK[n](g, b === 'rosada' && cor ? rgbDe(cor) : undefined);
      if (cor) BOCHECHAS[b](g, cor);
    });
  }

  const cols = 8, rows = Math.ceil(draw.length / cols);
  const canvas = document.createElement('canvas');
  canvas.width = cols * size;
  canvas.height = rows * size;
  const g = canvas.getContext('2d');
  function paint(from, to) {
    smile = teeth ? 13 : 10;
    for (let i = from; i < to; i++) {
      const x = (i % cols) * size, y = Math.floor(i / cols) * size;
      g.clearRect(x, y, size, size);
      g.save();
      g.beginPath();
      g.rect(x, y, size, size);
      g.clip();
      g.translate(x, y);
      g.scale(size / 256, size / 256);
      draw[i](g);
      g.restore();
    }
  }
  paint(0, draw.length);

  const tex = new CanvasTexture(canvas);
  tex.flipY = false; // UV do GLB: v = 0 no alto
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const material = curve(new MeshLambertMaterial({
    map: tex, transparent: true, alphaTest: 0.04, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  }));
  material.name = 'rosto';
  return {
    material, cells, cols, rows,
    setEyes(style, color) { sets[0] = [style, color]; paint(0, eyeCells); tex.needsUpdate = true; },
    setExtra(e) { extra = e; paint(eyeCells, draw.length); tex.needsUpdate = true; },
  };
}

let shared = null;
const npcAtlas = () => (shared ??= makeAtlas(NPC_EYES, 192, true));
/** Material dos rostos dos vizinhos (o atlas é desenhado uma vez). */
export function faceMaterial() { return npcAtlas().material; }

const goodStyle = (s) => (EYE_STYLES.includes(s) ? s : EYE_STYLES[0]);
const goodColor = (c) => (/^#[0-9a-f]{6}$/i.test(c ?? '') ? c : DEFAULT_COLOR);

/**
 * Controle de um rosto. kind = nome do modelo (a coelha tem dentinho).
 * set(olhos, boca, bochechas) só mexe no UV quando algo muda.
 * setStyle(estilo, cor) troca os olhos do jogador; nos vizinhos não faz nada.
 */
export function createFace(mesh, kind, { style, color } = {}) {
  const own = kind === 'player';
  let look = [goodStyle(style), goodColor(color)];
  const atlas = own ? makeAtlas([look], 256, false) : npcAtlas();
  mesh.material = atlas.material;
  let uv, n, slot, lu, lv, pronta = null;
  /** Usa esta malha de adesivos (cada focinho tem a sua, com a boca no lugar). O UV é próprio deste personagem. */
  function carrega(geo) {
    if (pronta) mesh.geometry.dispose();
    pronta = geo;
    mesh.geometry = geo.clone();
    uv = mesh.geometry.attributes.uv;
    n = uv.count;
    slot = new Uint8Array(n); lu = new Float32Array(n); lv = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = uv.getX(i), s = Math.min(4, Math.floor(u / 2 + 1e-4));
      slot[i] = s;
      lu[i] = Math.min(1, Math.max(0, u - 2 * s));
      lv[i] = Math.min(1, Math.max(0, uv.getY(i)));
    }
  }
  carrega(mesh.geometry);
  const row = own ? 0 : NPC_ROW[kind] ?? 0;
  const mouths = kind === 'coelho' ? 'd:' : 'm:';
  let cur = '';

  const pick = (list, name) => (list.includes(name) ? name : list[0]);
  let ultimo = ['aberto', 'sorriso', 'normal'];
  function set(eyes = 'aberto', mouth = 'sorriso', cheeks = 'normal') {
    const key = eyes + mouth + cheeks;
    if (key === cur) return;
    cur = key;
    ultimo = [eyes, mouth, cheeks];
    const e = pick(EYES, eyes), c = atlas.cells;
    const at = [c.get(`e${row}L:${e}`), c.get(`e${row}R:${e}`), c.get(mouths + pick(MOUTHS, mouth))];
    at[3] = at[4] = c.get('c:' + pick(CHEEKS, cheeks));
    for (let i = 0; i < n; i++) {
      const s = slot[i], cell = at[s];
      const u = s > BOCHECHA_L ? 1 - lu[i] : lu[i]; // a bochecha direita é o espelho
      // 1% de margem: nunca encosta no quadro vizinho
      uv.setXY(i, ((cell % atlas.cols) + 0.01 + u * 0.98) / atlas.cols, (Math.floor(cell / atlas.cols) + 0.01 + lv[i] * 0.98) / atlas.rows);
    }
    uv.needsUpdate = true;
  }
  function setStyle(style, color) {
    if (!own) return;
    const next = [goodStyle(style), goodColor(color)];
    if (next[0] === look[0] && next[1] === look[1]) return;
    look = next;
    atlas.setEyes(...next);
  }
  /** Guarda-roupa (outfit.js): malha dos adesivos e enfeites { boca, bochecha, cor }. */
  function veste(geo, extra) {
    if (geo && geo !== pronta) { carrega(geo); cur = ''; set(...ultimo); }
    const k = JSON.stringify(extra);
    if (own && k !== vestido) { vestido = k; atlas.setExtra(extra); }
  }
  let vestido = 'null';
  set();
  if (own) {
    mesh.userData.veste = veste;
    if (mesh.userData.rosto) veste(...mesh.userData.rosto);
  }
  return { set, setStyle, veste, dispose() { if (own) { atlas.material.map.dispose(); atlas.material.dispose(); mesh.geometry.dispose(); } }, get current() { return cur; }, get style() { return own ? look[0] : NPC_EYES[row][0]; } };
}
