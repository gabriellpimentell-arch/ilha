// Mapa ilustrado da ilha, visto de cima: createMapView(ctx) -> { canvas, draw() }.
// A base (mar, terra, pisos, relevo, plantas e prédios) é desenhada uma vez e só refeita quando o terreno,
// um objeto ou o tamanho muda; nomes, vizinhos e a seta do jogador são desenhados a cada draw().
// O tamanho na página é de quem usa (CSS); aqui só se decide a resolução.
import { N, KINDS, cellX, cellZ, clamp, hash, inMap } from './core.js';
import { BUILDINGS, isBuilding } from './data/buildings.js';

const TAU = Math.PI * 2;
const TINTA = '#4a3a35', CREME = '#fff8e8';
const MAR = ['#3fa9cf', '#55bcdb', '#72cde4', '#96dfeb', '#c2f0ee']; // do fundo para o raso
const FONTE = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", "Segoe UI", system-ui, sans-serif';
/** Pisos de baixo para cima: quem vem depois cobre a beirada de quem veio antes. */
const ORDEM = ['areia', 'areia_rosa', 'terra', 'caminho', 'cascalho', 'grama_seca', 'grama_clara', 'grama', 'grama_florida', 'grama_mata', 'folhas', 'pisantes', 'rodelas', 'pedra', 'seixos', 'tijolo', 'lajota', 'mosaico', 'parquet', 'madeira'];
const CONSTRUIDO = new Set(['pedra', 'tijolo', 'lajota', 'mosaico', 'parquet', 'madeira']); // cantos mais retos

const COPA = {
  maca: { c: '#58ad4b', l: '#8ad35f', f: '#f0483f' }, orange: { c: '#3f8f48', l: '#6dba55', f: '#ff9a2e' },
  pear: { c: '#7fb548', l: '#b3da66', f: '#e6e05a', alta: true }, cherry: { c: '#f08fb4', l: '#ffc6d9', f: '#d8334f' },
  peach: { c: '#6fb458', l: '#a5d977', f: '#ffa07c', larga: true }, banana: { c: '#57ab46', l: '#98d65c', f: '#ffd63f', palma: true },
};
const PREDIO = {
  house: { teto: '#e8695a', simbolo: 'casa' }, townhall: { teto: '#5b7fb5', simbolo: 'relogio' },
  pharmacy: { teto: '#45b48c', simbolo: 'cruz' }, florist: { teto: '#ee7fa5', simbolo: 'flor' }, grocer: { teto: '#62ad4b', simbolo: 'maca' },
  stall_food: { teto: '#ffb93a', simbolo: 'lanche', barraca: true }, stall_fish: { teto: '#3f97c2', simbolo: 'peixe', barraca: true },
  cottage_a: { teto: '#5a93c9' }, cottage_b: { teto: '#f0a23c' }, cottage_c: { teto: '#a878d2', pintas: true },
};
const BICHO = {
  coelho: ['#fdf1de', 'longa', '#f5a9a6'], raposa: ['#ee8c42', 'ponta', '#5f4034'], capivara: ['#b98257', 'mini', '#8a5c3c'], gato: ['#93a7bd', 'ponta', '#f5b3ac'],
  coruja: ['#a87a5c', 'tufo', '#855a43'], ovelha: ['#f3cfae', 'la', '#fff6e4'], porco: ['#f6a9a8', 'ponta', '#e07f86'], urso: ['#a56f47', 'redonda', '#7f5234'], cachorra: ['#fff1dc', 'caida', '#b9774a'],
};

const mistura = (a, b, t) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), q = p(b);
  return `rgb(${p(a).map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`;
};

/** Contorno das células em que `dentro(cx,cz)` vale, em curvas macias. `suave`: quantas vezes alisa. */
function contorno(dentro, suave = 1) {
  const saida = new Map(), chave = (x, z) => z * (N + 3) + x + 1;
  const liga = (ax, az, bx, bz) => { const k = chave(ax, az); if (!saida.has(k)) saida.set(k, []); saida.get(k).push([ax, az, bx, bz]); };
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    if (!dentro(x, z)) continue;
    if (!dentro(x, z - 1)) liga(x, z, x + 1, z);
    if (!dentro(x + 1, z)) liga(x + 1, z, x + 1, z + 1);
    if (!dentro(x, z + 1)) liga(x + 1, z + 1, x, z + 1);
    if (!dentro(x - 1, z)) liga(x, z + 1, x, z);
  }
  const p = new Path2D();
  for (const lista of saida.values()) while (lista.length) {
    let e = lista.pop(), pts = [];
    const [ix, iz] = e;
    for (;;) {
      pts.push([(e[0] + e[2]) / 2, (e[1] + e[3]) / 2]);
      if (e[2] === ix && e[3] === iz) break;
      const l = saida.get(chave(e[2], e[3])), dx = e[2] - e[0], dz = e[3] - e[1];
      // Num encontro em diagonal, vira para a direita: as duas manchas ficam separadas.
      let i = l.findIndex((o) => (o[2] - o[0]) * -dz + (o[3] - o[1]) * dx > 0);
      if (i < 0) i = 0;
      e = l.splice(i, 1)[0];
    }
    for (let k = 0; k < suave; k++) {
      pts = pts.map(([x, z], i) => { const a = pts.at(i - 1), b = pts[(i + 1) % pts.length]; return [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * z + b[1]) / 4]; });
    }
    const m = (i) => { const a = pts[i % pts.length], b = pts[(i + 1) % pts.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    p.moveTo(...m(0));
    for (let i = 1; i <= pts.length; i++) p.quadraticCurveTo(...pts[i % pts.length], ...m(i));
    p.closePath();
  }
  return p;
}

export function createMapView(ctx) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 720;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Mapa da ilha');
  const g = canvas.getContext('2d');
  const base = document.createElement('canvas'), b = base.getContext('2d');
  let sujo = true, mundo = null, dpr = 1, u = 1, linha = 0.1;
  let vista = { x: 0, z: 0, s: N }, canto = [1, 0], fixos = [];
  for (const nome of ['terrain', 'object:add', 'object:remove', 'object:change']) ctx.events?.on(nome, () => { sujo = true; });

  // ---------------------------------------------------------------- pincéis (em células)
  const pinta = (p, cor, traco, w = linha) => { if (cor) { b.fillStyle = cor; b.fill(p); } if (traco) { b.strokeStyle = traco; b.lineWidth = w; b.stroke(p); } };
  const bola = (x, z, rx, rz = rx, a = 0) => { const p = new Path2D(); p.ellipse(x, z, rx, rz, a, 0, TAU); return p; };
  const caixa = (x, z, w, h, r = 0) => { const p = new Path2D(); p.roundRect(x, z, w, h, r); return p; };
  const poli = (...pts) => { const p = new Path2D(); pts.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z))); p.closePath(); return p; };
  const risco = (pts, cor, w) => { const p = new Path2D(); pts.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z))); pinta(p, null, cor, w); };
  const chao = (x, z, rx, rz = rx * 0.45) => pinta(bola(x, z, rx, rz), 'rgba(58,70,40,.28)');

  // ---------------------------------------------------------------- terreno
  /** Desenho miúdo de cada piso, célula por célula. */
  const MIUDO = {
    grama(x, z, [, e]) {
      if (hash(x, z, 1) < 0.5) { b.globalAlpha = 0.3; pinta(bola(x + hash(x, z, 2), z + hash(x, z, 3), 0.5 + hash(x, z, 4) * 0.5, 0.45), e); b.globalAlpha = 1; }
      if (hash(x, z, 5) < 0.34) { const a = x + 0.2 + hash(x, z, 6) * 0.6, c = z + 0.3 + hash(x, z, 7) * 0.5; risco([[a - 0.16, c - 0.2], [a, c], [a + 0.04, c - 0.28]], mistura(e, '#2f7a3a', 0.35), 0.08); risco([[a, c], [a + 0.2, c - 0.18]], mistura(e, '#2f7a3a', 0.35), 0.08); }
    },
    flores(x, z, cor) {
      MIUDO.grama(x, z, cor);
      for (let i = 0; i < 2; i++) pinta(bola(x + 0.15 + hash(x, z, 11 + i) * 0.7, z + 0.15 + hash(x, z, 13 + i) * 0.7, 0.13), ['#ffffff', '#ff9fc0', '#ffe066', '#c9a2f2'][Math.floor(hash(x, z, 15 + i) * 4)]);
    },
    areia(x, z, [, e]) {
      for (let i = 0; i < 2; i++) pinta(bola(x + hash(x, z, 21 + i), z + hash(x, z, 23 + i), 0.06), mistura(e, '#a9803f', 0.45));
      if (hash(x, z, 25) < 0.16) { const p = new Path2D(); p.moveTo(x, z + 0.5); p.quadraticCurveTo(x + 0.4, z + 0.2, x + 0.8, z + 0.5); pinta(p, null, mistura(e, '#a9803f', 0.25), 0.08); }
    },
    pedrinhas(x, z, [, e]) { for (let i = 0; i < 3; i++) pinta(bola(x + hash(x, z, 31 + i), z + hash(x, z, 34 + i), 0.07 + hash(x, z, 37 + i) * 0.08, 0.07), i % 2 ? mistura(e, '#ffffff', 0.5) : mistura(e, '#6b4a30', 0.3)); },
    pedra(x, z, [c, e]) { const k = hash(x, z, 41) * 0.12; pinta(caixa(x + 0.05 + k, z + 0.06, 0.84 - k, 0.4, 0.13), mistura(c, '#ffffff', 0.28)); pinta(caixa(x + 0.05, z + 0.54, 0.5 + k, 0.4, 0.13), mistura(c, '#ffffff', 0.12)); pinta(caixa(x + 0.63 + k, z + 0.54, 0.32 - k, 0.4, 0.1), mistura(e, '#ffffff', 0.12)); },
    tijolo(x, z, [, e]) { const w = 0.06, c = mistura(e, '#fff0dc', 0.62); risco([[x, z + 0.5], [x + 1, z + 0.5]], c, w); risco([[x, z], [x + 1, z]], c, w); risco([[x + 0.25, z], [x + 0.25, z + 0.5]], c, w); risco([[x + 0.75, z + 0.5], [x + 0.75, z + 1]], c, w); },
    xadrez(x, z, [c, e]) { pinta(caixa(x + 0.03, z + 0.03, 0.94, 0.94, 0.08), (x + z) % 2 ? e : mistura(c, '#ffffff', 0.25)); },
    mosaico(x, z, [c, e]) { for (let i = 0; i < 4; i++) pinta(caixa(x + (i % 2) * 0.5 + 0.04, z + (i >> 1) * 0.5 + 0.04, 0.42, 0.42, 0.06), [c, e, '#f2b84a', c][(i + x + z) % 4]); },
    tabua(x, z, [c, e]) { for (let i = 0; i < 2; i++) { pinta(caixa(x, z + i * 0.5, 1.02, 0.46, 0), i ? mistura(c, '#ffffff', 0.14) : c); } if ((x + z) % 3 === 0) risco([[x + 0.5, z], [x + 0.5, z + 0.5]], mistura(e, '#5b3a22', 0.4), 0.07); },
    sulco(x, z, [, e]) { risco([[x, z + 0.3], [x + 1, z + 0.3]], mistura(e, '#5b3a22', 0.3), 0.1); risco([[x, z + 0.8], [x + 1, z + 0.8]], mistura(e, '#5b3a22', 0.3), 0.1); },
    folhas(x, z) { for (let i = 0; i < 4; i++) pinta(bola(x + hash(x, z, 51 + i), z + hash(x, z, 55 + i), 0.17, 0.08, hash(x, z, 59 + i) * 3), ['#e8b04a', '#c4502f', '#f0c96a', '#a8683a'][i]); },
    pisantes(x, z, [, e]) { pinta(bola(x + 0.55, z + 0.6, 0.36, 0.3), 'rgba(50,90,40,.4)'); pinta(bola(x + 0.5, z + 0.5, 0.36, 0.3), e); },
    rodelas(x, z, [c]) { pinta(bola(x + 0.5, z + 0.53, 0.42, 0.38), '#8f5f3a'); pinta(bola(x + 0.5, z + 0.48, 0.36, 0.32), c); pinta(bola(x + 0.5, z + 0.48, 0.18, 0.15), null, '#94602f', 0.06); },
  };
  const QUAL = { areia: 'areia', areia_rosa: 'areia', caminho: 'pedrinhas', cascalho: 'pedrinhas', terra: 'sulco', grama_florida: 'flores', pedra: 'pedra', seixos: 'pedra', tijolo: 'tijolo', lajota: 'xadrez', mosaico: 'mosaico', madeira: 'tabua', parquet: 'tabua', folhas: 'folhas', pisantes: 'pisantes', rodelas: 'rodelas' };
  const VERDE = new Set(['grama', 'grama_clara', 'grama_mata', 'grama_florida', 'grama_seca']);

  function pisos(w) {
    const usados = new Set();
    for (let i = 0; i < N * N; i++) if (w.heights[i]) usados.add(w.kinds[i]);
    const lista = [...usados].filter((k) => KINDS[k]).sort((p, q) => ORDEM.indexOf(KINDS[p].id) - ORDEM.indexOf(KINDS[q].id));
    return lista.map((k) => {
      const { id, cor } = KINDS[k], c = [mistura(cor[0], '#fff3d6', 0.12), cor[1]];
      return { k, id, fundo: id === 'rodelas' || id === 'pisantes' ? mistura('#8fcf5f', '#fff3d6', 0.1) : c[0], cor, forma: contorno((x, z) => w.h(x, z) > 0 && w.kind(x, z) === k, CONSTRUIDO.has(id) ? 0 : 1) };
    });
  }

  function pintaPisos(w, lista, nivel) {
    for (const p of lista) {
      pinta(p.forma, p.fundo, p.fundo, 0.42);
      b.save();
      b.clip(p.forma);
      const fn = MIUDO[QUAL[p.id] ?? 'grama'];
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (w.h(x, z) >= nivel && w.kind(x, z) === p.k) fn(x, z, p.cor);
      b.restore();
      if (VERDE.has(p.id)) pinta(p.forma, null, mistura(p.cor[1], '#3f8a3c', 0.3), 0.07);
    }
  }

  function terreno(w) {
    // deque sobre a água vira píer: não ganha praia em volta
    const deque = (x, z) => w.h(x, z) === 1 && KINDS[w.kind(x, z)]?.id === 'madeira';
    const pier = (x, z) => {
      if (!deque(x, z)) return false;
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (w.h(x + a, z + c) > 0 && !deque(x + a, z + c)) return false;
      for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if (!w.h(x + a, z + c)) return true;
      return false;
    };
    const terra = contorno((x, z) => w.h(x, z) > 0 && !pier(x, z), 2), tabuas = contorno(deque, 0);
    // mar: faixas cada vez mais claras até a praia
    b.fillStyle = MAR[0];
    b.fillRect(vista.x, vista.z, vista.s, vista.s);
    [[10, MAR[1]], [6.4, MAR[2]], [3.6, MAR[3]], [1.7, MAR[4]]].forEach(([l, c]) => pinta(terra, null, c, l));
    pinta(terra, null, 'rgba(255,255,255,.75)', 2.5); pinta(terra, null, MAR[3], 2.24); pinta(terra, null, MAR[4], 1.7);
    pinta(terra, null, '#ffffff', 0.62); // espuma na beirada
    b.save(); b.translate(0, 0.2); pinta(terra, '#cfa766'); b.restore(); // praia com espessura
    pinta(terra, '#f4e2b4', '#e2c88f', 0.16);
    const lista = pisos(w);
    b.save(); b.clip(terra); pintaPisos(w, lista.filter((p) => p.id !== 'madeira'), 1); b.restore();
    pinta(terra, null, 'rgba(250,234,190,.9)', 0.34);
    pinta(terra, null, 'rgba(158,116,62,.55)', Math.max(0.07, linha * 0.6));
    b.save(); b.translate(0.15, 0.55); pinta(tabuas, 'rgba(30,80,110,.28)'); b.restore();
    b.save(); b.translate(0, 0.24); pinta(tabuas, '#8a5c38', '#6b4526', linha); b.restore();
    pintaPisos(w, lista.filter((p) => p.id === 'madeira'), 1);
    pinta(tabuas, null, '#7a5230', Math.max(0.1, linha * 0.8));
    // relevo: cada degrau com sombra no chão, barranco ao sul e topo mais claro
    for (let n = 2; n <= 3; n++) {
      const topo = contorno((x, z) => w.h(x, z) >= n, 1);
      b.save(); b.translate(0.28, 0.85); pinta(topo, 'rgba(60,70,40,.26)'); b.restore();
      b.save(); b.translate(0, 0.5); pinta(topo, '#a9784e', '#7d5636', linha); b.restore();
      b.save(); b.translate(0, 0.26); pinta(topo, '#c2905f'); b.restore();
      b.save(); b.clip(topo);
      pinta(topo, '#8fcf5f'); pintaPisos(w, lista, n);
      b.fillStyle = `rgba(255,250,200,${0.13 * (n - 1)})`; b.fillRect(0, 0, N, N);
      b.restore();
      pinta(topo, null, 'rgba(255,255,225,.75)', 0.14);
      pinta(topo, null, 'rgba(70,96,44,.55)', Math.max(0.06, linha * 0.5));
    }
  }

  // ---------------------------------------------------------------- plantas e enfeites
  function arvore(x, z, tipo) {
    const c = COPA[tipo] ?? COPA.maca, borda = mistura('#2c5a34', '#4a3a35', 0.25), pe = z + 0.4;
    if (c.palma) return palmeira(x, z, c.c, c.l, c.f);
    chao(x + 0.12, pe, 0.72);
    pinta(caixa(x - 0.12, z, 0.24, 0.45, 0.08), '#9a6b45', '#6b4526', linha * 0.7);
    const rx = c.alta ? 0.6 : c.larga ? 0.92 : 0.8, rz = c.alta ? 0.98 : c.larga ? 0.62 : 0.76, y = z - rz * 0.62, p = new Path2D(), n = 9;
    for (let i = 0; i <= n; i++) { // copa em gominhos
      const a = (i / n) * TAU + 0.3, m = a - TAU / n / 2;
      if (i) p.quadraticCurveTo(x + Math.cos(m) * rx * 1.22, y + Math.sin(m) * rz * 1.22, x + Math.cos(a) * rx, y + Math.sin(a) * rz);
      else p.moveTo(x + Math.cos(a) * rx, y + Math.sin(a) * rz);
    }
    p.closePath();
    pinta(p, c.c, tipo === 'cherry' ? '#a8476c' : borda);
    pinta(bola(x - rx * 0.24, y - rz * 0.3, rx * 0.56, rz * 0.48), c.l);
    [[-0.45, 0.28], [0.42, -0.1], [0.12, 0.55]].forEach(([i, j]) => pinta(bola(x + i * rx, y + j * rz, 0.15), c.f, 'rgba(60,30,20,.45)', 0.04));
  }
  function palmeira(x, z, c = '#4fa84c', l = '#8fd35f', f = '#9a6b45') {
    chao(x + 0.1, z + 0.4, 0.55);
    const p = new Path2D(); p.moveTo(x - 0.05, z + 0.42); p.quadraticCurveTo(x - 0.14, z, x + 0.05, z - 0.45);
    pinta(p, null, '#6b4526', 0.3); pinta(p, null, '#b98455', 0.17);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.25, d = new Path2D(), ex = x + 0.05 + Math.cos(a) * 0.98, ez = z - 0.5 + Math.sin(a) * 0.74;
      d.moveTo(x + 0.05, z - 0.5); d.quadraticCurveTo(x + Math.cos(a - 0.5) * 0.7, z - 0.62 + Math.sin(a - 0.5) * 0.6, ex, ez); d.quadraticCurveTo(x + Math.cos(a + 0.45) * 0.52, z - 0.44 + Math.sin(a + 0.45) * 0.42, x + 0.05, z - 0.5);
      pinta(d, i % 2 ? c : l, '#2c5a34', linha * 0.7);
    }
    pinta(bola(x - 0.06, z - 0.42, 0.13), f, 'rgba(60,30,20,.5)', 0.04); pinta(bola(x + 0.16, z - 0.4, 0.13), f, 'rgba(60,30,20,.5)', 0.04);
  }
  function pinheiro(x, z) {
    chao(x + 0.1, z + 0.4, 0.6);
    pinta(caixa(x - 0.1, z + 0.1, 0.2, 0.32, 0.05), '#8a5c3c');
    [[0.2, 0.72, 0.75], [-0.3, 0.58, 0.7], [-0.78, 0.42, 0.68]].forEach(([y, r, h], i) => pinta(poli([x - r, z + y], [x, z + y - h], [x + r, z + y]), ['#2f7f5a', '#3d9466', '#55ab74'][i], '#1f5a44', linha * 0.8));
  }
  function moita(x, z, tipo) {
    chao(x, z + 0.3, 0.5);
    pinta(bola(x, z, 0.52, 0.42), '#5fae4d', '#2f6b38', linha * 0.8); pinta(bola(x - 0.14, z - 0.12, 0.26, 0.18), '#93d468');
    if (tipo) [[-0.2, 0.1], [0.22, -0.05], [0.05, 0.2]].forEach(([i, j]) => pinta(bola(x + i, z + j, 0.09), '#ffd9e6'));
  }
  const FLOR = { red: '#f0483f', yellow: '#ffcf3a', blue: '#5a9ff0', pink: '#f88fb0', white: '#ffffff', purple: '#a274de' };
  function objeto(o) {
    const x = o.cx + 0.5, z = o.cz + 0.5, t = o.type;
    if (t === 'tree') {
      if ((o.stage ?? 2) >= 2) arvore(x, z + 0.1, o.fruta ?? 'maca');
      else if (o.stage === 1) moita(x, z);
      else pinta(bola(x, z, 0.16), '#7cc65a', '#2f6b38', linha * 0.6);
    } else if (t === 'palm') palmeira(x, z);
    else if (t === 'pine') pinheiro(x, z);
    else if (t === 'bush') moita(x, z, 1);
    else if (t === 'rock') { chao(x, z + 0.25, 0.48); pinta(poli([x - 0.46, z + 0.24], [x - 0.36, z - 0.16], [x - 0.02, z - 0.34], [x + 0.36, z - 0.12], [x + 0.46, z + 0.24]), '#a9b0b4', '#5d666e', linha * 0.8); pinta(poli([x - 0.26, z - 0.08], [x - 0.02, z - 0.25], [x + 0.12, z - 0.06], [x - 0.1, z + 0.04]), '#dde2e3'); }
    else if (t.startsWith('flower_')) { const c = FLOR[t.slice(7)] ?? '#ffffff'; for (let i = 0; i < 5; i++) pinta(bola(x + Math.cos((i * TAU) / 5) * 0.16, z + Math.sin((i * TAU) / 5) * 0.16, 0.13), o.stage === 0 ? '#7cc65a' : c); if (o.stage !== 0) pinta(bola(x, z, 0.09), '#f0a92e'); }
    else if (t === 'flowerpot') { pinta(caixa(x - 0.22, z, 0.44, 0.3, 0.08), '#d9805c', '#8a4a32', linha * 0.6); pinta(bola(x, z - 0.08, 0.3, 0.22), '#f88fb0', '#8f4260', linha * 0.6); }
    else if (t.startsWith('fence')) { const v = (o.rot ?? 0) % 2, c = t === 'fence' ? '#c08e58' : '#fffdf6', p = v ? caixa(x - 0.11, z - 0.5, 0.22, 1, 0.08) : caixa(x - 0.5, z - 0.11, 1, 0.22, 0.08); pinta(p, c, t === 'fence' ? '#7a5230' : '#a08c7c', linha * 0.6); }
    else if (t === 'lamp') { risco([[x, z + 0.3], [x, z - 0.3]], '#6b4a3a', 0.13); pinta(bola(x, z - 0.36, 0.19), '#ffd968', '#8a4a32', linha * 0.6); }
    else if (t === 'bench') { const v = (o.rot ?? 0) % 2; pinta(v ? caixa(x - 0.2, z - 0.42, 0.4, 0.84, 0.08) : caixa(x - 0.42, z - 0.2, 0.84, 0.4, 0.08), '#d8a56c', '#7a5230', linha * 0.6); }
    else if (t === 'parasol') { chao(x + 0.15, z + 0.2, 0.7, 0.45); for (let i = 0; i < 8; i++) { const p = new Path2D(); p.moveTo(x, z); p.arc(x, z, 0.72, (i / 8) * TAU, ((i + 1) / 8) * TAU); p.closePath(); pinta(p, i % 2 ? '#fffaf0' : '#ee6058'); } pinta(bola(x, z, 0.72), null, '#a8483f', linha * 0.7); }
    else if (t === 'vila_canteiro') {
      pinta(caixa(x - 0.48, z - 0.06, 0.96, 0.46, 0.12), '#d9805c', '#8a4a32', linha * 0.6);
      for (const [i, j, r] of [[-0.24, -0.06, 0.17], [0.24, -0.04, 0.16], [0, -0.16, 0.22]]) { pinta(bola(x + i, z + j, r, r * 1.35), '#66b957', '#2f6b38', linha * 0.6); pinta(bola(x + i, z + j - r * 1.2, 0.11), '#ff7fae'); }
    } else if (t === 'vila_varal') {
      const v = (o.rot ?? 0) % 2, em = (i, j) => (v ? [x + j, z + i] : [x + i, z + j]), fio = Array.from({ length: 9 }, (_, i) => em((i - 4) * 0.36, 0.22 * Math.sin((i / 8) * Math.PI) - 0.3));
      risco(fio, '#7a5230', 0.07);
      fio.slice(1, -1).forEach(([a, c], i) => (i % 2 ? pinta(bola(a, c + 0.08, 0.1), '#ffe27a', '#b8842a', 0.04) : pinta(poli([a - 0.16, c], [a + 0.16, c], [a, c + 0.36]), ['#ee6058', '#5a9ff0', '#7fcb57', '#f88fb0'][i / 2])));
      for (const s of [-1, 1]) { const [a, c] = em(s * 1.44, 0); risco([[a, c + 0.35], [a, c - 0.42]], '#8a5c3c', 0.13); }
    } else if (t === 'vila_estatua') {
      chao(x, z + 0.3, 0.55); pinta(caixa(x - 0.44, z + 0.02, 0.88, 0.36, 0.1), '#d8cdb8', '#7b7061', linha * 0.7);
      pinta(bola(x, z - 0.2, 0.46, 0.36), '#d9a860', '#7a5230', linha * 0.8); for (const i of [-0.16, 0.04, 0.24]) risco([[x + i, z - 0.5], [x + i + 0.05, z + 0.06]], '#a8763c', 0.06); pinta(bola(x - 0.32, z - 0.04, 0.17, 0.13), '#f0c88e', '#7a5230', linha * 0.5);
    }
    else if (t === 'shell') pinta(bola(x, z, 0.16, 0.13), '#ffb3a0', '#b8604f', linha * 0.5);
    else if (t !== 'sprout') pinta(caixa(x - 0.26, z - 0.24, 0.52, 0.48, 0.12), { mailbox: '#e8695a', sellbox: '#ffcf5a' }[t] ?? '#b98455', '#6b4526', linha * 0.6);
  }

  // ---------------------------------------------------------------- prédios
  const SIMBOLO = {
    casa(x, z, r) { const q = new Path2D(); q.moveTo(x, z + r * 0.62); q.bezierCurveTo(x - r * 1.2, z - r * 0.1, x - r * 0.5, z - r * 0.85, x, z - r * 0.25); q.bezierCurveTo(x + r * 0.5, z - r * 0.85, x + r * 1.2, z - r * 0.1, x, z + r * 0.62); pinta(q, '#ee4f55'); },
    relogio(x, z, r) { pinta(bola(x, z, r * 0.72), '#ffffff', '#8a6a4a', r * 0.14); risco([[x, z - r * 0.45], [x, z], [x + r * 0.35, z + r * 0.12]], TINTA, r * 0.17); },
    cruz(x, z, r) { pinta(caixa(x - r * 0.24, z - r * 0.66, r * 0.48, r * 1.32, r * 0.12), '#2f9f74'); pinta(caixa(x - r * 0.66, z - r * 0.24, r * 1.32, r * 0.48, r * 0.12), '#2f9f74'); },
    flor(x, z, r) { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - TAU / 4; pinta(bola(x + Math.cos(a) * r * 0.4, z + Math.sin(a) * r * 0.4, r * 0.33), '#f0699a'); } pinta(bola(x, z, r * 0.25), '#ffd24d'); },
    maca(x, z, r) { pinta(bola(x - r * 0.2, z + r * 0.1, r * 0.42, r * 0.5), '#ee4a42'); pinta(bola(x + r * 0.2, z + r * 0.1, r * 0.42, r * 0.5), '#ee4a42'); pinta(bola(x + r * 0.22, z - r * 0.5, r * 0.28, r * 0.14, -0.5), '#4fa64c'); },
    lanche(x, z, r) { const q = new Path2D(); q.arc(x, z - r * 0.05, r * 0.62, Math.PI, 0); q.closePath(); pinta(q, '#e9a650'); pinta(caixa(x - r * 0.7, z - r * 0.05, r * 1.4, r * 0.2, r * 0.1), '#6cc04f'); pinta(caixa(x - r * 0.62, z + r * 0.15, r * 1.24, r * 0.2, 0), '#a8553a'); pinta(caixa(x - r * 0.62, z + r * 0.35, r * 1.24, r * 0.25, r * 0.12), '#e9a650'); },
    peixe(x, z, r) { pinta(poli([x - r * 0.3, z], [x - r * 0.8, z - r * 0.42], [x - r * 0.8, z + r * 0.42]), '#f07a4a'); pinta(bola(x + r * 0.12, z, r * 0.58, r * 0.38), '#f07a4a'); pinta(bola(x + r * 0.4, z - r * 0.08, r * 0.09), TINTA); },
  };
  function placa(x, z, r, simbolo, cor) { pinta(bola(x, z + 0.1, r), 'rgba(60,40,30,.3)'); pinta(bola(x, z, r), CREME, cor, Math.max(0.16, linha)); SIMBOLO[simbolo](x, z, r * 0.92); }

  function chafariz(o, d) {
    const x = o.cx + d.w / 2, z = o.cz + d.d / 2, r = Math.min(d.w, d.d) / 2 - 0.08;
    pinta(bola(x, z + 0.25, r), 'rgba(60,60,50,.28)'); pinta(bola(x, z, r), '#efe6d2', '#8d8270'); pinta(bola(x, z, r * 0.76), '#55c4de', '#3b93b5', linha * 0.7);
    pinta(bola(x, z, r * 0.52), null, 'rgba(255,255,255,.7)', 0.1); pinta(bola(x, z, r * 0.32), '#efe6d2', '#8d8270', linha * 0.7); pinta(bola(x, z, r * 0.15), '#c9f2fa');
  }
  /** Arco de pedra com a luz do deserto girando no meio. */
  function portal(o, d) {
    const x = o.cx + d.w / 2, pe = o.cz + d.d - 0.35, meio = o.cz + 0.35, r = d.w / 2 - 0.12, i = r - 0.52;
    const arco = (k, base_) => { const p = new Path2D(); p.moveTo(x - k, base_); p.lineTo(x - k, meio); p.arc(x, meio, k, Math.PI, 0); p.lineTo(x + k, base_); p.closePath(); return p; };
    pinta(bola(x + 0.2, pe + 0.1, r + 0.25, 0.42), 'rgba(55,60,40,.28)');
    pinta(arco(r, pe), '#c9bfae', '#6f6458', Math.max(0.12, linha));
    for (let k = 0; k < 7; k++) { const a = Math.PI + ((k + 0.5) / 7) * Math.PI, c = Math.cos(a), s = Math.sin(a); if (k !== 3) risco([[x + c * i, meio + s * i], [x + c * r, meio + s * r]], '#8f8474', 0.08); }
    for (const s of [-1, 1]) { risco([[x + s * i, meio + 0.6], [x + s * r, meio + 0.6]], '#8f8474', 0.08); pinta(bola(x + s * (r - 0.12), meio - 0.5, 0.2, 0.14, s * 0.6), '#6cb84f'); pinta(bola(x + s * (r + 0.02), meio + 0.15, 0.17, 0.12), '#8ad35f'); }
    const luz = arco(i, pe - 0.02);
    pinta(luz, '#ffc65a', '#8a5a2c', linha);
    b.save(); b.clip(luz);
    pinta(bola(x, meio + 0.3, i * 0.85, i * 1.05), '#ffdf8e'); pinta(bola(x, meio + 0.3, i * 0.5, i * 0.65), '#fff6d8');
    const p = new Path2D(); for (let k = 0; k <= 26; k++) { const a = k * 0.42, q = 0.06 + k * 0.034; p.lineTo(x + Math.cos(a) * q, meio + 0.3 + Math.sin(a) * q * 1.2); }
    pinta(p, null, 'rgba(226,122,60,.75)', 0.12);
    b.restore();
    pinta(poli([x, meio - r - 0.22], [x + 0.26, meio - r + 0.1], [x, meio - r + 0.42], [x - 0.26, meio - r + 0.1]), '#4fc0dc', '#2f6f86', linha * 0.8);
  }
  function predio(o, d) {
    if (o.type === 'fountain') return chafariz(o, d);
    if (o.type === 'portal') return portal(o, d);
    const e = PREDIO[o.type] ?? { teto: '#d98a62' }, x0 = o.cx + 0.12, x1 = o.cx + d.w - 0.12, base_ = o.cz + d.d - 0.05, m = (x0 + x1) / 2;
    const borda = mistura(e.teto, '#3a2430', 0.55), px = o.cx + d.porta + 0.5;
    pinta(caixa(x0 + 0.2, o.cz + 0.6, x1 - x0 + 0.25, d.d - 0.35, 0.4), 'rgba(55,60,40,.28)');
    if (e.barraca) {
      const meio = o.cz + d.d * 0.62;
      pinta(caixa(x0 + 0.1, meio - 0.1, x1 - x0 - 0.2, base_ - meio + 0.1, 0.1), '#c98b52', '#6b4526');
      const topo = o.cz - 0.75, n = 6, l = (x1 - x0) / n, lona = new Path2D();
      lona.moveTo(x0 + 0.35, topo); lona.lineTo(x1 - 0.35, topo); lona.lineTo(x1, meio);
      for (let i = n; i > 0; i--) lona.quadraticCurveTo(x0 + (i - 0.5) * l, meio + 0.42, x0 + (i - 1) * l, meio);
      lona.closePath();
      pinta(lona, e.teto);
      b.save(); b.clip(lona);
      for (let i = 1; i < n; i += 2) pinta(poli([x0 + 0.35 + ((x1 - x0 - 0.7) * i) / n, topo], [x0 + 0.35 + ((x1 - x0 - 0.7) * (i + 1)) / n, topo], [x0 + (i + 1) * l, meio + 0.5], [x0 + i * l, meio + 0.5]), '#fffaf0');
      b.restore();
      pinta(lona, null, borda);
      placa(m, o.cz + 0.12, 0.82, e.simbolo, borda);
      return undefined;
    }
    const beiral = base_ - Math.min(1.7, d.d * 0.4), topo = o.cz - 0.35;
    pinta(caixa(x0 + 0.25, beiral - 0.3, x1 - x0 - 0.5, base_ - beiral + 0.3, 0.12), '#fdf0d4', '#8a6a52');
    for (const jx of [x0 + 0.95, x1 - 0.95]) if (Math.abs(jx - px) > 0.8) pinta(caixa(jx - 0.32, beiral + 0.42, 0.64, 0.6, 0.12), '#8fdcf0', '#8a6a52', linha * 0.8);
    const porta = new Path2D(); porta.moveTo(px - 0.38, base_); porta.lineTo(px - 0.38, base_ - 0.75); porta.arc(px, base_ - 0.75, 0.38, Math.PI, 0); porta.lineTo(px + 0.38, base_); porta.closePath();
    pinta(porta, '#a8683c', '#5f3a24', linha * 0.8);
    const teto = new Path2D();
    if (e.pintas) { teto.moveTo(x0 - 0.15, beiral + 0.2); teto.bezierCurveTo(x0 - 0.3, topo - 0.8, x1 + 0.3, topo - 0.8, x1 + 0.15, beiral + 0.2); teto.quadraticCurveTo(m, beiral + 0.55, x0 - 0.15, beiral + 0.2); }
    else { teto.moveTo(x0 + 0.7, topo + 0.12); teto.quadraticCurveTo(x0 + 0.78, topo, x0 + 1, topo); teto.lineTo(x1 - 1, topo); teto.quadraticCurveTo(x1 - 0.78, topo, x1 - 0.7, topo + 0.12); teto.lineTo(x1 + 0.2, beiral + 0.1); teto.quadraticCurveTo(x1 + 0.2, beiral + 0.3, x1, beiral + 0.3); teto.lineTo(x0, beiral + 0.3); teto.quadraticCurveTo(x0 - 0.2, beiral + 0.3, x0 - 0.2, beiral + 0.1); }
    teto.closePath();
    pinta(teto, e.teto);
    b.save(); b.clip(teto);
    if (e.pintas) [[-1.05, 0.55, 0.34], [0.15, 0.2, 0.42], [1.15, 0.75, 0.3], [-0.3, 1.35, 0.28], [0.75, 1.5, 0.2]].forEach(([i, j, r]) => pinta(bola(m + i, topo + j, r, r * 0.85), '#fff6ea'));
    else for (let z = topo + 0.55, k = 0; z < beiral + 0.3; z += 0.5, k++) { // telhas
      const p = new Path2D(); p.moveTo(x0 - 0.6 + (k % 2) * 0.3, z);
      for (let x = x0 - 0.6 + (k % 2) * 0.3; x < x1 + 0.6; x += 0.6) p.quadraticCurveTo(x + 0.3, z + 0.26, x + 0.6, z);
      pinta(p, null, mistura(e.teto, '#3a2430', 0.24), 0.09);
    }
    b.fillStyle = 'rgba(255,255,255,.2)'; b.fillRect(x0 - 1, topo - 1, x1 - x0 + 2, 1.45);
    b.restore();
    pinta(teto, null, borda, Math.max(0.12, linha));
    if (o.type === 'townhall') { risco([[x1 - 1.3, topo], [x1 - 1.3, topo - 1.3]], '#7a5230', 0.13); pinta(poli([x1 - 1.3, topo - 1.35], [x1 - 0.3, topo - 1.02], [x1 - 1.3, topo - 0.7]), '#ee6058'); }
    else if (!e.pintas) pinta(caixa(x1 - 1.55, topo - 0.42, 0.5, 0.72, 0.06), '#cf8a68', '#7a4632', linha * 0.8);
    if (e.simbolo) placa(m, (topo + beiral) / 2 + 0.12, Math.min(1.12, (beiral - topo) * 0.56), e.simbolo, borda);
    return undefined;
  }

  // ---------------------------------------------------------------- mar: ondinhas, veleiro e rosa dos ventos
  function longe(w) { // distância até a terra, em células
    const d = new Int16Array(N * N).fill(-1), fila = [];
    for (let i = 0; i < N * N; i++) if (w.heights[i]) { d[i] = 0; fila.push(i); }
    for (let i = 0; i < fila.length; i++) {
      const x = fila[i] % N, z = (fila[i] - x) / N;
      for (const [a, c] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) if (inMap(a, c) && d[c * N + a] < 0) { d[c * N + a] = d[fila[i]] + 1; fila.push(c * N + a); }
    }
    return (x, z) => (inMap(x, z) ? d[z * N + x] : 9);
  }
  function mar(w) {
    const d = longe(w), { x, z, s } = vista, r = s * 0.042, dentro = (a, c, k) => a > x + k && a < x + s - k && c > z + k && c < z + s - k;
    // o canto com menos terra recebe a rosa dos ventos
    const cantos = [[1, 0], [0, 0], [1, 1], [0, 1]], livre = ([a, c]) => { let v = 0; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) v += d(Math.floor(a ? x + s - 1 - i : x + i), Math.floor(c ? z + s - 1 - j : z + j)) > 0 ? 1 : 0; return v; };
    canto = cantos.reduce((p, q) => (livre(q) > livre(p) + 6 ? q : p));
    const rx = canto[0] ? x + s - r * 1.75 : x + r * 1.75, rz = canto[1] ? z + s - r * 1.75 : z + r * 1.9;
    let barco = null, nota = 0;
    for (let c = Math.ceil(z); c < z + s; c++) for (let a = Math.ceil(x); a < x + s; a++) {
      const k = d(a, c), perto = Math.hypot(a - rx, c - rz);
      if (k >= 3 && hash(a, c, 71) < 0.07 && dentro(a, c, 1.6) && perto > r * 1.9) {
        const p = new Path2D(); p.moveTo(a - 0.7, c); p.quadraticCurveTo(a - 0.35, c - 0.4, a, c); p.quadraticCurveTo(a + 0.35, c - 0.4, a + 0.7, c);
        pinta(p, null, 'rgba(255,255,255,.5)', 0.13);
      }
      const v = Math.min(k, 5) + Math.min(perto, 18) * 0.12 + hash(a, c, 72);
      if (k >= 3 && dentro(a, c, 2.6) && perto > r * 3 && v > nota) { nota = v; barco = [a, c]; }
    }
    if (barco) {
      const [a, c] = barco;
      pinta(bola(a, c + 0.75, 1.5, 0.28), 'rgba(255,255,255,.45)');
      risco([[a, c + 0.3], [a, c - 1.6]], '#7a5230', 0.12);
      pinta(poli([a + 0.12, c - 1.6], [a + 1.05, c + 0.05], [a + 0.12, c + 0.05]), '#fffaf0', '#8a6a52', linha * 0.8); pinta(poli([a - 0.12, c - 1.25], [a - 0.8, c + 0.05], [a - 0.12, c + 0.05]), '#ee6a5a', '#8a3a34', linha * 0.8);
      const casco = new Path2D(); casco.moveTo(a - 1.15, c + 0.22); casco.lineTo(a + 1.2, c + 0.22); casco.quadraticCurveTo(a + 0.9, c + 0.82, a + 0.4, c + 0.82); casco.lineTo(a - 0.5, c + 0.82); casco.quadraticCurveTo(a - 0.95, c + 0.8, a - 1.15, c + 0.22); casco.closePath();
      pinta(casco, '#c98b52', '#6b4526', linha * 0.8);
    }
    // rosa dos ventos: o norte é para cima
    pinta(bola(rx, rz, r), 'rgba(255,248,232,.9)', '#8a6a52', Math.max(0.1, linha));
    pinta(bola(rx, rz, r * 0.78), null, '#dcc59a', 0.08);
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4, p = (t, k) => [rx + Math.sin(a + t) * r * k, rz - Math.cos(a + t) * r * k];
      pinta(poli(p(0, 0.9), p(0.5, 0.26), [rx, rz]), i ? '#a98a68' : '#c9453c'); pinta(poli(p(0, 0.9), p(-0.5, 0.26), [rx, rz]), i ? '#e2cba2' : '#f27a68');
    }
    b.fillStyle = TINTA; b.font = `800 ${r * 0.72}px ${FONTE}`; b.textAlign = 'center'; b.textBaseline = 'alphabetic';
    b.lineWidth = r * 0.2; b.strokeStyle = CREME; b.strokeText('N', rx, rz - r * 0.98); b.fillText('N', rx, rz - r * 0.98);
    return [rx, rz, r];
  }

  function moldura(S) {
    const r = S * 0.045, t = Math.max(2.5 * dpr, S * 0.008);
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = 'destination-in'; b.fillStyle = '#000'; b.beginPath(); b.roundRect(0, 0, S, S, r); b.fill();
    b.globalCompositeOperation = 'source-over';
    b.lineWidth = t; b.strokeStyle = '#b98a5c'; b.beginPath(); b.roundRect(t / 2, t / 2, S - t, S - t, r - t / 2); b.stroke();
    b.lineWidth = t * 0.8; b.strokeStyle = '#fff3d6'; b.beginPath(); b.roundRect(t * 1.4, t * 1.4, S - t * 2.8, S - t * 2.8, r - t * 1.4); b.stroke();
  }

  /** Enquadra a terra com um pouco de mar em volta, sempre num quadrado. */
  function enquadra(w) {
    let x0 = N, x1 = 0, z0 = N, z1 = 0;
    for (let i = 0; i < N * N; i++) if (w.heights[i]) { const x = i % N, z = (i - x) / N; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
    if (x1 <= x0) return { x: 0, z: 0, s: N };
    const s = Math.max(x1 - x0, z1 - z0) + 5;
    return { x: (x0 + x1 - s) / 2, z: (z0 + z1 - s) / 2, s };
  }

  function refaz(S) {
    const w = ctx.world;
    base.width = base.height = S;
    vista = enquadra(w);
    u = S / vista.s;
    linha = Math.max(0.09, (1.1 * dpr) / u);
    b.setTransform(u, 0, 0, u, -vista.x * u, -vista.z * u);
    b.lineJoin = b.lineCap = 'round';
    terreno(w);
    const rosa = mar(w), alto = (o) => (isBuilding(o.type) ? o.cz + BUILDINGS[o.type].d - 0.6 : o.cz + 0.5);
    for (const o of [...w.objects].sort((p, q) => alto(p) - alto(q))) {
      if (isBuilding(o.type)) predio(o, BUILDINGS[o.type]); else objeto(o);
    }
    moldura(S);
    // lugares com nome: prédios iguais e próximos dividem uma plaquinha só
    const lugares = [];
    for (const o of w.objects) {
      if (!isBuilding(o.type)) continue;
      const d = BUILDINGS[o.type], c = { x0: o.cx, x1: o.cx + d.w, z0: o.cz - 0.5, z1: o.cz + d.d, nome: d.nome, n: 1, peso: d.acao === 'bater' ? 2 : d.acao ? 0 : 1 };
      if (o.type === 'house') c.peso = -2;
      if (o.type === 'portal') c.peso = -1; // escolhe lugar antes do hortifruti, que fica logo embaixo
      const igual = c.peso === 2 && lugares.find((l) => l.nome === c.nome && c.x0 - l.x1 < 7 && l.x0 - c.x1 < 7 && c.z0 - l.z1 < 5 && l.z0 - c.z1 < 5);
      if (igual) { igual.n++; igual.x0 = Math.min(igual.x0, c.x0); igual.x1 = Math.max(igual.x1, c.x1); igual.z0 = Math.min(igual.z0, c.z0); igual.z1 = Math.max(igual.z1, c.z1); } else lugares.push(c);
    }
    fixos = { rosa, lugares: lugares.sort((p, q) => p.peso - q.peso), predios: w.objects.filter((o) => isBuilding(o.type)).map((o) => { const d = BUILDINGS[o.type]; return [o.cx, o.cz - 0.4, d.w, d.d + 0.4]; }) };
    mundo = w;
    sujo = false;
  }

  // ---------------------------------------------------------------- por cima da base (em pontos da tela)
  const px = (x) => (x - vista.x) * u, pz = (z) => (z - vista.z) * u;
  /** Posição no mapa (em células); dentro de um prédio, a porta dele. */
  function onde(pos, sala) {
    const p = sala && ctx.world.building?.(sala);
    if (p) return { x: p.obj.cx + BUILDINGS[p.obj.type].porta + 0.5, z: p.obj.cz + BUILDINGS[p.obj.type].d - 0.5, dentro: p.obj };
    if (sala || !pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
    return { x: pos.x - cellX(0) + 0.5, z: pos.z - cellZ(0) + 0.5 };
  }

  function vizinhos(S, r) {
    const lista = [];
    for (const n of ctx.npcs?.list ?? []) { const p = onde(n.pos, n.sala); if (p) lista.push({ n, x: clamp(px(p.x), r * 1.6, S - r * 1.6), y: clamp(pz(p.z), r * 1.8, S - r * 1.6) }); }
    for (let k = 0; k < 8; k++) for (let i = 0; i < lista.length; i++) for (let j = 0; j < i; j++) { // quem está junto se afasta um pouco
      const p = lista[i], q = lista[j], dx = p.x - q.x || 0.5, dy = p.y - q.y || 0.3, d = Math.hypot(dx, dy), falta = r * 2.05 - d;
      if (falta > 0) { p.x += (dx / d) * falta * 0.5; p.y += (dy / d) * falta * 0.5; q.x -= (dx / d) * falta * 0.5; q.y -= (dy / d) * falta * 0.5; }
    }
    return lista;
  }
  function carinha({ n, x, y }, r) {
    const [cor, orelha, cor2] = BICHO[n.data?.model ?? n.id] ?? ['#f0c090', 'redonda', '#c98b5a'], t = mistura(cor, '#3a2024', 0.68);
    const el = (a, c, rx, ry, ang, f, traco = t) => { g.beginPath(); g.ellipse(x + a * r, y + c * r, rx * r, ry * r, ang, 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (traco) { g.strokeStyle = traco; g.lineWidth = Math.max(dpr, r * 0.13); g.stroke(); } };
    const tri = (s, f) => { g.beginPath(); g.moveTo(x + s * r * 0.95, y - r * 0.15); g.lineTo(x + s * r * 0.82, y - r * 1.25); g.lineTo(x + s * r * 0.12, y - r * 0.75); g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = t; g.lineWidth = Math.max(dpr, r * 0.13); g.lineJoin = 'round'; g.stroke(); };
    el(0, 0.95, 0.85, 0.28, 0, 'rgba(50,40,30,.3)', null);
    // halo claro: destaca a carinha de qualquer piso
    g.beginPath(); g.arc(x, y, r * 1.14, 0, TAU); g.fillStyle = 'rgba(255,252,240,.9)'; g.fill();
    for (const s of [-1, 1]) {
      if (orelha === 'longa') { el(s * 0.42, -1.15, 0.27, 0.72, s * 0.16, cor); el(s * 0.42, -1.1, 0.11, 0.42, s * 0.16, cor2, null); }
      else if (orelha === 'ponta' || orelha === 'tufo') tri(s, orelha === 'tufo' ? cor2 : cor);
      else if (orelha === 'redonda') el(s * 0.68, -0.68, 0.36, 0.36, 0, cor);
      else if (orelha === 'mini') el(s * 0.62, -0.74, 0.22, 0.22, 0, cor2);
      else if (orelha === 'la') el(s * 0.98, 0.05, 0.36, 0.2, s * 0.4, cor);
    }
    el(0, 0, 1, 0.92, 0, cor);
    if (orelha === 'la') { for (let i = 0; i < 5; i++) el(-0.7 + i * 0.35, -0.55 - Math.sin((i / 4) * Math.PI) * 0.35, 0.33, 0.33, 0, cor2, null); }
    if (orelha === 'caida') for (const s of [-1, 1]) el(s * 0.92, -0.12, 0.3, 0.62, s * -0.25, cor2);
    if (orelha === 'tufo') { el(-0.37, 0, 0.4, 0.4, 0, '#fbe9cf', null); el(0.37, 0, 0.4, 0.4, 0, '#fbe9cf', null); el(0, 0.35, 0.14, 0.2, 0, '#f2a04a', null); }
    else if (orelha === 'mini') { el(0, 0.38, 0.52, 0.4, 0, '#cb9668', null); el(0, 0.18, 0.22, 0.12, 0, '#5b3f34', null); }
    else { el(0, 0.42, 0.42, 0.32, 0, orelha === 'la' ? '#ffe3c8' : n.id === 'porco' ? cor2 : '#fff6e8', null); el(0, 0.28, 0.13, 0.1, 0, '#4a2f2c', null); }
    for (const s of [-1, 1]) { el(s * 0.38, -0.02, 0.13, 0.17, 0, '#3d2f35', null); el(s * 0.62, 0.32, 0.16, 0.1, 0, 'rgba(255,120,120,.5)', null); }
  }

  function jogador(p, rot, r) {
    let x = px(p.x), y = pz(p.z);
    g.save();
    if (p.dentro) { // dentro de um prédio: alfinete em cima dele
      const d = BUILDINGS[p.dentro.type]; x = px(p.dentro.cx + d.w / 2); y = Math.max(r * 3.2, pz(p.dentro.cz + 0.1));
      g.translate(x, y); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.4, -r * 0.8, -r * 1.05, -r * 1.05, -r * 1.05, -r * 1.75); g.arc(0, -r * 1.75, r * 1.05, Math.PI, 0); g.bezierCurveTo(r * 1.05, -r * 1.05, r * 0.4, -r * 0.8, 0, 0); g.closePath();
    } else {
      g.translate(x, y); g.beginPath(); g.arc(0, 0, r * 1.75, 0, TAU); g.fillStyle = 'rgba(255,255,255,.4)'; g.fill(); g.lineWidth = dpr * 1.2; g.strokeStyle = 'rgba(240,80,63,.75)'; g.stroke();
      g.rotate(Math.PI - (Number.isFinite(rot) ? rot : 0));
      g.beginPath(); g.moveTo(0, -r * 1.35); g.quadraticCurveTo(r * 0.75, r * 0.1, r * 1.02, r * 0.92); g.quadraticCurveTo(r * 0.95, r * 1.25, r * 0.6, r * 1.05); g.quadraticCurveTo(0, r * 0.5, -r * 0.6, r * 1.05); g.quadraticCurveTo(-r * 0.95, r * 1.25, -r * 1.02, r * 0.92); g.quadraticCurveTo(-r * 0.75, r * 0.1, 0, -r * 1.35); g.closePath();
    }
    g.lineJoin = 'round';
    g.lineWidth = r * 0.95; g.strokeStyle = '#7d2530'; g.stroke(); g.lineWidth = r * 0.62; g.strokeStyle = '#ffffff'; g.stroke();
    g.fillStyle = '#f0503f'; g.fill();
    if (p.dentro) { g.beginPath(); g.arc(0, -r * 1.75, r * 0.42, 0, TAU); g.fillStyle = '#fff'; g.fill(); }
    g.restore();
    return p.dentro ? [x - r * 1.4, y - r * 3.2, r * 2.8, r * 3.2] : [x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2];
  }

  /** Escolhe um lugar livre para cada nome: embaixo, em cima ou dos lados do prédio. */
  function nomes(S, ocupado) {
    const f = clamp((S / dpr) * 0.0245, 9.5, 15) * dpr, h = f * 1.55, postos = [];
    const cobre = (p, q) => Math.max(0, Math.min(p[0] + p[2], q[0] + q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[1] + p[3], q[1] + q[3]) - Math.max(p[1], q[1]));
    const predios = fixos.predios.map(([x, z, w, d]) => [px(x), pz(z), w * u, d * u]), [rx, rz, rr] = fixos.rosa, folga = 5 * dpr;
    ocupado = [...ocupado, [px(rx - rr), pz(rz - rr * 1.8), rr * 2 * u, rr * 2.8 * u]];
    g.font = `700 ${f}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of fixos.lugares) {
      const texto = l.n > 1 ? l.nome.replace('Casa', 'Casas').replace(/vizinho$/, 'vizinhos') : l.nome, w = g.measureText(texto).width + f * 1.1;
      const cx = px((l.x0 + l.x1) / 2), a = pz(l.z0), c = pz(l.z1), e = px(l.x0), d = px(l.x1);
      let melhor = null, nota = Infinity;
      for (const [i, [x, y]] of [[cx, c + h * 0.45], [cx, c + h * 0.95], [cx - w * 0.3, c + h * 0.5], [cx + w * 0.3, c + h * 0.5], [cx, a - h * 0.6], [cx - w * 0.3, a - h * 0.6], [cx + w * 0.3, a - h * 0.6],
        [d + w * 0.52, (a + c) / 2], [e - w * 0.52, (a + c) / 2], [cx, c + h * 1.6], [cx, a - h * 1.4], [d + w * 0.4, c + h * 0.6], [e - w * 0.4, c + h * 0.6]].entries()) {
        const k = [clamp(x - w / 2, folga, S - w - folga), clamp(y - h / 2, folga, S - h - folga), w, h], larga = [k[0] - 2 * dpr, k[1] - 1.5 * dpr, w + 4 * dpr, h + 3 * dpr];
        if (postos.some((p) => cobre(larga, p) > 0)) continue;
        const longe = Math.max(0, e - k[0] - w, k[0] - d) + Math.max(0, a - k[1] - h, k[1] - c); // distância até o prédio
        const v = i * 0.04 + (longe / h) * 0.35 + (predios.reduce((s, p) => s + cobre(k, p), 0) * 2 + ocupado.reduce((s, p) => s + cobre(k, p), 0) * 6) / (w * h);
        if (v < nota) { nota = v; melhor = k; }
      }
      if (!melhor || (l.peso > 0 && nota > 1.3)) continue; // sem lugar: o desenho basta
      postos.push(melhor);
      const [x, y] = melhor;
      g.beginPath(); g.roundRect(x, y + 1.5 * dpr, w, h, h / 2); g.fillStyle = 'rgba(60,40,30,.28)'; g.fill();
      g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fillStyle = l.peso === -2 ? '#ffe9a8' : 'rgba(255,250,240,.95)'; g.fill(); g.lineWidth = dpr; g.strokeStyle = 'rgba(122,82,48,.75)'; g.stroke();
      g.fillStyle = TINTA; g.fillText(texto, x + w / 2, y + h * 0.54);
    }
  }

  /** Lado do canvas em pontos reais. Sem tamanho em CSS (ou fora da página), usa 720. */
  function resolucao() {
    dpr = clamp(globalThis.devicePixelRatio || 1, 1, 3);
    let css = canvas.clientWidth;
    if (css && css === canvas.width) { canvas.width = 1; css = canvas.clientWidth; if (css <= 1) css = 0; }
    return Math.round(css ? clamp(css * dpr, 240, 2048) : 720);
  }

  return {
    canvas,
    draw() {
      if (!ctx.world) return;
      const S = resolucao();
      if (sujo || mundo !== ctx.world || base.width !== S) refaz(S);
      if (canvas.width !== S || canvas.height !== S) canvas.width = canvas.height = S;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, S, S);
      g.drawImage(base, 0, 0);
      const r = clamp((S / dpr) * 0.0165, 6, 11) * dpr, gente = vizinhos(S, r);
      const eu = onde(ctx.player?.pos, ctx.mode === 'dentro' ? ctx.interior?.id ?? 'house' : null) ?? (ctx.mode === 'dentro' ? onde(null, 'house') : null);
      const ocupado = gente.map(({ x, y }) => [x - r * 1.2, y - r * 1.5, r * 2.4, r * 2.7]);
      if (eu) { const x = px(eu.x), y = pz(eu.z), k = r * 1.7; ocupado.push(eu.dentro ? [px(eu.dentro.cx + BUILDINGS[eu.dentro.type].w / 2) - k, pz(eu.dentro.cz) - k * 2, k * 2, k * 2] : [x - k, y - k, k * 2, k * 2]); }
      nomes(S, ocupado);
      for (const n of gente) carinha(n, r);
      if (eu) jogador(eu, ctx.player?.rot, r * 1.02);
    },
  };
}
