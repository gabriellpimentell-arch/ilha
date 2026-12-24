// Pincéis do mapa ilustrado: cores, contornos macios tirados das células e formas prontas. Nada aqui conhece o jogo.
import { N, clamp } from '../core.js';

export const TAU = Math.PI * 2;
export const TINTA = '#4a3a35', CREME = '#fff8e8', NEVE = '#f7fbff';
export const FONTE = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", "Segoe UI", system-ui, sans-serif';

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const guardadas = new Map();
/** Mistura duas cores #rrggbb (t = 0 é a primeira). */
export function mistura(a, b, t) {
  const k = `${a}${b}${t}`;
  let r = guardadas.get(k);
  if (!r) {
    const q = rgb(b);
    r = `#${rgb(a).map((v, i) => Math.round(clamp(v + (q[i] - v) * t, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
    if (guardadas.size > 4000) guardadas.clear();
    guardadas.set(k, r);
  }
  return r;
}
/** Sombra e luz com temperatura: a sombra puxa para o vinho-azulado, a luz para o amarelo. */
export const escura = (c, t = 0.25) => mistura(c, '#3b2b52', t);
export const clara = (c, t = 0.3) => mistura(c, '#fff6cf', t);
/** Contorno: a própria cor, bem funda. */
export const traco = (c) => mistura(c, '#45262c', 0.62);

/** Ondulação lenta e fixa do lugar (-1..1): deixa as beiradas com cara de feitas à mão. */
export const onda = (x, z, s = 0) => (Math.sin(x * 0.83 + z * 0.41 + s) + Math.sin(z * 1.07 - x * 0.37 + s * 1.7) + Math.sin(x * 1.9 + z * 1.6 + s * 2.3) * 0.6) / 2.6;

const M = 12, L = N + M * 2 + 2; // folga em volta do mapa: as faixas do mar passam da borda
/**
 * Contorno das células em que `dentro(cx, cz)` vale, em curvas macias, como lista de anéis de pontos.
 * passos: quantas vezes alisa (sem encolher: vai e volta, como Taubin); mao: tamanho da ondulação, em células.
 */
export function aneis(dentro, passos = 5, mao = 0.1, s = 0) {
  const saida = new Map(), chave = (x, z) => (z + M) * L + x + M, livre = new Uint8Array(L * L);
  for (let z = -M; z < N + M; z++) for (let x = -M; x < N + M; x++) if (dentro(x, z)) livre[chave(x, z)] = 1;
  const tem = (x, z) => x >= -M && z >= -M && livre[chave(x, z)];
  const liga = (ax, az, bx, bz) => { const k = chave(ax, az), l = saida.get(k); if (l) l.push([ax, az, bx, bz]); else saida.set(k, [[ax, az, bx, bz]]); };
  for (let z = -M; z < N + M; z++) for (let x = -M; x < N + M; x++) {
    if (!livre[chave(x, z)]) continue;
    if (!tem(x, z - 1)) liga(x, z, x + 1, z);
    if (!tem(x + 1, z)) liga(x + 1, z, x + 1, z + 1);
    if (!tem(x, z + 1)) liga(x + 1, z + 1, x, z + 1);
    if (!tem(x - 1, z)) liga(x, z + 1, x, z);
  }
  const todos = [];
  for (const lista of saida.values()) while (lista.length) {
    let e = lista.pop();
    const X = [], Z = [], [ix, iz] = e;
    for (;;) {
      X.push((e[0] + e[2]) / 2); Z.push((e[1] + e[3]) / 2);
      if (e[2] === ix && e[3] === iz) break;
      const l = saida.get(chave(e[2], e[3])), dx = e[2] - e[0], dz = e[3] - e[1];
      let i = l.findIndex((o) => (o[2] - o[0]) * -dz + (o[3] - o[1]) * dx > 0); // em diagonal, as manchas ficam separadas
      if (i < 0) i = 0;
      e = l.splice(i, 1)[0];
    }
    const n = X.length;
    let a = X, b = Z;
    for (let k = 0; k < passos * 2; k++) {
      const f = k % 2 ? -0.53 : 0.5, c = new Array(n), d = new Array(n);
      for (let i = 0; i < n; i++) {
        const p = i ? i - 1 : n - 1, q = i + 1 < n ? i + 1 : 0;
        c[i] = a[i] + f * ((a[p] + a[q]) / 2 - a[i]);
        d[i] = b[i] + f * ((b[p] + b[q]) / 2 - b[i]);
      }
      a = c; b = d;
    }
    todos.push(a.map((x, i) => [x + onda(x, b[i], s) * mao, b[i] + onda(b[i], x, s + 4) * mao]));
  }
  return todos;
}
/** Anéis -> Path2D de curvas. */
export function curvas(lista) {
  const p = new Path2D();
  for (const r of lista) {
    const n = r.length, m = (i) => { const a = r[i % n], b = r[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    p.moveTo(...m(0));
    for (let i = 1; i <= n; i++) p.quadraticCurveTo(...r[i % n], ...m(i));
    p.closePath();
  }
  return p;
}
export const contorno = (dentro, passos, mao, s) => curvas(aneis(dentro, passos, mao, s));

// ---------------------------------------------------------------- formas (servem soltas ou somadas num caminho só)
export const bola = (x, z, rx, rz = rx, a = 0, p = new Path2D()) => { p.moveTo(x + Math.cos(a) * rx, z + Math.sin(a) * rx); p.ellipse(x, z, rx, rz, a, 0, TAU); return p; };
export const caixa = (x, z, w, h, r = 0, p = new Path2D()) => { p.roundRect(x, z, w, h, r); return p; };
export const poli = (...pts) => { const p = new Path2D(); pts.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z))); p.closePath(); return p; };
export const fio = (pts, p = new Path2D()) => { pts.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z))); return p; };
/** Polígono de cantos arredondados (raio r). */
export function macio(pts, r, p = new Path2D()) {
  const n = pts.length, meio = ([a, b], [c, d]) => [(a + c) / 2, (b + d) / 2];
  p.moveTo(...meio(pts[n - 1], pts[0]));
  for (let i = 0; i < n; i++) p.arcTo(...pts[i], ...meio(pts[i], pts[(i + 1) % n]), r);
  p.closePath();
  return p;
}
/** Bolota de gominhos: copas, moitas, nuvens e lã. */
export function gomos(x, z, rx, rz, n = 8, giro = 0.3, fundo = 1.24, p = new Path2D()) {
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU + giro, m = a - TAU / n / 2;
    if (i) p.quadraticCurveTo(x + Math.cos(m) * rx * fundo, z + Math.sin(m) * rz * fundo, x + Math.cos(a) * rx, z + Math.sin(a) * rz);
    else p.moveTo(x + Math.cos(a) * rx, z + Math.sin(a) * rz);
  }
  p.closePath();
  return p;
}

/** Pincel preso a uma tela: pinta (enche e contorna), risco (só linha). `linha` é a espessura comum, em células. */
export function pinceis(g) {
  const b = {
    g, linha: 0.09,
    pinta(p, cor, borda, w = b.linha) { if (cor) { g.fillStyle = cor; g.fill(p); } if (borda) { g.strokeStyle = borda; g.lineWidth = w; g.stroke(p); } },
    risco(p, cor, w = b.linha) { g.strokeStyle = cor; g.lineWidth = w; g.stroke(p instanceof Path2D ? p : fio(p)); },
    dentro(p, f) { g.save(); g.clip(p); f(); g.restore(); },
  };
  return b;
}
