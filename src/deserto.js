// Deserto Dourado: sala aberta do outro lado do portal. Mesmo formato das outras salas (interior.js) mais `aberto`
// (a câmera segue o jogador) e `piso`. Um passeio: trilha, oásis, ruínas, ossada e a clareira do Tatuzão.
// Aqui ficam o cenário, a luz e os vasos; os monstrinhos e a luta estão em monstros.js e combate.js.
import * as THREE from 'three';
import { clamp, hash } from './core.js';
import { curve, focusUniform, curveUniform, toon } from './material.js';

// ---------------------------------------------------------------- MAPA (x leste, z sul, metros)
const X = 23, Z = 19, RAIO = 0.28, LONGE = 999;
const PORTAL = { x: 0, z: 13.6 };
const LAGO = { x: -14, z: 6, a: 3.5, b: 2.3 };
export const CLAREIRA = { x: 0, z: -13, r: 4.7 }; // onde o Tatuzão dorme
const RUINA = { x: -14.2, z: -8.6, r: 4 };

/** Caminhos pisados: o primeiro vai do portal à clareira, sempre longe dos monstrinhos. */
const TRILHAS = [
  [[0, 15.6], [2.6, 15.2], [4.4, 12.6], [3.2, 9], [-1.6, 6.8], [-5.2, 3.4], [-4.6, -0.8], [0.4, -3.4], [3, -6.4], [2.2, -8.4], [0.9, -10]],
  [[-3, 6], [-7, 6.9], [-10.2, 7.6]],
  [[-4.4, -1.4], [-7.6, -4.4], [-11.2, -6.6]],
  [[1.6, -4.2], [6, -4.6], [10.6, -3.2], [13.4, -0.8]],
];
/** Dunas do meio: [x, z, meia largura, meia profundidade, altura]. */
const DUNAS = [
  [-7, 12.6, 3.4, 1.9, 1.1], [-18.6, 14.4, 3.6, 2.5, 1.5], [17.6, 14.6, 3.6, 2.2, 1.4], [0.6, 2.4, 2.7, 1.6, 0.9],
  [8.2, 2.4, 2.1, 1.3, 0.75], [-14.6, -0.4, 3.3, 1.5, 1], [-6.8, -10.2, 2, 2.1, 1.1], [7.8, -14.2, 2.5, 2.3, 1.2],
  [20.6, -5, 2, 3, 1.3], [-20.8, -2, 1.8, 2.6, 1.1], [18.6, 5.4, 2.4, 1.4, 0.8],
];
// Meia largura do que bloqueia: número = redondo, [x, z] = retangular (só em quartos de volta).
const COLIDE = {
  cacto_a: 0.3, cacto_b: 0.32, cacto_flor: 0.25, rocha_a: [0.7, 0.55], rocha_b: [0.45, 0.4], rocha_c: [1.2, 0.8],
  coluna: 0.32, coluna_caida: [1.08, 0.34], ossada: [0.5, 0.95], tenda: 1.15, bau: [0.38, 0.26], palm: 0.2, barrel: 0.3, vaso: 0.2,
};
const Q = Math.PI / 2;
/** [modelo, x, z, giro, escala] */
const CENARIO = [
  // chegada e acampamento
  ['cacto_flor', -2.6, 14.6, 0.4], ['cacto_b', 6.6, 16.6, 1], ['rocha_a', -3.6, 17.3, 0], ['cacto_a', 8.2, 10.4, 0.2],
  ['tenda', 10.2, 13.4, -0.25], ['barrel', 8.3, 13.9, 0.3], ['barrel', 8.1, 13.2, 1.2, 0.8], ['moita_seca', 12.4, 15.8, 0.6], ['cacto_flor', 12.8, 12.2, 1.7],
  ['cacto_a', -11.6, 14, 0.1], ['rocha_c', -13.4, 17.4, 0, 0.9], ['cacto_b', -9.6, 16.2, 2],
  // trilha
  ['cacto_a', 6.2, 7.4, -0.2, 0.9], ['rocha_b', 5.4, 9.9, 0], ['cacto_flor', -3.9, 9.2, 1.2], ['rocha_a', -7.4, 1.6, Q, 0.8],
  ['cacto_b', -7, 4.6, 0.5], ['cacto_a', -7.2, -1.6, 0.15], ['coluna', 3.6, -1.6, 0.4], ['coluna_caida', 5.4, -2.2, 0], ['cacto_flor', -1.9, -5.3, 2.4],
  ['rocha_b', 5.2, -7.6, Q], ['cacto_b', -2.4, -7.2, 0.9],
  // oásis
  ['palm', -17.9, 4.6, 0.4, 1.15], ['palm', -17.2, 7.7, 2.1], ['palm', -10.4, 4.2, 4, 1.05], ['palm', -13.2, 2.9, 1.2, 0.9], ['rocha_a', -15.4, 9.3, 0, 0.75],
  ['cacto_flor', -11, 9.4, 0.2], ['rocha_b', -18.6, 6.2, Q],
  // bosque de cactos a leste
  ['cacto_a', 12.6, 7.9, 0.3], ['cacto_a', 16.4, 9.6, -0.4, 1.1], ['cacto_b', 14.8, 11.2, 0.8, 1.2], ['cacto_flor', 17.6, 7.7, 0], ['cacto_flor', 11.4, 5.6, 1.4],
  ['cacto_a', 20.6, 10, 0.2, 0.9], ['rocha_a', 21, 1.6, Q],
  // ossada
  ['ossada', 15.2, 0.9, Q, 1.25], ['rocha_c', 17.8, -1.4, 0, 0.85], ['moita_seca', 12.9, 2.6, 1], ['cacto_b', 13.4, -3.6, 0.4],
  // ruínas do oeste
  ['arco_ruina', -10.9, -8.9, Q], ['arco_ruina', -14.2, -13.2, 0, 1.1], ['coluna', -17.4, -12.2, 0], ['coluna', -11.4, -12.6, 0.8, 0.8], ['coluna', -18.1, -6.6, 0.3], ['coluna', -13.6, -4.6, 0, 0.7],
  ['coluna_caida', -16.6, -4.3, 0], ['cacto_flor', -19, -9.4, 0.7], ['rocha_a', -20.6, -14.4, 0], ['cacto_a', -8.8, -13.8, 0.2], ['cacto_b', -9, -7, 1.3],
  // nordeste
  ['arco_ruina', 14.6, -12.6, 0, 1.05], ['coluna', 11.2, -13.4, 0.5, 0.75], ['rocha_c', 18.6, -13.6, 0], ['cacto_flor', 12, -9.2, 0.4], ['cacto_a', 17.4, -8.6, 0.3], ['coluna_caida', 15.4, -9.8, Q],
  ['cacto_b', 7.4, -10, 0.2], ['rocha_a', 9.4, -7.4, 0],
  // clareira do Tatuzão
  ['coluna', -4.3, -9.6, 0], ['coluna', 4.6, -10, 0.6, 0.85], ['coluna', -4.7, -15.8, 0.3, 0.6], ['coluna', 4.4, -16.6, 0], ['coluna_caida', 5.6, -12.4, Q], ['rocha_a', -2.8, -17.9, 0], ['cacto_flor', 1.6, -17.8, 0.4], ['cacto_flor', -5.6, -13, 1.5],
];
const VASOS = [[8.4, 15.4], [9, 15.9], [7.4, -2.6], [-3.4, 1.4], [-12.6, -11.8], [-13.3, -12.2], [-17.8, -10.6], [13.2, -11.6], [16, -11.7], [-16.4, 9.9], [-3.6, -11.6]];
const BAU = { x: -15.4, z: -11.4 };
const SEM_SOMBRA = new Set(['tufo_seco', 'seixo', 'relva_trevo', 'relva_flor', 'relva_feto', 'relva_cogumelo']);

// ---------------------------------------------------------------- LUZ (hora, névoa, de cima, de baixo, força, sol, força)
const cor = (c) => new THREE.Color(c);
const hora = (h, nevoa, cima, baixo, amb, sol, forca) => ({ h, nevoa: cor(nevoa), cima: cor(cima), baixo: cor(baixo), amb, sol: cor(sol), forca });
const NOITE = ['#22327c', '#4f6dff', '#3340b4', 1.95, '#7f9fff', 1.35], DIA = ['#f7dfb4', '#fff6e2', '#e2b27c', 1.7, '#ffeec8', 2.25];
const HORAS = [
  hora(0, ...NOITE), hora(4.8, ...NOITE), hora(6.2, '#ffcfae', '#ffe6d6', '#a9828a', 1.5, '#ffb684', 1.6), hora(8, ...DIA), hora(16.2, ...DIA),
  hora(18, '#ffb27e', '#ffdcc2', '#a5748a', 1.45, '#ff9a58', 2), hora(19.6, ...NOITE), hora(24, ...NOITE),
];
const suave = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Colisor redondo feito de retângulos cruzados (o jogador só conhece retângulos). */
function redondo(lista, x, z, a, b = a) {
  for (const g of Math.max(a, b) < 0.45 ? [0.5, 1.07] : [0.24, 0.55, 0.85, 1.15, 1.4]) {
    const w = Math.cos(g) * a, d = Math.sin(g) * b;
    lista.push({ x0: x - w, x1: x + w, z0: z - d, z1: z + d });
  }
}

export function createDesert(ctx) {
  const { assets } = ctx;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0xffffff, 26, 50);
  const colliders = [];
  const tempo = { value: 0 }, escuro = { value: 0 };

  // ---------- chão ----------
  const curvas = TRILHAS.map((t) => new THREE.CatmullRomCurve3(t.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(60));
  const trilhaD = (x, z) => {
    let d = 9;
    curvas.forEach((c, i) => { for (const p of c) d = Math.min(d, Math.hypot(p.x - x, p.z - z) + (i ? 0.25 : 0)); });
    return d;
  };
  const lagoD = (x, z) => {
    const g = Math.atan2(z - LAGO.z, x - LAGO.x), r = 1 + 0.07 * Math.sin(g * 3 + 1) + 0.05 * Math.sin(g * 5);
    return (Math.hypot((x - LAGO.x) / LAGO.a, (z - LAGO.z) / LAGO.b) - r) * LAGO.b;
  };
  scene.add(criaChao({ trilhaD, lagoD, tempo }));
  for (const [x, z, a, b] of DUNAS) redondo(colliders, x, z, a * 0.9, b * 0.9);
  redondo(colliders, LAGO.x, LAGO.z, LAGO.a * 1.02, LAGO.b * 1.02);

  // ---------- cenário em instâncias ----------
  const geoDe = (nome) => (assets.has(nome) ? assets.geo(nome) : provisorio(nome));
  const tipos = new Map(); // nome -> { mesh, itens:[{ m, x, z, r }] (r = raio, com a escala) }
  const aux = new THREE.Object3D();
  function poe(nome, x, z, giro = 0, escala = 1, y = 0) {
    if (!tipos.has(nome)) tipos.set(nome, { itens: [], mesh: null });
    aux.position.set(x, y, z);
    aux.rotation.set(0, giro, 0);
    aux.scale.setScalar(escala);
    aux.updateMatrix();
    const it = { m: aux.matrix.clone(), x, z, r: escala };
    tipos.get(nome).itens.push(it);
    return it;
  }
  function bloqueia(nome, x, z, giro = 0, escala = 1) {
    const c = COLIDE[nome];
    if (!c) return;
    if (typeof c === 'number') { redondo(colliders, x, z, c * escala); return; }
    const [w, d] = Math.round(giro / Q) % 2 ? [c[1], c[0]] : c;
    if (nome === 'ossada') redondo(colliders, x, z, w * escala, d * escala);
    else colliders.push({ x0: x - w * escala, x1: x + w * escala, z0: z - d * escala, z1: z + d * escala });
  }
  for (const [nome, x, z, giro = 0, escala = 1] of CENARIO) {
    poe(nome, x, z, giro, escala);
    if (nome === 'arco_ruina') {
      for (const lado of [-1.3, 1.3]) redondo(colliders, x + Math.cos(giro) * lado * escala, z - Math.sin(giro) * lado * escala, 0.37 * escala);
    } else bloqueia(nome, x, z, giro, escala);
  }
  const livre = (x, z, folga) => trilhaD(x, z) > folga && lagoD(x, z) > folga && Math.hypot(x - CLAREIRA.x, z - CLAREIRA.z) > CLAREIRA.r && Math.hypot(x - RUINA.x, z - RUINA.z) > RUINA.r
    && Math.hypot(x - PORTAL.x, z - PORTAL.z) > 2.2 && colliders.every((c) => x < c.x0 - 0.15 || x > c.x1 + 0.15 || z < c.z0 - 0.15 || z > c.z1 + 0.15);
  // miudezas sorteadas pela posição: sempre as mesmas
  for (let i = 0; i < 150; i++) {
    const x = (hash(i, 1, 40) - 0.5) * 2 * (X + 2), z = (hash(i, 2, 40) - 0.5) * 2 * (Z + 1), s = 0.8 + hash(i, 3, 40) * 0.7;
    if (!livre(x, z, 1.4)) continue;
    poe('tufo_seco', x, z, hash(i, 4, 40) * 6, s);
    if (hash(i, 5, 40) < 0.6) poe('tufo_seco', x + 0.28, z + 0.12, hash(i, 6, 40) * 6, s * 0.7);
    if (hash(i, 7, 40) < 0.13 && Math.abs(x) < X - 1 && z < Z - 2) poe('moita_seca', x - 0.6, z - 0.3, i, 0.8);
  }
  for (let i = 0; i < 120; i++) { // pedrinhas na beira da trilha
    const c = curvas[i % 3 ? 0 : 1 + (i % 9) / 3], k = Math.floor(hash(i, 1, 41) * 58) + 1, p = c[k], q = c[k + 1], l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const fora = (hash(i, 2, 41) < 0.5 ? -1 : 1) * (1.05 + hash(i, 3, 41) * 0.45), x = p.x - ((q.z - p.z) / l) * fora, z = p.z + ((q.x - p.x) / l) * fora;
    if (trilhaD(x, z) > 0.95 && lagoD(x, z) > 0.3 && Math.hypot(x - CLAREIRA.x, z - CLAREIRA.z) > CLAREIRA.r + 0.4 && !(tipos.get('seixo')?.itens ?? []).some((o) => Math.hypot(o.x - x, o.z - z) < 0.55)) poe('seixo', x, z, i, 0.6 + hash(i, 4, 41) * 0.9);
  }
  for (let i = 0; i < 90; i++) { // o verde em volta da água
    const g = hash(i, 1, 42) * 6.283, f = 1.12 + hash(i, 2, 42) * 0.42, x = LAGO.x + Math.cos(g) * LAGO.a * f, z = LAGO.z + Math.sin(g) * LAGO.b * f, d = lagoD(x, z);
    if (d < 0.2 || d > 1.5 || (x > -11 && z > 6 && z < 8.6)) continue; // a chegada fica limpa
    const nome = ['relva_feto', 'relva_trevo', 'relva_flor', 'relva_trevo', 'relva_feto'][i % 5];
    if (assets.has(nome)) poe(nome, x, z, i, 1.1 + hash(i, 3, 42) * 0.6);
  }
  for (const [n, x, z] of [['flower_pink', -11.4, 4.9], ['flower_white', -16.3, 8.9], ['flower_yellow', -18, 5.6], ['flower_pink', -12.6, 8.7], ['flower_white', -14.6, 3]]) if (assets.has(n)) poe(n, x, z, x);

  // ---------- vasos ----------
  const vasos = VASOS.map(([x, z], i) => {
    const antes = colliders.length;
    bloqueia('vaso', x, z);
    return { x, z, r: 0.22, inteiro: true, it: poe('vaso', x, z, i * 1.3, 0.95 + hash(i, 1, 43) * 0.2), caixas: colliders.slice(antes).map((c) => ({ c, ...c })) };
  });
  function poeVaso(v, inteiro) {
    v.inteiro = inteiro;
    v.it.some = !inteiro;
    for (const { c, x0, x1, z0, z1 } of v.caixas) Object.assign(c, inteiro ? { x0, x1, z0, z1 } : { x0: LONGE, x1: LONGE, z0: LONGE, z1: LONGE });
    visto.x = LONGE; // refaz a lista do que aparece
  }

  for (const [nome, t] of tipos) {
    t.mesh = new THREE.InstancedMesh(geoDe(nome), toon, t.itens.length);
    t.mesh.name = nome;
    t.mesh.castShadow = !SEM_SOMBRA.has(nome);
    t.mesh.receiveShadow = true;
    t.mesh.frustumCulled = false; // o corte é por peça, em `corta`
    const g = t.mesh.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    t.itens.forEach((it, i) => { it.r *= g.boundingSphere.radius; t.mesh.setMatrixAt(i, it.m); });
    scene.add(t.mesh);
  }

  // Só desenha o que a câmera vê, com folga para a sombra e já contando a curva do mundo.
  const v = new THREE.Vector3(), visto = { x: LONGE, z: 0, d: 0, a: 0 };
  function corta(cam) {
    const p = cam.position, [a, , , , , b] = cam.projectionMatrix.elements; // 1/tan de meia largura e de meia altura
    if (Math.abs(p.x - visto.x) + Math.abs(p.z - visto.z) + Math.abs(p.y - visto.d) < 0.3 && a === visto.a) return; // girar também muda a posição
    visto.x = p.x; visto.z = p.z; visto.d = p.y; visto.a = a;
    cam.updateMatrixWorld();
    const sa = Math.hypot(1, a), sb = Math.hypot(1, b);
    for (const t of tipos.values()) {
      let n = 0;
      for (const it of t.itens) {
        if (it.some) continue;
        v.set(it.x, it.r * 0.5, it.z).applyMatrix4(cam.matrixWorldInverse);
        const longe = -v.z, y = v.y - curveUniform.value * Math.max(0, longe - focusUniform.value) ** 2, r = it.r + (t.mesh.castShadow ? 0.9 : 0.1);
        if (longe > -r && Math.abs(v.x) * a < longe + r * sa && Math.abs(y) * b < longe + r * sb) t.mesh.setMatrixAt(n++, it.m);
      }
      t.mesh.count = n;
      t.mesh.visible = n > 0;
      t.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  scene.onBeforeRender = (r, s, cam) => corta(cam);

  // ---------- portal de volta ----------
  if (assets.has('portal')) {
    const portal = assets.make('portal'), { vortice, windows } = portal.userData.parts;
    portal.position.set(PORTAL.x, 0, PORTAL.z);
    portal.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    if (windows) windows.material = curve(new THREE.MeshBasicMaterial({ vertexColors: true })); // sinais e lanternas sempre acesos
    if (vortice) { vortice.material = materialVortice(tempo); vortice.castShadow = false; }
    scene.add(portal);
  } else poe('portal', PORTAL.x, PORTAL.z);
  colliders.push({ x0: PORTAL.x - 1.45, x1: PORTAL.x + 1.45, z0: PORTAL.z - 0.7, z1: PORTAL.z + 0.55 });

  // ---------- baú ----------
  let tampa = null, abre = 0, aberto = false;
  if (assets.has('bau')) {
    const bau = assets.make('bau');
    bau.position.set(BAU.x, 0, BAU.z);
    tampa = bau.userData.parts.lid;
    scene.add(bau);
  }
  bloqueia('bau', BAU.x, BAU.z);

  // ---------- borboletas e vagalumes ----------
  const borboletas = [[-10.8, 2], [-13.4, -6.4]].map(([x, z], i) => {
    const g = assets.has('borboleta') ? assets.make(i ? 'borboleta_azul' : 'borboleta') : new THREE.Group();
    g.scale.setScalar(1.15);
    scene.add(g);
    return { g, x, z, cx: x, cz: z, fase: i * 2.4, partes: g.userData.parts ?? {} };
  });
  const LUZES = 16;
  const vagalumes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.045), curve(new THREE.MeshBasicMaterial({ color: '#ffe98a', fog: false })), LUZES);
  vagalumes.frustumCulled = false;
  vagalumes.visible = false;
  scene.add(vagalumes);

  // ---------- luz ----------
  const hemi = new THREE.HemisphereLight(), sol = new THREE.DirectionalLight();
  const MEIO = 11, MAPA = 1024;
  sol.castShadow = true;
  sol.shadow.mapSize.set(MAPA, MAPA);
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.035;
  Object.assign(sol.shadow.camera, { left: -MEIO, right: MEIO, top: MEIO, bottom: -MEIO, near: 1, far: 48 });
  sol.shadow.camera.updateProjectionMatrix();
  scene.add(hemi, sol, sol.target);
  const dir = new THREE.Vector3(), lado = new THREE.Vector3(), alto = new THREE.Vector3(), CIMA = new THREE.Vector3(0, 1, 0);
  function ilumina() {
    const h = ((ctx.state.minutes / 60) % 24 + 24) % 24;
    let i = 0;
    while (i < HORAS.length - 2 && h >= HORAS[i + 1].h) i++;
    const a = HORAS[i], b = HORAS[i + 1], t = suave(a.h, b.h, h);
    scene.fog.color.lerpColors(a.nevoa, b.nevoa, t);
    scene.background.copy(scene.fog.color);
    hemi.color.lerpColors(a.cima, b.cima, t);
    hemi.groundColor.lerpColors(a.baixo, b.baixo, t);
    hemi.intensity = a.amb + (b.amb - a.amb) * t;
    sol.color.lerpColors(a.sol, b.sol, t);
    sol.intensity = a.forca + (b.forca - a.forca) * t;
    escuro.value = h < 12 ? 1 - suave(5.6, 6.6, h) : suave(17.6, 18.8, h);
    // de leste a oeste, sempre um pouco ao sul; o centro da sombra anda em passos de 1 texel para a borda não tremer
    const g = ((h - 6) / 12) * Math.PI, p = ctx.player.pos, texel = (MEIO * 2) / MAPA, olho = ctx.cam?.yaw ?? 0;
    dir.set(Math.cos(g) * 0.8, 0.72 + 0.35 * Math.abs(Math.sin(g)), 0.5).normalize();
    lado.crossVectors(CIMA, dir).normalize();
    alto.crossVectors(dir, lado);
    const px = p.x - 2.5 * Math.sin(olho), pz = p.z - 2.5 * Math.cos(olho); // um pouco adiante do jogador, para onde a câmera olha
    const u = Math.round((px * lado.x + pz * lado.z) / texel) * texel, v = Math.round((px * alto.x + pz * alto.z) / texel) * texel;
    sol.target.position.set(0, 0, 0).addScaledVector(lado, u).addScaledVector(alto, v).addScaledVector(dir, px * dir.x + pz * dir.z);
    sol.position.copy(sol.target.position).addScaledVector(dir, 24);
  }

  function anima(dt) {
    tempo.value = (tempo.value + dt) % 600;
    const t = tempo.value;
    for (const b of borboletas) {
      const k = t * 0.5 + b.fase;
      const x = b.cx + Math.sin(k) * 1.7 + Math.sin(k * 2.7) * 0.4, z = b.cz + Math.cos(k * 0.8) * 1.2;
      if (Math.abs(x - b.x) + Math.abs(z - b.z) > 1e-4) b.g.rotation.y = Math.atan2(x - b.x, z - b.z);
      b.x = x; b.z = z;
      b.g.position.set(x, 1 + Math.sin(k * 3.1) * 0.22, z);
      const asa = Math.sin(t * 17 + b.fase) * 0.9;
      if (b.partes.wingL) b.partes.wingL.rotation.z = asa;
      if (b.partes.wingR) b.partes.wingR.rotation.z = -asa;
    }
    const noite = escuro.value;
    vagalumes.visible = noite > 0.05;
    if (vagalumes.visible) {
      for (let i = 0; i < LUZES; i++) {
        const k = t * 0.35 + i * 1.7, casa = i % 4 === 3 ? RUINA : LAGO;
        aux.position.set(casa.x + Math.cos(i * 2.4) * 4.2 + Math.sin(k) * 0.7, 0.7 + Math.sin(k * 1.7) * 0.35, casa.z + Math.sin(i * 2.4) * 3.2 + Math.cos(k * 1.2) * 0.6);
        aux.rotation.set(0, k, 0);
        aux.scale.setScalar(Math.max(0.01, noite * (0.55 + 0.45 * Math.sin(t * 2.2 + i * 2))));
        aux.updateMatrix();
        vagalumes.setMatrixAt(i, aux.matrix);
      }
      vagalumes.instanceMatrix.needsUpdate = true;
    }
    abre += ((aberto ? 1 : 0) - abre) * Math.min(1, dt * 9);
    if (tampa) tampa.rotation.x = -1.1 * abre;
  }

  // ---------- coisas para ver ----------
  const veja = (...falas) => { let i = 0; return () => ctx.ui.toast(falas[i++ % falas.length]); };
  const pontoBau = { id: 'bau', x: BAU.x, z: BAU.z + 0.6, r: 0.75, label: 'Abrir o baú', run: abreBau };
  const interactables = [
    { id: 'agua', x: -10.3, z: 7.1, r: 1.1, label: 'Beber água', run: () => { ctx.audio.play('drink'); ctx.combate?.curar(8); ctx.ui.toast('Água fresquinha! Que alívio.'); } },
    { id: 'tenda', x: 10, z: 14.9, r: 1, label: 'Espiar a tenda', run: veja('Tem uma rede, um chapéu e meio pote de geleia de cacto.', 'Um bilhete: "Fui ver as estrelas. Volto quando elas dormirem."') },
    { id: 'ossada', x: 15.2, z: 1.9, r: 1.2, label: 'Olhar a ossada', run: veja('Que costelão! Devia ser um bicho que amava tomar sol.', 'Alguém pendurou uma plaquinha: "Não é comida. Ass.: Tatuzão".') },
    { id: 'coluna', x: 3.6, z: -1, r: 0.8, label: 'Ler a coluna', run: veja('As letras dizem: "Pise macio. Tem gente dormindo lá na frente."') },
    { id: 'arco', x: -14.2, z: -12.3, r: 0.9, label: 'Olhar o arco', run: veja('Um arco sem parede nem porta. Mesmo assim, dá vontade de entrar.', 'Alguém riscou na pedra: "Aqui morava muita gente alegre".') },
    { id: 'arco2', x: 14.6, z: -11.7, r: 0.9, label: 'Olhar o arco', run: veja('O vento passa por aqui e assobia uma musiquinha.') },
    pontoBau,
  ];
  const dia = () => (ctx.state.deserto ??= { visitas: 0, vencidos: 0, guardiao: 0 });
  /** Uma vez por dia do jogo. */
  function abreBau() {
    if (aberto) { ctx.ui.toast('Vazio. Quem sabe amanhã tem mais?'); return; }
    aberto = true;
    dia().bau = ctx.state.day;
    pontoBau.label = 'Olhar o baú';
    ctx.combate?.premio?.('bau', BAU.x, BAU.z + 0.4);
    ctx.save?.mark();
  }

  return {
    id: 'portal', nome: 'Deserto Dourado', aberto: true, piso: 1, scene, colliders, interactables,
    size: { x: X, z: Z }, bounds: { x0: -X + RAIO, x1: X - RAIO, z0: -Z + RAIO, z1: Z - RAIO },
    spawn: { x: PORTAL.x, z: PORTAL.z + 2.2, rot: 0 },
    exit: { x: PORTAL.x, z: PORTAL.z + 1, r: 1.05, label: 'Voltar para a vila' },
    trilha: curvas[0], borboletas, vasos,
    get noite() { return escuro.value; },
    /** Chamado por main.js com a tela escura. */
    entra() {
      const d = dia();
      d.visitas = (d.visitas || 0) + 1;
      aberto = d.bau === ctx.state.day;
      abre = aberto ? 1 : 0;
      pontoBau.label = aberto ? 'Olhar o baú' : 'Abrir o baú';
      for (const v of vasos) poeVaso(v, true);
    },
    /** Quebra o vaso (o prêmio é de combate.js). */
    quebra(v) { poeVaso(v, false); },
    /** Tira o ponto o = {x,z} de raio r de dentro dos colisores e dos limites; true se encostou em algo. */
    corrige(o, r) {
      let bateu = false;
      for (let passo = 0; passo < 2; passo++) {
        for (const c of colliders) {
          if (o.x < c.x0 - r || o.x > c.x1 + r || o.z < c.z0 - r || o.z > c.z1 + r || c === o.corpo) continue;
          const px = clamp(o.x, c.x0, c.x1), pz = clamp(o.z, c.z0, c.z1), dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz);
          if (d >= r) continue;
          bateu = true;
          if (d > 1e-5) { o.x = px + (dx / d) * r; o.z = pz + (dz / d) * r; } else { // centro dentro: sai pelo lado mais perto
            const s = [o.x - c.x0, c.x1 - o.x, o.z - c.z0, c.z1 - o.z], m = Math.min(s[0], s[1], s[2], s[3]);
            if (m === s[0]) o.x = c.x0 - r; else if (m === s[1]) o.x = c.x1 + r; else if (m === s[2]) o.z = c.z0 - r; else o.z = c.z1 + r;
          }
        }
        const x = clamp(o.x, -X + r, X - r), z = clamp(o.z, -Z + r, Z - r);
        if (x !== o.x || z !== o.z) { bateu = true; o.x = x; o.z = z; }
      }
      return bateu;
    },
    update(dt) { anima(dt); ilumina(); },
  };
}

// ---------------------------------------------------------------- CHÃO
const MX = 60, MZ = 52; // metros cobertos pelo mapa de desenho

function altura(x, z) {
  let h = 0;
  for (const [cx, cz, a, b, H] of DUNAS) {
    const k = 1 - ((x - cx) / a) ** 2 - ((z - cz) / b) ** 2;
    if (k > 0) h = Math.max(h, H * k * k * (3 - 2 * k));
  }
  const e = Math.max(Math.abs(x) - X - 0.2, -z - Z - 0.2, z - Z - 0.3);
  if (e <= 0) return h;
  const crista = 0.5 + 0.5 * Math.sin(x * 0.23 + Math.sin(z * 0.17 + 1) * 1.6 + z * 0.31);
  return h + suave(0, 6, e) * (1 + 2.1 * crista) + suave(6, 16, e) * 1.6; // dunas nos quatro lados: a câmera gira
}

function criaChao({ trilhaD, lagoD, tempo }) {
  const w = 86, d = 78, geo = new THREE.PlaneGeometry(w, d, 112, 102).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, altura(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  geo.deleteAttribute('uv');

  // Mapa: r = distância da trilha, g = distância da água, b = distância das lajes, a = sombra de contato das peças.
  const W = 240, H = 208, px = new Uint8Array(W * H * 4), byte = (v) => Math.round(clamp(v, 0, 1) * 255);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = ((i + 0.5) / W - 0.5) * MX, z = ((j + 0.5) / H - 0.5) * MZ, k = (j * W + i) * 4;
    px[k] = byte(trilhaD(x, z) / 4);
    px[k + 1] = byte((lagoD(x, z) + 2) / 6);
    px[k + 2] = byte((Math.min(Math.hypot(x - CLAREIRA.x, z - CLAREIRA.z) - CLAREIRA.r, Math.hypot(x - RUINA.x, z - RUINA.z) - RUINA.r, Math.hypot((x - PORTAL.x) * 0.8, z - PORTAL.z - 0.7) - 1.9) + 2) / 6);
    let s = 0;
    for (const [nome, a, b, giro = 0, e = 1] of CENARIO) {
      const c = COLIDE[nome];
      if (!c || Math.abs(a - x) > 2.5 || Math.abs(b - z) > 2.5) continue;
      const [cw, cd] = typeof c === 'number' ? [c, c] : Math.round(giro / Q) % 2 ? [c[1], c[0]] : c;
      s = Math.max(s, 1 - suave(0.7, 1.75, Math.hypot((x - a) / (cw * e + 0.12), (z - b) / (cd * e + 0.12))));
    }
    px[k + 3] = byte(s);
  }
  const mapa = new THREE.DataTexture(px, W, H);
  mapa.magFilter = mapa.minFilter = THREE.LinearFilter;
  mapa.needsUpdate = true;

  const mat = curve(new THREE.MeshLambertMaterial());
  const dobra = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    dobra(sh, r);
    Object.assign(sh.uniforms, { uMapa: { value: mapa }, uRuido: { value: ruido() }, uTempo: tempo });
    sh.vertexShader = `varying vec3 vP;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = transformed;')}`;
    sh.fragmentShader = CHAO_GLSL + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = pintaDeserto();');
  };
  mat.customProgramCacheKey = () => 'curva-deserto';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Ruído que se repete sem emenda, em 4 escalas (uma por canal). */
function ruido() {
  const L = 128, px = new Uint8Array(L * L * 4);
  const valor = (x, y, n, s) => {
    const X0 = Math.floor(x), Y0 = Math.floor(y), u = suave(0, 1, x - X0), v = suave(0, 1, y - Y0), h = (a, b) => hash(((a % n) + n) % n, ((b % n) + n) % n, s);
    return (h(X0, Y0) * (1 - u) + h(X0 + 1, Y0) * u) * (1 - v) + (h(X0, Y0 + 1) * (1 - u) + h(X0 + 1, Y0 + 1) * u) * v;
  };
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) for (let c = 0; c < 4; c++) {
    let v = 0, a = 0.55, n = 4 + c * 2;
    for (let o = 0; o < 4; o++) { v += a * valor((i / L) * n, (j / L) * n, n, 50 + c * 7 + o); a *= 0.5; n *= 2; }
    px[(j * L + i) * 4 + c] = Math.round(clamp(v / 1.03, 0, 1) * 255);
  }
  const t = new THREE.DataTexture(px, L, L);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const glsl = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const CHAO_GLSL = `
uniform sampler2D uMapa; uniform sampler2D uRuido; uniform float uTempo; varying vec3 vP;
vec3 pintaDeserto() {
  vec2 p = vP.xz;
  vec4 m = texture2D(uMapa, p / vec2(${MX}.0, ${MZ}.0) + 0.5);
  vec4 a = texture2D(uRuido, p * 0.031), b = texture2D(uRuido, p * 0.13 + 0.37), c = texture2D(uRuido, p * 0.61);
  float perto = 1.0 - smoothstep(0.02, 0.07, fwidth(p.y));
  // areia: manchas largas de mel, pêssego e creme
  vec3 areia = mix(${glsl('#f1d096')}, ${glsl('#eabf7c')}, smoothstep(0.35, 0.68, a.r));
  areia = mix(areia, ${glsl('#f2c79a')}, 0.6 * smoothstep(0.5, 0.75, a.g));
  areia = mix(areia, ${glsl('#fbe3ae')}, 0.55 * smoothstep(0.52, 0.8, b.b));
  areia = mix(areia, ${glsl('#fce6b6')}, 0.6 * smoothstep(0.3, 2.6, vP.y));
  // ondinhas do vento, com um lado claro e outro escuro; somem em manchas
  float f = p.x * 0.55 + p.y * 2.3 + 5.5 * (a.b - 0.5) + 3.0 * (b.r - 0.5);
  float g = f * 3.4 + 0.8 * sin(p.x * 0.7), onda = sin(g + 0.55 * sin(g)), sopro = smoothstep(0.36, 0.6, b.g); // lado do vento longo, lado de trás curto
  areia = mix(areia, ${glsl('#d99f62')}, perto * mix(0.05, 0.34, sopro) * smoothstep(0.1, -0.95, onda));
  areia = mix(areia, ${glsl('#fff0cc')}, perto * mix(0.05, 0.4, sopro) * smoothstep(0.35, 1.0, onda));
  areia *= 1.0 + 0.07 * perto * (c.a - 0.5);
  // véu de areia que corre com o vento
  float veu = texture2D(uRuido, vec2(p.x * 0.05 - uTempo * 0.035, p.y * 0.21)).r;
  areia = mix(areia, ${glsl('#fff0c8')}, 0.2 * smoothstep(0.6, 0.8, veu));

  // lajes das ruínas, do portal e da clareira, com areia por cima
  float laje = m.b * 6.0 - 2.0 + 1.3 * (b.r - 0.5) + 0.5 * (c.g - 0.5);
  float k = 1.0 - smoothstep(-0.25, 0.15, laje);
  if (k > 0.0) {
    vec2 q, id; vec2 tam;
    vec2 r = p - vec2(${CLAREIRA.x.toFixed(1)}, ${CLAREIRA.z.toFixed(1)});
    if (length(r) < 6.5) { // em anéis
      float raio = length(r), anel = floor(raio / 0.95), n = max(3.0, floor(anel * 6.0 + 3.0));
      float g = atan(r.y, r.x) / 6.2832 * n + anel * 0.37;
      id = vec2(anel, mod(floor(g), n)); q = vec2(fract(raio / 0.95), fract(g)); tam = vec2(0.95, max(0.6, 6.2832 * raio / n));
    } else {
      q = p / vec2(1.15, 0.92); q.x += 0.5 * mod(floor(q.y), 2.0) + 0.04 * sin(p.y * 3.0); id = floor(q); q = fract(q); tam = vec2(1.15, 0.92);
    }
    vec4 s = texture2D(uRuido, id * vec2(0.173, 0.311) + 0.05);
    vec3 pedra = mix(${glsl('#dcbf95')}, ${glsl('#c9a27c')}, smoothstep(0.3, 0.7, s.r));
    pedra = mix(pedra, ${glsl('#e8d3ab')}, 0.7 * smoothstep(0.55, 0.75, s.g));
    vec2 e = min(q, 1.0 - q) * tam;
    float beira = min(e.x, e.y) - 0.03 * c.r;
    pedra *= 0.94 + 0.12 * c.b;
    pedra *= 1.0 + 0.12 * (smoothstep(0.1, 0.05, min(q.x * tam.x, q.y * tam.y)) - smoothstep(0.1, 0.05, min((1.0 - q.x) * tam.x, (1.0 - q.y) * tam.y)));
    pedra = mix(${glsl('#c0946a')}, pedra, smoothstep(0.012, 0.045, beira));
    float coberta = smoothstep(0.53, 0.66, b.a + 0.18 * (c.r - 0.5)); // montinhos de areia
    areia = mix(areia, mix(pedra, areia * 0.98, coberta), k);
  }

  // trilha: terra batida mais clara no meio, beirada gasta e pedrinhas
  float t = m.r * 4.0 + 1.1 * (b.b - 0.5) + 0.35 * (c.b - 0.5);
  float batida = (1.0 - smoothstep(0.62, 0.95, t)) * (1.0 - 0.85 * k);
  vec3 terra = mix(${glsl('#cf9360')}, ${glsl('#dda976')}, smoothstep(0.35, 0.7, b.g));
  terra = mix(terra, ${glsl('#e9c290')}, 0.5 * (1.0 - smoothstep(0.0, 0.5, t)));
  terra *= 1.0 + 0.16 * perto * (c.r - 0.5);
  vec2 gp = p * 1.6; // uma pedrinha por quadrado, em algumas; redondas e com um lado na sombra
  vec4 h = fract(texture2D(uRuido, (floor(gp) * vec2(0.137, 0.219) + 0.004)) * 7.0);
  vec2 rp = fract(gp) - 0.5 - (h.rg - 0.5) * 0.6;
  float tp = (0.05 + 0.09 * h.b) * step(0.62, h.a), dp = length(rp * vec2(1.0, 1.25)) - tp;
  terra *= 1.0 - 0.25 * perto * (1.0 - smoothstep(0.0, 0.05, length((rp - vec2(-0.02, 0.03)) * vec2(1.0, 1.25)) - tp)) * step(0.01, tp);
  terra = mix(terra, mix(${glsl('#c9a682')}, ${glsl('#f0dcbb')}, smoothstep(-0.1, 0.08, rp.x - rp.y)), perto * (1.0 - smoothstep(-0.01, 0.015, dp)) * step(0.01, tp));
  areia = mix(areia, terra, batida);
  areia *= 1.0 - 0.13 * (1.0 - smoothstep(0.0, 0.16, abs(t - 0.86))) * (1.0 - k);

  // oásis: verde, areia molhada e água
  float d = m.g * 6.0 - 2.0 + 0.35 * (b.r - 0.5);
  if (d < 2.6) {
    float mato = (1.0 - smoothstep(0.9, 1.7, d + 1.4 * (b.g - 0.5))) * (1.0 - batida);
    vec3 grama = mix(${glsl('#a9c95c')}, ${glsl('#84b84f')}, smoothstep(0.35, 0.65, c.r));
    areia = mix(areia, grama, 0.9 * mato);
    areia = mix(areia, ${glsl('#c99a5e')}, 0.75 * (1.0 - smoothstep(0.1, 0.42, d)));
    float w = 0.05 * sin(p.x * 2.1 + uTempo * 1.2) + 0.05 * sin(p.y * 2.7 - uTempo);
    float fundo = -d + 0.35 * (a.r - 0.5);
    vec3 agua = mix(${glsl('#9be4d6')}, ${glsl('#4cc4cf')}, smoothstep(0.1, 0.8, fundo));
    agua = mix(agua, ${glsl('#2f9fbd')}, smoothstep(0.8, 1.9, fundo));
    vec2 u = vec2(uTempo * 0.012, -uTempo * 0.009);
    float rede = texture2D(uRuido, p * 0.33 + u + 0.05 * c.rg).r;
    agua += 0.16 * perto * smoothstep(0.07, 0.0, abs(rede - 0.5)) * vec3(0.8, 1.0, 0.95);
    float brilho = smoothstep(0.66, 0.74, texture2D(uRuido, vec2(p.x * 0.16, p.y * 0.8) - u * 2.0).g);
    agua += 0.2 * brilho;
    agua = mix(agua, ${glsl('#fbfff4')}, 0.9 * (1.0 - smoothstep(0.03, 0.09, abs(d + 0.07 + w * 0.7))));
    areia = mix(agua, areia, smoothstep(-0.02, 0.03, d));
  }
  return areia * (1.0 - 0.3 * m.a);
}
`;

// ---------------------------------------------------------------- PORTAL E PROVISÓRIOS
/** Redemoinho de luz do portal; não depende da luz do dia. */
export function materialVortice(tempo) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTempo: tempo, uCurve: curveUniform, uFocus: focusUniform },
    vertexShader: `uniform float uCurve; uniform float uFocus; varying vec2 vQ;
      void main() { vQ = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = max(0.0, -mv.z - uFocus); mv.y -= uCurve * d * d; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTempo; varying vec2 vQ;
      void main() {
        float r = clamp(length(vQ) / 0.78, 0.0, 1.0), g = atan(vQ.y, vQ.x);
        float braco = 0.5 + 0.5 * sin(g * 3.0 + r * 7.5 - uTempo * 1.6), fino = 0.5 + 0.5 * sin(g * 5.0 - r * 11.0 - uTempo * 2.3);
        vec3 cor = mix(${glsl('#ffb14a')}, ${glsl('#ff8f6b')}, smoothstep(0.2, 1.0, r));
        cor = mix(cor, ${glsl('#ffe7a0')}, smoothstep(0.55, 0.95, braco) * (0.4 + 0.6 * r));
        cor = mix(cor, ${glsl('#8fe0d2')}, 0.55 * smoothstep(0.75, 1.0, fino) * r);
        cor = mix(${glsl('#fffbe6')}, cor, smoothstep(0.0, 0.42, r + 0.06 * sin(uTempo * 2.0)));
        gl_FragColor = vec4(cor, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Desenho simples para um modelo que ainda não existe em deserto.glb. */
function provisorio(nome) {
  const bola = nome === 'seixo', g = bola ? new THREE.SphereGeometry(0.13, 11, 7).scale(1.2, 0.62, 0.95) : new THREE.CapsuleGeometry(0.3, 0.6, 3, 10).translate(0, 0.6, 0);
  const n = g.attributes.position.count, size = 4, c = new THREE.Color(bola ? '#d8b892' : '#c99a62'), cores = new Float32Array(n * size).fill(1);
  for (let i = 0; i < n; i++) { cores[i * size] = c.r; cores[i * size + 1] = c.g; cores[i * size + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cores, size));
  g.computeVertexNormals();
  return g;
}
