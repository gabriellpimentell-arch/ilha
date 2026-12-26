// Interiores das lojas e da prefeitura. Cada sala tem o mesmo formato da casa (interior.js), para o jogador,
// a câmera e a interação não precisarem saber em qual delas estão. O desenho de cada uma está em data/rooms.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUARTER, ROOMS, SALAS_HISTORIA } from './data/rooms.js';
import { Draft, addMerged, buildRoom, paint, petal, roomLight, veil, veilMaterial, wallMaps, windowPane } from './interior.js';
import { hash, pick } from './core.js';

const RADIUS = 0.28;      // do jogador
const KEEPER_R = 0.26;    // meia largura do dono, que também bloqueia
const FLAT = ['rug', 'doormat', 'sala_tapete'];
const WALL_ROT = { n: 0, o: QUARTER, l: -QUARTER };

export function createRooms(ctx) {
  const rooms = new Map(Object.entries(ROOMS).map(([id, def]) => [id, createRoom(ctx, id, def)]));
  // Na história, a prefeitura começa destruída: mesma construção (mesmo id), outra sala até a obra acabar.
  const ruina = ctx.historia?.ativa ? createRoom(ctx, 'townhall', SALAS_HISTORIA.townhall_ruina) : null;
  return {
    list: ruina ? [...rooms.values(), ruina] : [...rooms.values()],
    has: (id) => rooms.has(id),
    get: (id) => (ruina && id === 'townhall' && !ctx.historia.pronta('townhall') ? ruina : rooms.get(id)),
  };
}

function createRoom(ctx, id, def) {
  const { assets } = ctx;
  const { x: X, z: Z } = def.size;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2b1d1a');
  buildRoom(scene, assets.geo('bed').attributes.color?.itemSize ?? 3, X, Z, def.look);

  // ---------- móveis: tudo parado, em duas malhas (com e sem sombra) ----------
  const dummy = new THREE.Object3D();
  const placed = (geo, x, y, z, rot, tomba = 0, k = 1, ky = k) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rot, tomba);
    dummy.scale.set(k, ky, k);
    dummy.updateMatrix();
    return geo.clone().applyMatrix4(dummy.matrix);
  };
  const solid = [], flat = [], panes = [], colliders = [];
  for (const [model, x, z, turns = 0, w, d, k = 1] of def.props) {
    (FLAT.includes(model) ? flat : solid).push(placed(assets.geo(model), x, 0, z, turns * QUARTER, 0, k, 1));
    if (w) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  }
  for (const [model, x, y, z, turns, k] of def.enfeites ?? []) flat.push(placed(assets.geo(model), x, y, z, turns * QUARTER, 0, k));
  for (const [model, wall, along, y, tomba] of def.walls) {
    const at = wall === 'n' ? [along, y, -Z] : [wall === 'o' ? -X : X, y, along];
    flat.push(placed(assets.geo(model), ...at, WALL_ROT[wall], tomba));
    if (model === 'window') panes.push(placed(windowPane(assets.geo(model)), ...at, WALL_ROT[wall]));
  }
  addMerged(scene, [mergeGeometries(solid)], true);
  addMerged(scene, [mergeGeometries(flat)], false);
  const glass = new THREE.MeshBasicMaterial({ color: '#a9e0f5' });
  scene.add(new THREE.Mesh(mergeGeometries(panes), glass));
  const light = roomLight(ctx, scene, X, Z);
  const estragos = def.ruina ? createRuina(scene, def, assets.geo('bed').attributes.color?.itemSize ?? 3) : null;
  const cama = def.cama ? createCama(ctx, def) : null;

  // ---------- quem atende: está sempre no balcão (npc.js) ----------
  let keeper = null;
  function setKeeper(npc) {
    if (keeper === npc) return; // um colisor só, mesmo que ele vá e volte
    if (keeper) colliders.pop();
    keeper = npc;
    const { x, z } = def.keeper;
    colliders.push({ x0: x - KEEPER_R, x1: x + KEEPER_R, z0: z - KEEPER_R, z1: z + KEEPER_R });
  }

  const interactables = def.spots.map((s, i) => ({
    id: `ponto${i}`, x: s.x, z: s.z, r: 0.6, label: s.label,
    run: s.dorme ? cama.dorme : s.coleta ? () => ctx.ui.collection({ mayor: false }) : () => ctx.ui.toast(pick(s.say)),
  }));

  return {
    id, scene, size: { x: X, z: Z },
    bounds: { x0: -X + RADIUS, x1: X - RADIUS, z0: -Z + RADIUS, z1: Z - RADIUS },
    colliders,
    spawn: { x: 0, z: Z - 1.0, rot: Math.PI },
    exit: { x: 0, z: Z - 0.33, r: 0.6 },
    interactables,
    keeper: def.keeper, setKeeper,
    get staff() { return keeper; },
    update(dt) {
      light.update(glass);
      estragos?.update(dt, light.nightNow());
      cama?.update();
    },
  };
}

// ---------- cama de folhas ----------
/** Deita, escurece e acorda às 7h, como na cama de casa (interior.js). */
function createCama(ctx, { cama, levanta }) {
  let deitado = false;
  function segura() {
    const p = ctx.player;
    p.pos.set(cama.x, cama.y, cama.z);
    p.group.position.copy(p.pos);
    p.group.rotation.y = cama.rot;
  }
  function levantar() {
    if (!deitado) return;
    const p = ctx.player;
    deitado = false;
    p.rig.stop();
    p.locked = false;
    p.teleport(levanta.x, levanta.z, levanta.rot);
  }
  ctx.events.on('exit', levantar);
  async function dorme() {
    if (deitado || ctx.switching) return;
    if (ctx.historia?.parado) { ctx.ui.toast('Você acabou de acordar! Melhor falar com o prefeito.'); return; }
    deitado = true;
    try {
      const p = ctx.player;
      p.locked = true;
      p.teleport(cama.x, cama.z, cama.rot);
      segura();
      p.rig.play('sleep');
      await new Promise((ok) => setTimeout(ok, 900));
      await ctx.ui.fade(() => { ctx.systems.sleep(); levantar(); });
      ctx.ui.toast('Bom dia! Você acordou com cheirinho de folha.');
    } finally { levantar(); }
  }
  return { dorme, update() { if (deitado) segura(); } };
}

// ---------- prefeitura destruída: o que a enchente fez, tudo por código ----------
const WALLS = { n: 0, o: 1, l: 2 };
const cor = (hex) => new THREE.Color(hex);

/** Parede rachada, marca da água, poças, telhado aberto, sol, goteira e chaleira. update(dt, noite) anima. */
function createRuina(scene, { size: { x: X, z: Z }, look, ruina: R }, colorSize) {
  const walls = wallMaps(X, Z), PI = Math.PI;
  /** Mapa (ao longo, altura, para dentro) da parede; `ao longo` é x na do fundo e z nas dos lados, como em `walls`. */
  const naParede = (wall) => { const m = walls[WALLS[wall]][1], s = wall === 'o' ? -1 : 1; return (u, y, o) => m(u * s, y, o); };
  /** Um retângulo na parede, sempre com a frente para dentro da sala. */
  const chapa = (d, at, wall, a, b, y0, y1, o, color, k) => {
    const [e, f] = wall === 'o' ? [b, a] : [a, b];
    d.poly([at(e, y0, o), at(f, y0, o), at(f, y1, o), at(e, y1, o)], color, k);
  };

  const d = new Draft(colorSize), duro = []; // duro: caixas e tornos, com sombra
  const peca = (hex, g) => duro.push(paint(g, hex, colorSize));

  // ---- reboco caído: aparecem os tijolos, fiada por fiada
  R.tijolos.forEach(([wall, meio, y, larga, fiadas], q) => {
    const at = naParede(wall), h = 0.105, w = 0.23;
    for (let f = 0; f < fiadas; f++) {
      const bojo = Math.sin(((f + 0.8) / (fiadas + 0.6)) * PI), a = meio - (larga / 2) * bojo - hash(q, f, 81) * 0.1, b = meio + (larga / 2) * bojo + hash(q, f, 82) * 0.1;
      const y0 = y + f * h;
      chapa(d, at, wall, a - 0.045, b + 0.045, y0 - 0.035, y0 + h + 0.035, 0.058, cor('#fffaf0')); // borda do reboco
      for (let i = 0, u = a - (f % 2 ? w / 2 : 0); u < b; i++, u += w) {
        const c = cor(['#d98f6c', '#cf8262', '#e09c78', '#d48a70'][Math.floor(hash(q + i, f, 83) * 4)]);
        const u0 = Math.max(a, u + 0.008), u1 = Math.min(b, u + w - 0.008);
        if (u1 - u0 > 0.03) { chapa(d, at, wall, u0, u1, y0 + 0.008, y0 + h - 0.008, 0.07, c); }
      }
      chapa(d, at, wall, a, b, y0, y0 + h, 0.064, cor('#c9a78c'));
    }
  });

  // ---- papel de parede descolando: a parede lisa embaixo e a tira enrolada
  for (const [wall, u, y] of R.papel) {
    const at = naParede(wall), w = 0.15, tira = [[y, 0.02], [y - 0.1, 0.07], [y - 0.17, 0.15], [y - 0.19, 0.22], [y - 0.15, 0.26], [y - 0.1, 0.24]];
    chapa(d, at, wall, u - w, u + w, y, y + 0.55, 0.019, cor('#e6d5b4'));
    for (let i = 0; i + 1 < tira.length; i++) {
      const [ya, oa] = tira[i], [yb, ob] = tira[i + 1], [e, f] = wall === 'o' ? [u + w, u - w] : [u - w, u + w];
      const face = [at(e, yb, ob), at(f, yb, ob), at(f, ya, oa), at(e, ya, oa)];
      d.poly(face, cor('#fff6e0'), 1 - i * 0.03);
      d.poly(face.slice().reverse(), cor('#ecd9b0'));
    }
  }

  // ---- raminhos que entraram pelo telhado e descem pela parede
  R.ramos.forEach(([wall, u, len], q) => {
    const at = naParede(wall), lado = wall === 'o' ? -1 : 1, fio = (t) => [u + 0.09 * Math.sin(t * 5 + q * 2), 2.6 - len * t];
    const n = Math.round(len * 13);
    for (let i = 0; i < n; i++) {
      const [ua, ya] = fio(i / n), [ub, yb] = fio((i + 1) / n);
      chapa(d, at, wall, Math.min(ua, ub) - 0.006, Math.max(ua, ub) + 0.006, yb, ya, 0.075, cor('#6f9a4a'));
      const t = (i + 1) / n, tam = 0.13 * (1 - 0.35 * t) * (0.85 + hash(q, i, 84) * 0.3), c = cor(['#58a84f', '#6cb757', '#7cc65a'][Math.floor(hash(q, i, 85) * 3)]);
      const put = (x, y) => at(ub + x * lado, yb + y, 0.09 + 0.05 * hash(q, i, 86));
      petal(d, put, 0, 0, -PI / 2 + (i % 2 ? 1 : -1) * (0.75 + hash(q, i, 87) * 0.35), tam, tam * 0.32, c);
    }
  });

  // ---- tábuas pregadas nas janelas
  for (const [wall, u, y, gira] of R.tabuas) {
    const [x, , z] = naParede(wall)(u, y, 0.1), volta = wall === 'n' ? 0 : wall === 'o' ? PI / 2 : -PI / 2;
    const poe = (g) => g.rotateZ(gira).rotateY(volta).translate(x, y, z);
    peca(gira > 0 ? '#d9a870' : '#c8935c', poe(new THREE.BoxGeometry(1.12, 0.13, 0.03)));
    for (const s of [-1, 1]) peca('#8d93a0', poe(new THREE.SphereGeometry(0.018, 8, 5).translate(s * 0.48, 0, 0.018)));
  }

  // ---- o que sobrou do telhado: caibros quebrados e dois pedaços de telha azul nos cantos
  const CAI = -0.14; // cedeu um pouco para dentro
  const caibro = (x, len, k) => {
    const sobe = CAI, g = new THREE.BoxGeometry(0.1, 0.1, len, 1, 1, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > len / 2 - 0.01) p.setZ(i, p.getZ(i) + (p.getX(i) > 0 ? 0.09 : -0.05) + (p.getY(i) > 0 ? 0.07 : 0)); // ponta lascada
    g.computeVertexNormals();
    peca(k ? '#a8764a' : '#96653f', g.translate(0, 0, len / 2).rotateX(-sobe).translate(x, 2.66, -Z - 0.08));
  };
  [[-3.4, 0.95], [-2.75, 0.85], [-2.05, 0.62], [-1.3, 0.4], [-0.55, 0.26], [0.35, 0.34], [1.15, 0.3], [1.95, 0.55], [2.7, 0.8], [3.4, 0.9]].forEach(([x, len], i) => caibro(x, len, i % 2));
  const telhas = (x0, x1, dentro) => { // dentro: para que lado do telhado o buraco fica
    const w = 0.26;
    for (let f = 0; f < 4; f++) {
      const n = Math.round((x1 - x0) / w) - f - (f > 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const x = dentro > 0 ? x0 + w * (i + 0.5) : x1 - w * (i + 0.5), c = ['#5f86c0', '#5179b4', '#6d94cb'][Math.floor(hash(i, f, dentro + 88) * 3)];
        const g = new THREE.CylinderGeometry(w * 0.52, w * 0.56, 0.27, 9, 1, false, -PI / 2, PI).scale(1, 1, 0.55).rotateX(PI / 2 - PI);
        const solta = i === n - 1 ? (hash(f, i, 89) - 0.3) * 0.35 : 0; // a da beirada ficou torta
        peca(c, g.rotateY(solta).translate(0, 0.08, 0.13 + f * 0.22).rotateX(-CAI).translate(x, 2.68, -Z - 0.1));
      }
    }
  };
  telhas(-X - 0.1, -X + 1.35, 1);
  telhas(X - 1.15, X + 0.1, -1);

  // ---- tijolinhos onde o friso do alto caiu
  for (const [wall, falhas] of Object.entries(look.falhas)) for (const [a, b] of falhas) {
    const at = naParede(wall);
    for (let u = a + 0.1, i = 0; u < b - 0.05; u += 0.21, i++) {
      if (hash(i, a * 10, 96) < 0.25) continue;
      const [x, , z] = at(u, 0, -0.06 - 0.03 * hash(i, b * 10, 97)), longo = wall === 'n';
      peca(['#d98f6c', '#cf8262', '#e09c78'][i % 3], new THREE.BoxGeometry(longo ? 0.19 : 0.11, 0.09, longo ? 0.11 : 0.19).rotateY((hash(i, 3, 98) - 0.5) * 0.5).translate(x, 2.64, z));
    }
  }

  // ---- fogareiro de tijolos com a chaleira do prefeito
  const { x: cx, z: cz } = R.chaleira, torno = (pts, n = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
  for (const [a, k] of [[0.5, 0], [2.6, 1], [4.7, 0]]) peca(k ? '#cf8262' : '#d98f6c', new THREE.BoxGeometry(0.24, 0.12, 0.12).translate(0, 0.06, 0.17).rotateY(a).translate(cx, 0, cz));
  peca('#5a4038', new THREE.CylinderGeometry(0.15, 0.17, 0.03, 12).translate(cx, 0.015, cz));
  for (const a of [0.2, 1.4]) peca('#9a6b45', new THREE.CylinderGeometry(0.022, 0.026, 0.3, 7).rotateZ(PI / 2 - 0.12).rotateY(a).translate(cx, 0.055, cz));
  peca('#6fa3a8', torno([[0, 0], [0.12, 0], [0.15, 0.03], [0.158, 0.08], [0.135, 0.15], [0.085, 0.19], [0.08, 0.2]]).translate(cx, 0.125, cz));
  peca('#8dbfc2', torno([[0.088, 0], [0.08, 0.018], [0.04, 0.04], [0, 0.046]]).translate(cx, 0.32, cz));
  peca('#ffcf5a', new THREE.SphereGeometry(0.022, 10, 7).translate(cx, 0.382, cz));
  peca('#6fa3a8', new THREE.CylinderGeometry(0.018, 0.036, 0.16, 9).rotateZ(-0.85).translate(cx + 0.19, 0.255, cz));
  peca('#8a5a3a', new THREE.TorusGeometry(0.115, 0.013, 7, 16, PI).translate(cx, 0.33, cz));

  const fino = d.geometry(), pecas = mergeGeometries([fino, ...duro].map((g) => (g.index ? g.toNonIndexed() : g)));
  addMerged(scene, [pecas], true);

  // ---- véus: marca da água na parede e poças
  const v = new Draft(4), sombra = '#6b8a8c';
  walls.forEach(([L, at], w) => {
    const n = Math.round(L * 7), onda = (i) => R.agua + 0.035 * Math.sin(i * 0.9 + w * 2) + 0.03 * Math.sin(i * 0.37 + w) - (hash(i, w, 91) > 0.8 ? 0.05 : 0);
    const U = (i) => -L + (2 * L * i) / n, faixa = (i, a, b, ca, cb) => v.poly([at(U(i), onda(i) + a, 0.066), at(U(i + 1), onda(i + 1) + a, 0.066), at(U(i + 1), onda(i + 1) + b, 0.066), at(U(i), onda(i) + b, 0.066)], [ca, ca, cb, cb]);
    for (let i = 0; i < n; i++) {
      v.poly([at(U(i), 0.01, 0.066), at(U(i + 1), 0.01, 0.066), at(U(i + 1), onda(i + 1) - 0.12, 0.066), at(U(i), onda(i) - 0.12, 0.066)], [veil(sombra, 0.34), veil(sombra, 0.34), veil(sombra, 0.2), veil(sombra, 0.2)]);
      faixa(i, -0.12, 0, veil(sombra, 0.2), veil(sombra, 0.3));
      faixa(i, 0, 0.022, veil('#54767c', 0.62), veil('#54767c', 0.5));
      faixa(i, -0.2, -0.188, veil('#54767c', 0.28), veil('#54767c', 0.28));
    }
  });
  for (const [px, pz, r, s] of R.pocas) {
    const n = 26, raio = (a) => r * (1 + 0.16 * Math.sin(2 * a + s) + 0.09 * Math.sin(3 * a + 2 * s) + 0.05 * Math.sin(5 * a + s));
    const em = (k, i, y) => { const a = -(i / n) * PI * 2, q = raio(a) * k; return [px + Math.cos(a) * q, y, pz + Math.sin(a) * q * 0.68]; };
    const fundo = veil('#4fb9cf', 0.78), claro = veil('#86dbe6', 0.78), borda = veil('#e2fbf8', 0.75);
    for (let i = 0; i < n; i++) {
      v.poly([[px, 0.012, pz], em(0.6, i, 0.012), em(0.6, i + 1, 0.012)], [fundo, fundo, fundo]);
      v.poly([em(0.6, i, 0.012), em(0.92, i, 0.012), em(0.92, i + 1, 0.012), em(0.6, i + 1, 0.012)], [fundo, claro, claro, fundo]);
      v.poly([em(0.92, i, 0.012), em(1, i, 0.012), em(1, i + 1, 0.012), em(0.92, i + 1, 0.012)], borda);
    }
    for (const [bx, bz, br] of [[-0.3, -0.2, 0.2], [0.05, -0.32, 0.09]]) v.poly(Array.from({ length: 12 }, (_, i) => [px + r * (bx + br * 1.6 * Math.cos((-i / 6) * PI)), 0.014, pz + r * (bz + br * 0.55 * Math.sin((-i / 6) * PI))]), veil('#ffffff', 0.5));
  }
  const molhado = new THREE.Mesh(v.geometry(), veilMaterial(false)); // sem luz própria: escurece com a noite em update
  scene.add(molhado);

  // ---- o sol pelo buraco do telhado: mancha no chão, feixe e poeirinha dourada
  const { sol } = R, luz = new Draft(4), ouro = (a) => veil('#ffdc92', a), nada = ouro(0);
  const beira = (k, i) => { const a = -(i / 22) * PI * 2, q = sol.r * k * (1 + 0.13 * Math.sin(3 * a + 1) + 0.1 * Math.sin(5 * a)); return [sol.x + Math.cos(a) * q, 0.05, sol.z + Math.sin(a) * q * 0.72]; };
  for (let i = 0; i < 22; i++) {
    luz.poly([[sol.x, 0.05, sol.z], beira(0.82, i), beira(0.82, i + 1)], ouro(0.36));
    luz.poly([beira(0.82, i), beira(1.05, i), beira(1.05, i + 1), beira(0.82, i + 1)], [ouro(0.36), nada, nada, ouro(0.36)]);
  }
  const topo = { x: sol.x - 1.5, y: 3.6, z: sol.z - 1.1 }, pe = sol.z + sol.r * 0.5;
  const feixe = (a, b, forte) => { // a..b: de -1 a 1 na largura do feixe; as beiradas somem
    const m = (a + b) / 2, em = (t, h) => [sol.x + t * sol.r + (topo.x + t * 0.5 - sol.x - t * sol.r) * h, 0.06 + (topo.y - 0.06) * h, pe + (topo.z - pe) * h];
    for (const [h0, h1, f0, f1] of [[0, 0.16, 0, 0.6], [0.16, 0.62, 0.6, 1], [0.62, 0.84, 1, 0]]) { // some no chão e antes de passar do alto da parede
      luz.poly([em(a, h0), em(m, h0), em(m, h1), em(a, h1)], [nada, ouro(forte * f0), ouro(forte * f1), nada]);
      luz.poly([em(m, h0), em(b, h0), em(b, h1), em(m, h1)], [ouro(forte * f0), nada, nada, ouro(forte * f1)]);
    }
  };
  feixe(-1.05, 1.05, 0.2);
  feixe(-0.8, -0.1, 0.14);
  feixe(0.05, 0.75, 0.16);
  const raios = new THREE.Mesh(luz.geometry(), veilMaterial(true));
  raios.material.side = THREE.DoubleSide;
  raios.renderOrder = 3;
  scene.add(raios);
  const DIA = cor('#ffffff'), LUA = cor('#8fa6e8'), ESCURO = cor('#7b86ad'), GOTA = cor('#8fe0ea');
  const foco = new THREE.SpotLight('#ffe0a0', 0, 9, 0.3, 0.7, 1);
  foco.position.set(topo.x, topo.y + 0.6, topo.z);
  foco.target.position.set(sol.x, 0.3, sol.z);
  scene.add(foco, foco.target);

  const GRAOS = 26, po = new THREE.BufferGeometry(), onde = new Float32Array(GRAOS * 3);
  po.setAttribute('position', new THREE.BufferAttribute(onde, 3));
  const poeira = new THREE.Points(po, new THREE.PointsMaterial({ color: '#ffe9b0', size: 0.035, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  poeira.frustumCulled = false;
  poeira.renderOrder = 4;
  scene.add(poeira);

  // ---- goteira: a gota cai, a água do balde faz um anel
  const agua = new THREE.MeshBasicMaterial({ color: '#8fe0ea' });
  const gota = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8).scale(0.8, 1.35, 0.8), agua);
  const anel = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#f2ffff', transparent: true, depthWrite: false }));
  gota.position.set(R.goteira.x, 3, R.goteira.z);
  anel.position.set(R.goteira.x, R.goteira.y + 0.012, R.goteira.z);
  scene.add(gota, anel);

  // ---- brasa e fumacinha da chaleira
  const brasa = new THREE.PointLight('#ff9d4d', 0, 9, 1.4);
  brasa.position.set(cx - 0.1, 0.75, cz + 0.45);
  const carvao = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 6).scale(1, 0.45, 1).translate(cx, 0.05, cz + 0.02), new THREE.MeshBasicMaterial({ color: '#ff8b3d' }));
  scene.add(brasa, carvao);
  const nuvem = new Draft(4), bolha = (k, i) => [Math.cos((i / 8) * PI) * 0.12 * k, Math.sin((i / 8) * PI) * 0.12 * k, 0], cheio = veil('#ffffff', 1), fim = veil('#ffffff', 0);
  for (let i = 0; i < 16; i++) {
    nuvem.poly([[0, 0, 0], bolha(0.45, i), bolha(0.45, i + 1)], cheio);
    nuvem.poly([bolha(0.45, i), bolha(1, i), bolha(1, i + 1), bolha(0.45, i + 1)], [cheio, fim, fim, cheio]);
  }
  const bola = nuvem.geometry().rotateX(-0.73);
  const fumaca = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(bola, veilMaterial(false));
    m.renderOrder = 4;
    scene.add(m);
    return m;
  });

  const QUEDA = 2.4; // s entre uma gota e outra
  let t = 0;
  return {
    update(dt, noite) {
      t += dt;
      const dia = 1 - noite, pisca = 1 + 0.06 * Math.sin(t * 7) + 0.05 * Math.sin(t * 11.3);
      raios.material.color.lerpColors(DIA, LUA, noite);
      raios.material.opacity = (0.35 + 0.65 * dia) * (1 + 0.06 * Math.sin(t * 0.8));
      molhado.material.color.lerpColors(DIA, ESCURO, noite);
      agua.color.copy(GOTA).multiply(molhado.material.color);
      foco.color.set(noite > 0.5 ? '#a9b9f2' : '#ffe0a0');
      foco.intensity = 3 + 6 * dia;
      brasa.intensity = (0.8 + 5.2 * noite) * pisca;
      carvao.material.color.setRGB(1, 0.42 + 0.1 * pisca, 0.16);
      for (let i = 0; i < GRAOS; i++) {
        const k = (hash(i, 1, 95) + t * (0.02 + 0.015 * hash(i, 2, 95))) % 1, u = (hash(i, 3, 95) - 0.5) * 1.5, y = 3 * (1 - k), h = y / topo.y;
        onde[i * 3] = sol.x + (topo.x - sol.x) * h + u * sol.r * (1 - 0.5 * h) + 0.06 * Math.sin(t * 0.7 + i);
        onde[i * 3 + 1] = y;
        onde[i * 3 + 2] = sol.z + (topo.z - sol.z) * h + (hash(i, 4, 95) - 0.5) * 0.7;
      }
      po.attributes.position.needsUpdate = true;
      poeira.material.opacity = 0.75 * dia + 0.2;
      const q = t % QUEDA, cai = 2.9 - 4.9 * q * q; // gravidade de verdade
      gota.visible = cai > R.goteira.y;
      gota.position.y = cai;
      const bate = Math.sqrt((2.9 - R.goteira.y) / 4.9), e = (q - bate) / 0.7;
      anel.visible = e > 0 && e < 1;
      if (anel.visible) { anel.scale.setScalar(0.03 + 0.12 * e); anel.material.opacity = 0.9 * (1 - e); }
      fumaca.forEach((m, i) => {
        const k = (t * 0.28 + i / fumaca.length) % 1;
        m.position.set(cx + 0.26 + 0.08 * Math.sin(k * 6 + i) + k * 0.1, 0.36 + k * 1.15, cz + 0.02);
        m.scale.setScalar(0.45 + k * 1.3);
        m.material.opacity = 0.6 * Math.min(1, k * 6) * (1 - k);
      });
    },
  };
}
