// Terreno da ilha: malha em pedaços de 12x12 (cor por vértice, cantos redondos, piso desenhado no shader),
// mar com espuma, bloco animado ao editar e um pool de partículas.
import * as THREE from 'three';
import { N, KINDS, LEVEL_H, WATER_Y, isGrass, cellX, cellZ, toCell, inMap, idx, hash, clamp, lerp } from './core.js';
import { curve, curveUniform, focusUniform } from './material.js';

const HALF = N / 2;
const ARC = 3;          // segmentos por canto redondo
const ANIM = 0.25;      // duração do bloco temporário
const FLOOR_Y = 0.1;    // pé das laterais, escondido sob a água
const UP = [0, 1, 0];
const CHUNK = 12, PER_SIDE = Math.ceil(N / CHUNK), CHUNK_R = CHUNK * Math.SQRT1_2 + 0.9;

const rgb = (hex) => new THREE.Color(hex).toArray();
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const TOP = KINDS.map((k) => k.cor.map(rgb));
const EARTH = ['#b98a5a', '#946a45'].map(rgb), DUST = '#b98a5a';
const SAND = 1, WOOD = 9;
// Borda (a faixa que cai sobre a lateral) e lateral [em cima, embaixo] de cada piso.
const EDGE = {
  grama: ['#68ab47'], areia: ['#dcc48e', '#dcc48e', '#cba877'], caminho: ['#bf9a68'],
  grama_clara: ['#8cbf55'], grama_mata: ['#3f7f3c', '#8a6442', '#6d4d33'], grama_florida: ['#6fb14f'],
  grama_seca: ['#b39c45', '#c09560', '#99734a'], pedra: ['#96948f', '#a3a09a', '#7f7c78'],
  tijolo: ['#b0644a', '#b5694f', '#8b4d3b'], madeira: ['#a87846', '#a5764a', '#7a5434'],
  lajota: ['#d8c6a6', '#cdbb9c', '#a59377'], terra: ['#7c5535', '#84593a', '#634229'],
};
const LIP = KINDS.map((k, i) => (EDGE[k.id] ? rgb(EDGE[k.id][0]) : mul(TOP[i][1], 0.8)));
const WALL = KINDS.map((k) => (EDGE[k.id]?.[1] ? EDGE[k.id].slice(1).map(rgb) : EARTH));
// Quanto a cor varia de um lugar para outro (pisos montados variam peça a peça, no shader).
const VARY = KINDS.map((k, i) => (isGrass(i) || i <= 2 ? 1 : k.id === 'lajota' ? 0 : 0.5));
// Na diagonal, o piso de maior peso continua ligado (um caminho não se parte no canto).
const WEIGHT = KINDS.map((k, i) => (isGrass(i) || i === SAND ? 0 : i));

const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Ruído suave 0..1 (interpola o hash fixo). */
function noise(x, z) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  let u = x - x0, v = z - z0;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash(x0, z0, 3), hash(x0 + 1, z0, 3), u), lerp(hash(x0, z0 + 1, 3), hash(x0 + 1, z0 + 1, 3), u), v);
}
export const topColor = (kind, x, z) => mix(TOP[kind][0], TOP[kind][1], VARY[kind] * noise(x * 0.38 + 50, z * 0.38 + 50));

// Deforma de leve a grade (até ~0,07 m): tira o ar de quadriculado sem afetar a colisão.
const WA = 0.045, WB = 0.025; // o shader do chão usa os mesmos números
export const warpX = (x, z) => x + WA * Math.sin(z * 1.3 + 0.7) + WB * Math.sin(x * 0.9 + z * 2.1);
export const warpZ = (x, z) => z + WA * Math.sin(x * 1.45 + 2.1) + WB * Math.sin(z * 1.1 - x * 1.9);

// ---------- pisos ----------
// O desenho de cada piso (juntas, tábuas, tufos, florzinhas) sai no shader, a partir da posição e do
// atributo `piso` (índice em KINDS; SIDE = lateral lisa; PLANKS = lateral de tábuas).
const SIDE = 99, PLANKS = 20;
const FLOOR_GLSL = `
varying float vPiso;
varying vec3 vChao;
float rnd(vec2 p) { p = fract(p * vec2(0.1231, 0.3117)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float risco(float d, float w, float px) { return 1.0 - smoothstep(w, w + 0.008 + px * 1.3, d); }
/** Tufos de 3 folhinhas espalhados: s por metro, quantidade n (0..1). */
float tufos(vec2 q, float s, float n, float px) {
  vec2 i = floor(q * s), f = fract(q * s) - 0.5;
  if (rnd(i) > n) return 0.0;
  f -= (vec2(rnd(i + 7.0), rnd(i + 19.0)) - 0.5) * 0.36;
  float y = 0.14 - f.y, w = 0.045 * (1.0 - y / 0.3), e = 0.02 + px * s;
  float d = min(abs(f.x), min(abs(f.x - 0.05 - y * 0.42), abs(f.x + 0.05 + y * 0.42)) + 0.12 * smoothstep(0.17, 0.2, y));
  return step(0.0, y) * step(y, 0.3) * (1.0 - smoothstep(w, w + e, d));
}
/** Pontinhos redondos: raio r em fração da casa. */
float pontos(vec2 q, float s, float n, float r, float px) {
  vec2 i = floor(q * s), f = fract(q * s) - 0.5;
  if (rnd(i + 3.0) > n) return 0.0;
  f -= (vec2(rnd(i + 11.0), rnd(i + 23.0)) - 0.5) * (0.9 - 2.0 * r);
  return 1.0 - smoothstep(r - 0.03, r + 0.03 + px * s, length(f));
}
vec3 desenhaPiso(vec3 c) {
  int k = int(vPiso + 0.5);
  vec2 q = vChao.xz;
  float px = max(fwidth(q.x), fwidth(q.y));
  if (k > 20) return c;
  float fina = 1.0 - smoothstep(0.045, 0.11, px); // de longe o detalhe some, sem chiado
  if (k == 20) {
    float x = (q.x + q.y) * 4.0, d = min(fract(x), 1.0 - fract(x)) / 4.0;
    return c * (0.9 + 0.16 * rnd(vec2(floor(x), 5.0))) * (1.0 - 0.42 * risco(d, 0.008, px) * fina);
  }
  if (k == 0) return c * (1.0 - 0.1 * tufos(q, 1.8, 0.3, px) * fina); // o gramado 3D (grass.js) cresce por cima
  if (k == 1) {
    float o = sin(q.y * 8.0 + 1.6 * sin(q.x * 1.3) + sin(q.x * 3.1 + q.y));
    return c * (1.0 + (0.022 * o - 0.12 * pontos(q, 5.0, 0.16, 0.12, px) + 0.05 * pontos(q + 9.3, 4.0, 0.15, 0.13, px)) * fina);
  }
  if (k == 2) {
    float p = pontos(q, 3.0, 0.32, 0.17, px), s = pontos(q - vec2(0.0, 0.025), 3.0, 0.32, 0.17, px);
    return c * (1.0 + (0.13 * p - 0.15 * s * (1.0 - p)) * fina);
  }
  if (k == 3) { // gramado aparado em faixas
    float f = smoothstep(-0.12, 0.12, sin((q.x + q.y) * 2.2214));
    return c * (0.965 + 0.06 * f) * (1.0 + 0.12 * tufos(q, 1.5, 0.16, px) * fina);
  }
  if (k == 4) {
    c *= 1.0 - (0.24 * tufos(q, 1.5, 0.55, px) + 0.0) * fina;
    return mix(c, vec3(0.42, 0.24, 0.07), 0.6 * pontos(q * vec2(1.0, 1.5) + 5.0, 2.0, 0.22, 0.09, px) * fina);
  }
  if (k == 5) {
    c *= 1.0 - 0.15 * tufos(q, 1.8, 0.35, px) * fina;
    vec2 i = floor(q * 2.4), f = fract(q * 2.4) - 0.5;
    float r = rnd(i + 41.0);
    if (r > 0.62) return c;
    f -= (vec2(rnd(i + 5.0), rnd(i + 13.0)) - 0.5) * 0.55;
    float l = length(f), e = 0.02 + px * 2.4, a = atan(f.y, f.x) * 5.0 + r * 20.0;
    vec3 cor = r < 0.22 ? vec3(1.0, 0.97, 0.9) : r < 0.42 ? vec3(0.98, 0.5, 0.62) : vec3(1.0, 0.78, 0.2);
    c = mix(c, cor, (1.0 - smoothstep(0.0, e, l - 0.115 - 0.035 * cos(a))) * (0.35 + 0.65 * fina));
    return mix(c, r < 0.42 ? vec3(1.0, 0.68, 0.12) : vec3(0.75, 0.35, 0.08), (1.0 - smoothstep(0.0, e, l - 0.045)) * fina);
  }
  if (k == 6) return c * (1.0 + (0.14 * tufos(q + 3.7, 2.3, 0.5, px) - 0.18 * tufos(q, 2.1, 0.55, px)) * fina);
  if (k == 7) { // pedras irregulares
    vec2 p = q * 2.1, i = floor(p), f = fract(p), id = i;
    float a = 9.0, b = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y)), g = i + o;
      float d = length(o + 0.2 + 0.6 * vec2(rnd(g), rnd(g + 17.0)) - f);
      if (d < a) { b = a; a = d; id = g; } else if (d < b) b = d;
    }
    return c * (1.0 + 0.16 * (rnd(id + 31.0) - 0.5)) * (1.0 - 0.27 * risco((b - a) / 4.2, 0.012, px) * (0.4 + 0.6 * fina));
  }
  if (k == 8) { // meio tijolo de amarração
    float l = floor(q.y * 5.0), x = q.x * 2.5 + 0.5 * mod(l, 2.0), y = fract(q.y * 5.0);
    float d = min(min(fract(x), 1.0 - fract(x)) / 2.5, min(y, 1.0 - y) / 5.0);
    c *= 0.9 + 0.2 * rnd(vec2(floor(x), l));
    return mix(c, vec3(0.79, 0.58, 0.44), 0.62 * risco(d, 0.007, px) * (0.35 + 0.65 * fina));
  }
  if (k == 9) { // tábuas ao longo de x
    float l = floor(q.y * 4.0), y = fract(q.y * 4.0), x = q.x * 0.5 + 0.37 * l;
    float d = min(min(y, 1.0 - y) / 4.0, min(fract(x), 1.0 - fract(x)) * 2.0);
    c *= 0.91 + 0.17 * rnd(vec2(floor(x), l)) + 0.03 * sin(q.y * 95.0 + 2.0 * sin(q.x * 2.3 + l)) * fina;
    return c * (1.0 - 0.45 * risco(d, 0.007, px) * (0.45 + 0.55 * fina));
  }
  if (k == 10) { // xadrez de lajotas de meio metro
    vec2 p = q * 2.0, i = floor(p), f = abs(fract(p) - 0.5);
    c *= mix(vec3(1.0), vec3(0.74, 0.93, 1.09), mod(i.x + i.y, 2.0)) * (0.97 + 0.05 * rnd(i));
    return c * (1.0 - 0.2 * risco((0.5 - max(f.x, f.y)) / 2.0, 0.007, px) * (0.4 + 0.6 * fina));
  }
  if (k == 11) { // sulcos da horta
    float o = sin(q.y * 12.5664 + 0.35 * sin(q.x * 3.0));
    return c * (1.0 + (0.13 * o - 0.14 * pontos(q, 4.0, 0.4, 0.13, px)) * (0.3 + 0.7 * fina));
  }
  return c;
}
`;
/** Material do chão: cor por vértice + desenho do piso. */
function makeLandMaterial() {
  const mat = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const bend = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    bend(sh, r);
    // desfaz (quase todo) o desvio da grade, para o desenho acompanhar as células
    sh.vertexShader = `attribute float piso;\nvarying float vPiso;\nvarying vec3 vChao;\n${sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vPiso = piso;
      vChao = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vChao.xz -= vec2(${WA} * sin(vChao.z * 1.3 + 0.7) + ${WB} * sin(vChao.x * 0.9 + vChao.z * 2.1),
        ${WA} * sin(vChao.x * 1.45 + 2.1) + ${WB} * sin(vChao.z * 1.1 - vChao.x * 1.9));`,
    )}`;
    sh.fragmentShader = FLOOR_GLSL + sh.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n  diffuseColor.rgb = desenhaPiso(diffuseColor.rgb);',
    );
  };
  mat.customProgramCacheKey = () => 'curva-chao';
  mat.shadowSide = THREE.FrontSide; // a malha é aberta embaixo: pelo verso, a sombra dos degraus sai rasgada
  return mat;
}

/** Junta triângulos em arrays que crescem quando preciso. Corrige sozinho o sentido da face. */
class Builder {
  constructor(verts) {
    this.count = 0;
    this.piso = SIDE; // piso dos próximos triângulos
    this.alloc(verts);
  }
  alloc(verts) {
    const old = this.pos && [this.pos, this.nor, this.col, this.kin];
    this.cap = verts;
    this.pos = new Float32Array(verts * 3);
    this.nor = new Float32Array(verts * 3);
    this.col = new Float32Array(verts * 3);
    this.kin = new Uint8Array(verts);
    if (old) { this.pos.set(old[0]); this.nor.set(old[1]); this.col.set(old[2]); this.kin.set(old[3]); }
  }
  put(p, n, c) {
    this.kin[this.count] = this.piso;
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
  const [wallA, wallB] = WALL[kind];
  for (let i = 0; i + 1 < rings.length; i++) {
    const p = rings[i], q = rings[i + 1];
    const quad = (k1, k2, np, nq, cp, cq, cp2, cq2) => {
      b.tri(p[k1], np, cp, q[k1], nq, cq, q[k2], nq, cq2);
      b.tri(p[k1], np, cp, q[k2], nq, cq2, p[k2], np, cp2);
    };
    if (lip) {
      b.piso = kind;
      quad('a', 'b', p.bevel, q.bevel, p.color, q.color, p.color, q.color);
      b.piso = SIDE;
      quad('b', 'c', p.out, q.out, p.color, q.color, LIP[kind], LIP[kind]);
    }
    b.piso = kind === WOOD ? PLANKS : SIDE;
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

/** Passa o que o Builder juntou para a geometria; só cria atributos novos quando não cabem (`slack` = folga). */
const ATTRS = [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['piso', 'kin', 1]];
function upload(g, b, slack) {
  const n = b.count, grow = !g.attributes.position || g.attributes.position.count < n;
  if (grow) g.dispose();
  for (const [name, from, size] of ATTRS) {
    if (grow) {
      const at = new THREE.BufferAttribute(new b[from].constructor(Math.ceil(n * slack) * size), size);
      g.setAttribute(name, at.setUsage(THREE.DynamicDrawUsage));
    }
    const at = g.attributes[name];
    at.array.set(b[from].subarray(0, n * size));
    at.clearUpdateRanges();
    at.addUpdateRange(0, n * size);
    at.needsUpdate = true;
  }
  g.setDrawRange(0, n);
  return g;
}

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
  b.piso = kind;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1];
    b.tri([0, LEVEL_H, 0], UP, mid, [p.x, LEVEL_H, p.z], UP, mid, [q.x, LEVEL_H, q.z], UP, mid);
  }
  strip(b, pts, LEVEL_H, 0, kind, true);
  return upload(new THREE.BufferGeometry(), b, 1);
}

// ---------- mar ----------
const COAST_M = N + 8, COAST = COAST_M * 4;     // campo de distância até a costa: 4 pontos por metro
const FAR_D = 3;                               // distância máxima guardada

function makeWater() {
  const dist = new Float32Array(COAST * COAST);
  const data = new Uint8Array(COAST * COAST).fill(255);
  const tex = new THREE.DataTexture(data, COAST, COAST, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  // Grade fina perto da ilha e larga no horizonte (a curvatura precisa de vértices).
  const half = [0];
  while (half.at(-1) < HALF + 2) half.push(half.at(-1) + 1.5);
  for (const step of [2, 2.5, 3, 4, 5, 6, 8, 10, 12, 14]) half.push(half.at(-1) + step);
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
    /**
     * Recalcula a distância até a costa. lists = listas de trechos [x1,z1,x2,z2,...];
     * area = {x0,z0,x1,z1} em metros: refaz só o que uma mudança ali dentro alcança.
     */
    setCoast(lists, isLand, area) {
      const reach = FAR_D + 0.3;
      const lo = (v) => (area ? clamp(Math.floor(toTexel(v - reach)), 0, COAST - 1) : 0);
      const hi = (v) => (area ? clamp(Math.ceil(toTexel(v + reach)), 0, COAST - 1) : COAST - 1);
      const wi0 = lo(area?.x0), wi1 = hi(area?.x1), wj0 = lo(area?.z0), wj1 = hi(area?.z1);
      for (let j = wj0; j <= wj1; j++) dist.fill(FAR_D, j * COAST + wi0, j * COAST + wi1 + 1);
      for (const segs of lists) {
        for (let s = 0; s < segs.length; s += 4) {
          const ax = segs[s], az = segs[s + 1], ex = segs[s + 2] - ax, ez = segs[s + 3] - az;
          const i0 = Math.max(wi0, Math.ceil(toTexel(Math.min(ax, ax + ex) - FAR_D)));
          const i1 = Math.min(wi1, Math.floor(toTexel(Math.max(ax, ax + ex) + FAR_D)));
          const j0 = Math.max(wj0, Math.ceil(toTexel(Math.min(az, az + ez) - FAR_D)));
          const j1 = Math.min(wj1, Math.floor(toTexel(Math.max(az, az + ez) + FAR_D)));
          if (i0 > i1 || j0 > j1) continue;
          const len = ex * ex + ez * ez || 1e-6;
          for (let j = j0; j <= j1; j++) {
            const pz = toMeter(j) - az;
            for (let i = i0; i <= i1; i++) {
              const px = toMeter(i) - ax;
              const t = clamp((px * ex + pz * ez) / len, 0, 1);
              const qx = px - ex * t, qz = pz - ez * t, d2 = qx * qx + qz * qz, k = j * COAST + i;
              if (d2 < dist[k] * dist[k]) dist[k] = Math.sqrt(d2);
            }
          }
        }
      }
      for (let j = wj0; j <= wj1; j++) {
        const cz = toCell(toMeter(j));
        for (let i = wi0, k = j * COAST + wi0; i <= wi1; i++, k++) {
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

  const landMat = makeLandMaterial();
  // Um pedaço por bloco de CHUNK x CHUNK células; `coast` guarda os trechos de costa dele.
  const chunks = [];
  for (let oz = 0; oz < N; oz += CHUNK) {
    for (let ox = 0; ox < N; ox += CHUNK) {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), landMat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      const center = new THREE.Vector3(ox + CHUNK / 2 - HALF, 0.75, oz + CHUNK / 2 - HALF);
      mesh.geometry.boundingSphere = new THREE.Sphere(center.clone(), CHUNK_R);
      group.add(mesh);
      chunks.push({ ox, oz, mesh, center, coast: [], dirty: false, empty: true });
    }
  }
  const chunkAt = (cx, cz) => chunks[Math.floor(cz / CHUNK) * PER_SIDE + Math.floor(cx / CHUNK)];

  const water = makeWater();
  const parts = makeParticles();
  const blocks = KINDS.map((_, k) => blockGeometry(k));
  const block = new THREE.Mesh(blocks[0], landMat);
  block.receiveShadow = true;
  block.visible = false;
  block.frustumCulled = false;
  group.add(water.mesh, block, parts.mesh);
  scene.add(group);

  const b = new Builder(16000); // rascunho comum: um pedaço por vez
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
    return K(cx + dx, cz + dz) === ka || WEIGHT[ka] > WEIGHT[me] ? 2 : 0;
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
    b.piso = kind;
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
    const mid = mix(topColor(kind, x, z), TOP[kind][1], hash(cx, cz, 11) * 0.35 * VARY[kind]);
    const c = [x, y, z];
    b.piso = kind; // depois dos cantos, que podem ter outro piso
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      b.tri(c, UP, mid, [p.x, y, p.z], UP, topColor(kind, p.x, p.z), [q.x, y, q.z], UP, topColor(kind, q.x, q.z));
    }
  }

  let coast = null; // lista do pedaço em construção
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
        const same = ha === L && hb === L && K(cx + dx, cz) === K(cx, cz + dz);
        const kind = same ? K(cx + dx, cz) : !lip || hd === L ? K(cx + dx, cz + dz) : ha === L ? K(cx + dx, cz) : K(cx, cz + dz);
        // o arco começa no lado horizontal (vizinho em z) e termina no vertical (vizinho em x)
        const pts = cornerArc(cx, cz, k, -1, sandy(cx, cz + dz, L), sandy(cx + dx, cz, L));
        strip(b, pts, top, bottom, kind, lip, mark);
        if (lip) cornerFill(cx, cz, k, pts, top, kind);
      }
    }
  }

  const markVertex = (vx, vz) => {
    const h = H(vx, vz), k = K(vx, vz);
    let diff = 0;
    for (let i = 1; i < 4; i++) {
      const x = vx - (i & 1), z = vz - (i >> 1);
      if (H(x, z) !== h || K(x, z) !== k) diff = 1;
    }
    active[vz * (N + 1) + vx] = diff;
  };

  function buildChunk(ch) {
    b.count = 0;
    let steps = false; // só pedaço com degrau precisa projetar sombra
    coast = ch.coast;
    coast.length = 0;
    for (let cz = ch.oz; cz < ch.oz + CHUNK; cz++) {
      for (let cx = ch.ox; cx < ch.ox + CHUNK; cx++) {
        const h = H(cx, cz);
        if (h > 0) topFace(cx, cz);
        // só há lateral onde esta célula ou alguma vizinha tem o nível e outra não tem
        let lo = h, hi = h;
        for (let i = 0; i < 9; i++) {
          const v = H(cx + (i % 3) - 1, cz + Math.floor(i / 3) - 1);
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        if (hi > 1) steps = true;
        for (let L = lo + 1; L <= hi; L++) layer(cx, cz, L);
      }
    }
    ch.dirty = false;
    ch.empty = b.count === 0;
    ch.mesh.castShadow = steps;
    ch.mesh.visible = !ch.empty;
    if (!ch.empty) upload(ch.mesh.geometry, b, 1.25);
  }

  const isLand = (cx, cz) => H(cx, cz) > 0;
  let shore = null; // região {x0,z0,x1,z1} da costa a refazer

  /** Muda uma célula desenhada e marca o que depende dela (as vizinhas também). */
  function setCell(cx, cz, h, k) {
    const near = () => { // tem água por perto?
      for (let i = 0; i < 9; i++) if (!isLand(cx + (i % 3) - 1, cz + Math.floor(i / 3) - 1)) return true;
      return false;
    };
    const wet = near();
    hs[idx(cx, cz)] = h;
    ks[idx(cx, cz)] = k;
    for (let i = 0; i < 4; i++) markVertex(cx + (i & 1), cz + (i >> 1));
    for (let i = 0; i < 9; i++) {
      const x = cx + (i % 3) - 1, z = cz + Math.floor(i / 3) - 1;
      if (inMap(x, z)) chunkAt(x, z).dirty = true;
    }
    if (wet || near()) {
      const x0 = cx - 1 - HALF, z0 = cz - 1 - HALF;
      if (!shore) shore = { x0, z0, x1: x0 + 3, z1: z0 + 3 };
      else {
        shore.x0 = Math.min(shore.x0, x0); shore.x1 = Math.max(shore.x1, x0 + 3);
        shore.z0 = Math.min(shore.z0, z0); shore.z1 = Math.max(shore.z1, z0 + 3);
      }
    }
  }
  const coasts = chunks.map((c) => c.coast);
  function flush() {
    for (const ch of chunks) if (ch.dirty) buildChunk(ch);
    if (shore) water.setCoast(coasts, isLand, shore);
    shore = null;
  }

  // Esconde o que passou da névoa e cresce a esfera de corte com o quanto a curvatura desce o pedaço na tela.
  const fwd = new THREE.Vector3(), camUp = new THREE.Vector3();
  function cull() {
    const cam = ctx.camera;
    if (!cam) return;
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    camUp.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const end = (scene.fog?.far ?? 60) + 1;
    for (const { mesh, center, empty } of chunks) {
      if (empty) continue;
      const depth = (center.x - cam.position.x) * fwd.x + (center.y - cam.position.y) * fwd.y + (center.z - cam.position.z) * fwd.z;
      mesh.visible = depth - CHUNK_R < end;
      const d = Math.max(0, Math.min(depth + CHUNK_R, end) - focusUniform.value);
      const drop = curveUniform.value * d * d / 2;
      const ball = mesh.geometry.boundingSphere;
      ball.center.copy(center).addScaledVector(camUp, -drop);
      ball.radius = CHUNK_R + drop + 0.8;
    }
  }

  let pending = null; // { cx, cz, h, k } que está subindo
  let t = 0, mode = 0, baseY = 0; // mode: 0 nada, 1 sobe, -1 afunda

  function commit() {
    if (!pending) return;
    setCell(pending.cx, pending.cz, pending.h, pending.k);
    pending = null;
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
    for (let vz = 0; vz <= N; vz++) for (let vx = 0; vx <= N; vx++) markVertex(vx, vz);
    chunks.forEach(buildChunk);
    water.setCoast(coasts, isLand);
    shore = null;
  }

  events.on('terrain', ({ cx, cz }) => {
    if (!inMap(cx, cz)) { rebuild(); return; }
    commit();
    const i = idx(cx, cz), h0 = hs[i], k0 = ks[i], h = world.h(cx, cz), k = world.kind(cx, cz);
    const x = cellX(cx), z = cellZ(cz);
    const dust = isGrass(k) ? DUST : KINDS[k].cor[0];
    block.visible = false;
    mode = 0;
    if (h > h0) {
      pending = { cx, cz, h, k };
      mode = 1;
      baseY = h0 * LEVEL_H;
      block.geometry = blocks[k];
      parts.puff(x, Math.max(baseY, WATER_Y) + 0.1, z, h0 === 0 ? '#f4fffb' : dust, 6, { spread: 0.5 });
    } else {
      setCell(cx, cz, h, k);
      if (h < h0) {
        mode = -1;
        baseY = h * LEVEL_H;
        block.geometry = blocks[k0];
      }
      parts.puff(x, Math.max(h * LEVEL_H, WATER_Y) + 0.1, z, h === 0 ? '#f4fffb' : dust, 6);
    }
    flush();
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
      cull();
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
        flush();
      }
    },
  };
}
