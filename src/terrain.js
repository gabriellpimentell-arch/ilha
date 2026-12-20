// Terreno da ilha: uma malha só (cor por vértice, cantos redondos), mar com espuma,
// bloco animado ao editar e um pool de partículas.
import * as THREE from 'three';
import { N, LEVEL_H, WATER_Y, cellX, cellZ, toCell, inMap, idx, hash, clamp, lerp } from './core.js';
import { curve } from './material.js';

const HALF = N / 2;
const ARC = 3;          // segmentos por canto redondo
const ANIM = 0.25;      // duração do bloco temporário
const FLOOR_Y = 0.1;    // pé das laterais, escondido sob a água
const UP = [0, 1, 0];

const rgb = (hex) => new THREE.Color(hex).toArray();
const C = {
  grassA: rgb('#8fcf5f'), grassB: rgb('#74b84e'), lip: rgb('#68ab47'),
  sandA: rgb('#f2dfae'), sandB: rgb('#e8d19b'), sandWet: rgb('#dcc48e'),
  pathA: rgb('#d9b98a'), pathB: rgb('#cba877'), pathLip: rgb('#bf9a68'),
  earthA: rgb('#b98a5a'), earthB: rgb('#946a45'),
};
const TOP = [[C.grassA, C.grassB], [C.sandA, C.sandB], [C.pathA, C.pathB]];
const LIP = [C.lip, C.sandWet, C.pathLip];

const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Ruído suave 0..1 (interpola o hash fixo). */
function noise(x, z) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  let u = x - x0, v = z - z0;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash(x0, z0, 3), hash(x0 + 1, z0, 3), u), lerp(hash(x0, z0 + 1, 3), hash(x0 + 1, z0 + 1, 3), u), v);
}
const topColor = (kind, x, z) => mix(TOP[kind][0], TOP[kind][1], noise(x * 0.38 + 50, z * 0.38 + 50));

// Deforma de leve a grade (até ~0,1 m): tira o ar de quadriculado sem afetar a colisão.
const warpX = (x, z) => x + 0.07 * Math.sin(z * 1.3 + 0.7) + 0.04 * Math.sin(x * 0.9 + z * 2.1);
const warpZ = (x, z) => z + 0.07 * Math.sin(x * 1.45 + 2.1) + 0.04 * Math.sin(z * 1.1 - x * 1.9);

/** Junta triângulos em arrays que crescem quando preciso. Corrige sozinho o sentido da face. */
class Builder {
  constructor(verts) {
    this.count = 0;
    this.alloc(verts);
  }
  alloc(verts) {
    const old = this.pos && [this.pos, this.nor, this.col];
    this.cap = verts;
    this.pos = new Float32Array(verts * 3);
    this.nor = new Float32Array(verts * 3);
    this.col = new Float32Array(verts * 3);
    if (old) { this.pos.set(old[0]); this.nor.set(old[1]); this.col.set(old[2]); }
  }
  put(p, n, c) {
    const i = this.count++ * 3;
    this.pos[i] = p[0]; this.pos[i + 1] = p[1]; this.pos[i + 2] = p[2];
    this.nor[i] = n[0]; this.nor[i + 1] = n[1]; this.nor[i + 2] = n[2];
    this.col[i] = c[0]; this.col[i + 1] = c[1]; this.col[i + 2] = c[2];
  }
  tri(a, na, ca, b, nb, cb, c, nc, cc) {
    if (this.count + 3 > this.cap) this.alloc(this.cap * 2);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const d = (uy * vz - uz * vy) * (na[0] + nb[0] + nc[0])
      + (uz * vx - ux * vz) * (na[1] + nb[1] + nc[1])
      + (ux * vy - uy * vx) * (na[2] + nb[2] + nc[2]);
    this.put(a, na, ca);
    if (d >= 0) { this.put(b, nb, cb); this.put(c, nc, cc); } else { this.put(c, nc, cc); this.put(b, nb, cb); }
  }
}

/**
 * Faixa lateral ao longo de `pts` ({x,z,nx,nz,s}; s = quanto é praia em rampa, 0..1).
 * Com `lip`, a borda do piso arredonda e cai um pouco sobre a terra.
 */
function strip(b, pts, top, bottom, kind, lip, onWaterline) {
  const rings = pts.map((p) => {
    const s = p.s, out = [p.nx, 0, p.nz], bevel = [p.nx * 0.55, 0.835, p.nz * 0.55];
    const at = (o, y) => [p.x + p.nx * o, y, p.z + p.nz * o];
    const drop = lerp(0.14 + 0.035 * Math.sin(p.x * 5.1 + p.z * 3.7), 0.12, s);
    return {
      out, bevel, color: topColor(kind, p.x, p.z),
      a: at(0, top),
      b: at(lerp(0.05, 0.1, s), top - 0.04),
      c: at(lerp(0.065, 0.2, s), top - drop),
      d: lip ? at(lerp(0, 0.2, s), top - drop) : at(0, top),
      e: at(lerp(0.03, 0.42, s), bottom),
      w: at(lerp(0.03, 0.29, s), WATER_Y),
    };
  });
  const wallA = kind === 1 ? C.sandWet : C.earthA;
  const wallB = kind === 1 ? C.pathB : C.earthB;
  for (let i = 0; i + 1 < rings.length; i++) {
    const p = rings[i], q = rings[i + 1];
    const quad = (k1, k2, np, nq, cp, cq, cp2, cq2) => {
      b.tri(p[k1], np, cp, q[k1], nq, cq, q[k2], nq, cq2);
      b.tri(p[k1], np, cp, q[k2], nq, cq2, p[k2], np, cp2);
    };
    if (lip) {
      quad('a', 'b', p.bevel, q.bevel, p.color, q.color, p.color, q.color);
      quad('b', 'c', p.out, q.out, p.color, q.color, LIP[kind], LIP[kind]);
    }
    quad('d', 'e', p.out, q.out, wallA, wallA, wallB, wallB);
    if (onWaterline) onWaterline(p.w[0], p.w[2], q.w[0], q.w[2]);
  }
}

/** Arco do canto de uma célula, do lado horizontal para o vertical. sign=-1: normal para dentro. */
function arc(vx, vz, dx, dz, r, sign, sA, sB, useWarp) {
  const pts = [];
  for (let i = 0; i <= ARC; i++) {
    const t = i / ARC, f = t * Math.PI / 2;
    const ex = i === 0 ? 0 : Math.sin(f), ez = i === ARC ? 0 : Math.cos(f);
    const x = vx - dx * r + dx * ex * r, z = vz - dz * r + dz * ez * r;
    pts.push({
      x: useWarp ? warpX(x, z) : x, z: useWarp ? warpZ(x, z) : z,
      nx: dx * ex * sign, nz: dz * ez * sign, s: lerp(sA, sB, t),
    });
  }
  return pts;
}

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];               // NO, NE, SE, SO
const SIDES = [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]]; // normal e direção a→b

/** Bloco solto (pivô na base) usado na animação de subir/baixar. */
function blockGeometry(kind) {
  const b = new Builder(400);
  const pts = [];
  CORNERS.forEach(([dx, dz], k) => {
    const a = arc(dx * 0.5, dz * 0.5, dx, dz, 0.3, 1, 0, 0, false);
    pts.push(...(k % 2 ? a : a.reverse()));
  });
  pts.push(pts[0]);
  const mid = topColor(kind, 0, 0);
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1];
    b.tri([0, LEVEL_H, 0], UP, mid, [p.x, LEVEL_H, p.z], UP, mid, [q.x, LEVEL_H, q.z], UP, mid);
  }
  strip(b, pts, LEVEL_H, 0, kind, true);
  const g = new THREE.BufferGeometry();
  const cut = (arr) => new THREE.BufferAttribute(arr.slice(0, b.count * 3), 3);
  g.setAttribute('position', cut(b.pos));
  g.setAttribute('normal', cut(b.nor));
  g.setAttribute('color', cut(b.col));
  return g;
}

// ---------- mar ----------
const COAST = 128, COAST_M = 32;               // campo de distância até a costa: 128² em 32 m
const FAR_D = 3;                               // distância máxima guardada

function makeWater() {
  const dist = new Float32Array(COAST * COAST);
  const data = new Uint8Array(COAST * COAST).fill(255);
  const tex = new THREE.DataTexture(data, COAST, COAST, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  // Grade fina perto da ilha e larga no horizonte (a curvatura precisa de vértices).
  const half = [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13.5, 15.5, 18, 21, 24.5, 28.5, 33, 38, 44, 52, 62];
  const line = [...half.slice(1).reverse().map((v) => -v), ...half];
  const M = line.length;
  const pos = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3), index = [];
  for (let j = 0, i = 0; j < M; j++) {
    for (let k = 0; k < M; k++, i++) {
      pos[i * 3] = line[k]; pos[i * 3 + 2] = line[j]; nor[i * 3 + 1] = 1;
      if (j < M - 1 && k < M - 1) index.push(i, i + M, i + 1, i + 1, i + M, i + M + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(index);

  const uniforms = {
    uTime: { value: 0 }, uCoast: { value: tex },
    uShallow: { value: new THREE.Color('#8fe0da') }, uMid: { value: new THREE.Color('#59c9d6') },
    uDeep: { value: new THREE.Color('#3fa9c9') }, uFoam: { value: new THREE.Color('#f4fffb') },
  };
  const mat = curve(new THREE.MeshLambertMaterial());
  const bend = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    bend(sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'uniform float uTime;\nvarying vec2 vSea;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vSea = transformed.xz;
      transformed.y += 0.014 * sin(vSea.x * 0.8 + uTime * 1.1) + 0.012 * sin(vSea.y * 0.65 - uTime * 0.8);`,
    );
    sh.fragmentShader = `uniform float uTime;\nuniform sampler2D uCoast;
      uniform vec3 uShallow;\nuniform vec3 uMid;\nuniform vec3 uDeep;\nuniform vec3 uFoam;\nvarying vec2 vSea;\n`
      + sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float d = texture2D(uCoast, vSea / ${COAST_M.toFixed(1)} + 0.5).r * ${(FAR_D + 0.5).toFixed(1)} - 0.5;
          float w = 0.5 * sin(vSea.x * 1.9 + uTime * 1.1) + 0.5 * sin(vSea.y * 2.3 - uTime * 0.9 + vSea.x * 0.7);
          vec3 sea = mix(uShallow, uMid, smoothstep(0.1, 1.1, d));
          sea = mix(sea, uDeep, smoothstep(1.0, 2.9, d));
          float foam = 1.0 - smoothstep(0.0, 0.05, d - 0.19 - 0.05 * w);
          float p = fract(uTime * 0.16);
          foam = max(foam, (1.0 - smoothstep(0.02, 0.06, abs(d - 0.95 + 0.65 * p - 0.06 * w))) * p * (1.0 - p) * 2.4);
          float g = sin(vSea.x * 0.9 + 1.5 * sin(vSea.y * 0.7 + uTime * 0.4)) * sin(vSea.y * 2.6 + sin(vSea.x * 0.8) - uTime * 0.5);
          foam = max(foam, smoothstep(0.93, 0.97, g) * 0.3 * smoothstep(0.8, 1.6, d));
          diffuseColor.rgb = mix(sea, uFoam, foam);
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'curva-mar';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WATER_Y;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const toTexel = (m) => (m / COAST_M + 0.5) * COAST - 0.5;
  const toMeter = (t) => ((t + 0.5) / COAST - 0.5) * COAST_M;
  return {
    mesh, uniforms,
    /** Recalcula a distância até a costa. segs = [x1,z1,x2,z2,...] */
    setCoast(segs, isLand) {
      dist.fill(FAR_D);
      for (let s = 0; s < segs.length; s += 4) {
        const ax = segs[s], az = segs[s + 1], ex = segs[s + 2] - ax, ez = segs[s + 3] - az;
        const len = ex * ex + ez * ez || 1e-6;
        const i0 = Math.max(0, Math.ceil(toTexel(Math.min(ax, ax + ex) - FAR_D)));
        const i1 = Math.min(COAST - 1, Math.floor(toTexel(Math.max(ax, ax + ex) + FAR_D)));
        const j0 = Math.max(0, Math.ceil(toTexel(Math.min(az, az + ez) - FAR_D)));
        const j1 = Math.min(COAST - 1, Math.floor(toTexel(Math.max(az, az + ez) + FAR_D)));
        for (let j = j0; j <= j1; j++) {
          const pz = toMeter(j) - az;
          for (let i = i0; i <= i1; i++) {
            const px = toMeter(i) - ax;
            const t = clamp((px * ex + pz * ez) / len, 0, 1);
            const qx = px - ex * t, qz = pz - ez * t, d = Math.sqrt(qx * qx + qz * qz);
            if (d < dist[j * COAST + i]) dist[j * COAST + i] = d;
          }
        }
      }
      for (let j = 0, k = 0; j < COAST; j++) {
        const cz = toCell(toMeter(j));
        for (let i = 0; i < COAST; i++, k++) {
          const d = isLand(toCell(toMeter(i)), cz) ? -dist[k] : dist[k];
          data[k] = Math.round(clamp((d + 0.5) / (FAR_D + 0.5), 0, 1) * 255);
        }
      }
      tex.needsUpdate = true;
    },
  };
}

// ---------- partículas ----------
const MAXP = 48;
function makeParticles() {
  const geo = new THREE.OctahedronGeometry(0.07, 0);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
  const mesh = new THREE.InstancedMesh(geo, curve(new THREE.MeshLambertMaterial({ vertexColors: true })), MAXP);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const list = [];
  m.makeScale(0, 0, 0);
  for (let i = 0; i < MAXP; i++) {
    list.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 6, size: 1 });
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, col);
  }
  mesh.frustumCulled = false;
  mesh.visible = false;
  let next = 0;
  return {
    mesh,
    puff(x, y, z, hex, n = 6, opt = {}) {
      const { spread = 0.35, up = 1.8, gravity = 6, life = 0.5 } = opt;
      for (let k = 0; k < n; k++) {
        const o = list[next], a = (k + Math.random() * 0.7) / n * Math.PI * 2;
        o.x = x + Math.cos(a) * spread; o.y = y; o.z = z + Math.sin(a) * spread;
        o.vx = Math.cos(a) * 0.9; o.vz = Math.sin(a) * 0.9; o.vy = up * (0.7 + Math.random() * 0.5);
        o.g = gravity; o.size = 0.8 + Math.random() * 0.6;
        o.max = o.life = life * (0.8 + Math.random() * 0.4);
        mesh.setColorAt(next, col.set(hex));
        next = (next + 1) % MAXP;
      }
      mesh.instanceColor.needsUpdate = true;
      mesh.visible = true;
    },
    update(dt) {
      if (!mesh.visible) return;
      let alive = false;
      for (let i = 0; i < MAXP; i++) {
        const o = list[i];
        if (o.life > 0) {
          o.life -= dt;
          o.vy -= o.g * dt;
          o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
          alive = true;
        }
        const k = o.life > 0 ? o.size * Math.min(1, o.life / o.max * 2) : 0;
        m.compose(p.set(o.x, o.y, o.z), q, s.set(k, k, k));
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = alive;
    },
  };
}

// ---------- terreno ----------
export function createTerrain(ctx) {
  const { world, scene, events } = ctx;
  const group = new THREE.Group();
  group.name = 'terreno';

  // Cópia do que está DESENHADO: a célula que sobe só entra na malha ao fim da animação.
  const hs = new Uint8Array(N * N), ks = new Uint8Array(N * N);
  const H = (cx, cz) => (inMap(cx, cz) ? hs[idx(cx, cz)] : 0);
  const K = (cx, cz) => (inMap(cx, cz) ? ks[idx(cx, cz)] : 1);
  const sandy = (cx, cz, L) => (L === 1 && H(cx, cz) === 1 && K(cx, cz) === 1 ? 1 : 0);

  const landMat = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));
  landMat.shadowSide = THREE.FrontSide; // a malha é aberta embaixo: pelo verso, a sombra dos degraus sai rasgada
  const geo = new THREE.BufferGeometry();
  const land = new THREE.Mesh(geo, landMat);
  land.castShadow = land.receiveShadow = true;
  land.frustumCulled = false;

  const water = makeWater();
  const parts = makeParticles();
  const blocks = [0, 1, 2].map(blockGeometry);
  const block = new THREE.Mesh(blocks[0], landMat);
  block.receiveShadow = true;
  block.visible = false;
  block.frustumCulled = false;
  group.add(land, water.mesh, block, parts.mesh);
  scene.add(group);

  const b = new Builder(24000);
  let uploaded = null;
  const active = new Uint8Array((N + 1) * (N + 1)); // vértice da grade com mudança de altura ou piso
  const radius = (vx, vz) => 0.31 + 0.12 * hash(vx, vz, 7);
  const isActive = (vx, vz) => active[vz * (N + 1) + vx] === 1;

  /** Canto k da célula: 1 = corta (desnível), 2 = troca de piso, 0 = reto. */
  function cornerState(cx, cz, k, L) {
    const [dx, dz] = CORNERS[k];
    const ha = H(cx + dx, cz), hb = H(cx, cz + dz);
    if (ha < L && hb < L) return 1;
    if (L !== H(cx, cz) || ha !== L || hb !== L || H(cx + dx, cz + dz) !== L) return 0;
    const me = K(cx, cz), ka = K(cx + dx, cz);
    if (ka === me || ka !== K(cx, cz + dz)) return 0;
    return K(cx + dx, cz + dz) === ka || ka === 2 ? 2 : 0; // caminho continua ligado na diagonal
  }
  const cornerArc = (cx, cz, k, sign, sA, sB) => {
    const [dx, dz] = CORNERS[k], vx = cx + (dx > 0 ? 1 : 0), vz = cz + (dz > 0 ? 1 : 0);
    return arc(vx - HALF, vz - HALF, dx, dz, radius(vx, vz), sign, sA, sB, true);
  };
  /** Pedacinho de piso entre o canto da célula e o arco. */
  function cornerFill(cx, cz, k, pts, y, kind) {
    const [dx, dz] = CORNERS[k];
    const x = cx + (dx > 0 ? 1 : 0) - HALF, z = cz + (dz > 0 ? 1 : 0) - HALF;
    const v = [warpX(x, z), y, warpZ(x, z)], cv = topColor(kind, v[0], v[2]);
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1];
      b.tri(v, UP, cv, [p.x, y, p.z], UP, topColor(kind, p.x, p.z), [q.x, y, q.z], UP, topColor(kind, q.x, q.z));
    }
  }

  function topFace(cx, cz) {
    const L = H(cx, cz), kind = K(cx, cz), y = L * LEVEL_H, ring = [];
    for (let k = 0; k < 4; k++) {
      const [dx, dz] = CORNERS[k], vx = cx + (dx > 0 ? 1 : 0), vz = cz + (dz > 0 ? 1 : 0);
      const st = cornerState(cx, cz, k, L);
      if (st) {
        const pts = cornerArc(cx, cz, k, 1, 0, 0);
        if (st === 2) cornerFill(cx, cz, k, pts, y, K(cx + dx, cz));
        ring.push(...(k % 2 ? pts : pts.slice().reverse()));
      } else {
        const r = radius(vx, vz), x = vx - HALF, z = vz - HALF, on = isActive(vx, vz);
        const onH = { x: warpX(x - dx * r, z), z: warpZ(x - dx * r, z) };
        const onV = { x: warpX(x, z - dz * r), z: warpZ(x, z - dz * r) };
        if (on) ring.push(k % 2 ? onH : onV);
        ring.push({ x: warpX(x, z), z: warpZ(x, z) });
        if (on) ring.push(k % 2 ? onV : onH);
      }
      // meio do lado até o próximo canto
      const [nx, nz] = SIDES[k], mx = cellX(cx) + nx * 0.5, mz = cellZ(cz) + nz * 0.5;
      ring.push({ x: warpX(mx, mz), z: warpZ(mx, mz) });
    }
    const x = warpX(cellX(cx), cellZ(cz)), z = warpZ(cellX(cx), cellZ(cz));
    const mid = mix(topColor(kind, x, z), TOP[kind][1], hash(cx, cz, 11) * 0.35);
    const c = [x, y, z];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      b.tri(c, UP, mid, [p.x, y, p.z], UP, topColor(kind, p.x, p.z), [q.x, y, q.z], UP, topColor(kind, q.x, q.z));
    }
  }

  const coast = [];
  const onCoast = (x1, z1, x2, z2) => { coast.push(x1, z1, x2, z2); };

  function layer(cx, cz, L) {
    const top = L * LEVEL_H, bottom = L === 1 ? FLOOR_Y : (L - 1) * LEVEL_H;
    const mark = L === 1 ? onCoast : null;
    const h = H(cx, cz);
    if (h >= L) {
      const lip = h === L, kind = K(cx, cz), s = sandy(cx, cz, L);
      for (const [nx, nz, ux, uz] of SIDES) {
        if (H(cx + nx, cz + nz) >= L) continue;
        const pts = [];
        const add = (t, sv) => {
          const x = cellX(cx) + nx * 0.5 + ux * t, z = cellZ(cz) + nz * 0.5 + uz * t;
          pts.push({ x: warpX(x, z), z: warpZ(x, z), nx, nz, s: sv });
        };
        for (const e of [-1, 1]) {
          const px = cx + ux * e, pz = cz + uz * e;
          const vx = cx + (nx + ux * e > 0 ? 1 : 0), vz = cz + (nz + uz * e > 0 ? 1 : 0);
          const r = radius(vx, vz), t = e * (0.5 - r);
          const straight = H(px, pz) >= L && H(px + nx, pz + nz) < L;
          const end = () => add(e * 0.5, (s + sandy(px, pz, L)) / 2);
          if (e < 0) { if (straight) end(); add(t, s); add(0, s); } else { add(t, s); if (straight) end(); }
        }
        strip(b, pts, top, bottom, kind, lip, mark);
      }
      for (let k = 0; k < 4; k++) {
        const [dx, dz] = CORNERS[k];
        if (H(cx + dx, cz) >= L || H(cx, cz + dz) >= L) continue;
        const pts = cornerArc(cx, cz, k, 1, s, s);
        strip(b, pts, top, bottom, kind, lip, mark);
        // o degrau de baixo aparece no canto cortado
        const ha = H(cx + dx, cz), hb = H(cx, cz + dz);
        if (L > 1 && (ha === L - 1 || hb === L - 1)) {
          cornerFill(cx, cz, k, pts, bottom, ha === L - 1 ? K(cx + dx, cz) : K(cx, cz + dz));
        }
      }
    } else {
      // canto de dentro: a terra dos vizinhos avança num arco
      for (let k = 0; k < 4; k++) {
        const [dx, dz] = CORNERS[k];
        const ha = H(cx + dx, cz), hb = H(cx, cz + dz), hd = H(cx + dx, cz + dz);
        if (ha < L || hb < L || hd < L) continue;
        const lip = Math.min(ha, hb, hd) === L;
        const kind = !lip || hd === L ? K(cx + dx, cz + dz) : ha === L ? K(cx + dx, cz) : K(cx, cz + dz);
        // o arco começa no lado horizontal (vizinho em z) e termina no vertical (vizinho em x)
        const pts = cornerArc(cx, cz, k, -1, sandy(cx, cz + dz, L), sandy(cx + dx, cz, L));
        strip(b, pts, top, bottom, kind, lip, mark);
        if (lip) cornerFill(cx, cz, k, pts, top, kind);
      }
    }
  }

  function build() {
    b.count = 0;
    coast.length = 0;
    for (let vz = 0; vz <= N; vz++) {
      for (let vx = 0; vx <= N; vx++) {
        const h = H(vx, vz), k = K(vx, vz);
        let diff = 0;
        for (let i = 1; i < 4; i++) {
          const x = vx - (i & 1), z = vz - (i >> 1);
          if (H(x, z) !== h || K(x, z) !== k) diff = 1;
        }
        active[vz * (N + 1) + vx] = diff;
      }
    }
    for (let cz = 0; cz < N; cz++) {
      for (let cx = 0; cx < N; cx++) {
        if (H(cx, cz) > 0) topFace(cx, cz);
        for (let L = 1; L <= 3; L++) layer(cx, cz, L);
      }
    }
    if (uploaded !== b.pos) {
      // os arrays cresceram (ou é a primeira vez): cria os atributos de novo
      geo.dispose();
      for (const [name, arr] of [['position', b.pos], ['normal', b.nor], ['color', b.col]]) {
        geo.setAttribute(name, new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage));
      }
      uploaded = b.pos;
    }
    for (const name of ['position', 'normal', 'color']) {
      const at = geo.attributes[name];
      at.clearUpdateRanges();
      at.addUpdateRange(0, b.count * 3);
      at.needsUpdate = true;
    }
    geo.setDrawRange(0, b.count);
    water.setCoast(coast, (cx, cz) => H(cx, cz) > 0);
  }

  let pending = null; // { cx, cz, h, k } que está subindo
  let t = 0, mode = 0, baseY = 0; // mode: 0 nada, 1 sobe, -1 afunda

  function commit() {
    if (!pending) return;
    hs[idx(pending.cx, pending.cz)] = pending.h;
    ks[idx(pending.cx, pending.cz)] = pending.k;
    pending = null;
    build();
  }
  function rebuild() {
    for (let cz = 0; cz < N; cz++) {
      for (let cx = 0; cx < N; cx++) {
        hs[idx(cx, cz)] = world.h(cx, cz);
        ks[idx(cx, cz)] = world.kind(cx, cz);
      }
    }
    pending = null;
    mode = 0;
    block.visible = false;
    build();
  }

  events.on('terrain', ({ cx, cz }) => {
    if (!inMap(cx, cz)) { rebuild(); return; }
    commit();
    const i = idx(cx, cz), h0 = hs[i], k0 = ks[i], h = world.h(cx, cz), k = world.kind(cx, cz);
    const x = cellX(cx), z = cellZ(cz);
    const dust = ['#b98a5a', '#f2dfae', '#d9b98a'][k];
    block.visible = false;
    mode = 0;
    if (h > h0) {
      pending = { cx, cz, h, k };
      mode = 1;
      baseY = h0 * LEVEL_H;
      block.geometry = blocks[k];
      parts.puff(x, Math.max(baseY, WATER_Y) + 0.1, z, h0 === 0 ? '#f4fffb' : dust, 6, { spread: 0.5 });
    } else {
      hs[i] = h; ks[i] = k;
      build();
      if (h < h0) {
        mode = -1;
        baseY = h * LEVEL_H;
        block.geometry = blocks[k0];
      }
      parts.puff(x, Math.max(h * LEVEL_H, WATER_Y) + 0.1, z, h === 0 ? '#f4fffb' : dust, 6);
    }
    if (mode) {
      t = 0;
      block.position.set(x, baseY, z);
      block.scale.setScalar(mode > 0 ? 0.001 : 1);
      block.visible = true;
    }
  });

  rebuild();

  return {
    group,
    rebuild,
    /** Extra: partículas para outros efeitos (folhas, poeira, respingo). */
    puff: parts.puff,
    update(dt) {
      water.uniforms.uTime.value += dt;
      parts.update(dt);
      if (!mode) return;
      t += dt;
      const f = Math.min(1, t / ANIM);
      if (mode > 0) {
        block.scale.setScalar(Math.max(0.001, f < 0.65 ? 1.1 * Math.sin(f / 0.65 * Math.PI / 2) : lerp(1.1, 1, (f - 0.65) / 0.35)));
      } else {
        block.position.y = baseY - (LEVEL_H + 0.02) * f * f;
        block.scale.set(1 - 0.12 * f, 1, 1 - 0.12 * f);
      }
      if (f >= 1) {
        mode = 0;
        block.visible = false;
        commit();
      }
    },
  };
}
