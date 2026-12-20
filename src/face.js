// Rosto em sprite: olhos, boca e bochechas são desenhos num atlas (canvas), colados em
// adesivos da cabeça (malha "face" do GLB). Trocar a expressão = trocar o UV dos adesivos.
import { CanvasTexture, MeshLambertMaterial, SRGBColorSpace } from 'three';
import { curve } from './material.js';

const CELL = 128, COLS = 8, ROWS = 4;

// Quadros de cada linha do atlas. mirror: o olho direito usa o desenho espelhado.
export const EYES = ['aberto', 'meio', 'fechado', 'feliz', 'surpreso', 'triste'];
export const MOUTHS = ['sorriso', 'aberta', 'aberta2', 'risada', 'o', 'reta', 'triste'];
export const CHEEKS = ['normal', 'forte', 'nada'];
const EYE_MIRROR = new Set(['triste']);
const ROW = { olho: 0, boca: 1, bocaDente: 2, bochecha: 3 };

// Vagas dos adesivos (igual a VAGA em blender/personagens.py).
const OLHO_L = 0, OLHO_R = 1, BOCA = 2, BOCHECHA_L = 3, BOCHECHA_R = 4;

const ESCURO = '#2b201e', IRIS = '#7a5040', TRACO = '#3a2a27';
const LABIO = '#9c4a3e', GOELA = '#7a2e2a', LINGUA = '#f08a8a', BLUSH = '#f39a8e';

// ---------- desenho do atlas ----------
function eyeShape(g, cx, cy, rx, ry) {
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}
function openEye(g, cx, cy, k = 1) {
  const rx = 37 * k, ry = 54 * k;
  const grad = g.createLinearGradient(0, cy - ry, 0, cy + ry);
  grad.addColorStop(0, ESCURO);
  grad.addColorStop(0.55, '#4a3029');
  grad.addColorStop(1, IRIS);
  eyeShape(g, cx, cy, rx, ry);
  g.fillStyle = grad;
  g.fill();
  // brilhos (do mesmo lado nos dois olhos)
  g.fillStyle = '#ffffff';
  eyeShape(g, cx + 11 * k, cy - 21 * k, 12 * k, 16 * k);
  g.fill();
  eyeShape(g, cx - 11 * k, cy + 23 * k, 7 * k, 8 * k);
  g.fill();
}
function arc(g, x0, y0, xm, ym, x1, y1, w = 8, color = TRACO) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(xm, ym, x1, y1);
  g.lineWidth = w;
  g.lineCap = 'round';
  g.strokeStyle = color;
  g.stroke();
}

const drawEye = {
  aberto: (g, cx, cy) => openEye(g, cx, cy),
  meio(g, cx, cy) { // esforço: pálpebra desce até o meio
    g.save();
    g.beginPath();
    g.rect(cx - 50, cy - 8, 100, 80);
    g.clip();
    openEye(g, cx, cy);
    g.restore();
    arc(g, cx - 40, cy - 4, cx, cy - 16, cx + 40, cy - 4, 7);
  },
  fechado: (g, cx, cy) => arc(g, cx - 36, cy - 2, cx, cy + 30, cx + 36, cy - 2), // ‿
  feliz: (g, cx, cy) => arc(g, cx - 36, cy + 12, cx, cy - 34, cx + 36, cy + 12), // ∩
  surpreso(g, cx, cy) {
    eyeShape(g, cx, cy, 36, 50);
    g.fillStyle = '#fffaf2';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = TRACO;
    g.stroke();
    eyeShape(g, cx, cy + 4, 15, 19);
    g.fillStyle = ESCURO;
    g.fill();
    eyeShape(g, cx + 5, cy - 3, 5, 6);
    g.fillStyle = '#ffffff';
    g.fill();
  },
  triste(g, cx, cy) { // canto de fora (direita do desenho) caído
    g.save();
    g.beginPath();
    g.moveTo(cx - 60, cy - 36);
    g.lineTo(cx + 60, cy - 4);
    g.lineTo(cx + 60, cy + 70);
    g.lineTo(cx - 60, cy + 70);
    g.closePath();
    g.clip();
    openEye(g, cx, cy + 4, 0.92);
    g.restore();
    arc(g, cx - 38, cy - 30, cx, cy - 26, cx + 38, cy - 9, 6);
  },
};

/** Desenha a boca e devolve o y do centro da borda de cima (para o dentinho). */
function openMouth(g, cx, cy, w, h, top = 0, tongue = true) {
  g.beginPath();
  g.moveTo(cx - w, cy);
  g.quadraticCurveTo(cx, cy - top, cx + w, cy);
  g.quadraticCurveTo(cx + w * 0.9, cy + h, cx, cy + h);
  g.quadraticCurveTo(cx - w * 0.9, cy + h, cx - w, cy);
  g.closePath();
  g.fillStyle = GOELA;
  g.fill();
  if (tongue) {
    g.save();
    g.clip();
    eyeShape(g, cx, cy + h * 0.95, w * 0.62, h * 0.48);
    g.fillStyle = LINGUA;
    g.fill();
    g.restore();
  }
  g.lineWidth = 4;
  g.lineJoin = 'round';
  g.strokeStyle = '#6b2a25';
  g.stroke();
  return cy - top / 2;
}
const drawMouth = {
  sorriso(g, cx, cy) { arc(g, cx - 40, cy - 6, cx, cy + 20, cx + 40, cy - 6, 7, LABIO); return cy + 7; },
  aberta: (g, cx, cy) => openMouth(g, cx, cy - 8, 26, 30),
  aberta2: (g, cx, cy) => openMouth(g, cx, cy - 14, 32, 44),
  risada: (g, cx, cy) => openMouth(g, cx, cy - 12, 42, 40, 10),
  o(g, cx, cy) {
    eyeShape(g, cx, cy + 4, 14, 18);
    g.fillStyle = GOELA;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#6b2a25';
    g.stroke();
    return cy - 14;
  },
  reta(g, cx, cy) { arc(g, cx - 24, cy + 4, cx, cy + 6, cx + 24, cy + 4, 7, LABIO); return cy + 5; },
  triste(g, cx, cy) { arc(g, cx - 28, cy + 14, cx, cy - 10, cx + 28, cy + 14, 7, LABIO); return cy + 2; },
};
function tooth(g, cx, y) {
  g.beginPath();
  g.roundRect(cx - 9, y + 1, 18, 19, [2, 2, 6, 6]);
  g.fillStyle = '#ffffff';
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = '#d9c7bd';
  g.stroke();
}

function blush(g, cx, cy, a) {
  const r = g.createRadialGradient(cx, cy, 4, cx, cy, 46);
  r.addColorStop(0, `rgba(243,154,142,${a})`);
  r.addColorStop(0.6, `rgba(243,154,142,${a * 0.75})`);
  r.addColorStop(1, 'rgba(243,154,142,0)');
  g.save();
  g.translate(cx, cy);
  g.scale(1, 0.68);
  g.translate(-cx, -cy);
  g.fillStyle = r;
  g.fillRect(cx - 50, cy - 50, 100, 100);
  g.restore();
}
const drawCheek = {
  normal: (g, cx, cy) => blush(g, cx, cy, 0.85),
  forte(g, cx, cy) {
    blush(g, cx, cy, 1);
    for (const dx of [-18, 0, 18]) arc(g, cx + dx - 6, cy + 9, cx + dx, cy, cx + dx + 6, cy - 9, 4, '#e2705a');
  },
  nada() {},
};

function drawAtlas() {
  const c = document.createElement('canvas');
  c.width = CELL * COLS;
  c.height = CELL * ROWS;
  const g = c.getContext('2d');
  const at = (row, i) => [i * CELL + CELL / 2, row * CELL + CELL / 2];
  EYES.forEach((n, i) => drawEye[n](g, ...at(ROW.olho, i)));
  MOUTHS.forEach((n, i) => {
    drawMouth[n](g, ...at(ROW.boca, i));
    const [cx, cy] = at(ROW.bocaDente, i);
    tooth(g, cx, drawMouth[n](g, cx, cy));
  });
  CHEEKS.forEach((n, i) => drawCheek[n](g, ...at(ROW.bochecha, i)));
  return c;
}

let material = null;
/** Material único dos rostos (o atlas é desenhado uma vez). */
export function faceMaterial() {
  if (material) return material;
  const tex = new CanvasTexture(drawAtlas());
  tex.flipY = false; // UV do GLB: v = 0 no alto
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  material = curve(new MeshLambertMaterial({
    map: tex, transparent: true, alphaTest: 0.04, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  }));
  material.name = 'rosto';
  return material;
}

/**
 * Controle de um rosto. kind = nome do modelo (a coelha tem dentinho).
 * set(olhos, boca, bochechas) só mexe no UV quando algo muda.
 */
export function createFace(mesh, kind) {
  mesh.geometry = mesh.geometry.clone(); // UV próprio deste personagem
  const uv = mesh.geometry.attributes.uv;
  const n = uv.count;
  const slot = new Uint8Array(n), lu = new Float32Array(n), lv = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = uv.getX(i), s = Math.min(4, Math.floor(u / 2 + 1e-4));
    slot[i] = s;
    lu[i] = Math.min(1, Math.max(0, u - 2 * s));
    lv[i] = Math.min(1, Math.max(0, uv.getY(i)));
  }
  const mouthRow = kind === 'coelho' ? ROW.bocaDente : ROW.boca;
  let cur = '';

  function set(eyes = 'aberto', mouth = 'sorriso', cheeks = 'normal') {
    const key = eyes + mouth + cheeks;
    if (key === cur) return;
    cur = key;
    const fe = Math.max(0, EYES.indexOf(eyes)), fm = Math.max(0, MOUTHS.indexOf(mouth)), fc = Math.max(0, CHEEKS.indexOf(cheeks));
    for (let i = 0; i < n; i++) {
      let row, col, u = lu[i];
      switch (slot[i]) {
        case OLHO_L: row = ROW.olho; col = fe; break;
        case OLHO_R: row = ROW.olho; col = fe; if (EYE_MIRROR.has(eyes)) u = 1 - u; break;
        case BOCA: row = mouthRow; col = fm; break;
        case BOCHECHA_L: row = ROW.bochecha; col = fc; break;
        default: row = ROW.bochecha; col = fc; u = 1 - u; // BOCHECHA_R
      }
      // 1% de margem: nunca encosta no quadro vizinho
      uv.setXY(i, (col + 0.01 + u * 0.98) / COLS, (row + 0.01 + lv[i] * 0.98) / ROWS);
    }
    uv.needsUpdate = true;
  }
  set();
  return { set, get current() { return cur; } };
}
