// Construções do mapa ilustrado: miniaturas com volume, vistas do sul e do alto, em qualquer um dos 4 giros.
// Cada uma é desenhada em volta do meio da beirada sul da pegada: x para a direita, y para cima negativo, em células.
import { BUILDINGS, doorOf, footprint } from '../data/buildings.js';
import { NEVE, TAU, TINTA, CREME, bola, caixa, clara, escura, fio, gomos, mistura, poli, traco } from './pincel.js';

// forma do telhado: arco (redondo), agua (duas águas), quatro (quatro águas), cogumelo. eixo: a cumeeira, com rot 0, corre para a frente ('z') ou de lado ('x').
const TIPOS = {
  house: { teto: '#ee7359', parede: '#fdf0d8', porta: '#a5683d', forma: 'arco', eixo: 'z', simbolo: 'casa', chamine: true, floreira: ['#ffffff', '#ff9ec2'] },
  townhall: { teto: '#6e97cb', parede: '#f8ecd4', porta: '#97503a', forma: 'quatro', eixo: 'x', simbolo: 'relogio', torre: true },
  pharmacy: { teto: '#4dbb95', parede: '#f8f5ea', porta: '#2f9a7c', forma: 'arco', eixo: 'z', simbolo: 'cruz', toldo: '#46b48d', chamine: true },
  florist: { teto: '#f083ab', parede: '#fbeae6', porta: '#9a78c9', forma: 'agua', eixo: 'z', simbolo: 'flor', toldo: '#f58fb2', floreira: ['#ffd75e', '#ff8a5c', '#c39af0'] },
  grocer: { teto: '#6cb552', parede: '#fbeecb', porta: '#4f9a45', forma: 'agua', eixo: 'x', baixo: true, simbolo: 'maca', toldo: '#f79a4d', platibanda: '#f2ae62' },
  stall_food: { teto: '#f58a4b', parede: '#c4514a', simbolo: 'lanche', barraca: true },
  stall_fish: { teto: '#3f9fcd', parede: '#2f7fa8', simbolo: 'peixe', barraca: true },
  cottage_a: { teto: '#5b9cd2', parede: '#fdf0d8', porta: '#e2a743', forma: 'agua', eixo: 'z', chamine: true, floreira: ['#ff8f7a', '#ffffff'] },
  cottage_b: { teto: '#f4ab44', parede: '#eaf1dc', porta: '#da6350', forma: 'agua', eixo: 'x', chamine: true, floreira: ['#ffd24d', '#ff9ec2'], agua: true },
  cottage_c: { teto: '#ab7ed6', parede: '#f6e8d6', porta: '#3f9d8d', forma: 'cogumelo', eixo: 'z', floreira: ['#c39af0', '#ffffff'] },
  porto: { teto: '#dd9d60', parede: '#7cc3cc', porta: '#a5683d', forma: 'agua', eixo: 'z', simbolo: 'ancora' },
  celeiro: { teto: '#a07a64', parede: '#cf5947', porta: '#b5473a', forma: 'arco', eixo: 'z', celeiro: true },
};

export function predios(b, est, K) {
  const { pinta, risco, dentro, g } = b, neve = est === 3, l = () => b.linha;

  // ---------------------------------------------------------------- símbolos
  const SIMBOLO = {
    casa(x, y, r) { const q = new Path2D(); q.moveTo(x, y + r * 0.66); q.bezierCurveTo(x - r * 1.25, y - r * 0.1, x - r * 0.5, y - r * 0.92, x, y - r * 0.28); q.bezierCurveTo(x + r * 0.5, y - r * 0.92, x + r * 1.25, y - r * 0.1, x, y + r * 0.66); pinta(q, '#ee4f55'); },
    relogio(x, y, r) { risco([[x, y - r * 0.55], [x, y], [x + r * 0.42, y + r * 0.14]], TINTA, r * 0.2); for (let i = 0; i < 4; i++) pinta(bola(x + Math.cos((i * TAU) / 4) * r * 0.76, y + Math.sin((i * TAU) / 4) * r * 0.76, r * 0.08), TINTA); },
    cruz(x, y, r) { const q = caixa(x - r * 0.24, y - r * 0.68, r * 0.48, r * 1.36, r * 0.12); caixa(x - r * 0.68, y - r * 0.24, r * 1.36, r * 0.48, r * 0.12, q); pinta(q, '#2fa87c'); },
    flor(x, y, r) { const q = new Path2D(); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - TAU / 4; bola(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.34, r * 0.34, 0, q); } pinta(q, '#f0699a'); pinta(bola(x, y, r * 0.27), '#ffd24d'); },
    maca(x, y, r) { const q = bola(x - r * 0.22, y + r * 0.12, r * 0.44, r * 0.52); bola(x + r * 0.22, y + r * 0.12, r * 0.44, r * 0.52, 0, q); pinta(q, '#ee4a42'); pinta(bola(x - r * 0.32, y - r * 0.1, r * 0.13, r * 0.18, 0.5), '#ffb3a8'); risco([[x, y - r * 0.3], [x + r * 0.06, y - r * 0.68]], '#7a5230', r * 0.13); pinta(bola(x + r * 0.32, y - r * 0.56, r * 0.28, r * 0.14, -0.5), '#4fa64c'); },
    lanche(x, y, r) { const q = new Path2D(); q.arc(x, y - r * 0.06, r * 0.66, Math.PI, 0); q.closePath(); pinta(q, '#eda94f'); pinta(caixa(x - r * 0.74, y - r * 0.06, r * 1.48, r * 0.2, r * 0.1), '#6cc04f'); pinta(caixa(x - r * 0.64, y + r * 0.14, r * 1.28, r * 0.2, 0), '#a8553a'); pinta(caixa(x - r * 0.64, y + r * 0.34, r * 1.28, r * 0.28, r * 0.13), '#eda94f'); },
    ancora(x, y, r) { const c = '#2f6f96'; risco([[x, y - r * 0.4], [x, y + r * 0.6]], c, r * 0.2); risco([[x - r * 0.3, y - r * 0.12], [x + r * 0.3, y - r * 0.12]], c, r * 0.18); pinta(bola(x, y - r * 0.55, r * 0.17), null, c, r * 0.15); const q = new Path2D(); q.arc(x, y + r * 0.04, r * 0.56, Math.PI * 0.08, Math.PI * 0.92); risco(q, c, r * 0.2); },
    peixe(x, y, r) { pinta(poli([x - r * 0.3, y], [x - r * 0.82, y - r * 0.44], [x - r * 0.82, y + r * 0.44]), '#f07a4a'); pinta(bola(x + r * 0.12, y, r * 0.6, r * 0.4), '#f58a4f'); pinta(bola(x + r * 0.42, y - r * 0.08, r * 0.1), TINTA); },
  };
  function placa(x, y, r, simbolo, cor) { pinta(bola(x + 0.05, y + 0.12, r), 'rgba(50,30,40,.3)'); pinta(bola(x, y, r), CREME, traco(cor), Math.max(0.13, l())); pinta(bola(x, y, r * 0.86), null, mistura(cor, '#ffffff', 0.15), r * 0.13); SIMBOLO[simbolo](x, y, r * 0.8); }

  // ---------------------------------------------------------------- peças da fachada
  function janela(x, y, w, h, floreira) {
    pinta(caixa(x - w / 2 - 0.08, y - h - 0.08, w + 0.16, h + 0.16, 0.14), '#fffdf6', 'rgba(110,76,62,.75)', l() * 0.7);
    pinta(caixa(x - w / 2, y - h, w, h, 0.1), neve ? '#ffe08e' : '#a9e2ef'); pinta(poli([x - w / 2, y - h * 0.35], [x + w * 0.2, y - h], [x + w / 2, y - h], [x + w / 2, y - h * 0.9], [x - w * 0.25, y], [x - w / 2, y]), 'rgba(255,255,255,.42)');
    risco([[x, y - h], [x, y]], '#fffdf6', 0.08);
    if (floreira) { pinta(caixa(x - w / 2 - 0.12, y + 0.02, w + 0.24, 0.17, 0.05), '#b9744a', traco('#b9744a'), l() * 0.5); floreira.forEach((c, i) => pinta(bola(x - w * 0.36 + (i * w * 0.72) / Math.max(1, floreira.length - 1), y + 0.02, 0.12), neve ? NEVE : c)); }
  }
  function porta(x, e, H) {
    const h = Math.min(H * 0.9, 1.12), w = 0.42, p = (k) => { const q = new Path2D(); q.moveTo(x - w - k, 0); q.lineTo(x - w - k, -h + w); q.arc(x, -h + w, w + k, Math.PI, 0); q.lineTo(x + w + k, 0); q.closePath(); return q; };
    pinta(p(0.12), '#f4e6cb', 'rgba(110,76,62,.7)', l() * 0.7); pinta(p(0), e.porta, traco(e.porta), l() * 0.7);
    pinta(bola(x, -h + w + 0.02, 0.17), '#ffe9a8'); pinta(bola(x + 0.24, -h * 0.4, 0.07), '#ffd45e');
    pinta(caixa(x - 0.62, -0.06, 1.24, 0.24, 0.08), '#e9dcc4', 'rgba(110,96,82,.8)', l() * 0.6); // degrau
  }
  /** Faixa de lona listrada com barra em ondas, na frente da parede. */
  function toldo(x0, x1, y0, y1, cor, n) {
    const w = (x1 - x0) / n, forma = new Path2D(); forma.moveTo(x0 + 0.12, y0); forma.lineTo(x1 - 0.12, y0); forma.lineTo(x1, y1);
    for (let i = n; i > 0; i--) forma.quadraticCurveTo(x0 + (i - 0.5) * w, y1 + 0.26, x0 + (i - 1) * w, y1);
    forma.closePath();
    pinta(forma, '#fffaf0');
    dentro(forma, () => { for (let i = 0; i < n; i += 2) pinta(caixa(x0 + i * w, y0, w, y1 - y0 + 0.3), cor); g.globalAlpha = 0.16; pinta(caixa(x0, y1 - 0.12, x1 - x0, 0.5), '#5a3040'); g.globalAlpha = 1; });
    pinta(forma, null, traco(cor), l() * 0.8);
  }
  function parede(e, forma, W, H) {
    pinta(forma, e.parede);
    dentro(forma, () => {
      pinta(caixa(W / 2 - 0.5, -9, 0.6, 9), escura(e.parede, 0.09));
      pinta(caixa(-W / 2 - 1, -H - 0.12, W + 2, 0.3), escura(e.parede, 0.17)); // sombra do beiral
      if (e.celeiro) { const t = new Path2D(); for (let x = -W / 2 + 0.42; x < W / 2; x += 0.42) { t.moveTo(x, 0); t.lineTo(x, -H - 2); } risco(t, escura(e.parede, 0.24), 0.07); }
      const pes = new Path2D(); for (let x = -W / 2, i = 0; x < W / 2; x += 0.46, i++) caixa(x, -0.2 - (i % 2) * 0.05, 0.42, 0.3, 0.1, pes);
      pinta(pes, neve ? '#e4ebf0' : '#c8c2b6'); // rodapé de pedra
    });
    pinta(forma, null, traco(mistura(e.parede, '#a87a58', 0.5)), l() * 0.85);
  }
  function fachada(o, e, lado, W, H) {
    const d = BUILDINGS[o.type], meia = W / 2;
    if (lado === 'frente') {
      const px = d.porta + 0.5 - d.w / 2;
      if (e.celeiro) {
        const h = 1.12; pinta(caixa(-0.86, -h, 1.72, h, 0.05), '#fff8ea', traco('#b9958a'), l() * 0.7);
        for (const s of [-1, 1]) { const x = s < 0 ? -0.76 : 0.05; pinta(caixa(x, -h + 0.1, 0.71, h - 0.12), e.porta); risco([[x, -h + 0.1], [x + 0.71, -0.02]], '#fff8ea', 0.11); risco([[x + 0.71, -h + 0.1], [x, -0.02]], '#fff8ea', 0.11); }
        return;
      }
      if (o.type === 'townhall') {
        for (const x of [-2.7, -1.75, 1.75, 2.7]) janela(x, -0.42, 0.52, 0.72);
        pinta(caixa(-1.36, -0.14, 2.72, 0.32, 0.06), '#e9dfcb', traco('#b9ad98'), l() * 0.6); porta(px, e, H);
        for (const x of [-1.1, -0.72, 0.72, 1.1]) pinta(caixa(x - 0.12, -H - 0.1, 0.24, H, 0.06), '#fffaf0', 'rgba(120,96,80,.6)', l() * 0.5);
        const f = poli([-1.55, -H - 0.02], [0, -H - 0.92], [1.55, -H - 0.02]); pinta(f, '#fff6e2', traco(e.teto), l()); pinta(bola(0, -H - 0.3, 0.22), '#ffd45e', traco('#ffd45e'), l() * 0.5);
        return;
      }
      for (const x of [(-meia + px - 0.5) / 2, (meia + px + 0.5) / 2]) { const w = Math.min(0.92, Math.abs(x - px) * 2 - 1.25); if (w > 0.4) janela(x, -0.44, w, 0.58, e.floreira); }
      porta(px, e, H);
      if (e.toldo) toldo(-meia - 0.05, meia + 0.05, -H - 0.12, -H + 0.36, e.toldo, W > 4 ? 9 : 7);
      if (o.type === 'grocer') { const f = new Path2D(); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) bola(s * (0.85 + i * 0.27), -0.2, 0.15, 0.15, 0, f); pinta(caixa(-2.15, -0.2, 1.42, 0.3, 0.05), '#a8683f'); pinta(caixa(0.73, -0.2, 1.42, 0.3, 0.05), '#a8683f'); pinta(f, '#f0604a'); }
      if (o.type === 'florist') { const f = new Path2D(); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) bola(s * (0.9 + i * 0.3), -0.1 - (i % 2) * 0.12, 0.14, 0.14, 0, f); pinta(f, '#ff9a5e'); }
    } else if (lado === 'fundo') {
      const n = W > 5 ? [-2.4, -1.4, 1.4, 2.4] : [-W * 0.27, W * 0.27];
      for (const x of n) janela(x, -0.44, W > 5 ? 0.52 : 0.84, 0.6, e.floreira);
      if (!e.celeiro) { const h = new Path2D(); for (let i = 0; i < 5; i++) bola((i % 2 ? 0.14 : -0.12), -0.1 - i * 0.26, 0.22, 0.18, 0, h); pinta(h, neve ? '#bcd6cf' : '#6cb85a'); }
    } else for (const x of W > 4.4 ? [-1.3, 0, 1.3] : [-W * 0.24, W * 0.24]) janela(x, -0.44, 0.78, 0.6, e.floreira);
  }

  // ---------------------------------------------------------------- telhados
  const nevada = (c, t) => (neve ? mistura(c, NEVE, t) : c);
  /** Perfil do telhado: pontos (posição -1..1, altura 0..1), da esquerda para a direita. */
  const perfil = (forma) => (forma === 'arco' ? Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.86, Math.sin(a) ** 0.92]; })
    : Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return [t, 1 - Math.abs(t)]; }));
  function telhas(linhas, juntas, cor) { const c = neve ? mistura(cor, '#7f9cc0', 0.35) : escura(cor, 0.24); g.globalAlpha = neve ? 0.32 : 0.75; risco(linhas, c, 0.075); risco(juntas, c, 0.06); g.globalAlpha = 1; }

  /** Cumeeira apontada para quem olha: a empena aparece inteira. */
  function telhadoFrente(o, e, lado, W, P, H, R) {
    const a = W / 2 + 0.3, pts = perfil(e.forma).map(([x, h]) => [x * a, -H + 0.16 - h * R]), n = pts.length - 1, fundo = -P;
    const casca = new Path2D(); casca.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts) casca.lineTo(x, y); casca.lineTo(pts[n][0], pts[n][1] + fundo); for (let i = n; i >= 0; i--) casca.lineTo(pts[i][0], pts[i][1] + fundo); casca.closePath();
    const parte = perfil(e.forma).map(([x, h]) => [x * (W / 2), -H + 0.16 - h * (R - 0.22)]), empena = poli([-W / 2, 0], [-W / 2, -H + 0.1], ...parte.slice(1, -1), [W / 2, -H + 0.1], [W / 2, 0]);
    // a água de trás das empenas: cada tira com a sua luz
    pinta(casca, e.teto);
    dentro(casca, () => {
      for (let i = 0; i < n; i++) {
        const [p, q] = [pts[i], pts[i + 1]], incl = Math.atan2(p[1] - q[1], q[0] - p[0]) / (Math.PI / 2); // -1 (desce à direita) .. 1 (sobe)
        const c = incl > 0 ? clara(e.teto, 0.1 + 0.26 * (1 - incl)) : escura(e.teto, -incl * 0.24), borda = i < 1 || i >= n - 1;
        pinta(poli([p[0], p[1]], [q[0] + 0.03, q[1]], [q[0] + 0.03, q[1] + fundo - 0.1], [p[0], p[1] + fundo - 0.1]), nevada(c, borda ? 0.25 : 0.84));
      }
      const linhas = new Path2D(), juntas = new Path2D();
      for (let i = 1; i < n; i++) { linhas.moveTo(...pts[i]); linhas.lineTo(pts[i][0], pts[i][1] + fundo); for (let k = i % 2 ? 0.25 : 0.5; k < P; k += 0.5) { juntas.moveTo(pts[i][0], pts[i][1] - k); juntas.lineTo(pts[i - 1][0], pts[i - 1][1] - k); } }
      telhas(linhas, juntas, e.teto);
      const [mx, my] = pts[n / 2]; risco([[mx, my], [mx, my + fundo]], nevada(clara(e.teto, 0.42), 0.9), 0.2);
    });
    pinta(casca, null, traco(e.teto), l());
    if (e.chamine) chamine(W * 0.24, -H - R * 0.55 - P * 0.62);
    parede(e, empena, W, H);
    dentro(empena, () => { if (o.type === 'cottage_a' && lado !== 'lado') { risco([[-W / 2, -H + 0.05], [W / 2, -H + 0.05]], '#a5714a', 0.14); risco([[-0.9, -H], [-0.35, -H - 1]], '#a5714a', 0.12); risco([[0.9, -H], [0.35, -H - 1]], '#a5714a', 0.12); } });
    const beira = fio(pts); risco(beira, traco(e.teto), 0.34); risco(beira, neve ? NEVE : clara(e.parede, 0.6), 0.19);
    fachada(o, e, lado, W, H);
    return [0, -H - R * 0.42];
  }
  /** Cumeeira de lado: a água do sul aparece inteira e a do norte, uma tira. */
  function telhadoLado(o, e, lado, W, P, H, R) {
    const a = W / 2 + 0.28, quatro = e.forma === 'quatro';
    // t: 0 no beiral do sul .. 1 no do norte; h: 0..1. As quatro águas param no terraço de cima: o resto fica escondido atrás.
    const pts = quatro ? [[0, 0], [0.1, 0.2], [0.2, 0.4], [0.3, 0.6], [0.4, 0.8], [0.62, 0.8]] : perfil(e.forma).map(([t, h]) => [(t - 1) * -0.5, h]).reverse();
    const meio = 0.4, larg = (h) => a - (quatro ? h * 1.55 : 0), n = pts.length - 1;
    parede(e, caixa(-W / 2, -H, W, H), W, H);
    fachada(o, e, lado, W, H);
    const casca = new Path2D(), E = [], D_ = []; for (const [t, h] of pts) { const y = -H + 0.2 - t * (P + 0.2) - h * R; E.push([-larg(h), y]); D_.push([larg(h), y]); }
    casca.moveTo(...E[0]); for (const p of D_) casca.lineTo(...p); for (let i = n; i >= 0; i--) casca.lineTo(...E[i]); casca.closePath();
    g.save(); g.translate(0, 0.16); g.globalAlpha = 0.2; pinta(poli([-W / 2, D_[0][1]], [W / 2, D_[0][1]], [W / 2, D_[0][1] + 0.12], [-W / 2, D_[0][1] + 0.12]), '#3b2b52'); g.restore();
    for (let i = n - 1; i >= 0; i--) { // do norte para o sul: quem está na frente cobre
      if (E[i + 1][1] >= E[i][1]) continue; // virada para longe: não se vê
      const incl = (pts[i + 1][1] - pts[i][1]) * 6, c = incl > 0 ? mistura(clara(e.teto, 0.12), escura(e.teto, 0.1), Math.min(1, incl) * 0.8) : clara(e.teto, 0.34);
      pinta(poli(E[i], D_[i], [D_[i + 1][0], D_[i + 1][1] - 0.02], [E[i + 1][0], E[i + 1][1] - 0.02]), nevada(c, i === 0 ? 0.22 : 0.84));
    }
    const vis = poli(E[0], D_[0], ...[...Array(n).keys()].map((i) => D_[i + 1]).filter((p, i, v) => p[1] <= Math.min(...v.slice(0, i + 1).map((q) => q[1]))), ...[...Array(n).keys()].map((i) => E[i + 1]).filter((p, i, v) => p[1] <= Math.min(...v.slice(0, i + 1).map((q) => q[1]))).reverse());
    dentro(vis, () => {
      const linhas = new Path2D(), juntas = new Path2D(); let alto = Infinity;
      for (let i = 0; i < n; i++) { const [y0, y1] = [E[i][1], E[i + 1][1]]; if (y1 >= y0 || y1 > alto) continue; alto = y1; linhas.moveTo(-a, y1); linhas.lineTo(a, y1); for (let x = -a + (i % 2 ? 0.25 : 0.5); x < a; x += 0.5) { juntas.moveTo(x, y0); juntas.lineTo(x, y1); } }
      telhas(linhas, juntas, e.teto);
      if (quatro) for (const s of [-1, 1]) pinta(poli([s * a, E[0][1]], [s * larg(0.8), -H + 0.2 - meio * (P + 0.2) - 0.8 * R], [s * larg(0.8), -99], [s * a, -99]), s < 0 ? 'rgba(255,255,230,.22)' : 'rgba(50,40,90,.2)');
    });
    if (!quatro) for (const q of [-1, 1]) { const x = q * (a - 0.1), topo2 = Math.min(...E.map((p) => p[1])); risco([[x, E[0][1]], [x, topo2]], traco(e.teto), 0.32); risco([[x, E[0][1] - 0.02], [x, topo2 + 0.02]], neve ? NEVE : clara(e.parede, 0.6), 0.17); } // testeiras das empenas, de lado
    pinta(vis, null, traco(e.teto), l());
    const cume = Math.min(...E.map((p) => p[1]));
    if (!quatro && e.forma !== 'arco') risco([[-a, -H + 0.2 - 0.5 * (P + 0.2) - R], [a, -H + 0.2 - 0.5 * (P + 0.2) - R]], nevada(clara(e.teto, 0.42), 0.9), 0.2);
    if (e.agua && lado === 'frente') { const y = -H - 0.36; pinta(poli([-0.62, y], [-0.62, y - 0.42], [0, y - 0.98], [0.62, y - 0.42], [0.62, y]), e.parede, traco(e.teto), l() * 0.8); risco([[-0.8, y - 0.34], [0, y - 1.06], [0.8, y - 0.34]], traco(e.teto), 0.28); risco([[-0.8, y - 0.34], [0, y - 1.06], [0.8, y - 0.34]], nevada(clara(e.teto, 0.3), 0.9), 0.15); janela(0, y - 0.08, 0.42, 0.42); }
    if (e.chamine) chamine(W * 0.26, cume + 0.45);
    if (e.platibanda && lado === 'frente') {
      const c = e.platibanda, p = new Path2D(), y = -H - 0.02, m = W / 2 + 0.12; p.moveTo(-m, y); p.lineTo(-m, y - 0.7); p.quadraticCurveTo(-m * 0.62, y - 0.7, -m * 0.5, y - 1.05); p.quadraticCurveTo(0, y - 1.7, m * 0.5, y - 1.05); p.quadraticCurveTo(m * 0.62, y - 0.7, m, y - 0.7); p.lineTo(m, y); p.closePath();
      pinta(p, '#fdf1d4', traco(c), l()); const q = new Path2D(); q.moveTo(-m, y - 0.62); q.quadraticCurveTo(-m * 0.62, y - 0.62, -m * 0.5, y - 0.97); q.quadraticCurveTo(0, y - 1.62, m * 0.5, y - 0.97); q.quadraticCurveTo(m * 0.62, y - 0.62, m, y - 0.62); risco(q, traco(c), 0.32); risco(q, neve ? NEVE : c, 0.2);
      toldo(-W / 2 - 0.05, W / 2 + 0.05, -H - 0.12, -H + 0.36, e.toldo, 9);
      return [0, y - 0.66];
    }
    return [0, (E[0][1] + cume) / 2];
  }
  function chamine(x, y) {
    pinta(caixa(x - 0.24, y - 0.75, 0.48, 0.85, 0.05), '#d68a68', traco('#d68a68'), l() * 0.8); pinta(caixa(x - 0.31, y - 0.86, 0.62, 0.22, 0.06), neve ? NEVE : '#e7a785', traco('#d68a68'), l() * 0.7);
    if (est >= 2) { g.globalAlpha = 0.75; for (const [i, j, r] of [[0.12, 1.2, 0.2], [0.34, 1.62, 0.27], [0.72, 2.05, 0.34]]) pinta(bola(x + i, y - j, r, r * 0.85), '#ffffff'); g.globalAlpha = 1; }
  }
  function cogumelo(o, e, lado, W, P, H, R) {
    const p = new Path2D(); p.moveTo(-W / 2 + 0.1, 0); p.quadraticCurveTo(-W / 2 + 0.25, -H * 0.6, -W / 2 + 0.2, -H - 0.3); p.lineTo(W / 2 - 0.2, -H - 0.3); p.quadraticCurveTo(W / 2 - 0.25, -H * 0.6, W / 2 - 0.1, 0); p.closePath();
    parede(e, p, W, H); fachada(o, e, lado, W, H);
    const a = W / 2 + 0.42, y = -H + 0.12, topo = -H - R - P, c = new Path2D(); c.moveTo(-a, y - 0.35); c.bezierCurveTo(-a * 1.02, topo + 0.3, -a * 0.6, topo, 0, topo); c.bezierCurveTo(a * 0.6, topo, a * 1.02, topo + 0.3, a, y - 0.35); c.quadraticCurveTo(a * 0.96, y + 0.05, a * 0.7, y + 0.1); c.quadraticCurveTo(0, y + 0.36, -a * 0.7, y + 0.1); c.quadraticCurveTo(-a * 0.96, y + 0.05, -a, y - 0.35); c.closePath();
    pinta(c, e.teto);
    dentro(c, () => {
      pinta(bola(0.35, y + 0.1, a * 1.1, 0.95), escura(e.teto, 0.18)); pinta(bola(-a * 0.2, topo + 1.5, a * 0.72, 1.35), clara(e.teto, 0.16));
      if (neve) pinta(gomos(0, topo + 0.9, a * 0.95, 1.55, 9, 0.2), NEVE);
      for (const [i, j, r] of [[-0.62, 0.42, 0.34], [0.05, 0.24, 0.4], [0.62, 0.5, 0.34], [-0.25, 0.66, 0.36], [0.34, 0.8, 0.27], [-0.72, 0.8, 0.22], [-0.3, 0.08, 0.24], [0.45, 0.12, 0.22]]) pinta(bola(i * a, topo + (y - topo) * j, r, r * 0.84), neve ? '#e6dff4' : '#fff8ee');
    });
    pinta(c, null, traco(e.teto), l());
  }

  // ---------------------------------------------------------------- as que não são casa
  function barraca(o, e, lado, W, P) {
    const m = W / 2 - 0.05, H = 1.6, c = '#b97b4c';
    if (lado === 'frente' || lado === 'fundo') {
      for (const s of [-1, 1]) pinta(caixa(s * m - 0.09, -H - 0.3, 0.18, H + 0.3, 0.05), c, traco(c), l() * 0.6);
      pinta(caixa(-m, -H + 0.1, m * 2, H - 0.75, 0), escura(c, 0.45)); // dentro da barraca, na sombra
      if (lado === 'frente') { const f = new Path2D(); for (let i = 0; i < 6; i++) bola(-m + 0.32 + i * ((m * 2 - 0.64) / 5), -0.86, 0.17, 0.13, 0, f); pinta(f, o.type === 'stall_fish' ? '#ffb48a' : '#ffd36e'); }
      pinta(caixa(-m - 0.12, -0.8, m * 2 + 0.24, 0.84, 0.08), e.parede, traco(e.parede), l() * 0.8);
      pinta(caixa(-m - 0.2, -0.9, m * 2 + 0.4, 0.22, 0.07), clara(c, 0.4), traco(c), l() * 0.7);
      const t = new Path2D(); for (let i = 0; i < 5; i++) { const x = -m + (i + 0.5) * (m * 2) / 5; t.moveTo(x - 0.2, -0.6); t.lineTo(x + 0.2, -0.6); t.lineTo(x, -0.26); t.closePath(); } pinta(t, '#ffe9b8');
    } else { for (const s of [-1, 1]) pinta(caixa(s * m - 0.09, -H - 0.3, 0.18, H + 0.3, 0.05), c, traco(c), l() * 0.6); pinta(caixa(-m, -0.95, m * 2, 0.97, 0.06), clara(c, 0.15), traco(c), l() * 0.8); risco([[-m, -0.5], [m, -0.5]], escura(c, 0.25), 0.07); }
    // cobertura: sobe do lado de quem atende
    const a = W / 2 + 0.25, y1 = -H + 0.2, y0 = -H - P - 0.35, n = lado === 'lado' ? 4 : 7, w = (a * 2) / n, f = new Path2D();
    f.moveTo(-a + 0.2, y0); f.lineTo(a - 0.2, y0); f.lineTo(a, y1); for (let i = n; i > 0; i--) f.quadraticCurveTo(-a + (i - 0.5) * w, y1 + 0.42, -a + (i - 1) * w, y1); f.closePath();
    pinta(f, '#fffaf0');
    dentro(f, () => {
      for (let i = 0; i < n; i += 2) pinta(poli([-a + 0.2 + (i * (a * 2 - 0.4)) / n, y0], [-a + 0.2 + ((i + 1) * (a * 2 - 0.4)) / n, y0], [-a + (i + 1) * w, y1 + 0.5], [-a + i * w, y1 + 0.5]), e.teto);
      pinta(caixa(-a, y1 - 0.12, a * 2, 0.6), 'rgba(80,40,60,.16)'); pinta(caixa(-a, y0, a * 2, 0.32), 'rgba(255,255,255,.35)');
      if (neve) pinta(gomos(0, y0 + 0.2, a * 1.05, 0.62, 9, 0.2), NEVE);
    });
    pinta(f, null, traco(e.teto), l());
    placa(0, (y0 + y1) / 2 - 0.05, 0.7, e.simbolo, e.teto);
  }
  function chafariz(P, W) {
    const r = W / 2 - 0.05, q = r * Math.max(0.72, K), y = -P / 2, borda = traco('#b9ad98');
    pinta(bola(0, y + 0.26, r, q), '#c3b69f', borda, l()); pinta(bola(0, y, r, q), '#f3ead6', borda, l()); pinta(bola(0, y, r * 0.8, q * 0.78), neve ? '#bfe3f2' : '#58c8e2', '#3b9cbd', l() * 0.7);
    pinta(bola(0, y - 0.02, r * 0.58, q * 0.54), null, 'rgba(255,255,255,.75)', 0.1); pinta(bola(0, y + 0.02, r * 0.42, q * 0.36), 'rgba(255,255,255,.35)');
    pinta(caixa(-0.16, y - 0.72, 0.32, 0.74, 0.08), '#efe4cd', borda, l() * 0.6); pinta(bola(0, y - 0.72, 0.66, 0.28), '#f3ead6', borda, l() * 0.8); pinta(bola(0, y - 0.76, 0.5, 0.18), '#6fd3e8');
    const j = new Path2D(); for (const s of [-1, 1]) { j.moveTo(0, y - 0.8); j.quadraticCurveTo(s * 0.16, y - 1.62, s * 0.46, y - 0.8); j.moveTo(s * 0.52, y - 0.7); j.quadraticCurveTo(s * 0.9, y - 0.62, s * 0.92, y - 0.06); } risco(j, '#e6fbff', 0.13); pinta(bola(0, y - 1.18, 0.15, 0.2), '#ffffff');
  }
  /** Arco de pedra com a luz do deserto girando no meio. */
  function portal(lado) {
    const e = lado === 'lado' ? 0.62 : 1, r = 1.42, i = 0.96, m = -1.5, arco = (k, y) => { const p = new Path2D(); p.moveTo(-k * e, y); p.lineTo(-k * e, m); p.ellipse(0, m, k * e, k, 0, Math.PI, 0); p.lineTo(k * e, y); p.closePath(); return p; }, c = '#dcc2a6', t = traco(c);
    pinta(caixa(-1.7 * e, -0.3, 3.4 * e, 0.42, 0.1), '#eed9bd', t, l() * 0.8);
    pinta(arco(r, -0.1), c, t, l());
    const j = new Path2D(); for (let k = 0; k < 7; k++) { const a = Math.PI + ((k + 0.5) / 7) * Math.PI, q = Math.cos(a) * e, s = Math.sin(a); j.moveTo(q * i, m + s * i); j.lineTo(q * r, m + s * r); } for (const s of [-1, 1]) for (const y of [-0.95, -0.45]) { j.moveTo(s * i * e, y); j.lineTo(s * r * e, y); } risco(j, escura(c, 0.28), 0.08);
    const luz = arco(i, -0.28); pinta(luz, '#3fc0b4', t, l() * 0.8);
    dentro(luz, () => { pinta(bola(0, m + 0.42, i * 0.82 * e, i * 0.95), '#86e2cf'); pinta(bola(0, m + 0.42, i * 0.42 * e, i * 0.5), '#eafff2'); const p = new Path2D(); for (let k = 0; k <= 26; k++) { const a = k * 0.42, q = 0.05 + k * 0.034; p.lineTo(Math.cos(a) * q * e, m + 0.42 + Math.sin(a) * q * 1.1); } risco(p, 'rgba(255,255,255,.8)', 0.11); });
    const h = new Path2D(); for (const [a, b_, q] of [[-1.24, -2.1, 0.28], [-0.96, -2.5, 0.24], [1.2, -2.2, 0.26], [-1.4, -1.5, 0.22], [1.36, -0.3, 0.26], [-1.34, -0.25, 0.26]]) bola(a * e, b_, q, q * 0.8, 0, h); pinta(h, neve ? NEVE : '#76c05c', neve ? 'rgba(110,140,170,.6)' : traco('#76c05c'), l() * 0.5);
    pinta(poli([0, m - r - 0.38], [0.3, m - r + 0.02], [0, m - r + 0.42], [-0.3, m - r + 0.02]), '#ffb84d', traco('#ffb84d'), l() * 0.8);
  }

  // ---------------------------------------------------------------- história: ruínas, terrenos e porto
  /** Chafariz rachado e seco. */
  function chafarizQuebrado(P, W) {
    const r = W / 2 - 0.05, q = r * Math.max(0.72, K), y = -P / 2, borda = traco('#b9ad98');
    pinta(bola(0, y + 0.24, r, q), '#b8ac97', borda, l()); pinta(bola(0, y, r, q), '#e6dcc8', borda, l()); pinta(bola(0, y, r * 0.78, q * 0.76), '#b9a88c', borda, l() * 0.7);
    pinta(bola(-r * 0.3, y + q * 0.3, r * 0.26, q * 0.16), '#8fd0dc'); // pocinha que sobrou
    risco([[r * 0.5, y + q * 0.45], [r * 0.66, y + q * 0.62], [r * 0.62, y + q * 0.86]], borda, 0.1); risco([[-r * 0.9, y - 0.1], [-r * 0.7, y + 0.12]], borda, 0.1);
    pinta(poli([-0.2, y + 0.1], [-0.18, y - 0.66], [0.02, y - 0.5], [0.2, y - 0.74], [0.22, y + 0.1]), '#ded3bd', borda, l() * 0.7);
    pinta(bola(r * 0.78, y + q * 0.95, 0.52, 0.26, 0.5), '#e6dcc8', borda, l() * 0.7); const m = new Path2D(); for (const [i, j] of [[-0.8, -0.35], [0.7, -0.5], [-0.5, 0.75]]) bola(i * r, y + j * q, 0.24, 0.17, 0, m); pinta(m, neve ? NEVE : '#76c05c');
  }
  /** Rombo no telhado, rachaduras e tábuas: por cima da prefeitura inteira. */
  function estragos(P, W, H, R) {
    const x = W * 0.27, y = -H - P * 0.5 - R * 0.35, furo = poli([x - 1.05, y - 0.1], [x - 0.7, y - 0.75], [x - 0.1, y - 0.6], [x + 0.35, y - 0.95], [x + 1.15, y - 0.35], [x + 0.95, y + 0.4], [x + 0.3, y + 0.3], [x - 0.2, y + 0.7], [x - 0.75, y + 0.35]);
    pinta(furo, '#5b4a52', '#3d3038', l()); dentro(furo, () => { for (const i of [-0.7, -0.05, 0.6]) risco([[x + i, y + 0.9], [x + i + 0.3, y - 1]], '#c08a55', 0.15); risco([[x - 1.2, y + 0.05], [x + 1.2, y - 0.2]], '#a87343', 0.13); });
    const c = new Path2D(); for (const [a, b_] of [[-W * 0.36, -H * 0.9], [W * 0.38, -H * 0.8]]) { c.moveTo(a, b_); c.lineTo(a + 0.16, b_ + 0.32); c.lineTo(a - 0.06, b_ + 0.55); c.lineTo(a + 0.1, b_ + 0.9); } risco(c, '#8a6f62', 0.09);
    for (const [a, g1] of [[-W * 0.24, 0.16], [W * 0.25, -0.2]]) for (const s of [-1, 1]) risco([[a - 0.42, -0.72 - g1 * s], [a + 0.42, -0.72 + g1 * s]], '#c08a55', 0.17);
    const t = new Path2D(); for (const [i, j, r] of [[W * 0.42, 0.12, 0.3], [W * 0.34, 0.26, 0.2], [-W * 0.45, 0.16, 0.24]]) caixa(i - r, j - r * 0.6, r * 2, r * 1.1, 0.05, t); pinta(t, '#6e97cb', traco('#6e97cb'), l() * 0.6);
  }
  /** Terreno com estacas, corda e a plaquinha com o símbolo do que vai ser. `quanto`: 0..1 do material. */
  function terreno(o, w, P, quanto) {
    const a = w / 2 - 0.12, y0 = -P + 0.12, y1 = -0.08, c = '#b98455', chao = caixa(-a, y0, a * 2, y1 - y0, 0.2);
    pinta(chao, neve ? '#eee7dc' : '#dcb988', '#b48a5a', l() * 0.8);
    if (quanto >= 0.5) { // armação
      const v = new Path2D(), n = Math.max(2, Math.round(a)); for (let i = 0; i <= n; i++) { const x = -a + 0.35 + (i * (a * 2 - 0.7)) / n; v.moveTo(x, y1 - 0.2); v.lineTo(x, y1 - 1.35); v.lineTo(x, y0 - 0.75); } v.moveTo(-a + 0.35, y1 - 1.35); v.lineTo(a - 0.35, y1 - 1.35); v.moveTo(-a + 0.35, y0 - 0.75); v.lineTo(a - 0.35, y0 - 0.75);
      risco(v, traco('#d9a566'), 0.24); risco(v, '#e0b071', 0.13);
    }
    if (quanto > 0) { const p = caixa(-a + 0.3, y1 - 0.62, 0.95, 0.42, 0.06); pinta(p, '#d8a56c', traco('#d8a56c'), l() * 0.7); risco([[-a + 0.3, y1 - 0.42], [-a + 1.25, y1 - 0.42]], traco('#d8a56c'), 0.06); }
    risco(caixa(-a, y0 - 0.26, a * 2, y1 - y0, 0.1), '#f6ead0', 0.09);
    const e = new Path2D(); for (const x of [-a, a]) for (const y of [y0, y1]) { e.moveTo(x, y + 0.04); e.lineTo(x, y - 0.42); } risco(e, traco(c), 0.26); risco(e, c, 0.14);
    const x = Math.min(a - 0.5, 0.9), y = y1 - 0.1, s = TIPOS[o.type]?.simbolo ?? (o.type === 'fountain' ? null : 'casa');
    risco([[x, y + 0.1], [x, y - 0.7]], traco(c), 0.17); pinta(caixa(x - 0.6, y - 1.35, 1.2, 0.82, 0.12), '#fff8e8', traco(c), l()); if (s) SIMBOLO[s](x, y - 0.94, 0.42); else { pinta(bola(x, y - 0.86, 0.14, 0.2), '#58b8e2'); pinta(poli([x - 0.13, y - 0.92], [x, y - 1.24], [x + 0.13, y - 0.92]), '#58b8e2'); }
  }

  /** Desenha a construção com a origem já no meio da beirada sul da pegada. `quanto`: material já entregue, se está em obra. */
  function predio(o, quanto = 0) {
    if (o.obra && o.type === 'fountain') { const f = footprint(o); return chafarizQuebrado(f.d * K, f.w); }
    if (o.obra && o.type !== 'townhall') { const f = footprint(o); return terreno(o, f.w, f.d * K, quanto); }
    const { w, d } = footprint(o), rot = o.rot ?? 0, lado = rot === 0 ? 'frente' : rot === 2 ? 'fundo' : 'lado', W = w - 0.35, P = (d - 0.4) * K;
    if (o.type === 'fountain') return chafariz(d * K, w);
    if (o.type === 'portal') return portal(lado);
    const e = TIPOS[o.type] ?? { teto: '#d98a62', parede: '#fbf0d9', porta: '#a8683c', forma: 'agua', eixo: 'z' };
    if (e.barraca) return barraca(o, e, lado, W, P * 0.55);
    const H = o.type === 'townhall' ? 1.5 : 1.28, R = (e.baixo ? 0.75 : o.type === 'townhall' ? 1.15 : e.forma === 'arco' ? 1.35 : 1.5);
    if (lado === 'lado') { // a porta fica no leste ou no oeste: degrau e toldo aparecem saindo de lado
      const s = rot === 1 ? 1 : -1, x = s * (W / 2), y = (doorOf(o).cz + 0.5 - o.cz - d) * K;
      pinta(caixa(x + (s > 0 ? -0.1 : -0.6), y - 0.42, 0.7, 0.92, 0.12), '#e9dcc4', 'rgba(110,96,82,.8)', l() * 0.7); pinta(caixa(x + (s > 0 ? 0.12 : -0.46), y - 0.24, 0.34, 0.56, 0.06), '#e8955e');
      if (e.toldo) { const q = 0.7, topo = -H - P + 0.5; const f = poli([x, topo], [x + s * q, topo + 0.42], [x + s * q, -0.5], [x, -H + 0.1]); pinta(f, '#fffaf0'); dentro(f, () => { for (let k = topo; k < 0; k += 0.8) pinta(poli([x, k], [x + s * q, k + 0.42], [x + s * q, k + 0.82], [x, k + 0.4]), e.toldo); }); pinta(f, null, traco(e.toldo), l() * 0.8); }
    }
    if (o.type === 'porto') { const p = caixa(-w / 2 - 0.05, -d * K, w + 0.1, d * K + 0.1, 0.08); pinta(p, '#dda86c', traco('#dda86c'), l()); const t = new Path2D(); for (let x = -w / 2 + 0.3; x < w / 2; x += 0.34) { t.moveTo(x, -d * K); t.lineTo(x, 0.06); } risco(t, 'rgba(110,70,40,.45)', 0.05); }
    let onde;
    if (e.forma === 'cogumelo') cogumelo(o, e, lado, W, P, H, R * 0.62);
    else onde = ((e.eixo === 'z') === (rot % 2 === 0) ? telhadoFrente : telhadoLado)(o, e, lado, W, P, H, R);
    if (e.torre) { // relógio e bandeira da prefeitura
      const y = -H - P * 0.62 - R * 0.6;
      pinta(caixa(-0.85, y - 1.3, 1.7, 1.5, 0.08), e.parede, traco('#b99a7a'), l()); pinta(caixa(0.45, y - 1.3, 0.4, 1.5, 0.08), escura(e.parede, 0.1));
      const t = new Path2D(); t.moveTo(-1.15, y - 1.2); t.quadraticCurveTo(-0.4, y - 1.6, 0, y - 2.75); t.quadraticCurveTo(0.4, y - 1.6, 1.15, y - 1.2); t.quadraticCurveTo(0, y - 0.95, -1.15, y - 1.2); t.closePath();
      pinta(t, nevada(e.teto, 0.7)); dentro(t, () => pinta(poli([0, y - 2.8], [1.2, y - 1.2], [0.25, y - 1]), nevada(escura(e.teto, 0.2), 0.6))); pinta(t, null, traco(e.teto), l()); pinta(bola(0, y - 2.78, 0.15), '#ffd45e', traco('#ffd45e'), l() * 0.6);
      placa(0, y - 0.5, 0.6, 'relogio', '#a5714a');
      const bx = W / 2 - 1.5, by = -H - P * 0.55 - R * 0.7; risco([[bx, by], [bx, by - 1.35]], '#8a6246', 0.12); const f = new Path2D(); f.moveTo(bx, by - 1.35); f.quadraticCurveTo(bx + 0.4, by - 1.5, bx + 0.95, by - 1.1); f.quadraticCurveTo(bx + 0.45, by - 0.95, bx, by - 0.75); f.closePath(); pinta(f, '#ee6058', traco('#ee6058'), l() * 0.7);
    } else if (e.simbolo && onde) placa(onde[0], onde[1], lado === 'frente' ? 0.68 : 0.82, e.simbolo, e.toldo ?? e.teto);
    if (o.obra) estragos(P, W, H, R);
    return undefined;
  }
  return { predio, simbolo: SIMBOLO };
}

