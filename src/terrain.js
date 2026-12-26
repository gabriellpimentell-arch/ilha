// Terreno da ilha: malha em pedaços de 12x12 (cor por vértice, cantos redondos, piso desenhado no shader),
// mar com espuma, bloco animado ao editar e um pool de partículas.
import * as THREE from 'three';
import { N, KINDS, LEVEL_H, WATER_Y, ARADA, isGrass, cellX, cellZ, toCell, inMap, idx, hash, clamp, lerp } from './core.js';
import { curve, curveUniform, focusUniform, tempoUniforms } from './material.js';
import { RUINA } from './canteiro.js';
import { isBuilding, lotOf } from './data/buildings.js';

const HALF = N / 2;
const ARC = 3;          // segmentos por canto redondo
const ANIM = 0.25;      // duração do bloco temporário
const FLOOR_Y = 0.1;    // pé das laterais, escondido sob a água
const FAR_D = 3;        // distância máxima até a costa guardada na textura (m)
const UP = [0, 1, 0];
const CHUNK = 12, PER_SIDE = Math.ceil(N / CHUNK), CHUNK_R = CHUNK * Math.SQRT1_2 + 0.9;

const rgb = (hex) => new THREE.Color(hex).toArray();
const TOP = KINDS.map((k) => k.cor.map(rgb));
const EARTH = ['#b98a5a', '#946a45'].map(rgb), DUST = '#b98a5a';
const WOOD = 9;
const isSand = (k) => k === 1 || KINDS[k]?.id === 'areia_rosa';
// Lateral [em cima, embaixo] de cada piso; sem linha aqui = barro.
const EDGE = {
  areia: ['#dcc48e', '#cba877'], grama_mata: ['#8a6442', '#6d4d33'], grama_seca: ['#c09560', '#99734a'],
  pedra: ['#a3a09a', '#7f7c78'], tijolo: ['#b5694f', '#8b4d3b'], madeira: ['#a5764a', '#7a5434'], lajota: ['#cdbb9c', '#a59377'],
  terra: ['#84593a', '#634229'], cascalho: ['#b39a7c', '#8a7258'], seixos: ['#a3937c', '#7c6a55'], mosaico: ['#d8ccb4', '#a89a80'], arada: ['#7a4f31', '#5d3b24'],
  parquet: ['#8f5a34', '#683f24'], folhas: ['#8a6442', '#6d4d33'], areia_rosa: ['#e6bcae', '#cf9f90'],
};
const WALL = KINDS.map((k) => (EDGE[k.id] ? EDGE[k.id].map(rgb) : EARTH));
// Pisos naturais mudam de cor em manchas largas; os montados variam peça a peça, no shader.
const NATURAL = KINDS.map((k, i) => isGrass(i) || isSand(i) || k.id === 'caminho' || k.id === 'terra');
// Na diagonal, o piso de maior peso continua ligado (um caminho não se parte no canto).
const WEIGHT = KINDS.map((k, i) => (isGrass(i) || isSand(i) || k.id === 'folhas' ? 0 : i));

const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Ruído suave 0..1 (interpola o hash fixo). */
function noise(x, z) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  let u = x - x0, v = z - z0;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash(x0, z0, 3), hash(x0 + 1, z0, 3), u), lerp(hash(x0, z0 + 1, 3), hash(x0 + 1, z0 + 1, 3), u), v);
}
/** Manchas do chão: [entre as duas cores do piso, fria ou quente]. O shader repete a conta de topColor com elas. */
const blotch = (x, z) => {
  const w = clamp((noise(x * 0.17 + 9, z * 0.17 + 31) - 0.2) / 0.6, 0, 1);
  return [noise(x * 0.38 + 50, z * 0.38 + 50), w * w * (3 - 2 * w), 0];
};
export function topColor(kind, x, z) {
  if (!NATURAL[kind]) return TOP[kind][0].slice();
  const [m, w] = blotch(x, z), c = mix(TOP[kind][0], TOP[kind][1], m);
  return [c[0] * lerp(0.89, 1.12, w), c[1] * lerp(0.965, 1.035, w), c[2] * lerp(1.04, 0.88, w)];
}

// Deforma de leve a grade (até ~0,07 m): tira o ar de quadriculado sem afetar a colisão.
const WA = 0.045, WB = 0.025; // o shader do chão usa os mesmos números
export const warpX = (x, z) => x + WA * Math.sin(z * 1.3 + 0.7) + WB * Math.sin(x * 0.9 + z * 2.1);
export const warpZ = (x, z) => z + WA * Math.sin(x * 1.45 + 2.1) + WB * Math.sin(z * 1.1 - x * 1.9);

// ---------- pisos ----------
// O desenho de cada piso sai no shader, a partir da posição. O atributo `piso` diz a peça: índice em KINDS = topo
// (a cor do vértice leva só [mancha 1, mancha 2, sombra da beirada]); +SOLTO = topo do bloco animado; SIDE = lateral; PLANKS = lateral de tábuas.
// Na emenda, o shader lê em `uMapa` o piso das 4 células mais próximas e mistura com borda deformada por ruído.
const SOLTO = 64, PLANKS = 98, SIDE = 99, NK = KINDS.length, ROSA = KINDS.findIndex((k) => k.id === 'areia_rosa');
// [altura na emenda: o mais alto faz sombra no outro, solto 0..1: quanto a borda se desfaz]
const RULE = {
  grama: [1, 1], areia: [0.4, 1], caminho: [0.3, 1], grama_clara: [1, 1], grama_mata: [1, 1], grama_florida: [1, 1], grama_seca: [1, 1],
  pedra: [0.7, 0.5], tijolo: [0.75, 0.12], madeira: [0.85, 0], lajota: [0.75, 0], terra: [0.25, 1], cascalho: [0.5, 1], seixos: [0.6, 0.55],
  mosaico: [0.75, 0], rodelas: [0.65, 0.55], parquet: [0.8, 0], pisantes: [1, 1], folhas: [0.9, 1], areia_rosa: [0.4, 1],
  arada: [0.3, 0.4],
};
// Tempo em cada piso: [quanto a neve cobre 0..1, 1 = junta poça na chuva]. O caminho fica mais limpo: dá para ver por onde andar.
const TEMPO = {
  grama: [0.86, 0], grama_clara: [0.86, 0], grama_mata: [0.8, 0], grama_florida: [0.86, 0], grama_seca: [0.76, 0], pisantes: [0.6, 0], folhas: [0.62, 0],
  areia: [0.36, 0], areia_rosa: [0.36, 0], caminho: [0.47, 1], terra: [0.52, 0], arada: [0.5, 0], madeira: [0.5, 0], rodelas: [0.52, 0],
};

/** Ruído ladrilhado 0..1 feito por conta (não é imagem): r e g = manchas em várias escalas, b = grão, a = veios. */
function noiseTexture() {
  const S = 256, data = new Uint8Array(S * S * 4), sum = new Float32Array(S * S);
  const layer = (ch, seed, octaves, ridge) => {
    sum.fill(0);
    for (const [cells, amp] of octaves) {
      const grid = new Float32Array(cells * cells), step = S / cells;
      for (let i = 0; i < grid.length; i++) grid[i] = hash(i % cells, Math.floor(i / cells), seed + cells);
      for (let y = 0, i = 0; y < S; y++) {
        const gy = y / step, y0 = Math.floor(gy), y1 = (y0 + 1) % cells;
        let v = gy - y0; v = v * v * (3 - 2 * v);
        for (let x = 0; x < S; x++, i++) {
          const gx = x / step, x0 = Math.floor(gx), x1 = (x0 + 1) % cells;
          let u = gx - x0; u = u * u * (3 - 2 * u);
          const n = lerp(lerp(grid[y0 * cells + x0], grid[y0 * cells + x1], u), lerp(grid[y1 * cells + x0], grid[y1 * cells + x1], u), v);
          sum[i] += amp * (ridge ? 1 - Math.abs(n * 2 - 1) : n);
        }
      }
    }
    let lo = Infinity, hi = -Infinity;
    for (const v of sum) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < sum.length; i++) data[i * 4 + ch] = Math.round((sum[i] - lo) / (hi - lo) * 255);
  };
  layer(0, 21, [[4, 1], [8, 0.55], [16, 0.3], [32, 0.16]]);
  layer(1, 57, [[4, 1], [8, 0.55], [16, 0.3], [32, 0.16]]);
  layer(2, 83, [[32, 0.7], [64, 1], [128, 0.8]]);
  layer(3, 95, [[4, 1], [8, 0.5], [16, 0.22]], true);
  const tex = new THREE.DataTexture(data, S, S);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const RND_GLSL = `
float rnd(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
vec2 rnd2(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
/** Anéis de pingo na água: cada casa da grade recebe um pingo por vez, num ponto sorteado. e = tamanho do pixel (m). */
float aneis(vec2 p, float t, float e) {
  float s = 0.0;
  for (int j = 0; j < 2; j++) {
    float z = 1.7 + 0.6 * float(j);
    vec2 q = p * z + 3.7 * float(j), c = floor(q);
    float f = t * 1.15 + 9.0 * rnd(c + 0.5), a = fract(f);
    if (rnd(c + 31.0 + 7.0 * floor(f)) > 0.5) continue; // nem toda casa pinga toda vez
    float d = length(q - c - 0.5 - 0.42 * (rnd2(c + 17.0 * floor(f)) - 0.5));
    s += (1.0 - a) * smoothstep(0.0, 0.12, a) * (1.0 - smoothstep(0.012, 0.045 + e * z, abs(d - 0.26 * a)));
    s += 0.7 * (1.0 - smoothstep(0.0, 0.12, a)) * (1.0 - smoothstep(0.02, 0.07 + e * z, d));
  }
  return s;
}
`;
/** Relevo da neve no chão, 0..1: onde é alto, a neve chega primeiro. O capim (grass.js) usa a mesma conta. */
export const NEVE_GLSL = `
float neveAlta(vec2 p) { return textureLod(uRuido, p * 0.11 + 0.37, 1.0).r * 0.62 + textureLod(uRuido, p * 0.43, 1.0).g * 0.38; }
`;
export const NEVE_GRAMA = TEMPO.grama[0];

const FLOOR_GLSL = `
uniform sampler2D uMapa;   // r = piso, g = nível de cada célula (+ 10 se as 8 vizinhas são iguais)
uniform sampler2D uRuido;
uniform sampler2D uCosta;  // g = distância até a linha d'água
uniform float uTempo;
uniform float uSimples;     // gráficos: 0 alto, 1 médio (sem os grãos), 2 leve (sem miudezas e com emenda seca)
uniform vec3 uCorA[${NK}];
uniform vec3 uCorB[${NK}];
uniform vec4 uRegra[${NK}]; // altura, solto, peso na diagonal, quanto a cor varia
// estações e chuva (ver tempoUniforms, em material.js)
uniform vec4 uEstacao;
uniform mat3 uRelva;
uniform float uNeve;
uniform float uMolhado;
uniform float uCai;
uniform vec3 uCeu;
uniform vec2 uTempoPiso[${NK}]; // quanto a neve cobre; junta poça
uniform float uFundo;           // o piso escurece embaixo do capim 3D; sem capim (vista de edição), não
varying float vPiso;
varying vec3 vChao;
vec2 gPiso; // uTempoPiso neste ponto, já misturado na emenda
const vec2 LUZ = vec2(-0.6, -0.8); // a luz pintada vem do alto, à esquerda
float px, fina, grao, nitidez; // tamanho do pixel no chão; detalhe médio e miúdo somem de longe, sem chiado

${RND_GLSL}${NEVE_GLSL}
/** Ruído: s = repetições por metro (0,25: manchas de 1 m para baixo). */
vec4 ruido(vec2 q, float s) { return textureLod(uRuido, q * s, nitidez + log2(s)); }
vec2 celula(vec2 c) { // piso e nível
  vec2 v = floor(texelFetch(uMapa, clamp(ivec2(c), ivec2(0), ivec2(${N - 1})), 0).rg * 255.0 + 0.5);
  return vec2(v.x, v.y >= 10.0 ? v.y - 10.0 : v.y);
}
/** 1 se a peça com centro em p nasceu numa célula do piso k: na emenda as peças ficam inteiras. */
float inteira(vec2 p, int k) { return int(celula(floor(p) + ${HALF.toFixed(1)}).x) == k ? 1.0 : 0.0; }
float cheio(float d, float e) { return 1.0 - smoothstep(-e, e, d); } // 1 dentro (d < 0), com borda macia

/** Pedrinhas soltas: cor em rgb já com luz; pinta sobre c com sombra própria. s por metro, n quantidade, r raio (fração). */
vec3 pedrinhas(vec3 c, vec2 q, float s, float n, float r, vec3 cor, float some) {
  if (some <= 0.0 || uSimples > 1.5) return c;
  vec2 p = q * s, i = floor(p), f = p - i, a = rnd2(i + 3.7);
  float t = rnd(i + 9.1);
  if (t > n) return c;
  r *= 0.55 + 0.45 * a.x;
  f -= r * 1.4 + (1.0 - 2.8 * r) * a;
  float g = t / n * 6.28, e = px * s;
  mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g));
  vec2 k = vec2(1.0, 1.35);
  float d = length(m * f * k) - r, sb = length(m * (f + LUZ * r * 0.45) * k) - r;
  c *= 1.0 - 0.32 * cheio(sb, 0.05 + e) * some;
  vec3 p3 = cor * (0.86 + 0.28 * a.y) * (1.0 + 0.3 * dot(f / r, LUZ));
  return mix(c, p3, cheio(d, 0.02 + e) * some);
}
/** Peça retangular: e = posição a partir do centro, h = meia medida, tudo em metros. Sai x = junta, y = luz do chanfro. */
vec2 peca(vec2 e, vec2 h, float r, float junta, float bisel) {
  vec2 d = abs(e) - h + r;
  float s = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r + junta;
  vec2 n = d.x > d.y ? vec2(sign(e.x), 0.0) : vec2(0.0, sign(e.y));
  if (d.x > 0.0 && d.y > 0.0) n = normalize(d) * sign(e);
  return vec2(smoothstep(-px * 0.7, px * 0.7 + 0.004, s), dot(n, LUZ) * smoothstep(-bisel, -bisel * 0.25, s));
}
/** Tufos de 3 folhinhas espalhados: s por metro, quantidade n (0..1). */
float tufos(vec2 q, float s, float n) {
  if (uSimples > 1.5) return 0.0;
  vec2 i = floor(q * s), f = fract(q * s) - 0.5;
  if (rnd(i) > n) return 0.0;
  f -= (rnd2(i + 7.0) - 0.5) * 0.36;
  float y = 0.14 - f.y, w = 0.045 * (1.0 - y / 0.3), e = 0.02 + px * s;
  float d = min(abs(f.x), min(abs(f.x - 0.05 - y * 0.42), abs(f.x + 0.05 + y * 0.42)) + 0.12 * smoothstep(0.17, 0.2, y));
  return step(0.0, y) * step(y, 0.3) * (1.0 - smoothstep(w, w + e, d)) * fina;
}
/** Pedras encaixadas: xy = do centro até aqui, z = distância até a junta, w = sorteio da pedra. */
vec4 encaixe(vec2 p, float solta) {
  vec2 i = floor(p), f = p - i, id = i, v = vec2(0.0);
  float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), t = g + 0.5 + solta * (rnd2(i + g) - 0.5) - f;
    float d = length(t);
    if (d < a) { b = a; a = d; id = i + g; v = -t; } else if (d < b) b = d;
  }
  return vec4(v, (b - a) * 0.5, rnd(id + 31.0));
}

/** Folha caída: uma por casa da grade. Pinta sobre c. */
vec3 folha(vec3 c, vec2 q, float s, float n) {
  vec2 p = q * s, i = floor(p), f = p - i - 0.5, a = rnd2(i + 5.3);
  float t = rnd(i + 17.0);
  if (t > n) return c;
  f -= (a - 0.5) * 0.3;
  float g = rnd(i + 2.2) * 6.28, e = px * s;
  mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g));
  vec2 u = m * f, v = m * (f + LUZ * 0.06);
  // amêndoa com pontinha
  float w = 0.17 * (1.0 - pow(abs(u.x) / 0.42, 1.7)) * (1.0 + 0.12 * sin(u.x * 60.0) * fina);
  float ws = 0.17 * (1.0 - pow(abs(v.x) / 0.42, 1.7));
  c *= 1.0 - 0.38 * cheio(abs(v.y) - ws, 0.04 + e) * step(abs(v.x), 0.42);
  float k = a.y;
  vec3 cor = k < 0.3 ? vec3(0.80, 0.30, 0.055) : k < 0.55 ? vec3(0.88, 0.50, 0.10) : k < 0.78 ? vec3(0.52, 0.15, 0.05) : k < 0.92 ? vec3(0.40, 0.20, 0.07) : vec3(0.62, 0.55, 0.12);
  cor *= 0.92 + 0.3 * a.x + 0.22 * sign(u.y) * dot(vec2(m[1][0], m[1][1]), LUZ);
  cor *= 1.0 - 0.3 * cheio(abs(u.y) - 0.012, 0.01 + e) * fina;
  return mix(c, cor, cheio(abs(u.y) - w, 0.012 + e) * step(abs(u.x), 0.42));
}

vec3 grama(vec3 c, vec2 q, vec4 n, float escuro) {
  // pinceladas curtas; mais escuro por baixo do capim 3D, para as folhas saltarem
  float t = uSimples > 1.5 ? 0.5 : ruido(q * vec2(1.7, 0.7) + n.r * 0.6, 0.6).b;
  c *= escuro * (0.9 + 0.2 * n.g + 0.2 * (t - 0.5) * fina);
  return uRelva * c;
}
/** q = posição (m), w = quanto se está para dentro do piso (0 fora, 0.5 na beira, 1 no meio), alfa = relevo 0..1. */
vec4 desenha(int k, vec2 q, float w, vec2 mancha) {
  vec3 A = uCorA[k], B = uCorB[k], c = mix(A, B, uRegra[k].w * mancha.x);
  if (uRegra[k].w >= 1.0) c *= mix(vec3(0.89, 0.965, 1.04), vec3(1.12, 1.035, 0.88), mancha.y);
  vec4 n = ruido(q, 0.23), n2 = vec4(0.5);
  if (k == 1 || k == 2 || k > 6) n2 = ruido(vec2(q.y, -q.x) * 0.97 + 3.1, 0.071); // o gramado não usa
  float h = 0.5;
  // as contas mais compridas aparecem uma vez só no programa: ele é copiado em cada chamada, e a placa demora a montá-lo
  vec4 e = vec4(0.0); // pedras encaixadas (7, 12, 13 e 15)
  if (k == 7 || k == 12 || k == 13 || k == 15) {
    e = encaixe(k == 7 ? q * 2.0 + 0.12 * (n.rg - 0.5) : k == 12 ? q * 9.5 : k == 13 ? q * vec2(3.6, 4.4) : q * 2.3, k == 7 ? 0.62 : k == 12 ? 0.95 : k == 13 ? 0.55 : 0.42);
  }
  bool capim = k == 0 || (k >= 3 && k <= 6);
  if (capim) c = grama(c, q, n, uFundo);

  if (k == 1 || k == ${ROSA}) { // areia: ondas do vento, manchas, grãos e conchinhas
    bool rosa = k != 1;
    // a onda chega, molha e a areia seca de novo (mesmo compasso da espuma)
    float costa = textureLod(uCosta, q / ${(N + 8).toFixed(1)} + 0.5, 0.0).g * ${FAR_D.toFixed(1)}, molhado = 0.0;
    if (costa < 1.2) {
      float onda = fract(uTempo * 0.16), limite = 0.56 + 0.34 * (n.g - 0.5) + 0.12 * (n2.r - 0.5) + 0.13 * (onda < 0.12 ? onda / 0.12 : 1.0 - (onda - 0.12) / 0.88);
      molhado = 1.0 - smoothstep(limite - 0.05, limite + 0.07, costa);
    }
    c *= mix(vec3(0.92, 0.88, 0.86), vec3(1.05, 1.03, 0.98), smoothstep(0.28, 0.68, n2.r * 0.55 + n.r * 0.45));
    c = mix(c, c * vec3(1.06, 0.95, 0.80), smoothstep(0.52, 0.8, n.g * 0.6 + n2.g * 0.4) * 0.8); // mancha quente
    float forca = smoothstep(0.26, 0.52, n2.g * 0.6 + n.g * 0.4) * (1.0 - molhado) * (0.4 + 0.6 * smoothstep(0.5, 0.8, w));
    float f = dot(q, vec2(0.22, 0.98)) * 17.0 + 6.5 * n.r + 8.0 * n2.r, o = fract(f / 6.2832);
    // cada onda: encosta longa que clareia, crista fina e sotavento curto na sombra
    float luz = smoothstep(0.1, 0.72, o) * (1.0 - smoothstep(0.76, 0.84, o)), sombra = smoothstep(0.76, 0.86, o) * (1.0 - smoothstep(0.86, 1.0, o));
    float crista = smoothstep(0.6, 0.74, o) * (1.0 - smoothstep(0.75, 0.8, o));
    forca *= 0.3 + 0.7 * fina;
    c *= 1.0 + forca * (0.08 * luz - 0.03 + 0.07 * crista);
    c = mix(c, c * vec3(0.80, 0.70, 0.65), forca * sombra * 0.9);
    c *= 1.0 + 0.16 * (ruido(q, 0.9).b - 0.5) * grao;
    c = pedrinhas(c, q + 0.31, 9.0, 0.07, 0.13, rosa ? vec3(0.95, 0.75, 0.7) : vec3(0.62, 0.42, 0.25), grao);
    c = pedrinhas(c, q, 3.1, 0.12, 0.1, rosa ? vec3(0.95, 0.88, 0.84) : vec3(0.75, 0.62, 0.46), fina);
    // conchinha em leque
    vec2 p = q * 0.9, i = floor(p), a = rnd2(i + 71.0);
    if (rnd(i + 77.0) < (rosa ? 0.5 : 0.3)) {
      vec2 u = (p - i - 0.2 - 0.6 * a) / 0.9;
      float g = (a.x - 0.5) * 3.0, e = px;
      u = mat2(cos(g), sin(g), -sin(g), cos(g)) * u;
      float an = atan(u.x, u.y + 0.035), r = length(u + vec2(0.0, 0.035)), R = 0.085 - 0.012 * an * an + 0.004 * cos(an * 14.0);
      float dentro = cheio(r - R, 0.003 + e) * cheio(abs(an) - 1.05, 0.06 + e * 12.0);
      c *= 1.0 - 0.28 * cheio(length(u + LUZ * 0.016) - 0.055, 0.02 + e) * fina;
      vec3 cc = mix(vec3(1.0, 0.93, 0.85), a.y < 0.5 ? vec3(0.95, 0.52, 0.45) : vec3(0.93, 0.68, 0.42), smoothstep(0.02, 0.09, r) * 0.75);
      cc *= 0.92 + 0.12 * cos(an * 14.0);
      c = mix(c, cc, dentro * fina);
    }
    // molhada: escura, lisa e com um filete de brilho na beira
    c = mix(c, c * (rosa ? vec3(0.76, 0.64, 0.62) : vec3(0.70, 0.60, 0.50)), molhado);
    c += vec3(0.10, 0.11, 0.11) * molhado * smoothstep(0.55, 0.8, n.g);
    h = 0.35 + 0.4 * n.b;
  } else if (k == 2) { // terra batida: miolo claro e gasto, beira escura
    float meio = smoothstep(0.5, 0.98, w + 0.28 * (n.r - 0.5));
    c *= mix(vec3(0.80, 0.72, 0.64), vec3(1.10, 1.09, 1.06), meio);
    c *= mix(vec3(0.93, 0.90, 0.88), vec3(1.07, 1.06, 1.05), smoothstep(0.3, 0.7, n.g * 0.6 + n2.r * 0.4));
    float v = ruido(q + 0.7, 0.13).a, v2 = ruido(q + 0.7 - LUZ * 0.03, 0.13).a; // sulcos rasos
    c *= 1.0 - (0.13 * smoothstep(0.8, 0.97, v) - 1.1 * clamp(v2 - v, -0.08, 0.08)) * meio * fina;
    vec2 p = q * 1.25, i = floor(p), a = rnd2(i + 33.0); // pares de pegadas
    if (rnd(i + 37.0) < 0.42) {
      vec2 u = (p - i - 0.5 - (a - 0.5) * 0.3) / 1.25;
      float g = a.x * 6.28;
      u = mat2(cos(g), sin(g), -sin(g), cos(g)) * u;
      u.y -= u.x > 0.0 ? 0.09 : -0.09;
      u.x = abs(u.x) - 0.06;
      float pe = length(u * vec2(1.0 + 1.6 * abs(u.y + 0.02), 0.55)) - 0.044;
      c *= 1.0 - 0.17 * cheio(pe, 0.012 + px) * fina * meio;
      c *= 1.0 + 0.09 * cheio(abs(pe - 0.014) - 0.004, 0.01 + px) * fina * meio;
    }
    c *= 1.0 + 0.13 * (ruido(q, 0.8).b - 0.5) * grao;
    c = pedrinhas(c, q, 2.3, 0.42 - 0.2 * meio, 0.2, vec3(0.70, 0.60, 0.48), fina);
    c = pedrinhas(c, q + 5.7, 6.0, 0.34 - 0.14 * meio, 0.2, vec3(0.60, 0.46, 0.32), grao);
    c = mix(c, vec3(0.20, 0.36, 0.07), tufos(q + 0.9, 2.6, 0.5) * (1.0 - smoothstep(0.55, 0.72, w)) * 0.8); // matinho na beira
    h = 0.3 + 0.4 * n.b;
  } else if (k == 3) { // gramado aparado em faixas
    c *= (0.965 + 0.06 * smoothstep(-0.12, 0.12, sin((q.x + q.y) * 2.2214)));
    h = 0.6 + 0.4 * n.b;
  } else if (k == 0 || k == 4 || k == 6) {
    c *= 1.0 - 0.2 * tufos(q, 1.8, 0.4) + 0.12 * tufos(q + 3.7, 2.3, 0.35);
    if (k == 4) c = pedrinhas(c, q * vec2(1.0, 1.4), 2.0, 0.2, 0.12, vec3(0.42, 0.24, 0.07), fina);
    h = 0.6 + 0.4 * n.b;
  } else if (k == 5) {
    c *= 1.0 - 0.15 * tufos(q, 1.8, 0.35);
    vec2 i = floor(q * 2.4), f = fract(q * 2.4) - 0.5;
    float r = rnd(i + 41.0);
    if (r < 0.62 * (1.0 - 0.75 * uEstacao.z - uNeve)) {
      f -= (rnd2(i + 5.0) - 0.5) * 0.55;
      float l = length(f), e = 0.02 + px * 2.4, a = atan(f.y, f.x) * 5.0 + r * 20.0;
      vec3 cor = r < 0.22 ? vec3(1.0, 0.97, 0.9) : r < 0.42 ? vec3(0.98, 0.5, 0.62) : vec3(1.0, 0.78, 0.2);
      c = mix(c, cor, (1.0 - smoothstep(0.0, e, l - 0.115 - 0.035 * cos(a))) * (0.35 + 0.65 * fina));
      c = mix(c, r < 0.42 ? vec3(1.0, 0.68, 0.12) : vec3(0.75, 0.35, 0.08), (1.0 - smoothstep(0.0, e, l - 0.045)) * fina);
    }
    h = 0.6 + 0.4 * n.b;
  } else if (k == 7) { // pedras encaixadas, com chanfro e musgo na junta
    float junta = 1.0 - smoothstep(0.022, 0.04 + px * 2.0, e.z), borda = 1.0 - smoothstep(0.04, 0.15, e.z);
    c = mix(A, B, e.w) * (0.9 + 0.2 * fract(e.w * 7.3)) * mix(vec3(1.04, 1.0, 0.94), vec3(0.95, 1.0, 1.06), fract(e.w * 3.7));
    c *= 1.0 + 0.3 * dot(normalize(e.xy + 0.001), LUZ) * borda + 0.10 * dot(e.xy, LUZ);
    c *= 0.93 + 0.14 * n.r + 0.12 * (ruido(q, 0.7).b - 0.5) * grao;
    float musgo = smoothstep(0.5, 0.7, n2.g * 0.5 + n.g * 0.5);
    c = mix(c, vec3(0.30, 0.42, 0.16), musgo * smoothstep(0.75, 1.0, borda + 0.35 * n.b - 0.1) * 0.55);
    c = mix(c, mix(vec3(0.20, 0.17, 0.14), vec3(0.16, 0.25, 0.08), musgo), junta * (0.45 + 0.4 * fina));
    h = 1.0 - junta;
  } else if (k == 8) { // tijolinho em amarração
    float l = floor(q.y * 5.0), x = q.x * 2.5 + 0.5 * mod(l, 2.0), id = rnd(vec2(floor(x), l) + 13.0);
    vec2 e = vec2((fract(x) - 0.5) / 2.5, (fract(q.y * 5.0) - 0.5) / 5.0), p = peca(e, vec2(0.2, 0.1), 0.028, 0.011, 0.03);
    c = mix(A, B, id) * (0.86 + 0.26 * fract(id * 9.7));
    c = mix(c, c * vec3(0.72, 0.62, 0.66), step(0.86, fract(id * 5.3)) * 0.7); // um ou outro mais queimado
    c *= 1.0 + 0.34 * p.y * (0.3 + 0.7 * fina) + 0.14 * (ruido(q, 0.8).b - 0.5) * grao;
    c = mix(c, c * vec3(1.16, 1.14, 1.1), smoothstep(0.55, 0.8, n.r) * 0.5);
    c = mix(c, mix(vec3(0.60, 0.44, 0.33), vec3(0.32, 0.36, 0.16), smoothstep(0.55, 0.72, n2.g * 0.5 + n.g * 0.5)), p.x * (0.4 + 0.45 * fina));
    h = 1.0 - p.x;
  } else if (k == 9 || k == 16) { // deque de tábuas; taco em espinha de peixe
    vec2 e, m, id;
    bool deitada = true;
    if (k == 9) {
      float l = floor(q.y * 4.0), x = q.x * 0.5 + 0.37 * l;
      id = vec2(floor(x), l);
      e = vec2((fract(x) - 0.5) * 2.0, (fract(q.y * 4.0) - 0.5) * 0.25);
      m = vec2(1.0, 0.125);
    } else {
      vec2 p = q * 7.0, i = floor(p);
      float t = mod(i.x - i.y, 8.0);
      if (t < 4.0) { id = vec2(i.x - t, i.y); e = p - id - vec2(2.0, 0.5); } else {
        id = vec2(i.x, i.y - 7.0 + t); e = (p - id - vec2(0.5, 2.0)).yx; id += 91.0; deitada = false;
      }
      e /= 7.0; m = vec2(2.0, 0.5) / 7.0;
    }
    float r = rnd(id + 3.0);
    vec2 p = peca(e, m, 0.016, k == 9 ? 0.011 : 0.004, k == 9 ? 0.03 : 0.014);
    vec2 g = vec2(e.x * 0.35 + r * 7.0, e.y * 2.6 + r * 3.0);
    float veio = ruido(g, 0.8).r, fio = sin((e.y + 0.02 * veio) * (k == 9 ? 150.0 : 210.0) + 9.0 * veio);
    c = mix(A, B, r) * (0.88 + 0.24 * fract(r * 7.7));
    if (k == 16) c = mix(c, c * (deitada ? vec3(1.1, 1.08, 1.02) : vec3(0.86, 0.82, 0.8)), 0.8);
    c *= 1.0 + (0.045 * fio + 0.16 * (veio - 0.5)) * fina;
    c *= 1.0 + (k == 9 ? 0.32 : 0.2) * p.y * (0.3 + 0.7 * fina);
    if (k == 9) {
      float no = length((e - vec2(0.55 * (r - 0.5), 0.0)) * vec2(0.7, 1.0)); // nó da madeira
      if (fract(r * 3.3) < 0.45) c *= 1.0 - 0.35 * cheio(no - 0.022, 0.012 + px) * fina;
      float prego = length(vec2(abs(e.x) - 0.93, abs(e.y) - 0.06));
      c = mix(c, vec3(0.17, 0.13, 0.11), cheio(prego - 0.013, 0.003 + px) * fina);
      c *= 0.93 + 0.13 * n2.r;
      c = mix(c, vec3(0.11, 0.06, 0.035), p.x * (0.4 + 0.5 * fina));
    } else {
      c *= 1.0 + 0.16 * smoothstep(0.45, 0.9, n2.r * 0.6 + n.r * 0.4); // encerado
      c = mix(c, c * 0.35, p.x * (0.35 + 0.5 * fina));
    }
    h = 1.0 - p.x;
  } else if (k == 10) { // lajota clara e verde-água, com losango nos cantos
    vec2 p = q * 2.0, i = floor(p), e = (p - i - 0.5) / 2.0;
    vec2 pc = peca(e, vec2(0.25), 0.02, 0.009, 0.03), z = fract(p + 0.5) - 0.5; // z: do canto mais próximo
    float r = rnd(i), lo = (abs(z.x) + abs(z.y)) / 2.0 - 0.068;
    c = mix(A, B, mod(i.x + i.y, 2.0)) * (0.95 + 0.08 * r);
    c *= 1.0 + 0.2 * pc.y * (0.35 + 0.65 * fina) + 0.05 * (n.r - 0.5);
    c += 0.06 * smoothstep(0.02, 0.0, abs(e.x + e.y * 0.7 + 0.1 * (r - 0.5)) - 0.035) * fina; // reflexo do esmalte
    c = mix(c, vec3(0.62, 0.55, 0.45), max(pc.x, cheio(lo - 0.009, 0.002 + px * 0.7)) * (0.4 + 0.5 * fina));
    c = mix(c, vec3(0.66, 0.24, 0.13) * (1.0 - 0.9 * dot(z, LUZ) * -1.6), cheio(lo, 0.002 + px * 0.7));
    h = 1.0 - pc.x;
  } else if (k == 11) { // terra fofa: leiras altas, torrões e palhinha
    float f = q.y * 12.5664 + 1.1 * (n.r - 0.5) + 0.3 * sin(q.x * 3.0), o = sin(f), l = cos(f);
    c *= mix(vec3(0.72, 0.66, 0.62), vec3(1.16, 1.13, 1.08), smoothstep(-0.9, 0.9, o)) * (1.0 + 0.17 * l);
    c *= 0.92 + 0.16 * n2.r + 0.34 * (ruido(q, 0.55).b - 0.5) * fina;
    c = pedrinhas(c, q, 5.0, 0.6, 0.27, c * 1.12, fina);
    c = pedrinhas(c, q + 2.3, 3.4, 0.35, 0.24, c * 1.05, fina);
    vec2 p = q * 2.6, i = floor(p), a = rnd2(i + 61.0), u = p - i - 0.5 - (a - 0.5) * 0.4;
    u = mat2(cos(a.x * 6.3), sin(a.x * 6.3), -sin(a.x * 6.3), cos(a.x * 6.3)) * u;
    if (a.y < 0.3) c = mix(c, vec3(0.70, 0.52, 0.24), cheio(max(abs(u.x) - 0.16, abs(u.y) - 0.016), 0.008 + px * 2.6) * fina);
    h = 0.3 + 0.3 * o + 0.3 * n.b;
  } else if (k == 12) { // cascalho: pedrinhas miúdas de toda cor
    float d = length(e.xy), t = fract(e.w * 5.7), s = min(e.z, 0.32 + 0.3 * fract(e.w * 17.0) - d * 0.55);
    vec3 g = mix(A, B, t) * (0.68 + 0.58 * fract(e.w * 11.3));
    g *= t < 0.25 ? vec3(1.05, 0.88, 0.72) : t > 0.8 ? vec3(0.80, 0.92, 1.05) : vec3(1.0);
    g *= 1.0 + 1.1 * dot(e.xy, LUZ);
    g = mix(vec3(0.27, 0.22, 0.17), g, smoothstep(0.0, 0.07, s));
    c = mix(mix(A, B, 0.6) * 0.86, g, 0.15 + 0.85 * fina) * (0.88 + 0.22 * n.r);
    c = pedrinhas(c, q, 2.1, 0.3, 0.15, vec3(0.80, 0.76, 0.70), fina);
    h = smoothstep(0.0, 0.15, s);
  } else if (k == 13) { // seixos de rio: abaulados, lisos, com brilho
    float d = length(e.xy), t = fract(e.w * 6.1), s = min(e.z - 0.035, 0.56 - d);
    float m = smoothstep(-px * 2.0, px * 2.0 + 0.02, s);
    vec3 g = mix(A, B, fract(e.w * 3.3)) * (0.8 + 0.35 * fract(e.w * 13.1));
    if (t < 0.2) g = vec3(0.80, 0.77, 0.70); else if (t < 0.36) g = vec3(0.56, 0.42, 0.33); else if (t < 0.5) g = vec3(0.17, 0.23, 0.28);
    g *= 1.0 + 0.85 * dot(e.xy, LUZ) - 0.3 * (1.0 - smoothstep(0.0, 0.14, s));
    g *= 1.0 + 0.10 * sin((e.x + e.y * 1.6) * 26.0 + e.w * 20.0) * step(0.6, fract(e.w * 8.9)) * fina; // listras do rio
    g += 0.42 * cheio(length((e.xy - LUZ * 0.17) * vec2(0.8, 1.2)) - 0.045, 0.05 + px * 3.0) * fina;
    c = mix(vec3(0.24, 0.20, 0.15) * (0.8 + 0.5 * n.b), g, m) * (0.92 + 0.14 * n.r);
    h = m;
  } else if (k == 14) { // mosaico: rosácea de caquinhos, uma por célula
    vec2 p = q * 11.0, i = floor(p), e = (p - i - 0.5) / 11.0, z = fract((i + 0.5) / 11.0) - 0.5;
    float r = length(z), a = atan(z.y, z.x), id = rnd(i + 21.0), flor = r - 0.05 * cos(a * 4.0);
    vec2 pc = peca(e, vec2(0.0455), 0.01, 0.005, 0.014);
    c = flor < 0.10 ? vec3(0.95, 0.50, 0.11) : flor < 0.19 ? B : flor < 0.33 ? A : flor < 0.415 ? vec3(0.06, 0.20, 0.40) : r > 0.60 ? vec3(0.76, 0.22, 0.13) : B;
    c *= 0.84 + 0.3 * id;
    c = mix(c, c.bgr, step(0.93, id) * 0.12);
    c *= 1.0 + 0.32 * pc.y * fina + 0.16 * step(0.8, fract(id * 7.1));
    c = mix(c, vec3(0.52, 0.47, 0.40), pc.x * (0.3 + 0.6 * fina)) * (0.95 + 0.1 * n.r);
    h = 1.0 - pc.x;
  } else if (k == 15) { // rodelas de tronco no musgo
    float d = length(e.xy), an = atan(e.y, e.x), r = 0.40 + 0.09 * fract(e.w * 9.1) + 0.012 * sin(an * 5.0 + e.w * 30.0);
    float s = min(r - d, e.z * 1.25 - 0.015) - 9.0 * (1.0 - inteira(q - e.xy / 2.3, k)), m = smoothstep(-px * 1.2, px * 1.2 + 0.01, s);
    vec3 chao = B * vec3(0.62, 0.74, 0.5) * (0.75 + 0.5 * n.b) * (1.0 + 0.25 * tufos(q, 3.0, 0.6));
    chao *= 1.0 - 0.4 * smoothstep(-0.16, 0.0, s + 0.1 * dot(e.xy, -LUZ));
    float anel = sin(d * 62.0 + 1.6 * sin(an * 3.0 + e.w * 9.0) + 5.0 * n.g);
    vec3 g = mix(A * 1.18, A * 0.86, smoothstep(0.0, 0.42, d)) * (0.86 + 0.28 * fract(e.w * 4.7)) * (1.0 + 0.09 * anel * fina);
    g *= 1.0 - 0.4 * cheio(d - 0.025, 0.02) * fina;
    float racha = abs(sin((an - e.w * 6.28) * 0.5)) * d; // uma rachadura do miolo até a casca
    g *= 1.0 - 0.45 * cheio(racha - 0.012 * smoothstep(0.02, 0.3, d), 0.006 + px) * fina;
    g = mix(g, vec3(0.24, 0.125, 0.06) * (1.0 + 0.7 * dot(e.xy / max(d, 0.01), LUZ)), 1.0 - smoothstep(0.045, 0.06 + px, s));
    c = mix(chao, g, m);
    h = m;
  } else if (k == 17) { // pisantes: lajes soltas no gramado
    c = grama(A * mix(1.0, 0.86, mancha.x) * mix(vec3(0.89, 0.965, 1.04), vec3(1.12, 1.035, 0.88), mancha.y), q, n, 1.0);
    c *= 1.0 - 0.24 * tufos(q, 3.1, 0.6) + 0.16 * tufos(q + 1.7, 3.7, 0.5);
    vec2 i = floor(q), a = rnd2(i + 83.0);
    float s = -9.0; vec2 u = vec2(0.0); float r = 0.0;
    for (int j = 0; j < 2; j++) { // uma grande e uma pequena por célula
      float g = float(j), raio = g < 0.5 ? 0.31 + 0.03 * a.x : 0.14 + 0.02 * a.y, lado = a.x < 0.5 ? 1.0 : -1.0;
      vec2 v = q - i - 0.5 - vec2(lado, 1.0) * (g < 0.5 ? -0.11 : 0.31) - (a - 0.5) * 0.06;
      float t = atan(v.y, v.x) + a.y * 6.0, d = raio * (1.0 + 0.07 * sin(t * 3.0) + 0.045 * sin(t * 5.0 + a.x * 9.0)) - length(v);
      if (d > s) { s = d; u = v; r = fract(a.x * 5.0 + g * 0.37); }
    }
    s -= 9.0 * (1.0 - inteira(q, k));
    c *= 1.0 - 0.42 * smoothstep(-0.07, 0.01, s + 0.05 * dot(normalize(u), -LUZ));
    c = mix(c, B * 0.5, smoothstep(-px, px + 0.006, s + 0.028 * max(0.0, dot(normalize(u), -LUZ)))); // a lateral da laje
    vec3 g = B * (0.86 + 0.24 * r) * (0.88 + 0.24 * n.b) * mix(vec3(1.0), vec3(0.96, 0.98, 1.04), r);
    g *= 1.0 + 0.34 * dot(normalize(u), LUZ) * (1.0 - smoothstep(0.015, 0.06, s)) + 0.25 * dot(u, LUZ);
    g = mix(g, A * 0.72, smoothstep(0.56, 0.74, n.g) * smoothstep(0.12, 0.0, s) * 0.7);
    float m = smoothstep(-px, px + 0.006, s);
    c = mix(c, g, m);
    h = 0.6 + 0.4 * n.b;
  } else if (k == 18) { // folhas secas em camadas
    c = mix(B, A, n.r) * 0.6;
    c = folha(c, q + 0.37, 4.4, 1.0) * 0.86;
    c = folha(c, mat2(0.8, 0.6, -0.6, 0.8) * q, 3.6, 0.95) * 0.95;
    c = folha(c, mat2(0.28, 0.96, -0.96, 0.28) * q + 0.7, 2.9, 0.75);
    c *= 0.86 + 0.26 * n2.r;
    h = 0.4 + 0.6 * ruido(q, 0.5).b;
  } else if (k == ${ARADA}) { // terra arada: leiras fofas (o volume é da malha), com torrões e fundo de sulco escuro
    float o = 0.5 - 0.5 * cos(q.y * 18.8496 + 0.5 * (n.r - 0.5)); // 0 no sulco, 1 no alto da leira; 3 por célula
    float t = ruido(q * vec2(0.8, 1.0), 0.5).b, t2 = ruido(q * vec2(0.8, 1.0) + LUZ * 0.018, 0.5).b;
    c = mix(B, A, 0.35 + 0.5 * o + 0.3 * (n.g - 0.5));
    c *= mix(0.52, 1.14, smoothstep(0.0, 0.75, o)) * (0.92 + 0.16 * n2.r);
    c *= 1.0 + (0.5 * (t - 0.5) + 1.1 * clamp(t - t2, -0.16, 0.16)) * fina;
    c = pedrinhas(c, q, 7.0, 0.5, 0.27, c * 1.18 + 0.01, fina);
    c = pedrinhas(c, q + 2.3, 4.2, 0.3, 0.22, c * 1.1 + 0.01, fina);
    h = 0.25 + 0.4 * o + 0.3 * n.b;
  }
  return vec4(c, h);
}

/** Quais são os dois pisos que mais pesam no ponto q; r2 = ruído miúdo da emenda, com a força do relevo em a. */
void emenda(vec2 q, int k, inout int a, inout int b, inout float d, inout vec4 r2) {
  // pisos das 4 células mais próximas, só as do mesmo nível
  float nivel = max(1.0, floor(vChao.y / ${LEVEL_H.toFixed(1)} + 0.5));
  vec2 g = q + ${(HALF - 0.5).toFixed(1)}, i0 = floor(g), f = g - i0;
  vec2 m0 = celula(i0), m1 = celula(i0 + vec2(1.0, 0.0)), m2 = celula(i0 + vec2(0.0, 1.0)), m3 = celula(i0 + 1.0);
  // as quatro iguais: daqui a borda deformada (até 0,34) não alcança ponto nenhum
  if (m0 == m1 && m0 == m2 && m0 == m3) { if (m0.y == nivel) a = int(m0.x); return; }
  vec4 r1 = ruido(q, 0.19);
  r2 = ruido(q.yx + 1.7, 0.62);
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  // de quanto a borda se desfaz aqui; depois ela se deforma: ondas largas e um desfiado miúdo
  float solto = clamp(2.0 * dot(w, vec4(uRegra[int(m0.x)].y, uRegra[int(m1.x)].y, uRegra[int(m2.x)].y, uRegra[int(m3.x)].y)), 0.0, 1.0);
  g += (0.42 * (r1.rg - 0.5) + 0.26 * (r2.rg - 0.5)) * solto;
  i0 = floor(g); f = g - i0;
  m0 = celula(i0); m1 = celula(i0 + vec2(1.0, 0.0)); m2 = celula(i0 + vec2(0.0, 1.0)); m3 = celula(i0 + 1.0);
  ivec4 ks = ivec4(int(m0.x), int(m1.x), int(m2.x), int(m3.x));
  vec4 ok = vec4(equal(vec4(m0.y, m1.y, m2.y, m3.y), vec4(nivel)));
  w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y) * ok;
  float soma = dot(w, vec4(1.0));
  if (soma < 0.02) return;
  w /= soma;
  // na diagonal, o caminho continua ligado
  float cruz = 16.0 * f.x * (1.0 - f.x) * f.y * (1.0 - f.y) * dot(ok, vec4(0.25));
  vec4 peso = vec4(uRegra[ks.x].z, uRegra[ks.y].z, uRegra[ks.z].z, uRegra[ks.w].z);
  if (ks.x == ks.w && ks.y != ks.x && peso.x > max(peso.y, peso.z)) w.x += 0.45 * cruz;
  if (ks.y == ks.z && ks.y != ks.x && peso.y > max(peso.x, peso.w)) w.y += 0.45 * cruz;
  // os dois pisos que mais pesam aqui: a (na frente) e b
  vec4 t4 = vec4(dot(w, vec4(equal(ks, ks.xxxx))), dot(w, vec4(equal(ks, ks.yyyy))), dot(w, vec4(equal(ks, ks.zzzz))), dot(w, vec4(equal(ks, ks.wwww)))) * ok;
  float wa = max(max(t4.x, t4.y), max(t4.z, t4.w));
  a = t4.x == wa ? ks.x : t4.y == wa ? ks.y : t4.z == wa ? ks.z : ks.w;
  t4 *= vec4(notEqual(ks, ivec4(a)));
  float wb = max(max(t4.x, t4.y), max(t4.z, t4.w));
  int outro = t4.x == wb ? ks.x : t4.y == wb ? ks.y : t4.z == wb ? ks.z : ks.w;
  d = wa - wb;
  r2.a = solto * (0.3 + 0.7 * smoothstep(0.5, 0.95, max(uRegra[a].y, uRegra[outro].y))); // quanto o relevo mexe na emenda
  if (uSimples < 1.5 && wb > 0.0 && d <= min(0.42, 0.24 + px * 1.5 + 0.32 * r2.a)) b = outro; // mais longe, o segundo piso não aparece
}

vec3 pintaChao(vec3 cor) {
  int k = int(vPiso + 0.5);
  vec2 q = vChao.xz;
  vec2 dq = fwidth(q);
  px = max(dq.x, dq.y);
  nitidez = log2(max(px, 0.0005) * 256.0);
  fina = 1.0 - smoothstep(0.03, 0.09, px);
  grao = uSimples > 0.5 ? 0.0 : 1.0 - smoothstep(0.012, 0.035, px);
  if (uSimples > 1.5) fina *= 0.6;
  if (k >= ${PLANKS}) {
    float x = q.x + q.y;
    if (k == ${PLANKS}) {
      x *= 4.0;
      float d = min(fract(x), 1.0 - fract(x)) / 4.0;
      return cor * (0.88 + 0.2 * rnd(vec2(floor(x), 5.0))) * (1.0 - 0.5 * cheio(d - 0.01, 0.004 + px) * (0.4 + 0.6 * fina));
    }
    vec4 n = ruido(vec2(x * 0.7, vChao.y * 1.6), 0.4); // barranco em camadas, com pedrinhas
    cor *= 0.92 + 0.16 * n.r + 0.09 * sin(vChao.y * 26.0 + 5.0 * n.g) * fina;
    return pedrinhas(cor, vec2(x * 0.75, vChao.y), 3.4, 0.3, 0.2, cor * 1.25 + 0.03, fina);
  }
  // Um ou dois pisos neste ponto? a = o da frente, b = o outro; d = 0 na emenda, 1 longe dela.
  int a = k, b = -1;
  float d = 1.0;
  vec4 r2 = vec4(0.5);
  bool solta = k >= ${SOLTO};
  if (solta) a = k - ${SOLTO};
  // no meio de um piso só, nada a misturar
  if (!solta && texelFetch(uMapa, clamp(ivec2(floor(q + ${HALF.toFixed(1)})), ivec2(0), ivec2(${N - 1})), 0).g * 255.0 < 9.5) emenda(q, k, a, b, d, r2);
  vec4 pa = vec4(0.0), pb = pa;
  for (int j = 0; j < 2; j++) {
    vec4 p = desenha(j == 0 ? a : b, q, j == 0 ? 0.5 + 0.5 * d : 0.5 - 0.5 * d, cor.rg);
    if (j == 1) pb = p; else pa = p;
    gPiso = uTempoPiso[a];
    if (b < 0) return pa.rgb;
  }
  float ha = uRegra[a].x, hb = uRegra[b].x, mole = min(uRegra[a].y, uRegra[b].y);
  // quem tem relevo mais alto naquele ponto aparece primeiro: a emenda contorna pedras e torrões
  float s = d + ((pa.a - pb.a) * 0.24 + (r2.b - 0.5) * 0.16) * r2.a;
  float larga = mix(0.035, 0.1, mole * (1.0 - smoothstep(0.1, 0.5, abs(ha - hb)))) + px * 1.5;
  float t = smoothstep(-larga, larga, s), alto = clamp((ha - hb) * 3.0, -1.0, 1.0);
  // sombra do piso alto sobre o baixo e um fio de luz na quina do alto
  pa.rgb *= 1.0 - 0.34 * max(0.0, -alto) * (1.0 - smoothstep(0.0, 0.24, s));
  pb.rgb *= 1.0 - 0.34 * max(0.0, alto) * smoothstep(-0.24, 0.0, s);
  pa.rgb *= 1.0 + 0.10 * max(0.0, alto) * (1.0 - smoothstep(0.02, 0.14, s));
  gPiso = mix(uTempoPiso[b], uTempoPiso[a], t);
  return mix(pb.rgb, pa.rgb, t);
}
/** Outono, chuva e neve por cima do piso já desenhado. */
vec3 tempoNoChao(vec3 c) {
  vec2 q = vChao.xz;
  bool topo = vPiso < ${PLANKS}.0 - 0.5;
  if (uMolhado > 0.0) {
    c *= 1.0 - (topo ? 0.24 : 0.18) * uMolhado * vec3(1.0, 0.94, 0.86);
    if (topo && gPiso.y > 0.0) { // poças rasas: refletem o céu
      float f = ruido(q + 4.0, 0.075).r * 0.75 + ruido(q, 0.31).g * 0.25, s = f - 1.0 + 0.34 * uMolhado * gPiso.y;
      float poca = smoothstep(0.0, 0.025 + px, s);
      if (poca > 0.0) {
        float o = 0.5 + 0.5 * sin(q.x * 3.1 + 2.0 * sin(q.y * 2.3) + uTempo * 0.7);
        vec3 agua = mix(c * 0.62, uCeu * (0.82 + 0.1 * o), 0.42 + 0.12 * smoothstep(0.0, 0.1, s));
        if (uCai > 0.0) agua += 0.3 * uCai * aneis(q, uTempo, px) * fina;
        c = mix(c * (1.0 - 0.2 * smoothstep(-0.05, 0.0, s)), agua, poca);
      }
    }
  }
  if (uNeve > 0.0 && topo) {
    float alta = neveAlta(q), s = alta - 1.0 + gPiso.x * uNeve, fofa = smoothstep(0.0, 0.05 + px, s);
    // geada: um branquinho ralo nos grãos, mesmo onde a neve não firmou
    c = mix(c, vec3(0.70, 0.78, 0.88), uNeve * (0.14 + 0.26 * smoothstep(0.4, 0.75, ruido(q, 0.9).b) * (0.4 + 0.6 * fina)));
    c *= 1.0 - 0.22 * smoothstep(-0.07, 0.0, s) * (1.0 - fofa);
    if (fofa > 0.0) {
      float luz = clamp((alta - neveAlta(q + LUZ * 0.09)) * 5.0, -1.0, 1.0);
      vec3 neve = mix(vec3(0.74, 0.82, 0.94), vec3(0.93, 0.95, 0.97), 0.5 + 0.5 * luz);
      neve = mix(neve * vec3(0.86, 0.92, 0.98), neve, smoothstep(0.0, 0.09, s)); // a beirada desce, azulada
      vec2 b = floor(q * 26.0);
      neve += 0.16 * step(0.988, rnd(b)) * grao; // um brilhinho aqui e ali
      c = mix(c, neve, fofa * 0.96);
    }
  }
  return c;
}
`;
/** Material do chão: cor por vértice (laterais) + desenho do piso (topos). */
function makeLandMaterial(uniforms) {
  const mat = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const bend = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    bend(sh, r);
    Object.assign(sh.uniforms, uniforms);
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
      `{ vec3 chao = pintaChao(vColor.rgb);
        if (uEstacao.z > 0.01 && vPiso < ${PLANKS}.0 - 0.5) chao = mix(chao, folha(chao, vChao.xz + 0.6, 1.55, 0.3 * uEstacao.z), 0.3 + 0.7 * fina); // folhas caídas do outono
        diffuseColor.rgb *= tempoNoChao(chao) * (vPiso < ${PLANKS}.0 - 0.5 ? 1.0 - 0.3 * vColor.b : 1.0); }`,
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
function strip(b, pts, top, bottom, kind, lip, onWaterline, extra = 0) {
  const beach = lip && isSand(kind) && pts[0].s > 0; // a praia desce em rampa com o mesmo desenho da areia
  const rings = pts.map((p) => {
    const s = p.s, bevel = [p.nx * 0.55, 0.835, p.nz * 0.55], out = [p.nx, 0, p.nz];
    const at = (o, y) => [p.x + p.nx * o, y, p.z + p.nz * o];
    const drop = lerp(0.14 + 0.035 * Math.sin(p.x * 5.1 + p.z * 3.7), 0.12, s);
    return {
      out, bevel, data: blotch(p.x, p.z), low: [...blotch(p.x, p.z).slice(0, 2), 1],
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
      b.piso = kind + extra;
      quad('a', 'b', beach ? UP : p.bevel, beach ? UP : q.bevel, p.data, q.data, p.data, q.data);
      if (beach) {
        quad('b', 'c', UP, UP, p.data, q.data, p.data, q.data);
        quad('d', 'e', UP, UP, p.data, q.data, p.data, q.data);
        if (onWaterline) onWaterline(p.w[0], p.w[2], q.w[0], q.w[2]);
        continue;
      }
      quad('b', 'c', p.out, q.out, p.data, q.data, p.low, q.low);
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
  const mid = blotch(0, 0);
  b.piso = kind + SOLTO;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1];
    b.tri([0, LEVEL_H, 0], UP, mid, [p.x, LEVEL_H, p.z], UP, mid, [q.x, LEVEL_H, q.z], UP, mid);
  }
  strip(b, pts, LEVEL_H, 0, kind, true, null, SOLTO);
  return upload(new THREE.BufferGeometry(), b, 1);
}

// ---------- mar ----------
const COAST_M = N + 8, COAST = COAST_M * 4;     // campo de distância até a costa: 4 pontos por metro

function makeWater() {
  const dist = new Float32Array(COAST * COAST);
  const data = new Uint8Array(COAST * COAST * 2).fill(255); // [distância com sinal (terra < 0), distância sem sinal]
  const tex = new THREE.DataTexture(data, COAST, COAST, THREE.RGFormat);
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
    uTime: { value: 0 }, uCoast: { value: tex }, uNoise: { value: noiseTexture() },
    uShallow: { value: new THREE.Color('#8fe0da') }, uMid: { value: new THREE.Color('#59c9d6') },
    uDeep: { value: new THREE.Color('#3fa9c9') }, uFoam: { value: new THREE.Color('#f4fffb') },
    uBed: { value: new THREE.Color('#cfe6b8') },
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
    Object.assign(sh.uniforms, tempoUniforms);
    sh.fragmentShader = `${RND_GLSL}uniform vec4 uEstacao;\nuniform float uMolhado;\nuniform float uCai;\nuniform float uTime;\nuniform sampler2D uCoast;\nuniform sampler2D uNoise;\nuniform vec3 uBed;
      uniform vec3 uShallow;\nuniform vec3 uMid;\nuniform vec3 uDeep;\nuniform vec3 uFoam;\nvarying vec2 vSea;\n`
      + sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 mexe = vec2(uTime * 0.012, -uTime * 0.009);
          vec4 a = texture2D(uNoise, vSea * 0.11 + mexe), b = texture2D(uNoise, vSea.yx * 0.17 - mexe * 1.3 + 0.4);
          vec2 uv = vSea / ${COAST_M.toFixed(1)} + 0.5, torce = (0.9 * (a.rg - 0.5) + 0.5 * (b.gr - 0.5)) / ${COAST_M.toFixed(1)};
          float d = texture2D(uCoast, uv).r * ${(FAR_D + 0.5).toFixed(1)} - 0.5;
          // longe da beira o contorno da ilha amolece: ondas sem quinas
          d = mix(d, texture2D(uCoast, uv + torce).r * ${(FAR_D + 0.5).toFixed(1)} - 0.5, smoothstep(0.1, 0.7, d));
          float w = 0.5 * sin(vSea.x * 1.9 + uTime * 1.1) + 0.5 * sin(vSea.y * 2.3 - uTime * 0.9 + vSea.x * 0.7);
          float fundo = d + 0.7 * (a.r - 0.5); // o fundo desce em manchas
          vec3 sea = mix(uBed, uShallow, smoothstep(0.0, 0.5, fundo));
          sea = mix(sea, uMid, smoothstep(0.35, 1.3, fundo));
          sea = mix(sea, uDeep, smoothstep(1.2, 3.1, fundo + 0.5 * (b.r - 0.5)));
          // rede de luz no fundo raso, que dança e some no fundo
          float rede = 1.4 * smoothstep(0.62, 0.95, texture2D(uNoise, vSea * 0.2 + 0.16 * (b.rg - 0.5) + mexe).a) ;
          float longe = 1.0 - smoothstep(0.03, 0.09, max(fwidth(vSea.x), fwidth(vSea.y)));
          sea += vec3(0.10, 0.13, 0.11) * rede * (1.0 - 0.72 * smoothstep(0.3, 2.4, d)) * (0.25 + 0.75 * longe);
          // espuma rendada na beira e a onda que chega (o mesmo compasso molha a areia)
          float renda = texture2D(uNoise, vSea * 0.45 + mexe * 2.0).b;
          float foam = 1.0 - smoothstep(0.0, 0.04, d - 0.07 - 0.04 * w - 0.2 * (a.g - 0.5) - 0.05 * renda);
          foam = max(foam, 0.6 * (1.0 - smoothstep(0.0, 0.03, abs(d - 0.30 - 0.07 * w - 0.42 * (b.g - 0.5)) - 0.022 * renda)));
          float p = fract(uTime * 0.16), onda = d - 1.15 + 0.85 * p - 0.05 * w - 0.6 * (a.r - 0.5);
          foam = max(foam, (1.0 - smoothstep(0.02, 0.05, abs(onda))) * p * (1.0 - p) * 3.2);
          foam = max(foam, smoothstep(0.0, 0.05, onda) * (1.0 - smoothstep(0.05, 0.38, onda)) * smoothstep(0.45, 0.65, renda) * p * (1.0 - p) * 1.7);
          float g = sin(vSea.x * 0.9 + 1.5 * sin(vSea.y * 0.7 + uTime * 0.4)) * sin(vSea.y * 2.6 + sin(vSea.x * 0.8) - uTime * 0.5);
          foam = max(foam, smoothstep(0.92, 0.97, g) * (0.08 + 0.24 * longe) * smoothstep(0.8, 1.6, d));
          sea *= mix(vec3(1.0), vec3(0.88, 0.93, 0.99), uEstacao.w) * (1.0 - 0.1 * uMolhado); // no frio e na chuva, o mar esfria
          sea = mix(sea, vec3(dot(sea, vec3(0.25, 0.6, 0.15))), 0.22 * uMolhado + 0.1 * uEstacao.w);
          if (uCai > 0.0) sea += 0.34 * uCai * aneis(vSea, uTime, fwidth(vSea.x)) * longe; // pingos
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
          data[k * 2] = Math.round(clamp((d + 0.5) / (FAR_D + 0.5), 0, 1) * 255);
          data[k * 2 + 1] = Math.round(dist[k] / FAR_D * 255);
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
      const { spread = 0.35, up = 1.8, gravity = 6, life = 0.5, size = 1 } = opt; // size: 1 = 7 cm de raio
      for (let k = 0; k < n; k++) {
        const o = list[next], a = (k + Math.random() * 0.7) / n * Math.PI * 2;
        o.x = x + Math.cos(a) * spread; o.y = y; o.z = z + Math.sin(a) * spread;
        o.vx = Math.cos(a) * 0.9; o.vz = Math.sin(a) * 0.9; o.vy = up * (0.7 + Math.random() * 0.5);
        o.g = gravity; o.size = (0.8 + Math.random() * 0.6) * size;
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
  const sandy = (cx, cz, L) => (L === 1 && H(cx, cz) === 1 && isSand(K(cx, cz)) ? 1 : 0);

  // piso e nível de cada célula, para o shader misturar os vizinhos na emenda
  const cells = new Uint8Array(N * N * 2), cellTex = new THREE.DataTexture(cells, N, N, THREE.RGFormat);
  const water = makeWater();
  const uSimples = { value: 0 };
  const uFundo = { value: 0.84 };
  const landMat = makeLandMaterial({
    ...tempoUniforms, uSimples, uFundo,
    uTempoPiso: { value: KINDS.map((k) => new THREE.Vector2(...(TEMPO[k.id] ?? [0.44, 1]))) },
    uMapa: { value: cellTex }, uRuido: { value: water.uniforms.uNoise.value }, uCosta: water.uniforms.uCoast, uTempo: water.uniforms.uTime,
    uCorA: { value: TOP.map((c) => new THREE.Vector3(...c[0])) }, uCorB: { value: TOP.map((c) => new THREE.Vector3(...c[1])) },
    uRegra: { value: KINDS.map((k, i) => new THREE.Vector4(...(RULE[k.id] ?? [0.5, 0.5]), WEIGHT[i], NATURAL[i] ? 1 : 0)) },
  });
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

  const parts = makeParticles();
  const blocks = KINDS.map((_, k) => blockGeometry(k));
  const block = new THREE.Mesh(blocks[0], landMat);
  block.receiveShadow = true;
  block.visible = false;
  block.frustumCulled = false;
  group.add(water.mesh, block, parts.mesh);
  // O chão é o que mais custa por ponto da tela: entra depois dos objetos e do gramado, para não pintar o que eles tapam; o mar, por último.
  for (const { mesh } of chunks) mesh.renderOrder = 2;
  block.renderOrder = 2;
  water.mesh.renderOrder = 3;
  scene.add(group);

  const b = new Builder(16000); // rascunho comum: um pedaço por vez
  const active = new Uint8Array((N + 1) * (N + 1)); // vértice da grade com mudança de altura
  const radius = (vx, vz) => { // praia: curvas mais largas, para a rampa e a espuma não fecharem em quina
    for (let i = 0; i < 4; i++) if (sandy(vx - (i & 1), vz - (i >> 1), 1)) return 0.44 + 0.05 * hash(vx, vz, 7);
    return 0.31 + 0.12 * hash(vx, vz, 7);
  };
  const isActive = (vx, vz) => active[vz * (N + 1) + vx] === 1;

  /** Canto k da célula cortado pelo desnível? (a troca de piso é arredondada no shader) */
  const cutCorner = (cx, cz, k, L) => H(cx + CORNERS[k][0], cz) < L && H(cx, cz + CORNERS[k][1]) < L;
  const cornerArc = (cx, cz, k, sign, sA, sB) => {
    const [dx, dz] = CORNERS[k], vx = cx + (dx > 0 ? 1 : 0), vz = cz + (dz > 0 ? 1 : 0);
    return arc(vx - HALF, vz - HALF, dx, dz, radius(vx, vz), sign, sA, sB, true);
  };
  /** Pedacinho de piso entre o canto da célula e o arco. */
  function cornerFill(cx, cz, k, pts, y, kind) {
    const [dx, dz] = CORNERS[k];
    const x = cx + (dx > 0 ? 1 : 0) - HALF, z = cz + (dz > 0 ? 1 : 0) - HALF;
    const v = [warpX(x, z), y, warpZ(x, z)], cv = blotch(v[0], v[2]);
    b.piso = kind;
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1];
      b.tri(v, UP, cv, [p.x, y, p.z], UP, blotch(p.x, p.z), [q.x, y, q.z], UP, blotch(q.x, q.z));
    }
  }

  function topFace(cx, cz) {
    const L = H(cx, cz), kind = K(cx, cz), y = L * LEVEL_H, ring = [];
    for (let k = 0; k < 4; k++) {
      const [dx, dz] = CORNERS[k], vx = cx + (dx > 0 ? 1 : 0), vz = cz + (dz > 0 ? 1 : 0);
      if (cutCorner(cx, cz, k, L)) {
        const pts = cornerArc(cx, cz, k, 1, 0, 0);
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
    const c = [x, y, z], mid = blotch(x, z);
    b.piso = kind;
    ring.forEach((p) => { p.m = blotch(p.x, p.z); });
    if (historia?.[idx(cx, cz)]) { mid[2] = MOLHADO; for (const p of ring) p.m[2] = MOLHADO; }
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      b.tri(c, UP, mid, [p.x, y, p.z], UP, p.m, [q.x, y, q.z], UP, q.m);
    }
  }

  /** Terra arada: três leiras fofas por célula, por cima do chão liso. Vão emendando nas células aradas ao lado (leste e oeste). */
  const MOLHADO = 1.5; // escurece 45%: a mesma conta da sombra da beirada
  const LEIRA = 0.085, CORTES = [[0, 0], [0.2, 0.62], [0.5, 1], [0.8, 0.62], [1, 0]]; // perfil: [de lado a lado, altura]
  function leiras(cx, cz) {
    const L = H(cx, cz), y = L * LEVEL_H + 0.002, segue = (dx) => H(cx + dx, cz) === L && K(cx + dx, cz) === ARADA;
    const x0 = cx - HALF, z0 = cz - HALF, a = segue(-1) ? 0 : 0.09, d = segue(1) ? 1 : 0.91, M = 5;
    const agua = historia?.[idx(cx, cz)] ?? 0;
    b.piso = ARADA;
    for (let j = 0; j < 3; j++) {
      const rows = [];
      for (let i = 0; i <= M; i++) {
        const x = x0 + lerp(a, d, i / M);
        // a ponta solta fecha redonda
        const fim = Math.min(a ? i / M : 1, d < 1 ? 1 - i / M : 1), f = Math.sqrt(1 - (1 - Math.min(1, fim * 3)) ** 2);
        const alto = LEIRA * f * (0.82 + 0.36 * noise(x * 2.3 + 7, (z0 + j) * 5.1)), largo = 0.158 * (0.35 + 0.65 * f), meio = z0 + (j + 0.5) / 3;
        rows.push(CORTES.map(([t, k]) => {
          const z = meio + (t * 2 - 1) * largo, incl = Math.cos(t * Math.PI) * alto / largo * 1.7;
          const n = [i === 0 && a ? -0.7 : i === M && d < 1 ? 0.7 : 0, 1, -incl], m = Math.hypot(...n);
          return { p: [warpX(x, z), y + alto * k, warpZ(x, z)], n: n.map((v) => v / m), c: agua ? [...blotch(x, z).slice(0, 2), MOLHADO] : blotch(x, z) };
        }));
      }
      for (let i = 0; i < M; i++) for (let t = 0; t + 1 < CORTES.length; t++) {
        const p = rows[i][t], q = rows[i + 1][t], r = rows[i + 1][t + 1], s = rows[i][t + 1];
        b.tri(p.p, p.n, p.c, q.p, q.n, q.c, r.p, r.n, r.c);
        b.tri(p.p, p.n, p.c, r.p, r.n, r.c, s.p, s.n, s.c);
      }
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
    const h = H(vx, vz);
    let diff = 0;
    for (let i = 1; i < 4; i++) {
      const x = vx - (i & 1), z = vz - (i >> 1);
      if (H(x, z) !== h) diff = 1;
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
        if (h > 0 && K(cx, cz) === ARADA) leiras(cx, cz);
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

  /** Passa a célula para a textura lida no shader (só ao editar o terreno). */
  function setTexel(cx, cz) {
    if (!inMap(cx, cz)) return;
    const h = H(cx, cz), k = K(cx, cz);
    let same = 10; // 10 = nenhuma emenda por perto
    for (let i = 0; i < 9; i++) {
      const x = cx + (i % 3) - 1, z = cz + Math.floor(i / 3) - 1;
      if (H(x, z) !== h || K(x, z) !== k) same = 0;
    }
    cells[idx(cx, cz) * 2] = k;
    cells[idx(cx, cz) * 2 + 1] = h + same;
    cellTex.needsUpdate = true;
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
    for (let i = 0; i < 9; i++) setTexel(cx + (i % 3) - 1, cz + Math.floor(i / 3) - 1);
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

  /** Altura desenhada: a ponte é água para o terreno (as tábuas são de pontes.js). */
  const altura = (cx, cz) => (world.isBridge(cx, cz) ? 0 : world.h(cx, cz));
  // História: o terreno em obra vira chão batido, e a terra arada com planta regada escurece até de manhã.
  const historia = ctx.historia?.ativa ? new Uint8Array(N * N) : null; // terra molhada desenhada
  const BATIDO = KINDS.findIndex((k) => k.id === 'caminho');
  const piso = (cx, cz) => {
    const k = world.kind(cx, cz), o = historia && isGrass(k) ? world.objectAt(cx, cz) : null;
    return o?.obra && !(o.type in RUINA) ? BATIDO : k;
  };
  const molhada = (cx, cz) => (world.kind(cx, cz) === ARADA && world.objectAt(cx, cz)?.watered ? 1 : 0);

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
        hs[idx(cx, cz)] = altura(cx, cz);
        ks[idx(cx, cz)] = piso(cx, cz);
        if (historia) historia[idx(cx, cz)] = molhada(cx, cz);
      }
    }
    for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) setTexel(cx, cz);
    pending = null;
    mode = 0;
    block.visible = false;
    for (let vz = 0; vz <= N; vz++) for (let vx = 0; vx <= N; vx++) markVertex(vx, vz);
    chunks.forEach(buildChunk);
    water.setCoast(coasts, isLand);
    shore = null;
  }

  let tarde = false; // há células trocadas em lote esperando o próximo quadro
  events.on('terrain', ({ cx, cz, cells: lote }) => {
    if (!lote && !inMap(cx, cz)) { rebuild(); return; }
    commit();
    if (lote || ctx.editor?.ativo) { // de uma vez, sem animação: só os pedaços tocados se refazem, uma vez por quadro
      for (const [x, z] of lote ?? [[cx, cz]]) {
        const i = idx(x, z), h = altura(x, z), k = piso(x, z);
        if (hs[i] !== h || ks[i] !== k) setCell(x, z, h, k);
      }
      if (mode) { mode = 0; block.visible = false; }
      tarde = true;
      return;
    }
    const i = idx(cx, cz), h0 = hs[i], k0 = ks[i], h = altura(cx, cz), k = piso(cx, cz);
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

  if (historia) {
    const olha = ({ obj }) => {
      if (isBuilding(obj.type)) { // obra que começou, terminou ou saiu do lugar
        for (const [x, z] of lotOf(obj)) { const i = idx(x, z), k = piso(x, z); if (ks[i] !== k) { setCell(x, z, hs[i], k); tarde = true; } }
        return;
      }
      const i = idx(obj.cx, obj.cz), m = molhada(obj.cx, obj.cz);
      if (historia[i] === m) return;
      historia[i] = m;
      chunkAt(obj.cx, obj.cz).dirty = tarde = true;
    };
    for (const n of ['object:add', 'object:change', 'object:remove']) events.on(n, olha);
    events.on('object:move', ({ obj, from }) => { if (from) olha({ obj: { ...obj, ...from } }); });
  }

  rebuild();

  return {
    group,
    rebuild,
    /** 'leve' | 'medio' | 'alto': quanto detalhe o piso desenha (quem chama é grass.js, junto com o gramado). */
    setLevel(id) { uSimples.value = { leve: 2, medio: 1 }[id] ?? 0; },
    /** Extra: partículas para outros efeitos (folhas, poeira, respingo). */
    puff: parts.puff,
    /** Para clima.js e grass.js: piso (r) e nível (g, + 10 onde as vizinhas são iguais) de cada célula, e o ruído ladrilhado. */
    mapa: cellTex, ruido: water.uniforms.uNoise.value,
    update(dt) {
      water.uniforms.uTime.value += dt;
      parts.update(dt);
      uFundo.value = ctx.editor?.ativo ? 0.98 : 0.84;
      if (tarde) { tarde = false; flush(); }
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
