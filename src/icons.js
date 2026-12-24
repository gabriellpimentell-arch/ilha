// Ícones do jogo: SVG desenhados por código, todos com a mesma "mão".
// Cada forma sai de V() ou tubo(): degradê, faixa de sombra embaixo à direita, luz em cima à esquerda
// e contorno escuro da própria cor. Os ids internos ganham um número novo a cada ícone inserido na página.
import { KINDS } from './core.js';

// ---------------------------------------------------------------- CORES
const T = '#4a3a35'; // olhos e traços
const COR = {
  folha: '#7fcb57', folhaE: '#4fa64c', madeira: '#dba468', tronco: '#a06c44', terra: '#b07f52',
  sol: '#ffcb4d', tijolo: '#ea6a55', creme: '#fff3da', agua: '#56c5dc', rosa: '#f88fb0', roxo: '#a981e0',
  aco: '#b7c8d3', ferro: '#74879a', branco: '#fffdf8', kraft: '#efd6a4', papel: '#fff8e6', azul: '#5a9ff0',
};
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hex = (v) => `#${v.map((n) => Math.round(cl(n, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
function hsl(c) {
  const [r, g, b] = rgb(c).map((v) => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
  const h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
}
function deHsl(h, s, l) {
  const f = (n) => { const k = (n + h / 30 + 12) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return hex([f(0), f(8), f(4)]);
}
const guarda = (fn) => { const m = new Map(); return (c) => m.get(c) ?? (m.set(c, fn(c)), m.get(c)); };
/** Contorno: a própria cor, bem escura (amarelo vira castanho; branco vira um marrom macio). */
const escuro = guarda((c) => {
  const [h, s, l] = hsl(c);
  if (s < 0.2 || l > 0.93) return l > 0.8 ? '#93776b' : l > 0.45 ? '#4c5566' : '#33303d';
  const g = h > 32 && h < 80 ? h - 20 : h > 80 && h < 170 ? h + 14 : h;
  return deHsl(g, cl(s * 0.72, 0.3, 0.62), 0.2 + 0.15 * l);
});
/** Sombra: mais escura e um pouco mais fria. */
const sombra = guarda((c) => {
  const [h, s, l] = hsl(c);
  if (l > 0.9) return mix(c, '#c9a58c', 0.42);
  return deHsl((h > 30 && h < 80 ? h - 12 : h > 80 && h < 170 ? h + 12 : h > 340 || h <= 30 ? h - 6 + 360 : h + 8) % 360, cl(s * 0.95), l * 0.76);
});
const claro = guarda((c) => mix(c, '#fffbe0', 0.42));

// ---------------------------------------------------------------- PINCÉIS (tela de 64 x 64, luz do alto à esquerda)
const LINHA = 2.35;
let defs = [], conta = 0, giro = 0, vira = 1;
const n1 = (v) => +(+v).toFixed(1);
/** Vetor da tela visto de dentro de um grupo girado ou espelhado: a luz não gira com o desenho. */
function luz(x, y) {
  const a = (-giro * Math.PI) / 180;
  return [n1((x * Math.cos(a) - y * Math.sin(a)) * vira), n1(x * Math.sin(a) + y * Math.cos(a))];
}
function grad(c) {
  const [x, y] = luz(0.35, 0.5), id = `§g${c.slice(1)}${n1(x)}${n1(y)}`.replace(/[.-]/g, '_');
  if (!defs.some((d) => d.includes(`"${id}"`))) {
    defs.push(`<linearGradient id="${id}" x1="${n1(0.5 - x)}" y1="${n1(0.5 - y)}" x2="${n1(0.5 + x)}" y2="${n1(0.5 + y)}"><stop offset="0" stop-color="${claro(c)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, sombra(c), 0.55)}"/></linearGradient>`);
  }
  return `url(#${id})`;
}
/** Luz macia em volta de lâmpadas. */
function clarao(x, y, r, c) {
  const id = `§r${conta++}`;
  defs.push(`<radialGradient id="${id}"><stop offset=".3" stop-color="${c}" stop-opacity=".6"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`);
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
}
/** Volume: forma fechada com degradê, sombra, luz e contorno. `dentro`: desenho recortado pela forma. */
function V(d, c, { w = LINHA, dentro = '', b = 1, linha = escuro(c), regra = '' } = {}) {
  const id = `§c${conta++}`, [sx, sy] = luz(-2.6 * b, -3.2 * b), [lx, ly] = luz(1.5 * b, 1.7 * b), fora = `M-60-60H130V130H-60z${d}`;
  defs.push(`<clipPath id="${id}"><path d="${d}" ${regra && `clip-rule="${regra}"`}/></clipPath>`);
  const faixa = (x, y, cor, o) => `<path d="${fora}" fill-rule="evenodd" fill="${cor}" opacity="${o}" transform="translate(${x} ${y})"/>`;
  return `<path d="${d}" fill="${grad(c)}" ${regra && `fill-rule="${regra}"`}/><g clip-path="url(#${id})">${dentro}${b ? faixa(sx, sy, sombra(c), 0.62) + faixa(lx, ly, '#fff', 0.42) : ''}</g>`
    + (w ? `<path d="${d}" stroke="${linha}" stroke-width="${w}"/>` : '');
}
/** Traço. */
const L = (d, c = T, w = 2.4, o = 1) => `<path d="${d}" stroke="${c}" stroke-width="${w}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
/** Mancha chapada, sem contorno. */
const F = (d, c, o = 1) => `<path d="${d}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
/** Cabo roliço com contorno. */
function tubo(d, c, w = 5, linha = escuro(c)) {
  const [x, y] = luz(-w * 0.13, -w * 0.16), t = (k) => `transform="translate(${n1(x * k)} ${n1(y * k)})"`;
  return L(d, linha, n1(w + LINHA * 1.9)) + L(d, sombra(c), w) + `<path d="${d}" stroke="${c}" stroke-width="${n1(w * 0.68)}" ${t(1)}/><path d="${d}" stroke="${claro(c)}" stroke-width="${n1(w * 0.24)}" ${t(1.8)}/>`;
}
const elip = (x, y, rx, ry = rx) => `M${n1(x - rx)} ${n1(y)}a${n1(rx)} ${n1(ry)} 0 1 1 ${n1(rx * 2)} 0a${n1(rx)} ${n1(ry)} 0 1 1 ${n1(-rx * 2)} 0z`;
const ret = (x, y, w, h, r) => `M${n1(x + r)} ${n1(y)}h${n1(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n1(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n1(2 * r - w)}a${r} ${r} 0 0 1 ${-r} ${-r}v${n1(2 * r - h)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const O = (x, y, rx, c, ry = rx, o) => V(elip(x, y, rx, ry), c, o);
const R = (x, y, w, h, r, c, o) => V(ret(x, y, w, h, r), c, o);
/** Ponto chapado. */
const D = (x, y, r, c = T, ry = r, o = 1) => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(r)}" ry="${n1(ry)}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
/** Brilho de vidro ou verniz: gota inclinada e pinguinho. */
const B = (x, y, r = 4, a = -40, p = true) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="#fff"><ellipse rx="${r}" ry="${n1(r * 0.5)}" opacity=".85"/>${p ? `<circle cx="${n1(-r * 1.65)}" r="${n1(r * 0.3)}" opacity=".8"/>` : ''}</g>`;
const bri = (d, w = 3, o = 0.75) => L(d, '#fff', w, o);
const G = (t, s) => `<g transform="${t}">${s}</g>`;
/** Grupo girado ou espelhado (recebe função: a luz é calculada para o ângulo). */
function roda(a, x, y, fn) { giro += a * vira; const s = fn(); giro -= a * vira; return G(`rotate(${a} ${x} ${y})`, s); }
function espelho(x, fn) { vira *= -1; const s = fn(); vira *= -1; return G(`translate(${2 * x} 0) scale(-1 1)`, s); }
/** Encolhe em volta do centro, com ajuste (dx,dy). */
const cabe = (k, dx, dy, s) => G(`translate(${n1(32 - 32 * k + dx)} ${n1(32 - 32 * k + dy)}) scale(${k})`, s);
const par = (x, fn) => fn() + espelho(x, fn);
const mini = (id, x, y, k) => G(`translate(${x} ${y}) scale(${k})`, DESENHOS[id]());

// ---------------------------------------------------------------- PEÇAS QUE SE REPETEM
const olho = (x, y, r = 3) => D(x, y, r, '#3d2f35', r * 1.12) + D(x + r * 0.32, y - r * 0.42, r * 0.4, '#fff') + D(x - r * 0.3, y + r * 0.45, r * 0.2, '#fff', r * 0.2, 0.7);
const bochecha = (x, y, r = 3) => D(x, y, r, '#ff8f8f', r * 0.65, 0.6);
const riso = (x, y, w = 3, c = T) => L(`M${x - w} ${y}q${w} ${n1(w * 1.1)} ${w * 2} 0`, c, 2);
/** Folha a partir do pezinho (x,y), apontando para a direita. */
const folha = (x, y, a = 0, k = 1, c = COR.folha) => G(`translate(${x} ${y}) scale(${k})`, roda(a, 0, 0, () => V('M0 0C3-9 12-11 20-8 18 1 9 6 0 0z', c, { w: n1(LINHA / k), dentro: L('M1-.5C7-3 12-5 17-6.5', sombra(c), 1.6) })));
function flor(x, y, r, c, miolo = COR.sol, n = 5, w = LINHA) {
  const q = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, a]; });
  const p = q.map(([a, b]) => elip(a, b, r * 0.72)).join('');
  return L(p, escuro(c), w * 2) + q.map(([a, b]) => D(a, b, r * 0.72, grad(c))).join('')
    + q.map(([, , a]) => L(`M${n1(x + Math.cos(a) * r * 0.6)} ${n1(y + Math.sin(a) * r * 0.6)}L${n1(x + Math.cos(a) * r * 1.05)} ${n1(y + Math.sin(a) * r * 1.05)}`, sombra(c), n1(r * 0.17), 0.75)).join('')
    + q.map(([a, b]) => D(a - r * 0.25, b - r * 0.32, r * 0.2, '#fff', r * 0.15, 0.75)).join('') + O(x, y, r * 0.5, miolo, r * 0.5, { w: w * 0.8, b: 0.4 });
}
/** Saquinho de semente: papel, topo dobrado na cor e o desenho na frente. */
const saquinho = (faixa, desenho) => D(15, 57, 2.6, '#8a5a38', 1.8) + D(51, 57.5, 2.2, '#8a5a38', 1.6)
  + V('M14 17h36l3 36c0 3-2 5-5 5H16c-3 0-5-2-5-5z', COR.kraft, { dentro: F('M9 40c14 6 32 6 46 0v20H9z', mix(COR.kraft, faixa, 0.35)) })
  + V('M15 6l4.5 3L24 6l4 3 4-3 4 3 4-3 4.5 3L49 6l2 14H13z', faixa) + L('M17 15.5h30', '#fff', 2, 0.8) + desenho;
const pacoteFlor = (c, miolo) => saquinho(c, L('M32 46v9', escuro(COR.folhaE), 6) + L('M32 46v9', COR.folha, 2.6) + folha(33, 54, -8, 0.6) + espelho(32, () => folha(33, 54, -8, 0.6)) + flor(32, 36, 7.6, c, miolo));
const pacoteFruta = (c, id) => saquinho(c, mini(id, 13.5, 21, 0.58));

const peixe = (corpo, c, { cauda, barb = [], corB = sombra(c), dentro = '', olhoEm = [48, 30, 3.4], frente = '', brilho = [34, 23, 5, -14] }) => V(cauda, corB, { b: 0.7 })
  + barb.map((d) => V(d, corB, { b: 0.7 })).join('') + V(corpo, c, { dentro }) + frente + olho(...olhoEm) + B(...brilho);
const escama = (x, y, c, r = 3) => L(`M${x} ${y - r}q${r} ${r} 0 ${2 * r}`, c, 2, 0.8);

const borboleta = (c, c2, pinta) => L('M30 18c-1-6-4-9-9-10M34 18c1-6 4-9 9-10', T, 2.4) + D(20.5, 8, 2.2) + D(43.5, 8, 2.2)
  + par(32, () => V('M31 34c-15 0-20 7-16 15 4 7 14 4 17-9z', c2) + V('M31 31C26 13 8 8 5 18c-3 11 6 20 26 19z', c, { dentro: F('M0 8h12c-4 6-3 16 4 24H0z', sombra(c), 0.8) + D(18, 22, 4.5, c2) + D(9, 17, 1.6, '#fff') + D(9.5, 24, 1.6, '#fff') }) + D(20, 46, 2.8, pinta))
  + V('M32 17c4 0 5 4 5 8v15c0 5-2 10-5 10s-5-5-5-10V25c0-4 1-8 5-8z', '#7a5a50', { b: 0.6 }) + olho(30, 23, 1.5) + olho(34.3, 23, 1.5);

// ---- bloco isométrico: `topo` é desenhado num quadrado chato de 40 x 40
const ISO = 'matrix(.72 .375 -.72 .375 32 7)';
const iso = (x, y) => [n1(32 + (x - y) * 0.72), n1(7 + (x + y) * 0.375)];
const TOPO = 'M32 7L60.8 22 32 37 3.2 22z';
function cubo(c, lado, topo = '', { emPe = '', faces = '', franja = null, alto = 16 } = {}) {
  const id = `§c${conta++}`, corL = escuro(lado);
  defs.push(`<clipPath id="${id}"><path d="${TOPO}"/></clipPath>`);
  let s = F(`M3.2 22L32 37v${alto}L3.2 ${22 + alto}z`, mix(lado, sombra(lado), 0.25)) + F(`M60.8 22L32 37v${alto}L60.8 ${22 + alto}z`, mix(sombra(lado), escuro(lado), 0.12)) + faces;
  s += L(`M3.2 22v${alto}L32 ${37 + alto} 60.8 ${22 + alto}V22`, corL, LINHA);
  if (franja) { // grama escorrendo pela beirada
    let d = 'M3.2 22'; const n = 5;
    for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) {
      const p = (t) => (l ? [32 + 28.8 * t, 37 - 15 * t] : [3.2 + 28.8 * t, 22 + 15 * t]), a = p((i + 1) / n), m = p((i + 0.5) / n), h = [7, 9.5, 6.5, 9, 7.5][i];
      d += `Q${n1(m[0])} ${n1(m[1] + h * 1.5)} ${n1(a[0])} ${n1(a[1] + 1.5)}`;
    }
    s += `<path d="${d}V22L32 7z" fill="${sombra(franja)}" stroke="${escuro(franja)}" stroke-width="2"/>`;
  }
  return s + `<path d="${TOPO}" fill="${grad(c)}"/><g clip-path="url(#${id})">${G(ISO, topo)}</g>`
    + L('M5 22.5L32 36.3 59 22.5', '#fff', 1.3, 0.4) + L(TOPO, escuro(franja ?? c), LINHA) + emPe;
}
/** Pedra ou peça chata, com relevo (no quadrado de 40). */
const peca = (d, c, k = 1) => G(`translate(${k} ${k})`, F(d, escuro(c), 0.5)) + F(d, c) + L(d, '#fff', 0.9, 0.35);
const pr = (x, y, w, h, r, c, k) => peca(ret(x, y, w, h, r), c, k);
const po = (x, y, r, c, ry = r, k) => peca(elip(x, y, r, ry), c, k);
/** Tufo de grama em pé, no ponto (x,y) do quadrado. */
function tufo(x, y, c, k = 1) {
  const [a, b] = iso(x, y);
  return G(`translate(${a} ${b}) scale(${k})`, `<path d="M-3 1C-4-3-6-5-7-6c4 0 5 2 5.5 4C-1.5-6-.5-8 1-10c1 3 1 6 .5 8C3-5 5-6 7-6 5-4 4-2 3 1z" fill="${c}" stroke="${mix(escuro(c), c, 0.25)}" stroke-width="1.15"/>`);
}
const florzinha = (x, y, c, m = COR.sol) => { const [a, b] = iso(x, y); return L(`M${a} ${b}v-4`, COR.folhaE, 1.6) + flor(a, n1(b - 5), 2.7, c, m, 5, 0.8); };
const GRAOS = [[5, 8], [12, 4], [20, 7], [29, 5], [36, 11], [8, 18], [16, 14], [25, 15], [34, 20], [5, 28], [13, 25], [21, 23], [30, 28], [37, 31], [9, 35], [18, 33], [26, 36]];
const graos = (c, r = 0.9, o = 0.8) => GRAOS.map(([x, y], i) => D(x, y, r * (i % 3 ? 1 : 1.5), c, undefined, o)).join('');

const altoFalante = () => R(6, 23, 14, 18, 4, '#7f93a8') + V('M17 23L32 11c2-1.5 4-.5 4 2v38c0 2.5-2 3.5-4 2L17 41z', COR.sol) + B(24, 23, 3.2, -40, false);
const relogioSol = (n, r1, r2, w) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return `M${n1(32 + Math.cos(a) * r1)} ${n1(31 + Math.sin(a) * r1)}L${n1(32 + Math.cos(a) * r2)} ${n1(31 + Math.sin(a) * r2)}`; }).join('');
const estrela = (x, y, R1, R2, n = 5) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = (i / n) * Math.PI - Math.PI / 2, r = i % 2 ? R2 : R1; return `${n1(x + Math.cos(a) * r)} ${n1(y + Math.sin(a) * r)}`; }).join('L')}z`;
const tela = (d, r = 0) => V(d, '#8edcf0', { w: 2, b: 0.6, dentro: D(46, 18 + r, 4.5, '#ffe07a') + F(`M0 ${44 + r}q14-14 26-4t38-6v34H0z`, '#7fcb57') + F(`M0 ${50 + r}q20-8 64-1v14H0z`, '#f4dda4') });

const CORACAO = 'M32 57C21 50 5 39 5 24 5 14 12 8 20 8c5 0 9.5 2.5 12 7 2.5-4.5 7-7 12-7 8 0 15 6 15 16 0 15-16 26-27 33z';

// ---------------------------------------------------------------- DESENHOS
const maca = (c) => V('M32 19c-6-6-23-5-23 14 0 14 10 24 17 24 3 0 4-1.5 6-1.5S35 57 38 57c7 0 17-10 17-24 0-19-17-20-23-14z', c, { dentro: F('M22 19q10 8 20 0l-4-8H26z', sombra(c), 0.6) })
  + tubo('M32 20c0-5 1-8 4-11', COR.tronco, 3) + folha(36, 14, 6, 0.95) + B(20, 29, 5, -55);
const cacho = [[17, 24], [29, 22], [41, 23], [50, 27], [22, 33], [34, 32], [45, 35], [27, 42], [39, 43], [32, 51]];
const frascoAlto = 'M22 13v7c-5 2-9 6-9 12v20c0 3 3 6 6 6h26c3 0 6-3 6-6V32c0-6-4-10-9-12v-7z';

const DESENHOS = {
  // ---- frutas
  fruit: () => maca('#f0564c'),
  orange: () => O(32, 36, 22.5, '#ff9f35', 21.5, { dentro: [[41, 44], [48, 38], [35, 50], [44, 30], [28, 46], [50, 30]].map(([x, y]) => D(x, y, 1.2, '#d9731a')).join('') }) + V(estrela(32, 17, 5.5, 2.6), COR.folhaE, { w: 2, b: 0.3 })
    + folha(33, 15, 0, 0.95) + B(20, 28, 5, -50),
  pear: () => V('M32 14c-8 0-8 8-10 14-2 7-10 10-10 19s8 11 20 11 20-2 20-11-8-12-10-19c-2-6-2-14-10-14z', '#cfdb4e', { dentro: D(48, 50, 13, '#f0b24a', 12, 0.45) + [[38, 44], [30, 50], [43, 51], [36, 36]].map(([x, y]) => D(x, y, 1.1, '#93a02a')).join('') })
    + tubo('M32 16c0-4 1-7 3-10', COR.tronco, 3) + folha(35, 13, 8, 0.9, COR.folhaE) + B(22, 39, 5, -62),
  grape: () => tubo('M33 18c0-5 0-8 3-11', COR.tronco, 3) + V('M34 17C27 5 13 6 9 13c6 9 16 10 25 4z', COR.folha, { dentro: L('M13 13c7 0 13 2 19 4', sombra(COR.folha), 1.8) })
    + cacho.map(([x, y], i) => O(x, y + 1, 8, i % 3 ? '#9a68d4' : '#8857c6', 8, { w: 2.4, b: 0.8 }) + B(x - 2.5, y - 2, 2, -45, false)).join(''),
  banana: () => V('M39 9c4-3 9-1 8 4 6 18-6 41-33 43-6 0-7-6-2-8C31 42 40 30 39 9z', '#ffcf3a') + V('M39 10c-9 1-10 5-12 11C22 34 14 39 8 40c-5 1-4 8 1 9 19 2 32-14 33-34z', '#ffdc4e', { dentro: L('M38 17C35 32 24 43 9 45', '#e2a41f', 2.2) })
    + V('M37 5c3-2 9-1 9 2l1 8c-3 2-8 2-11-1z', '#9a7440', { b: 0.6 }) + F('M7 41c-3 1-2 7 1 7l2-3z', '#7a5a35') + F('M12 49c-3 1-3 6 1 6.5l1.5-3z', '#7a5a35') + B(29, 29, 4.5, -60),
  watermelon: () => roda(-12, 32, 32, () => V('M4 24c0-2 1-3 3-3h50c2 0 3 1 3 3 0 18-12 31-28 31S4 42 4 24z', '#4fa64c', { dentro: ['M12 24q2 20 14 32', 'M52 24q-2 20-14 32', 'M32 40v18'].map((d) => L(d, '#2f7d3c', 4)).join('') })
    + F('M8.5 22.5h47C55.5 38 45 49 32 49S8.5 38 8.5 22.5z', '#eef8cf') + V('M12 22.5h40C52 35 43 44.5 32 44.5S12 35 12 22.5z', '#f8606a', { w: 0 }) + L('M4 24c0-2 1-3 3-3h50c2 0 3 1 3 3', escuro('#4fa64c'), LINHA)
    + [[21, 28], [32, 27], [43, 28], [26.5, 35], [37.5, 35]].map(([x, y]) => D(x, y, 1.8, '#4a2a30', 2.6)).join('') + bri('M16 26c1 5 3 8 6 11', 2.6, 0.6)),
  strawberry: () => V('M32 58C17 54 6 38 10 26c4-10 15-9 22-6 7-3 18-4 22 6 4 12-7 28-22 32z', '#f2485a', { dentro: [[19, 31], [32, 30], [45, 31], [25, 40], [39, 40], [32, 49], [14, 38], [50, 38]].map(([x, y]) => D(x, y + 0.8, 1.7, '#b52a45', 2.5) + D(x, y, 1.5, '#ffd76a', 2.2)).join('') })
    + V('M32 24c-4 6-10 6-13 2-3 1-7-1-8-4 5-5 11-6 16-4l5-8 5 8c5-2 11-1 16 4-1 3-5 5-8 4-3 4-9 4-13-2z', COR.folha) + tubo('M32 15c0-4 1-6 3-8', COR.folhaE, 3) + B(17, 34, 3.6, -70),
  cherry: () => tubo('M20 38C22 24 30 14 40 9M44 40C46 28 44 17 40 9', COR.folhaE, 3) + folha(39, 11, 24, 0.95) + O(19, 45, 13, '#e8364f', 12.5) + O(45, 46, 12.5, '#f04a5c', 12) + D(20, 35, 3, '#a81f3c', 1.4) + D(45, 36.5, 3, '#a81f3c', 1.4) + B(13, 40, 3.6, -45) + B(39, 41, 3.4, -45),
  peach: () => V('M31 18c-5-4-23-3-23 16 0 13 12 23 25 23 14 0 23-10 23-23 0-19-18-20-25-16z', '#ffb07c', { dentro: D(50, 40, 19, '#f5646e', 20, 0.4) + D(54, 42, 13, '#ef4f64', 15, 0.35) + L('M31 18c8 9 9 24 3 38', '#d9635a', 2.6) + L('M29 18c7 9 8 22 3 37', '#ffd9b5', 1.5, 0.7) })
    + tubo('M31 19c0-4 1-6 3-9', COR.tronco, 3) + folha(34, 14, 10, 0.95) + espelho(31, () => folha(33, 15, 22, 0.6, COR.folhaE)) + B(18, 29, 5, -50),

  // ---- lanches
  suco: () => tubo('M36 26l6-19h9', COR.rosa, 3.6) + V('M12 18h36l-4 36c0 2-2 4-5 4H21c-3 0-5-2-5-4z', '#dff3f5', { dentro: F('M8 27q12-4 22 0t24 0v34H8z', '#ffab32') + F('M8 27q12-4 22 0t24 0v3q-12 4-24 0t-22 0z', '#ffd06a') + R(22, 33, 9, 9, 2, '#fff0c8', { w: 0, b: 0.6 }) + R(33, 40, 8, 8, 2, '#fff0c8', { w: 0, b: 0.6 }) })
    + O(14, 19, 10.5, '#ff9f35') + D(14, 19, 7.6, '#ffe2a0') + [0, 60, 120].map((a) => `<path d="M14 12.5v13" stroke="#ff9f35" stroke-width="1.8" transform="rotate(${a} 14 19)"/>`).join('') + bri('M20 35l2 16', 3.2),
  sanduiche: () => R(6, 45, 52, 12, 6, '#eab061') + V('M7 40h50v7H7z', '#f08d84', { b: 0.6 }) + V('M8 34h48L45 45l-8-7H14z', COR.sol, { b: 0.6 })
    + V('M5 32c4-4 7 0 11-1.5s7-1.5 11 0 7 1.5 11 0 6-1.5 10 0 7-2.5 11 1.5c0 6-5 5-9 4-4 3-7 3-11 0-4 3-7 3-11 0-4 3-7 3-11 0-5 2-12 2-12-4z', COR.folha, { b: 0.7 })
    + V('M6 27C6 15 16 10 32 10s26 5 26 17c0 4-3 5-6 5H12c-3 0-6-1-6-5z', '#f0b566') + [[22, 18], [32, 15], [42, 18], [29, 23], [38, 24], [49, 24]].map(([x, y], i) => `<g transform="rotate(${i * 25 - 40} ${x} ${y})">${D(x, y, 2.1, '#fff0cf', 1.3)}</g>`).join('') + B(16, 21, 3.6, -40),
  sorvete: () => V('M18 33h28L34 58c-.8 1.6-3.2 1.6-4 0z', '#e3a55c', { dentro: L('M22 32l14 20M31 32l9 13M42 32L28 52M33 32l-9 13', '#b8752f', 2) }) + V('M13 30c-3-5 1-9 4-9h30c3 0 7 4 4 9-1 4-5 4-7 1-2 4-6 5-8 1-2 3-6 3-8 0-2 4-6 3-8-1-2 3-6 3-7-1z', '#fff1d2')
    + V('M18 22c-2-10 5-16 14-16s16 6 14 16c-1 4-5 4-7 1-2 3-5 3-7 0-2 3-5 3-7 0-2 3-6 3-7-1z', COR.rosa) + O(37, 7, 4.6, '#ee3f52') + L('M24 13l2 2M41 14l-2 2M33 17l2-1M28 20l-1-2', '#fff', 2.2, 0.9) + B(23, 15, 0.1) + bri('M22 17c0-3 1-5 3-6.5', 2.8),

  // ---- remédios
  med_vitamina: () => R(17, 5, 30, 13, 4, COR.branco) + L('M24 9v6M32 9v6M40 9v6', '#d5c3b4', 2) + V('M15 18h34c3 1 5 4 5 7v27c0 3-3 6-6 6H16c-3 0-6-3-6-6V25c0-3 2-6 5-7z', '#ff9438', { dentro: F('M0 29h64v19H0z', '#fff6e0') + L('M0 29h64M0 48h64', '#f26a4c', 2) })
    + roda(-28, 32, 38.5, () => V('M25 33.5h7v10h-7a5 5 0 0 1 0-10z', '#ee5563', { w: 2, b: 0.5 }) + V('M32 33.5h7a5 5 0 0 1 0 10h-7z', '#ffffff', { w: 2, b: 0.5 })) + bri('M15.5 24v3M15.5 51v1', 3),
  med_cha: () => V('M46 28c14-3 14 19-3 18l1-5c8 0 8-9 1-8z', '#6fcdb6', { b: 0.5 }) + V('M10 24h38v14c0 11-7 18-19 18S10 49 10 38z', '#7fd8c2', { dentro: F('M8 41q12 5 42 0v20H8z', '#5cbfa8', 0.6) }) + O(29, 24, 19, '#8fe0cd', 5.5, { b: 0.5 }) + D(29, 24.5, 15, '#c98a3c', 3.4) + D(24, 24, 5, '#e7b465', 1.2)
    + folha(29, 47, -52, 0.8) + espelho(29, () => folha(29, 47, -52, 0.8, COR.folhaE)) + L('M22 15c-3-3 3-5 0-9M31 15c-3-3 3-5 0-9M40 15c-3-3 3-5 0-9', '#a9cfc6', 3, 0.9) + bri('M15 32v7', 3.2) + V('M8 56h42l-3 3H11z', '#ffffff', { b: 0, w: 2.2 }),
  med_tonico: () => R(24, 4, 16, 11, 3, '#d99a5a') + V(frascoAlto, '#d9c6f5', { dentro: F('M8 33q12-4 24 0t24 0v30H8z', '#9a63dd') + D(24, 42, 2, '#d9bff7') + D(41, 51, 2.4, '#d9bff7') + D(21, 52, 1.5, '#d9bff7') + F('M8 33q12-4 24 0t24 0v3q-12 4-24 0t-24 0z', '#c39af0') }) + R(20, 14, 24, 6, 3, '#c9a7ee', { b: 0.5 })
    + V(estrela(33, 44, 9.5, 4.8), COR.sol, { w: 2.2, b: 0.6 }) + bri('M18 32v12', 3),
  med_adubo: () => V('M13 23c-2 8-6 16-4 27 1 6 4 8 8 8h30c4 0 7-2 8-8 2-11-2-19-4-27z', '#e2bd84', { dentro: L('M18 24c-3 10-4 20-3 33M46 24c3 10 4 20 3 33', '#c2945a', 2) }) + V('M17 18c0-4 4-3 6-6 3-5 14-5 17 0 2 3 7 2 7 6z', '#7a4f35', { b: 0.6 }) + D(27, 13, 1.5, '#b98a5a') + D(36, 11.5, 1.7, '#b98a5a') + R(9, 17, 46, 8, 4, '#cfa264', { b: 0.6 })
    + O(32, 42, 12.5, '#fff8e6', 12, { w: 2.2, b: 0.5 }) + L('M32 50V40', COR.folhaE, 3) + folha(32, 42, -18, 0.55) + espelho(32, () => folha(32, 40, -18, 0.55)) + bri('M14 34c-1 4-1 8-1 11', 2.6),

  // ---- achados
  shell: () => V('M32 56c-5 0-7-2-9-5C12 47 3 34 6 24c2-5 6-6 9-4 0-7 6-10 11-7 2-6 10-6 12 0 5-3 11 0 11 7 3-2 7-1 9 4 3 10-6 23-17 27-2 3-4 5-9 5z', '#ffac9c', { dentro: L('M32 52V13M28 51L17 20M36 51l11-31M24 49L8 28M40 49l16-21', '#dd7468', 2.6) + F('M10 26q22-8 44 0l-2 5q-20-7-40 0z', '#ffd6c8', 0.55) })
    + V('M22 50c6-3 14-3 20 0l-3 7c-4 2-10 2-14 0z', '#ffe9da', { b: 0.6 }) + B(16, 25, 3.4, -60),
  flower: () => tubo('M32 34c0 9 1 15 0 23', COR.folhaE, 3.6) + folha(33, 53, -14, 0.95) + espelho(32, () => folha(33, 54, -14, 0.85, COR.folhaE)) + flor(32, 23, 11, '#f7708f'),
  boot: () => V('M16 9h25v24c2 7 18 5 18 17v5H16z', '#b0794c', { dentro: F('M34 40c8-5 25-1 27 12v6H34z', '#9a6238', 0.55) }) + V('M14 52h46v3c0 2-2 3-4 3H18c-2 0-4-1-4-3z', '#5f463f', { b: 0.6 }) + R(13, 5, 31, 10, 4.5, '#cf9c68')
    + roda(-12, 24, 41, () => R(18, 36, 11, 11, 2, '#6fb0d4', { w: 2, b: 0.5 }) + L('M17 39h3M17 44h3M27 39h3M27 44h3', '#fff', 1.5)) + L('M33 21h9M33 27h9M35 33l8-1', '#fff0d0', 2.6) + D(33, 21, 1.6, '#7a4a2a') + D(33, 27, 1.6, '#7a4a2a') + bri('M21 19v10', 3),
  bouquet: () => cabe(0.88, 0, 3.5, folha(14, 28, 200, 0.8, COR.folhaE) + folha(50, 28, -20, 0.8, COR.folhaE) + folha(30, 14, -80, 0.7) + V('M10 30l44 0L37 58H27z', '#bfe3f7', { dentro: F('M32 30L10 28 27 60z', '#dff3fd') + L('M32 32l-3 26', '#8fc3e0', 2) })
    + flor(18, 24, 7, COR.sol, '#ea6a55') + flor(46, 24, 7, COR.roxo) + flor(32, 15, 7.4, '#f0564c') + flor(32, 30, 7, '#fffaf0') + par(32, () => V('M32 47c-3-6-13-8-13-1 0 6 9 7 13 1z', COR.rosa, { w: 2.3, b: 0.6 }) + V('M31 47l-7 9 4 1 4-8z', COR.rosa, { w: 2.2, b: 0.4 })) + O(32, 47, 3.2, '#ef6a94', 3.2, { w: 2.2, b: 0.3 })),

  // ---- achados do deserto
  flor_cacto: () => V('M9 47C4 36 12 28 21 31c8 3 10 13 8 22-5 6-15 5-20-6z', COR.folhaE, { dentro: L('M14 37v5M20 35v5M17 45v5M24 43v5', '#e9f7b8', 2) }) + V('M55 47c5-11-3-19-12-16-8 3-10 13-8 22 5 6 15 5 20-6z', COR.folha, { dentro: L('M50 37v5M44 35v5M47 45v5M40 43v5', '#f4fbd0', 2) })
    + V('M20 57c-2-11 3-19 12-19s14 8 12 19c-6 3-18 3-24 0z', '#66b957', { dentro: L('M27 46v5M37 46v5M32 51v5', '#f4fbd0', 2) }) + flor(32, 22, 11.5, '#ff7fae', COR.sol, 7) + D(28.6, 20.8, 1.1, '#e08a1e') + D(34, 19.8, 1.1, '#e08a1e') + D(32.4, 24.2, 1.1, '#e08a1e'),
  casca_dourada: () => V('M32 7c5 0 7 2 9 4 9 5 15 15 15 27 0 13-9 20-22 20h-4C17 58 8 51 8 38c0-12 6-22 15-27 2-2 4-4 9-4z', '#ffc63a', { dentro: F('M18 5h28l-3 13q-11 6-22 0z', '#ee9f2c', 0.75) + L('M21 17q11 6 22 0', '#c77f16', 2.4) + L('M32 20v40', '#c77f16', 2.6) + L('M13 30q9 0 15 6M11 43q9-2 17 4M51 30q-9 0-15 6M53 43q-9-2-17 4', '#dd9a22', 2.4) + [[22, 27], [42, 27], [19, 38], [45, 38], [23, 50], [41, 50]].map(([x, y]) => D(x, y, 2.6, '#fff0b0', 2, 0.85)).join('') })
    + V('M53 6l2.2 5.3L60.5 13.5 55.2 15.7 53 21l-2.2-5.3L45.5 13.5l5.3-2.2z', '#fff6c8', { w: 1.8, b: 0 }) + B(17, 26, 4, -62),
  areia_estelar: () => clarao(32, 34, 29, '#ffe9a0') + V('M5 53c3-6 9-8 13-15 4-6 8-13 14-13s10 7 14 13c4 7 10 9 13 15-7 6-47 6-54 0z', '#f0c98a', { dentro: L('M12 50q10-6 20-2t21-1M20 40q8-4 14-1t11 0', '#d39d58', 2.2) + [[24, 46], [38, 44], [31, 53], [46, 51], [17, 52], [31, 35]].map(([x, y], i) => D(x, y, i % 2 ? 1.6 : 2.2, i % 3 ? '#fffbe0' : '#9fd9fa')).join('') })
    + V(estrela(32, 17, 11.5, 5.6), '#ffe27a', { w: 2.4, b: 0.7 }) + V(estrela(11, 27, 5, 2.4), '#9fd9fa', { w: 1.9, b: 0 }) + V(estrela(53, 29, 5.6, 2.6), '#f9bccb', { w: 1.9, b: 0 }),
  ambar: () => V('M32 5c6 8 20 18 20 33 0 13-9 21-20 21s-20-8-20-21C12 23 26 13 32 5z', '#ff9f2e', { dentro: D(38, 45, 15, '#ffd05a', 13, 0.65) + D(23, 48, 1.6, '#ffe9b0') + D(43, 34, 1.9, '#ffe9b0') + D(27, 25, 1.3, '#ffe9b0') + G('translate(24.5 49) scale(1.05)', F('M0 0C-3-12 4-22 17-24 19-10 13 0 0 0z', '#a85a18', 0.9) + L('M1-1C6-8 9-14 14-20M5-7v-8M5-7l8-1M9-13l5-1', '#ffc766', 1.4)) }) + B(21, 33, 5, -66),

  // ---- sementes
  seed_tree: () => pacoteFruta('#e2574c', 'fruit'),
  seed_orange: () => pacoteFruta('#ff9f35', 'orange'),
  seed_pear: () => pacoteFruta('#a9c23a', 'pear'),
  seed_cherry: () => pacoteFruta('#f79ab8', 'cherry'),
  seed_peach: () => pacoteFruta('#ffa184', 'peach'),
  seed_banana: () => pacoteFruta('#4fa64c', 'banana'),
  seed_red: () => pacoteFlor('#f0564c'),
  seed_yellow: () => pacoteFlor('#ffc933', '#d9803a'),
  seed_blue: () => pacoteFlor('#5a9ff0'),
  seed_pink: () => pacoteFlor('#f88fb0'),
  seed_white: () => pacoteFlor('#fffaf2'),
  seed_purple: () => pacoteFlor('#a274de'),

  // ---- enfeites
  fence: () => R(3, 22, 58, 9, 4, COR.madeira) + R(3, 39, 58, 9, 4, COR.madeira) + [10, 27, 44].map((x) => V(`M${x} 15c0-3 3-6 5-6s5 3 5 6v43H${x}z`, '#c98b52', { dentro: L(`M${x + 3.5} 18v30M${x + 7} 34v22`, '#a86c38', 1.5) }) + D(x + 5, 26.5, 1.5, '#6b4526') + D(x + 5, 43.5, 1.5, '#6b4526')).join(''),
  fence_white: () => R(3, 24, 58, 7, 3, '#efe6d6') + R(3, 43, 58, 7, 3, '#efe6d6') + [6, 20, 34, 48].map((x) => V(`M${x} 17l5-8 5 8v41H${x}z`, '#fffdf6', { b: 0.8 })).join(''),
  lamp: () => V('M20 58c0-4 5-5 8-6h8c3 1 8 2 8 6z', COR.ferro, { b: 0.6 }) + R(29, 32, 6, 22, 1, COR.ferro, { b: 0.6 }) + clarao(32, 25, 27, '#ffdf70') + V('M20 17h24l-4 17H24z', '#ffe070', { dentro: D(32, 25, 6, '#fffbe0', 8) }) + L('M32 17v17', escuro(COR.ferro), 2) + R(22, 32, 20, 5, 2.5, COR.ferro, { b: 0.5 }) + V('M16 18c2-8 9-11 16-11s14 3 16 11z', '#5f7488') + O(32, 6, 3, COR.sol, 3, { w: 2.2, b: 0.3 }) + bri('M24.5 21l1.5 8', 2.6),
  bench: () => [12, 46].map((x) => V(`M${x} 15h6v42h-6z`, COR.ferro, { b: 0.6 })).join('') + R(5, 13, 54, 9, 4, COR.madeira) + R(5, 25, 54, 9, 4, COR.madeira) + V('M8 38h48l4 8c0 2-1 3-3 3H7c-2 0-3-1-3-3z', '#eab874', { dentro: L('M4 43.5h56', '#b8793e', 2) }) + [15, 49].map((x) => D(x, 17.5, 1.5, '#6b4526') + D(x, 29.5, 1.5, '#6b4526')).join('') + bri('M10 16.5h9', 2.2),
  flowerpot: () => folha(34, 34, -50, 0.9, COR.folhaE) + espelho(32, () => folha(34, 34, -50, 0.9)) + folha(42, 36, -12, 0.8) + espelho(32, () => folha(42, 36, -12, 0.8, COR.folhaE)) + flor(16.5, 24, 6, COR.sol, '#d9803a') + flor(47.5, 24, 6, COR.roxo) + flor(32, 17, 7.2, '#f7708f') + V('M15 42h34l-4 14c-.6 1.5-2 2-4 2H23c-2 0-3.4-.5-4-2z', '#e0805a', { dentro: L('M12 50q5-4 10 0t10 0 10 0 10 0', '#ffd9b0', 2.4) }) + R(11, 35, 42, 9, 4, '#ee9468'),
  parasol: () => D(32, 57, 15, '#f1d99a', 3) + tubo('M32 26v31', '#fff0d2', 4) + V('M4 34C5 16 17 8 32 8s27 8 28 26c-5-4-9-4-13 0-5-4-10-4-15 0-5-4-10-4-15 0-4-4-8-4-13 0z', '#fffaf0', { dentro: F('M32 8C21 12 17 22 17 34c5-4 10-4 15 0z', '#ee6058') + F('M32 8c22 0 28 14 28 26-5-4-9-4-13 0C47 22 43 12 32 8z', '#ee6058') + L('M32 8v26M32 8C21 12 17 22 17 34M32 8c11 4 15 14 15 26', '#a8383a', 1.6, 0.5) }) + O(32, 7, 3.2, COR.sol, 3.2, { w: 2.2, b: 0.3 }) + B(17, 19, 4, -45),
  isca: () => tubo('M30 36c1-8-8-9-6-18 2-7 11-7 16-2 3 3 7 3 10 0', '#f58a96', 7.5) + L('M22.5 24l5-2M30 11.5l1.5 4M41 15l2-4', '#c9546a', 2) + olho(50, 15, 1.7) + V('M10 37h44v16c0 4-10 6-22 6s-22-2-22-6z', '#a9cbdc', { dentro: F('M8 43h48v9q-24 6-48 0z', '#f6bb42') }) + V('M10 37c1-6 8-5 11-7 5-3 10 1 16-1 6-1 15 0 17 8-3 6-41 6-44 0z', '#855738', { b: 0.6 }) + D(20, 35, 1.6, '#b98a5a') + D(43, 34, 1.8, '#b98a5a') + roda(0, 32, 48, () => L('M24 49c3-4 8-4 11 0-3 4-8 4-11 0zM35 49l4-3v6z', '#fff', 2)) + bri('M14.5 43v9', 2.6),

  // ---- peixes
  fish_sardinha: () => peixe('M11 35C22 22 46 21 60 34 47 49 23 48 11 35z', '#8fbfe0', { cauda: 'M15 35L3 23c2 8 2 16 0 25z', barb: ['M28 26l8-9 6 9z', 'M30 44l4 8 6-9z'], corB: '#5d93bd', dentro: F('M8 37c18 7 34 7 54-2v20H8z', '#f3fafd') + [[22, 31], [28, 29], [34, 28.5], [40, 29]].map(([x, y]) => D(x, y, 1.8, '#4478a4')).join('') + L('M47 27c-3 4-3 10 0 14', '#5d93bd', 2.2), olhoEm: [53, 32, 2.7], brilho: [27, 26, 0.1] }) + riso(56, 37, 1.5),
  fish_tilapia: () => peixe('M12 36C18 21 30 15 41 16c12 2 20 11 20 20s-9 19-22 19c-12 0-22-6-27-19z', '#9dbb8f', { cauda: 'M16 36L3 21c-1 10-1 20 0 31z', barb: ['M17 26l2-13 7 5 3-9 6 6 5-7 6 10z', 'M28 51l3 9 11-6z'], corB: '#6f9468', dentro: F('M10 44c18 8 36 6 54-4v20H10z', '#e6efcf', 0.8) + L('M24 20v32M32 17v38M40 16v10', '#6f9468', 3.4, 0.7), olhoEm: [51, 31, 3.2], frente: L('M44 24c-3 6-3 14 0 20', '#577a52', 2.2) + V('M31 37c-6-1-9 6-3 9 4 0 6-4 7-7z', '#6f9468', { w: 2, b: 0.4 }), brilho: [34, 22, 3.6, -14] }) + riso(56, 40, 2) + bochecha(50, 39, 2.6),
  fish_palhaco: () => peixe('M12 35c6-13 15-18 26-18 14 0 23 8 23 18s-9 18-23 18c-11 0-20-5-26-18z', '#ff7f32', { cauda: 'M16 35C12 25 2 22 3 31c0 3 1 3 1 4s-1 2-1 4c-1 9 9 6 13-4z', barb: ['M24 20c2-11 12-11 20-2z', 'M26 50c2 11 11 10 17 2z'], corB: '#ff9c46', dentro: L('M42 14c-7 13-7 28 0 42M24 14c-5 13-5 28 0 42', '#4a2a30', 11) + L('M42 14c-7 13-7 28 0 42M24 14c-5 13-5 28 0 42', '#fff', 7.5), olhoEm: [51, 31, 3.2], frente: V('M31 34c7-4 9 5 1 7z', '#ff9c46', { w: 2, b: 0.4 }), brilho: [33, 22, 2.6, -10, false] }) + riso(55.5, 39, 2) + bochecha(50, 38, 2.6),
  fish_baiacu: () => {
    let s = '';
    for (let i = 0; i < 14; i++) { const a = i * 25.7 + 10; s += `<path d="M30 12l4-10 4 10z" fill="#ffe39a" stroke="${escuro('#ffcf55')}" stroke-width="2.2" transform="rotate(${n1(a)} 34 34)"/>`; }
    return cabe(0.86, 1, -1, V('M14 34L3 25v18z', '#f0b03c', { b: 0.6 }) + s + O(34, 34, 23, '#ffcf55', 22.5, { dentro: F('M8 40q26 9 52 0v24H8z', '#fff8e4') + [[24, 22], [33, 18], [20, 31], [30, 27]].map(([x, y]) => D(x, y, 2.6, '#dc9a2c')).join('') })
      + olho(38, 31, 3.8) + olho(52, 31, 3.2) + O(46, 40, 3.2, '#f07f92', 2.6, { w: 2, b: 0.3 }) + bochecha(37, 40) + V('M27 38c-7-3-11 6-4 10z', '#f0b03c', { w: 2.2, b: 0.4 }) + B(24, 19, 0.1) + bri('M17 26c1-3 3-5 5-7', 3));
  },
  fish_dourado: () => peixe('M17 33c7-10 16-14 26-13 10 1 16 6 18 13-4 8-12 13-22 13-9 0-17-5-22-13z', '#ffbe2e', { cauda: 'M21 33C13 27 9 11 3 9c1 10 3 17 7 24-4 7-6 14-7 24 6-3 10-18 18-24z', barb: ['M27 24c3-14 15-17 25-12l-6 11z', 'M29 43c0 11 7 13 13 13l1-11z'], corB: '#f58f2e', dentro: F('M14 38q24 10 48 0v12H14z', '#fff0b0', 0.7) + [[27, 33], [34, 28], [34, 37], [41, 32]].map(([x, y]) => escama(x, y, '#d9811f')).join(''), olhoEm: [52, 30.5, 3], brilho: [35, 24.5, 3, -14, false] })
    + V('M54 5l1.8 4.2L60 11l-4.2 1.8L54 17l-1.8-4.2L48 11l4.2-1.8z', '#fff6c8', { w: 1.8, b: 0 }) + riso(56, 37, 1.7),
  fish_polvo: () => V('M17 32c0 9-13 8-13 16 0 6 7 6 9 1 1 6 1 10 7 10s6-5 7-10c1 5 1 9 5 9s4-4 5-9c1 5 1 10 7 10s6-4 7-10c2 5 9 5 9-1 0-8-13-7-13-16z', '#e2658c') + V('M11 25C11 11 20 5 32 5s21 6 21 20c0 10-7 18-21 18s-21-8-21-18z', '#f283a6', { dentro: D(42, 12, 3, '#ffb3c8') + D(48, 19, 2, '#ffb3c8') + D(38, 8, 1.6, '#ffb3c8') })
    + olho(24, 28, 3.8) + olho(40, 28, 3.8) + bochecha(18, 34) + bochecha(46, 34) + O(32, 35, 2.6, '#c9466f', 2.8, { w: 1.8, b: 0 }) + [[19, 53], [32, 52.5], [45, 53]].map(([x, y]) => D(x, y, 1.7, '#ffc4d6')).join('') + B(20, 15, 4, -45),
  fish_lua: () => V('M22 20C20 13 16 6 11 3c-2 9 1 17 6 23zM22 45c-2 6-6 12-11 15-2-9 1-15 6-21z', '#7e97c9') + V('M15 15C7 21 5 42 15 50c4 4 11 5 18 5 16 0 27-9 27-22S49 11 33 11c-7 0-14 1-18 4z', '#a9bfe8', { dentro: F('M15 12C6 21 5 42 15 52c-3-5 1-8 0-13-1-4 2-5 0-10-1-5 3-9 0-17z', '#7e97c9') + [[27, 19, 3.2], [38, 45, 4], [26, 43, 2.4], [36, 17, 2], [30, 50, 1.5]].map(([x, y, r]) => D(x, y, r, '#dce7fb')).join('') })
    + V('M30 31c-8-2-10 8-2 9z', '#7e97c9', { w: 2.2, b: 0.4 }) + olho(47, 28, 3.8) + riso(54, 38, 2) + bochecha(46, 38) + B(28, 27, 0.1) + bri('M36 15.5c3-.6 6-.2 9 1', 2.6),
  fish_tubarao: () => V('M15 36L3 15c0 10 1 16 5 21-3 5-4 9-4 16z', '#6f8ea6') + V('M27 25C27 15 31 8 39 4c-1 8 2 14 6 20z', '#6f8ea6') + V('M12 36c11-14 37-18 49-4-1 13-12 20-23 19-11 0-20-5-26-15z', '#8fb0c6', { dentro: F('M10 40c16 7 32 5 54-4v22H10z', '#fbfeff') }) + V('M29 43c-1 9-5 13-10 16 7 1 16-2 20-12z', '#6f8ea6', { b: 0.6 })
    + L('M38 29v7M33.5 30v6', '#55738a', 2.2) + V('M44 40c5 2 10 1 15-2-2 7-10 9-15 2z', '#c4495c', { w: 2, b: 0 }) + F('M47 41l1.8 3 1.8-3zM52 41l1.6 2.6L55 40z', '#fff') + olho(50, 30, 3.4) + bochecha(43, 37, 2.6) + B(26, 29, 0.1) + bri('M24 29.5c3-1.6 5-2.3 8-2.8', 2.6),

  // ---- bichos
  bicho_pato: () => V('M5 36c6 3 13 1 19-1 4-2 5-5 4-9h20c3 7 8 11 6 20-2 8-10 11-23 11S5 52 5 36z', COR.branco) + O(41, 19, 14, COR.branco, 13.5) + V('M53 18c5-1 9 1 9 4s-5 5-11 4z', '#ffa02e', { b: 0.6 }) + V('M18 41c7-5 17-4 21 0-2 9-16 11-21 0z', '#f1e6d2', { w: 2.2, b: 0.7 }) + L('M24 45c3 2 7 2 10 0', '#c9b59c', 2) + olho(44, 17, 3.2) + bochecha(41, 25) + V('M38 7c-2-4 1-5 3-3 1-2 4-1 3 2z', COR.branco, { w: 2.2, b: 0 }) + B(33, 13, 3, -45, false),
  bicho_borboleta: () => borboleta('#ff9a35', '#ffd76a', '#ff9a35'),
  bicho_borboleta_azul: () => borboleta('#4488ec', '#9fd9fa', '#4488ec'),
  bicho_caranguejo: () => tubo('M16 45L7 51M19 50l-6 8M48 45l9 6M45 50l6 8', '#d9523f', 3.2) + par(32, () => tubo('M17 38L10 28', '#ee604a', 4) + V('M12 30C2 28 0 14 9 8l2 9 7-7c6 7 4 18-6 20z', '#f26a50')) + tubo('M25 32v-9M39 32v-9', '#ee604a', 3) + O(32, 43, 20, '#f26a50', 14.5) + O(25, 21, 5.4, '#ffffff', 5.4, { w: 2.4, b: 0.4 }) + O(39, 21, 5.4, '#ffffff', 5.4, { w: 2.4, b: 0.4 }) + olho(25.5, 21.5, 2.8) + olho(38.5, 21.5, 2.8) + riso(32, 45, 4.5) + bochecha(21, 45) + bochecha(43, 45) + B(20, 36, 3.4, -35),
  bicho_passarinho: () => L('M29 52v7M38 52v7M26 59h6M35 59h6', '#c9742a', 3) + V('M15 38L2 42l3 8 15-1z', '#3672b8') + V('M11 35C11 17 21 7 35 7c12 0 20 8 20 19 0 18-7 29-22 29-13 0-22-8-22-20z', '#58a5ee', { dentro: D(44, 46, 17, '#fff3da', 16) }) + V('M52 22l10 5-10 5c-2-3-2-7 0-10z', COR.sol, { b: 0.5 }) + V('M14 33c9-4 19 0 19 8-7 6-18 3-19-8z', '#3672b8', { b: 0.7 }) + olho(44, 23, 3.6) + bochecha(39, 31) + V('M31 9c-2-6 3-7 5-4 2-3 6-1 4 3z', '#58a5ee', { w: 2.2, b: 0 }) + B(23, 18, 4, -45),
  bicho_joaninha: () => L('M11 32l-7-4M10 42H3M14 51l-6 6M53 32l7-4M54 42h7M50 51l6 6', T, 3.2) + L('M27 13c0-5-3-8-8-8M37 13c0-5 3-8 8-8', T, 2.6) + D(19, 5, 2.2) + D(45, 5, 2.2) + O(32, 19, 12.5, '#5a4650', 10.5) + O(32, 39, 22.5, '#f0483f', 19.5, { dentro: [[20, 33, 4.2], [44, 33, 4.2], [18, 45, 3.6], [46, 45, 3.6], [27, 52, 3], [37, 52, 3]].map(([x, y, r]) => D(x, y, r, '#4a2a35')).join('') + L('M32 18v42', '#7a1f30', 2.6) })
    + O(27, 15, 3.6, '#ffffff', 3.6, { w: 1.8, b: 0 }) + O(37, 15, 3.6, '#ffffff', 3.6, { w: 1.8, b: 0 }) + D(27.5, 15.5, 1.9) + D(36.5, 15.5, 1.9) + B(21, 26, 3.6, -40),
  bicho_libelula: () => G('translate(4 1) scale(.9)', roda(38, 32, 32, () => par(32, () => O(15, 32, 15, '#cfeffa', 5, { w: 2.2, dentro: L('M4 32h26', '#7fc3dc', 1.3) }) + O(14, 22, 17, '#b5e6f7', 6, { w: 2.2, dentro: L('M0 22h30M8 19l5 6M17 18l5 7', '#6fb9d6', 1.3) })) + V('M29 28h6l-.8 34c0 3-3.6 3-4.4 0z', '#38b79e', { b: 0.5, dentro: L('M26 37h12M26 44h12M26 51h12', '#1f7f78', 2) }) + O(32, 23, 6.5, '#4fcfb0', 8.5, { b: 0.7 }) + O(26.5, 11.5, 5.6, '#f26a50', 5.6, { b: 0.6 }) + O(37.5, 11.5, 5.6, '#f26a50', 5.6, { b: 0.6 }) + D(25, 9.5, 1.5, '#fff') + D(36, 9.5, 1.5, '#fff'))),
  bicho_besouro: () => L('M14 33l-9-5M13 43H4M17 52l-8 6M50 33l9-5M51 43h9M47 52l8 6', T, 3.2) + V('M27 18C25 11 30 6 41 3c2-.5 3 1.5 1.5 3C37 10 36 13 37 18z', '#7a4a96', { b: 0.6 }) + V('M15 28c2-10 9-14 17-14s15 4 17 14z', '#7a4a96') + V('M11 41c0-9 1-14 4-15h34c3 1 4 6 4 15 0 11-9 18-21 18s-21-7-21-18z', '#a062cc', { dentro: L('M32 26v34', '#5f2f80', 2.6) + D(44, 40, 8, '#e08fd0', 11, 0.35) }) + olho(24, 22, 2.5) + olho(40, 22, 2.5) + bri('M18 34c-1 5 0 9 1 12', 3.6) + D(20, 50.5, 1.6, '#fff', 1.6, 0.8),
  bicho_vagalume: () => clarao(32, 43, 25, '#ffe45a') + L('M29 11c0-5-3-7-8-8M35 11c0-5 3-7 8-8', T, 2.6) + V('M19 32h26c2 16-4 26-13 26s-15-10-13-26z', '#ffe23c', { dentro: L('M14 41h36M14 49h36', '#e0a51c', 2.6) + D(32, 45, 6, '#fffde0', 8, 0.7) }) + par(32, () => V('M31 23C17 17 6 25 7 40c12 3 22-3 24-15z', '#7f6a96', { dentro: L('M29 24C20 26 14 31 11 37', '#5c4a72', 1.8) })) + O(32, 24, 8.5, '#8f7aa6', 7) + O(32, 14.5, 9.5, '#ea6a55', 7.5) + olho(28, 14.5, 2.3) + olho(36, 14.5, 2.3) + L('M5 48l-3 2M59 48l3 2M10 56l-2 3M54 56l2 3', COR.sol, 3),
  bicho_sapo: () => V('M12 46C3 44 1 57 9 58h12zM52 46c9-2 11 11 3 12H43z', COR.folhaE) + V('M5 37C5 22 16 16 32 16s27 6 27 21c0 14-11 21-27 21S5 51 5 37z', '#7ccb52', { dentro: D(32, 56, 21, '#e9f7b8', 13) + D(46, 24, 2.6, '#4fa64c') + D(41, 20, 1.7, '#4fa64c') }) + O(18, 17, 9.5, '#7ccb52') + O(46, 17, 9.5, '#7ccb52') + O(18, 17, 6.2, '#ffffff', 6.2, { w: 2, b: 0 }) + O(46, 17, 6.2, '#ffffff', 6.2, { w: 2, b: 0 }) + olho(19, 17.5, 3.5) + olho(45, 17.5, 3.5) + L('M16 36c9 8 23 8 32 0', escuro('#7ccb52'), 2.7) + bochecha(13, 40, 3.6) + bochecha(51, 40, 3.6) + D(29.5, 28, 1.2, '#3c6b2c') + D(34.5, 28, 1.2, '#3c6b2c'),
  bicho_caracol: () => tubo('M49 32l-3-14M55 32l4-13', '#f3c590', 3) + D(46, 17, 3) + D(59.5, 18, 3) + V('M3 57c3-6 10-7 18-10l19 0c3-6 1-19 11-19 9 0 10 9 7 17-3 9-8 13-16 13H6c-2 0-3-.5-3-1z', '#ffd6a0') + O(26, 34, 20.5, '#ee8458', 20, { dentro: L('M26 34c0-4 7-4 7 1 0 8-14 8-14-1 0-13 21-13 21 1 0 10-7 14-14 14', '#a8472f', 4) + L('M25 32.5c0-4 7-4 7 1 0 8-14 8-14-1 0-13 21-13 21 1', '#ffc39a', 1.3, 0.6) }) + olho(54, 38, 2.4) + riso(54, 44, 2) + bochecha(48.5, 43, 2.6) + B(14, 25, 3.6, -52),
  bicho_abelha: () => V('M10 38L2 41l8 4z', '#5a4640', { w: 2, b: 0 }) + O(24, 17, 9, '#d9f2fb', 13) + O(39, 16, 9.5, '#e9f9fe', 13) + O(33, 39, 24, '#ffc935', 18, { dentro: L('M20 18c-5 13-5 29 0 42M34 18c-5 13-5 29 0 42', '#5a4048', 8) + L('M20 18c-5 13-5 29 0 42M34 18c-5 13-5 29 0 42', '#7d5f66', 2.6, 0.5) }) + olho(48, 35, 3.3) + riso(49, 43, 2.2) + bochecha(43.5, 42.5, 2.6) + L('M47 24c0-5 2-8 6-9M52 26c2-4 5-5 8-5', T, 2.4) + D(53, 15, 2) + D(60, 21, 2) + B(27, 27, 0.1) + bri('M25 26c2-1 4-1.5 6-1.5', 2.6),

  // ---- ferramentas
  tool_hand: () => roda(6, 32, 32, () => V('M20 50V41C14 38 9 33 6 28c-3-6 4-11 9-6l5 5-2-13c-1-7 8-8 9-2l1.5 11L29 9c0-7 9-7 9 0v14l2.5-11c1.5-6 9.5-5 8.5 2l-2 13 3-5c3-6 10-2 7.5 4C54 36 52 41 46 45v5z', '#ffc766', { dentro: D(34, 40, 12, '#f2a63f', 8, 0.55) + L('M28.5 24l.5 6M38 23.5l-.5 6M47 27l-2 5M20 28c3 3 5 5 6 9', '#c97a2a', 2) }) + R(15, 47, 35, 11, 5, '#4fae72') + L('M22.5 50.5v4M29 50.5v4M36 50.5v4M42.5 50.5v4', '#2f7f55', 2.2) + bri('M11 25.5c1 2 2 3 4 5', 2.4) + bri('M22.5 13l1 6', 2.2) + bri('M33 9v7', 2.2)),
  tool_shovel: () => cabe(0.81, -0.5, 1, roda(42, 32, 32, () => tubo('M32 6v30', '#d99a58', 5.5) + V('M22-6h20c4 0 6 3 5 6l-3 6c-1 3-4 4-6 4H26c-2 0-5-1-6-4l-3-6c-1-3 1-6 5-6zM25 0l2 4.5h10L39 0z', '#ea5a4c', { regra: 'evenodd', b: 0.6 }) + V('M20 34c0-2 2-3 4-3h16c2 0 4 1 4 3l2 17c0 9-8 14-14 19-6-5-14-10-14-19z', '#b9cfdd', { dentro: L('M32 36v20', '#7f9db2', 3) + L('M33.6 36v20', '#f2f9fd', 1.3) + F('M12 60q12-6 20 1t24-4v20H12z', '#a06c44') + F('M12 60q12-6 20 1t24-4v3q-14 8-23 3T12 63z', '#c08a5c') }) + R(26, 27, 12, 8, 2.5, '#8199ac', { b: 0.5 }) + bri('M23.5 38l-1 10', 3))),
  tool_can: () => cabe(0.9, 0, 1, tubo('M15 25C3 22 0 45 16 48', '#3c93cf', 4.5) + V('M40 45l12-23 6 3-9 30h-9z', '#52b2e4') + roda(24, 55, 20, () => R(46, 17, 18, 7, 3, COR.sol, { b: 0.6 })) + V('M13 26h31l4 26c0 4-3 6-7 6H15c-4 0-7-2-7-6z', '#5fbdee') + tubo('M16 25c-1-18 26-18 25 0', '#3c93cf', 4.5) + R(11, 23, 35, 7, 3.5, '#93d8f7', { b: 0.6 }) + flor(27, 44, 5.5, '#fffaf0', COR.sol, 5, 1.8) + bri('M14.5 35l-2 13', 3)
    + ['M58 34c4 5 1 7.5-.5 7.5s-4-2.5 .5-7.5z', 'M65 27c4 5 1 7.5-.5 7.5s-4-2.5 .5-7.5z'].map((d) => V(d, '#6fd0f5', { w: 1.8, b: 0 })).join('')),
  tool_net: () => tubo('M34 38L9 57', '#d99a58', 5.5) + tubo('M15 52.5L9 57', '#ea5a4c', 5.5) + V('M24 16c-6 11-4 21 5 26 8 4 20 8 27 17 6-12 7-26 2-40z', '#f2fbff', { dentro: L('M25 24l34 26M29 17l32 25M37 13l24 19M22 32l30 24M52 14L27 40M58 18L36 46M61 28L45 50M62 40l-9 14', '#9cc3d6', 1.7) }) + roda(-14, 41, 18, () => D(41, 18, 17, '#dcf0f8', 10.5) + L('M27 20l10 8M31 13l17 14M40 10l14 11M55 13L38 28M47 9L30 23', '#a9cddd', 1.4) + `<path d="${elip(41, 18, 18, 11)}" stroke="${escuro('#ea5a4c')}" stroke-width="9"/><path d="${elip(41, 18, 18, 11)}" stroke="#ea5a4c" stroke-width="4.2"/><path d="M24.5 14c3-4.5 9-6.7 15-7" stroke="#ffc0b0" stroke-width="1.5"/>`),
  tool_rod: () => L('M54 6c5 11 4 20 1 30', '#8fa6b5', 2) + tubo('M9 57L54 6', '#e0a05a', 3.8) + tubo('M8 58l14-16', '#7a5548', 6.5) + L('M34 28.5l-3-2.6M44 17l-3-2.6', '#ea5a4c', 3) + tubo('M31 44h7', COR.ferro, 3) + O(27, 41, 8, '#ea5a4c', 8) + O(27, 41, 3.4, '#ffe0a0', 3.4, { w: 2, b: 0.3 }) + O(54, 44, 8.5, '#fffaf2', 8.5, { dentro: F('M40 30h30v14q-14 4-30 0z', '#f0483f') }) + L('M45.8 44.5q8 3 16.4 0', escuro('#f0483f'), 2.2) + tubo('M55 36v-2', '#f0483f', 2.6) + B(50, 40, 2, -40, false),

  // ---- interface
  ui_raise: () => G('translate(4 14) scale(.875)', PISOS.grama(['#8fcf5f', '#74b84e'])) + V('M32 2L45 17c1.5 2 .5 4-2 4h-4v10c0 2-1 3-3 3h-8c-2 0-3-1-3-3V21h-4c-2.5 0-3.5-2-2-4z', COR.sol),
  ui_lower: () => G('translate(4 14) scale(.875)', PISOS.caminho(['#c08a58', '#a5744a'])) + V('M32 38L19 23c-1.5-2-.5-4 2-4h4V6c0-2 1-3 3-3h8c2 0 3 1 3 3v13h4c2.5 0 3.5 2 2 4z', '#ff7a5c'),
  ui_floor: () => G('translate(0 4)', cubo('#fff0d2', '#c98b5a', [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => ((i + j) % 2 ? F(`M${i * 10} ${j * 10}h10v10h-10z`, '#e27a5c') : '')).join('')).join('') + L('M10 0v40M20 0v40M30 0v40M0 10h40M0 20h40M0 30h40', '#a8573f', 1))),
  ui_bag: () => tubo('M22 16C22 3 42 3 42 16', '#a8623a', 5) + V('M10 30c0-12 8-18 22-18s22 6 22 18v20c0 5-3 8-8 8H18c-5 0-8-3-8-8z', '#e39a55') + R(4, 37, 12, 17, 5, '#cf8242', { b: 0.7 }) + R(48, 37, 12, 17, 5, '#cf8242', { b: 0.7 }) + V('M10 30c0-12 8-18 22-18s22 6 22 18c-6 7-14 9-22 9s-16-2-22-9z', '#f2b36c') + R(18, 43, 28, 15, 5, '#cf8242', { b: 0.7 }) + L('M23 47.5h18', '#ffd9a0', 1.8) + R(27, 32, 10, 12, 3, COR.sol, { b: 0.6 }) + D(32, 38, 1.7, '#8a5a1c', 2.4) + B(20, 21, 4, -35),
  ui_edit: () => cabe(0.92, 1, 0, roda(45, 32, 32, () => R(24, -8, 16, 13, 5, '#f7859f', { b: 0.7 }) + R(24, 1, 16, 7, 0.5, COR.aco, { b: 0.6 }) + V('M24 8h16v38H24z', '#ffc63c', { dentro: F('M29 8h6v38h-6z', '#ffdf7a') + F('M35 8h6v38h-6z', '#e8991f', 0.6) }) + V('M24 46c2-2 4-2 5.3 0 2-2 4-2 5.4 0 1.5-2 3.5-2 5.3 0l-7 17c-.5 1-1.5 1-2 0z', '#ffdfb0', { b: 0.6 }) + F('M29.5 57h5l-2 5.5c-.3.6-.7.6-1 0z', T))),
  ui_rotate: () => voltinha('#4fc0dc'),
  ui_check: () => V('M7 35c-2-2-2-5 0-7l3-3c2-2 5-2 7 0l9 9 21-23c2-2 5-2 7 0l3 3c2 2 2 5 0 7L30 52c-2 2-5 2-7 0z', '#6cc94f'),
  ui_close: () => V('M11 19c-2-2-2-5 0-7l1-1c2-2 5-2 7 0l13 13 13-13c2-2 5-2 7 0l1 1c2 2 2 5 0 7L40 32l13 13c2 2 2 5 0 7l-1 1c-2 2-5 2-7 0L32 40 19 53c-2 2-5 2-7 0l-1-1c-2-2-2-5 0-7l13-13z', '#f0604f'),
  ui_reset: () => espelho(32, () => voltinha('#ffb338')) + V('M32 23l11 9c1 1 .5 2-.5 2H41v8c0 1-1 2-2 2H25c-1 0-2-1-2-2v-8h-1.5c-1 0-1.5-1-.5-2z', '#fff3da', { w: 2.2, b: 0.6 }),
  ui_sound: () => altoFalante() + tubo('M43 25c4 4 4 10 0 14M50 17c9 8 9 22 0 30', COR.agua, 4),
  ui_mute: () => altoFalante() + tubo('M44 25l14 14M58 25L44 39', '#f0604f', 5),
  ui_book: () => V('M4 16c10-3 20-3 28 2 8-5 18-5 28-2v38c-10-3-20-3-28 2-8-5-18-5-28-2z', '#e2574c') + V('M8 11c9-3 17-2 24 4v36c-7-5-15-6-24-3z', '#fffaf0', { b: 0.6 }) + V('M56 11c-9-3-17-2-24 4v36c7-5 15-6 24-3z', '#fff3dd', { b: 0.6 }) + peixinho(20, 24) + L('M13 36c5-.8 9 0 13 2M13 42c5-.8 9 0 13 2', '#d5bd9a', 2) + flor(44, 25, 4.5, '#f88fb0', COR.sol, 5, 1.5) + L('M38 38c4-2 8-2.8 13-2M38 44c4-2 8-2.8 13-2', '#d5bd9a', 2),
  ui_star: () => V('M32 5c1.5 0 2.5 1 3.5 3l5.5 12 13 1.5c4 .5 5 4 2 6.5l-10 9 3 13c1 4-2 6-5.5 4L32 47.5 20.5 54c-3.5 2-6.5 0-5.5-4l3-13-10-9c-3-2.5-2-6 2-6.5L23 20l5.5-12c1-2 2-3 3.5-3z', COR.sol) + B(25, 24, 3.6, -55),
  ui_heart: () => V(CORACAO, '#f2566a') + B(18, 22, 4.6, -45),
  ui_heart_half: () => V(CORACAO, '#f3e2c8', { linha: '#8f3a48', dentro: F('M0 0h32v64H0z', grad('#f2566a')) + L('M32 0v64', '#8f3a48', 1.8) }) + B(18, 22, 4.6, -45),
  ui_heart_empty: () => V(CORACAO, '#f3e2c8', { linha: '#a58476' }),
  ui_sword: () => cabe(0.92, -1, 1, roda(45, 32, 32, () => V('M25 38V1l7-10 7 10v37z', '#f0c88e', { dentro: F('M32-12h12v52H32z', '#d39a58', 0.6) + L('M32-4v40', '#a86c38', 1.5) }) + L('M25.6 36V1.4L32-7.6l6.4 9V36', '#ffd44f', 2.6) + R(17, 37, 30, 7.5, 3.7, COR.sol, { b: 0.7 }) + R(28, 44, 8, 17, 3, '#a8623a', { b: 0.7 }) + L('M28.6 49h6.8M28.6 54h6.8', '#6f3c22', 1.8) + O(32, 65, 5.4, COR.sol, 5.4, { b: 0.5 }))),
  ui_shield: () => O(32, 32, 26.5, '#e8ae3c') + O(32, 32, 20, COR.madeira, 20, { w: 2.2, dentro: L('M22 8v48M32 8v48M42 8v48', '#b8793e', 2) }) + folha(23, 43, -36, 1.12) + [0, 1, 2, 3, 4, 5].map((i) => D(n1(32 + Math.cos(i * 1.0472 + 0.52) * 23.3), n1(32 + Math.sin(i * 1.0472 + 0.52) * 23.3), 1.5, '#8a5a1c')).join('') + B(17, 16, 3.4, -45, false),
  ui_empty: () => `<rect x="10" y="10" width="44" height="44" rx="13" stroke="#b9a488" stroke-width="3" stroke-dasharray="6.5 6.5" opacity=".65"/>`,
  ui_map: () => V('M4 15l18-7 20 7 18-7v41l-18 7-20-7-18 7z', '#fbe7b4', { dentro: F('M0 0h64v64H0z', '#8edcf0') + F('M10 30c0-10 12-16 22-13s24 2 24 14-10 18-22 17S10 42 10 30z', '#f7e2a8') + F('M14 30c0-8 10-12 18-10s20 2 20 11-8 14-18 13-20-5-20-14z', '#86cf5a') + F('M22 0v70h20V0z', '#8a5a2c', 0.13) })
    + L('M22 8v41M42 15v41', escuro('#fbe7b4'), 1.8, 0.55) + L('M18 36c5-4 8 2 13-2s4-6 8-6', '#fff8e0', 2.6) + V('M44 32c-6-8-9-11-9-16 0-6 4-9 9-9s9 3 9 9c0 5-3 8-9 16z', '#f0503f', { w: 2.4, b: 0.7 }) + D(44, 16, 3.2, '#fff'),
  ui_options: () => V(engrenagem(32, 32, 27, 21, 8), '#9fb4c6', { regra: 'evenodd' }) + O(32, 32, 10.5, COR.sol, 10.5, { b: 0.7 }) + D(32, 32, 4.2, escuro('#9fb4c6')) + B(20, 21, 3.2, -45, false),
  ui_goals: () => R(9, 9, 46, 49, 7, '#cf8f52') + R(14, 14, 36, 39, 3, COR.papel, { w: 2.2, b: 0.6 }) + R(21, 4, 22, 11, 4, COR.aco, { b: 0.7 }) + [23, 33, 43].map((y, i) => (i < 2 ? L(`M18.5 ${y}l2.5 3 5-6`, '#4fa64c', 3.2) : `<rect x="19" y="${y - 3}" width="6.5" height="6.5" rx="1.6" stroke="#c9ab80" stroke-width="2.2"/>`) + L(`M31 ${y}h13`, '#d0b48c', 3)).join(''),
  ui_home: () => R(42, 10, 8, 16, 1.5, '#d98a62', { b: 0.6 }) + V('M12 30h40v24c0 2-2 4-4 4H16c-2 0-4-2-4-4z', '#fff3da') + V('M32 6c2 0 3 1 5 2.5l22 18c4 3 1 8-3 8H8c-4 0-7-5-3-8l22-18C29 7 30 6 32 6z', '#ee6a55', { dentro: L('M4 28q5-4 10 0t10 0 10 0 10 0 10 0 10 0M14 21q5-4 10 0t10 0 10 0 10 0M24 13q4-3 8 0t8 0', '#c4453c', 2) }) + V('M26 58V45c0-8 12-8 12 0v13z', '#b87645', { b: 0.6 }) + D(35, 51, 1.5, '#ffdf7a') + R(16, 40, 7, 8, 1.5, '#8edcf0', { w: 2, b: 0.3 }) + R(41, 40, 7, 8, 1.5, '#8edcf0', { w: 2, b: 0.3 }),
  ui_help: () => V('M32 6c16 0 27 10 27 22S48 50 32 50c-3 0-5 0-7-1L13 57c-2 1-3 0-2.5-2l2-11C8 40 5 35 5 28 5 16 16 6 32 6z', '#5ab7ec') + L('M24 22c0-10 17-10 17 0 0 6-8 6-8 13', escuro('#5ab7ec'), 9) + L('M24 22c0-10 17-10 17 0 0 6-8 6-8 13', '#fff', 5.2) + D(33, 43, 4.5, escuro('#5ab7ec')) + D(33, 43, 2.9, '#fff') + B(15, 20, 3.2, -50),
  ui_play: () => V('M16 12c0-5 4-7 8-5l28 19c4 3 4 8 0 11L24 57c-4 2-8 0-8-5z', '#6cc94f') + B(24, 19, 3.6, 40, false),
  ui_new: () => D(32, 55, 22, '#8edcf0', 5) + V('M10 53c0-10 11-16 22-16s22 6 22 16c-6 5-38 5-44 0z', '#a8764c', { dentro: F('M6 45q13-7 26-3t26 3V30H6z', '#7fcb57') }) + tubo('M32 41c0-8 0-12 0-18', COR.folhaE, 4) + folha(32, 26, -24, 1.05) + espelho(32, () => folha(32, 29, -24, 1.05)) + V('M50 5l2 5 5 2-5 2-2 5-2-5-5-2 5-2z', COR.sol, { w: 2, b: 0 }),
  ui_music: () => V('M24 14l30-8v35c0 1 0 2-.5 3l-6-2V19l-17 5v26l-6.5-2z', COR.roxo, { b: 0.8 }) + roda(-14, 21, 50, () => O(21, 50, 10, COR.roxo, 7.5)) + roda(-14, 44, 43, () => O(44, 43, 10, COR.roxo, 7.5)) + B(17, 47, 2.4, -30, false) + B(40, 40, 2.4, -30, false),
  ui_screen: () => R(5, 9, 54, 46, 8, '#6d86a6') + tela(ret(10, 14, 44, 36, 4), 4) + ['M17 28v-7h7M47 28v-7h-7M17 36v7h7M47 36v7h-7'].map((d) => L(d, escuro('#6d86a6'), 7) + L(d, '#fff', 3.8)).join(''),
  ui_phone: () => R(17, 4, 30, 55, 7, '#5f7590') + tela(ret(20.5, 11, 23, 39, 2.5), 0) + L('M29 7.5h6', '#cfdbe6', 2) + D(32, 54.5, 2.2, '#cfdbe6') + bri('M24.5 17v9', 2.6),
  ui_tablet: () => R(4, 11, 56, 44, 7, '#5f7590') + tela(ret(10.5, 16.5, 41, 33, 2.5), 2) + D(56, 33, 1.9, '#cfdbe6') + D(7.3, 33, 1.1, '#cfdbe6') + bri('M15 22v8', 2.6),
  ui_monitor: () => V('M27 44h10l2 10H25z', '#8fa4b8', { b: 0.6 }) + R(18, 52, 28, 6.5, 3, '#a9bccb', { b: 0.5 }) + R(4, 6, 56, 41, 6, '#5f7590') + tela(ret(9, 11, 46, 31, 2.5), -3) + bri('M14 16v8', 2.6),
  ui_leaf: () => tubo('M7 57C14 48 20 42 28 37', COR.folhaE, 4) + V('M16 47C6 26 22 6 57 7c2 34-19 50-41 40z', COR.folha, { dentro: L('M16 47C28 34 38 24 52 12M29 34V20M38 25V13M26 37h15M36 27h14', '#4fa64c', 2.6) }) + bri('M20 30c2-7 7-12 14-15', 3),
  ui_catalog: () => R(5, 8, 25, 23, 6, '#ffd97a', { b: 0.8 }) + R(34, 8, 25, 23, 6, '#a5dff0', { b: 0.8 }) + R(5, 35, 25, 23, 6, '#c9e89a', { b: 0.8 }) + R(34, 35, 25, 23, 6, '#f9bccb', { b: 0.8 }) + mini('fruit', 9.5, 11, 0.25) + mini('shell', 38.5, 11, 0.25) + mini('ui_leaf', 9.5, 38.5, 0.25) + mini('ui_star', 38.5, 38.5, 0.25),
  ui_back: () => V('M7 29L24 12c2-2 5-1 5 2v8h14c9 0 15 6 15 14.5S52 52 43 52H28c-2 0-3-1-3-3v-5c0-2 1-3 3-3h14c3 0 5-2 5-4.5S45 32 42 32H29v9c0 3-3 4-5 2L7 34c-1.5-1.5-1.5-3.5 0-5z', '#ff9a4d'),
  ui_calendar: () => R(7, 11, 50, 47, 7, COR.papel) + V('M14 11h36c4 0 7 3 7 7v8H7v-8c0-4 3-7 7-7z', '#ee6055', { b: 0.7 }) + [20, 44].map((x) => tubo(`M${x} 7v9`, COR.aco, 4)).join('') + [[17, 34], [27, 34], [37, 34], [47, 34], [17, 42], [27, 42], [47, 42], [17, 50], [27, 50], [37, 50]].map(([x, y]) => D(x, y, 2.5, '#d9c19a')).join('') + O(37, 42, 5, COR.sol, 5, { w: 2.2, b: 0.4 }),
  ui_coin: () => O(33.5, 33.5, 24.5, '#e39a22', 24.5, { b: 0 }) + O(31, 31, 24.5, COR.sol) + `<circle cx="31" cy="31" r="17.5" stroke="#d98f1e" stroke-width="2.4"/>` + V('M31 43C19 36 22 22 41 20c2 16-3 23-10 23z', '#fff0b0', { w: 2.2, b: 0.5 }) + L('M25 46c3-8 7-13 12-19', '#c07a16', 2.2) + B(18, 17, 3, -45),
  ui_sun: () => cabe(0.92, 0, -1, L(relogioSol(8, 21, 27.5), escuro(COR.sol), 9) + L(relogioSol(8, 21, 27.5), '#ffab35', 4.6) + O(32, 31, 16.5, COR.sol) + olho(26.5, 31, 2.3) + olho(37.5, 31, 2.3) + riso(32, 35, 3) + bochecha(23, 36, 2.6) + bochecha(41, 36, 2.6) + B(25, 21.5, 3, -40, false)),
  ui_moon: () => V('M36 5C17 4 5 18 7 35c2 15 14 24 28 23 11-1 19-7 23-16-16 5-30-3-31-18-.4-8 3-15 9-19z', '#ffe08a', { dentro: D(18, 26, 3, '#f0c25c') + D(16, 40, 4, '#f0c25c') + D(28, 49, 2.6, '#f0c25c') }) + V('M47 9l2.2 5.3L55 16l-5.8 2L47 23l-2.2-5L39 16l5.8-1.7z', '#fff6d0', { w: 2, b: 0 }) + V('M55 26l1.3 3L59 30l-2.7 1.2L55 34l-1.3-2.8L51 30l2.7-1z', '#fff6d0', { w: 1.8, b: 0 }) + bri('M12 27c2-6 5-10 9-13', 2.8),
};
const voltinha = (c) => V('M32 9c9 0 16 4 20 11l5-4c2-1 4 0 4 2l-1 16c0 2-2 3-3 2l-15-6c-2-1-2-3-.5-4l3-2c-3-3-7-5-12-5-8 0-14 6-14 14s6 14 14 14c5 0 9-2 11-5 2-2 4-3 6-1l3 2c2 1 2 3 1 5-5 6-12 10-21 10C18 58 8 47 8 33.5S18 9 32 9z', c);
function peixinho(x, y) { return V(`M${x - 6} ${y}c3-5 9-5 13 0-4 5-10 5-13 0z`, COR.azul, { w: 1.7, b: 0.4 }) + V(`M${x - 5} ${y}l-4-3v6z`, COR.azul, { w: 1.5, b: 0 }) + D(x + 3, y - 1, 0.9); }
function engrenagem(x, y, r1, r2, n) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, p = (t, r) => `${n1(x + Math.cos(a + t) * r)} ${n1(y + Math.sin(a + t) * r)}`, u = Math.PI / n;
    d += `${i ? 'L' : 'M'}${p(-u * 0.62, r2)}L${p(-u * 0.42, r1)}Q${p(0, r1 + 1.5)} ${p(u * 0.42, r1)}L${p(u * 0.62, r2)}Q${p(u, r2 - 0.6)} ${p(u * 1.38, r2)}`;
  }
  return `${d}z`;
}

/** Reserva para ids sem desenho: um pacotinho de presente. */
const PACOTE = () => R(9, 26, 46, 32, 5, COR.madeira) + R(6, 17, 52, 13, 4, '#f0c084') + V('M27 17h10v41H27z', '#f0604f', { b: 0.6 }) + par(32, () => V('M32 17C28 5 14 4 15 12c1 6 11 6 17 5z', '#f0604f', { b: 0.6 })) + bri('M14 35v13', 3);

// ---------------------------------------------------------------- PISOS (blocos isométricos)
const TERRA = '#b07f52';
const terraFaces = [[10, 36], [18, 43], [25, 41], [40, 45], [48, 38], [55, 36], [13, 33]].map(([x, y], i) => D(x, y, i % 2 ? 1.7 : 1.2, i % 3 ? '#8a5c38' : '#d4a878')).join('');
const gramado = ([a, b], emPe, topo = '') => cubo(a, TERRA, `${D(12, 26, 9, b, 7, 0.45)}${D(28, 12, 8, b, 6, 0.45)}${D(30, 32, 5, claro(a), 4, 0.5)}${topo}`, { franja: a, faces: terraFaces, emPe });
const sombra2 = (c) => mix(c, sombra(c), 0.3);
const folhinha = (x, y, a, c, k = 1) => G(`translate(${x} ${y}) rotate(${a}) scale(${k})`, F('M1 1C3-4 8-4 12-1 9 4 4 5 1 1z', escuro(c), 0.45) + F('M0 0C2-5 7-5 11-2 8 3 3 4 0 0z', c) + L('M0 0l9-1.5', escuro(c), 0.8, 0.6));
const onda = (c, o = 1) => L('M-2 8q6-4 12 0t12 0 12 0 12 0M-6 17q6-4 12 0t12 0 12 0 12 0M-2 26q6-4 12 0t12 0 12 0 12 0M-6 35q6-4 12 0t12 0 12 0 12 0', c, 1.7, o);
const areal = (a, b, enfeite) => cubo(a, b, G('translate(.8 1.2)', onda(sombra(b), 0.55)) + onda(claro(a), 0.9) + graos(sombra(b), 0.6, 0.7), { faces: L('M4 30q7 6 14 7t13 9M60 29q-8 6-14 8t-13 8', sombra(b), 1.8, 0.5), emPe: enfeite });

const PISOS = {
  grama: ([a, b]) => gramado([a, b], tufo(9, 10, a) + tufo(26, 6, a) + tufo(18, 20, b) + tufo(33, 21, a) + tufo(8, 30, a) + tufo(25, 33, b)),
  grama_clara: ([a, b]) => gramado([a, b], tufo(10, 9, a, 0.7) + tufo(28, 9, a, 0.7) + tufo(20, 19, b, 0.7) + tufo(34, 25, a, 0.7) + tufo(9, 27, a, 0.7) + tufo(24, 34, b, 0.7) + florzinha(16, 32, '#fffdf2') + florzinha(30, 17, '#fffdf2')),
  grama_mata: ([a, b]) => { const [x, y] = iso(29, 27); return gramado([a, b], tufo(8, 8, a, 1.2) + tufo(22, 5, b, 1.2) + tufo(34, 14, a, 1.2) + tufo(14, 20, b, 1.2) + tufo(7, 32, a, 1.2) + G(`translate(${x} ${y})`, V('M-2.5 2v-6h5v6z', '#fff3da', { w: 1.6, b: 0 }) + V('M-7-3c0-9 14-9 14 0z', '#ee5a4c', { w: 1.8, b: 0.5 }) + D(-2.5, -6, 1.2, '#fff') + D(2.6, -5, 1, '#fff')) + tufo(21, 34, a, 1.1)); },
  grama_florida: ([a, b]) => gramado([a, b], tufo(6, 5, a, 0.8) + florzinha(20, 6, '#f88fb0') + tufo(33, 5, b, 0.8) + florzinha(36, 15, '#fffdf2') + florzinha(6, 22, '#a981e0') + tufo(14, 14, b, 0.8) + florzinha(24, 20, '#ffd24d', '#d9803a') + florzinha(17, 35, '#fffdf2') + tufo(5, 35, a, 0.8) + florzinha(35, 31, '#f0604f') + tufo(28, 34, a, 0.8)),
  grama_seca: ([a, b]) => gramado([a, b], tufo(8, 8, a, 1.15) + tufo(24, 5, b, 1.15) + tufo(35, 15, a, 1.15) + tufo(17, 18, a, 1.15) + tufo(28, 26, b, 1.15) + tufo(7, 30, b, 1.15) + tufo(20, 34, a, 1.15)),
  areia: ([a, b]) => { const [x, y] = iso(28, 15); return areal(a, b, G(`translate(${x - 5} ${y - 7}) scale(.17)`, DESENHOS.shell())); },
  areia_rosa: ([a, b]) => { const [x, y] = iso(18, 25); return areal(a, b, G(`translate(${x} ${y}) scale(1 .7)`, V(estrela(0, 0, 8.5, 3.8), '#ff8f5e', { w: 1.7, b: 0.4 })) + D(...iso(32, 12), 1.5, '#fff') + D(...iso(12, 12), 1.2, '#fff')); },
  caminho: ([a, b]) => cubo(a, sombra(b), D(18, 18, 17, claro(a), 12, 0.5) + D(33, 32, 8, sombra(b), 5, 0.3) + graos(sombra(b), 0.9) + [[10, 12, -20], [17, 16, -20], [20, 25, -20], [28, 29, -20]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})">${D(x, y, 3.6, sombra(b), 1.9, 0.75)}${D(x + 4.8, y, 1.3, sombra(b), 1.5, 0.75)}</g>`).join('') + po(31, 9, 2.6, '#e9dcc4', 2, 0.8) + po(8, 31, 3, '#e9dcc4', 2.3, 0.8) + po(35, 20, 1.7, '#c9b08c', 1.5, 0.7), { faces: terraFaces }),
  pedra: ([a, b]) => cubo(sombra(b), sombra(b), [['M2 2h13l2 8-4 6H2z', 0], ['M19 2h10l1 9-9 2-2-4z', 1], ['M33 2h5v13l-6 1z', 2], ['M2 19h10l3 5-3 8H2z', 1], ['M17 15l12-1 3 8-7 6-8-4z', 0], ['M35 19h3v11l-6-3z', 1], ['M2 35h11l3 3H2z', 2], ['M17 28l8 3v7h-6l-4-5z', 2], ['M29 29l9 5v4H28z', 0]].map(([d, i]) => peca(d, [a, mix(a, '#ffffff', 0.35), mix(a, b, 0.7)][i])).join(''), { faces: L('M4 30l28 15 28-15M18 30v7M46 30v7M25 41v7M39 41v7M11 34v7M53 34v7', escuro(b), 1.5, 0.45) }),
  tijolo: ([a, b]) => { let s = ''; for (let j = 0; j < 5; j++) for (let i = -1; i < 3; i++) s += pr(i * 16 + (j % 2) * 8 + 0.8, j * 8 + 0.8, 14.2, 6.3, 1, [a, mix(a, '#ffffff', 0.14), b][(i * 2 + j * 5 + 9) % 3], 0.9); return cubo('#efd3bb', b, s, { faces: L('M4 30l28 15 28-15M18 30v7M46 30v7M25 41v7M39 41v7M11 34v7M53 34v7', '#efd3bb', 1.5, 0.7) }); },
  madeira: ([a, b]) => cubo(escuro(b), b, [0, 1, 2, 3, 4].map((i) => pr(0.4 - 2, i * 8 + 0.6, 44, 6.9, 0.6, i % 2 ? mix(a, b, 0.55) : a, 0.7) + L(`M${3 + i * 4} ${i * 8 + 3}h9M${20 - i * 2} ${i * 8 + 5.2}h12`, b, 0.9) + D(2.5, i * 8 + 4, 0.8, escuro(b)) + D(37.5, i * 8 + 4, 0.8, escuro(b))).join(''), { faces: L('M9 25.5v16M14.7 28.5v16M20.5 31.5v16M26.3 34.5v16', escuro(b), 1.5, 0.5) + L('M34 42l26-13.5', escuro(b), 1.5, 0.4) }),
  lajota: ([a, b]) => cubo('#b9ab93', '#d9c8a8', [0, 1].map((i) => [0, 1].map((j) => pr(i * 20 + 0.9, j * 20 + 0.9, 18.2, 18.2, 2, (i + j) % 2 ? b : a, 0.9) + L(`M${i * 20 + 5} ${j * 20 + 9}l5-5`, '#fff', 1.5, 0.9)).join('')).join(''), { faces: L('M17.6 30v16M46.4 30v16', '#a8926e', 1.5, 0.5) }),
  terra: ([a, b]) => { const br = (x, y) => { const [p, q] = iso(x, y); const f = 'M0 0C1-4 5-5 8-4 7 0 3 2 0 0z', u = (k) => G(`translate(${p} ${q - 5}) scale(${k} 1)`, `<path d="${f}" fill="#8ad95c" stroke="#2f7a3a" stroke-width="1.2"/>`); return L(`M${p} ${q}v-5`, '#2f7a3a', 2.2) + u(1) + u(-1); }; return cubo(b, b, [0, 1, 2, 3].map((i) => pr(-2, i * 10 + 1.5, 44, 7, 3.5, a, 1.6) + D(8 + i * 6, i * 10 + 5, 1.1, b) + D(27 - i * 3, i * 10 + 4, 1.4, claro(a), 1, 0.7)).join(''), { faces: terraFaces, emPe: br(12, 5) + br(30, 14.5) + br(10, 24.5) + br(28, 34) }); },
  cascalho: ([a, b]) => { let s = ''; for (let i = 0; i < 46; i++) { const x = (i * 17.3) % 41, y = (i * 9.7 + (i % 5) * 3.1) % 41; s += po(x, y, 2.1 + (i % 3) * 0.5, [a, b, mix(a, '#ffffff', 0.5), '#c9b79c'][i % 4], 1.9 + (i % 2) * 0.4, 0.7); } return cubo(sombra(b), sombra(b), s, { faces: [[9, 32], [16, 39], [23, 40], [29, 47], [37, 43], [44, 41], [51, 34], [57, 32], [12, 38], [41, 47]].map(([x, y], i) => D(x, y, 2.2, i % 2 ? a : b, 1.7, 0.8)).join('') }); },
  seixos: ([a, b]) => cubo(mix(b, '#4c5a66', 0.55), sombra(b), [[7, 7, 6, 5], [20, 6, 6, 4.5], [33, 8, 6, 6], [6, 20, 5, 6], [18, 18, 6, 5.5], [31, 22, 6.5, 5.5], [8, 34, 6.5, 5], [21, 31, 5.5, 5.5], [34, 35, 6, 5], [13, 12.8, 2, 2], [26, 13, 2.2, 2.2], [13, 27, 2.4, 2.4], [27, 28.8, 2, 2], [26.5, 38, 2, 2]].map(([x, y, r, q], i) => po(x, y, r, [a, '#d9e2e4', b, '#c9bfae'][i % 4], q, 1.2) + D(x - r * 0.3, y - q * 0.35, r * 0.4, '#fff', q * 0.25, 0.5)).join('')),
  mosaico: ([a, b]) => { let s = ''; const c = [b, a, '#f2b84a', '#ea7a62']; for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const r = Math.abs(i - 3) + Math.abs(j - 3); s += pr(i * 5.7 + 0.5, j * 5.7 + 0.5, 4.7, 4.7, 0.9, c[r === 0 ? 2 : r === 1 ? 3 : r === 2 ? 0 : r === 3 ? 1 : r === 4 ? 0 : r === 5 ? 2 : 1], 0.5); } return cubo('#8a9fa3', mix(a, '#ffffff', 0.15), s, { faces: L('M4 30l28 15 28-15M10.5 26v16M17.6 30v16M25 34v16M39 34v16M46.4 30v16M53.5 26v16', '#f3ead6', 1.3, 0.7) }); },
  rodelas: ([a, b]) => gramado([b, sombra(b)], tufo(22, 4, b, 0.7) + tufo(36, 22, b, 0.7) + tufo(20, 36, b, 0.7), [[10, 11, 9], [30, 12, 8], [11, 31, 8], [30, 31, 9.5]].map(([x, y, r]) => po(x, y, r, '#8f5f3a', r, 1.3) + D(x, y, r - 1.3, a) + [0.7, 0.45, 0.2].map((k) => `<circle cx="${x}" cy="${y}" r="${n1((r - 1.3) * k)}" stroke="#94602f" stroke-width="1"/>`).join('') + L(`M${x} ${y}l${n1(r * 0.5)} ${n1(-r * 0.5)}`, '#94602f', 0.9)).join('')),
  parquet: ([a, b]) => { let s = ''; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const x = i * 13.4, y = j * 13.4, c = [a, mix(a, b, 0.7), mix(a, '#ffe2b0', 0.3)][(i + j + k) % 3]; s += (i + j) % 2 ? pr(x + 0.3, y + k * 4.5 + 0.3, 12.7, 3.9, 0.5, c, 0.5) : pr(x + k * 4.5 + 0.3, y + 0.3, 3.9, 12.7, 0.5, c, 0.5); } return cubo(escuro(b), b, s, { faces: L('M4 31l28 15 28-15', escuro(b), 1.3, 0.45) }); },
  pisantes: ([a, b]) => gramado([a, sombra2(a)], tufo(24, 4, a, 0.8) + tufo(36, 24, a, 0.8) + tufo(6, 20, a, 0.8) + tufo(22, 36, a, 0.8), po(12, 10, 8.5, b, 7, 1.7) + po(28, 21, 8, mix(b, '#ffffff', 0.25), 7.5, 1.7) + po(12, 31, 8, b, 6.5, 1.7) + po(34, 36, 5, b, 4.5, 1.5) + L('M9 8l5 1M26 19l4 3M10 32l4-2', sombra(b), 1, 0.8)),
  folhas: ([a, b]) => cubo(b, '#8a5a3c', [[1, 6, 20], [12, 5, -30], [23, 7, 40], [32, 4, 10], [4, 17, -40], [15, 15, 15], [26, 18, -20], [35, 14, 60], [1, 28, 30], [11, 26, -15], [21, 28, 50], [31, 29, -10], [5, 38, -30], [17, 38, 10], [28, 39, -35]].map(([x, y, g], i) => folhinha(x, y, g, [a, '#e8b04a', '#c4502f', '#a8683a', '#f0c96a'][i % 5], 1.15)).join(''), { faces: terraFaces, emPe: (() => { const [x, y] = iso(26, 13); return G(`translate(${x - 6} ${y}) scale(.62)`, roda(-16, 0, 0, () => V('M0 0C3-9 12-11 20-8 18 1 9 6 0 0z', '#f0a03c', { w: 2.6, dentro: L('M1-.5C7-3 12-5 17-6.5', '#b8602a', 1.8) }))); })() }),
};

// ---------------------------------------------------------------- API
/** Sombra no chão: [centro, raio]; quem voa ou é só símbolo tem uma menor. */
const CHAO = { ui_heart: 0, ui_heart_half: 0, ui_heart_empty: 0, ui_sword: 13, bicho_borboleta: 9, bicho_borboleta_azul: 9, bicho_abelha: 13, bicho_libelula: 10, bicho_vagalume: 12, ui_empty: 0, ui_sun: 11, ui_moon: 13, tool_shovel: 13, tool_net: 15, tool_rod: 15, ui_edit: 11, ui_check: 14, ui_music: 17, banana: 16, cherry: 19, ui_play: 14, parasol: 0, ui_new: 0, ui_leaf: 13, strawberry: 12, sorvete: 8, bouquet: 11 };
const chao = (r = 20) => (r ? D(32, 58.5, r + 4, '#5a3428', 3.6, 0.1) + D(32, 58.5, r, '#5a3428', 2.6, 0.16) : '');
let serie = 0;
/** Fecha o desenho num SVG; `§` vira um prefixo novo: o mesmo ícone pode aparecer muitas vezes na página. */
const envelope = (corpo, px) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="scale(.75)">${corpo.replaceAll('§', `i${(serie++).toString(36)}_`)}</g></svg>`;
const corpos = new Map();
function corpo(chave, desenha, sombraR) {
  if (!corpos.has(chave)) {
    defs = []; conta = 0; giro = 0; vira = 1;
    const s = desenha();
    corpos.set(chave, `${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${chao(sombraR)}${s}`);
  }
  return corpos.get(chave);
}
const tem = (id) => Object.hasOwn(DESENHOS, id);

/** Ícone como texto SVG, para pôr dentro da página. */
export const icon = (id, px = 40) => (tem(id) ? envelope(corpo(id, DESENHOS[id], CHAO[id]), px) : envelope(corpo('?', PACOTE), px));

const urls = new Map();
/** Ícone como data URL de 128 px (serve para <img> e para textura). */
export function iconURL(id) {
  if (!urls.has(id)) urls.set(id, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(icon(id, 128))}`);
  return urls.get(id);
}

/** Ids com desenho próprio (para testes). */
export const ICON_IDS = Object.keys(DESENHOS);

/** Amostra do piso k (índice em KINDS). */
export function kindIcon(k, px = 40) {
  const d = KINDS[k];
  if (!d) return icon('ui_empty', px);
  const desenho = PISOS[d.id] ?? (d.grama ? PISOS.grama : PISOS.caminho);
  return envelope(corpo(`piso_${d.id}`, () => G('translate(0 3)', desenho(d.cor)), 17), px);
}
