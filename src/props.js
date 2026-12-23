// Objetos do mundo: plantas e peças repetidas em instâncias; construções como malhas próprias (corpo, porta, água).
// Só o que está perto do jogador é desenhado (ver varredura de distância em `sweep`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellX, cellZ, hash, clamp, damp } from './core.js';
import { curve } from './material.js';
import { flatLeaves } from './grass.js';
import { BUILDINGS, isBuilding } from './data/buildings.js';

const POP = 0.32, SHAKE = 0.6;
// Construções somem além de FAR_B do ponto olhado (o motor ainda corta pela câmera); o resto, fora do chão visível.
const FAR = 24, FAR_B = 38, SOUTH = 15, STEP = 0.8;
const MARGIN = 3.5; // m de folga em volta da tela: sombras que entram, copas altas e o passo entre varreduras
const FLOWERS = ['flower_red', 'flower_yellow', 'flower_blue', 'flower_pink', 'flower_white', 'flower_purple'];
const SWAY = new Set(['tree', 'sapling', 'sprout', 'bush', 'palm', 'pine', ...FLOWERS]);
const NATURAL = new Set(['sapling', 'sprout', 'bush', 'rock', 'shell', 'palm', 'pine', ...FLOWERS]);
const JITTER = new Set(['sapling', 'sprout', 'shell', ...FLOWERS]);      // saem um pouco do centro da célula
const NO_SHADOW = new Set(['sprout', 'shell', 'fruit', 'fence', 'fence_white', 'sign', 'flowerpot', 'mailbox', 'crate', ...FLOWERS]); // miúdos: cada tipo custaria um desenho a mais
// Desenhos alternativos do mesmo tipo (escolhidos pela célula) e quanto a cor varia de planta para planta.
const LOOKS = { tree: ['tree', 'tree_b'], bush: ['bush', 'bush_b'], rock: ['rock', 'rock_b', 'rock_c'] };
const TINT = { tree: 1, sapling: 0.7, bush: 0.8, pine: 0.8, palm: 0.6, rock: 0.25 };
const LEAF = { tree: '#7cc65a', palm: '#7cc65a', pine: '#5aa866' };

/** Modelo a desenhar conforme tipo e estágio. */
function modelOf(o) {
  if (o.type === 'tree') return ['sprout', 'sapling', 'tree'][clamp(o.stage ?? 2, 0, 2)];
  if (o.type.startsWith('flower_')) return (o.stage ?? 1) < 1 ? 'sprout' : o.type;
  return o.type;
}

export function createProps(ctx) {
  const { world, assets, scene, events } = ctx;
  const group = new THREE.Group();
  group.name = 'objetos';
  scene.add(group);

  // ---------- materiais ----------
  const uTime = { value: 0 };
  const uSeen = { value: new THREE.Vector4(0, 0, -1, 0) }; // jogador visto da câmera (x, y, z) e raio da abertura
  /** O que fica entre a câmera e o jogador abre um furinho pontilhado: telhado e copa nunca o escondem. */
  function seeThrough(m) {
    const base = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (sh, r) => {
      base(sh, r);
      sh.uniforms.uSeen = uSeen;
      sh.fragmentShader = 'uniform vec4 uSeen;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float deep = -uSeen.z;
        vec3 rel = -vViewPosition - uSeen.xyz; // câmera inclinada 42°: separa em altura e distância ao sul
        float up = rel.y * 0.743 + rel.z * 0.669, south = rel.z * 0.743 - rel.y * 0.669;
        if (uSeen.w > 0.0 && up > 0.0 && south > 0.25) {
          vec2 off = -vViewPosition.xy / vViewPosition.z - uSeen.xy / deep;
          float open = (1.0 - smoothstep(0.6, 1.0, length(off) * deep / uSeen.w)) * smoothstep(0.0, 0.35, up) * smoothstep(0.25, 0.6, south);
          float dots = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
          if (dots < open * 1.02) discard;
        } }`);
    };
    m.customProgramCacheKey = () => key + '-furo';
  }
  const still = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const leafy = curve(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const bend = leafy.onBeforeCompile;
  leafy.onBeforeCompile = (sh, r) => {
    bend(sh, r);
    flatLeaves(sh);
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float ph = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 0.9;
        float gust = 0.7 + 0.6 * sin(uTime * 0.55 + instanceMatrix[3].x * 0.4 + instanceMatrix[3].z * 0.25);
        float k = (0.014 * max(transformed.y, 0.0) + 0.045 * clamp(transformed.y - 0.04, 0.0, 0.4)) * gust;
        // cada folha treme um pouco (só o verde: tronco e pétala não)
        float leaf = step(color.r, color.g) * 0.013 * smoothstep(0.15, 0.6, transformed.y) * gust;
        transformed += leaf * vec3(sin(uTime * 3.4 + position.y * 17.0 + position.x * 11.0), sin(uTime * 4.1 + position.x * 19.0 + position.z * 13.0),
          sin(uTime * 3.0 + position.z * 15.0));
        transformed.x += k * sin(uTime * 1.5 + ph);
        transformed.z += k * 0.6 * sin(uTime * 1.1 + ph * 1.7); }
      #endif`,
    );
  };
  leafy.customProgramCacheKey = () => 'curva-folha';
  // Janelas e lâmpadas: o atributo aGlow (0 ou 1) diz quem acende, assim corpo e luz saem num desenho só.
  const glow = curve(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffc766', emissiveIntensity: 0 }));
  const bendGlow = glow.onBeforeCompile;
  glow.onBeforeCompile = (sh, r) => {
    bendGlow(sh, r);
    sh.vertexShader = 'attribute float aGlow;\nvarying float vGlow;\n'
      + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = 'varying float vGlow;\n'
      + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vGlow;');
  };
  glow.customProgramCacheKey = () => 'curva-luz';
  // Água do chafariz: anéis claros que se abrem do centro.
  const water = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const bendWater = water.onBeforeCompile;
  water.onBeforeCompile = (sh, r) => {
    bendWater(sh, r);
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'varying vec3 vPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPos = transformed;');
    sh.fragmentShader = 'uniform float uTime;\nvarying vec3 vPos;\n' + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      { float r = length(vPos.xz) + 0.03 * sin(atan(vPos.z, vPos.x) * 5.0 + uTime);
        float w = sin(r * 17.0 - uTime * 3.2 + vPos.y * 12.0);
        diffuseColor.rgb += 0.22 * smoothstep(0.55, 0.95, w); }`,
    );
  };
  water.customProgramCacheKey = () => 'curva-agua';

  /** Junta numa geometria só as partes do modelo (menos porta e água), com aGlow nas que acendem. */
  /** Triângulos grandes primeiro no índice: a sombra desenha só eles (telha, tijolo e folha não mudam o contorno). */
  function bigFirst(geo) {
    const idx = geo.index.array, p = geo.attributes.position, big = [], tiny = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < idx.length; i += 3) {
      a.fromBufferAttribute(p, idx[i]); b.fromBufferAttribute(p, idx[i + 1]).sub(a); c.fromBufferAttribute(p, idx[i + 2]).sub(a);
      (b.cross(c).length() > 0.03 ? big : tiny).push(idx[i], idx[i + 1], idx[i + 2]);
    }
    geo.index.array.set([...big, ...tiny]);
    geo.userData.sombra = big.length;
  }
  function shadowBig(mesh) {
    const { geometry: g } = mesh;
    if (!g.userData.sombra) return;
    mesh.onBeforeShadow = () => g.setDrawRange(0, g.userData.sombra);
    mesh.onAfterShadow = () => g.setDrawRange(0, Infinity);
  }
  const litGeos = new Map();
  function litGeo(name) {
    if (litGeos.has(name)) return litGeos.get(name);
    const root = assets.make(name), list = [];
    root.updateMatrixWorld(true);
    const { door, water: wet, windows, bulb } = root.userData.parts;
    const inside = (m, top) => { for (let o = m; o; o = o.parent) if (o === top) return true; return false; };
    root.traverse((m) => {
      if (!m.isMesh || (door && inside(m, door)) || (wet && inside(m, wet))) return;
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      const on = (windows && inside(m, windows)) || (bulb && inside(m, bulb)) ? 1 : 0;
      g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(on), 1));
      list.push(g);
    });
    const geo = mergeGeometries(list);
    for (const g of list) g.dispose();
    if (isBuilding(name)) bigFirst(geo);
    litGeos.set(name, geo);
    return geo;
  }
  /** Folga na esfera de recorte: a curvatura do mundo abaixa o que está longe (até ~8 m a 35 m da câmera). */
  function loosen(geo) {
    if (geo.userData.folga) return;
    geo.userData.folga = true;
    geo.computeBoundingSphere();
    geo.boundingSphere.center.y -= 3;
    geo.boundingSphere.radius += 5;
  }

  for (const m of [still, leafy, glow]) seeThrough(m);

  // ---------- lotes de instâncias ----------
  const batches = new Map(), hue = new THREE.Color();

  function newMesh(b, cap) {
    const m = new THREE.InstancedMesh(b.geo, b.mat, cap);
    m.castShadow = b.shadow;
    m.receiveShadow = b.receive;
    m.frustumCulled = false; // a curvatura e as instâncias enganam o recorte do motor
    m.visible = false;
    m.name = b.name;
    if (b.tint) m.setColorAt(0, hue.set('#ffffff'));
    group.add(m);
    return m;
  }
  function getBatch(name) {
    let b = batches.get(name);
    if (!b) {
      const lamp = name === 'lamp';
      b = {
        name, geo: lamp ? litGeo(name) : assets.geo(name), mat: lamp ? glow : SWAY.has(name.replace(/_[bc]$/, '')) ? leafy : still, tint: 0,
        shadow: !NO_SHADOW.has(name), receive: name !== 'fruit', recs: [], cap: 16, mesh: null, // recs: só os visíveis
      };
      b.tint = TINT[name.replace(/_[bc]$/, '')] ?? 0;
      b.mesh = newMesh(b, b.cap);
      batches.set(name, b);
    }
    return b;
  }
  function reserve(b, n) {
    if (n <= b.cap) return;
    while (b.cap < n) b.cap *= 2;
    const old = b.mesh;
    b.mesh = newMesh(b, b.cap);
    b.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    b.mesh.instanceMatrix.needsUpdate = true;
    if (b.tint) {
      b.mesh.instanceColor.array.set(old.instanceColor.array);
      b.mesh.instanceColor.needsUpdate = true;
    }
    group.remove(old);
    old.dispose();
  }
  function setCount(b, n) {
    b.mesh.count = n;
    b.mesh.visible = n > 0;
  }

  // ---------- frutas: posição na copa achada por raio contra o próprio modelo ----------
  const fruitSpots = {};
  let fruitCenter = null;
  function findFruitSpots(look) {
    const tree = assets.geo(look), fruit = assets.geo('fruit');
    tree.computeBoundingBox();
    fruit.computeBoundingBox();
    fruitCenter = fruit.boundingBox.getCenter(new THREE.Vector3());
    const top = tree.boundingBox.max.y;
    const mesh = new THREE.Mesh(tree, leafy), ray = new THREE.Raycaster();
    fruitSpots[look] = [[-0.8, 0.56], [0.75, 0.52], [0.05, 0.68]].map(([a, f]) => {
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const from = dir.clone().multiplyScalar(6);
      from.y = top * f;
      ray.set(from, dir.clone().negate());
      const hit = ray.intersectObject(mesh, false)[0];
      return hit ? hit.point.clone().addScaledVector(dir, 0.03) : new THREE.Vector3(dir.x * 0.5, top * f, dir.z * 0.5);
    });
    tree.boundingSphere = null;
  }

  // ---------- registros ----------
  const recs = new Map();      // id → registro
  const active = new Set();    // registros com animação em andamento
  const halos = [];            // registros que têm halo no chão
  const doors = new Set();     // { obj, node, base, sign, goal }

  const mat = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  const fruitPos = new THREE.Vector3(), fruitMat = new THREE.Matrix4();

  function place(r) {
    const o = r.obj, def = r.def, natural = NATURAL.has(r.model), j = JITTER.has(r.model) ? 0.14 : 0;
    r.x = cellX(o.cx) + (def ? (def.w - 1) / 2 : 0) + (hash(o.cx, o.cz, 21) - 0.5) * 2 * j;
    r.z = cellZ(o.cz) + (def ? (def.d - 1) / 2 : 0) + (hash(o.cx, o.cz, 22) - 0.5) * 2 * j;
    r.y = world.topY(o.cx, o.cz);
    if (r.model === 'tree') {
      r.yaw = (hash(o.cx, o.cz, 23) - 0.5) * 0.9; // gira pouco: as frutas ficam viradas para a câmera
      r.size = 0.9 + hash(o.cx, o.cz, 24) * 0.22;
    } else if (natural) {
      r.yaw = hash(o.cx, o.cz, 23) * Math.PI * 2;
      r.size = 0.9 + hash(o.cx, o.cz, 24) * 0.2;
    } else {
      r.yaw = def ? 0 : (o.rot || 0) * Math.PI / 2; // construção olha sempre para +Z
      r.size = 1;
    }
  }

  /** Monta a matriz do registro em `mat`, com pop e sacudida. */
  function compose(r) {
    let s = r.size, sy = s, tilt = 0;
    if (r.pop > 0) {
      const f = 1 - r.pop / POP;
      const k = f < 0.6 ? 1.15 * Math.sin(f / 0.6 * Math.PI / 2) : 1.15 - 0.15 * (f - 0.6) / 0.4;
      s *= Math.max(0.001, k);
      sy = s * (f < 0.6 ? 1.08 : 1);
    }
    if (r.shake > 0) {
      const k = r.shake / SHAKE;
      tilt = Math.sin((1 - k) * Math.PI * 6) * 0.11 * k;
    }
    quat.setFromEuler(eul.set(0, r.yaw, tilt, 'ZYX')); // inclina no eixo do mundo, depois de girar
    mat.compose(pos.set(r.x, r.y, r.z), quat, scl.set(s, sy, s));
  }
  function write(r) {
    if (!r.node && r.slot < 0) return; // longe: será escrito quando voltar
    compose(r);
    if (r.node) {
      r.node.position.copy(pos);
      r.node.quaternion.copy(quat);
      r.node.scale.copy(scl);
    } else {
      r.batch.mesh.setMatrixAt(r.slot, mat);
      r.batch.mesh.instanceMatrix.needsUpdate = true;
      const { tint } = r.batch;
      if (tint) { // mais amarelada ou mais azulada, mais clara ou mais escura
        const a = (hash(r.obj.cx, r.obj.cz, 25) - 0.5) * tint, l = 1 + (hash(r.obj.cx, r.obj.cz, 26) - 0.5) * 0.16 * tint;
        r.batch.mesh.setColorAt(r.slot, hue.setRGB(l * (1 + 0.26 * a), l * (1 + 0.04 * a), l * (1 - 0.3 * a)));
        r.batch.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  let fruitDirty = false;
  function writeFruits() {
    fruitDirty = false;
    let need = 0;
    for (const r of recs.values()) if (r.model === 'tree' && r.vis) need += clamp(r.obj.fruit || 0, 0, 3);
    if (!need && !batches.has('fruit')) return;
    const b = getBatch('fruit');
    reserve(b, need);
    let i = 0;
    for (const r of recs.values()) {
      if (r.model !== 'tree' || !r.vis) continue;
      const n = clamp(r.obj.fruit || 0, 0, 3);
      if (!n) continue;
      if (!fruitSpots[r.batch.name]) findFruitSpots(r.batch.name);
      compose(r);
      for (let k = 0; k < n; k++) {
        fruitPos.copy(fruitSpots[r.batch.name][k]).sub(fruitCenter);
        fruitMat.makeTranslation(fruitPos.x, fruitPos.y, fruitPos.z).premultiply(mat);
        b.mesh.setMatrixAt(i++, fruitMat);
      }
    }
    setCount(b, i);
    b.mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- quem está perto ----------
  const seen = new THREE.Vector3();
  let camX = 0, camZ = 0, camH = 0, aspect = 1; // câmera na última varredura
  let atX = 0, atZ = 0, known = false; // ponto da última varredura (sem jogador ainda: tudo visível)
  function near(r) {
    if (!known) return true;
    const dx = r.x - atX, dz = r.z - atZ;
    if (r.def) return dz < SOUTH + r.def.d / 2 && dx * dx + dz * dz < FAR_B * FAR_B;
    // Trapézio do chão visto pela câmera (inclinação fixa de 42°, FOV 35), já contando a curva do mundo.
    const f = camZ - r.z, h = camH, pad = MARGIN + (r.vis ? 0.5 : 0);
    if (f < h * 0.58 - pad || f > h * 2.5 + pad) return false;
    return Math.abs(r.x - camX) < 0.316 * aspect * (f * 0.743 + h * 0.67) + pad;
  }
  /** Mostra ou esconde um registro; a lista do lote fica sempre compacta (o último ocupa a vaga). */
  function show(r, on) {
    r.vis = on;
    if (r.node) {
      r.node.visible = on;
      return;
    }
    const b = r.batch;
    if (on && r.slot < 0) {
      reserve(b, b.recs.length + 1);
      r.slot = b.recs.length;
      b.recs.push(r);
      write(r);
    } else if (!on && r.slot >= 0) {
      const last = b.recs.pop();
      if (last !== r) {
        b.recs[r.slot] = last;
        last.slot = r.slot;
        write(last);
      }
      r.slot = -1;
    }
    setCount(b, b.recs.length);
  }
  function sweep() {
    let lit = false;
    for (const r of recs.values()) {
      const on = near(r);
      if (on === r.vis) continue;
      show(r, on);
      if (r.model === 'tree') fruitDirty = true;
      if (r.halo) lit = true;
    }
    if (lit) writeHalos();
  }

  function build(r) {
    const node = r.node = new THREE.Group();
    node.name = r.model;
    const geo = litGeo(r.model);
    loosen(geo);
    const body = new THREE.Mesh(geo, glow);
    body.castShadow = body.receiveShadow = true;
    shadowBig(body);
    node.add(body);
    const { door, water: wet } = assets.make(r.model).userData.parts;
    for (const p of [door, wet]) {
      if (!p) continue;
      node.add(p); // porta e água são filhas diretas da raiz do modelo, com o pivô na posição local
      p.traverse((m) => {
        if (!m.isMesh) return;
        loosen(m.geometry);
        m.castShadow = false;
        m.receiveShadow = true;
        if (p === wet) m.material = water;
      });
    }
    if (door) {
      // a porta abre para fora, qualquer que seja o lado da dobradiça
      door.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(door), pivot = door.getWorldPosition(new THREE.Vector3());
      const sign = box.min.x + box.max.x >= pivot.x * 2 ? -1 : 1;
      doors.add({ obj: r.obj, node: door, base: door.rotation.y, sign, goal: 0 });
    }
    group.add(node);
  }

  function attach(r) {
    r.model = modelOf(r.obj);
    if (!assets.has(r.model)) {
      console.warn('Modelo ausente:', r.model);
      return false;
    }
    r.def = isBuilding(r.model) ? BUILDINGS[r.model] : null;
    r.halo = r.model === 'lamp' || !!r.def?.acao;
    if (r.def) build(r);
    else {
      const looks = LOOKS[r.model];
      r.batch = getBatch(looks ? looks[Math.floor(hash(r.obj.cx, r.obj.cz, 27) * looks.length)] : r.model);
    }
    place(r);
    show(r, near(r));
    write(r);
    if (r.halo) halos.push(r);
    return true;
  }
  function detach(r) {
    if (r.node) {
      group.remove(r.node);
      for (const d of doors) if (d.obj.id === r.obj.id) doors.delete(d);
      r.node = null;
    } else if (r.batch) {
      show(r, false);
      r.batch = null;
    }
    if (r.halo) halos.splice(halos.indexOf(r), 1);
  }

  function add(obj, pop) {
    if (recs.has(obj.id)) return;
    const r = { obj, model: '', def: null, halo: false, vis: false, node: null, batch: null, slot: -1, x: 0, y: 0, z: 0, yaw: 0, size: 1, pop: pop ? POP : 0, shake: 0 };
    if (!attach(r)) return;
    recs.set(obj.id, r);
    if (pop) active.add(r);
    if (r.halo) writeHalos();
    if (r.model === 'tree') fruitDirty = true;
  }
  function remove(obj) {
    const r = recs.get(obj.id);
    if (!r) return;
    const lit = r.halo;
    detach(r);
    recs.delete(obj.id);
    active.delete(r);
    if (lit) writeHalos();
    if (r.model === 'tree') fruitDirty = true;
  }

  // ---------- halo falso no chão (sem PointLight) ----------
  const haloGeo = (() => {
    const g = new THREE.RingGeometry(0.001, 1, 18, 4);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const k = Math.max(0, 1 - Math.hypot(p.getX(i), p.getZ(i)));
      c.fill(k * k * (3 - 2 * k), i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  })();
  const haloMat = curve(new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  const HALO = new THREE.Color('#ffb257');
  let halo = null, night = 0, haloCount = 0;
  function haloAt(r) {
    const def = r.def;
    return {
      x: def ? cellX(r.obj.cx + def.porta) : r.x, y: r.y, z: def ? r.z + def.d / 2 + 0.6 : r.z,
      s: !def ? 1.9 : def.w > 5 ? 2.1 : def.w > 4 ? 1.5 : 1.3,
    };
  }
  function writeHalos() {
    if (!halo || halo.instanceMatrix.count < halos.length) {
      if (halo) { group.remove(halo); halo.dispose(); }
      halo = new THREE.InstancedMesh(haloGeo, haloMat, Math.max(8, halos.length * 2));
      halo.frustumCulled = false;
      halo.renderOrder = 2;
      group.add(halo);
    }
    haloCount = 0;
    for (const r of halos) {
      if (!r.vis || (known && Math.hypot(r.x - atX, r.z - atZ) > FAR + 2)) continue; // sem névoa: longe, brilharia demais
      const { x, z, s } = haloAt(r);
      mat.compose(pos.set(x, r.y + 0.03, z), quat.identity(), scl.set(s, 1, s));
      halo.setMatrixAt(haloCount++, mat);
    }
    halo.count = haloCount;
    halo.instanceMatrix.needsUpdate = true;
    halo.visible = night > 0.01 && haloCount > 0;
  }
  function setNight(n) {
    night = n;
    glow.emissiveIntensity = n * 0.95;
    haloMat.color.copy(HALO).multiplyScalar(n * 0.42);
    if (halo) halo.visible = n > 0.01 && haloCount > 0;
  }

  // ---------- eventos ----------
  events.on('object:add', ({ obj }) => add(obj, true));
  events.on('object:remove', ({ obj }) => remove(obj));
  events.on('object:change', ({ obj }) => {
    const r = recs.get(obj.id);
    if (!r) { add(obj, true); return; }
    r.obj = obj;
    if (modelOf(obj) !== r.model) {
      // cresceu: troca de modelo com pulinho
      remove(obj);
      add(obj, true);
    } else {
      place(r);
      write(r);
      if (r.halo) writeHalos();
    }
    fruitDirty = true;
  });
  events.on('terrain', () => {
    for (const r of recs.values()) {
      const y = world.topY(r.obj.cx, r.obj.cz);
      if (y === r.y) continue;
      r.y = y;
      write(r);
      if (r.halo) writeHalos();
      if (r.model === 'tree') fruitDirty = true;
    }
  });

  for (const o of world.objects) add(o, false);
  writeFruits();
  setNight(0);

  return {
    group,
    /** Luzes no chão, para o gramado brilhar junto: [{x,y,z,s}] e a cor atual. */
    lights: () => halos.map(haloAt),
    lightColor: haloMat.color,
    setNight,
    /** Abre ou fecha a porta das construções do tipo; havendo várias iguais, abre só a mais perto do jogador. */
    openDoor(open, type = 'house') {
      let best = null, bestD = Infinity;
      const p = ctx.mode === 'dentro' ? null : ctx.player?.pos;
      for (const d of doors) {
        if (d.obj.type !== type) continue;
        d.goal = 0;
        const r = recs.get(d.obj.id), dist = p && r ? Math.hypot(r.x - p.x, r.z - p.z) : 0;
        if (dist < bestD) { best = d; bestD = dist; }
      }
      if (open && best) best.goal = 1;
    },
    shake(id) {
      const r = recs.get(id);
      if (!r) return;
      r.shake = SHAKE;
      active.add(r);
      if (LEAF[r.model] && r.vis) {
        ctx.terrain?.puff?.(r.x, r.y + 1.3 * r.size, r.z + 0.2, LEAF[r.model], 6, { spread: 0.45, up: 0.5, gravity: 2.2, life: 0.95 });
      }
    },
    update(dt) {
      uTime.value += dt;
      const p = ctx.mode === 'dentro' ? null : ctx.player?.pos; // dentro de casa a posição é a da sala
      const c = ctx.camera;
      if (p) {
        seen.set(p.x, p.y + 0.6, p.z).applyMatrix4(c.matrixWorldInverse);
        uSeen.value.set(seen.x, seen.y, seen.z, ctx.player.locked ? 2.1 : 1.35);
      }
      if (p && (!known || Math.hypot(p.x - atX, p.z - atZ) > STEP || Math.abs(c.aspect - aspect) > 0.01
        || Math.hypot(c.position.x - camX, c.position.z - camZ, c.position.y - 0.5 - camH) > STEP)) {
        atX = p.x;
        atZ = p.z;
        camX = c.position.x;
        camZ = c.position.z;
        camH = Math.max(2, c.position.y - 0.5);
        aspect = c.aspect;
        known = true;
        sweep();
      }
      for (const r of active) {
        r.pop = Math.max(0, r.pop - dt);
        r.shake = Math.max(0, r.shake - dt);
        write(r);
        if (r.model === 'tree') fruitDirty = true;
        if (!r.pop && !r.shake) active.delete(r);
      }
      if (fruitDirty) writeFruits();
      for (const d of doors) {
        const to = d.base + d.sign * 1.75 * d.goal;
        if (d.node.rotation.y !== to) d.node.rotation.y = Math.abs(d.node.rotation.y - to) < 0.002 ? to : damp(d.node.rotation.y, to, 12, dt);
      }
    },
  };
}
