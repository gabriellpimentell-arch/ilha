// Pincéis dos ícones: tela de 64 x 64, luz do alto à esquerda, acabamento de guache.
// Todo volume sai de V(): base com degradê redondo, sombra própria puxada para o frio, luz refletida na beirada de baixo,
// luz na beirada de cima, umas pinceladas e contorno da própria cor (claro onde bate a luz, escuro na sombra).
// Os ids internos começam com `§`; icons.js troca por um prefixo novo a cada ícone posto na página.

// ---------------------------------------------------------------- CORES
export const T = '#43313a'; // olhos e traços
export const COR = {
  folha: '#7ccb4c', folhaE: '#43a04f', madeira: '#dc9f5c', tronco: '#96623c', terra: '#9c6a44',
  sol: '#ffc83d', tijolo: '#ec6450', creme: '#fff1d6', agua: '#4cc3e0', rosa: '#fb86ac', roxo: '#a478e4',
  aco: '#b4c8d8', ferro: '#6b8096', branco: '#fffaf2', kraft: '#ecca90', papel: '#fff6e0', azul: '#4f98f2', barro: '#dd7a4e',
};
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rgb = (c) => (c.length === 4 ? [1, 2, 3].map((i) => parseInt(c[i] + c[i], 16)) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const hex = (v) => `#${v.map((n) => Math.round(cl(n, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
function hsl(c) {
  const [r, g, b] = rgb(c).map((v) => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
  const h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
}
function deHsl(h, s, l) {
  const f = (n) => { const k = (n + (((h % 360) + 360) % 360) / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return hex([f(0), f(8), f(4)]);
}
const guarda = (fn) => { const m = new Map(); return (c) => m.get(c) ?? (m.set(c, fn(c)), m.get(c)); };
/** Matiz da sombra: amarelo vai para o laranja, vermelho para o vinho, verde para o azulado, azul para o índigo. */
const frio = (h, q) => (h < 64 || h >= 265 ? h - q : h < 170 ? h + q * 1.3 : h + q);
const neutro = ([, s, l]) => (s < 0.16 && l > 0.3) || l > 0.93;
export const sombra = guarda((c) => {
  const v = hsl(c), [h, s, l] = v;
  if (neutro(v)) return mix(c, '#8d8aa6', l > 0.8 ? 0.28 : 0.45);
  return deHsl(frio(h, h > 36 && h < 64 ? 13 : 12), cl(s * (l > 0.78 ? 0.72 : 1.02)), l * (h > 26 && h < 64 && s > 0.7 ? 0.86 : l > 0.75 ? 0.85 : 0.77));
});
export const fundo = guarda((c) => {
  const v = hsl(c), [h, s, l] = v;
  if (neutro(v)) return mix(c, '#5b5a78', l > 0.8 ? 0.42 : 0.6);
  return deHsl(frio(h, h > 36 && h < 64 ? 23 : 20), cl(s * (l > 0.78 ? 0.6 : 0.96)), l * (h > 26 && h < 64 && s > 0.7 ? 0.7 : l > 0.75 ? 0.7 : 0.57));
});
export const claro = guarda((c) => mix(c, '#fff3bf', 0.46));
const alvo = guarda((c) => mix(c, '#fffdf0', 0.78));
/** Luz que volta do chão e clareia a beirada da sombra. */
const volta = guarda((c) => { const [h, s] = hsl(c); return mix(c, s < 0.16 ? '#ffeeda' : h > 80 && h < 265 ? '#d8f6ff' : '#ffdcb4', 0.6); });
/** Contorno: a própria cor, bem funda. */
export const escuro = guarda((c) => {
  const [h, s, l] = hsl(c);
  if (s < 0.2 || l > 0.93) return l > 0.8 ? '#8d7484' : l > 0.45 ? '#4d5470' : '#322b3d';
  return deHsl(frio(h, h > 32 && h < 64 ? 26 : 14), cl(s * 0.78, 0.35, 0.7), 0.17 + 0.14 * l);
});

// ---------------------------------------------------------------- ESTADO DO DESENHO
export const LINHA = 2;
let defs = [], feitos = new Set(), conta = 0, giro = 0, vira = 1, esc = 1;
/** Roda `desenha` do zero e devolve [definições, corpo]. */
export function pinta(desenha) {
  defs = []; feitos = new Set(); conta = 0; giro = 0; vira = 1; esc = 1;
  const s = desenha();
  return [defs.join(''), s];
}
export const n1 = (v) => +(+v).toFixed(1);
const n2 = (v) => +(+v).toFixed(2);
const nomeia = (v) => String(v).replace(/[^0-9a-z]/gi, '_');
/** Guarda uma definição uma vez só e devolve a referência. */
function def(id, texto) { if (!feitos.has(id)) { feitos.add(id); defs.push(texto(`§${id}`)); } return `url(#§${id})`; }
/** Vetor da tela visto de dentro de um grupo girado ou espelhado: a luz não gira com o desenho. */
function luz(x, y) {
  const a = (-giro * Math.PI) / 180;
  return [n2((x * Math.cos(a) - y * Math.sin(a)) * vira), n2(x * Math.sin(a) + y * Math.cos(a))];
}
/** Preenchimento de cima para baixo, de uma cor a outra. */
export const cai = (a, b) => def(nomeia(`v${a.slice(1)}${b.slice(1)}`), (id) => `<linearGradient id="${id}" x2="0" y2="1">${parada(0, a)}${parada(1, b)}</linearGradient>`);
const parada = (o, c) => `<stop offset="${o}" stop-color="${c}"/>`;
function bola(c) {
  const [x, y] = luz(-0.2, -0.25);
  return def(nomeia(`b${c.slice(1)}${x}${y}`), (id) => `<radialGradient id="${id}" cx="${n2(0.5 + x)}" cy="${n2(0.5 + y)}" r=".86">${parada(0, alvo(c))}${parada('.2', claro(c))}${parada('.5', c)}${parada('.82', sombra(c))}${parada(1, mix(sombra(c), fundo(c), 0.6))}</radialGradient>`);
}
function plano(c) {
  const [x, y] = luz(0.3, 0.5);
  return def(nomeia(`l${c.slice(1)}${x}${y}`), (id) => `<linearGradient id="${id}" x1="${n2(0.5 - x)}" y1="${n2(0.5 - y)}" x2="${n2(0.5 + x)}" y2="${n2(0.5 + y)}">${parada(0, claro(c))}${parada('.38', c)}${parada(1, sombra(c))}</linearGradient>`);
}
function borda(c) {
  const [x, y] = luz(0.35, 0.5);
  return def(nomeia(`o${c.slice(1)}${x}${y}`), (id) => `<linearGradient id="${id}" x1="${n2(0.5 - x)}" y1="${n2(0.5 - y)}" x2="${n2(0.5 + x)}" y2="${n2(0.5 + y)}">${parada('.05', mix(escuro(c), c, 0.38))}${parada('.6', escuro(c))}</linearGradient>`);
}
/** Mancha macia (rubor, clarão, sombra que se desfaz). */
export function nuvem(x, y, rx, c, ry = rx, o = 0.6) {
  const u = def(`n${c.slice(1)}`, (id) => `<radialGradient id="${id}">${parada('.1', c)}<stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`);
  return `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="${u}" opacity="${o}"/>`;
}

/** Desenha uma vez, em volta de (0,0), e repete nos pontos [x, y, ângulo]. */
export function repete(fn, pontos) {
  const id = `§d${conta++}`, s = fn();
  defs.push(`<g id="${id}">${s}</g>`);
  return pontos.map(([x, y, a]) => `<use href="#${id}" transform="translate(${n1(x)} ${n1(y)})${a ? ` rotate(${a})` : ''}"/>`).join('');
}

// ---------------------------------------------------------------- PINCÉIS
/** Pinceladas de guache: as mesmas em todo o jogo, recortadas pela forma. */
const PINCELADAS = 'M4 24q9-3 16-13M9 35Q25 27 36 9M14 46q8-3 14-10M34 30q11-7 17-19M21 55q22-8 35-31M46 47q8-5 13-13';
/** Volume: `d` forma fechada, `c` cor. `dentro`: desenho recortado pela forma; b: força do volume; tipo 'bola' ou 'plano'. */
export function V(d, c, { w = LINHA * esc, dentro = '', b = 1, linha = '', regra = '', tipo = b >= 1 ? 'bola' : 'plano', tinta = b >= 1 && esc < 1.3 } = {}) {
  const p = `§p${conta}`, k = `§c${conta}`, f = `§f${conta++}`, R = regra ? ` clip-rule="${regra}" fill-rule="${regra}"` : '';
  defs.push(`<clipPath id="${k}"><path id="${p}" d="${d}"${R}/></clipPath>`);
  const usa = (q, resto) => `<use href="#${q}" ${resto}/>`;
  const faixa = (q, cor, o) => { const [x, y] = luz(q * 0.8, q); return usa(f, `fill="${cor}" opacity="${o}" transform="translate(${x} ${y})"`); };
  let s = usa(p, `fill="${(tipo === 'bola' ? bola : plano)(c)}"`), g = dentro;
  if (tinta) {
    const id = '§t';
    def('t', () => `<path id="${id}" d="${PINCELADAS}"/>`);
    g += usa(id, `stroke="#fff" stroke-width="2.6" opacity=".13"`) + usa(id, `stroke="${fundo(c)}" stroke-width="1.6" opacity=".13" transform="translate(3 3.4)"`);
  }
  if (b) {
    defs.push(`<path id="${f}" d="M-60-60H130V130H-60z${d}" fill-rule="evenodd"/>`);
    // peça grande leva as cinco camadas; miudeza, só sombra e luz (a grade da mochila tem 60 ícones)
    if (b >= 0.8) g += faixa(-7.5 * b, fundo(c), 0.13) + faixa(3 * b, '#fff', 0.13);
    g += faixa(-4.6 * b, fundo(c), b >= 0.8 ? 0.2 : 0.26) + (b > 0.45 ? faixa(-1.4 * b - w / 2, volta(c), 0.5) : '') + faixa(1.1 * b + w / 2, '#fffbe8', 0.5);
  }
  if (g) s += `<g clip-path="url(#${k})">${g}</g>`;
  return s + (w ? usa(p, `stroke="${linha || borda(c)}" stroke-width="${n2(w)}"`) : '');
}
/** Traço. */
export const L = (d, c = T, w = 2, o = 1) => `<path d="${d}" stroke="${c}" stroke-width="${n1(w)}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
/** Costura ou caminho tracejado. */
export const tracejado = (trama, ...a) => L(...a).replace('/>', ` stroke-dasharray="${trama}"/>`);
/** Mancha chapada, sem contorno. */
export const F = (d, c, o = 1) => `<path d="${d}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
/** Cabo roliço com contorno. */
export function tubo(d, c, w = 5, linha = escuro(c)) {
  const [x, y] = luz(-w * 0.15, -w * 0.18), t = (k) => `transform="translate(${n2(x * k)} ${n2(y * k)})"`, r = (cor, q, k, o = 1) => `<path d="${d}" stroke="${cor}" stroke-width="${n2(q)}" ${t(k)}${o < 1 ? ` opacity="${o}"` : ''}/>`;
  return r(linha, w + LINHA * esc * 1.8, 0) + r(volta(c), w, 0) + r(fundo(c), w * 0.86, 0.35) + r(c, w * 0.68, 0.9) + r(w > 3.4 ? claro(c) : mix(c, claro(c), 0.55), w * 0.34, 1.6) + (w > 3.4 ? r('#fff', w * 0.13, 2, 0.75) : '');
}
export const elip = (x, y, rx, ry = rx) => `M${n1(x - rx)} ${n1(y)}a${n1(rx)} ${n1(ry)} 0 1 1 ${n1(rx * 2)} 0a${n1(rx)} ${n1(ry)} 0 1 1 ${n1(-rx * 2)} 0z`;
export const ret = (x, y, w, h, r) => `M${n1(x + r)} ${n1(y)}h${n1(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n1(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n1(2 * r - w)}a${r} ${r} 0 0 1 ${-r} ${-r}v${n1(2 * r - h)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
export const O = (x, y, rx, c, ry = rx, o) => V(elip(x, y, rx, ry), c, o);
export const R = (x, y, w, h, r, c, o) => V(ret(x, y, w, h, r), c, { tipo: 'plano', ...o });
/** Ponto chapado. */
export const D = (x, y, r, c = T, ry = r, o = 1) => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(r)}" ry="${n1(ry)}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
/** Pinta de casca: furinho escuro com a beirada de baixo iluminada. */
export const furo = (x, y, r, c) => D(x + r * 0.3, y + r * 0.45, r, claro(c), r, 0.75) + D(x, y, r, fundo(c), r, 0.8);
/** Brilho de verniz: halo macio, gota inclinada e pinguinho. */
export const B = (x, y, r = 4, a = -40, p = true) => `<g transform="translate(${x} ${y}) rotate(${a})">${nuvem(0, r * 0.35, r * 2.1, '#ffffff', r * 1.5, 0.5)}<path d="M${n1(-r)} ${n1(r * 0.2)}C${n1(-r)} ${n1(-r * 0.7)} ${n1(r * 0.8)} ${n1(-r * 0.8)} ${n1(r)} ${n1(r * 0.05)}C${n1(r * 0.7)} ${n1(r * 0.55)} ${n1(-r * 0.6)} ${n1(-r * 0.05)} ${n1(-r)} ${n1(r * 0.2)}z" fill="#fff" stroke="#fff" stroke-width=".8" opacity=".94"/>${p ? `<circle cx="${n1(-r * 1.55)}" cy="${n1(r * 0.75)}" r="${n1(r * 0.28)}" fill="#fff" opacity=".9"/>` : ''}</g>`;
export const bri = (d, w = 2.6, o = 0.8) => L(d, '#fff', w, o);
export const G = (t, s) => `<g transform="${t}">${s}</g>`;
/** Grupo girado ou espelhado (recebe função: a luz é calculada para o ângulo). */
export function roda(a, x, y, fn) { giro += a * vira; const s = fn(); giro -= a * vira; return G(`rotate(${a} ${x} ${y})`, s); }
export function espelho(x, fn) { vira *= -1; const s = fn(); vira *= -1; return G(`translate(${2 * x} 0) scale(-1 1)`, s); }
/** Aumenta ou encolhe em volta de (0,0) e leva a (x,y); o contorno não afina junto. */
export function escala(k, x, y, fn, traco = 0.86) { const e = esc; esc = Math.max(1, (e / k) * traco); const s = fn(); esc = e; return G(`translate(${n1(x)} ${n1(y)}) scale(${k})`, s); }
/** Encolhe em volta do centro da tela, com ajuste (dx,dy). */
export const cabe = (k, dx, dy, fn) => escala(k, 32 - 32 * k + dx, 32 - 32 * k + dy, fn, 1);
export const par = (x, fn) => fn() + espelho(x, fn);
/** Todos os desenhos: id -> função. Cada arquivo de src/icones põe os seus. */
export const DESENHOS = {};
export const mini = (id, x, y, k) => escala(k, x, y, DESENHOS[id]);

// ---------------------------------------------------------------- PEÇAS QUE SE REPETEM
/** Olho com íris, luz em cima e reflexo embaixo. */
export const olho = (x, y, r = 3, iris = '#7a4b3a') => D(x, y, r, '#2e2029', r * 1.14) + D(x, y + r * 0.42, r * 0.66, iris, r * 0.52, 0.9) + D(x + r * 0.34, y - r * 0.42, r * 0.42, '#fff') + D(x - r * 0.36, y + r * 0.42, r * 0.2, '#fff', r * 0.2, 0.85);
export const bochecha = (x, y, r = 3) => nuvem(x, y, r * 1.5, '#ff6f7d', r, 0.75);
export const riso = (x, y, w = 3, c = T) => L(`M${n1(x - w)} ${y}q${w} ${n1(w * 1.15)} ${n1(w * 2)} 0`, c, 1.8);
/** Folha a partir do pezinho (x,y), apontando para a direita: nervuras e metade de baixo na sombra. */
export const folha = (x, y, a = 0, k = 1, c = COR.folha) => escala(k, x, y, () => roda(a, 0, 0, () => V('M0 0C0-8 8-14 22-11 23-2 13 7 0 0z', c, {
  tipo: 'plano', b: 0.55, dentro: F('M0 0Q11-3 22-11 23-2 13 7 0 0z', sombra(c), 0.55) + L('M0 0Q11-3 20.5-10', claro(c), 1.3) + L('M6.5-1.8l1.6-5.6M12-4l2.5-5M7-1.6l5.6 3M12.5-4l5.5 1', mix(claro(c), c, 0.3), 1),
})));
export const estrela = (x, y, R1, R2, n = 5, g = 0) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = (i / n) * Math.PI - Math.PI / 2 + g, r = i % 2 ? R2 : R1; return `${n1(x + Math.cos(a) * r)} ${n1(y + Math.sin(a) * r)}`; }).join('L')}z`;
/** Estrela gordinha, de pontas redondas. */
export function estrelinha(x, y, R1, c, o) {
  const p = Array.from({ length: 10 }, (_, i) => { const a = (i / 5) * Math.PI - Math.PI / 2, r = i % 2 ? R1 * 0.58 : R1; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  const m = (a, b, t) => `${n1(a[0] + (b[0] - a[0]) * t)} ${n1(a[1] + (b[1] - a[1]) * t)}`;
  let d = `M${m(p[9], p[0], 0.7)}`;
  p.forEach((q, i) => { const s = p[(i + 1) % 10]; d += i % 2 ? `L${m(q, s, 0.7)}` : `Q${n1(q[0])} ${n1(q[1])} ${m(q, s, 0.3)}L${n1(s[0])} ${n1(s[1])}`; });
  return V(`${d}z`, c, o);
}
/** Faísca de quatro pontas. */
export const faisca = (x, y, r = 5, c = '#fff3b0') => F(`M${x} ${n1(y - r)}q${n1(r * 0.16)} ${n1(r * 0.84)} ${r} ${r}q${n1(-r * 0.84)} ${n1(r * 0.16)} ${-r} ${r}q${n1(-r * 0.16)} ${n1(-r * 0.84)} ${-r} ${-r}q${n1(r * 0.84)} ${n1(-r * 0.16)} ${r} ${-r}z`, c) + L(`M${x} ${n1(y - r)}q${n1(r * 0.16)} ${n1(r * 0.84)} ${r} ${r}q${n1(-r * 0.84)} ${n1(r * 0.16)} ${-r} ${r}q${n1(-r * 0.16)} ${n1(-r * 0.84)} ${-r} ${-r}q${n1(r * 0.84)} ${n1(-r * 0.16)} ${r} ${-r}z`, escuro(c), 1.1);
/** Rodela de fruta cítrica. */
export function rodela(x, y, r, c, polpa = c, n = 8) {
  const q = Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2 + 0.2), P = (a, k) => `${n1(x + Math.cos(a) * r * k)} ${n1(y + Math.sin(a) * r * k)}`;
  const g = q.map((a) => { const m = a + Math.PI / n, e = Math.PI / n * 0.72; return `M${P(m, 0.12)}L${P(m - e, 0.68)}Q${P(m, 0.86)} ${P(m + e, 0.68)}z`; }).join('');
  return O(x, y, r, c, r, { b: 0.45 }) + D(x, y, r * 0.84, '#fff3d0') + `<path d="${g}" fill="${polpa}" stroke="${polpa}" stroke-width="${n1(r * 0.07)}"/>` + q.map((a) => L(`M${P(a + Math.PI / n - 0.12, 0.34)}L${P(a + Math.PI / n - 0.08, 0.6)}`, claro(polpa), r * 0.09)).join('');
}
