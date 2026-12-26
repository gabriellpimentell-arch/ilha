// Interior da casa: sala única de quem cuida da ilha (leitura, plantas, rádio e visita para o lanche).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from './material.js';
import { clamp, damp, hash, pick } from './core.js';

const PI = Math.PI;
const X = 3, Z = 2.5, WALL_H = 2.6, RADIUS = 0.28;

// Móveis na posição inicial: centro (x,z), giro (rotation.y) e, se bloqueia, a pegada JÁ GIRADA (w em x, d em z).
// Com `id` o jogador pode mover (giro de 90 em 90 graus); `tapete` = largura de quem fica por baixo dos outros.
const FURNITURE = [
  { id: 'wardrobe', model: 'wardrobe', x: -2.43, z: -2.18, rot: 0, w: 1.0, d: 0.55 },
  { id: 'tv', model: 'tvstand', x: -0.2, z: -2.22, rot: 0, w: 1.0, d: 0.46 },
  { id: 'sofa', model: 'sofa', x: -0.2, z: -0.5, rot: PI, w: 1.5, d: 0.7 },
  { id: 'stove', model: 'stove', x: 1.9, z: -2.15, rot: 0, w: 0.68, d: 0.6 },
  { id: 'fridge', model: 'fridge', x: 2.62, z: -2.15, rot: 0, w: 0.64, d: 0.6 },
  { id: 'shelf', model: 'shelf', x: -2.77, z: -0.35, rot: PI / 2, w: 0.35, d: 1.0 },
  { id: 'bed', model: 'bed', x: -2.0, z: 1.75, rot: PI / 2, w: 1.9, d: 1.1 },
  { id: 'table', model: 'table', x: 2.45, z: 0.5, rot: 0, w: 0.9, d: 0.9 },
  { id: 'chair1', model: 'chair', x: 2.45, z: -0.2, rot: 0, w: 0.46, d: 0.46 },
  { id: 'chair2', model: 'chair', x: 2.45, z: 1.2, rot: PI, w: 0.46, d: 0.46 },
  { id: 'plant1', model: 'plantpot', x: 0.95, z: -2.2, rot: 0, w: 0.46, d: 0.46 },
  { id: 'plant2', model: 'plantpot', x: 2.68, z: 2.15, rot: 0, w: 0.46, d: 0.46 },
  { id: 'rug', model: 'rug', x: -0.2, z: -1.1, rot: 0, tapete: 1.8 },
  { model: 'doormat', x: 0, z: 2.17, rot: 0 },
  { model: 'picture', x: -1.4, y: 1.65, z: -Z, rot: 0 },
  { model: 'picture', x: -X, y: 1.9, z: -0.35, rot: PI / 2 },
  { model: 'window', x: -0.2, y: 1.75, z: -Z, rot: 0 },
  { model: 'window', x: -X, y: 1.6, z: 1.55, rot: PI / 2 },
  { model: 'window', x: X, y: 1.6, z: 0.5, rot: -PI / 2 },
];
const VALANCE = 'sala_bando_coral'; // bandô das janelas da casa (lojas.glb)
const LAMP = { x: -2.74, z: 0.68, w: 0.4, d: 0.4 };
// Posição inicial de quem vai em cima de outro móvel: a TV no rack, o rádio na mesa.
const TV = { x: -0.2, z: -2.22 };
const RADIO = { x: 2.5, z: 0.5, rot: -0.5 };

const NAMES = {
  wardrobe: 'Guarda-roupa', tv: 'TV', sofa: 'Sofá', stove: 'Fogão', fridge: 'Geladeira', shelf: 'Estante', bed: 'Cama', table: 'Mesa',
  chair1: 'Cadeira', chair2: 'Cadeira', plant1: 'Vaso', plant2: 'Vaso', rug: 'Tapete', lamp: 'Luminária',
};

// Alturas dos móveis para o corpo de ~1,3 m; as mesmas de blender/moveis.py (ASSENTO, CAMA, MESA, RACK).
const SEAT_Y = 0.34, BED_Y = 0.43, TABLE_Y = 0.55, STAND_Y = 0.4;
// Poses no referencial do móvel (frente = +z): altura e avanço dos pés.
const SOFA_SEAT = { y: SEAT_Y - 0.005, z: 0.05 }, CHAIR_SEAT = { y: SEAT_Y - 0.007, z: 0.03 };
// Origem (pés) perto do pé da cama: deitado de costas, a cabeça cai no travesseiro.
const BED_POSE = { y: BED_Y + 0.02, z: 0.45 };

const SPAWN = { x: 0, z: 1.45, rot: PI }, MAT_SPOT = { x: 0, z: 2.17 };

// ---------- regras da arrumação ----------
const LIMIT_X = X - 0.04, LIMIT_Z = Z - 0.04;              // até o rodapé
const DOOR = { x0: -0.45, x1: 0.45, z0: 1.15, z1: Z };     // entrada sempre livre
const MAT = { x0: -0.4, x1: 0.4, z0: 1.92, z1: 2.42 };     // capacho
const EPS = 0.005;
// Grade fina (0,1 m) dos lugares onde o centro do jogador cabe.
const STEP = 0.1, NX = 55, NZ = 45, GX = -2.7, GZ = -2.2, SAFE = RADIUS + 0.005;
const START = 37 * NX + 27; // (0; 1,5): logo depois da porta
const WHY = {
  other: 'Já tem outro móvel aí.',
  door: 'Deixe a entrada livre.',
  bed: 'Assim não dá para chegar à cama.',
  wardrobe: 'Assim não dá para chegar ao guarda-roupa.',
};
// Lados do móvel (frente = +z) na ordem de preferência; `along` desliza o ponto pela lateral.
const FRONT = [0, 1], BACK = [0, -1], LEFT = [-1, 0], RIGHT = [1, 0];
const SIDES = {
  front: { order: [FRONT, LEFT, RIGHT, BACK], along: 0 },
  back: { order: [BACK, RIGHT, LEFT, FRONT], along: 0 },
  bed: { order: [RIGHT, LEFT, FRONT, BACK], along: 0.4 },
  table: { order: [LEFT, RIGHT, FRONT, BACK], along: 0 },
  lamp: { order: [RIGHT, FRONT, LEFT, BACK], along: 0 },
  chair: { order: [FRONT, LEFT, RIGHT, BACK], along: 0 },
};
// Vizinhança testada quando o giro não cabe no lugar: do mais perto ao mais longe.
const NUDGES = [];
for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) NUDGES.push([i * STEP, k * STEP]);
NUDGES.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

const round = (v) => Math.round(v * 1000) / 1000;
const snap = (v) => Math.round(v / STEP) * STEP;
const quarter = (rot) => ((Math.round(rot / (PI / 2)) % 4) + 4) % 4;
const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1];
const hits = (a, b) => a.x0 < b.x1 - EPS && a.x1 > b.x0 + EPS && a.z0 < b.z1 - EPS && a.z1 > b.z0 + EPS;

// Cor do céu visto pela janela: [hora, cor].
const SKY = [[0, '#27335f'], [5, '#27335f'], [6.5, '#ffcf9e'], [8.5, '#a9e0f5'], [16, '#a9e0f5'], [18, '#ffc08a'], [20, '#27335f'], [24, '#27335f']]
  .map(([h, c]) => [h, new THREE.Color(c)]);

const LINES = {
  fridge: [
    'Três frutas, meio queijo e um bilhete: "comprar mais queijo".',
    'A luz da geladeira acendeu. Você também se sentiu mais iluminado.',
    'Tem um pote sem nome aqui. Melhor continuar sem conhecer.',
  ],
  stove: [
    'A sopa está quase pronta. Está quase pronta desde terça.',
    'Você mexeu a panela com cara de quem entende do assunto.',
    'Cheirinho bom! Ou é a sopa, ou é o pano de prato.',
  ],
  shelf: [
    '"Como conversar com plantas, volume 2". O volume 1 era só ouvir.',
    'Um livro sobre conchas, com areia entre as páginas.',
    '"Ilhas pequenas, sonecas grandes". Um clássico.',
  ],
};

export function createInterior(ctx) {
  const { assets } = ctx;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2b1d1a');

  // O GLB pode trazer cor RGB ou RGBA; a sala usa o mesmo formato para não trocar de shader.
  const colorSize = assets.geo('bed').attributes.color?.itemSize ?? 3;
  buildRoom(scene, colorSize, X, Z);

  // ---------- móveis ----------
  // Quadros, janelas e capacho ficam fixos, numa malha só.
  const dummy = new THREE.Object3D();
  const flats = [], panes = [];
  for (const f of FURNITURE) {
    if (f.id) continue;
    dummy.position.set(f.x, f.y ?? 0, f.z);
    dummy.rotation.set(0, f.rot, 0);
    dummy.updateMatrix();
    flats.push(assets.geo(f.model).clone().applyMatrix4(dummy.matrix));
    if (f.model !== 'window') continue;
    panes.push(windowPane().applyMatrix4(dummy.matrix));
    if (assets.has?.(VALANCE)) flats.push(assets.geo(VALANCE).clone().applyMatrix4(dummy.matrix));
  }
  addMerged(scene, flats, false);

  const glassMat = new THREE.MeshBasicMaterial({ color: '#a9e0f5' });
  scene.add(new THREE.Mesh(mergeGeometries(panes), glassMat));

  const boxOf = (name) => {
    const g = assets.geo(name);
    if (!g.boundingBox) g.computeBoundingBox();
    return g.boundingBox;
  };
  const topOf = (name) => boxOf(name).max.y;

  // Cada móvel de chão é um grupo próprio. x, z e k (quartos de volta) mudam na edição; `kept` é o que vale.
  const items = [...FURNITURE.filter((f) => f.id), { id: 'lamp', model: 'floorlamp', rot: 0, ...LAMP }].map((f) => {
    const k = quarter(f.rot), w = f.w ?? f.tapete, d = f.d ?? f.tapete;
    return {
      id: f.id, solid: !!f.w, x: f.x, z: f.z, k,
      home: { x: f.x, z: f.z, k }, kept: { x: f.x, z: f.z, k },
      lw: k % 2 ? d : w, ld: k % 2 ? w : d, // medidas sem giro
      height: topOf(f.model), rect: { x0: 0, z0: 0, x1: 0, z1: 0 }, group: new THREE.Group(), model: f.model,
    };
  });
  const byId = Object.fromEntries(items.map((it) => [it.id, it]));
  const solids = items.filter((it) => it.solid);
  const lampItem = byId.lamp;
  for (const it of items) {
    scene.add(it.group);
    if (it !== lampItem && it !== byId.tv) addMerged(it.group, [assets.geo(it.model)], it.solid);
    if (it.solid) it.group.add(contactShadow(it.lw, it.ld));
  }

  // ---------- TV (vai junto com o rack) ----------
  const tvAt = [TV.x - byId.tv.home.x, STAND_Y, TV.z - byId.tv.home.z];
  addMerged(byId.tv.group, [assets.geo('tvstand'), assets.geo('tv').clone().translate(...tvAt)], true);
  byId.tv.height = STAND_Y + topOf('tv');
  const screen = createScreen(assets.make('tv'));
  screen.mesh.position.add(dummy.position.set(...tvAt));
  byId.tv.group.add(screen.mesh);

  // ---------- rádio (vai junto com a mesa) ----------
  const radio = new THREE.Group();
  addMerged(radio, [assets.geo('radio')], false);
  radio.position.set(RADIO.x - byId.table.home.x, TABLE_Y, RADIO.z - byId.table.home.z);
  radio.rotation.y = RADIO.rot;
  byId.table.group.add(radio);
  let radioOn = false, radioWait = 0; // ligado, repete o trechinho a cada 10 s

  // ---------- luminária ----------
  const lamp = assets.make('floorlamp');
  lampItem.group.add(lamp);
  lamp.updateMatrixWorld(true);
  const bulb = lamp.userData.parts.bulb;
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const BULB_OFF = new THREE.Color('#d8c6a4'), BULB_ON = new THREE.Color('#ffe3a3');
  const lampLight = new THREE.PointLight('#ffbf73', 0, 7, 1.6);
  lampLight.position.y = 1.5; // x e z seguem a luminária (place)
  if (bulb) {
    bulb.traverse((o) => { if (o.isMesh) { o.material = bulbMat; o.castShadow = false; } });
    lampLight.position.y = new THREE.Box3().setFromObject(bulb).getCenter(new THREE.Vector3()).y;
  }
  scene.add(lampLight);
  const lampHalo = halo(0.75);
  lampHalo.position.y = lampLight.position.y;
  lampItem.group.add(lampHalo);
  let lampChoice = null; // null = automático (acende à noite)
  let lampGlow = 0;
  ctx.events.on('hour', ({ hour }) => { if (hour === 6 || hour === 18) lampChoice = null; });

  // ---------- lugar dos móveis ----------
  /** Põe o móvel em (x,z) com k quartos de volta, sempre dentro da sala. */
  function place(it, x, z, k) {
    it.k = k;
    const w = k % 2 ? it.ld : it.lw, d = k % 2 ? it.lw : it.ld;
    it.x = round(clamp(x, -LIMIT_X + w / 2, LIMIT_X - w / 2));
    it.z = round(clamp(z, -LIMIT_Z + d / 2, LIMIT_Z - d / 2));
    const r = it.rect;
    r.x0 = it.x - w / 2; r.x1 = it.x + w / 2; r.z0 = it.z - d / 2; r.z1 = it.z + d / 2;
    it.group.position.set(it.x, 0, it.z);
    it.group.rotation.y = k * PI / 2;
    if (it === lampItem) { // o halo olha sempre para a câmera (sul, do alto); a luz fica um pouco para dentro da sala, longe da parede
      lampHalo.rotation.set(0, -it.group.rotation.y, 0);
      const far = Math.hypot(it.x, it.z) || 1, pull = Math.min(0.35, far) / far;
      lampLight.position.x = it.x * (1 - pull);
      lampLight.position.z = it.z * (1 - pull);
    }
  }
  const same = (a, b) => a.x === b.x && a.z === b.z && a.k === b.k;
  /** Ponto do referencial do móvel → sala. */
  const toRoomX = (it, x, z) => it.x + x * COS[it.k] + z * SIN[it.k];
  const toRoomZ = (it, x, z) => it.z - x * SIN[it.k] + z * COS[it.k];

  const reached = new Uint8Array(NX * NZ); // 0 livre, 1 alcançado, 2 ocupado
  const queue = new Int32Array(NX * NZ);
  const nodeX = (n) => round(GX + (n % NX) * STEP), nodeZ = (n) => round(GZ + Math.floor(n / NX) * STEP);
  const nodeAt = (x, z) => {
    const i = Math.round((x - GX) / STEP), j = Math.round((z - GZ) / STEP);
    return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i;
  };
  /** Marca em `reached` tudo o que o jogador alcança a pé desde a porta. */
  function explore() {
    reached.fill(0);
    for (const { rect: r } of solids) {
      const i0 = Math.max(0, Math.floor((r.x0 - SAFE - GX) / STEP)), i1 = Math.min(NX - 1, Math.ceil((r.x1 + SAFE - GX) / STEP));
      const j0 = Math.max(0, Math.floor((r.z0 - SAFE - GZ) / STEP)), j1 = Math.min(NZ - 1, Math.ceil((r.z1 + SAFE - GZ) / STEP));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = GX + i * STEP, z = GZ + j * STEP;
        if (Math.hypot(x - clamp(x, r.x0, r.x1), z - clamp(z, r.z0, r.z1)) < SAFE) reached[j * NX + i] = 2;
      }
    }
    if (reached[START]) return;
    let head = 0, tail = 0;
    const visit = (n) => { if (!reached[n]) { reached[n] = 1; queue[tail++] = n; } };
    visit(START);
    while (head < tail) {
      const n = queue[head++], i = n % NX;
      if (i > 0) visit(n - 1);
      if (i < NX - 1) visit(n + 1);
      if (n >= NX) visit(n - NX);
      if (n < NX * (NZ - 1)) visit(n + NX);
    }
  }

  /** Lugar alcançável ao lado do móvel, no lado preferido que estiver livre (null se todos tapados). Usa `reached`. */
  function sidePoint(it, { order, along }) {
    for (const [sx, sz] of order) {
      const out = (sx ? it.lw : it.ld) / 2 + 0.36, half = (sx ? it.ld : it.lw) / 2;
      const base = sx ? along : 0;
      for (let i = 0; i <= 20; i++) { // 0, +0,1, -0,1, +0,2...
        const t = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * STEP;
        if (Math.abs(t) > half) continue;
        const lx = sx ? sx * out : t, lz = sz ? sz * out : t;
        const n = nodeAt(toRoomX(it, lx, lz), toRoomZ(it, lx, lz));
        if (n >= 0 && reached[n] === 1) return { x: nodeX(n), z: nodeZ(n) };
      }
    }
    return null;
  }

  /** Motivo de o móvel não poder ficar onde está, ou null se pode. */
  function problem(it) {
    if (!it.solid) return hits(it.rect, MAT) ? WHY.door : null;
    if (hits(it.rect, DOOR)) return WHY.door;
    for (const o of solids) if (o !== it && hits(it.rect, o.rect)) return WHY.other;
    return blockedPath();
  }
  function blockedPath() {
    explore();
    if (!sidePoint(byId.bed, SIDES.bed)) return WHY.bed;
    return sidePoint(byId.wardrobe, SIDES.front) ? null : WHY.wardrobe;
  }

  /** Aplica a arrumação salva; o que for inválido volta ao lugar de fábrica. */
  function loadRoom() {
    const saved = ctx.state.room;
    const room = {};
    const goHome = (it) => { place(it, it.home.x, it.home.z, it.home.k); delete room[it.id]; };
    for (const it of items) {
      goHome(it);
      const r = saved && typeof saved === 'object' && Object.hasOwn(saved, it.id) ? saved[it.id] : null;
      if (!r || ![r.x, r.z, r.rot].every(Number.isFinite)) continue;
      place(it, r.x, r.z, quarter(r.rot));
      room[it.id] = { x: it.x, z: it.z, rot: it.k * PI / 2 };
      const moved = Math.abs(it.x - r.x) > EPS || Math.abs(it.z - r.z) > EPS; // estava fora da sala
      if (moved || hits(it.rect, it.solid ? DOOR : MAT)) goHome(it);
    }
    // Dois no mesmo lugar: quem saiu do lugar de fábrica volta, até não sobrar conflito.
    for (let again = true; again;) {
      again = false;
      for (const a of solids) for (const b of solids) {
        if (a === b || !room[a.id] || !hits(a.rect, b.rect)) continue;
        goHome(a);
        again = true;
      }
    }
    if (blockedPath()) for (const it of solids) goHome(it);
    for (const it of items) it.kept = { x: it.x, z: it.z, k: it.k };
    ctx.state.room = room;
  }
  loadRoom();

  const light = roomLight(ctx, scene, X, Z);
  const { nightNow } = light;

  // ---------- sentar e dormir ----------
  let pose = null;      // { x,y,z,rot } enquanto o jogador está sobre um móvel
  let poseTime = 0;
  let seated = null;    // ponto para onde volta ao levantar
  let sleeping = false;

  function holdPose() {
    const p = ctx.player;
    p.pos.set(pose.x, pose.y, pose.z);
    p.group.position.set(pose.x, pose.y, pose.z);
    p.group.rotation.y = pose.rot;
  }
  function enterPose(where, action) {
    const p = ctx.player;
    p.locked = true;
    p.teleport(where.x, where.z, where.rot);
    pose = where;
    poseTime = 0;
    holdPose();
    p.rig.play(action);
  }
  function leavePose(point, rot) {
    const p = ctx.player;
    pose = null;
    seated = null;
    // O contrato não tem stop(): sem ele, uma ação curta substitui a pose parada.
    if (p.rig.stop) p.rig.stop(); else p.rig.play('happy');
    p.locked = false;
    if (point) p.teleport(point.x, point.z, rot);
  }
  const poseOn = (it, p) => ({ x: toRoomX(it, 0, p.z), y: p.y, z: toRoomZ(it, 0, p.z), rot: it.k * PI / 2 });
  function sit(it, seat, point) {
    if (seated) { standUp(); return; }
    if (sleeping || edit.active) return;
    seated = { x: point.x, z: point.z, rot: it.k * PI / 2, point };
    enterPose(poseOn(it, seat), 'sit');
    // Sentado, "Levantar" ganha de qualquer outro ponto por perto.
    point.x = pose.x;
    point.z = pose.z;
  }
  function standUp() {
    const s = seated;
    s.point.x = s.x;
    s.point.z = s.z;
    leavePose(s, s.rot);
  }
  ctx.events.on('exit', () => {
    edit.stop();
    if (seated) { seated.point.x = seated.x; seated.point.z = seated.z; }
    if (pose) leavePose(null);
  });

  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function sleep() {
    if (sleeping || seated || edit.active) return;
    sleeping = true;
    try {
      enterPose(poseOn(byId.bed, BED_POSE), 'sleep');
      await wait(900);
      await ctx.ui.fade(() => {
        ctx.systems.sleep();
        lampChoice = null;
        leavePose(spots.bed, 0);
      });
      ctx.ui.toast('Bom dia! Você dormiu feito pedra.');
    } finally {
      if (pose) leavePose(spots.bed, 0);
      sleeping = false;
    }
  }

  // ---------- pontos de interação ----------
  const say = (key) => () => ctx.ui.toast(pick(LINES[key]));
  const lampIsOn = () => lampChoice ?? nightNow() > 0.5;
  const sitLabel = () => (seated ? 'Levantar' : 'Sentar');

  // x e z são calculados por refresh() a partir do lugar atual do móvel `of`, no lado `side`.
  const interactables = [
    { id: 'bed', of: 'bed', side: 'bed', r: 0.7, label: 'Dormir', run: sleep },
    {
      id: 'tv', of: 'tv', side: 'front', r: 0.6,
      get label() { return screen.channel < 0 ? 'Ligar a TV' : screen.channel < 3 ? 'Trocar de canal' : 'Desligar a TV'; },
      run() { screen.next(); ctx.audio.play(screen.channel < 0 ? 'ui_close' : 'tv'); },
    },
    { id: 'sofa', of: 'sofa', side: 'front', r: 0.65, get label() { return sitLabel(); }, run() { sit(byId.sofa, SOFA_SEAT, this); } },
    { id: 'sofa_tras', of: 'sofa', side: 'back', r: 0.6, get label() { return sitLabel(); }, run() { sit(byId.sofa, SOFA_SEAT, this); } },
    {
      id: 'radio', of: 'table', side: 'table', r: 0.65,
      get label() { return radioOn ? 'Desligar o rádio' : 'Ligar o rádio'; },
      run() { radioOn = !radioOn; radioWait = 10; ctx.audio.play(radioOn ? 'radio' : 'ui_close'); },
    },
    {
      id: 'lamp', of: 'lamp', side: 'lamp', r: 0.5,
      get label() { return lampIsOn() ? 'Apagar a luz' : 'Acender a luz'; },
      run() { lampChoice = !lampIsOn(); ctx.audio.play('ui_select'); },
    },
    { id: 'stove', of: 'stove', side: 'front', r: 0.6, label: 'Ver a panela', run: say('stove') },
    { id: 'fridge', of: 'fridge', side: 'front', r: 0.6, label: 'Abrir a geladeira', run: say('fridge') },
    { id: 'wardrobe', of: 'wardrobe', side: 'front', r: 0.6, label: 'Trocar de roupa', run: () => ctx.ui.wardrobe({ ...spots.mirror }) },
    { id: 'shelf', of: 'shelf', side: 'front', r: 0.6, label: 'Olhar os livros', run: say('shelf') },
    { id: 'chair1', of: 'chair1', side: 'chair', r: 0.45, get label() { return sitLabel(); }, run() { sit(byId.chair1, CHAIR_SEAT, this); } },
    { id: 'chair2', of: 'chair2', side: 'chair', r: 0.45, get label() { return sitLabel(); }, run() { sit(byId.chair2, CHAIR_SEAT, this); } },
  ];
  const spots = { bed: { x: 0, z: 0 }, mirror: { x: 0, z: 0 } }; // onde acorda e onde troca de roupa
  const colliders = solids.map((it) => ({ ...it.rect })); // sempre o MESMO array: player.js lê a todo momento

  /** Refaz colisores e pontos depois que um móvel muda de lugar. */
  function refresh() {
    solids.forEach((it, i) => Object.assign(colliders[i], it.rect));
    explore();
    for (const p of interactables) {
      const at = sidePoint(byId[p.of], SIDES[p.side]);
      p.x = at ? at.x : 999; // cercado por todos os lados: fora de alcance
      p.z = at ? at.z : 999;
      if (p.id === 'bed') spots.bed = { x: p.x, z: p.z };
      if (p.id === 'wardrobe') spots.mirror = mirrorSpot(p);
    }
  }

  /** Lugar perto do guarda-roupa sem móvel alto entre o jogador e a câmera (que olha do sul, de cima). */
  function mirrorSpot(p) {
    let best = p, score = Infinity;
    for (let n = 0; n < reached.length; n++) {
      if (reached[n] !== 1) continue;
      const x = nodeX(n), z = nodeZ(n);
      let s = Math.hypot(x - p.x, z - p.z);
      if (s >= score) continue;
      for (const { rect: r, height } of solids) {
        if (r.x1 > x - 0.35 && r.x0 < x + 0.35 && r.z0 > z && height > (r.z0 - z) * 0.9 + 0.2) s += 10;
      }
      if (s < score) { score = s; best = { x, z }; }
    }
    return { x: best.x, z: best.z };
  }
  refresh();

  // ---------- editar a casa ----------
  const edit = createEdit();
  function createEdit() {
    const outline = createOutline();
    scene.add(outline.mesh);
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), hit = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    let active = false, sel = null, why = null;
    let good = null;   // último lugar válido do móvel escolhido
    let drag = null;   // { id, x, y, dx, dz, moving, from }
    let canvas = null;

    const at = (it) => ({ x: it.x, z: it.z, k: it.k });
    const sound = (name) => ctx.audio?.play(name);
    let lastStep = 0;
    /** Seta segurada: o baque do móvel não vira metralhadora. */
    function stepSound() {
      const now = performance.now();
      if (now - lastStep < 200) return;
      lastStep = now;
      sound('place_furniture');
    }
    function show() {
      outline.mesh.visible = !!sel;
      if (sel) outline.set(sel.rect, !why);
      api.onChange?.({ active, selected: sel?.id ?? null, valid: !why, reason: why });
    }
    /** Confere o lugar atual do escolhido (que pode ainda ser só um rascunho). */
    function check() {
      why = problem(sel);
      if (!why) good = at(sel);
    }
    /** O lugar atual passa a valer: colisores, pontos, save e aviso do objetivo. */
    function commit() {
      if (same(sel, sel.kept)) return false;
      sel.kept = at(sel);
      ctx.state.room[sel.id] = { x: sel.x, z: sel.z, rot: sel.k * PI / 2 };
      refresh();
      ctx.save?.mark?.();
      ctx.events.emit('room', { id: sel.id });
      return true;
    }
    /** Solta o móvel: se está em lugar proibido, volta ao último que servia. */
    function settle() {
      if (!sel) return;
      const reason = why;
      if (why) {
        place(sel, good.x, good.z, good.k);
        why = null;
      }
      sel.group.position.y = 0;
      const moved = commit();
      if (reason) { sound('ui_close'); ctx.ui.toast(reason); } else if (moved) sound('place_furniture');
    }
    function cancelDrag() {
      if (!drag) return;
      const { from } = drag;
      drag = null;
      place(sel, from.x, from.z, from.k);
      check();
      show();
    }
    function select(it) {
      if (drag) { drag = null; settle(); } else if (why) settle();
      sel = it;
      why = null;
      good = it && at(it);
      show();
    }

    // ---------- dedo ou mouse na tela ----------
    function aim(e) {
      const b = canvas.getBoundingClientRect();
      mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
      ray.setFromCamera(mouse, ctx.camera);
    }
    function onFloor(y) {
      plane.constant = -y;
      return ray.ray.intersectPlane(plane, hit);
    }
    /** Móvel sob o ponteiro e a altura tocada. Alvos finos ganham folga no chão; o tapete só se não houver outro. */
    function find() {
      scene.updateMatrixWorld();
      const [h] = ray.intersectObjects(solids.map((it) => it.group), true);
      if (h) {
        for (const it of solids) {
          let o = h.object;
          while (o && o !== it.group) o = o.parent;
          if (o) return { it, y: h.point.y };
        }
      }
      if (!onFloor(0)) return null;
      const near = (it, pad) => hit.x > it.rect.x0 - pad && hit.x < it.rect.x1 + pad && hit.z > it.rect.z0 - pad && hit.z < it.rect.z1 + pad;
      const it = solids.find((o) => near(o, 0.08)) ?? items.find((o) => !o.solid && near(o, 0));
      return it ? { it, y: 0 } : null;
    }
    function down(e) {
      if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return; // segundo dedo não conta
      aim(e);
      const f = find();
      if (f?.it !== sel) {
        select(f ? f.it : null);
        if (f) sound('ui_select');
      }
      if (!f || !onFloor(f.y)) { show(); return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, h: f.y, dx: sel.x - hit.x, dz: sel.z - hit.z, moving: false, from: at(sel) };
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
      show();
    }
    function moveTo(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moving && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; // só um toque
      drag.moving = true;
      aim(e);
      if (!onFloor(drag.h)) return;
      const { x, z } = sel;
      place(sel, snap(hit.x + drag.dx), snap(hit.z + drag.dz), sel.k);
      sel.group.position.y = 0.05; // erguido enquanto está na mão
      if (sel.x === x && sel.z === z) return;
      check();
      show();
    }
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const { moving } = drag;
      drag = null;
      if (moving) { settle(); show(); }
    }
    const lost = (e) => { if (drag && e.pointerId === drag.id) cancelDrag(); };
    const LISTEN = { pointerdown: down, pointermove: moveTo, pointerup: up, pointercancel: lost, lostpointercapture: lost };

    const api = {
      onChange: null,
      get active() { return active; },
      get selected() { return sel?.id ?? null; },
      get valid() { return !why; },
      /** Nome do móvel escolhido, para a barra. */
      get label() { return sel ? NAMES[sel.id] : ''; },
      items: items.map((it) => ({ id: it.id, nome: NAMES[it.id] })),

      start() {
        const p = ctx.player;
        if (active) return true;
        if (ctx.mode !== 'dentro' || ctx.switching || sleeping || p.busy) return false;
        if (seated) standUp();
        active = true;
        sel = why = drag = null;
        p.locked = true;
        p.teleport(MAT_SPOT.x, MAT_SPOT.z, PI); // espera no capacho, onde nenhum móvel pode ficar
        canvas = document.getElementById?.('tela') ?? ctx.renderer?.domElement ?? null;
        for (const n in LISTEN) canvas?.addEventListener(n, LISTEN[n]);
        show();
        return true;
      },
      stop() {
        if (!active) return;
        drag = null;
        settle();
        sel = null;
        active = false;
        for (const n in LISTEN) canvas?.removeEventListener(n, LISTEN[n]);
        canvas = null;
        if (ctx.mode === 'dentro') {
          ctx.player.teleport(SPAWN.x, SPAWN.z, SPAWN.rot);
          if (!ctx.switching) ctx.player.locked = false;
        }
        show();
      },
      pick(id) {
        if (active) select(id != null && Object.hasOwn(byId, id) ? byId[id] : null);
      },
      /** Um passo de 0,1 m na direção dada. Pode atravessar outro móvel (vermelho); só vale onde cabe. */
      move(dx, dz) {
        if (!active || !sel || drag) return false;
        const { x, z } = sel;
        place(sel, x + (Math.sign(dx) || 0) * STEP, z + (Math.sign(dz) || 0) * STEP, sel.k);
        if (sel.x === x && sel.z === z) return !why; // encostado na parede
        check();
        if (!why && commit()) stepSound();
        show();
        return !why;
      },
      rotate() {
        if (!active || !sel || drag) return false;
        const { x, z } = sel, k = (sel.k + 1) % 4;
        const fits = NUDGES.some(([i, j]) => { place(sel, x + i, z + j, k); return !problem(sel); });
        if (!fits) place(sel, x, z, k);
        check();
        sound('rotate');
        if (!why) commit();
        show();
        return !why;
      },
      reset() {
        if (!active) return;
        drag = null;
        why = null;
        for (const it of items) {
          place(it, it.home.x, it.home.z, it.home.k);
          it.kept = { ...it.home };
        }
        ctx.state.room = {};
        good = sel && at(sel);
        refresh();
        ctx.save?.mark?.();
        sound('place_furniture');
        show();
      },
      update() { if (active) ctx.player.locked = true; }, // ninguém solta o jogador no meio da arrumação
    };
    return api;
  }

  let time = 0;
  function update(dt) {
    time += dt;
    light.update(glassMat);

    lampGlow = damp(lampGlow, lampIsOn() ? 1 : 0, 10, dt);
    bulbMat.color.lerpColors(BULB_OFF, BULB_ON, lampGlow);
    lampLight.intensity = 3.9 * lampGlow;
    lampHalo.material.opacity = lampGlow * (0.35 + 0.65 * nightNow());

    screen.update(dt);
    if (radioOn && (radioWait -= dt) <= 0) { radioWait = 10; ctx.audio.play('radio'); }
    const beat = radioOn ? Math.abs(Math.sin(time * 6)) : 0;
    radio.scale.set(1 - beat * 0.03, 1 + beat * 0.08, 1 - beat * 0.03);

    edit.update();
    if (pose) {
      poseTime += dt;
      const { x, z } = ctx.input;
      if (seated && poseTime > 0.35 && Math.hypot(x, z) > 0.2) standUp();
      else holdPose();
    }
  }

  return {
    id: 'house', scene, size: { x: X, z: Z },
    bounds: { x0: -X + RADIUS, x1: X - RADIUS, z0: -Z + RADIUS, z1: Z - RADIUS },
    colliders,
    spawn: SPAWN,
    exit: { ...MAT_SPOT, r: 0.6 },
    interactables,
    edit,
    update,
  };
}

// ---------- construção ----------

/** Luz de uma sala de 2x por 2z metros: de dia entra sol pelas janelas; à noite fica o azul do luar e a luz morna das luminárias. */
export function roomLight(ctx, scene, x, z) {
  const hemi = new THREE.HemisphereLight('#fff6e6', '#efd6b4', 2);
  const sun = new THREE.DirectionalLight('#fff0d2', 1.5);
  sun.position.set(-2.5, 6, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const cam = sun.shadow.camera;
  cam.left = -x - 1.2; cam.right = x + 1.2; cam.top = z + 1.5; cam.bottom = -z - 1.5; cam.near = 1; cam.far = 14;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.02;
  sun.shadow.intensity = 0.55;
  scene.add(hemi, sun, sun.target);
  const HEMI_DAY = new THREE.Color('#fff8ec'), HEMI_NIGHT = new THREE.Color('#dabfc6');
  const LOW_DAY = new THREE.Color('#efd6b4'), LOW_NIGHT = new THREE.Color('#a56f5c');
  const SUN_DAY = new THREE.Color('#ffeccb'), SUN_NIGHT = new THREE.Color('#c2b6e8');

  // Arandelas da sala (buildRoom): cúpula, halo e uma luz só.
  const lamps = scene.userData.lamps;
  const point = lamps && new THREE.PointLight('#ffbf73', 0, 9, 1.5);
  if (point) { point.position.set(0, 1.9, -z * 0.35); scene.add(point); }
  const SHADE_OFF = new THREE.Color('#f0b98c'), SHADE_ON = new THREE.Color('#ffe9b4');

  const hourNow = () => (ctx.state.minutes / 60) % 24;
  const nightNow = () => {
    if (ctx.sky && Number.isFinite(ctx.sky.night)) return ctx.sky.night;
    const h = hourNow();
    return h >= 18 || h < 6 ? 1 : 0;
  };

  function skyColor(h, out) {
    let i = 1;
    while (i < SKY.length - 1 && SKY[i][0] < h) i++;
    const [h0, c0] = SKY[i - 1], [h1, c1] = SKY[i];
    return out.copy(c0).lerp(c1, clamp((h - h0) / (h1 - h0), 0, 1));
  }

  let rays = null;
  return {
    nightNow,
    /** glass: material do vidro das janelas, que mostra a cor do céu. */
    update(glass) {
      const night = nightNow();
      if (!rays) { // a primeira vez: o vidro ganha a paisagem e cada janela, o seu raio de sol
        glass.vertexColors = true;
        glass.needsUpdate = true;
        rays = sunRays(scene.children.find((o) => o.material === glass));
        scene.add(rays);
      }
      skyColor(hourNow(), glass.color);
      hemi.color.lerpColors(HEMI_DAY, HEMI_NIGHT, night);
      hemi.groundColor.lerpColors(LOW_DAY, LOW_NIGHT, night);
      hemi.intensity = 2.35 - 1.25 * night;
      sun.color.lerpColors(SUN_DAY, SUN_NIGHT, night);
      sun.intensity = 1.35 - 0.85 * night;
      rays.material.opacity = (1 - night) ** 2;
      rays.visible = night < 0.98;
      if (!point) return;
      point.intensity = 7 * night;
      lamps.shade.color.lerpColors(SHADE_OFF, SHADE_ON, night);
      lamps.halo.opacity = night;
    },
  };
}

/** Rascunho de malha: junta polígonos planos com cor por vértice (alpha só nos véus de luz e sombra). */
export class Draft {
  constructor(size) { this.size = size; this.p = []; this.n = []; this.c = []; this.i = []; }

  /** Polígono convexo, pontos em ordem anti-horária vista de fora. color: cor, ou uma por ponto; k clareia ou escurece. */
  poly(points, color, k = 1) {
    const first = this.p.length / 3;
    let nx = 0, ny = 0, nz = 0; // soma das arestas: vale também com pontos alinhados
    points.forEach((a, j) => {
      const b = points[(j + 1) % points.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
    });
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    points.forEach((q, j) => {
      const o = Array.isArray(color) ? color[j] : color;
      this.p.push(...q);
      this.n.push(nx, ny, nz);
      this.c.push(o.r * k, o.g * k, o.b * k);
      if (this.size === 4) this.c.push(o.a ?? 1);
      if (j > 1) this.i.push(first, first + j - 1, first + j);
    });
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, this.size));
    g.setIndex(this.i);
    return g;
  }
}

const tint = (hex) => new THREE.Color(hex);
const mix = (a, b, k) => tint(a).lerp(tint(b), k);
export const veil = (hex, a) => Object.assign(tint(hex), { a });
/** Material dos véus (luz e sombra leve por cima do que já está desenhado). */
export const veilMaterial = (light) => new THREE.MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
});
const SHADE_VEIL = veilMaterial(false);

/** Sombra macia no chão em volta da base de um móvel de w x d. */
function contactShadow(w, d) {
  const g = new Draft(4), y = 0.006, dark = veil('#4a2c1c', 0.42), none = veil('#4a2c1c', 0);
  const x = w / 2 - 0.05, z = d / 2 - 0.05, o = 0.17, r = o * 0.7;
  const ring = [[x + o, z], [x + r, z + r], [x, z + o], [-x, z + o], [-x - r, z + r], [-x - o, z], [-x - o, -z], [-x - r, -z - r], [-x, -z - o], [x, -z - o], [x + r, -z - r], [x + o, -z]];
  const near = [[x, z], [x, z], [x, z], [-x, z], [-x, z], [-x, z], [-x, -z], [-x, -z], [-x, -z], [x, -z], [x, -z], [x, -z]];
  const at = ([px, pz]) => [px, y, pz];
  g.poly([at([-x, z]), at([x, z]), at([x, -z]), at([-x, -z])], dark);
  ring.forEach((p, i) => { const j = (i + 1) % 12; g.poly([at(near[j]), at(near[i]), at(p), at(ring[j])].reverse(), [none, none, dark, dark]); });
  return new THREE.Mesh(g.geometry(), SHADE_VEIL);
}

/** Clarão redondo virado para a câmera (que olha do sul, ~42° do alto). */
function halo(r, material = veilMaterial(true), flat = false) { // flat: encostado na parede; senão, virado para a câmera
  const g = new Draft(4), mid = veil('#ffb861', 0.5), soft = veil('#ff9a45', 0.16), none = veil('#ff8a3a', 0), n = 20;
  const at = (k, i) => { const a = (i / n) * PI * 2; return [Math.cos(a) * r * k, Math.sin(a) * r * k, 0]; };
  for (let i = 0; i < n; i++) {
    g.poly([[0, 0, 0], at(0.4, i), at(0.4, i + 1)], [mid, soft, soft]);
    g.poly([at(0.4, i), at(1, i), at(1, i + 1), at(0.4, i + 1)], [soft, none, none, soft]);
  }
  return new THREE.Mesh(flat ? g.geometry() : g.geometry().rotateX(-0.73).translate(0, 0.06, 0.07), material);
}

// Vidro da janela: as mesmas medidas de VIDRO em blender/moveis.py.
const GLASS = { w: 0.36, y0: -0.36, y1: 0.34, z: 0.01 };
let PANE_POINTS = 0;

/** Vidro de uma janela com a paisagem: as cores multiplicam a do céu (light.update), então anoitece junto. */
export function windowPane() {
  const { w, y0, y1, z } = GLASS, d = new Draft(3);
  const sky = (y) => { const k = (y - y0) / (y1 + 0.08 - y0); return new THREE.Color(1.5 - 0.6 * k, 1.16 - 0.24 * k, 1.05 - 0.07 * k); };
  const top = (x) => y1 + 0.075 - 0.3 * (x / w) ** 4 * 0.5;
  const n = 8, X = (i) => -w + (2 * w * i) / n;
  // o primeiro polígono traz os dois cantos de baixo (sunRays lê daí o lugar da janela)
  d.poly([[-w, y0, z], [w, y0, z], [w, 0, z], [-w, 0, z]], [sky(y0), sky(y0), sky(0), sky(0)]);
  for (let i = 0; i < n; i++) {
    const q = [[X(i), 0, z], [X(i + 1), 0, z], [X(i + 1), top(X(i + 1)), z], [X(i), top(X(i)), z]];
    d.poly(q, q.map((p) => sky(p[1])));
  }
  const blob = (cx, cy, r, sy, color, out) => {
    const p = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; p.push([cx + Math.cos(a) * r, cy + Math.max(-0.35, Math.sin(a)) * r * sy, z + out]); }
    d.poly(p, color);
  };
  const cloud = new THREE.Color(2.1, 1.3, 1.08);
  for (const [cx, cy, r] of [[-0.19, 0.19, 0.055], [-0.12, 0.215, 0.075], [-0.045, 0.19, 0.055], [0.17, 0.09, 0.04], [0.225, 0.1, 0.05]]) blob(cx, cy, r, 0.85, cloud, 0.001);
  const hill = (f, c0, c1, out) => {
    for (let i = 0; i < n; i++) {
      const a = X(i), b = X(i + 1);
      d.poly([[a, y0, z + out], [b, y0, z + out], [b, f(b), z + out], [a, f(a), z + out]], [c0, c0, c1, c1]);
    }
  };
  hill((x) => -0.1 + 0.05 * Math.cos(x * 7 + 1), new THREE.Color(0.75, 0.75, 0.3), new THREE.Color(0.95, 0.92, 0.45), 0.002);
  for (const [cx, cy, r] of [[0.2, -0.12, 0.075], [0.27, -0.15, 0.06], [-0.26, -0.13, 0.05]]) blob(cx, cy, r, 1, new THREE.Color(0.32, 0.5, 0.1), 0.003);
  hill((x) => -0.2 + 0.04 * Math.sin(x * 6), new THREE.Color(0.35, 0.55, 0.09), new THREE.Color(0.62, 0.75, 0.16), 0.004);
  PANE_POINTS = d.p.length / 3;
  return d.geometry();
}

/** Sol que entra: dois feixes finos por janela e o desenho dos quatro vidros no chão. */
function sunRays(glass) {
  const g = new Draft(4), pos = glass?.geometry.attributes.position, { w } = GLASS;
  const sunny = (a) => veil('#ffdf9e', a);
  for (let first = 0; pos && first + 1 < pos.count; first += PANE_POINTS) {
    const ax = pos.getX(first), ay = pos.getY(first), az = pos.getZ(first), bx = pos.getX(first + 1), bz = pos.getZ(first + 1);
    const rx = (bx - ax) / (2 * w), rz = (bz - az) / (2 * w), nx = -rz, nz = rx; // direita da janela e para dentro da sala
    const cx = (ax + bx) / 2, cz = (az + bz) / 2;
    // (s, t) no chão: s ao longo da parede, t para dentro; o sol vem um pouco de lado
    const floor = (s, t, y = 0.045) => [cx + rx * (s + t * 0.12) + nx * t, y, cz + rz * (s + t * 0.12) + nz * t];
    const edge = 0.05;
    for (const s of [-1, 1]) for (const [t0, t1] of [[0.62, 1.12], [1.18, 1.72]]) {
      const s0 = s < 0 ? -w * 1.12 : 0.03, s1 = s < 0 ? -0.03 : w * 1.12;
      const inner = [floor(s0 + edge, t0 + edge), floor(s1 - edge, t0 + edge), floor(s1 - edge, t1 - edge), floor(s0 + edge, t1 - edge)];
      const outer = [floor(s0, t0), floor(s1, t0), floor(s1, t1), floor(s0, t1)];
      const a = sunny(t0 < 1 ? 0.3 : 0.22), o = sunny(0);
      g.poly(inner.slice().reverse(), a);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.poly([outer[i], outer[j], inner[j], inner[i]].reverse(), [a, a, o, o]); }
    }
    for (const [y, t] of [[ay + 0.04, 0.62], [ay + 0.7, 1.72]]) {
      const L = -w * 0.8, R = w * 0.8, up = (s) => [cx + rx * s + nx * 0.2, y, cz + rz * s + nz * 0.2];
      const a = sunny(0.13), o = sunny(0.01), z0 = sunny(0);
      const m0 = up(0), m1 = floor(0, t);
      g.poly([floor(L * 1.2, t), m1, m0, up(L)], [z0, o, a, z0]);
      g.poly([m1, floor(R * 1.2, t), up(R), m0], [o, z0, z0, a]);
    }
  }
  const mesh = new THREE.Mesh(g.geometry(), veilMaterial(true));
  mesh.material.side = THREE.DoubleSide;
  mesh.renderOrder = 2;
  return mesh;
}

/** Pinta uma geometria inteira de uma cor (cor por vértice) e tira o que não é usado. */
export function paint(g, hex, size) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * size).fill(1);
  for (let i = 0; i < n; i++) { a[i * size] = c.r; a[i * size + 1] = c.g; a[i * size + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, size));
  g.deleteAttribute('uv');
  return g;
}

const HOUSE_LOOK = {
  floor: 'tabuas', floorColors: ['#dba56a', '#d1985c', '#e3b27a', '#c98f55'], base: '#7a5033',
  wall: '#fff6e4', panel: '#a9c79a', trim: '#fff6e2', skirt: '#a9683a',
  paper: { motif: 'raminho', colors: ['#ec9a86', '#8fb77c'], stripe: '#f8e3bf' }, wainscot: 'lambri',
};

/** Cada parede (norte, oeste, leste): metade do comprimento, um mapa (u ao longo, y, quanto avança para dentro da sala) e a ponta que fica à vista. */
export const wallMaps = (X, Z) => [
  [X, (u, y, o) => [u, y, -Z + o]],
  [Z, (u, y, o) => [-X + o, y, -u], -1],
  [Z, (u, y, o) => [X - o, y, u], 1],
];

/** Piso, papel de parede, lambri, rodapé, molduras e arandelas. look: ver ROOMS em data/rooms.js. */
export function buildRoom(scene, colorSize, X, Z, look = HOUSE_LOOK) {
  const d = new Draft(colorSize), list = [];
  const box = (hex, w, h, dp, x, y, z) => list.push(paint(new THREE.BoxGeometry(w, h, dp).translate(x, y, z), hex, colorSize));
  box(look.base, X * 2 + 0.3, 0.2, Z * 2 + 0.15, 0, -0.112, -0.075); // base escura: frestas e borda sul
  if (look.floor === 'ladrilho') tiledFloor(d, X, Z, look); else plankFloor(d, X, Z, look);

  const T = 0.15, C = colors(look);
  box(look.wall, X * 2 + T * 2, WALL_H, T, 0, WALL_H / 2, -Z - T / 2);
  for (const s of [-1, 1]) box(look.wall, T, WALL_H, Z * 2, s * (X + T / 2), WALL_H / 2, 0);
  const walls = wallMaps(X, Z);
  walls.forEach(([L, at, south], w) => {
    paperWall(d, L, at, look, C, w);
    wainscot(d, L, at, look, C, w);
    const end = south ? L + 0.012 : L;
    const u0 = south === -1 ? -end : -L, u1 = south === 1 ? end : L;
    for (const [line, color] of [[RAIL, C.trim], [SKIRT, C.skirt], [CROWN, C.trim]]) molding(d, at, line, u0, u1, color, south);
  });
  // topo da parede: friso arredondado
  const cap = (x0, x1, z0, z1) => {
    const b = 0.03, y = WALL_H, h = 0.055, p = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], q = [[x0 + b, z1 - b], [x1 - b, z1 - b], [x1 - b, z0 + b], [x0 + b, z0 + b]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      d.poly([[p[i][0], y - 0.03, p[i][1]], [p[j][0], y - 0.03, p[j][1]], [p[j][0], y + h - b, p[j][1]], [p[i][0], y + h - b, p[i][1]]], C.skirt, 0.95);
      d.poly([[p[i][0], y + h - b, p[i][1]], [p[j][0], y + h - b, p[j][1]], [q[j][0], y + h, q[j][1]], [q[i][0], y + h, q[i][1]]], C.skirt, 1.1);
    }
    d.poly(q.map(([x, z]) => [x, y + h, z]), C.skirt, 1.05);
  };
  // look.falhas: { parede: [[de, até], ...] } trechos em que o friso caiu
  const trechos = (a, b, falhas = []) => [...falhas, [b, b]].map(([de, ate]) => { const t = [a, de]; a = ate; return t; });
  for (const [a, b] of trechos(-X - T - 0.02, X + T + 0.02, look.falhas?.n)) cap(a, b, -Z - T - 0.02, -Z + 0.045);
  for (const s of [-1, 1]) for (const [a, b] of trechos(-Z, Z + 0.02, look.falhas?.[s < 0 ? 'o' : 'l'])) cap(Math.min(s * (X - 0.045), s * (X + T + 0.02)), Math.max(s * (X - 0.045), s * (X + T + 0.02)), a, b);

  if (look.lamps) scene.userData.lamps = sconces(scene, list, look.lamps, walls, colorSize);
  list.push(d.geometry());
  const mesh = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), toon);
  mesh.receiveShadow = true;
  scene.add(mesh);
  scene.add(cornerShade(X, Z));
}

function colors(look) {
  return { wall: tint(look.wall), panel: tint(look.panel), trim: tint(look.trim), skirt: tint(look.skirt) };
}

// Perfis das molduras: [quanto avança, altura], de baixo para cima.
const DADO = 0.86; // altura da meia-parede
const SKIRT = [[0.045, 0], [0.045, 0.1], [0.036, 0.13], [0.018, 0.145], [0.012, 0.16]];
const RAIL = [[0.012, DADO - 0.045], [0.03, DADO - 0.03], [0.034, DADO - 0.008], [0.055, DADO + 0.006], [0.055, DADO + 0.03], [0.02, DADO + 0.046], [0, DADO + 0.046]];
const CROWN = [[0, 2.42], [0.02, 2.43], [0.03, 2.5], [0.06, 2.55], [0.06, WALL_H]];

/** Moldura corrida de u0 a u1; `south` diz em que ponta o corte fica à vista. */
function molding(d, at, line, u0, u1, color, south) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, y0] = line[i], [b, y1] = line[i + 1];
    if (a === b && y0 === y1) continue;
    d.poly([at(u0, y0, a), at(u1, y0, a), at(u1, y1, b), at(u0, y1, b)], color, b < a ? 1.05 : 0.97);
  }
  if (!south) return;
  const u = south < 0 ? u0 : u1, y0 = line[0][1], y1 = line.at(-1)[1];
  const face = [at(u, y0, -0.02), ...line.map(([o, y]) => at(u, y, o)), at(u, y1, -0.02)];
  d.poly(south < 0 ? face : face.reverse(), color, 0.9);
}

/** Papel de parede: listras no tom da parede e um desenho miúdo repetido. */
function paperWall(d, L, at, look, C, w) {
  const y0 = DADO, y1 = 2.44, p = look.paper ?? {}, o = 0.003;
  const low = C.wall.clone().multiplyScalar(1), high = C.wall.clone().multiplyScalar(0.97);
  d.poly([at(-L, y0, o), at(L, y0, o), at(L, y1, o), at(-L, y1, o)], [low, low, high, high]);
  const step = p.step ?? 0.3, n = Math.round((2 * L) / step), s = (2 * L) / n;
  if (p.stripe) {
    const c = tint(p.stripe), wide = s * (p.wide ?? 0.36);
    for (let i = 0; i < n; i++) {
      const u = -L + s * (i + 0.5);
      if (p.wide) d.poly([at(u - wide / 2, y0, o * 2), at(u + wide / 2, y0, o * 2), at(u + wide / 2, y1, o * 2), at(u - wide / 2, y1, o * 2)], c);
      else {
        for (const k of [-1, 1]) { // risquinhos aos pares, entre os desenhos
          const v = u + s / 2 + k * wide * 0.5;
          if (v < L - 0.01) d.poly([at(v - 0.006, y0, o * 2), at(v + 0.006, y0, o * 2), at(v + 0.006, y1, o * 2), at(v - 0.006, y1, o * 2)], c);
        }
      }
    }
  }
  if (!p.motif) return;
  const rows = Math.floor((y1 - y0 - 0.1) / (step * 0.95));
  for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) {
    if ((i + k) % 2) continue;
    let lift = o * 3;
    const put = (x, y) => at(-L + s * (i + 0.5) + x, y0 + 0.2 + k * step * 0.95 + y, lift);
    put.over = () => { lift += 0.0015; }; // próxima camada do desenho
    MOTIFS[p.motif](d, put, p.colors.map((c) => mix(look.wall, c, p.force ?? 0.6)), hash(i, k, w));
  }
}

export const petal = (d, put, cx, cy, a, len, wide, color) => {
  const c = Math.cos(a), s = Math.sin(a), q = (x, y) => put(cx + c * x - s * y, cy + s * x + c * y);
  d.poly([q(0, 0), q(len * 0.45, -wide), q(len * 0.85, -wide * 0.7), q(len, 0), q(len * 0.85, wide * 0.7), q(len * 0.45, wide)], color);
};
const dot = (d, put, cx, cy, r, color, n = 7) => {
  const p = [];
  for (let i = 0; i < n; i++) p.push(put(cx + r * Math.cos((i / n) * PI * 2), cy + r * Math.sin((i / n) * PI * 2)));
  d.poly(p, color);
};
const MOTIFS = {
  raminho(d, put, [flower, leaf], h) {
    const flip = h < 0.5 ? 1 : -1;
    petal(d, put, 0, -0.055, PI / 2 + 0.75 * flip, 0.055, 0.013, leaf);
    petal(d, put, 0, -0.045, PI / 2 - 0.75 * flip, 0.05, 0.012, leaf);
    d.poly([put(-0.003, -0.075), put(0.003, -0.075), put(0.003, 0), put(-0.003, 0)], leaf);
    put.over();
    for (let i = 0; i < 5; i++) petal(d, put, 0, 0.018, PI / 2 + (i * PI * 2) / 5, 0.03, 0.011, flower);
  },
  cruzinha(d, put, [a, b], h) {
    const c = h < 0.65 ? a : b, r = 0.03, t = 0.01;
    d.poly([put(-r, -t), put(r, -t), put(r, t), put(-r, t)], c);
    d.poly([put(-t, t), put(t, t), put(t, r), put(-t, r)], c);
    d.poly([put(-t, -r), put(t, -r), put(t, -t), put(-t, -t)], c);
  },
  flores(d, put, list, h) {
    const c = list[Math.floor(h * (list.length - 1))], leaf = list.at(-1), k = 0.85 + h * 0.4, dx = (h - 0.5) * 0.08;
    for (const a of [-0.5, 2.4, 4.1]) petal(d, put, dx, 0, a + h * 3, 0.085 * k, 0.018, leaf);
    put.over();
    for (let i = 0; i < 5; i++) petal(d, put, dx, 0, h * 6 + (i * PI * 2) / 5, 0.052 * k, 0.021 * k, c);
    put.over();
    dot(d, put, dx, 0, 0.012, list[0].clone().lerp(new THREE.Color('#ffd257'), 0.8));
  },
  citros(d, put, [a, b, leaf], h) {
    const r = 0.042;
    petal(d, put, r * 0.7, r * 0.7, 0.9, 0.055, 0.014, leaf);
    put.over();
    dot(d, put, 0, 0, r, h < 0.5 ? a : b, 12);
    put.over();
    dot(d, put, 0, 0, r * 0.8, a.clone().lerp(new THREE.Color('#fffbe8'), 0.65), 12);
    put.over();
    for (let i = 0; i < 6; i++) petal(d, put, 0, 0, h * 5 + (i * PI) / 3, r * 0.72, r * 0.2, h < 0.5 ? a : b);
  },
  real(d, put, [a, b]) {
    d.poly([put(0, -0.085), put(0.05, 0), put(0, 0.085), put(-0.05, 0)], a);
    put.over();
    petal(d, put, 0, -0.03, PI / 2, 0.075, 0.013, b);
    petal(d, put, 0, -0.025, PI / 2 + 0.85, 0.045, 0.01, b);
    petal(d, put, 0, -0.025, PI / 2 - 0.85, 0.045, 0.01, b);
  },
};

/** Meia-parede: `lambri` (ripas com friso), `almofadas` (quadros em relevo) ou `azulejo`. */
function wainscot(d, L, at, look, C, w) {
  const y0 = 0.14, y1 = DADO - 0.03, o = 0.008, kind = look.wainscot ?? 'lambri';
  const rect = (a, b, c, e, out, color, k = 1) => d.poly([at(a, c, out), at(b, c, out), at(b, e, out), at(a, e, out)], color, k);
  const raised = (a, b, c, e, h, bevel, color, k = 1) => { // almofada com chanfro (h < 0: rebaixo)
    const p = [[a, c], [b, c], [b, e], [a, e]], q = [[a + bevel, c + bevel], [b - bevel, c + bevel], [b - bevel, e - bevel], [a + bevel, e - bevel]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; d.poly([at(...p[i], o), at(...p[j], o), at(...q[j], o + h), at(...q[i], o + h)], color, k * [1.1, 0.93, 0.8, 0.97][i]); }
    rect(q[0][0], q[1][0], q[0][1], q[2][1], o + h, color, k);
  };
  if (kind === 'azulejo') {
    rect(-L, L, y0, y1, o * 0.5, C.panel.clone().multiplyScalar(0.72));
    const rows = 6, h = (y1 - y0) / rows, n = Math.round((2 * L) / 0.2), t = (2 * L) / n, g = 0.006;
    for (let k = 0; k < rows; k++) for (let i = -1; i < n; i++) {
      const a = Math.max(-L, -L + t * (i + (k % 2 ? 0.5 : 0)) + g / 2), b = Math.min(L, -L + t * (i + 1 + (k % 2 ? 0.5 : 0)) - g / 2);
      if (b - a < 0.02) continue;
      const v = 0.95 + hash(i, k, w) * 0.09, c = k === rows - 2 ? C.skirt.clone().lerp(C.panel, 0.35) : k === 0 ? C.panel : tint('#f4fbf5').lerp(C.panel, 0.16);
      raised(a, b, y0 + h * k + g / 2, y0 + h * (k + 1) - g / 2, 0.006, 0.009, c, v);
    }
    return;
  }
  const n = Math.round((2 * L) / (kind === 'almofadas' ? 0.6 : 0.17)), t = (2 * L) / n;
  if (kind === 'almofadas') rect(-L, L, y0, y1, o, C.panel);
  for (let i = 0; i < n; i++) {
    const a = -L + t * i, v = 0.96 + hash(i, w, 8) * 0.07;
    if (kind === 'almofadas') {
      raised(a + 0.06, a + t - 0.06, y0 + 0.09, y1 - 0.08, 0.02, 0.022, C.trim, 0.98);
      raised(a + 0.09, a + t - 0.09, y0 + 0.12, y1 - 0.11, 0.022, 0.02, C.panel, 0.9);
      raised(a + 0.14, a + t - 0.14, y0 + 0.17, y1 - 0.16, 0.034, 0.03, C.panel, 1.08);
    } else raised(a, a + t, y0, y1, 0.013, 0.012, C.panel, v);
  }
}

/** Assoalho: tábuas desencontradas com borda chanfrada, veios, nós e preguinhos. */
function plankFloor(d, X, Z, look) {
  const list = look.floorColors, rows = Math.round(Z * 9.6), depth = (Z * 2) / rows, e = 0.009;
  const flat = (points, color, k) => d.poly(points.map(([x, z, y = 0]) => [x, y, z]), color, k);
  for (let r = 0; r < rows; r++) {
    let x = -X, len = 0.9 + hash(r, 7) * 1.3;
    const z0 = -Z + depth * r, z1 = z0 + depth;
    // look.buracos: [x, z, raio] onde o assoalho quebrou; a tábua acaba ali e recomeça do outro lado
    const falta = (look.buracos ?? []).map(([hx, hz, hr], q) => {
      const dz = Math.abs(z0 + depth / 2 - hz), m = hr * hr - dz * dz;
      return m > 0 ? [hx - Math.sqrt(m) - hash(r, q, 71) * 0.14, hx + Math.sqrt(m) + hash(r, q, 72) * 0.14] : null;
    }).filter(Boolean).sort((a, b) => a[0] - b[0]);
    for (let k = 0; x < X - 0.01; k++) {
      const buraco = falta.find((f) => f[1] > x + 0.01);
      if (buraco && x > buraco[0] - 0.06) { x = buraco[1]; continue; }
      if (X - x - len < 0.5) len = X - x;
      if (buraco && x + len > buraco[0]) len = buraco[0] - x;
      const c = tint(list[Math.floor(hash(r, k, 3) * list.length)]).multiplyScalar(0.96 + hash(r, k, 11) * 0.08);
      const a = x + 0.002, b = x + len - 0.002, warm = c.clone().multiplyScalar(0.95);
      flat([[a + e, z1 - e], [b - e, z1 - e], [b - e, z0 + e], [a + e, z0 + e]], [c, warm, warm, c]);
      flat([[a, z1, -0.006], [b, z1, -0.006], [b - e, z1 - e], [a + e, z1 - e]], c, 0.72);
      flat([[a + e, z0 + e], [b - e, z0 + e], [b, z0, -0.006], [a, z0, -0.006]], c, 0.8);
      flat([[a, z1, -0.006], [a + e, z1 - e], [a + e, z0 + e], [a, z0, -0.006]], c, 0.85);
      flat([[b - e, z1 - e], [b, z1, -0.006], [b, z0, -0.006], [b - e, z0 + e]], c, 0.7);
      const dark = c.clone().multiplyScalar(0.8), mid = c.clone().multiplyScalar(0.88);
      for (let q = 0; q < 3; q++) { // veios
        const l = len * (0.22 + hash(r * 7 + q, k, 21) * 0.4), cx = x + l / 2 + 0.05 + hash(r, k * 5 + q, 22) * Math.max(0, len - l - 0.1);
        const cz = z0 + depth * (0.22 + 0.28 * q + (hash(r, k, 30 + q) - 0.5) * 0.12), t = 0.0045 + hash(r, k, 40 + q) * 0.004, w = (hash(r, k, 50 + q) - 0.5) * 0.016;
        flat([[cx - l / 2, cz, 0.0015], [cx - l * 0.15, cz + t + w, 0.0015], [cx + l * 0.2, cz + t + w * 0.6, 0.0015], [cx + l / 2, cz, 0.0015], [cx + l * 0.2, cz - t + w * 0.6, 0.0015], [cx - l * 0.15, cz - t + w, 0.0015]], q % 2 ? mid : dark);
      }
      if (hash(r, k, 60) > 0.72) { // nó da madeira
        const cx = x + len * (0.3 + hash(r, k, 61) * 0.4), cz = z0 + depth * 0.5;
        for (const [rad, col, y] of [[0.034, mid, 0.002], [0.022, c, 0.0025], [0.013, dark, 0.003]]) flat(Array.from({ length: 10 }, (_, i) => [cx + rad * 1.5 * Math.cos((-i / 5) * PI), cz + rad * 0.75 * Math.sin((-i / 5) * PI), y]), col);
      }
      for (const nx of [a + 0.035, b - 0.035]) for (const nz of [z0 + depth * 0.25, z0 + depth * 0.75]) flat(Array.from({ length: 5 }, (_, i) => [nx + 0.007 * Math.cos((-i / 2.5) * PI), nz + 0.007 * Math.sin((-i / 2.5) * PI), 0.002]), c, 0.58);
      x += len;
      len = 1.5 + hash(r, k, 5) * 0.9;
    }
  }
}

/** Ladrilhos chanfrados; com `flor`, alguns levam um desenho, e com `xadrez` as cores alternam e um losango cobre os cantos. */
function tiledFloor(d, X, Z, look) {
  const nx = Math.round((X * 2) / look.size), nz = Math.round((Z * 2) / look.size), w = (X * 2) / nx, h = (Z * 2) / nz, g = 0.006, e = 0.012;
  const flat = (points, color, k) => d.poly(points.map(([x, z, y = 0]) => [x, y, z]), color, k);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const c = tint(look.xadrez ? look.floorColors[(i + k) % 2] : look.floorColors[Math.floor(hash(i, k, 3) * look.floorColors.length)]);
    const x0 = -X + w * i + g, x1 = x0 + w - 2 * g, z0 = -Z + h * k + g, z1 = z0 + h - 2 * g;
    const shade = (n) => c.clone().multiplyScalar(0.95 + hash(i * 3 + n, k, 5) * 0.1);
    const p = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], q = [[x0 + e, z1 - e], [x1 - e, z1 - e], [x1 - e, z0 + e], [x0 + e, z0 + e]];
    flat(q, [shade(0), shade(1), shade(2), shade(3)]);
    for (let j = 0; j < 4; j++) { const n = (j + 1) % 4; flat([[...p[j], -0.008], [...p[n], -0.008], q[n], q[j]], c, [0.8, 0.86, 1.06, 0.98][j]); }
    if (look.xadrez && i && k) {
      const r = 0.052, X0 = -X + w * i, Z0 = -Z + h * k;
      flat([[X0, Z0 + r, 0.002], [X0 + r, Z0, 0.002], [X0, Z0 - r, 0.002], [X0 - r, Z0, 0.002]], tint(look.skirt), 1);
      flat([[X0, Z0 + r * 0.6, 0.003], [X0 + r * 0.6, Z0, 0.003], [X0, Z0 - r * 0.6, 0.003], [X0 - r * 0.6, Z0, 0.003]], tint(look.panel), 1.08);
    }
    if (look.flor && (i + 2 * k) % 5 === 0) {
      let up = 0.002;
      const put = (x, y) => [(x0 + x1) / 2 + x, up, (z0 + z1) / 2 - y], cream = mix('#fff0cf', look.floorColors[0], 0.25), leaf = mix(look.panel, look.floorColors[0], 0.25);
      for (let j = 0; j < 4; j++) petal(d, put, 0, 0, (j * PI) / 2 + PI / 4, w * 0.42, w * 0.085, leaf);
      up = 0.003;
      for (let j = 0; j < 4; j++) petal(d, put, 0, 0, (j * PI) / 2, w * 0.33, w * 0.1, cream);
      up = 0.004;
      dot(d, put, 0, 0, w * 0.07, mix('#ffb84d', look.floorColors[0], 0.1), 9);
    }
  }
}

/** Sombra leve onde o piso encontra as paredes e nas quinas do fundo. */
function cornerShade(X, Z) {
  const g = new Draft(4), y = 0.004, a = veil('#4a2c1c', 0.34), o = veil('#4a2c1c', 0), r = 0.42;
  g.poly([[-X, y, -Z + r], [X, y, -Z + r], [X, y, -Z], [-X, y, -Z]], [o, o, a, a]);
  for (const s of [-1, 1]) {
    const f = [[s * X, y, Z], [s * X, y, -Z], [s * (X - r), y, -Z], [s * (X - r), y, Z]], c = [a, a, o, o];
    g.poly(s < 0 ? f.reverse() : f, s < 0 ? c.reverse() : c);
    const H = 2.42, k = 0.3, v = veil('#4a2c1c', 0.2), n = [[s * X, 0.16, -Z + 0.07], [s * X, H, -Z + 0.07], [s * (X - k), H, -Z + 0.07], [s * (X - k), 0.16, -Z + 0.07]];
    g.poly(s > 0 ? n : n.reverse(), s > 0 ? [v, v, o, o] : [o, o, v, v]);
  }
  return new THREE.Mesh(g.geometry(), SHADE_VEIL);
}

/** Arandelas: espelho e braço de latão na malha da sala; cúpula de vidro e halo acendem à noite. */
function sconces(scene, list, places, walls, size) {
  const shade = new THREE.MeshBasicMaterial({ color: '#f0b98c' }), glow = veilMaterial(true), shades = [];
  const cup = [[0.034, -0.075], [0.06, -0.06], [0.074, -0.02], [0.072, 0.03], [0.088, 0.075]].map(([r, y]) => new THREE.Vector2(r, y));
  for (const [wall, u, y] of places) {
    const [, at] = walls['nol'.indexOf(wall)], [x, , z] = at(wall === 'o' ? -u : u, y, 0.13), [bx, , bz] = at(wall === 'o' ? -u : u, y, 0.012);
    const rot = wall === 'n' ? 0 : wall === 'o' ? PI / 2 : -PI / 2;
    const add = (g, hex) => list.push(paint(g, hex, size));
    add(new THREE.CylinderGeometry(0.05, 0.058, 0.024, 14).rotateX(PI / 2).rotateY(rot).translate(bx, y - 0.1, bz), '#dd9d2c');
    add(new THREE.SphereGeometry(0.022, 10, 6).translate(bx + (x - bx) * 0.15, y - 0.1, bz + (z - bz) * 0.15), '#ffdf7d');
    add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(bx, y - 0.1, bz), new THREE.Vector3(x, y - 0.16, z), new THREE.Vector3(x, y - 0.07, z)), 6, 0.011, 6), '#dd9d2c');
    add(new THREE.CylinderGeometry(0.04, 0.026, 0.03, 12).translate(x, y - 0.075, z), '#ffdf7d');
    add(new THREE.TorusGeometry(0.088, 0.006, 5, 18).rotateX(PI / 2).translate(x, y + 0.075, z), '#ffdf7d');
    const g = new THREE.LatheGeometry(cup, 14).translate(x, y, z);
    g.deleteAttribute('uv');
    shades.push(g);
    const h = halo(0.62, glow, true), [hx, , hz] = at(wall === 'o' ? -u : u, y, 0.02);
    h.position.set(hx, y, hz);
    h.rotation.y = rot;
    scene.add(h);
  }
  shade.side = THREE.DoubleSide;
  scene.add(new THREE.Mesh(mergeGeometries(shades), shade));
  return { shade, halo: glow };
}

/** Junta geometrias numa malha (uma só é usada direto, sem cópia); se os formatos não baterem, usa uma malha por peça. */
export function addMerged(parent, geos, shadow) {
  const one = geos.length === 1 ? geos[0] : mergeGeometries(geos);
  for (const g of one ? [one] : geos) {
    const m = new THREE.Mesh(g, toon);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
  }
}

/** Contorno no chão do tamanho da pegada: faixa forte na borda e miolo claro, verde ou vermelho. */
function createOutline() {
  const T = 0.08, Y = 0.05;
  const pos = new THREE.BufferAttribute(new Float32Array(5 * 4 * 3), 3);
  const color = new THREE.BufferAttribute(new Float32Array(5 * 4 * 4), 4);
  const index = [];
  for (let q = 0; q < 5; q++) index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', pos);
  g.setAttribute('color', color);
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  const OK = new THREE.Color('#4fc14a'), BAD = new THREE.Color('#e5483f');
  const quad = (q, x0, z0, x1, z1) => {
    pos.setXYZ(q * 4, x0, Y, z0); pos.setXYZ(q * 4 + 1, x0, Y, z1);
    pos.setXYZ(q * 4 + 2, x1, Y, z1); pos.setXYZ(q * 4 + 3, x1, Y, z0);
  };
  return {
    mesh,
    set({ x0, z0, x1, z1 }, ok) {
      quad(0, x0, z0, x1, z1);
      quad(1, x0 - T, z0 - T, x1 + T, z0); quad(2, x0 - T, z1, x1 + T, z1 + T);
      quad(3, x0 - T, z0, x0, z1); quad(4, x1, z0, x1 + T, z1);
      const c = ok ? OK : BAD;
      for (let i = 0; i < 20; i++) color.setXYZW(i, c.r, c.g, c.b, i < 4 ? 0.35 : 0.95);
      pos.needsUpdate = color.needsUpdate = true;
    },
  };
}

/** Tela da TV: canvas de 64x48 redesenhado 8 vezes por segundo, só quando ligada. */
function createScreen(tv) {
  const W = 64, H = 48;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;

  tv.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(tv.userData.parts.screen ?? tv);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry((b.max.x - b.min.x) * 0.95, (b.max.y - b.min.y) * 0.95),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  mesh.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.max.z + 0.004);

  const rect = (hex, x, y, w, h) => { c.fillStyle = hex; c.fillRect(x, y, w, h); };
  const disc = (hex, x, y, r) => { c.fillStyle = hex; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); };

  const channels = [
    // 1: previsão do tempo (sempre sol, com uma nuvem teimosa)
    (t) => {
      rect('#8fd8f2', 0, 0, W, H);
      disc('#ffe9a3', 20, 17, 10 + Math.sin(t * 3) * 1.5);
      disc('#ffcf5a', 20, 17, 8);
      const x = ((t * 7) % 90) - 13;
      disc('#ffffff', x, 18, 6); disc('#ffffff', x + 8, 16, 7); disc('#ffffff', x + 15, 19, 5);
      disc('#74b84e', 14, 66, 30); disc('#8fcf5f', 48, 68, 32);
    },
    // 2: documentário de peixes
    (t) => {
      rect('#3fa9c9', 0, 0, W, H);
      rect('#f2dfae', 0, 41, W, 7);
      ['#e2705a', '#ffcf5a', '#fbf0d9'].forEach((hex, i) => {
        const x = ((t * (9 + i * 4) + i * 30) % 84) - 10, y = 10 + i * 11 + Math.sin(t * 3 + i) * 2;
        c.fillStyle = hex;
        c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x - 10, y - 4); c.lineTo(x - 10, y + 4); c.fill();
        disc(hex, x, y, 5);
        disc('#4a3a35', x + 2, y - 1, 1);
      });
      for (let i = 0; i < 4; i++) disc('#c9f0f5', 10 + i * 15, 48 - ((t * 10 + i * 13) % 52), 1.5);
    },
    // 3: programa de música
    (t) => {
      rect('#4b3868', 0, 0, W, H);
      ['#e2705a', '#ffcf5a', '#8fcf5f', '#59c9d6', '#f2a0b5', '#ffcf5a'].forEach((hex, i) => {
        const h = 10 + Math.abs(Math.sin(t * 4 + i * 1.3)) * 28;
        rect(hex, 4 + i * 10, H - h, 7, h);
      });
    },
    // 4: novela
    (t) => {
      rect('#f7c1cb', 0, 0, W, H);
      const s = 1 + Math.abs(Math.sin(t * 3)) * 0.25, r = 6 * s;
      disc('#e2705a', 32 - r * 0.8, 17, r); disc('#e2705a', 32 + r * 0.8, 17, r);
      c.beginPath(); c.moveTo(32 - r * 1.7, 20); c.lineTo(32, 20 + r * 2); c.lineTo(32 + r * 1.7, 20); c.fill();
      const d = Math.sin(t * 1.5) * 3;
      disc('#9a6b45', 12 + d, 42, 9); disc('#d8a56c', 52 - d, 42, 9);
      disc('#4a3a35', 15 + d, 40, 1.2); disc('#4a3a35', 49 - d, 40, 1.2);
    },
  ];

  let channel = -1, t = 0, wait = 0;
  function draw() {
    if (channel < 0) {
      rect('#2e3440', 0, 0, W, H);
      rect('#414a5a', 6, 5, 14, 3);
    } else channels[channel](t);
    tex.needsUpdate = true;
  }
  draw();

  return {
    mesh,
    get channel() { return channel; },
    next() { channel = channel < channels.length - 1 ? channel + 1 : -1; t = 0; draw(); },
    update(dt) {
      if (channel < 0) return;
      t += dt;
      wait -= dt;
      if (wait <= 0) { wait = 0.125; draw(); }
    },
  };
}
