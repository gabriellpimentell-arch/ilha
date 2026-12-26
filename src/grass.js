// Gramado de verdade: tufos instanciados sobre as células de grama, com vento em ondas e que se abrem
// quando alguém passa. Nasce da mesma cor do chão (terrain.topColor), então tufo e piso se fundem.
// Altura, tom e densidade variam em manchas largas; há touceiras, trevos e florzinhas. Perto de outro piso rareia e baixa.
import * as THREE from 'three';
import { N, KINDS, isGrass, cellX, cellZ, hash, clamp, damp } from './core.js';
import { curve, curveUniform, focusUniform, tempoUniforms } from './material.js';
import { topColor, warpX, warpZ, NEVE_GLSL, NEVE_GRAMA } from './terrain.js';
import { isBuilding } from './data/buildings.js';

const CHUNK = 6, SIDE = Math.ceil(N / CHUNK), MOVERS = 6;
const REGROW = 0.28; // s: espera o bloco do terreno terminar de subir ou descer
// Por piso: h = altura (m), n = tufos por célula (até 25), claro = brilho do tufo, varia = força das manchas,
// touca = chance de touceira por célula, seco = puxa para o dourado.
const LAWN = {
  grama: { h: 0.19, n: 24, claro: 1.12, varia: 1, touca: 0.3, seco: 0.01 },
  grama_clara: { h: 0.125, n: 24, claro: 1.06, varia: 0.6, touca: 0.07, seco: 0.01 },
  grama_mata: { h: 0.23, n: 24, claro: 1.16, varia: 1.1, touca: 0.45, seco: 0 },
  grama_florida: { h: 0.16, n: 23, claro: 1.1, varia: 0.8, touca: 0.2, seco: 0.01 },
  grama_seca: { h: 0.28, n: 23, claro: 1.1, varia: 0.9, touca: 0.4, seco: 0.04 },
};
const RULES = KINDS.map((k) => LAWN[k.id] ?? null);
// Opções de gráficos: q = densidade; perto = até que distância da câmera (m) a folha ganha a curva completa.
const LEVELS = { leve: { q: 0.5, perto: 0 }, medio: { q: 0.78, perto: 10 }, alto: { q: 1, perto: 12 } };
// Raio sem grama em volta de cada objeto (m) e quem fica com a grama baixinha em volta.
const CLEAR = {
  tree: 0.2, pine: 0.2, palm: 0.18, bush: 0.3, rock: 0.34, barrel: 0.32, crate: 0.4, flowerpot: 0.3,
  sellbox: 0.42, mailbox: 0.1, lamp: 0.14, sign: 0.08, shell: 0.2, parasol: 0.06,
  // história
  galho: 0.34, pedrinha: 0.24, vidrinho: 0.24, tronco: 0.38, entulho_a: 0.44, entulho_b: 0.44, entulho_c: 0.44, banco_quebrado: 0.42,
  poste_torto: 0.14, vaso_quebrado: 0.42, coluna_caida: 0.44, bancada: 0.44, cama_folhas: 0.5,
};
const BAIXA = new Set(['galho', 'pedrinha', 'vidrinho', 'tronco', 'entulho_a', 'entulho_b', 'entulho_c', 'coluna_caida', 'cama_folhas']);
const LOW = (type) => BAIXA.has(type) || type.startsWith('flower_') || type === 'tree' || type === 'shell' || type === 'bench';

const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Ruído suave 0..1, para as manchas do gramado. */
function patch(x, z, seed) {
  const x0 = Math.floor(x), z0 = Math.floor(z), u = smooth(0, 1, x - x0), v = smooth(0, 1, z - z0);
  const a = hash(x0, z0, seed), b = hash(x0 + 1, z0, seed), c = hash(x0, z0 + 1, seed), d = hash(x0 + 1, z0 + 1, seed);
  return a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v;
}
/** Manchas de trevo: a grama baixa e os trevos aparecem. */
const clover = (cx, cz) => patch(cx * 0.55 + 9, cz * 0.55 + 9, 95) > 0.7 && hash(cx, cz, 96) < 0.75;

const FULL = [[0, 0.8], [0.38, 1], [0.74, 0.66]], LEAN = [[0, 0.9], [0.55, 0.95]]; // cortes: [altura, largura]
/**
 * Tufo de folhas arqueadas de ponta fina; y vai de 0 (pé) a 1 (ponta). As folhas ficam quase de frente para a câmera
 * (o shader gira a largura delas com `uGiro`). `cuts` = alturas dos cortes: 2 cortes = 5 triângulos por folha, 1 corte = 3.
 * `few` = desenha só as primeiras folhas, mais largas (para longe).
 * `aba` = meia largura da folha, separada para o shader engrossar as que estão longe (senão chiam).
 */
function tuftGeometry(cuts, blades = 9, few = blades) {
  const pos = [], aba = [], idx = [];
  for (let b = 0; b < few; b++) {
    // pés espalhados e todas tombando mais ou menos para o mesmo lado: um campo de folhas, não uma roseta
    const e = b * 2.39996, r = 0.125 * Math.sqrt((b + 0.3) / blades), rx = Math.cos(e) * r, rz = Math.sin(e) * r;
    const a = 0.45 + (hash(b, 1, 91) - 0.5) * 2.6 + (b % 4 === 3 ? Math.PI : 0);
    const under = b % 3 === 1; // folhas baixas, largas e escuras: enchem o fundo
    const h = under ? 0.42 + 0.1 * hash(b, 3, 91) : 0.62 + 0.38 * hash(b, 3, 91), lean = (under ? 0.07 : 0.035) + 0.06 * hash(b, 4, 91);
    const w = (under ? 0.03 : 0.0165 + 0.007 * hash(b, 5, 91)) * (few < blades ? 1.4 : 1), cut = under ? LEAN : cuts;
    const f = (hash(b, 6, 91) - 0.5) * 1.2, first = pos.length / 3;
    // sobe reta e tomba na ponta
    const put = (t, k) => {
      const l = lean * t * t * (0.6 + 0.6 * t);
      pos.push(rx + Math.cos(a) * l, h * t * (1 - 0.1 * t * t), rz + Math.sin(a) * l);
      aba.push(Math.cos(f) * w * k, Math.sin(f) * w * k);
    };
    for (const [t, k] of cut) { put(t, -k); put(t, k); }
    put(1, 0);
    for (let i = 0; i + 1 < cut.length; i++) { const q = first + i * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    const q = first + (cut.length - 1) * 2;
    idx.push(q, q + 1, q + 2);
  }
  const g = new THREE.BufferGeometry(), nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1; // luz igual à do chão
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aba', new THREE.Float32BufferAttribute(aba, 2));
  g.setIndex(idx);
  return g;
}

/** Deslocamento do vento e de quem pisa; `off` sai em metros do mundo e `t` é a altura relativa. */
const SWAY_GLSL = `
uniform float uTime;
uniform vec4 uMovers[${MOVERS}];
/** Onda de vento que atravessa o gramado (0..1). */
float rajada(vec2 p) {
  return 0.5 + 0.5 * sin(dot(p, vec2(0.55, 0.34)) - uTime * 1.25 + 0.8 * sin(p.y * 0.4 + uTime * 0.3) + 0.6 * sin(p.x * 0.31 - p.y * 0.8));
}
vec3 balanco(vec3 p, float t, float h) {
  float onda = rajada(p.xz);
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
  const uGrossa = { value: 1 }; // gramado ralo ganha folhas mais largas
  const uGiro = { value: new THREE.Vector2(1, 0) }; // cosseno e seno do giro da câmera
  const bladeMat = swaying({}, '1.0', (sh) => {
    Object.assign(sh.uniforms, tempoUniforms, { uLuz: { value: ctx.props.lightColor }, uGrossa, uGiro, uRuido: { value: ctx.terrain.ruido } });
    // na neve o capim fica baixinho e só a pontinha aparece; onde ela é rala, ele fura
    sh.vertexShader = sh.vertexShader.replace('vec3 off = balanco', `vPonta = 0.0;
    if (uNeve > 0.0) {
      vPonta = smoothstep(-0.12, 0.14, neveAlta(raiz.xz) - 1.0 + ${NEVE_GRAMA} * uNeve);
      float baixo = mix(1.0, mix(0.72, 0.3 + 0.5 * step(0.86, fract(raiz.x * 7.31 + raiz.z * 3.77)), vPonta), uNeve);
      transformed.y *= baixo; alto *= baixo;
    }
    vec3 off = balanco`);
    sh.vertexShader = 'attribute float luz;\nattribute vec2 aba;\nuniform float uGrossa;\nuniform vec2 uGiro;\nuniform mat3 uRelva;\nuniform float uNeve;\nuniform sampler2D uRuido;\nvarying float vPonta;\n' + NEVE_GLSL + 'varying float vLuz;\nvarying float vAlto;\nvarying float vOnda;\nvarying float vLonge;\n'
      + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAlto = position.y;
      vLuz = luz;
      { vec3 pe = instanceMatrix[3].xyz;
        float longe = max(0.0, -(modelViewMatrix * vec4(pe, 1.0)).z - 8.0);
        vLonge = smoothstep(2.0, 16.0, longe);
        vOnda = rajada(pe.xz);
        // a largura da folha gira com a câmera: de qualquer lado o gramado é cheio
        vec3 lado = mat3(instanceMatrix) * vec3(aba.x, 0.0, aba.y);
        lado = vec3(lado.x * uGiro.x + lado.z * uGiro.y, 0.0, lado.z * uGiro.x - lado.x * uGiro.y) * uGrossa * (1.0 + 0.06 * longe);
        transformed += vec3(dot(instanceMatrix[0].xyz, lado) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), 0.0,
          dot(instanceMatrix[2].xyz, lado) / dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)); }
      vColor.rgb = uRelva * vColor.rgb;`);
    // pé na sombra, ponta ao sol; a crista da onda de vento clareia a ponta. De longe o contraste cai, sem chiado
    sh.fragmentShader = 'uniform vec3 uLuz;\nuniform float uNeve;\nuniform float uMolhado;\nvarying float vPonta;\nvarying float vLuz;\nvarying float vAlto;\nvarying float vOnda;\nvarying float vLonge;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float t = smoothstep(0.0, 0.95, vAlto);
        float k = mix(mix(0.72, 1.3, t), mix(0.8, 1.2, t), vLonge);
        k += 0.22 * vOnda * vOnda * t;
        diffuseColor.rgb *= k;
        diffuseColor.rgb += vec3(0.05, 0.035, 0.0) * t * t * (1.0 - 0.5 * vLonge) * (1.0 - uNeve);
        diffuseColor.rgb *= 1.0 - 0.14 * uMolhado;
        // geada: a ponta clareia; debaixo da neve o pé é branco
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.83, 0.91), uNeve * max(0.2 + 0.4 * t, vPonta * (0.92 - 0.34 * t))); }`)
      // a luz de poste que props.js soma no chão (menos: a folha já é mais clara que o piso)
      .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\ngl_FragColor.rgb += sRGBTransferOETF(vec4(uLuz * vLuz * 0.4, 1.0)).rgb;');
  }, 'curva-grama');
  const tufts = [tuftGeometry(LEAN), tuftGeometry(FULL), tuftGeometry(LEAN, 9, 6)]; // meio, perto, longe

  // ---------- tufos, em pedaços de CHUNK x CHUNK ----------
  const chunks = [];
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const center = new THREE.Vector3((i + 0.5) * CHUNK - N / 2, 0, (j + 0.5) * CHUNK - N / 2);
    chunks.push({ ox: i * CHUNK, oz: j * CHUNK, center, mesh: null, geos: null, total: 0, dirty: true });
  }
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  const col = new THREE.Color();
  const spots = []; // rascunho: [ordem, x, y, z, giro, largura, altura, r, g, b]
  const waiting = new Map(); // célula → s até a grama voltar

  const nivel = (cx, cz) => (world.isBridge(cx, cz) ? 0 : world.h(cx, cz)); // a ponte se desenha como água

  function lightAt(lights, x, y, z) {
    let sum = 0;
    for (const l of lights) {
      const k = 1 - Math.hypot(l.x - x, l.z - z) / l.s;
      if (k > 0 && Math.abs(l.y - y) < 0.3) sum += k * k * (3 - 2 * k);
    }
    return sum;
  }
  const r01 = (cx, cz) => hash(cx, cz, 90);
  const AROUND = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  /** Junta um tufo à lista: mancha de altura e tom pela posição, cor do chão do piso `kind`. */
  function plant(kind, px, pz, y, k, size, dark, lights) {
    const rule = RULES[kind], x = warpX(px, pz), z = warpZ(px, pz), ix = Math.round(px * 97), iz = Math.round(pz * 97);
    const c = topColor(kind, x, z), r = hash(ix, iz, 63), v = rule.varia;
    const hill = 0.6 * patch(x * 0.75, z * 0.75, 81) + 0.4 * patch(x * 0.27, z * 0.27, 82);
    const warm = (patch(x * 0.33 + 40, z * 0.33, 83) - 0.5) * v, lum = (patch(x * 0.6, z * 0.6 + 40, 84) - 0.5) * v;
    const tall = rule.h * (1 + (hill - 0.5) * 1.15 * v) * (0.7 + 0.5 * r) * size;
    const tone = rule.claro * (1 + 0.5 * lum + 0.14 * (hash(ix, iz, 64) - 0.5)) * (1 - 0.2 * dark);
    spots.push([hash(ix, iz, 65), x, y - 0.012, z, (hash(ix, iz, 66) - 0.5) * 1.5, (1 + 0.4 * hash(ix, iz, 67)) * Math.min(0.75 + 0.25 * size, 0.38 + 0.62 * size) * (k & 1 ? 1 : -1), Math.max(0.04, tall),
      c[0] * tone * (1 + 0.6 * warm - 0.14 * dark) + rule.seco, c[1] * tone * (1 + 0.05 * warm) + rule.seco * 0.7, c[2] * tone * (0.92 - 0.7 * warm + 0.12 * dark), lightAt(lights, x, y, z)]);
  }
  function fill(ch) {
    ch.dirty = false;
    spots.length = 0;
    const lights = ctx.props.lights();
    const x1 = Math.min(N, ch.ox + CHUNK), z1 = Math.min(N, ch.oz + CHUNK);
    for (let cz = ch.oz; cz < z1; cz++) for (let cx = ch.ox; cx < x1; cx++) {
      const h = nivel(cx, cz), kind = world.kind(cx, cz), rule = h > 0 ? RULES[kind] : null;
      if (!rule || waiting.has(cz * N + cx)) continue;
      const o = world.objectAt(cx, cz);
      if (o && isBuilding(o.type)) continue;
      const clear = !o ? 0 : o.corte !== undefined ? 0.4 : CLEAR[o.type] ?? 0, y = world.topY(cx, cz);
      const low = o && LOW(o.type) ? 0.66 : clover(cx, cz) && kind !== 6 && kind !== 4 ? 0.5 : 1;
      // vizinhos: 0 = grama igual, 1 = outro piso (rareia e invade), 2 = degrau (não passa da beira), 3 = parede (cresce no pé)
      const side = AROUND.map(([dx, dz]) => { const q = nivel(cx + dx, cz + dz); return q > h ? 3 : q < h ? 2 : isGrass(world.kind(cx + dx, cz + dz)) ? 0 : 1; });
      const lim = side.map((s) => (s >= 2 ? 0.08 : 0));
      const clump = hash(cx, cz, 85) < rule.touca && !o, qx = 0.25 + 0.5 * hash(cx, cz, 86), qz = 0.25 + 0.5 * hash(cx, cz, 87);
      const px0 = cx - N / 2, pz0 = cz - N / 2;
      for (let k = 0; k < rule.n; k++) {
        // grade 5x5 embaralhada: cobre por igual, sem fileiras
        const g = (k * 7 + ((cx * 5 + cz * 3) % 25 + 25)) % 25, r1 = hash(cx * 31 + k, cz, 61), r2 = hash(cx, cz * 31 + k, 62);
        const u = clamp((g % 5 + r1) / 5, lim[0], 1 - lim[1]), v = clamp((Math.floor(g / 5) + r2) / 5, lim[2], 1 - lim[3]);
        const L = u < 0.5 ? 0 : 1, T = v < 0.5 ? 2 : 3, du = Math.min(u, 1 - u), dv = Math.min(v, 1 - v);
        if (du + dv < 0.24 && side[L] && side[T]) continue; // canto arredondado
        const px = px0 + u, pz = pz0 + v;
        // distância até o outro piso mais perto, com beirada irregular
        let edge = Math.min(side[L] === 1 ? du : 9, side[T] === 1 ? dv : 9, side[4 + (T - 2) * 2 + L] === 1 ? Math.hypot(du, dv) : 9);
        let size = low;
        if (edge < 9) {
          edge += (patch(px * 2.1, pz * 2.1, 88) - 0.5) * 0.34;
          const f = smooth(-0.04, 0.42, edge);
          if (hash(cx * 13 + k, cz * 7, 68) > 0.5 + 0.6 * f) continue;
          size *= 0.4 + 0.6 * f;
        }
        if (patch(px * 0.9 + 70, pz * 0.9, 89) < 0.3 && k % 4 === 0) continue; // clareiras
        if (clear) {
          const d = Math.hypot(u - 0.5, v - 0.5);
          if (d < clear) continue;
          size *= 0.7 + 0.3 * smooth(clear, clear + 0.22, d);
        }
        let dark = 0;
        if (side[T] === 3 && dv < 0.25) size *= 1.2;
        if (clump) { const d = Math.hypot(u - qx, v - qz); dark = 1 - smooth(0.06, 0.3, d); size *= 1 + 0.75 * dark; }
        // na divisa de duas gramas, uma entra na outra
        const jx = Math.floor(cx + u + (r2 - 0.5) * 0.5), jz = Math.floor(cz + v + (r1 - 0.5) * 0.5), other = world.kind(jx, jz);
        plant(isGrass(other) && nivel(jx, jz) === h ? other : kind, px, pz, y, k, size, dark, lights);
      }
      if (clump) for (let k = 0; k < 4; k++) { // miolo da touceira
        const a = k * 1.57 + r01(cx, cz) * 6, u = clamp(qx + Math.cos(a) * 0.07, 0.06, 0.94), v = clamp(qz + Math.sin(a) * 0.07, 0.06, 0.94);
        plant(kind, px0 + u, pz0 + v, y, k, 1.75, 1, lights);
      }
      // raminhos baixos que invadem o piso vizinho
      for (let i = 0; i < 4; i++) {
        if (side[i] !== 1) continue;
        const [dx, dz] = AROUND[i], n = world.objectAt(cx + dx, cz + dz);
        if ((n && isBuilding(n.type)) || waiting.has((cz + dz) * N + cx + dx)) continue;
        for (let k = 0; k < 6; k++) {
          const t = (k + hash(cx * 5 + k, cz * 5 + i, 69)) / 6, out = 0.5 + 0.09 * hash(cx * 3 + i, cz * 3 + k, 76);
          const px = px0 + 0.5 + (dx ? dx * out : t - 0.5), pz = pz0 + 0.5 + (dz ? dz * out : t - 0.5);
          if (patch(px * 2.1, pz * 2.1, 88) < 0.36) continue; // onde a beirada recua, nada invade
          plant(kind, px, pz, y, k, 0.42 - 1.4 * (out - 0.5), 0, lights);
        }
      }
    }
    spots.sort((a, b) => a[0] - b[0]); // ordem sorteada: desenhar menos tufos rareia por igual
    ch.total = spots.length;
    if (!ch.total) { if (ch.mesh) ch.mesh.visible = false; return; }
    ch.y = spots.reduce((m, s) => Math.max(m, s[2]), 0);
    if (!ch.mesh || ch.mesh.instanceMatrix.count < ch.total) {
      if (ch.mesh) { group.remove(ch.mesh); for (const g of ch.geos) g.dispose(); ch.mesh.dispose(); }
      const cap = Math.ceil(ch.total * 1.15) + 32, luz = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
      ch.geos = tufts.map((t) => t.clone().setAttribute('luz', luz));
      const mesh = ch.mesh = new THREE.InstancedMesh(ch.geos[0], bladeMat, cap);
      mesh.setColorAt(0, col); // cria o atributo de cor
      mesh.receiveShadow = true;
      mesh.frustumCulled = false; // quem corta é thin()
      group.add(mesh);
    }
    spots.forEach((s, i) => {
      quat.setFromEuler(eul.set(0, s[4], 0));
      ch.mesh.setMatrixAt(i, m4.compose(pos.set(s[1], s[2], s[3]), quat, scl.set(s[5], s[6], Math.abs(s[5]))));
      ch.mesh.setColorAt(i, col.setRGB(s[7], s[8], s[9]));
      ch.mesh.geometry.attributes.luz.array[i] = s[10];
    });
    ch.mesh.geometry.attributes.luz.needsUpdate = ch.mesh.instanceMatrix.needsUpdate = ch.mesh.instanceColor.needsUpdate = true;
  }

  // ---------- miudezas: florzinhas, trevos, samambaias e cogumelos ----------
  const SMALL = {
    relva_flor: { high: '0.12', cap: 200 }, relva_trevo: { high: '0.12', cap: 220 }, relva_feto: { high: '0.26', cap: 120 }, relva_cogumelo: { high: '9.0', cap: 60 },
  };
  const small = Object.entries(SMALL).filter(([id]) => assets.has(id)).map(([id, { high, cap }]) => {
    const mesh = new THREE.InstancedMesh(assets.geo(id), swaying({ vertexColors: true }, high, null, `curva-relva-${id}`), cap);
    mesh.setColorAt(0, col);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    group.add(mesh);
    return { id, mesh, cap, all: [] }; // all: [x, y, z, giro, tamanho, cor] do mapa inteiro, do sul para o norte
  });
  // Folhas caídas do outono, deitadas em cima do capim: uma folhinha dobrada no meio, 4 triângulos.
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.075, 0.012, 0, 0.012, 0, 0, 0.1, 0.02, 0, 0, 0.034, 0.048, 0, 0.03, -0.048], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, -0.2, 0.9, 0.4, 0.2, 0.9, -0.4], 3));
    g.setIndex([0, 3, 1, 1, 3, 2, 0, 1, 4, 1, 2, 4]);
    const mesh = new THREE.InstancedMesh(g, curve(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), 420);
    mesh.setColorAt(0, col);
    mesh.receiveShadow = true;
    mesh.frustumCulled = mesh.visible = false;
    group.add(mesh);
    small.push({ id: 'folha_caida', mesh, cap: 420, all: [] });
  }
  const FOLHAS = ['#e8862e', '#d9572b', '#f0b13a', '#b8402c', '#c98a35'].map((c) => new THREE.Color(c));
  // Por estação: chance de florzinha na grama comum, trevos, e folhas caídas por célula.
  const MIUDAS = [
    { flor: 0.3, clara: 0.16, florida: 5, trevo: 1, folha: 0 }, // primavera: florida
    { flor: 0.11, clara: 0.05, florida: 3, trevo: 1, folha: 0 },
    { flor: 0.02, clara: 0, florida: 1, trevo: 0, folha: 0.42 },
    { flor: 0, clara: 0, florida: 0, trevo: 0, folha: 0 }, // inverno: tudo debaixo da neve
  ];
  const PETALS = ['#ffffff', '#ffffff', '#ffd3e2', '#ffe9a6', '#d9cdff', '#ffc2b5'].map((c) => new THREE.Color(c)), PLAIN = PETALS[0];
  let smallDirty = true, showSmall = true;
  function scatter() {
    smallDirty = false;
    showSmall = true;
    for (const s of small) s.all.length = 0;
    const put = (id, cx, cz, k, tint) => {
      const s = small.find((o) => o.id === id);
      if (!s) return;
      const px = cx - N / 2 + 0.14 + 0.72 * hash(cx * 7 + k, cz, 71), pz = cz - N / 2 + 0.14 + 0.72 * hash(cx, cz * 7 + k, 72);
      const alto = id === 'folha_caida' ? (LAWN[KINDS[world.kind(cx, cz)].id]?.h ?? 0) * 0.55 : -0.004; // a folha fica por cima do capim
      s.all.push([warpX(px, pz), world.topY(cx, cz) + alto, warpZ(px, pz), id === 'relva_flor' ? (hash(cx, cz + k, 74) - 0.5) * 1.6 : hash(cx, cz + k, 74) * 6.28,
        0.85 + 0.4 * hash(cx + k, cz + k * 5, 73), tint]);
    };
    const est = MIUDAS[ctx.tempo?.estacao ?? 0], muitas = est.florida / 3;
    for (let cz = N - 1; cz >= 0; cz--) for (let cx = 0; cx < N; cx++) {
      if (!nivel(cx, cz) || waiting.has(cz * N + cx) || world.objectAt(cx, cz)) continue;
      const id = KINDS[world.kind(cx, cz)].id, r = hash(cx, cz, 70), tint = PETALS[Math.floor(hash(cx >> 1, cz >> 1, 75) * PETALS.length)];
      if (est.folha && isGrass(world.kind(cx, cz))) for (let k = 0; k < 3; k++) if (hash(cx * 3 + k, cz, 77) < est.folha) put('folha_caida', cx, cz, k + 20, FOLHAS[Math.floor(hash(cx, cz * 3 + k, 78) * FOLHAS.length)]);
      if (id === 'grama_florida') for (let k = 0; k < (3 + Math.floor(r * 3)) * muitas; k++) put('relva_flor', cx, cz, k, k % 3 ? tint : PLAIN);
      else if (id === 'grama' || id === 'grama_clara') {
        if (est.trevo && clover(cx, cz)) for (let k = 0; k < 2 + Math.floor(r * 3); k++) put('relva_trevo', cx, cz, k, PLAIN);
        else if (r < (id === 'grama' ? est.flor : est.clara)) for (let k = 0; k < 1 + (r * 100 & 1); k++) put('relva_flor', cx, cz, k, tint);
      } else if (id === 'grama_mata' && est.florida) {
        if (r < 0.24) put('relva_feto', cx, cz, 0, PLAIN);
        else if (r > 0.88) put('relva_cogumelo', cx, cz, 0, PLAIN);
      }
    }
  }
  /** Desenha só as miudezas que a câmera alcança. */
  function gather() {
    showSmall = false;
    for (const { id, mesh, cap, all } of small) {
      const vistos = all.filter((o) => (o[6] = seesPoint(o[0], o[1], o[2])) > 0);
      if (vistos.length > cap) { vistos.sort((a, b) => a[6] - b[6]); vistos.length = cap; } // não cabem todas: ficam as mais perto
      let n = 0;
      for (const [x, y, z, turn, size, tint] of vistos) {
        quat.setFromEuler(eul.set(0, turn + (id === 'relva_flor' ? giro : 0), 0)); // a florzinha olha para a câmera
        mesh.setMatrixAt(n, m4.compose(pos.set(x, y, z), quat, scl.setScalar(size)));
        mesh.setColorAt(n++, tint);
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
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
  events.on('terrain', ({ cx, cz, cells }) => {
    if (cells) { for (const [x, z] of cells) touch(x, z); return; } // em lote (modo edição): troca de uma vez
    if (cx < 0) { touch(N >> 1, N >> 1, N); return; }
    if (!ctx.editor?.ativo) waiting.set(cz * N + cx, REGROW);
    touch(cx, cz);
  });
  events.on('estacao', () => { smallDirty = true; });
  for (const e of ['object:add', 'object:remove', 'object:change']) events.on(e, ({ obj }) => touch(obj.cx, obj.cz, obj.type === 'lamp' ? 2 : ctx.historia?.ativa && isBuilding(obj.type) ? 8 : 1)); // obra: a pegada inteira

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

  // ---------- o que a câmera vê, de qualquer lado ----------
  const eye = new Float64Array(16);
  let longe = 27, longeMiudo = 20; // m da câmera: além disso o capim (e a florzinha) já não se nota; acompanham o zoom
  let tanX = 1, tanY = 1, giro = 0;
  function aim() {
    const c = ctx.camera;
    c.updateMatrixWorld();
    eye.set(c.matrixWorldInverse.elements);
    tanX = 1 / c.projectionMatrix.elements[0];
    tanY = 1 / c.projectionMatrix.elements[5];
    longe = focusUniform.value + 18;
    longeMiudo = focusUniform.value + 11;
    giro = Math.atan2(-eye[8], eye[0]); // giro da câmera em volta do ponto olhado (0 = ao sul), lido dela mesma
    uGiro.value.set(Math.cos(giro), Math.sin(giro));
  }
  const depth = (x, y, z) => -(eye[2] * x + eye[6] * y + eye[10] * z + eye[14]);
  /** Bits dos lados da tela que o ponto passou (a mesma conta do shader, com a curva do mundo); `pad` = folga em m. */
  function outside(x, y, z, pad) {
    const d = depth(x, y, z), bend = Math.max(0, d - focusUniform.value);
    const vx = eye[0] * x + eye[4] * y + eye[8] * z + eye[12], vy = eye[1] * x + eye[5] * y + eye[9] * z + eye[13] - curveUniform.value * bend * bend;
    return (vx < -tanX * d - pad ? 1 : 0) | (vx > tanX * d + pad ? 2 : 0) | (vy < -tanY * d - pad ? 4 : 0) | (vy > tanY * d + pad ? 8 : 0) | (d < 0 ? 16 : 0) | (d > longe ? 32 : 0);
  }
  /** Distância da câmera se o ponto aparece; 0 se não. */
  const seesPoint = (x, y, z) => { const d = depth(x, y, z); return d > longeMiudo || outside(x, y, z, 1) ? 0 : d; };
  /** O pedaço de chão entra na tela? Está fora quando os 8 cantos passam do mesmo lado. */
  function inView(x0, x1, z0, z1, y0, y1, pad) {
    let sides = 63;
    for (let i = 0; i < 8 && sides; i++) sides &= outside(i & 1 ? x1 : x0, i & 4 ? y1 : y0, i & 2 ? z1 : z0, pad);
    return !sides;
  }
  // celular começa mais leve; as Opções escolhem o nível e main.js diminui se ainda pesar
  let level = LEVELS[matchMedia('(pointer: coarse)').matches ? 'medio' : 'alto'], quality = level.q;
  let camX = 1e9, camY = 0, camZ = 0, camG = 0;
  function thin() {
    aim();
    const c = ctx.camera.position, neve = tempoUniforms.uNeve.value;
    let folga = 1; // pedaços fora da tela que podem se refazer neste quadro
    uGrossa.value = 1 + 0.45 * (1 - quality);
    for (const ch of chunks) {
      const { x, z } = ch.center, half = CHUNK / 2, seen = inView(x - half, x + half, z - half, z + half, 0.4, (ch.y ?? 1) + 0.5, 0.3);
      if (ch.dirty && (seen || folga-- > 0)) fill(ch);
      if (!ch.mesh) continue;
      const on = ch.mesh.visible = seen && ch.total > 0 && quality > 0;
      if (!on) continue;
      const d = Math.hypot(clamp(c.x, x - half, x + half) - c.x, c.y - 0.5, clamp(c.z, z - half, z + half) - c.z);
      // longe, menos tufos (mais largos, no shader) e folhas de menos cortes; na neve, menos ainda: o branco cobre
      ch.mesh.count = Math.ceil(ch.total * quality * clamp(1.17 - (d - 9) * 0.046, 0.32, 1) * (1 - 0.35 * neve));
      ch.mesh.geometry = ch.geos[d < level.perto && neve < 0.5 ? 1 : d > 21 ? 2 : 0];
      ch.mesh.renderOrder = 1 + clamp(d / 90, 0, 0.9); // depois dos objetos e do mais perto para o mais longe: a frente tapa o fundo
    }
    if (showSmall || Math.hypot(c.x - camX, c.y - camY, c.z - camZ) > 1 || Math.abs(giro - camG) > 0.05) {
      camX = c.x; camY = c.y; camZ = c.z; camG = giro;
      gather();
    }
  }
  for (const ch of chunks) fill(ch);
  scatter();

  return {
    group,
    /** 0..1: densidade do gramado (main.js diminui em aparelho lento). */
    get quality() { return quality; },
    set quality(q) {
      quality = clamp(q, 0, 1);
      ctx.terrain.setLevel(quality < 0.55 ? 'leve' : quality < 0.8 ? 'medio' : 'alto'); // aparelho lento: o piso também alivia
    },
    /** 'leve' | 'medio' | 'alto' (Opções): densidade e detalhe das folhas. */
    setLevel(id) {
      level = LEVELS[id] ?? level;
      quality = level.q;
      ctx.terrain.setLevel(id);
    },
    update(dt) {
      uTime.value += dt;
      for (const [i, t] of waiting) {
        if (t > dt) waiting.set(i, t - dt);
        else { waiting.delete(i); touch(i % N, Math.floor(i / N)); }
      }
      if (ctx.mode === 'dentro') return;
      group.visible = !ctx.editor?.ativo; // na vista da ilha inteira o chão já tem a cor do gramado
      if (!group.visible) return; // o que mudar fica marcado e se refaz ao sair
      if (smallDirty) scatter();
      press(dt);
      thin();
    },
  };
}
