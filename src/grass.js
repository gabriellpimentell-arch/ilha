// Gramado de verdade: tufos instanciados sobre as células de grama, com vento em rajadas e que se abrem
// quando alguém passa. Nasce da mesma cor do chão (terrain.topColor), então tufo e piso se fundem.
import * as THREE from 'three';
import { N, KINDS, isGrass, cellX, cellZ, hash, clamp, damp } from './core.js';
import { curve } from './material.js';
import { topColor, warpX, warpZ } from './terrain.js';
import { isBuilding } from './data/buildings.js';

const CHUNK = 8, SIDE = Math.ceil(N / CHUNK), MOVERS = 6;
const REGROW = 0.28; // s: espera o bloco do terreno terminar de subir ou descer
// Por piso: h = altura (m), n = tufos por célula, claro = quanto a ponta clareia, seco = puxa para o dourado.
const LAWN = {
  grama: { h: 0.135, n: 21, claro: 1.34, seco: 0.03 },
  grama_clara: { h: 0.08, n: 21, claro: 1.2, seco: 0.02 },
  grama_mata: { h: 0.19, n: 19, claro: 1.42, seco: 0 },
  grama_florida: { h: 0.135, n: 19, claro: 1.32, seco: 0.03 },
  grama_seca: { h: 0.23, n: 18, claro: 1.22, seco: 0.08 },
};
const RULES = KINDS.map((k) => LAWN[k.id] ?? null);
// Raio sem grama em volta de cada objeto (m) e quem fica com a grama baixinha em volta.
const CLEAR = {
  tree: 0.2, tree_b: 0.2, pine: 0.2, palm: 0.18, bush: 0.3, rock: 0.34, barrel: 0.32, crate: 0.4, flowerpot: 0.3,
  sellbox: 0.42, mailbox: 0.1, lamp: 0.14, sign: 0.08, shell: 0.2, parasol: 0.06,
};
const LOW = (type) => type.startsWith('flower_') || type === 'tree' || type === 'shell' || type === 'bench';

/** Tufo de folhas arqueadas: 3 triângulos cada; y vai de 0 (pé) a 1 (ponta). */
function tuftGeometry(blades = 8) {
  const pos = [];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + hash(b, 1, 91) * 0.8, r = 0.015 + 0.05 * hash(b, 2, 91);
    const h = 0.68 + 0.42 * hash(b, 3, 91), lean = 0.035 + 0.075 * hash(b, 4, 91), w = 0.0165 + 0.005 * hash(b, 5, 91);
    const f = a + (hash(b, 6, 91) - 0.5) * 1.6, sx = Math.cos(f) * w, sz = Math.sin(f) * w;
    const at = (t, k) => [Math.cos(a) * (r + lean * t * t) + sx * k, h * t, Math.sin(a) * (r + lean * t * t) + sz * k];
    const A = at(0, -1), B = at(0, 1), C = at(0.55, -0.85), D = at(0.55, 0.85), E = at(1, 0);
    pos.push(...A, ...B, ...D, ...A, ...D, ...C, ...C, ...D, ...E);
  }
  const g = new THREE.BufferGeometry(), nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1; // luz igual à do chão
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}

/** Deslocamento do vento e de quem pisa; `off` sai em metros do mundo e `t` é a altura relativa. */
const SWAY_GLSL = `
uniform float uTime;
uniform vec4 uMovers[${MOVERS}];
vec3 balanco(vec3 p, float t, float h) {
  float onda = 0.5 + 0.5 * sin(dot(p.xz, vec2(0.55, 0.34)) - uTime * 1.25 + 0.8 * sin(p.z * 0.4 + uTime * 0.3));
  float mexe = sin(uTime * 3.1 + p.x * 2.7 + p.z * 3.9);
  vec3 off = vec3(0.85, 0.0, 0.5) * (0.1 + 0.42 * onda * onda + 0.07 * mexe) * h * t * t;
  for (int i = 0; i < ${MOVERS}; i++) {
    vec2 d = p.xz - uMovers[i].xz;
    float l = length(d), k = (1.0 - smoothstep(0.1, 0.5, l)) * uMovers[i].w * step(abs(p.y - uMovers[i].y), 0.45);
    off.xz += d / max(l, 0.05) * k * 0.17 * t;
    off.y -= k * h * 0.62 * t;
  }
  return off;
}
`;
const SWAY_USE = `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { vec3 raiz = instanceMatrix[3].xyz;
    float alto = length(instanceMatrix[1].xyz) * ALTO;
    vec3 off = balanco(raiz, clamp(position.y / ALTO, 0.0, 1.0), alto);
    transformed += vec3(dot(instanceMatrix[0].xyz, off) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz),
      dot(instanceMatrix[1].xyz, off) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz),
      dot(instanceMatrix[2].xyz, off) / dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)); }
  #endif`;

/** Luz igual dos dois lados da folha: a normal é a do volume, não a da face. */
export function flatLeaves(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
    'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
}

export function createGrass(ctx) {
  const { world, assets, scene, events } = ctx;
  const group = new THREE.Group();
  group.name = 'gramado';
  scene.add(group);

  const uTime = { value: 0 };
  const uMovers = { value: Array.from({ length: MOVERS }, () => new THREE.Vector4(0, 0, 0, 0)) };
  function swaying(params, high, extra, key) {
    const mat = curve(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...params }));
    const bend = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      bend(sh, r);
      Object.assign(sh.uniforms, { uTime, uMovers });
      sh.vertexShader = SWAY_GLSL + sh.vertexShader.replace('#include <begin_vertex>', SWAY_USE.replaceAll('ALTO', high));
      flatLeaves(sh);
      extra?.(sh);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }
  const bladeMat = swaying({}, '1.0', (sh) => {
    sh.uniforms.uLuz = { value: ctx.props.lightColor };
    sh.vertexShader = 'attribute float luz;\nvarying float vLuz;\nvarying float vAlto;\n'
      + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto = position.y;\nvLuz = luz;');
    // pé na sombra, ponta ao sol
    sh.fragmentShader = 'uniform vec3 uLuz;\nvarying float vLuz;\nvarying float vAlto;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= mix(0.8, 1.0, smoothstep(0.0, 0.45, vAlto)) + 0.3 * smoothstep(0.35, 1.0, vAlto);
      diffuseColor.r += 0.045 * smoothstep(0.5, 1.0, vAlto);`)
      // a luz de poste que props.js soma no chão (menos: a folha já é mais clara que o piso)
      .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\ngl_FragColor.rgb += sRGBTransferOETF(vec4(uLuz * vLuz * 0.4, 1.0)).rgb;');
  }, 'curva-grama');
  const tuft = tuftGeometry();

  // ---------- tufos, em pedaços de CHUNK x CHUNK ----------
  const chunks = [];
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const center = new THREE.Vector3((i + 0.5) * CHUNK - N / 2, 0, (j + 0.5) * CHUNK - N / 2);
    chunks.push({ ox: i * CHUNK, oz: j * CHUNK, center, mesh: null, total: 0, dirty: true });
  }
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  const col = new THREE.Color();
  const spots = []; // rascunho: [ordem, x, y, z, giro, largura, altura, r, g, b]
  const waiting = new Map(); // célula → s até a grama voltar

  function lightAt(lights, x, y, z) {
    let sum = 0;
    for (const l of lights) {
      const k = 1 - Math.hypot(l.x - x, l.z - z) / l.s;
      if (k > 0 && Math.abs(l.y - y) < 0.3) sum += k * k * (3 - 2 * k);
    }
    return sum;
  }
  const same = (cx, cz, h) => world.h(cx, cz) === h;
  function fill(ch) {
    ch.dirty = false;
    spots.length = 0;
    const lights = ctx.props.lights();
    for (let cz = ch.oz; cz < ch.oz + CHUNK; cz++) for (let cx = ch.ox; cx < ch.ox + CHUNK; cx++) {
      const h = world.h(cx, cz), kind = world.kind(cx, cz), rule = h > 0 ? RULES[kind] : null;
      if (!rule || waiting.has(cz * N + cx)) continue;
      const o = world.objectAt(cx, cz);
      if (o && isBuilding(o.type)) continue;
      const clear = o ? CLEAR[o.type] ?? 0 : 0, low = o && LOW(o.type), y = world.topY(cx, cz);
      // borda: não passa do degrau; sobre outro piso, avança só um pouquinho
      const edge = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dz]) => (!same(cx + dx, cz + dz, h) ? 0.045 : isGrass(world.kind(cx + dx, cz + dz)) ? 0 : 0.02));
      for (let k = 0; k < rule.n; k++) {
        // grade 4x4 embaralhada: cobre por igual, sem fileiras
        const g = (k * 7 + ((cx * 5 + cz * 3) & 15)) & 15, r1 = hash(cx * 31 + k, cz, 61), r2 = hash(cx, cz * 31 + k, 62);
        const u = clamp(((g & 3) + r1) / 4, edge[0], 1 - edge[1]), v = clamp(((g >> 2) + r2) / 4, edge[2], 1 - edge[3]);
        const du = Math.min(u, 1 - u), dv = Math.min(v, 1 - v);
        if (du + dv < 0.24 && edge[u < 0.5 ? 0 : 1] && edge[v < 0.5 ? 2 : 3]) continue; // canto arredondado
        if (clear && Math.hypot(u - 0.5, v - 0.5) < clear) continue;
        const px = cx - N / 2 + u, pz = cz - N / 2 + v, x = warpX(px, pz), z = warpZ(px, pz);
        const c = topColor(kind, x, z), r3 = hash(cx * 17 + k, cz * 13, 63), near = Math.min(du / 0.12, dv / 0.12, 1);
        const tall = rule.h * (0.72 + 0.55 * r3) * (low ? 0.62 : 1) * (near < 1 && edge.some(Boolean) ? 0.8 : 1);
        const tone = (rule.claro - 0.16) * (0.9 + 0.2 * hash(cx + k * 3, cz * 7 + k, 64)) * (kind === 3 ? 0.965 + (Math.sin((x + z) * 2.2214) > 0 ? 0.06 : 0) : 1);
        spots.push([r1 * 7 % 1, x, y - 0.012, z, r2 * 6.28, 1.1 + 0.5 * r3, tall, c[0] * tone + rule.seco, c[1] * tone + rule.seco * 0.7, c[2] * tone * 0.92, lightAt(lights, x, y, z)]);
      }
    }
    spots.sort((a, b) => a[0] - b[0]); // ordem sorteada: desenhar menos tufos rareia por igual
    ch.total = spots.length;
    if (!ch.total) { if (ch.mesh) ch.mesh.visible = false; return; }
    if (!ch.mesh || ch.mesh.instanceMatrix.count < ch.total) {
      if (ch.mesh) { group.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh.dispose(); }
      const mesh = ch.mesh = new THREE.InstancedMesh(tuft.clone(), bladeMat, Math.ceil(ch.total * 1.15) + 32);
      mesh.geometry.setAttribute('luz', new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count), 1));
      mesh.setColorAt(0, col); // cria o atributo de cor
      mesh.receiveShadow = true;
      mesh.boundingSphere = new THREE.Sphere(ch.center.clone().setY(-1.5), CHUNK * 0.75 + 4); // folga da curva do mundo
      group.add(mesh);
    }
    spots.forEach((s, i) => {
      quat.setFromEuler(eul.set(0, s[4], 0));
      ch.mesh.setMatrixAt(i, m4.compose(pos.set(s[1], s[2], s[3]), quat, scl.set(s[5], s[6], s[5])));
      ch.mesh.setColorAt(i, col.setRGB(s[7], s[8], s[9]));
      ch.mesh.geometry.attributes.luz.array[i] = s[10];
    });
    ch.mesh.geometry.attributes.luz.needsUpdate = ch.mesh.instanceMatrix.needsUpdate = ch.mesh.instanceColor.needsUpdate = true;
  }

  // ---------- miudezas: florzinhas, samambaias e cogumelos ----------
  const SMALL = {
    relva_flor: { high: '0.12', cap: 420 }, relva_feto: { high: '0.26', cap: 160 }, relva_cogumelo: { high: '9.0', cap: 80 },
  };
  const small = Object.entries(SMALL).filter(([id]) => assets.has(id)).map(([id, { high, cap }]) => {
    const mesh = new THREE.InstancedMesh(assets.geo(id), swaying({ vertexColors: true }, high, null, `curva-relva-${id}`), cap);
    mesh.setColorAt(0, col);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    return { id, mesh, cap };
  });
  const PETALS = ['#ffffff', '#ffffff', '#ffd3e2', '#ffe9a6', '#d9cdff', '#ffc2b5'];
  let smallDirty = true;
  function scatter() {
    smallDirty = false;
    for (const s of small) s.mesh.count = 0;
    const put = (id, cx, cz, k, tint) => {
      const s = small.find((o) => o.id === id);
      if (!s || s.mesh.count >= s.cap) return;
      const px = cx - N / 2 + 0.14 + 0.72 * hash(cx * 7 + k, cz, 71), pz = cz - N / 2 + 0.14 + 0.72 * hash(cx, cz * 7 + k, 72);
      const e = 0.85 + 0.4 * hash(cx + k, cz + k * 5, 73);
      quat.setFromEuler(eul.set(0, id === 'relva_flor' ? (hash(cx, cz + k, 74) - 0.5) * 1.6 : hash(cx, cz + k, 74) * 6.28, 0));
      s.mesh.setMatrixAt(s.mesh.count, m4.compose(pos.set(warpX(px, pz), world.topY(cx, cz) - 0.004, warpZ(px, pz)), quat, scl.setScalar(e)));
      s.mesh.setColorAt(s.mesh.count++, col.set(tint));
    };
    for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) {
      if (!world.h(cx, cz) || waiting.has(cz * N + cx) || world.objectAt(cx, cz)) continue;
      const id = KINDS[world.kind(cx, cz)].id, r = hash(cx, cz, 70), tint = PETALS[Math.floor(hash(cx >> 1, cz >> 1, 75) * PETALS.length)];
      if (id === 'grama_florida') for (let k = 0; k < 3 + Math.floor(r * 3); k++) put('relva_flor', cx, cz, k, k % 3 ? tint : '#ffffff');
      else if (id === 'grama') { if (r < 0.13) for (let k = 0; k < 1 + (r * 100 & 1); k++) put('relva_flor', cx, cz, k, tint); } else if (id === 'grama_mata') {
        if (r < 0.24) put('relva_feto', cx, cz, 0, '#ffffff');
        else if (r > 0.88) put('relva_cogumelo', cx, cz, 0, '#ffffff');
      }
    }
    for (const s of small) {
      s.mesh.visible = s.mesh.count > 0;
      s.mesh.instanceMatrix.needsUpdate = s.mesh.instanceColor.needsUpdate = true;
    }
  }

  // ---------- mudanças no mundo ----------
  function touch(cx, cz, r = 1) {
    smallDirty = true;
    for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) {
      const ch = chunks[Math.floor(z / CHUNK) * SIDE + Math.floor(x / CHUNK)];
      if (x >= 0 && z >= 0 && x < N && z < N && ch) ch.dirty = true;
    }
  }
  events.on('terrain', ({ cx, cz }) => { waiting.set(cz * N + cx, REGROW); touch(cx, cz); });
  for (const e of ['object:add', 'object:remove', 'object:change']) events.on(e, ({ obj }) => touch(obj.cx, obj.cz, obj.type === 'lamp' ? 2 : 1));

  // ---------- quem pisa ----------
  const near = [];
  function press(dt) {
    near.length = 0;
    const p = ctx.player?.pos;
    if (!p) return;
    for (const n of ctx.npcs?.list ?? []) if (!n.sala && n.group.visible && Math.hypot(n.pos.x - p.x, n.pos.z - p.z) < 14) near.push(n.pos);
    near.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    near.unshift(p);
    uMovers.value.forEach((v, i) => {
      const q = near[i];
      if (!q) { v.w = damp(v.w, 0, 8, dt); return; }
      v.set(q.x, q.y, q.z, 1);
    });
  }

  // celular começa mais leve; main.js diminui se ainda pesar
  let quality = matchMedia('(pointer: coarse)').matches ? 0.7 : 1;
  function thin() {
    const c = ctx.camera.position;
    for (const ch of chunks) {
      if (!ch.mesh) continue;
      const d = Math.hypot(ch.center.x - c.x, ch.center.z - c.z);
      // longe, metade dos tufos basta; além da névoa, nenhum
      ch.mesh.count = Math.round(ch.total * quality * clamp(1.2 - (d - 12) * 0.04, 0.35, 1));
      ch.mesh.visible = ch.mesh.count > 0 && d < 44;
    }
  }
  for (const ch of chunks) fill(ch);
  scatter();

  return {
    group,
    /** 0..1: densidade do gramado (main.js diminui em aparelho lento). */
    get quality() { return quality; },
    set quality(q) { quality = clamp(q, 0, 1); },
    update(dt) {
      uTime.value += dt;
      for (const [i, t] of waiting) {
        if (t > dt) waiting.set(i, t - dt);
        else { waiting.delete(i); touch(i % N, Math.floor(i / N)); }
      }
      if (ctx.mode === 'dentro') return;
      for (const ch of chunks) if (ch.dirty) fill(ch);
      if (smallDirty) scatter();
      press(dt);
      thin();
    },
  };
}
