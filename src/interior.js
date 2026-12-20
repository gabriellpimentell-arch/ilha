// Interior da casa: sala única de quem cuida da ilha (leitura, plantas, rádio e visita para o lanche).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from './material.js';
import { clamp, damp, hash, pick } from './core.js';

const PI = Math.PI;
const X = 3, Z = 2.5, WALL_H = 2.6, RADIUS = 0.28;

// Móveis: centro (x,z), giro (rotation.y) e, se bloqueia, a pegada JÁ GIRADA (w em x, d em z).
const FURNITURE = [
  { model: 'wardrobe', x: -2.43, z: -2.18, rot: 0, w: 1.0, d: 0.55 },
  { model: 'tvstand', x: -0.2, z: -2.25, rot: 0, w: 1.0, d: 0.4 },
  { model: 'sofa', x: -0.2, z: -0.5, rot: PI, w: 1.5, d: 0.7 },
  { model: 'stove', x: 1.9, z: -2.15, rot: 0, w: 0.6, d: 0.6 },
  { model: 'fridge', x: 2.62, z: -2.15, rot: 0, w: 0.6, d: 0.6 },
  { model: 'shelf', x: -2.77, z: -0.35, rot: PI / 2, w: 0.35, d: 1.0 },
  { model: 'bed', x: -2.0, z: 1.75, rot: PI / 2, w: 1.9, d: 1.1 },
  { model: 'table', x: 2.45, z: 0.5, rot: 0, w: 0.9, d: 0.9 },
  { model: 'chair', x: 2.45, z: -0.2, rot: 0, w: 0.46, d: 0.46 },
  { model: 'chair', x: 2.45, z: 1.2, rot: PI, w: 0.46, d: 0.46 },
  { model: 'plantpot', x: 0.95, z: -2.2, rot: 0, w: 0.4, d: 0.4 },
  { model: 'plantpot', x: 2.68, z: 2.15, rot: 1, w: 0.4, d: 0.4 },
  { model: 'rug', x: -0.2, z: -1.1, rot: 0 },
  { model: 'doormat', x: 0, z: 2.17, rot: 0 },
  { model: 'picture', x: -1.4, y: 1.65, z: -Z, rot: 0 },
  { model: 'picture', x: -X, y: 1.9, z: -0.35, rot: PI / 2 },
  { model: 'window', x: -0.2, y: 1.75, z: -Z, rot: 0 },
  { model: 'window', x: -X, y: 1.6, z: 1.55, rot: PI / 2 },
  { model: 'window', x: X, y: 1.6, z: 0.5, rot: -PI / 2 },
];
// Móveis com peça animada ou acesa ficam fora da malha única.
const LAMP = { x: -2.74, z: 0.68, w: 0.34, d: 0.34 };
const TV = { x: -0.2, z: -2.25 };
const RADIO = { x: 2.5, z: 0.5, rot: -0.5 };

const SEAT = { x: -0.2, y: 0.3, z: -0.55, rot: PI };
// Origem (pés) perto do pé da cama: deitado de costas, a cabeça cai no travesseiro (oeste).
const BED = { x: -1.55, y: 0.45, z: 1.75, rot: PI / 2 };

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
  wardrobe: [
    'Sete camisetas iguais. Decidir a roupa nunca foi tão fácil.',
    'Uma meia sozinha olha para você com esperança.',
    'Um chapéu de palha caiu na sua cabeça. Você guardou com respeito.',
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
  buildRoom(scene, colorSize);

  // ---------- móveis ----------
  const dummy = new THREE.Object3D();
  const solids = [], flats = [], panes = [];
  for (const f of FURNITURE) {
    dummy.position.set(f.x, f.y ?? 0, f.z);
    dummy.rotation.set(0, f.rot, 0);
    dummy.updateMatrix();
    const g = assets.geo(f.model).clone().applyMatrix4(dummy.matrix);
    (f.w ? solids : flats).push(g);
    if (f.model === 'window') panes.push(windowPane(assets.geo('window')).applyMatrix4(dummy.matrix));
  }
  addMerged(scene, solids, true);
  addMerged(scene, flats, false);

  const glassMat = new THREE.MeshBasicMaterial({ color: '#a9e0f5' });
  scene.add(new THREE.Mesh(mergeGeometries(panes), glassMat));

  const topOf = (name) => {
    const g = assets.geo(name);
    if (!g.boundingBox) g.computeBoundingBox();
    return g.boundingBox.max.y;
  };

  // ---------- TV ----------
  const tv = assets.make('tv');
  tv.position.set(TV.x, topOf('tvstand'), TV.z);
  scene.add(tv);
  const screen = createScreen(tv);
  scene.add(screen.mesh);

  // ---------- rádio ----------
  const radio = assets.make('radio');
  radio.position.set(RADIO.x, topOf('table'), RADIO.z);
  radio.rotation.y = RADIO.rot;
  scene.add(radio);
  let radioOn = false, radioWait = 0; // ligado, repete o trechinho a cada 10 s

  // ---------- luminária ----------
  const lamp = assets.make('floorlamp');
  lamp.position.set(LAMP.x, 0, LAMP.z);
  scene.add(lamp);
  lamp.updateMatrixWorld(true);
  const bulb = lamp.userData.parts.bulb;
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const BULB_OFF = new THREE.Color('#d8c6a4'), BULB_ON = new THREE.Color('#ffe3a3');
  const lampLight = new THREE.PointLight('#ffbf73', 0, 7, 1.6);
  lampLight.position.set(LAMP.x + 0.35, 1.5, LAMP.z);
  if (bulb) {
    bulb.traverse((o) => { if (o.isMesh) { o.material = bulbMat; o.castShadow = false; } });
    lampLight.position.y = new THREE.Box3().setFromObject(bulb).getCenter(new THREE.Vector3()).y;
  }
  scene.add(lampLight);
  let lampChoice = null; // null = automático (acende à noite)
  let lampGlow = 0;
  ctx.events.on('hour', ({ hour }) => { if (hour === 6 || hour === 18) lampChoice = null; });

  // ---------- luz ----------
  const hemi = new THREE.HemisphereLight('#fff6e6', '#b98a5a', 2);
  const sun = new THREE.DirectionalLight('#fff0d2', 1.5);
  sun.position.set(-2.5, 6, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const cam = sun.shadow.camera;
  cam.left = -4.2; cam.right = 4.2; cam.top = 4; cam.bottom = -4; cam.near = 1; cam.far = 14;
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
  function sit(point) {
    if (seated) { leavePose(seated, PI); return; }
    if (sleeping) return;
    enterPose(SEAT, 'sit');
    seated = point;
  }
  ctx.events.on('exit', () => { if (pose) leavePose(null); });

  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function sleep() {
    if (sleeping || seated) return;
    sleeping = true;
    try {
      enterPose(BED, 'sleep');
      await wait(900);
      await ctx.ui.fade(() => {
        ctx.systems.sleep();
        lampChoice = null;
        leavePose(points.bed, 0);
      });
      ctx.ui.toast('Bom dia! Você dormiu feito pedra.');
    } finally {
      if (pose) leavePose(points.bed, 0);
      sleeping = false;
    }
  }

  // ---------- pontos de interação ----------
  const points = {
    bed: { x: -1.6, z: 0.82 },
    tv: { x: -0.2, z: -1.7 },
    sofa: { x: -0.2, z: -1.15 },
    sofaBack: { x: -0.2, z: 0.2 },
  };
  const say = (key) => () => ctx.ui.toast(pick(LINES[key]));
  const lampIsOn = () => lampChoice ?? nightNow() > 0.5;

  const interactables = [
    { id: 'bed', ...points.bed, r: 0.7, label: 'Dormir', run: sleep },
    {
      id: 'tv', ...points.tv, r: 0.6,
      get label() { return screen.channel < 0 ? 'Ligar a TV' : screen.channel < 3 ? 'Trocar de canal' : 'Desligar a TV'; },
      run() { screen.next(); ctx.audio.play(screen.channel < 0 ? 'ui_close' : 'tv'); },
    },
    { id: 'sofa', ...points.sofa, r: 0.65, get label() { return seated ? 'Levantar' : 'Sentar'; }, run: () => sit(points.sofa) },
    { id: 'sofa_tras', ...points.sofaBack, r: 0.6, get label() { return seated ? 'Levantar' : 'Sentar'; }, run: () => sit(points.sofaBack) },
    {
      id: 'radio', x: 1.6, z: 0.5, r: 0.65,
      get label() { return radioOn ? 'Desligar o rádio' : 'Ligar o rádio'; },
      run() { radioOn = !radioOn; radioWait = 10; ctx.audio.play(radioOn ? 'radio' : 'ui_close'); },
    },
    {
      id: 'lamp', x: -2.2, z: 0.66, r: 0.5,
      get label() { return lampIsOn() ? 'Apagar a luz' : 'Acender a luz'; },
      run() { lampChoice = !lampIsOn(); ctx.audio.play('ui_select'); },
    },
    { id: 'stove', x: 1.9, z: -1.45, r: 0.6, label: 'Ver a panela', run: say('stove') },
    { id: 'fridge', x: 2.62, z: -1.45, r: 0.6, label: 'Abrir a geladeira', run: say('fridge') },
    { id: 'wardrobe', x: -2.43, z: -1.52, r: 0.6, label: 'Abrir o guarda-roupa', run: say('wardrobe') },
    { id: 'shelf', x: -2.2, z: -0.35, r: 0.6, label: 'Olhar os livros', run: say('shelf') },
  ];

  const rect = (f) => ({ x0: f.x - f.w / 2, z0: f.z - f.d / 2, x1: f.x + f.w / 2, z1: f.z + f.d / 2 });
  const colliders = [...FURNITURE.filter((f) => f.w), LAMP].map(rect);

  let time = 0;
  function update(dt) {
    time += dt;
    const night = nightNow();

    skyColor(hourNow(), glassMat.color);
    hemi.color.lerpColors(HEMI_DAY, HEMI_NIGHT, night);
    hemi.intensity = 2.0 - 0.85 * night;
    sun.color.lerpColors(SUN_DAY, SUN_NIGHT, night);
    sun.intensity = 1.5 - 0.8 * night;

    lampGlow = damp(lampGlow, lampIsOn() ? 1 : 0, 10, dt);
    bulbMat.color.lerpColors(BULB_OFF, BULB_ON, lampGlow);
    lampLight.intensity = 3.5 * lampGlow;

    screen.update(dt);
    if (radioOn && (radioWait -= dt) <= 0) { radioWait = 10; ctx.audio.play('radio'); }
    const beat = radioOn ? Math.abs(Math.sin(time * 6)) : 0;
    radio.scale.set(1 - beat * 0.03, 1 + beat * 0.08, 1 - beat * 0.03);

    if (pose) {
      poseTime += dt;
      const { x, z } = ctx.input;
      if (seated && poseTime > 0.35 && Math.hypot(x, z) > 0.2) leavePose(seated, PI);
      else holdPose();
    }
  }

  return {
    scene,
    bounds: { x0: -X + RADIUS, x1: X - RADIUS, z0: -Z + RADIUS, z1: Z - RADIUS },
    colliders,
    spawn: { x: 0, z: 1.45, rot: PI },
    exit: { x: 0, z: 2.17, r: 0.6 },
    interactables,
    update,
  };
}

// ---------- construção ----------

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

/** Piso, paredes, meia-parede e rodapé numa malha só. */
function buildRoom(scene, colorSize) {
  const list = [];
  const box = (hex, w, h, d, x, y, z) => list.push(paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, colorSize));

  // Base escura (aparece nas frestas e na borda sul) e tábuas em fiadas desencontradas.
  box('#7a5033', X * 2 + 0.3, 0.2, Z * 2 + 0.15, 0, -0.112, -0.075);
  const woods = ['#d8a56c', '#d09b62', '#dfb07a', '#cc965e'];
  const rows = 16, depth = (Z * 2) / rows, gap = 0.014;
  for (let r = 0; r < rows; r++) {
    let x = -X;
    let len = 0.9 + hash(r, 7) * 1.3;
    for (let k = 0; x < X - 0.01; k++) {
      if (X - x - len < 0.5) len = X - x;
      const g = new THREE.PlaneGeometry(len - gap, depth - gap).rotateX(-PI / 2)
        .translate(x + len / 2, 0, -Z + depth * (r + 0.5));
      list.push(paint(g, woods[Math.floor(hash(r, k, 3) * woods.length)], colorSize));
      x += len;
      len = 1.5 + hash(r, k, 5) * 0.9;
    }
  }

  // Cada camada: cor, altura, centro em y e quanto avança para dentro da sala.
  const T = 0.15;
  const layers = [
    ['#fbf0d9', WALL_H, WALL_H / 2, 0],      // parede creme
    ['#b9cf9c', 0.8, 0.4, 0.015],            // meia-parede verde-folha
    ['#d8a56c', 0.05, 0.82, 0.03],           // friso
    ['#9a6b45', 0.12, 0.06, 0.035],          // rodapé
    ['#9a6b45', 0.06, WALL_H + 0.03, 0.02],  // topo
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

/** Junta geometrias numa malha; se os formatos não baterem, usa uma malha por peça. */
function addMerged(scene, geos, shadow) {
  const one = mergeGeometries(geos);
  for (const g of one ? [one] : geos) {
    const m = new THREE.Mesh(g, toon);
    m.castShadow = shadow;
    m.receiveShadow = true;
    scene.add(m);
  }
}

/** Vidro da janela: quatro quadradinhos, deixando a cruz da moldura aparecer. */
function windowPane(geo) {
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
