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
const LAMP = { x: -2.74, z: 0.68, w: 0.4, d: 0.4 };
// Posição inicial de quem vai em cima de outro móvel: a TV no rack, o rádio na mesa.
const TV = { x: -0.2, z: -2.22 };
const RADIO = { x: 2.5, z: 0.5, rot: -0.5 };

const NAMES = {
  wardrobe: 'Guarda-roupa', tv: 'TV', sofa: 'Sofá', stove: 'Fogão', fridge: 'Geladeira', shelf: 'Estante', bed: 'Cama', table: 'Mesa',
  chair1: 'Cadeira', chair2: 'Cadeira', plant1: 'Vaso', plant2: 'Vaso', rug: 'Tapete', lamp: 'Luminária',
};

// Poses no referencial do móvel (frente = +z): altura e avanço dos pés.
const SOFA_SEAT = { y: 0.3, z: 0.05 }, CHAIR_SEAT = { y: 0.3, z: 0.03 };
// Origem (pés) perto do pé da cama: deitado de costas, a cabeça cai no travesseiro.
const BED_POSE = { y: 0.45, z: 0.45 };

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
    if (f.model === 'window') panes.push(windowPane(assets.geo('window')).applyMatrix4(dummy.matrix));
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
  }

  // ---------- TV (vai junto com o rack) ----------
  const tvTop = topOf('tvstand');
  const tvAt = [TV.x - byId.tv.home.x, tvTop, TV.z - byId.tv.home.z];
  addMerged(byId.tv.group, [assets.geo('tvstand'), assets.geo('tv').clone().translate(...tvAt)], true);
  byId.tv.height = tvTop + topOf('tv');
  const screen = createScreen(assets.make('tv'));
  screen.mesh.position.add(dummy.position.set(...tvAt));
  byId.tv.group.add(screen.mesh);

  // ---------- rádio (vai junto com a mesa) ----------
  const radio = new THREE.Group();
  addMerged(radio, [assets.geo('radio')], false);
  radio.position.set(RADIO.x - byId.table.home.x, topOf('table'), RADIO.z - byId.table.home.z);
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
    if (it === lampItem) { // a luz fica um pouco para dentro da sala, longe da parede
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
    lampLight.intensity = 3.5 * lampGlow;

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

/** Luz de uma sala de 2x por 2z metros: clara de dia, morna à noite. */
export function roomLight(ctx, scene, x, z) {
  const hemi = new THREE.HemisphereLight('#fff6e6', '#b98a5a', 2);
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
  const HEMI_DAY = new THREE.Color('#fff6e6'), HEMI_NIGHT = new THREE.Color('#ffc99a');
  const SUN_DAY = new THREE.Color('#fff0d2'), SUN_NIGHT = new THREE.Color('#ff9f5e');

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

  return {
    nightNow,
    /** glass: material do vidro das janelas, que mostra a cor do céu. */
    update(glass) {
      const night = nightNow();

      skyColor(hourNow(), glass.color);
      hemi.color.lerpColors(HEMI_DAY, HEMI_NIGHT, night);
      hemi.intensity = 2.0 - 0.85 * night;
      sun.color.lerpColors(SUN_DAY, SUN_NIGHT, night);
      sun.intensity = 1.5 - 0.8 * night;
    },
  };
}

/** Pinta uma geometria inteira de uma cor (cor por vértice) e tira o que não é usado. */
function paint(g, hex, size) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * size).fill(1);
  for (let i = 0; i < n; i++) { a[i * size] = c.r; a[i * size + 1] = c.g; a[i * size + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, size));
  g.deleteAttribute('uv');
  return g;
}

const HOUSE_LOOK = {
  floor: 'tabuas', floorColors: ['#d8a56c', '#d09b62', '#dfb07a', '#cc965e'], base: '#7a5033',
  wall: '#fbf0d9', panel: '#b9cf9c', trim: '#d8a56c', skirt: '#9a6b45',
};

/** Piso, paredes, meia-parede e rodapé numa malha só. floor: 'tabuas' ou 'ladrilho' (size = lado do ladrilho). */
export function buildRoom(scene, colorSize, X, Z, look = HOUSE_LOOK) {
  const list = [];
  const box = (hex, w, h, d, x, y, z) => list.push(paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, colorSize));
  const plane = (hex, w, d, x, z) => list.push(paint(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2).translate(x, 0, z), hex, colorSize));

  // Base escura (aparece nas frestas e na borda sul) e o piso por cima.
  box(look.base, X * 2 + 0.3, 0.2, Z * 2 + 0.15, 0, -0.112, -0.075);
  const gap = 0.014, colors = look.floorColors;
  if (look.floor === 'ladrilho') {
    const nx = Math.round((X * 2) / look.size), nz = Math.round((Z * 2) / look.size), w = (X * 2) / nx, d = (Z * 2) / nz;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const hex = look.xadrez ? colors[(i + k) % 2] : colors[Math.floor(hash(i, k, 3) * colors.length)];
      plane(hex, w - gap, d - gap, -X + w * (i + 0.5), -Z + d * (k + 0.5));
    }
  } else { // tábuas em fiadas desencontradas
    const rows = Math.round(Z * 6.4), depth = (Z * 2) / rows;
    for (let r = 0; r < rows; r++) {
      let x = -X;
      let len = 0.9 + hash(r, 7) * 1.3;
      for (let k = 0; x < X - 0.01; k++) {
        if (X - x - len < 0.5) len = X - x;
        plane(colors[Math.floor(hash(r, k, 3) * colors.length)], len - gap, depth - gap, x + len / 2, -Z + depth * (r + 0.5));
        x += len;
        len = 1.5 + hash(r, k, 5) * 0.9;
      }
    }
  }

  // Cada camada: cor, altura, centro em y e quanto avança para dentro da sala.
  const T = 0.15;
  const layers = [
    [look.wall, WALL_H, WALL_H / 2, 0],
    [look.panel, 0.8, 0.4, 0.015],
    [look.trim, 0.05, 0.82, 0.03],
    [look.skirt, 0.12, 0.06, 0.035],
    [look.skirt, 0.06, WALL_H + 0.03, 0.02],
  ];
  for (const [hex, h, y, out] of layers) {
    const t = T + out;
    box(hex, X * 2 + T * 2, h, t, 0, y, -Z - T + t / 2);
    // Pontas ao sul escalonadas por `out`, para as camadas não brigarem no mesmo plano.
    for (const s of [-1, 1]) box(hex, t, h, Z * 2 + out, s * (X + T - t / 2), y, out / 2);
  }

  const mesh = new THREE.Mesh(mergeGeometries(list), toon);
  mesh.receiveShadow = true;
  scene.add(mesh);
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

/** Vidro da janela: quatro quadradinhos, deixando a cruz da moldura aparecer. */
export function windowPane(geo) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const b = geo.boundingBox;
  const w = (b.max.x - b.min.x) * 0.34, h = (b.max.y - b.min.y) * 0.34;
  const cx = (b.max.x + b.min.x) / 2, cy = (b.max.y + b.min.y) / 2;
  const list = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    list.push(new THREE.PlaneGeometry(w, h).translate(cx + sx * (w / 2 + 0.02), cy + sy * (h / 2 + 0.02), b.max.z + 0.004));
  }
  return mergeGeometries(list);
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
