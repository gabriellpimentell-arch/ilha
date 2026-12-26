// Mapa ilustrado da ilha: createMapView(ctx) -> { canvas, draw() }.
// O desenho de base (mar, chão, relevo, plantas, construções, papel) é feito uma vez e só refeito quando a ilha, a estação ou o
// tamanho muda; faixas com nome, vizinhos, bichos e o jogador vão por cima a cada draw(). As peças estão em src/mapa/.
import { N, KINDS, cellX, cellZ, clamp, hash } from './core.js';
import { BUILDINGS, cellsOf, doorOf, footprint, isBuilding } from './data/buildings.js';
import { FONTE, TAU, TINTA, aneis, bola, escura, pinceis, poli, traco } from './mapa/pincel.js';
import { cores, degrau, distancia, ehTerra, madeiras, mar, pisos } from './mapa/chao.js';
import { natureza, sombraDe } from './mapa/natureza.js';
import { predios } from './mapa/predios.js';
import { rostos } from './mapa/gente.js';

const SOBE = 0.5;      // células que cada nível de terra sobe no desenho
const VOLTA = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7]];
const PONTOS = 3.4e6;  // teto de pontos da tela do mapa (celular de tela muito densa)
const RECADO = 6000;   // ms que o balão de um toque fica aberto
const CASAL = new Set(['fence', 'fence_white', 'porteira']);
const ESTACAS = { placa_ilha: ['Plaquinha da ilha', 'Use para mudar a ilha do seu jeito'] };
const SOBRE = { portal: 'Leva ao Deserto Dourado', house: 'Você mora aqui', celeiro: 'Casa dos bichos da fazendinha', porto: 'Aqui chegam os barquinhos' };

export function createMapView(ctx) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 720;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Mapa da ilha');
  const g = canvas.getContext('2d'), base = document.createElement('canvas'), bg = base.getContext('2d');
  let sujo = true, mundo = null, estacao = -1, dpr = 1, ultimo = -1e9;
  /** v: enquadramento. (x, z) em células -> ponto da tela: ((x - v.x) * v.u, (z * v.K - v.y) * v.u). */
  let v = { x: 0, y: 0, u: 1, K: 1, W: 1, H: 1 }, cena = null, plaquinhas = null, toque = null, clicaveis = [];
  for (const nome of ['terrain', 'object:add', 'object:remove', 'object:change', 'object:move', 'estacao']) ctx.events?.on(nome, () => { sujo = true; });

  const px = (x) => (x - v.x) * v.u, py = (z, h = 0) => (z * v.K - h - v.y) * v.u;

  /** Na história: 'Obra: Casa do Zeca', e a casa pronta leva o nome do dono. Na vila, o nome de sempre. */
  const nomeDe = (o) => (ctx.historia?.ativa ? `${o.obra ? 'Obra: ' : ''}${ctx.obra.nome(o)}` : BUILDINGS[o.type].nome);
  const placaFechada = (o) => o.type === 'placa_ilha' && ctx.historia?.ativa && !ctx.historia.abriu('placa');
  /** O que falta numa obra, para o balão do toque. */
  function daObra(o) {
    const l = ctx.obra.falta(o), tem = l.reduce((s, m) => s + m.tem, 0), pede = l.reduce((s, m) => s + m.precisa, 0);
    return tem ? `Já tem ${tem} de ${pede} materiais` : `Pede ${pede} materiais`;
  }

  // ---------------------------------------------------------------- base
  /** Enquadra a terra: usa a tela toda, com a ilha o maior possível. A inclinação do chão (K) se ajusta à forma da tela. */
  function enquadra(w, W, H) {
    let x0 = N, x1 = 0, z0 = N, z1 = 0;
    for (let i = 0; i < N * N; i++) if (w.heights[i]) { const x = i % N, z = (i - x) / N; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
    if (x1 <= x0) { x0 = z0 = 0; x1 = z1 = N; }
    const larg = x1 - x0 + 3, alto = z1 - z0, folga = 4.2; // folga: mar em cima e embaixo, e o que fica em pé na beirada norte
    let K = 0.78, u = Math.min(W / larg, H / (alto * K + folga));
    K = clamp((H / u - folga) / alto, 0.78, 1);
    u = Math.min(W / larg, H / (alto * K + folga));
    return { x: (x0 + x1 - W / u) / 2, y: (z0 + z1) * K / 2 - (H / u) / 2 - 0.35, u, K, W, H };
  }

  function refaz(W, H) {
    const w = ctx.world, est = ctx.tempo?.estacao ?? 0, c = cores(est);
    base.width = W; base.height = H;
    v = enquadra(w, W, H);
    const { u, K } = v, b = pinceis(bg);
    b.linha = Math.max(0.075, (0.85 * dpr) / u);
    bg.lineJoin = bg.lineCap = 'round';
    const chao = () => bg.setTransform(u, 0, 0, u * K, -v.x * u, -v.y * u), pe = (x, y) => bg.setTransform(u, 0, 0, u, (x - v.x) * u, (y - v.y) * u);
    const terra = ehTerra(w), dist = distancia(terra), costa = aneis(terra, 6, 0.2);
    // --- chão
    chao();
    const linhaCosta = mar(b, c, { x: v.x - 1, z: v.y / K - 1, w: W / u + 2, d: H / u / K + 2 }, terra, dist, costa);
    enfeitaMar(b, w, dist, pe);
    chao();
    pisos(b, w, c, est, terra, linhaCosta);
    let alto = false;
    for (let i = 0; i < N * N && !alto; i++) alto = w.heights[i] > 1;
    if (alto) {
      const chapa = document.createElement('canvas'); chapa.width = W; chapa.height = H; chapa.getContext('2d').drawImage(base, 0, 0);
      const sobe = SOBE / K;
      for (let n = 2; n <= 3; n++) degrau(b, w, est, n, sobe, (dz) => { bg.save(); bg.setTransform(1, 0, 0, 1, 0, -dz * u * K); bg.drawImage(chapa, 0, 0); bg.restore(); });
    }
    madeiras(b, w, est, terra);

    // --- o que fica em pé, do norte para o sul, todos com a mesma sombra
    const nivel = (x, z) => Math.max(0, w.h(x, z) - 1) * SOBE, E = clamp(1.06 + (9 - u / dpr) * 0.03, 1.06, 1.18); // na tela pequena as construções crescem um pouco
    const nat = natureza(b, est), casas = predios(b, est, K), fila = [], cercas = new Map(), ocupado = new Uint8Array(N * N);
    for (const o of w.objects) {
      if (CASAL.has(o.type)) cercas.set(o.cz * N + o.cx, o);
      if (isBuilding(o.type)) { const f = footprint(o); for (let z = 0; z < f.d; z++) for (let x = 0; x < f.w; x++) ocupado[(o.cz + z) * N + o.cx + x] = 1; } else for (const [x, z] of cellsOf(o)) ocupado[z * N + x] = 1;
    }
    for (const o of w.objects) {
      const cel = cellsOf(o), x = cel.length === 2 ? (cel[0][0] + cel[1][0] + 1) / 2 : o.cx + 0.5, z = cel.length === 2 ? (cel[0][1] + cel[1][1]) / 2 + 0.74 : o.cz + 0.74;
      if (isBuilding(o.type)) { const f = footprint(o); fila.push({ o, x: o.cx + f.w / 2, z: o.cz + f.d - 0.12, f, h: nivel(o.cx, o.cz + f.d - 1) }); continue; }
      const liga = CASAL.has(o.type) ? [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, d]) => cercas.has((o.cz + d) * N + o.cx + a)) : null;
      fila.push({ o, x, z, h: nivel(o.cx, o.cz), liga });
      if (o.type !== 'pine' || (o.stage ?? 2) < 2 || o.corte !== undefined) continue; // o bosque: cada pinheiro traz companhia, e juntos viram uma massa de copas
      let n = 0;
      for (const [a, d] of [[1, 0], [-1, -1], [0, 1], [-1, 1], [1, 1], [0, -1]]) {
        const q = o.cx + a, r = o.cz + d, k = KINDS[w.kind(q, r)]?.id;
        if (n > 2 || hash(q, r, 77) < 0.35 || !terra(q, r) || w.h(q, r) !== w.h(o.cx, o.cz) || ocupado[r * N + q] || (k !== 'grama_mata' && k !== 'folhas')) continue;
        ocupado[r * N + q] = 1; n++;
        fila.push({ mata: 1, x: q + 0.3 + hash(q, r, 78) * 0.4, z: r + 0.5 + hash(q, r, 79) * 0.4, h: nivel(q, r), s: hash(q, r, 80) });
      }
    }
    fila.sort((p, q) => p.z - q.z || p.x - q.x);
    const sombras = new Path2D();
    for (const { o, x, z, f, h, mata } of fila) {
      const y = z * K - h;
      if (f && o.obra && o.type !== 'townhall') continue; // terreno: rente ao chão
      if (f) { const a = (f.w / 2) * E, s = o.type.startsWith('stall') || o.type === 'fountain' || o.type === 'portal' ? 0.45 : 0.95, t = f.d * K; sombras.moveTo(x - a + 0.3, y + 0.1); for (const [i, j] of [[a, 0.1], [a + s, 0.42], [a + s, 0.42 - t], [a, -t]]) sombras.lineTo(x + i, y + j); sombras.closePath(); continue; }
      const r = mata ? 0.66 : sombraDe(o);
      if (r) bola(x + r * 0.42, y + 0.02, r, r * 0.42, 0.12, sombras);
    }
    pe(0, 0);
    bg.fillStyle = est === 3 ? 'rgba(62,84,130,.3)' : 'rgba(46,58,66,.27)'; bg.fill(sombras);
    const marcos = [];
    for (const i of fila) {
      const y = i.z * K - i.h;
      if (i.f) {
        const { o, f } = i;
        bg.setTransform(u * E, 0, 0, u * E, px(i.x), (y - v.y) * u); casas.predio(o, o.obra ? ctx.obra?.progresso(o) : 0);
        const d = doorOf(o), rot = o.rot ?? 0, porta = rot === 0 ? [d.cx + 0.5, y + (o.type.startsWith('stall') ? 0.3 : 0.2)] : rot === 2 ? [d.cx + 0.5, y - f.d * K * 0.2] : [i.x + (rot === 1 ? 1 : -1) * (f.w / 2 + 0.5) * E, (d.cz + 0.6) * K - i.h];
        const pt = !o.obra && BUILDINGS[o.type].acao === 'loja' || o.type === 'townhall';
        const sobra = o.type === 'fountain' ? 0.8 : o.type === 'portal' ? 1.5 : o.type === 'townhall' ? 4.4 : o.type.startsWith('stall') ? 1 : o.obra ? 1.2 : 2.4;
        marcos.push({ o, nome: nomeDe(o), loja: pt, porta: [(porta[0] - v.x) * u, (porta[1] - v.y) * u], cx: px(i.x), caixa: [px(i.x) - (f.w * E * u) / 2, (y - v.y - f.d * K * E - sobra) * u, f.w * E * u, (f.d * K * E + sobra) * u] });
      } else if (i.mata) { pe(0, 0); nat.pinheiro(i.x, y, i.s, 0.72 + i.s * 0.22); }
      else { pe(0, 0); nat.objeto(i.o, i.x, y, K, i.liga); if (ESTACAS[i.o.type]) { const q = [px(i.x) - u, (y - v.y - 1.8) * u, u * 2, u * 2]; marcos.push({ o: i.o, nome: ESTACAS[i.o.type][0], sobre: placaFechada(i.o) ? 'Trancada por enquanto' : ESTACAS[i.o.type][1], porta: [q[0] + u, q[1] + u * 2], cx: q[0] + u, caixa: q, miudo: true }); } }
    }
    acaba(b, W, H, est);
    cena = { ...cena, marcos, b };
    mundo = w; estacao = est; sujo = false; plaquinhas = null; caras.clear();
  }

  // ---------------------------------------------------------------- mar: ondinhas, veleiro, baleia e rosa dos ventos
  const TITULO = () => [0, 0, Math.min(v.W * 0.34, 200 * dpr), 62 * dpr], FECHA = () => [v.W - 70 * dpr, 0, 70 * dpr, 66 * dpr];
  const cruza = (p, q) => Math.max(0, Math.min(p[0] + p[2], q[0] + q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[1] + p[3], q[1] + q[3]) - Math.max(p[1], q[1]));
  function enfeitaMar(b, w, dist, pe) {
    const { u, K, W, H } = v, { pinta, risco, dentro } = b, reservas = [TITULO(), FECHA()], borda = 14 * dpr;
    /** Melhor lugar no mar aberto para algo com rx de meia largura (células) e ry para cima; puxa: para onde prefere ir (0..1). */
    const lugar = (rx, ry, puxa, minimo = 0.8) => {
      let melhor = null, nota = -1e9;
      for (let y = borda + ry * u; y < H - borda - ry * u; y += u * 1.1) for (let x = borda + rx * u; x < W - borda - rx * u; x += u * 1.1) {
        const perto = Math.hypot(x / W - puxa[0], y / H - puxa[1]) * 9;
        if (2 - perto <= nota) continue; // nem no melhor mar ganharia
        const q = [x - rx * u, y - ry * u, rx * 2 * u, ry * 2 * u], cx = x / u + v.x, cz = (y / u + v.y) / K;
        if (reservas.some((r) => cruza(r, q))) continue;
        let d = 99;
        for (const [i, j] of VOLTA) d = Math.min(d, dist(Math.floor(cx + i * rx), Math.floor(cz + (j * ry) / K)));
        if (d < minimo) continue;
        const n = Math.min(d, 4) * 0.5 - perto;
        if (n > nota) { nota = n; melhor = [x, y, q]; }
      }
      if (melhor) reservas.push(melhor[2]);
      return melhor && [melhor[0] / u + v.x, melhor[1] / u + v.y];
    };
    const t = clamp((Math.min(W, H) * 0.082) / u, 2.6, 7), rosa = lugar(t * 1.3, t * 1.3, W > H ? [0.93, 0.86] : [0.86, 0.97], 0.4) ?? lugar(t, t, [0.9, 0.9], 0);
    const deitado = W > H, e1 = deitado ? 1 : 1.35, l2 = (rx, ry, puxa) => lugar(rx * e1, ry * e1, puxa);
    const barco = l2(2.2, 2.4, deitado ? [0.12, 0.62] : [0.22, 0.86]), baleia = l2(2.6, 1.8, deitado ? [0.86, 0.36] : [0.2, 0.2]), barco2 = l2(2, 2, deitado ? [0.2, 0.95] : [0.62, 0.14]);
    const nuvens = (deitado ? [[0.05, 0.36], [0.97, 0.3]] : [[0.95, 0.24], [0.04, 0.72], [0.5, 0.97]]).map((p) => l2(2.7, 1.5, p)).filter(Boolean);
    pe(0, 0);
    const ondas = new Path2D();
    for (let z = Math.floor(v.y); z < v.y + H / u; z += 1) for (let x = Math.floor(v.x); x < v.x + W / u; x += 1) {
      if (hash(x * 3 + 7, z * 5, 171) > 0.026 || dist(x, Math.floor(z / K)) < 3) continue;
      const q = [px(x - 1), (z - v.y - 0.6) * u, u * 2.4, u * 1.2]; if (reservas.some((r) => cruza(r, q))) continue;
      const a = x + hash(x, z, 72) * 0.6, s = 0.8 + hash(x, z, 73) * 0.5; ondas.moveTo(a - s, z); ondas.quadraticCurveTo(a - s * 0.5, z - 0.5 * s, a, z); ondas.quadraticCurveTo(a + s * 0.5, z - 0.5 * s, a + s, z);
      if (hash(x, z, 74) < 0.4) { ondas.moveTo(a - s * 0.2, z + 0.55); ondas.quadraticCurveTo(a + s * 0.3, z + 0.1, a + s * 0.8, z + 0.55); }
    }
    risco(ondas, 'rgba(255,255,255,.62)', Math.max(0.13, b.linha));
    const vela = (p, c, e = 1) => {
      bg.save(); bg.translate(...p); bg.scale(e, e);
      pinta(bola(0, 1.55, 2, 0.34), 'rgba(255,255,255,.55)'); pinta(bola(0.2, 1.5, 1.4, 0.2), 'rgba(24,80,120,.25)');
      risco([[0, 1], [0, -1.9]], '#8a5c3c', 0.16);
      const v1 = new Path2D(); v1.moveTo(0.16, -1.85); v1.quadraticCurveTo(1.7, -0.7, 1.45, 0.55); v1.quadraticCurveTo(0.8, 0.35, 0.16, 0.55); v1.closePath(); pinta(v1, '#fffaf0', '#8a6a52', b.linha); dentro(v1, () => { for (const y of [-0.75, 0.05]) risco([[0, y], [2, y + 0.1]], c, 0.24); });
      const v2 = new Path2D(); v2.moveTo(-0.16, -1.45); v2.quadraticCurveTo(-1.25, -0.4, -1.2, 0.5); v2.quadraticCurveTo(-0.7, 0.35, -0.16, 0.5); v2.closePath(); pinta(v2, c, traco(c), b.linha);
      const s = new Path2D(); s.moveTo(-1.6, 0.72); s.quadraticCurveTo(0, 0.95, 1.75, 0.66); s.quadraticCurveTo(1.4, 1.6, 0.6, 1.6); s.lineTo(-0.7, 1.6); s.quadraticCurveTo(-1.4, 1.5, -1.6, 0.72); s.closePath(); pinta(s, '#cf8f55', traco('#cf8f55'), b.linha); dentro(s, () => pinta(bola(0, 1.75, 2, 0.5), '#a8653a')); pinta(poli([0, -1.9], [0, -2.35], [-0.62, -2.12]), '#ffcf5a');
      bg.restore();
    };
    if (barco) vela(barco, '#f0695f', e1); if (barco2) vela(barco2, '#ffbf47', 0.8 * e1);
    if (baleia) { // só as costas, o rabo e o esguicho
      const c = '#5b87b8'; bg.save(); bg.translate(...baleia); bg.scale(e1, e1);
      const p = new Path2D(); p.moveTo(-1.7, 0.75); p.bezierCurveTo(-1.6, -0.7, 0.3, -0.95, 1.05, 0.75); p.closePath(); pinta(p, c, traco(c), b.linha); dentro(p, () => pinta(bola(-0.7, -0.05, 0.75, 0.24, -0.3), 'rgba(255,255,255,.35)')); pinta(bola(-1.08, 0.36, 0.1, 0.12), '#2c2540');
      const r = new Path2D(); r.moveTo(1.45, 0.75); r.quadraticCurveTo(1.75, 0.2, 1.75, -0.2); r.quadraticCurveTo(1.2, -0.25, 1.15, -0.8); r.quadraticCurveTo(1.75, -0.85, 1.9, -0.4); r.quadraticCurveTo(2.1, -0.9, 2.7, -0.75); r.quadraticCurveTo(2.6, -0.2, 2.08, -0.15); r.quadraticCurveTo(2.1, 0.4, 1.95, 0.75); r.closePath(); pinta(r, c, traco(c), b.linha);
      const e = new Path2D(); for (const s of [-1, 1]) { e.moveTo(-0.75, -0.6); e.quadraticCurveTo(-0.75, -1.6, -0.75 + s * 0.62, -1.25); } risco(e, '#f4fdff', 0.17); pinta(bola(0.4, 0.82, 2.6, 0.24), 'rgba(255,255,255,.75)');
      bg.restore();
    }
    nuvens.forEach(([x, y], i) => { // nuvens de algodão, com a sombra no mar
      bg.save(); bg.translate(x, y); bg.scale(i % 2 ? -e1 : e1, e1);
      const nuvem = (dy) => { const p = bola(-1.3, 0.3 + dy, 0.85, 0.6); for (const [a, c, r] of [[-0.45, -0.2, 1], [0.6, -0.05, 0.85], [1.45, 0.35, 0.7], [0.1, 0.4, 1]]) bola(a, c + dy, r, r * 0.78, 0, p); return p; };
      bg.save(); bg.translate(0.5, 1.15); pinta(nuvem(0), 'rgba(20,70,110,.16)'); bg.restore();
      const p = nuvem(0); risco(p, '#8fb4c8', b.linha * 2); pinta(p, '#ffffff'); dentro(p, () => { bg.globalAlpha = 0.5; pinta(nuvem(0.62), '#cfe4ee'); bg.globalAlpha = 1; });
      bg.restore();
    });
    if (rosa) rosaDosVentos(b, rosa, t);
    cena = { reservas };
  }
  function rosaDosVentos(b, [x, y], r) {
    const { pinta, risco } = b, em = (a, k) => [x + Math.sin(a) * r * k, y - Math.cos(a) * r * k];
    bg.save();
    pinta(bola(x + 0.1, y + 0.22, r * 0.98), 'rgba(24,70,104,.3)'); pinta(bola(x, y, r * 0.96), '#fff6de', '#8a6246', b.linha * 1.3); pinta(bola(x, y, r * 0.87), null, '#d9b27a', b.linha); pinta(bola(x, y, r * 0.6), '#fbe8bd', '#d9b27a', b.linha * 0.8);
    const riscos = new Path2D(); for (let i = 0; i < 32; i++) { const a = (i * TAU) / 32; riscos.moveTo(...em(a, i % 4 ? 0.8 : 0.72)); riscos.lineTo(...em(a, 0.87)); } risco(riscos, '#b98f5c', b.linha * 0.7);
    const ponta = (a, k, larg, c1, c2) => { pinta(poli(em(a, k), em(a + larg, k * 0.3), [x, y]), c2); pinta(poli(em(a, k), em(a - larg, k * 0.3), [x, y]), c1); pinta(poli(em(a, k), em(a + larg, k * 0.3), [x, y], em(a - larg, k * 0.3)), null, '#7a5238', b.linha * 0.7); };
    for (let i = 0; i < 4; i++) ponta((i + 0.5) * TAU / 4, 0.62, 0.42, '#a9dbe2', '#6fb6c6');
    for (let i = 3; i >= 0; i--) ponta((i * TAU) / 4, 0.84, 0.5, i ? '#fff3d6' : '#f58270', i ? '#d6a666' : '#cf463c');
    pinta(bola(x, y, r * 0.11), '#ffcf5a', '#7a5238', b.linha * 0.8);
    bg.textAlign = 'center'; bg.textBaseline = 'middle';
    ['N', 'L', 'S', 'O'].forEach((letra, i) => { const [a, c] = em((i * TAU) / 4, i ? 1.16 : 1.18); bg.font = `800 ${r * (i ? 0.32 : 0.42)}px ${FONTE}`; bg.lineWidth = r * 0.13; bg.strokeStyle = '#fff6de'; bg.strokeText(letra, a, c); bg.fillStyle = i ? '#6b4b38' : '#c9402f'; bg.fillText(letra, a, c); });
    bg.restore();
  }

  // ---------------------------------------------------------------- papel e moldura
  const graos = [];
  /** Papel de desenho: quase branco, um tico quente (no inverno, neutro). */
  function papel(frio) {
    if (graos[+frio]) return graos[+frio];
    const grao = graos[+frio] = document.createElement('canvas'); grao.width = grao.height = 192;
    const q = grao.getContext('2d'), im = q.createImageData(192, 192), onda1 = (x, y, s) => Math.sin(((x * s + y * 2) * TAU) / 192) + Math.sin(((y * s - x * 3) * TAU) / 192);
    for (let i = 0; i < im.data.length; i += 4) { const x = (i / 4) % 192, y = Math.floor(i / 4 / 192), k = 238 + (hash(x, y, 5) - 0.5) * 22 + (hash(x >> 1, y >> 1, 6) - 0.5) * 16 + onda1(x, y, 1) * 3; im.data[i] = k + 6; im.data[i + 1] = k + 2; im.data[i + 2] = k - 8; im.data[i + 3] = 255; }
    q.putImageData(im, 0, 0);
    return grao;
  }
  function acaba(b, W, H, est) {
    bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.globalCompositeOperation = 'multiply'; bg.globalAlpha = 0.85; bg.fillStyle = bg.createPattern(papel(est === 3), 'repeat'); bg.fillRect(0, 0, W, H); bg.globalAlpha = 1; bg.globalCompositeOperation = 'source-over';
    // beirada de papel envelhecido
    const m = Math.min(W, H) * 0.09; for (const [x0, y0, x1, y1] of [[0, 0, m, 0], [W, 0, W - m, 0], [0, 0, 0, m], [0, H, 0, H - m]]) { const f = bg.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, 'rgba(255,240,205,.42)'); f.addColorStop(1, 'rgba(255,240,205,0)'); bg.fillStyle = f; if (y0 === y1) bg.fillRect(Math.min(x0, x1), 0, m, H); else bg.fillRect(0, Math.min(y0, y1), W, m); }
    // moldura: papel, fio de tinta duplo e cantoneiras
    const e = clamp(Math.min(W, H) / dpr / 60, 5, 9) * dpr, r = 20 * dpr, volta = (k, raio) => { bg.beginPath(); bg.roundRect(k, k, W - k * 2, H - k * 2, Math.max(1, raio)); };
    volta(e / 2, r - e / 2); bg.lineWidth = e; bg.strokeStyle = '#fff4da'; bg.stroke();
    volta(e, r - e); bg.lineWidth = Math.max(1, dpr * 1.6); bg.strokeStyle = '#a87448'; bg.stroke(); volta(e + 3.2 * dpr, r - e - 2 * dpr); bg.lineWidth = Math.max(1, dpr * 0.8); bg.strokeStyle = 'rgba(168,116,72,.65)'; bg.stroke();
    volta(dpr * 0.6, r); bg.lineWidth = dpr * 1.2; bg.strokeStyle = '#c99b66'; bg.stroke();
    for (const [x, y] of [[e + r * 0.42, H - e - r * 0.42], [W - e - r * 0.42, H - e - r * 0.42]]) { bg.setTransform(1, 0, 0, 1, x, y); const k = 7 * dpr, p = new Path2D(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - TAU / 4, q = i % 2 ? k * 0.52 : k; p.lineTo(Math.cos(a) * q, Math.sin(a) * q); } p.closePath(); bg.lineJoin = 'round'; b.pinta(p, '#f5a35c', '#a8643a', dpr * 1.2); b.pinta(bola(0, 0, k * 0.2), '#ffd9a8'); }
    bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.globalCompositeOperation = 'destination-in'; volta(0, r); bg.fillStyle = '#000'; bg.fill(); bg.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------- nomes
  /** Um lugar livre para cada faixa, uma vez só: elas não pulam enquanto o mapa está aberto. */
  function arruma(eu, r) {
    const { W, H, u } = v, f = clamp((u / dpr) * 1.12, 10, 14) * dpr, h1 = f * 1.5, folga = 14 * dpr;
    const lugares = [];
    for (const m of cena.marcos) {
      if (m.miudo) continue;
      const d = BUILDINGS[m.o.type], c = { ...m, n: 1, peso: m.o.obra && m.o.type !== 'townhall' ? 1 : d.acao === 'bater' ? 3 : m.o.type === 'house' ? 0 : d.acao ? 1 : 2, x0: m.caixa[0], y0: m.caixa[1], x1: m.caixa[0] + m.caixa[2], y1: m.caixa[1] + m.caixa[3] };
      const igual = c.peso === 3 && lugares.find((l) => l.nome === c.nome && c.x0 - l.x1 < u * 7 && l.x0 - c.x1 < u * 7 && c.y0 - l.y1 < u * 2 && l.y0 - c.y1 < u * 2 && Math.abs(c.y1 - l.y1) < u * 4);
      if (igual) { igual.n++; igual.x0 = Math.min(igual.x0, c.x0); igual.x1 = Math.max(igual.x1, c.x1); igual.y0 = Math.min(igual.y0, c.y0); igual.y1 = Math.max(igual.y1, c.y1); } else lugares.push(c);
    }
    const presos = [...cena.reservas.map((q) => [q, 3]), ...cena.marcos.map((m) => [m.miudo ? m.caixa : [m.caixa[0] + u * 0.2, m.caixa[1] + (m.o.type === 'townhall' ? u * 0.8 : u * 0.5), m.caixa[2] - u * 0.4, m.caixa[3] - u * 0.5], m.miudo ? 2 : 4]), ...cena.marcos.filter((m) => m.loja).map((m) => [[m.porta[0] - r * 1.3, m.porta[1] - r * 1.6, r * 2.6, r * 2.9], 6])];
    if (eu) presos.push([[eu.x - r * 1.5, eu.y - r * 3.9, r * 3, r * 4.6], 5]);
    const feitas = [];
    g.setTransform(1, 0, 0, 1, 0, 0); g.font = `700 ${f}px ${FONTE}`;
    for (const l of lugares.sort((p, q) => p.peso - q.peso || p.y0 - q.y0)) {
      const nome = l.n > 1 ? 'Casas de vizinhos' : l.nome, meio = nome.indexOf(' '), textos = meio > 0 && nome.length > 10 ? [[nome], [nome.slice(0, meio), nome.slice(meio + 1)]] : [[nome]];
      if (W / dpr < 480 && nome.startsWith('Barraca de ')) textos.splice(0, 2, [nome[11].toUpperCase() + nome.slice(12)]); // na tela estreita, só "Pesca" ou "Lanches"
      let melhor = null, nota = Infinity;
      for (const [t, linhas] of textos.entries()) {
        const w = Math.max(...linhas.map((s) => g.measureText(s).width)) + f * 1.5, h = linhas.length > 1 ? f * 2.55 : h1, cx = (l.x0 + l.x1) / 2, cy = (l.y0 + l.y1) / 2, g1 = u * 0.3;
        const postos = [];
        for (const dx of [0, -0.25, 0.25, -0.5, 0.5]) { postos.push([cx + dx * w, l.y1 + h / 2 + g1 * 0.4, 0.05 + Math.abs(dx) * 0.4], [cx + dx * w, l.y0 - h / 2 + g1, 0.1 + Math.abs(dx) * 0.4], [cx + dx * w, l.y1 + h / 2 + (l.loja ? r * 1.4 : u), 0.18 + Math.abs(dx) * 0.4], [cx + dx * w, l.y0 - h / 2 - u * 0.8, 0.3 + Math.abs(dx) * 0.4]); }
        for (const dy of [0.15, 0.5, -0.4, 1]) postos.push([l.x1 + w / 2 + g1 * 0.5, cy + dy * h, 0.12 + Math.abs(dy) * 0.12], [l.x0 - w / 2 - g1 * 0.5, cy + dy * h, 0.12 + Math.abs(dy) * 0.12]);
        for (const [x, y, preco] of postos) {
          const q = [clamp(x - w / 2, folga, W - w - folga), clamp(y - h / 2, folga, H - h - folga), w, h], larga = [q[0] - 3 * dpr, q[1] - 2 * dpr, w + 6 * dpr, h + 4 * dpr];
          if (feitas.some((p) => cruza(larga, p.q) > 0)) continue;
          const longe = Math.max(0, l.x0 - q[0] - w, q[0] - l.x1) + Math.max(0, l.y0 - q[1] - h, q[1] - l.y1);
          const n = preco + t * 0.1 + (longe / h) * 0.5 + presos.reduce((s, [p, k]) => s + cruza(q, p) * k, 0) / (w * h);
          if (n < nota) { nota = n; melhor = { q, linhas, f, casa: l.o.type === 'house' }; }
        }
      }
      if (melhor && nota < (l.peso > 1 ? 1.1 : 2.2)) feitas.push(melhor); // sem lugar bom: o desenho basta, e o toque diz o nome
    }
    plaquinhas = feitas;
  }
  /** Faixa de papel com as pontas dobradas. */
  function faixa({ q: [x, y, w, h], linhas, f, casa }) {
    const c = casa ? '#ffe39a' : '#fff8e6', t = 'rgba(122,82,54,.9)', k = f * 0.42, s = f * 0.22, r = f * 0.32;
    g.lineJoin = 'round'; g.lineWidth = Math.max(1, dpr * 0.9);
    for (const v1 of [-1, 1]) { const a = v1 < 0 ? x : x + w; g.beginPath(); g.moveTo(a - v1 * k * 1.4, y + s); g.lineTo(a + v1 * k, y + s); g.lineTo(a + v1 * k * 0.3, y + s + h / 2); g.lineTo(a + v1 * k, y + s + h); g.lineTo(a - v1 * k * 1.4, y + s + h); g.closePath(); g.fillStyle = escura(c, 0.2); g.fill(); g.strokeStyle = t; g.stroke(); }
    g.beginPath(); g.roundRect(x, y + 1.6 * dpr, w, h, r); g.fillStyle = 'rgba(60,40,40,.25)'; g.fill();
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); g.strokeStyle = t; g.stroke();
    g.font = `700 ${f}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = TINTA;
    linhas.forEach((s1, i) => g.fillText(s1, x + w / 2, y + h * (linhas.length > 1 ? 0.29 + i * 0.45 : 0.54)));
  }

  // ---------------------------------------------------------------- gente
  const caras = new Map();
  /** Rosto pronto, desenhado uma vez por tamanho. */
  function cara(id, r) {
    let c = caras.get(id);
    if (!c) { c = document.createElement('canvas'); c.width = Math.ceil(r * 3); c.height = Math.ceil(r * 3.7); const q = c.getContext('2d'), b = pinceis(q); b.linha = Math.max(0.11, (0.9 * dpr) / r); q.lineCap = q.lineJoin = 'round'; q.setTransform(r, 0, 0, r, c.width / 2, r * 2.25); rostos(b).rosto(id); caras.set(id, c); }
    return c;
  }
  /** '!' no cantinho do rosto: esta pessoa quer falar com você. */
  function chama(x, y, r) {
    g.beginPath(); g.arc(x, y, r * 0.72, 0, TAU); g.fillStyle = '#ffcf3f'; g.fill(); g.lineWidth = Math.max(1, dpr * 1.2); g.strokeStyle = '#8a5320'; g.stroke();
    g.font = `800 ${r * 1.15}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6b3a14'; g.fillText('!', x, y + r * 0.06);
  }
  const naPorta = (sala) => cena.marcos.find((m) => m.o === ctx.world.building?.(sala)?.obj) ?? null;
  /** Quem atende numa barraca (`posto` em data/npcs.js) e está nela aparece no balcão. */
  function noBalcao(n) {
    const m = n.pos && n.data?.posto && naPorta(n.data.posto);
    if (!m) return null;
    const { o } = m, f = footprint(o), x = n.pos.x - cellX(0) + 0.5, z = n.pos.z - cellZ(0) + 0.5;
    return x > o.cx - 1.2 && x < o.cx + f.w + 1.2 && z > o.cz - 1.2 && z < o.cz + f.d + 1.2 ? m : null;
  }
  const noMapa = (pos) => { const x = pos.x - cellX(0) + 0.5, z = pos.z - cellZ(0) + 0.5; return [px(x), py(z, Math.max(0, (ctx.world.h(Math.floor(x), Math.floor(z)) || 1) - 1) * SOBE)]; };

  /** Onde está cada um, em pontos da tela. Quem está dentro de um prédio fica na porta dele, em fila e sempre na mesma ordem. */
  function vizinhos(r) {
    const { W, H } = v, portas = new Map(), soltos = [];
    for (const n of ctx.npcs?.list ?? []) {
      const m = n.sala ? naPorta(n.sala) : noBalcao(n);
      if (m) { if (!portas.has(m)) portas.set(m, []); portas.get(m).push(n); } else if (n.pos && Number.isFinite(n.pos.x)) { const [x, y] = noMapa(n.pos); soltos.push({ n, x, y: y - r * 0.5 }); }
    }
    const fixos = [];
    for (const [m, lista] of portas) {
      const passo = lista.length > 3 ? r * 1.15 : r * 1.75;
      lista.forEach((n, i) => fixos.push({ n, m, x: m.porta[0] + (i - (lista.length - 1) / 2) * passo, y: m.porta[1] - r * 0.2 + (i % 2) * r * 0.25, porta: true }));
    }
    const folga = r * 1.6 + 8 * dpr;
    for (let k = 0; k < 6; k++) for (const p of soltos) { // quem passeia se afasta dos outros e das faixas
      for (const q of [...soltos, ...fixos]) if (q !== p) { const dx = p.x - q.x || 0.5, dy = p.y - q.y || 0.3, d = Math.hypot(dx, dy), falta = r * 2.3 - d; if (falta > 0) { p.x += (dx / d) * falta * (q.porta ? 1 : 0.5); p.y += (dy / d) * falta * (q.porta ? 1 : 0.5); } }
      for (const { q: [x, y, w, h] } of plaquinhas ?? []) if (p.x > x - r && p.x < x + w + r && p.y > y - r && p.y < y + h + r * 1.4) p.y = p.y < y + h / 2 ? y - r * 1.05 : y + h + r * 1.5;
      p.x = clamp(p.x, folga, W - folga); p.y = clamp(p.y, folga, H - folga);
    }
    return [...fixos, ...soltos].sort((p, q) => p.y - q.y);
  }
  /** O jogador: { x, y, ang } em pontos da tela; ang null = está dentro de um prédio (ou do deserto, pelo portal). */
  function jogador() {
    const sala = ctx.mode === 'deserto' ? 'portal' : ctx.mode === 'dentro' ? ctx.interior?.id ?? 'house' : null, m = sala && (naPorta(sala) ?? naPorta('house'));
    if (m) return { x: m.porta[0], y: m.porta[1] - v.u * 0.4, ang: null };
    const p = ctx.player?.pos;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
    const [x, y] = noMapa(p), rot = ctx.player.rot || 0;
    return { x, y, ang: Math.atan2(Math.cos(rot), Math.sin(rot)) };
  }

  // ---------------------------------------------------------------- toque: quem é, o que é
  function balao() {
    if (!toque || performance.now() > toque.ate) { toque = null; return; }
    const alvo = clicaveis.find((c) => c.id === toque.id);
    if (!alvo) return;
    const { W, H } = v, f = clamp((v.u / dpr) * 1.3, 13, 16) * dpr, [nome, sobre] = alvo.texto;
    g.font = `800 ${f}px ${FONTE}`; let w = g.measureText(nome).width; g.font = `600 ${f * 0.84}px ${FONTE}`; if (sobre) w = Math.max(w, g.measureText(sobre).width);
    w += f * 1.7; const h = f * (sobre ? 3 : 2), x = clamp(alvo.x - w / 2, 14 * dpr, W - w - 14 * dpr), cima = alvo.q[1] - h - f * 0.7 > 14 * dpr, y = cima ? alvo.q[1] - h - f * 0.7 : Math.min(alvo.q[1] + alvo.q[3] + f * 0.7, H - h - 14 * dpr);
    const bico = clamp(alvo.x, x + f, x + w - f), p = new Path2D(); p.roundRect(x, y, w, h, f * 0.7);
    const b = new Path2D(), q = cima ? y + h - 1 : y + 1, s = cima ? 1 : -1; b.moveTo(bico - f * 0.5, q); b.lineTo(bico, q + s * f * 0.65); b.lineTo(bico + f * 0.5, q); b.closePath();
    g.lineJoin = 'round'; g.strokeStyle = '#8a5c3c'; g.lineWidth = dpr * 3; g.stroke(p); g.stroke(b); g.fillStyle = '#fffdf4'; g.fill(p); g.fill(b);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = TINTA; g.font = `800 ${f}px ${FONTE}`; g.fillText(nome, x + w / 2, y + (sobre ? f * 1.02 : h * 0.53));
    if (sobre) { g.fillStyle = '#7a5c4c'; g.font = `600 ${f * 0.84}px ${FONTE}`; g.fillText(sobre, x + w / 2, y + f * 2.1); }
  }
  canvas.addEventListener('click', (ev) => {
    const q = canvas.getBoundingClientRect(), x = ((ev.clientX - q.left) / q.width) * canvas.width, y = ((ev.clientY - q.top) / q.height) * canvas.height, folga = 5 * dpr;
    const alvo = clicaveis.find((c) => x > c.q[0] - folga && x < c.q[0] + c.q[2] + folga && y > c.q[1] - folga && y < c.q[1] + c.q[3] + folga);
    toque = alvo && alvo.id !== toque?.id ? { id: alvo.id, ate: performance.now() + RECADO } : null;
    pinta();
  });

  /** Tamanho da tela do mapa em pontos reais. Fora da página, usa 720 x 720. */
  function tamanho() {
    const L = canvas.parentElement?.clientWidth || 0, A = canvas.parentElement?.clientHeight || 0;
    dpr = clamp(globalThis.devicePixelRatio || 1, 1, 3);
    if (!L || !A) { dpr = 1; return [720, 720]; }
    dpr = Math.min(dpr, Math.max(1, Math.sqrt(PONTOS / (L * A))));
    return [Math.round(L * dpr), Math.round(A * dpr)];
  }

  function pinta() {
    if (!ctx.world) return;
    const [W, H] = tamanho(), agora = performance.now();
    if (sujo || mundo !== ctx.world || base.width !== W || base.height !== H || estacao !== (ctx.tempo?.estacao ?? 0)) refaz(W, H);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const r = clamp((v.u / dpr) * 0.9, 7.5, 11) * dpr, eu = jogador();
    if (!plaquinhas || agora - ultimo > 1500) { arruma(eu, r); if (agora - ultimo > 1500) toque = null; }
    ultimo = agora;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.drawImage(base, 0, 0);
    const b = pinceis(g), quem = rostos(b);
    g.lineCap = g.lineJoin = 'round';
    for (const a of ctx.fazenda?.list ?? []) { // bichos do cercado
      if (!a.pos || a.semLugar) continue;
      const [x, y] = noMapa(a.pos), k = clamp(v.u * 0.62, 4.5 * dpr, 9 * dpr); b.linha = Math.max(0.1, (0.8 * dpr) / k);
      g.setTransform(k, 0, 0, k, x, y); quem.fazenda(a.tipo, Math.sin(a.rot || 0) < 0 ? -1 : 1);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const p of plaquinhas) faixa(p);
    const gente = vizinhos(r);
    for (const { n, x, y } of gente) { const c = cara(n.data?.model ?? n.id, r); g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - r * 2.25)); if (n.marca) chama(x + r * 0.95, y - r * 1.35, r); }
    if (eu) { g.setTransform(r, 0, 0, r, eu.x, eu.y); b.linha = Math.max(0.09, (0.8 * dpr) / r); quem.alfinete(ctx.state?.look, eu.ang); g.setTransform(1, 0, 0, 1, 0, 0); }
    clicaveis = [
      ...gente.slice().reverse().map(({ n, x, y }) => ({ id: `n:${n.id ?? n.data?.id}`, x, q: [x - r * 1.2, y - r * 1.3, r * 2.4, r * 2.5], texto: [n.data?.nome ?? '', n.data?.ocupacao ?? ''] })),
      ...cena.marcos.slice().reverse().map((m) => { const aqui = gente.filter((q) => q.m === m).map((q) => q.n); return { id: `o:${m.o.id}`, x: m.cx, q: m.caixa, texto: [m.nome, m.sobre ?? (m.o.obra && !aqui.length ? daObra(m.o) : null) ?? (aqui.length ? aqui.map((n) => n.data?.nome).join(' e ') + (aqui.length > 1 ? ' estão aqui' : ' está aqui') : SOBRE[m.o.type] ?? '')] }; }),
    ];
    balao();
  }
  return { canvas, draw: pinta };
}
