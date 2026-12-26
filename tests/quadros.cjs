// Gravador de quadros (agente Frames): cada ação do personagem, quadro a quadro, em 4 ângulos, com medidas.
// Uso: node tests/quadros.cjs <pasta> [ações com vírgula | tudo | lista]   JOGO=outro.html grava outra versão; LOOK='{"top":"vestido"}' ou LOOK=cachorro veste antes; SUFIXO muda o nome dos arquivos; dist=0.78 muda a distância até o alvo.
// Rode antes: node tools/build.mjs. Sai em <pasta>: <ação>_1.jpg... (colunas = quadros, linhas = ângulos), <ação>_impacto.jpg, <ação>.json e resumo.txt.
// Medidas em cm, tiradas das malhas do quadro: mão = centro da mão até a superfície do cabo (dentro do punho fica até ~3); alvo = ferramenta (ou mão) até o alvo,
// negativo = entrou nele; pés = sola até o chão, negativo = enterrada; desliza = quanto a sola apoiada andou desde o quadro anterior; corpo = quanto a ferramenta entrou nele.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }

const ARQUIVO = process.env.JOGO || path.join(__dirname, '..', 'dist/index.html');
const ANGULOS = ['frente', 'lado direito', 'costas', 'tres quartos'];
const COLUNAS = 9, LADO = 210, GRANDE = 520; // a folha _maos traz as mãos de perto, de frente e do lado direito

// Cada ação: monta(q) prepara o mundo e a mão; faz(q) dispara. alvo: o que a ferramenta ou a mão deve encostar. antes/quadros: descarte (s) e quantos gravar.
const TOOLS = ['hand', 'shovel', 'can', 'net', 'rod', 'hoe', 'axe', 'pick'];
const ACOES = {
  machado: { tool: 'axe', obj: { type: 'tree', stage: 2, fruit: 0 }, alvo: 'obj' },
  toco: { tool: 'axe', obj: { type: 'tree', stage: 2, corte: 1 }, alvo: 'obj' },
  picareta: { tool: 'pick', obj: { type: 'rock' }, alvo: 'obj' },
  lascas: { tool: 'pick', obj: { type: 'rock', corte: 1 }, alvo: 'obj' },
  regar: { tool: 'can', obj: { type: 'horta', planta: 'cenoura', noites: 1, watered: false, day: 0 }, arada: true, alvo: 'obj' },
  regar_vila: { tool: 'can', obj: { type: 'flower_red', stage: 0, watered: false }, alvo: 'obj', vila: true },
  encher: { tool: 'can', agua: true, alvo: 'chao' },
  pa_cavar: { tool: 'shovel', pa: 'lower', alvo: 'chao' },
  pa_morro: { tool: 'shovel', pa: 'raise', alvo: 'chao' },
  enxada: { tool: 'hoe', alvo: 'chao' },
  plantar: { tool: 'hand', hold: 'semente_cenoura', arada: true, alvo: 'chao' },
  colher: { tool: 'hand', obj: { type: 'horta', planta: 'cenoura', noites: 9, watered: false, day: 0 }, arada: true, alvo: 'obj', agir: true },
  catar: { tool: 'hand', obj: { type: 'galho' }, alvo: 'obj', agir: true },
  sacudir: { tool: 'hand', obj: { type: 'tree', stage: 2, fruit: 3 }, alvo: 'obj', agir: true },
  rede: { tool: 'net', alvo: 'chao' },
  vara: { tool: 'rod', agua: true, alvo: 'chao', quadros: 36 },
  puxar: { tool: 'rod', agua: true, alvo: 'chao', direto: 'reel' },
  mostrar_peixe: { tool: 'rod', agua: true, direto: 'show' },
  ganhar: { tool: 'axe', direto: 'mostra' },
  martelar: { tool: 'hand', direto: 'martelar', alvo: 'chao' },
  sentar: { tool: 'hand', obj: { type: 'bench', rot: 2 }, agir: true, quadros: 18 },
  porta: { tool: 'hand', porta: true, quadros: 2 },
  dormir: { tool: 'hand', obj: { type: 'cama_folhas' }, agir: true, quadros: 45 },
  ...Object.fromEntries(TOOLS.flatMap((t) => [
    [`andar_${t}`, { tool: t, anda: 1, quadros: 18 }], [`correr_${t}`, { tool: t, anda: 2, quadros: 18 }]])),
};

// ---------- dentro da página ----------
function naPagina() {
  const c = window.__jogo, N = 64, X = (v) => v - N / 2 + 0.5, { player, world: w } = c, { rig } = player;
  const V = player.pos.constructor, cam = c.camera.clone(), DIST = 5;
  cam.fov = 18; cam.aspect = 1;
  const Q = (window.Q = {});
  // ---- cenário ----
  const ok = (x, z) => w.canPlace(x, z) && w.h(x, z) === 1 && !w.objectAt(x, z);
  /** Chão liso com folga de `r` e `sul` células livres à frente. */
  function lugar(r = 2, sul = 3) {
    for (let z = 4; z < N - 4; z++) for (let x = 4; x < N - 4; x++) {
      let bom = w.kind(x, z) === 0;
      for (let j = -r; bom && j <= Math.max(r, sul); j++) for (let i = -r; bom && i <= r; i++) bom = ok(x + i, z + j) && w.canEdit('lower', x + i, z + j).ok;
      if (bom && !c.npcs.list.some((n) => Math.hypot(n.pos.x - X(x), n.pos.z - X(z)) < 6)) return [x, z];
    }
    return null;
  }
  function margem() { // olhando para +Z, com água funda à frente
    for (let z = 3; z < N - 5; z++) for (let x = 3; x < N - 3; x++) {
      if (w.h(x, z) !== 1 || w.objectAt(x, z) || w.blocked(x, z)) continue;
      if ([1, 2, 3, 4].every((k) => w.h(x, z + k) === 0) && w.h(x - 1, z) === 1 && w.h(x + 1, z) === 1) return [x, z];
    }
    return null;
  }
  /** Vila pronta: parado na porta de casa, de frente para ela (que está aberta). Devolve o topo da cabeça e o vão, em cm. */
  async function naPorta() {
    const { door } = w.house, y0 = w.topY(door.cx, door.cz), topo = (o) => Math.max(...malhas(o).map((m) => { const P = pontos(m); let y = -9; for (let i = 1; i < P.length; i += 3) y = Math.max(y, P[i]); return y; }));
    Q.at = [door.cx, door.cz]; Q.alvo = [door.cx, door.cz - 1]; Q.obj = null; Q.nome = 'hand'; Q.giroPorta = (w.house.rot ?? 0) * Math.PI / 2 + Math.PI;
    c.state.tool = 'hand';
    c.props.openDoor(true);
    player.teleport(X(door.cx), X(door.cz), Q.giroPorta);
    await window.__passo(1.2);
    player.group.updateWorldMatrix(true, true);
    const casa = c.assets.make('house');
    casa.updateMatrixWorld(true);
    return { at: Q.at, ferramenta: null, porta: { cabeca: cm(topo(rig.parts.head) - y0), vao: cm(topo(casa.userData.parts.door)) } };
  }
  Q.monta = async (a, dist, look) => {
    if (look) player.setLook({ ...c.state.look, ...look });
    const h = c.state.historia;
    if (h) { h.abriu = true; h.m.acordar = 2; h.agua = a.agua ? 0 : 5; for (const t of ['shovel', 'can', 'net', 'rod', 'hoe', 'axe', 'pick']) c.historia.ganha(t); }
    c.state.minutes = 11 * 60;
    player.locked = false;
    if (a.porta) return naPorta();
    const at = a.agua ? margem() : lugar(2, a.anda ? 8 : 3) ?? lugar(1, 1);
    if (!at) throw new Error('sem lugar para gravar');
    const [x, z] = at;
    Q.at = at;
    Q.alvo = [x, z + 1];
    if (a.arada) w.edit('till', x, z + 1);
    Q.obj = a.obj ? w.add({ rot: 0, cx: x, cz: z + 1, ...a.obj, ...(a.obj.corte !== undefined ? { corte: c.state.day } : null) }) : null;
    if (a.hold) c.state.inv[a.hold] = 5;
    Q.nome = a.tool;
    c.state.tool = a.tool; c.state.hold = a.hold ?? null; if (a.pa) c.state.shovel = a.pa;
    player.teleport(X(x), X(z) + (a.agua ? 0.2 : a.anda ? 0 : 1 - dist), 0);
    c.cam.snap();
    await window.__passo(1.2);
    const m = await Q.mede();
    return { at, ferramenta: tool()?.name ?? null, medida: m };
  };
  // ---- malhas ----
  const malhas = (o) => { const l = []; o?.traverse((m) => { if (m.isMesh && m.visible) l.push(m); }); return l; };
  const v = new V();
  function pontos(mesh, mat = mesh.matrixWorld) {
    const p = mesh.geometry.attributes.position, r = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mat); r[i * 3] = v.x; r[i * 3 + 1] = v.y; r[i * 3 + 2] = v.z; }
    return r;
  }
  function tris(mesh, mat, fica = null, out = []) {
    const P = pontos(mesh, mat), ix = mesh.geometry.index, n = ix ? ix.count : P.length / 3;
    for (let i = 0; i < n; i += 3) {
      const t = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k) * 3), T = t.flatMap((k) => [P[k], P[k + 1], P[k + 2]]);
      if (!fica || fica(T)) out.push(T);
    }
    return out;
  }
  /** A ferramenta à vista na mão (ou o martelinho), ou null. */
  function tool() {
    let f = null;
    for (const pai of [rig.parts.body, rig.parts.handR]) pai.traverse((o) => { if (o.name === Q.nome) f = o; });
    if (rig.playing === 'martelar') f = rig.parts.handR.children.find((o) => o.isMesh) ?? f;
    for (let p = f; p; p = p.parent) if (!p.visible) return null;
    return f;
  }
  const dTri = (() => { // distância de ponto a triângulo
    const S = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const seg = (p, a, b) => { const ab = S(b, a), t = Math.max(0, Math.min(1, D(S(p, a), ab) / (D(ab, ab) || 1))); return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t); };
    return (p, T) => {
      const a = [T[0], T[1], T[2]], b = [T[3], T[4], T[5]], d = [T[6], T[7], T[8]], u = S(b, a), k = S(d, a), q = S(p, a);
      const n = [u[1] * k[2] - u[2] * k[1], u[2] * k[0] - u[0] * k[2], u[0] * k[1] - u[1] * k[0]], nn = D(n, n);
      if (nn > 1e-16) {
        const uu = D(u, u), kk = D(k, k), uk = D(u, k), qu = D(q, u), qk = D(q, k), s = (kk * qu - uk * qk) / nn, t = (uu * qk - uk * qu) / nn;
        if (s >= 0 && t >= 0 && s + t <= 1) return Math.abs(D(q, n)) / Math.sqrt(nn);
      }
      return Math.min(seg(p, a, b), seg(p, b, d), seg(p, d, a));
    };
  })();
  /** Dentro da malha? Todas as faces mais próximas olham para o outro lado, até 5 cm de fundo (as malhas não são cascas fechadas). */
  function dentro(p, L) {
    const D = L.map((T) => dTri(p, T)), m = D.reduce((a, b) => Math.min(a, b), 9);
    if (m > 0.05) return false;
    return D.every((d, i) => {
      if (d > m + 2e-4) return true;
      const t = L[i], [ux, uy, uz, kx, ky, kz] = [t[3] - t[0], t[4] - t[1], t[5] - t[2], t[6] - t[0], t[7] - t[1], t[8] - t[2]];
      return (uy * kz - uz * ky) * (p[0] - t[0]) + (uz * kx - ux * kz) * (p[1] - t[1]) + (ux * ky - uy * kx) * (p[2] - t[2]) < 0;
    });
  }
  const perto = (p, L) => { let m = Infinity; for (const T of L) { const d = dTri(p, T); if (d < m) m = d; } return m; };
  /** Do conjunto de pontos à malha: menor distância, ou -(o quanto entrou). E o ponto. */
  function contra(P, L, passo = 1) {
    let fora = Infinity, fundo = 0, onde = null, onde2 = null;
    for (let i = 0; i < P.length; i += 3 * passo) {
      const p = [P[i], P[i + 1], P[i + 2]], d = perto(p, L);
      if (d < fora) { fora = d; onde = p; }
      if (d > fundo && d < 0.05 && dentro(p, L)) { fundo = d; onde2 = p; }
    }
    return fundo > 0.001 ? [-fundo, onde2] : [fora, onde];
  }
  const junta = (o) => { const l = malhas(o).map((m) => pontos(m)), r = new Float32Array(l.reduce((s, a) => s + a.length, 0)); let k = 0; for (const a of l) { r.set(a, k); k += a.length; } return r; };
  // vértices da mão (em volta do nó dela) e da sola, escolhidos uma vez
  const pega = {};
  function indices(nome, teste) {
    const m = rig.parts[nome], g = m.geometry;
    if (pega[nome]?.g !== g) {
      const p = g.attributes.position, l = [];
      let y0 = Infinity;
      for (let i = 0; i < p.count; i++) y0 = Math.min(y0, p.getY(i));
      for (let i = 0; i < p.count; i++) if (teste(p, i, y0)) l.push(i);
      pega[nome] = { g, l };
    }
    return pega[nome].l;
  }
  const media = (nome, l) => { const m = rig.parts[nome], p = m.geometry.attributes.position, s = new V(); for (const i of l) s.add(v.fromBufferAttribute(p, i)); return s.divideScalar(l.length).applyMatrix4(m.matrixWorld); };
  function alvoTris() {
    if (!Q.obj) return null;
    const [cx, cz] = Q.alvo, L = [], base = w.topY(cx, cz), M = c.camera.matrixWorld.clone();
    const fica = (T) => T[1] < base + 1.05 && Math.hypot(T[0] - X(cx), T[2] - X(cz)) < 0.75;
    c.props.group.updateWorldMatrix(true, true);
    c.props.group.traverse((o) => {
      if (!o.isInstancedMesh) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, M);
        const e = M.elements;
        if (Math.hypot(e[12] - X(cx), e[14] - X(cz)) > 0.35 || Math.hypot(e[0], e[1], e[2]) < 0.05) continue;
        tris(o, M.premultiply(o.matrixWorld), fica, L);
      }
    });
    return L.length ? L : null;
  }
  const cm = (x) => (x === null || !Number.isFinite(x) ? null : Math.round(x * 1000) / 10);
  let antes = null;
  Q.zera = () => { antes = null; Q.tris = alvoTris(); };
  Q.mede = async () => {
    player.group.updateWorldMatrix(true, true);
    const r = { acao: rig.playing, t: +rig.clock.toFixed(3) }, f = tool(), chao = c.mode === 'fora' ? w.topY(...player.cell()) : 0;
    const mao = {};
    for (const s of ['L', 'R']) mao[s] = media('arm' + s, indices('arm' + s, (p, i) => v.fromBufferAttribute(p, i).distanceTo(rig.parts['hand' + s].position) < 0.055));
    const [cx, cz] = Q.alvo, solo = Math.max(w.topY(cx, cz), w.h(cx, cz) ? 0 : 0.3);
    if (f) {
      const F = malhas(f).flatMap((m) => tris(m)), P = junta(f);
      r.maoE = cm(perto(mao.L.toArray(), F)); r.maoD = cm(perto(mao.R.toArray(), F));
      const inv = f.matrixWorld.clone().invert(), a = mao.L.clone().applyMatrix4(inv), b = mao.R.clone().applyMatrix4(inv);
      r.cabo = [cm(-a.y), cm(-b.y)]; // onde cada mão está ao longo do cabo (0 = ponta de cima)
      r.eixo = [cm(Math.hypot(a.x, a.z)), cm(Math.hypot(b.x, b.z))];
      const corpo = {};
      for (const n of ['head', 'body', 'legL', 'legR']) { const m = rig.parts[n]; if (m.isMesh) { const [d] = contra(P, tris(m), Math.max(1, Math.floor(P.length / 3 / 160))); if (d < -0.003) corpo[n] = cm(-d); } }
      if (Object.keys(corpo).length) r.corpo = corpo;
      let y = Infinity, k = 0;
      for (let i = 0; i < P.length; i += 3) if (P[i + 1] < y) { y = P[i + 1]; k = i; }
      r.baixo = { chao: cm(y - (Math.abs(P[k + 2] - X(cz)) < 0.5 ? solo : chao)), x: cm(P[k] - X(cx)), z: cm(P[k + 2] - X(cz)) }; // ponto mais baixo, a partir do centro da célula-alvo
      const tip = new V();
      if (player.toolTip(tip)) r.ponta = [cm(tip.x - X(cx)), cm(tip.y - solo), cm(tip.z - X(cz))];
      if (antes?.tip && r.ponta) r.salto = cm(tip.distanceTo(antes.tip));
      const eixo = new V(0, 0, 1).transformDirection(f.matrixWorld); // frente do modelo (gume)
      r.gume = eixo.toArray().map((n) => +n.toFixed(2));
      if (Q.tris && rig.playing) { const [d, q] = contra(P, Q.tris, Math.max(1, Math.floor(P.length / 3 / 260))); r.alvo = cm(d); r.onde = q && [cm(q[0] - X(cx)), cm(q[1] - solo), cm(q[2] - X(cz))]; }
      antes = { ...antes, tip: r.ponta ? tip : null };
    } else {
      if (Q.tris && rig.playing) { r.alvoE = cm(perto(mao.L.toArray(), Q.tris)); r.alvoD = cm(perto(mao.R.toArray(), Q.tris)); }
      antes = { ...antes, tip: null };
    }
    r.maos = [mao.L, mao.R].map((m) => [cm(m.x - X(cx)), cm(m.y - solo), cm(m.z - X(cz))]);
    const cabeca = tris(rig.parts.head); // mão dentro da cabeça
    for (const s of ['L', 'R']) if (dentro(mao[s].toArray(), cabeca) && perto(mao[s].toArray(), cabeca) > 0.02) (r.maoNaCabeca ??= []).push(s === 'L' ? 'E' : 'D');
    r.pes = []; r.desliza = [];
    for (const [k, s] of ['L', 'R'].entries()) {
      const l = indices('leg' + s, (p, i, y0) => p.getY(i) < y0 + 0.02), m = rig.parts['leg' + s], p = m.geometry.attributes.position;
      let y = Infinity;
      for (const i of l) y = Math.min(y, v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).y);
      const meio = media('leg' + s, l), g = y - player.pos.y;
      r.pes[k] = cm(g);
      r.desliza[k] = antes?.pes && g < 0.008 && antes.alt[k] < 0.008 ? cm(Math.hypot(meio.x - antes.pes[k].x, meio.z - antes.pes[k].z)) : null;
      (antes ??= {}).novo ??= [];
      antes.novo[k] = { meio, g };
    }
    antes.pes = antes.novo.map((n) => n.meio); antes.alt = antes.novo.map((n) => n.g); antes.novo = null;
    r.rosto = rig.face?.current ? String(rig.face.current) : undefined;
    return r;
  };
  // ---- fotos ----
  // o jogo não desenha a vista dele enquanto grava: só as nossas
  const { renderer } = c, desenha = renderer.render.bind(renderer);
  renderer.render = () => {};
  renderer.setPixelRatio(1);
  let tam = 0;
  const olho = new V();
  function foto(k, a, px) {
    if (c.grass?.group) c.grass.group.visible = false; // o gramado esconde a sola
    if (tam !== px) renderer.setSize(tam = px, px, false);
    const p = player.group.position, ry = a.anda ? 0 : Q.giro ?? 0, frente = a.anda || rig.playing === 'sleep' ? 0 : 0.3;
    olho.set(p.x + Math.sin(ry) * frente, p.y + 0.66, p.z + Math.cos(ry) * frente);
    const g = ry + [0, -Math.PI / 2, Math.PI, -0.75, -0.2, -Math.PI / 2][k], sobe = k > 2 ? 0.42 : 0.12;
    if (k > 3) olho.copy(rig.parts.handL.getWorldPosition(v)).lerp(rig.parts.handR.getWorldPosition(new V()), 0.5);
    cam.fov = k > 3 ? 7 : 18;
    cam.position.set(olho.x + Math.sin(g) * DIST * Math.cos(sobe), olho.y + DIST * Math.sin(sobe), olho.z + Math.cos(g) * DIST * Math.cos(sobe));
    cam.near = (k === 0 || k === 4) && Q.obj ? DIST - (k ? 0.25 : 0.42) : a.agua ? DIST - 0.9 : 1; cam.far = 14; // de frente, o alvo é cortado: ele taparia o personagem (na beira da água, as árvores de perto também)
    cam.lookAt(olho); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    renderer.shadowMap.autoUpdate = k === 0;
    desenha(c.mode === 'dentro' ? c.interior.scene : c.scene, cam);
    renderer.shadowMap.autoUpdate = true;
    return renderer.domElement;
  }
  let folhas = [], maos = [], quadros = [], maior = null;
  Q.comeca = (a) => { folhas = []; maos = []; quadros = []; maior = null; Q.giro = a.porta ? Q.giroPorta : 0; Q.a = a; Q.zera(); };
  const tela = (l, h) => { const t = document.createElement('canvas'); t.width = l; t.height = h; const g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, l, h); return [t, g]; };
  Q.quadro = async (S, COL, G, nomes) => {
    const n = quadros.length, r = await Q.mede(), j = n % COL;
    quadros.push(r);
    if (!j) { folhas.push(tela(COL * S, 4 * S + 16)); if (Q.nome !== 'hand' || Q.a.direto) maos.push(tela(COL * S, 2 * S + 16)); }
    const [, g] = folhas.at(-1), impacto = r.acao && !Q.a.anda && r.t > 0 && Q.hit === undefined && rig.playing && Q.bateu?.();
    if (impacto) { Q.hit = n; maior = tela(2 * G, 2 * G); }
    for (let k = 0; k < 4; k++) {
      const t = foto(k, Q.a, impacto ? G : Math.round(S * 1.25));
      g.drawImage(t, j * S, 16 + k * S, S, S);
      if (!j) { g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(nomes[k], 3, 16 + k * S + S - 5); }
      if (impacto) maior[1].drawImage(t, (k % 2) * G, (k >> 1) * G, G, G);
    }
    if (maos.length) {
      const m = maos.at(-1)[1];
      for (const k of [4, 5]) m.drawImage(foto(k, Q.a, Math.round(S * 1.25)), j * S, 16 + (k - 4) * S, S, S);
      m.fillStyle = Q.hit === n ? '#d33' : '#222'; m.font = 'bold 12px sans-serif'; m.fillText(`q${n} ${r.t.toFixed(2)}s`, j * S + 4, 12);
      m.strokeStyle = '#fff'; m.strokeRect(j * S, 16, S, 2 * S);
    }
    g.fillStyle = Q.hit === n ? '#d33' : '#222'; g.font = 'bold 12px sans-serif';
    g.fillText(`q${n} ${r.acao ?? '-'} ${r.t.toFixed(2)}s${Q.hit === n ? ' IMPACTO' : ''}`, j * S + 4, 12);
    g.strokeStyle = '#fff'; g.strokeRect(j * S, 16, S, 4 * S);
  };
  Q.fim = () => ({ quadros, hit: Q.hit ?? null, folhas: folhas.map(([t]) => t.toDataURL('image/jpeg', 0.85)), maos: maos.map(([t]) => t.toDataURL('image/jpeg', 0.85)), impacto: maior?.[0].toDataURL('image/jpeg', 0.88) ?? null });
  // o quadro do impacto é o da chamada de onHit
  const play = rig.play;
  // as esperas do jogo (cama, tela que escurece) contam no tempo gravado, não no relógio
  const espera = [], relogio = window.setTimeout.bind(window);
  Q.anda = async (dt) => {
    for (const e of [...espera]) if ((e.falta -= dt) <= 0) { espera.splice(espera.indexOf(e), 1); e.fn(); }
    await window.__passo(dt);
    await new Promise((ok) => relogio(ok));
  };
  Q.escuta = () => { let bateu = false; window.setTimeout = (fn, ms = 0) => (ms > 50 ? (espera.push({ fn, falta: ms / 1000 }), 0) : relogio(fn, ms)); Q.hit = undefined; Q.bateu = () => bateu; rig.play = (nome, o = {}) => play(nome, { ...o, onHit: () => { bateu = true; o.onHit?.(); } }); };
}

const curto = (r) => [r.maoE !== undefined && `mãos E ${r.maoE} D ${r.maoD}`, r.corpo && `corpo ${JSON.stringify(r.corpo)}`, r.maoNaCabeca && `mão na cabeça ${r.maoNaCabeca}`,
  r.alvo !== undefined && `alvo ${r.alvo} em ${r.onde}`, r.alvoD !== undefined && `mão-alvo E ${r.alvoE} D ${r.alvoD}`, r.baixo && `baixo ${r.baixo.chao} (${r.baixo.x}, ${r.baixo.z})`,
  r.salto !== undefined && `ponta andou ${r.salto}`, `pés ${r.pes}`, r.desliza.some((d) => d > 1) && `desliza ${r.desliza}`, r.rosto].filter(Boolean).join(' | ');

async function grava(browser, acao, pasta) {
  const a = ACOES[acao], dist = +(process.env.dist ?? 1), nome = acao + (process.env.SUFIXO ?? '');
  let look = process.env.LOOK;
  if (look) look = look[0] === '{' ? JSON.parse(look) : (await import(pathToFileURL(path.join(__dirname, '../src/outfit.js')))).ESPECIES[look].look;
  const page = await (await browser.newContext({ viewport: { width: 520, height: 520 } })).newPage();
  page.on('pageerror', (e) => console.error(`${nome}: ${e.message}`));
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(`${pathToFileURL(ARQUIVO)}?teste&ilha=${a.porta || a.vila ? 'vila' : 'historia'}`, { timeout: 90000 });
  await page.waitForFunction(() => window.__jogo?.ui && document.getElementById('carregando').hidden, null, { timeout: 90000, polling: 200 });
  await page.evaluate(naPagina);
  const inicio = await page.evaluate(([x, d, l]) => Q.monta(x, d, l), [a, dist, look]);
  await page.evaluate((x) => { Q.escuta(); Q.comeca(x); }, a);
  if (a.anda) {
    await page.keyboard.down('KeyS');
    if (a.anda === 2) await page.keyboard.down('ShiftLeft');
    await page.evaluate(() => window.__passo(0.6));
    await page.evaluate(() => Q.zera());
  } else await page.evaluate(([S, C, G, n]) => Q.quadro(S, C, G, n), [LADO, COLUNAS, GRANDE, ANGULOS]); // q0: antes da ação
  if (a.porta) console.log(nome, JSON.stringify(inicio.porta));
  else if (a.direto) await page.evaluate((n) => { window.__jogo.player.act(n); }, a.direto);
  else if (a.agir) await page.evaluate(() => { window.__jogo.interact.act(); });
  else if (!a.anda) await page.evaluate(() => { window.__jogo.interact.useTool(); });
  const total = a.quadros ?? 45;
  let depois = 0;
  for (let i = 1; i < total; i++) {
    await page.evaluate(async ([S, C, G, n]) => { await Q.anda(1 / 30); await Q.quadro(S, C, G, n); }, [LADO, COLUNAS, GRANDE, ANGULOS]);
    if (!a.quadros && !(await page.evaluate(() => window.__jogo.player.rig.playing)) && ++depois > 4) break; // 5 quadros da volta ao repouso
  }
  const r = await page.evaluate(() => Q.fim()), foto = (n, d) => fs.writeFileSync(path.join(pasta, n), Buffer.from(d.split(',')[1], 'base64'));
  r.folhas.forEach((d, i) => foto(`${nome}_${i + 1}.jpg`, d));
  r.maos.forEach((d, i) => foto(`${nome}_maos_${i + 1}.jpg`, d));
  if (r.impacto) foto(`${nome}_impacto.jpg`, r.impacto);
  fs.writeFileSync(path.join(pasta, `${nome}.json`), JSON.stringify({ nome, inicio, hit: r.hit, quadros: r.quadros }, null, 1));
  await page.context().close();
  return `== ${nome}: ${r.quadros.length} quadros, impacto no q${r.hit}, ferramenta ${inicio.ferramenta}\n${r.quadros.map((q, i) => `q${i}${i === r.hit ? '*' : ''} ${q.acao ?? '-'} ${q.t}: ${curto(q)}`).join('\n')}\n`;
}

(async () => {
  const [pasta, filtro = 'tudo'] = process.argv.slice(2);
  if (!pasta || filtro === 'lista') { console.log(Object.keys(ACOES).join(' ')); return; }
  const nomes = filtro === 'tudo' ? Object.keys(ACOES) : filtro.split(',');
  const errada = nomes.find((n) => !ACOES[n]);
  if (errada) throw new Error(`ação desconhecida: ${errada}. Há: ${Object.keys(ACOES).join(', ')}`);
  fs.mkdirSync(pasta, { recursive: true });
  const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let falhas = 0;
  const fila = [...nomes];
  await Promise.all([0, 1].map(async () => {
    for (let n = fila.shift(); n; n = fila.shift()) {
      try { const txt = await grava(browser, n, pasta); fs.appendFileSync(path.join(pasta, 'resumo.txt'), txt); console.log(txt.split('\n')[0]); } catch (e) { falhas++; console.error(`${n}: ${e.message}`); }
    }
  }));
  await browser.close();
  process.exitCode = falhas ? 1 : 0;
})();
