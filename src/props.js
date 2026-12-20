// Objetos do mundo: plantas e peças repetidas em instâncias; casa e postes como modelos com partes.
import * as THREE from 'three';
import { cellX, cellZ, hash, clamp, damp } from './core.js';
import { curve } from './material.js';

const POP = 0.32, SHAKE = 0.6;
const PARTS = new Set(['house', 'lamp']);                              // usam assets.make()
const SWAY = new Set(['tree', 'sapling', 'sprout', 'bush', 'flower_red', 'flower_yellow', 'flower_blue']);
const SHADOW = new Set(['tree', 'sapling', 'bush', 'rock', 'sellbox', 'mailbox', 'fence', 'bench']);
const NATURAL = new Set(['sapling', 'sprout', 'bush', 'rock', 'shell', 'flower_red', 'flower_yellow', 'flower_blue']);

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
  const still = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const leafy = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const bend = leafy.onBeforeCompile;
  leafy.onBeforeCompile = (sh, r) => {
    bend(sh, r);
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float ph = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 0.9;
        float k = 0.012 * max(transformed.y, 0.0) + 0.05 * clamp(transformed.y - 0.04, 0.0, 0.4);
        transformed.x += k * sin(uTime * 1.5 + ph);
        transformed.z += k * 0.6 * sin(uTime * 1.1 + ph * 1.7); }
      #endif`,
    );
  };
  leafy.customProgramCacheKey = () => 'curva-folha';
  const glow = curve(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffc766', emissiveIntensity: 0 }));

  // ---------- lotes de instâncias ----------
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const batches = new Map();

  function newMesh(b, cap) {
    const m = new THREE.InstancedMesh(b.geo, b.mat, cap);
    m.castShadow = b.shadow;
    m.receiveShadow = b.receive;
    m.frustumCulled = false; // a curvatura e as instâncias enganam o recorte do motor
    m.visible = false;
    m.name = b.name;
    group.add(m);
    return m;
  }
  function getBatch(name) {
    let b = batches.get(name);
    if (!b) {
      b = { name, geo: assets.geo(name), mat: SWAY.has(name) ? leafy : still, shadow: SHADOW.has(name), receive: name !== 'fruit', recs: [], cap: 16, mesh: null };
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
    group.remove(old);
    old.dispose();
  }
  function setCount(b, n) {
    b.mesh.count = n;
    b.mesh.visible = n > 0;
  }

  // ---------- frutas: posição na copa achada por raio contra o próprio modelo ----------
  let fruitSpots = null, fruitCenter = null;
  function findFruitSpots() {
    const tree = assets.geo('tree'), fruit = assets.geo('fruit');
    tree.computeBoundingBox();
    fruit.computeBoundingBox();
    fruitCenter = fruit.boundingBox.getCenter(new THREE.Vector3());
    const top = tree.boundingBox.max.y;
    const mesh = new THREE.Mesh(tree, still), ray = new THREE.Raycaster();
    fruitSpots = [[-0.8, 0.56], [0.75, 0.52], [0.05, 0.68]].map(([a, f]) => {
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const from = dir.clone().multiplyScalar(6);
      from.y = top * f;
      ray.set(from, dir.clone().negate());
      const hit = ray.intersectObject(mesh, false)[0];
      return hit ? hit.point.clone() : new THREE.Vector3(dir.x * 0.5, top * f, dir.z * 0.5);
    });
    tree.boundingSphere = null;
  }

  // ---------- registros ----------
  const recs = new Map();      // id → registro
  const active = new Set();    // registros com animação em andamento
  const halos = [];            // registros que têm halo no chão
  let door = null, doorBase = 0, doorSign = -1, doorGoal = 0;

  const mat = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  const fruitPos = new THREE.Vector3(), fruitMat = new THREE.Matrix4();

  function place(r) {
    const o = r.obj, house = o.type === 'house', natural = NATURAL.has(r.model);
    const j = natural && r.model !== 'bush' && r.model !== 'rock' ? 0.14 : 0;
    r.x = cellX(o.cx) + (house ? 2 : 0) + (hash(o.cx, o.cz, 21) - 0.5) * 2 * j;
    r.z = cellZ(o.cz) + (house ? 1.5 : 0) + (hash(o.cx, o.cz, 22) - 0.5) * 2 * j;
    r.y = world.topY(o.cx, o.cz);
    if (r.model === 'tree') {
      r.yaw = (hash(o.cx, o.cz, 23) - 0.5) * 0.9; // gira pouco: as frutas ficam viradas para a câmera
      r.size = 0.9 + hash(o.cx, o.cz, 24) * 0.22;
    } else if (natural) {
      r.yaw = hash(o.cx, o.cz, 23) * Math.PI * 2;
      r.size = 0.9 + hash(o.cx, o.cz, 24) * 0.2;
    } else {
      r.yaw = (o.rot || 0) * Math.PI / 2;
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
    compose(r);
    if (r.node) {
      r.node.position.copy(pos);
      r.node.quaternion.copy(quat);
      r.node.scale.copy(scl);
    } else {
      r.batch.mesh.setMatrixAt(r.slot, mat);
      r.batch.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  let fruitDirty = false;
  function writeFruits() {
    fruitDirty = false;
    let need = 0;
    for (const r of recs.values()) if (r.model === 'tree') need += clamp(r.obj.fruit || 0, 0, 3);
    if (!need && !batches.has('fruit')) return;
    if (!fruitSpots) findFruitSpots();
    const b = getBatch('fruit');
    reserve(b, need);
    let i = 0;
    for (const r of recs.values()) {
      if (r.model !== 'tree') continue;
      const n = clamp(r.obj.fruit || 0, 0, 3);
      if (!n) continue;
      compose(r);
      for (let k = 0; k < n; k++) {
        fruitPos.copy(fruitSpots[k]).sub(fruitCenter);
        fruitMat.makeTranslation(fruitPos.x, fruitPos.y, fruitPos.z).premultiply(mat);
        b.mesh.setMatrixAt(i++, fruitMat);
      }
    }
    setCount(b, i);
    b.mesh.instanceMatrix.needsUpdate = true;
  }

  function attach(r) {
    r.model = modelOf(r.obj);
    if (!assets.has(r.model)) {
      console.warn('Modelo ausente:', r.model);
      return false;
    }
    if (PARTS.has(r.model)) {
      r.node = assets.make(r.model);
      const { windows, bulb, door: d } = r.node.userData.parts;
      for (const lit of [windows, bulb]) {
        lit?.traverse((m) => { if (m.isMesh) { m.material = glow; m.castShadow = false; } });
      }
      if (r.model === 'house' && d) {
        door = d;
        doorBase = d.rotation.y;
        // a porta abre para fora, qualquer que seja o lado da dobradiça
        const box = new THREE.Box3();
        d.updateMatrixWorld(true);
        const inv = d.matrixWorld.clone().invert();
        d.traverse((m) => {
          if (!m.isMesh) return;
          m.geometry.computeBoundingBox();
          box.union(m.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld)));
        });
        doorSign = box.min.x + box.max.x >= 0 ? -1 : 1;
      }
      group.add(r.node);
      halos.push(r);
    } else {
      const b = getBatch(r.model);
      reserve(b, b.recs.length + 1);
      r.batch = b;
      r.slot = b.recs.length;
      b.recs.push(r);
      setCount(b, b.recs.length);
    }
    place(r);
    write(r);
    return true;
  }
  function detach(r) {
    if (r.node) {
      group.remove(r.node);
      if (r.model === 'house') door = null;
      r.node = null;
      halos.splice(halos.indexOf(r), 1);
    } else if (r.batch) {
      // o último ocupa a vaga
      const b = r.batch, last = b.recs.pop();
      if (last !== r) {
        b.recs[r.slot] = last;
        last.slot = r.slot;
        write(last);
      }
      setCount(b, b.recs.length);
      r.batch = null;
    }
  }

  function add(obj, pop) {
    if (recs.has(obj.id)) return;
    const r = { obj, model: '', node: null, batch: null, slot: 0, x: 0, y: 0, z: 0, yaw: 0, size: 1, pop: pop ? POP : 0, shake: 0 };
    if (!attach(r)) return;
    recs.set(obj.id, r);
    if (pop) active.add(r);
    if (r.node) writeHalos();
    if (r.model === 'tree') fruitDirty = true;
  }
  function remove(obj) {
    const r = recs.get(obj.id);
    if (!r) return;
    const lit = !!r.node;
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
  let halo = null, night = 0;
  function writeHalos() {
    if (!halo || halo.instanceMatrix.count < halos.length) {
      if (halo) { group.remove(halo); halo.dispose(); }
      halo = new THREE.InstancedMesh(haloGeo, haloMat, Math.max(8, halos.length * 2));
      halo.frustumCulled = false;
      halo.renderOrder = 2;
      group.add(halo);
    }
    halos.forEach((r, i) => {
      const house = r.model === 'house', s = house ? 1.5 : 1.9;
      mat.compose(pos.set(r.x, r.y + 0.03, r.z + (house ? 2.6 : 0)), quat.identity(), scl.set(s, 1, s));
      halo.setMatrixAt(i, mat);
    });
    halo.count = halos.length;
    halo.instanceMatrix.needsUpdate = true;
    halo.visible = night > 0.01 && halos.length > 0;
  }
  function setNight(n) {
    night = n;
    glow.emissiveIntensity = n * 0.95;
    haloMat.color.copy(HALO).multiplyScalar(n * 0.42);
    if (halo) halo.visible = n > 0.01 && halos.length > 0;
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
      if (r.node) writeHalos();
    }
    fruitDirty = true;
  });
  events.on('terrain', () => {
    for (const r of recs.values()) {
      const y = world.topY(r.obj.cx, r.obj.cz);
      if (y === r.y) continue;
      r.y = y;
      write(r);
      if (r.node) writeHalos();
      if (r.model === 'tree') fruitDirty = true;
    }
  });

  for (const o of world.objects) add(o, false);
  writeFruits();
  setNight(0);

  return {
    group,
    setNight,
    openDoor(open) { doorGoal = open ? 1 : 0; },
    shake(id) {
      const r = recs.get(id);
      if (!r) return;
      r.shake = SHAKE;
      active.add(r);
      if (r.model === 'tree') {
        ctx.terrain?.puff?.(r.x, r.y + 1.3 * r.size, r.z + 0.2, '#7cc65a', 6, { spread: 0.45, up: 0.5, gravity: 2.2, life: 0.95 });
      }
    },
    update(dt) {
      uTime.value += dt;
      for (const r of active) {
        r.pop = Math.max(0, r.pop - dt);
        r.shake = Math.max(0, r.shake - dt);
        write(r);
        if (r.model === 'tree') fruitDirty = true;
        if (!r.pop && !r.shake) active.delete(r);
      }
      if (fruitDirty) writeFruits();
      if (door) door.rotation.y = damp(door.rotation.y, doorBase + doorSign * 1.75 * doorGoal, 12, dt);
    },
  };
}
