// Objetos do mundo: plantas e peças repetidas em instâncias; construções como malhas próprias (corpo, porta, água).
// Só o que aparece na tela é desenhado, e só faz sombra quem está no quadro da sombra (ver `sweep`). As sombras das
// peças repetidas saem de lotes próprios, com malhas leves (`shadowGeo`), numa camada que só a luz enxerga.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellX, cellZ, hash, clamp, damp } from './core.js';
import { curve, curveUniform, focusUniform, estacoes, aoCeu } from './material.js';
import { desenhoCerca, ehCerca, vizinhasCerca } from './cercas.js';
import { flatLeaves } from './grass.js';
import { materialVortice } from './deserto.js';
import { BUILDINGS, cellsOf, doorOf, footprint, frontOf, isBuilding, yawOf } from './data/buildings.js';
import { createInaugura } from './inaugura.js';
import { CORTE } from './data/receitas.js';
import { RUINA, criaEfeitos, faceDaPlaca, faseDe, junta, malhaDaObra, simples } from './canteiro.js';

const POP = 0.32, SHAKE = 0.6;
// FAR: raio das luzes no chão; FAR_B: além disso (m da câmera, já na névoa) nada aparece, e além de FAR_S, nada baixinho.
// Na vista de edição não há esses limites: a ilha inteira aparece.
const FAR = 24, FAR_B = 40, FAR_S = 33, STEP = 0.4;
const MARGIN = 0.7; // m de folga em volta de cada objeto: passo entre varreduras, vento e pulinho
const SHADE = 1; // camada das sombras: a câmera do jogo não a desenha
const SHADOW_CELL = 0.04; // m: a malha da sombra junta os pontos mais próximos que isso (1 ponto do mapa de sombra = 2 cm)
// Versões leves: além de `d` m da câmera, pontos a menos de `cell` m (uns 3 ou 4 pontos da tela) viram um só. OBRA: construções,
// um degrau por vez. LIGHT: peças repetidas, dois (cada um é mais um desenho).
// O último de cada lista é o da vista de edição, onde 1 ponto da tela passa de 5 cm; o das peças é feito no primeiro uso.
const OBRA = [{ d: 19, cell: 0.07 }, { d: 26, cell: 0.1 }, { d: 33, cell: 0.14 }], LIGHT = [{ d: 19, cell: 0.06 }, { d: 44, cell: 0.14 }];
const ALTO = LIGHT.length, SLACK = 0.6; // folga na troca, para não ficar indo e voltando
const FINA = { lamp: 0.14, flower_purple: 0.1, palm: 0.1, rock: 0.12, rock_b: 0.12, rock_c: 0.12 }; // peças de partes finas, que os cubinhos já poupam: aguentam `cell` maior
const MIUDO = 1300; // triângulos: peça mais simples que isso não tem versão de longe (não vale mais um desenho)
const RALA = { fica: 2, cresce: 1.4 }; // copa de longe: 1 folha em cada `fica`, `cresce` vezes maior
const FRUTA_LEVE = 14; // m da câmera ao ponto olhado: além disso as frutas são as leves
const FLOWERS = ['flower_red', 'flower_yellow', 'flower_blue', 'flower_pink', 'flower_white', 'flower_purple'];
// Fruta pendurada em cada copa e onde ela fica: [direção em volta do tronco (0 = frente), altura 0..1 da copa] ou [x, y, z] exato.
// O último número é quanto ela sai da copa (m). A copa repete o desenho nos quatro lados e só pinta os que a câmera vê.
const FRUITS = {
  tree: ['fruit', [[-0.8, 0.56], [0.75, 0.52], [0.05, 0.68]]],
  tree_orange: ['fruit_orange', [[-0.75, 0.56], [0.7, 0.52], [0, 0.68]]],
  tree_pear: ['fruit_pear', [[-0.6, 0.44], [0.65, 0.52], [-0.05, 0.64]]],
  tree_cherry: ['fruit_cherry', [[-0.8, 0.7], [0.75, 0.72], [0, 0.76]], 0.11],
  tree_peach: ['fruit_peach', [[-1.1, 0.64], [0.95, 0.62], [0, 0.66]]],
  tree_banana: ['fruit_banana', [[-0.17, 1.2, 0.3], [0.17, 1.13, 0.33], [-0.01, 0.95, 0.37]]],
};
const isTree = (model) => model in FRUITS;
const SWAY = new Set(['tree', 'sapling', 'sprout', 'bush', 'palm', 'pine', ...FLOWERS]);
const NATURAL = new Set(['galho', 'pedrinha', 'vidrinho', 'tronco', 'sapling', 'sprout', 'bush', 'rock', 'shell', 'palm', 'pine', ...FLOWERS]);
const JITTER = new Set(['galho', 'pedrinha', 'vidrinho', 'sapling', 'sprout', 'shell', ...FLOWERS]);      // saem um pouco do centro da célula
const NO_SHADOW = new Set(['galho', 'pedrinha', 'vidrinho', 'milho', 'pier', 'sprout', 'shell', ...Object.values(FRUITS).map(([f]) => f), ...['fence', 'fence_white'].flatMap((f) => [f, `${f}_canto`, `${f}_te`, `${f}_cruz`]), 'sign', 'flowerpot', 'mailbox', 'crate', 'porteira', 'placa_ilha', 'cocho', ...FLOWERS]); // miúdos: cada tipo custaria um desenho a mais
// Desenhos alternativos do mesmo tipo (escolhidos pela célula) e quanto a cor varia de planta para planta.
const LOOKS = { tree: ['tree', 'tree_b'], bush: ['bush', 'bush_b'], rock: ['rock', 'rock_b', 'rock_c'] };
const LEAFY = new Set(['tree', 'bush', 'pine']); // folhas soltas sobre um volume cheio
const TINT = { tree: 1, sapling: 0.7, bush: 0.8, pine: 0.8, palm: 0.6, rock: 0.25 };
const LEAF = { palm: '#7cc65a', pine: '#5aa866', tree: '#7cc65a', tree_orange: '#4f9c4a', tree_pear: '#a5cf62', tree_cherry: '#ffb3cb', tree_peach: '#b5d45e', tree_banana: '#8fd05e' };
const MUDA = new Set(['pine', 'palm', 'bush']);
/** Família do desenho: tree_b e tree_orange são 'tree', rock_c é 'rock'. */
const kin = (name) => (name.startsWith('tree') ? 'tree' : name.replace(/_[bc]$/, ''));

// ---------- história (contrato 1.0) ----------
const RUINAS = new Set(Object.values(RUINA)), ehPredio = (nome) => isBuilding(nome) || RUINAS.has(nome);
/** Peças que são a soma de duas. */
const SOMA = { placa_trancada: ['placa_ilha', 'cadeado'] };
const LASCA = { madeira: ['#eec48b', '#9a6b45'], pedra: ['#adb3b1', '#e6e9e4'] }; // cores das lascas de cada golpe
const PIER = 'pier:'; // id das peças do píer: não são objetos do mundo, saem das células de ponte atrás do porto
const DUAS = new Set(['coluna_caida', 'cama_folhas']); // cobrem 2 células (cellsOf): o desenho fica no meio delas
/** Peça de planta baixa: não vale a pena fazer sombra. */
const semSombra = (nome) => NO_SHADOW.has(nome) || /^horta_\w+_1$/.test(nome) || (/^horta_\w+_2$/.test(nome) && !/milho|tomate/.test(nome));

/** Modelo a desenhar conforme tipo e estágio. */
function modelOf(ctx, o) {
  if (o.type === 'horta') return `horta_${o.planta}_${ctx.horta.estagio(o)}`;
  if (o.corte !== undefined && CORTE[o.type]) { // cortada: o que sobrou e, na última noite, o broto
    const c = CORTE[o.type];
    return c.brota && ctx.state.day - o.corte >= c.volta - 1 ? c.brota : c.sobra;
  }
  if (o.type === 'placa_ilha' && !ctx.historia.abriu('placa')) return 'placa_trancada';
  if (o.type === 'tree') {
    const adult = `tree_${o.fruta}`;
    return ['sprout', 'sapling', isTree(adult) ? adult : 'tree'][clamp(o.stage ?? 2, 0, 2)]; // sem fruta marcada: macieira
  }
  if (MUDA.has(o.type) && o.stage < 2) return ['sprout', 'sapling'][o.stage] ?? o.type; // muda plantada; sem estágio: adulta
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
  const uTilt = { value: new THREE.Vector2(0.743, 0.669) }; // cosseno e seno da inclinação da câmera
  const uSeen = { value: new THREE.Vector4(0, 0, -1, 0) }; // jogador visto da câmera (x, y, z) e raio da abertura
  /** O que fica entre a câmera e o jogador abre um furinho pontilhado: telhado e copa nunca o escondem. */
  function seeThrough(m) {
    const base = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (sh, r) => {
      base(sh, r);
      sh.uniforms.uSeen = uSeen;
      sh.uniforms.uTilt = uTilt;
      sh.fragmentShader = 'uniform vec4 uSeen;\nuniform vec2 uTilt;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float deep = -uSeen.z;
        vec3 rel = -vViewPosition - uSeen.xyz; // separa em altura e distância para o lado da câmera, em qualquer giro
        float up = rel.y * uTilt.x + rel.z * uTilt.y, front = rel.z * uTilt.x - rel.y * uTilt.y;
        if (uSeen.w > 0.0 && up > -0.5 && front > 0.25) {
          vec2 off = -vViewPosition.xy / vViewPosition.z - uSeen.xy / deep;
          float open = (1.0 - smoothstep(0.6, 1.0, length(off) * deep / uSeen.w)) * smoothstep(-0.5, -0.2, up) * smoothstep(0.25, 0.6, front);
          float dots = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
          if (dots < open * 1.02) discard;
        } }`);
    };
    m.customProgramCacheKey = () => key + '-furo';
  }
  const still = estacoes(curve(new THREE.MeshLambertMaterial({ vertexColors: true })));
  const pouca = estacoes(curve(new THREE.MeshLambertMaterial({ vertexColors: true })), { neve: 0.15 }); // vaso e fruta: a cor continua aparecendo
  /** Folhas que balançam. `folha` e `neve`: ver estacoes. */
  const folhagem = (folha, neve = 1) => {
    const m = estacoes(curve(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { folha, neve });
    const bend = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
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
          // cada folha treme um pouco (o verde e a copa rosa; tronco não)
          float leaf = max(step(color.r, color.g), step(color.g * 1.02, color.b)) * 0.013 * smoothstep(0.15, 0.6, transformed.y) * gust;
          transformed += leaf * vec3(sin(uTime * 3.4 + position.y * 17.0 + position.x * 11.0), sin(uTime * 4.1 + position.x * 19.0 + position.z * 13.0),
            sin(uTime * 3.0 + position.z * 15.0));
          transformed.x += k * sin(uTime * 1.5 + ph);
          transformed.z += k * 0.6 * sin(uTime * 1.1 + ph * 1.7); }
        #endif`,
      );
    };
    m.customProgramCacheKey = () => 'curva-folha';
    return m;
  };
  const leafy = folhagem(1), sempre = folhagem(0.12, 0.8), flor = folhagem(0.12, 0.15), horta = folhagem(0.12, 0.15); // quem muda no outono; sempre-verde; coqueiro e flores
  horta.side = THREE.FrontSide; // as folhas da horta já têm avesso
  // Janelas e lâmpadas: o atributo aGlow (0 ou 1) diz quem acende, assim corpo e luz saem num desenho só.
  const glow = estacoes(curve(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffc766', emissiveIntensity: 0 })));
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
        float w = sin(r * 17.0 - uTime * 3.2 - vPos.y * 12.0);
        diffuseColor.rgb += 0.22 * smoothstep(0.55, 0.95, w); }`,
    );
  };
  water.customProgramCacheKey = () => 'curva-agua';
  const swirl = materialVortice(uTime); // portal: o mesmo desenho dos dois lados; gira e brilha sozinho no shader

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
  /** Plantas de folha solta: tronco e volumes primeiro no índice, depois um terço das folhas; a sombra desenha só isso. */
  function volumeFirst(geo) {
    if (geo.userData.sombra) return;
    geo.userData.copa = true;
    const idx = geo.index.array, root = Int32Array.from({ length: geo.attributes.position.count }, (_, i) => i), size = new Map();
    const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    for (let i = 0; i < idx.length; i += 3) { root[find(idx[i])] = find(idx[i + 1]); root[find(idx[i + 1])] = find(idx[i + 2]); }
    for (let i = 0; i < idx.length; i += 3) { const k = find(idx[i]); size.set(k, (size.get(k) ?? 0) + 1); }
    const big = [], tiny = [], leaves = new Map();
    for (let i = 0; i < idx.length; i += 3) {
      const k = find(idx[i]);
      if (!leaves.has(k)) leaves.set(k, leaves.size);
      (size.get(k) > 20 || leaves.get(k) % 3 === 0 ? big : tiny).push(idx[i], idx[i + 1], idx[i + 2]);
    }
    geo.index.array.set([...big, ...tiny]);
    geo.userData.sombra = big.length;
  }
  /** Copa vista de longe: menos folhas soltas, cada uma maior em volta do próprio centro; tronco e volumes ficam iguais. */
  function rala(geo) {
    const g = geo.clone(), idx = geo.index.array, p = g.attributes.position, pecas = new Map(), fica = [];
    const root = Int32Array.from({ length: p.count }, (_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    for (let i = 0; i < idx.length; i += 3) { root[find(idx[i])] = find(idx[i + 1]); root[find(idx[i + 1])] = find(idx[i + 2]); }
    for (let i = 0; i < idx.length; i += 3) { const k = find(idx[i]); if (!pecas.has(k)) pecas.set(k, []); pecas.get(k).push(idx[i], idx[i + 1], idx[i + 2]); }
    const meio = new THREE.Vector3(), v = new THREE.Vector3();
    let n = 0;
    for (const tri of pecas.values()) {
      if (tri.length <= 60) {
        if (n++ % RALA.fica) continue;
        const pontos = new Set(tri);
        meio.set(0, 0, 0);
        for (const i of pontos) meio.add(v.fromBufferAttribute(p, i));
        meio.divideScalar(pontos.size);
        for (const i of pontos) { v.fromBufferAttribute(p, i).sub(meio).multiplyScalar(RALA.cresce).add(meio); p.setXYZ(i, v.x, v.y, v.z); }
      }
      for (const i of tri) fica.push(i);
    }
    g.setIndex(fica);
    return g;
  }
  /**
   * Malha leve: os pontos de cada cubinho de `cell` m vão para o mais de fora deles (com `fixed`, das construções, o mais para
   * o lado que a parede olha, seja ele qual for: friso e pintura não afundam) e os triângulos que somem saem. Só se juntam
   * pontos da mesma peça e parecidos (cor, normal, brilho), e peça fina e comprida (friso, fio, cabo) usa cubinhos menores:
   * nada some nem troca de cor. `bare` = só o volume da sombra, sem cor, sem normal e sem essas delicadezas.
   */
  function lighten(geo, cell, { bare = false, fixed = false } = {}) {
    const p = geo.attributes.position.array, idx = geo.index.array, total = p.length / 3, end = (bare && geo.userData.sombra) || idx.length;
    const others = bare ? [] : Object.entries(geo.attributes).filter(([k]) => k !== 'position')
      .map(([k, t]) => ({ k, n: t.itemSize, normal: k === 'normal', a: Float32Array.from(t.array, t.normalized ? (_, i) => t.getComponent(Math.floor(i / t.itemSize), i % t.itemSize) : undefined) }));
    const { piece, cellOf } = bare ? {} : pieces(geo, cell);
    const nor = fixed && others.find((o) => o.normal)?.a, faces = []; // para onde cada cubinho olha (soma das normais, no chão)
    const cells = new Map(), kinds = new Map(), of = new Uint32Array(total), to = new Uint32Array(total), first = [], best = [], high = [];
    for (let i = 0; i < total; i++) {
      const e = bare ? 0 : piece[i], c = bare ? cell : cellOf[e], x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      const key = ((e * 2048 + Math.round(x / c) + 1024) * 2048 + Math.round(y / c) + 1024) * 2048 + Math.round(z / c) + 1024;
      let q = cells.get(key);
      if (q === undefined) { cells.set(key, q = cells.size); high.push(-Infinity); best.push(0); if (nor) faces.push(0, 0); }
      of[i] = q;
      if (nor) { faces[q * 2] += nor[i * 3]; faces[q * 2 + 1] += nor[i * 3 + 2]; }
      let look = 0;
      for (const { n, a, normal } of others) for (let j = i * n; j < i * n + n; j++) look = look * 8 + Math.round(normal ? a[j] * 1.5 + 1.5 : a[j] * 5);
      const kind = of[i] * 2 ** 30 + look;
      let v = kinds.get(kind);
      if (v === undefined) { kinds.set(kind, v = kinds.size); first.push(i); }
      to[i] = v;
    }
    for (let i = 0; i < total; i++) {
      const q = of[i], x = p[i * 3], z = p[i * 3 + 2], fx = nor ? faces[q * 2] : 0, fz = nor ? faces[q * 2 + 1] : 0, f = Math.hypot(fx, fz);
      const out = 0.7 * p[i * 3 + 1] + (f > 0.3 ? (x * fx + z * fz) / f : Math.hypot(x, z));
      if (out > high[q] + 1e-5) { high[q] = out; best[q] = i; }
    }
    const g = new THREE.BufferGeometry(), out = [], count = first.length, pos = new Float32Array(count * 3), many = new Uint32Array(count);
    for (let v = 0; v < count; v++) for (let j = 0, q = best[of[first[v]]] * 3; j < 3; j++) pos[v * 3 + j] = p[q + j];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    for (let i = 0; i < total; i++) many[to[i]]++;
    for (const { k, n, a } of others) {
      const mean = new Float32Array(count * n);
      for (let i = 0; i < total; i++) for (let j = 0; j < n; j++) mean[to[i] * n + j] += a[i * n + j] / many[to[i]];
      g.setAttribute(k, new THREE.BufferAttribute(mean, n));
    }
    for (let i = 0; i < end; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      if (of[a] !== of[b] && of[b] !== of[c] && of[a] !== of[c]) out.push(to[a], to[b], to[c]);
    }
    g.setIndex(out);
    return g;
  }
  /** Separa o modelo em peças soltas (pontos no mesmo lugar são um só) e dá a cada uma o cubinho que não a apaga. */
  function pieces(geo, cell) {
    const p = geo.attributes.position.array, idx = geo.index.array, total = p.length / 3, root = new Uint32Array(total), spots = new Map();
    const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    for (let i = 0; i < total; i++) {
      const key = (Math.round(p[i * 3] * 2e3) * 32768 + Math.round(p[i * 3 + 1] * 2e3)) * 32768 + Math.round(p[i * 3 + 2] * 2e3), j = spots.get(key);
      if (j === undefined) spots.set(key, i);
      root[i] = j ?? i;
    }
    for (let i = 0; i < idx.length; i += 3) { root[find(idx[i])] = find(idx[i + 1]); root[find(idx[i + 1])] = find(idx[i + 2]); }
    const piece = new Uint32Array(total), number = new Map(), box = [], area = [], sample = [], mixed = [], thin = [], tone = geo.attributes.color;
    for (let i = 0; i < total; i++) {
      const r = find(i);
      let e = number.get(r);
      if (e === undefined) { number.set(r, e = number.size); box.push([1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); area.push(0); sample.push(i); mixed.push(false); thin.push(cell); }
      piece[i] = e;
      mixed[e] ||= [0, 1, 2].some((j) => Math.abs(tone.getComponent(i, j) - tone.getComponent(sample[e], j)) > 0.25);
      const b = box[e];
      for (let j = 0; j < 3; j++) { const v = p[i * 3 + j]; if (v < b[j]) b[j] = v; if (v > b[j + 3]) b[j + 3] = v; }
    }
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const e = piece[idx[i]], twice = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      const side = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz));
      area[e] += twice / 2;
      if (mixed[e] && side > cell && twice / side > 0.012) thin[e] = Math.min(thin[e], twice / side * 0.6); // faixa pintada estreita
    }
    const cellOf = box.map((b, e) => {
      const long = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
      return long < cell ? cell : clamp(0.6 * area[e] / (Math.PI * long), cell * 0.25, thin[e]); // área / comprimento = grossura
    });
    return { piece, cellOf };
  }
  const litGeos = new Map();
  /** O montinho de terra do pé fica da cor da terra arada. */
  function hortaGeo(name) {
    if (litGeos.has(name)) return litGeos.get(name);
    const g = simples(assets, name).clone(), c = g.attributes.color, p = g.attributes.position;
    for (let i = 0; i < c.count; i++) {
      const [r, v, b] = [c.getX(i), c.getY(i), c.getZ(i)];
      if (p.getY(i) < 0.13 && r > v && v > b && r < 0.32 && v / r > 0.25) {
        c.setXYZ(i, r * 0.5, v * 0.46, b * 0.46);
        p.setX(i, p.getX(i) * 1.3); // acompanha a leira: comprido e estreito, sem parecer um vasinho no sulco
        p.setZ(i, p.getZ(i) * 0.62);
      }
    }
    litGeos.set(name, g);
    return g;
  }
  /** Geometria de uma peça, inclusive as que são soma de duas. */
  const geoDe = (name) => {
    if (name.startsWith('horta_')) return hortaGeo(name);
    if (!SOMA[name]) return assets.geo(name);
    if (!litGeos.has(name)) litGeos.set(name, junta(SOMA[name].filter(assets.has).map((n) => simples(assets, n).clone())));
    return litGeos.get(name);
  };
  const temModelo = (name) => assets.has(name) || name.startsWith('obra|') || !!SOMA[name];
  /** Desenho de uma obra: 'obra|tipo|pilha|armação' (o terreno inteiro) ou 'junto|tipo|pilha' (o que fica na frente da ruína). */
  function obraGeo(name) {
    if (litGeos.has(name)) return litGeos.get(name);
    const [qual, type, pilha, armacao] = name.split('|'), m = malhaDaObra(assets, type, { pilha: +pilha, armacao: armacao === '1' }, qual === 'junto');
    if (!m) return null;
    const geo = aoCeu(m), leve = qual === 'obra' ? lighten(geo, 0.09, { fixed: true }) : geo;
    geo.userData.leves = [geo, leve, leve, leve];
    if (qual === 'obra') [geo, leve].forEach(bigFirst);
    litGeos.set(name, geo);
    return geo;
  }
  /** Junta numa geometria só as partes do modelo (menos o que se mexe), com aGlow nas que acendem. */
  function litGeo(name) {
    if (name.startsWith('obra|')) return obraGeo(name);
    if (litGeos.has(name)) return litGeos.get(name);
    const root = assets.make(name), list = [];
    root.updateMatrixWorld(true);
    const { door, water: wet, vortice, windows, bulb } = root.userData.parts, apart = [door, wet, vortice].filter(Boolean);
    const inside = (m, top) => { for (let o = m; o; o = o.parent) if (o === top) return true; return false; };
    root.traverse((m) => {
      if (!m.isMesh || apart.some((p) => inside(m, p))) return;
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      const on = (windows && inside(m, windows)) || (bulb && inside(m, bulb)) ? 1 : 0;
      g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(on), 1));
      list.push(g);
    });
    const geo = aoCeu(mergeGeometries(list));
    for (const g of list) g.dispose();
    if (ehPredio(name)) {
      geo.userData.leves = [geo, ...OBRA.map(({ cell }) => lighten(geo, cell, { fixed: true }))]; // do mais perto ao mais longe
      geo.userData.leves.forEach(bigFirst);
    }
    litGeos.set(name, geo);
    return geo;
  }
  for (const m of [still, leafy, sempre, flor, horta, pouca, glow, water]) seeThrough(m);

  // ---------- lotes de instâncias ----------
  const batches = new Map(), hue = new THREE.Color();

  // Lote = um desenho: { mesh, cap, recs (só os que estão nele), slot: campo do registro que guarda a vaga }.
  // Cada modelo tem até quatro: 'slot' (inteiro, perto), 'far' (leve, longe), 'high' (vista de edição) e 'shade' (sombra).
  function newLot(name, geo, mat, slot, tint, receive) {
    const lot = { name, geo, mat, slot, tint, receive, recs: [], cap: 16, mesh: null };
    lot.mesh = newMesh(lot);
    return lot;
  }
  function newMesh(lot) {
    const m = new THREE.InstancedMesh(lot.geo, lot.mat, lot.cap);
    m.castShadow = lot.slot === 'shade';
    if (m.castShadow) m.layers.set(SHADE);
    m.receiveShadow = lot.receive;
    m.frustumCulled = false; // a curvatura e as instâncias enganam o recorte do motor
    m.visible = false;
    m.name = lot.name;
    if (lot.tint) m.setColorAt(0, hue.set('#ffffff'));
    group.add(m);
    return m;
  }
  /** Tamanho do modelo em volta do pé: raio no chão e altura. */
  function sizeOf(geo) {
    const p = geo.attributes.position.array;
    let r2 = 0, top = 0;
    for (let i = 0; i < p.length; i += 3) {
      r2 = Math.max(r2, p[i] * p[i] + p[i + 2] * p[i + 2]);
      top = Math.max(top, p[i + 1]);
    }
    return { rx: Math.sqrt(r2), rz: Math.sqrt(r2), top };
  }
  function materialDe(name, fruit) {
    const k = kin(name);
    if (k.startsWith('horta_') || k === 'toco_broto') return horta;
    if (!SWAY.has(k)) return fruit || name === 'flowerpot' ? pouca : still;
    if (['tree', 'sapling', 'bush'].includes(k)) return leafy;
    return k === 'palm' || k.startsWith('flower') ? flor : sempre;
  }
  function getBatch(name) {
    let b = batches.get(name);
    if (!b) {
      const { windows, bulb } = SOMA[name] ? {} : assets.make(name).userData.parts, lit = !!(windows || bulb), fruit = name.startsWith('fruit');
      const geo = lit ? litGeo(name) : geoDe(name), mat = lit ? glow : materialDe(name, fruit);
      if (LEAFY.has(kin(name)) && name !== 'tree_banana') volumeFirst(geo);
      b = { name, box: sizeOf(geo), tint: (name === 'tree_cherry' ? 0.45 : TINT[kin(name)]) ?? (name.startsWith('horta_') ? 0.35 : 0), lots: [] };
      b.lots.push(newLot(name, geo, mat, 'slot', b.tint, !fruit));
      b.longe = !fruit && geo.index.count / 3 > MIUDO;
      if (b.longe) b.lots.push(newLot(`${name}-longe`, lighten(geo.userData.copa ? rala(geo) : geo, FINA[name] ?? LIGHT[0].cell), mat, 'far', b.tint, true));
      if (!semSombra(name)) b.lots.push(newLot(`${name}-sombra`, lighten(geo, kin(name) === 'rock' ? FINA.rock : SHADOW_CELL, { bare: true }), mat, 'shade', 0, false));
      batches.set(name, b);
    }
    return b;
  }
  /** Lote da vista de edição, feito no primeiro uso. */
  function highLot(b) {
    if (b.high) return;
    const { geo, mat } = b.lots[0];
    b.high = newLot(`${b.name}-alto`, lighten(geo.userData.copa ? rala(geo) : geo, b.name.startsWith('fruit') ? 0.1 : LIGHT[ALTO - 1].cell), mat, 'high', b.tint, true);
    b.lots.push(b.high);
  }
  function reserve(lot, n) {
    if (n <= lot.cap) return;
    while (lot.cap < n) lot.cap *= 2;
    const old = lot.mesh;
    lot.mesh = newMesh(lot);
    lot.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    lot.mesh.instanceMatrix.needsUpdate = true;
    if (lot.tint) {
      lot.mesh.instanceColor.array.set(old.instanceColor.array);
      lot.mesh.instanceColor.needsUpdate = true;
    }
    group.remove(old);
    old.dispose();
  }
  function setCount(lot, n) {
    lot.mesh.count = n;
    lot.mesh.visible = n > 0;
  }

  // ---------- frutas: posição na copa achada por raio contra o próprio modelo ----------
  const fruitSpots = {}; // desenho da árvore → por lado (0 frente, 1 leste, 2 costas, 3 oeste), três pontos, já descontado o centro da fruta
  function findFruitSpots(look, model) {
    const [id, wanted, out = 0.045] = FRUITS[model], tree = assets.geo(look), fruit = assets.geo(id);
    tree.computeBoundingBox();
    fruit.computeBoundingBox();
    const center = fruit.boundingBox.getCenter(new THREE.Vector3()), top = tree.boundingBox.max.y;
    const mesh = new THREE.Mesh(tree, leafy), ray = new THREE.Raycaster();
    fruitSpots[look] = [0, 1, 2, 3].map((side) => wanted.map((w, i) => {
      if (w.length === 3) return new THREE.Vector3(...w).applyAxisAngle(UP, side * Math.PI / 2).sub(center);
      const a = w[0] * 0.9 + side * Math.PI / 2 + (side ? 0.12 * (i - 1) : 0), dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), from = dir.clone().multiplyScalar(6);
      from.y = top * w[1];
      ray.set(from, dir.clone().negate());
      const hit = ray.intersectObject(mesh, false)[0];
      return (hit ? hit.point.clone().addScaledVector(dir, out) : new THREE.Vector3(dir.x * 0.5, from.y, dir.z * 0.5)).sub(center);
    }));
    tree.boundingSphere = null;
  }

  // ---------- registros ----------
  const recs = new Map();      // id → registro
  const active = new Set();    // registros com animação em andamento
  const halos = [];            // registros que têm halo no chão
  const doors = new Set();     // { obj, node, base, sign, goal }

  const mat = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  const fruitMat = new THREE.Matrix4();

  /** Obra: o desenho muda com o que já foi entregue. */
  const fase = (o) => faseDe(ctx.obra.progresso(o));
  const naRuina = (o) => !!o.obra && assets.has(RUINA[o.type]);
  const terreno = (o) => { const f = fase(o); return `obra|${o.type}|${f.pilha}|${f.armacao ? 1 : 0}`; };
  /** Plaquinha e pilha na frente da ruína; '' se não é ruína. */
  const junto = (o) => (naRuina(o) ? `junto|${o.type}|${fase(o).pilha}` : '');
  /** Contínua fora da estação: dorme, amarelada. */
  const dorme = (o) => o.type === 'horta' && ctx.horta.dorme(o);
  const modelo = (o) => (o.obra ? (naRuina(o) ? RUINA[o.type] : terreno(o)) : ehCerca(o.type) ? desenhoCerca(world, o).modelo : modelOf(ctx, o));
  function place(r) {
    const o = r.obj, def = r.def, natural = NATURAL.has(r.model), j = JITTER.has(r.model) ? 0.14 : 0;
    const lot = def ? footprint(o) : null; // pegada já girada
    r.x = cellX(o.cx) + (lot ? (lot.w - 1) / 2 : 0) + (hash(o.cx, o.cz, 21) - 0.5) * 2 * j;
    r.z = cellZ(o.cz) + (lot ? (lot.d - 1) / 2 : 0) + (hash(o.cx, o.cz, 22) - 0.5) * 2 * j;
    if (DUAS.has(o.type)) {
      const [, [bx, bz]] = cellsOf(o);
      r.x += (bx - o.cx) / 2;
      r.z += (bz - o.cz) / 2;
    }
    if (r.size0) r.box = o.rot % 2 ? { rx: r.size0.rz, rz: r.size0.rx, top: r.size0.top } : r.size0;
    r.y = world.topY(o.cx, o.cz);
    if (isTree(r.model)) {
      r.yaw = (hash(o.cx, o.cz, 23) - 0.5) * 0.9; // gira pouco: a copa tem um lado bom de cada quadrante
      r.size = 0.9 + hash(o.cx, o.cz, 24) * 0.22;
    } else if (natural) {
      r.yaw = hash(o.cx, o.cz, 23) * Math.PI * 2;
      r.size = 0.9 + hash(o.cx, o.cz, 24) * 0.2;
    } else {
      r.yaw = ehCerca(o.type) ? desenhoCerca(world, o).rot * Math.PI / 2 : yawOf(o);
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
    if (!r.node && r.slot < 0 && r.far < 0 && r.high < 0 && r.shade < 0) return; // longe: será escrito quando voltar
    compose(r);
    if (r.node) {
      r.node.position.copy(pos);
      r.node.quaternion.copy(quat);
      r.node.scale.copy(scl);
      return;
    }
    for (const { slot, mesh, tint } of r.batch.lots) {
      const i = r[slot];
      if (i < 0) continue;
      mesh.setMatrixAt(i, mat);
      mesh.instanceMatrix.needsUpdate = true;
      if (!tint) continue;
      // mais amarelada ou mais azulada, mais clara ou mais escura
      const a = (hash(r.obj.cx, r.obj.cz, 25) - 0.5) * tint, l = 1 + (hash(r.obj.cx, r.obj.cz, 26) - 0.5) * 0.16 * tint;
      if (r.dorme) mesh.setColorAt(i, hue.setRGB(1.35 * l, 1.02 * l, 0.55 * l));
      else mesh.setColorAt(i, hue.setRGB(l * (1 + 0.26 * a), l * (1 + 0.04 * a), l * (1 - 0.3 * a)));
      mesh.instanceColor.needsUpdate = true;
    }
  }

  let fruitDirty = false, fruitYaw = 0, frutaLeve = false; // giro da câmera em que as frutas foram escritas; se são as leves
  const sideOn = [true, true, true, true];
  /** Lados da copa que a câmera vê. O de trás fica atrás das folhas: não gasta desenho. */
  function sidesOf(r) {
    for (let s = 0; s < 4; s++) sideOn[s] = Math.cos(r.yaw + s * Math.PI / 2 - fruitYaw) > -0.4;
    return sideOn;
  }
  function writeFruits() {
    fruitDirty = false;
    const hung = (r) => (isTree(r.model) && r.vis ? clamp(r.obj.fruit || 0, 0, 3) : 0);
    const lotFor = (r) => { // de longe e do alto, a fruta também tem versão leve
      const b = getBatch(FRUITS[r.model][0]);
      if (frutaLeve) highLot(b);
      return frutaLeve ? b.high : b.lots[0];
    };
    const count = new Map(); // lote → quantas à vista
    for (const r of recs.values()) {
      const n = hung(r);
      if (n) count.set(lotFor(r), (count.get(lotFor(r)) ?? 0) + n * sidesOf(r).filter(Boolean).length);
    }
    for (const [id] of Object.values(FRUITS)) for (const lot of batches.get(id)?.lots ?? []) if (!count.has(lot)) setCount(lot, 0);
    for (const [lot, n] of count) { reserve(lot, n); count.set(lot, 0); }
    for (const r of recs.values()) {
      const n = hung(r);
      if (!n) continue;
      const lot = lotFor(r);
      let k = count.get(lot);
      if (!fruitSpots[r.batch.name]) findFruitSpots(r.batch.name, r.model);
      compose(r);
      sidesOf(r).forEach((on, side) => {
        for (let f = 0; on && f < n; f++) {
          const p = fruitSpots[r.batch.name][side][f];
          lot.mesh.setMatrixAt(k++, fruitMat.makeTranslation(p.x, p.y, p.z).premultiply(mat));
        }
      });
      count.set(lot, k);
    }
    for (const [lot, n] of count) { setCount(lot, n); lot.mesh.instanceMatrix.needsUpdate = true; }
  }

  // ---------- quem tapa o jogador ----------
  const tall = [];              // construções e plantas altas à vista (refeita em sweep; quem sai da ilha sai dela na hora)
  let mexeu = false;            // algo entrou ou mudou de lugar: varrer de novo no próximo quadro
  let hole = 0;                 // raio da abertura agora (m): cresce só quando algo tapa o jogador de verdade
  /** A linha do ponto (x, y, z) até a câmera passa por dentro de `r`? Construção é uma caixa; planta, a copa. */
  function covers(r, x, y, z, eyePos) {
    if (!r.node && !r.batch) return false; // já saiu da ilha
    const build = !!r.node, box = build ? r.box : r.batch.box, top = box.top * r.size, low = build ? 0 : top * 0.3;
    const rx = build ? box.rx - 0.3 : box.rx * r.size * 0.8, rz = build ? box.rz - 0.3 : rx; // o beiral não conta
    let a = 0.02, b = 1; // trecho da linha que está dentro da caixa
    for (const [p, q, lo, hi] of [[x, eyePos.x, r.x - rx, r.x + rx], [y, eyePos.y, r.y + low, r.y + top], [z, eyePos.z, r.z - rz, r.z + rz]]) {
      const d = q - p;
      if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
      a = Math.max(a, Math.min((lo - p) / d, (hi - p) / d));
      b = Math.min(b, Math.max((lo - p) / d, (hi - p) / d));
    }
    return a < b;
  }
  function hidden(p, eyePos, side) {
    const yaw = ctx.cam?.yaw ?? 0, sx = Math.cos(yaw) * side, sz = -Math.sin(yaw) * side;
    return tall.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < 14
      && [[0, 1.15], [0, 0.35], [1, 0.8], [-1, 0.8]].some(([k, y]) => covers(r, p.x + sx * k, p.y + y, p.z + sz * k, eyePos)));
  }

  // ---------- quem aparece ----------
  const seen = new THREE.Vector3();
  let atX = 0, atZ = 0, lampFar = FAR + 2, reach = FAR_B, reachLow = FAR_S; // até onde vão as luzes do chão, tudo e as coisas baixinhas (m)
  let wide = false;                // vista de edição: a sombra fica guardada (main.js), então todos fazem sombra, à vista ou não
  let warm = false, known = false; // jogador na última varredura (antes da primeira, tudo visível)
  const eye = new Float64Array(16), last = new Float64Array(16); // câmera agora e na última varredura
  let tanX = 1, tanY = 1, sun = null;
  const sunDir = new THREE.Vector3(0, 1, 0), sunRight = new THREE.Vector3(), sunUp = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), lastSun = new THREE.Vector3();

  // Uma caixa está fora da tela quando os 8 cantos passam do mesmo lado dela. A conta é a mesma do shader, com a curva do mundo.
  let sides = 0; // bits dos lados que TODOS os cantos passaram
  function corner(x, y, z) {
    const d = -(eye[2] * x + eye[6] * y + eye[10] * z + eye[14]), bend = Math.max(0, d - focusUniform.value);
    const vx = eye[0] * x + eye[4] * y + eye[8] * z + eye[12], vy = eye[1] * x + eye[5] * y + eye[9] * z + eye[13] - curveUniform.value * bend * bend;
    sides &= (vx < -tanX * d ? 1 : 0) | (vx > tanX * d ? 2 : 0) | (vy < -tanY * d ? 4 : 0) | (vy > tanY * d ? 8 : 0) | (d < 0 ? 16 : 0) | (d > reach ? 32 : 0);
  }
  /** (rx, rz) = meia largura no chão, top = altura; (dx, dz) = quanto o topo anda para o lado (a sombra dele no chão). */
  function onScreen(x, y, z, rx, rz, top, dx = 0, dz = 0) {
    sides = 63;
    for (let i = 0; i < 4 && sides; i++) {
      const cx = x + (i & 1 ? rx : -rx), cz = z + (i & 2 ? rz : -rz);
      corner(cx, y - 0.3, cz);
      corner(cx + dx, y + top, cz + dz);
    }
    return !sides;
  }
  const sizeAt = (r, k) => r.batch ? r.batch.box[k] * r.size + MARGIN : r.box[k] + MARGIN;
  const depth = (r) => -(eye[2] * r.x + eye[6] * r.y + eye[10] * r.z + eye[14]);
  const inView = (r) => (r.box || r.batch.box.top > 1.5 || depth(r) < reachLow) && onScreen(r.x, r.y, r.z, sizeAt(r, 'rx'), sizeAt(r, 'rz'), sizeAt(r, 'top'));
  /** Faz sombra que aparece? Precisa caber no quadro da luz e cair (ou bater no próprio objeto) dentro da tela. */
  function shades(r, on) {
    if (!sun || wide) return true;
    const { target, shadow: { camera: c } } = sun, rx = sizeAt(r, 'rx'), rz = sizeAt(r, 'rz'), top = sizeAt(r, 'top');
    const x = r.x - target.position.x, y = r.y + top / 2 - target.position.y, z = r.z - target.position.z, R = Math.hypot(rx, rz, top / 2);
    if (Math.abs(x * sunRight.x + y * sunRight.y + z * sunRight.z) > c.right + R || Math.abs(x * sunUp.x + y * sunUp.y + z * sunUp.z) > c.top + R) return false;
    return on || onScreen(r.x, r.y, r.z, rx, rz, 0, -sunDir.x / sunDir.y * top, -sunDir.z / sunDir.y * top);
  }
  /** Põe ou tira um registro de um lote; a lista fica sempre compacta (o último ocupa a vaga). */
  function put(lot, r, on) {
    const k = lot.slot;
    if (on === r[k] >= 0) return false;
    if (on) {
      reserve(lot, lot.recs.length + 1);
      r[k] = lot.recs.length;
      lot.recs.push(r);
    } else {
      const end = lot.recs.pop();
      if (end !== r) {
        lot.recs[r[k]] = end;
        end[k] = r[k];
        write(end);
      }
      r[k] = -1;
    }
    setCount(lot, lot.recs.length);
    return on;
  }
  /** `on` = aparece na tela; `shade` = a sombra dele aparece. A distância escolhe a versão (r.level). */
  function show(r, on, shade) {
    r.vis = on;
    if (on && known) {
      const d = depth(r), passos = r.node ? OBRA : LIGHT;
      while (r.level < passos.length && d > passos[r.level].d + SLACK) r.level++;
      while (r.level > 0 && d < passos[r.level - 1].d - SLACK) r.level--;
      if (r.level === ALTO && r.batch) highLot(r.batch);
    }
    if (r.node) {
      const [body, ...rest] = r.node.children;
      r.node.visible = on || shade;
      body.geometry = litGeo(r.model).userData.leves[r.level];
      body.layers.set(on ? 0 : SHADE);
      body.castShadow = shade;
      for (const p of rest) p.visible = on;
      return;
    }
    let fresh = false;
    const mine = r.level === ALTO ? 'high' : r.level && r.batch.longe ? 'far' : 'slot';
    for (const lot of r.batch.lots) fresh = put(lot, r, lot.slot === 'shade' ? shade : on && lot.slot === mine) || fresh;
    if (fresh) write(r);
  }
  function sweep() {
    tall.length = 0;
    for (const r of recs.values()) {
      const on = inView(r), was = r.vis;
      show(r, on, shades(r, on));
      if (on && (r.batch ? r.batch.box.top : r.box.top) > 1.2) tall.push(r);
      if (on !== was && isTree(r.model)) fruitDirty = true;
    }
    writeHalos();
  }
  /** Varre de novo quando a câmera ou o sol andam o bastante. */
  function look(c) {
    if (!sun) {
      sun = scene.children.find((o) => o.isDirectionalLight && o.castShadow) ?? null; // sky.js nasce depois
      sun?.shadow.camera.layers.enable(SHADE);
    }
    if (!warm) { warm = true; return; } // o primeiro quadro, ainda atrás da tela de carregar, desenha tudo: nada engasga ao aparecer depois
    let far = !known || mexeu;
    eye.set(c.matrixWorldInverse.elements);
    for (let i = 0; i < 12; i++) far ||= Math.abs(eye[i] - last[i]) > 0.01;
    for (let i = 12; i < 15; i++) far ||= Math.abs(eye[i] - last[i]) > STEP;
    const { elements: e } = c.projectionMatrix;
    far ||= Math.abs(tanX * e[0] - 1) > 0.005 || Math.abs(tanY * e[5] - 1) > 0.005;
    if (sun) far ||= seen.copy(sun.position).sub(sun.target.position).normalize().distanceTo(sunDir) > 0.03 || lastSun.distanceTo(sun.target.position) > STEP;
    if (!far) return;
    known = true;
    mexeu = false;
    last.set(eye);
    tanX = 1 / e[0];
    tanY = 1 / e[5];
    if (sun) {
      sunDir.copy(sun.position).sub(sun.target.position).normalize();
      sunRight.crossVectors(UP, sunDir).normalize();
      sunUp.crossVectors(sunDir, sunRight);
      lastSun.copy(sun.target.position);
    }
    sweep();
  }

  function build(r) {
    const node = r.node = new THREE.Group();
    node.name = r.model;
    const geo = litGeo(r.model);
    const body = new THREE.Mesh(geo, glow);
    body.castShadow = body.receiveShadow = true;
    body.frustumCulled = false; // quem corta é sweep(), com a curva do mundo
    body.onBeforeShadow = () => body.geometry.setDrawRange(0, body.geometry.userData.sombra);
    body.onAfterShadow = () => body.geometry.setDrawRange(0, Infinity);
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox;
    r.size0 = r.box = { rx: Math.max(-min.x, max.x), rz: Math.max(-min.z, max.z), top: max.y }; // place() gira
    node.add(body);
    if (r.junto) {
      const m = obraGeo(r.junto) && new THREE.Mesh(obraGeo(r.junto), glow);
      if (m) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; node.add(m); }
    }
    const placa = r.obj.obra && litGeos.get(r.junto || r.model)?.userData.placa;
    if (placa) { const f = faceDaPlaca(r.obj); f.position.set(...placa); node.add(f); }
    const { door, water: wet, vortice } = r.model.startsWith('obra|') ? {} : assets.make(r.model).userData.parts;
    for (const p of [door, wet, vortice]) {
      if (!p) continue;
      node.add(p); // porta, água e vórtice são filhos diretos da raiz do modelo, com o pivô na posição local
      p.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = m.frustumCulled = false;
        m.receiveShadow = true;
        if (p === door) m.material = still; // também abre o furinho
        if (p === wet) m.material = water;
        if (p === vortice) m.material = swirl;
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
    r.model = modelo(r.obj);
    r.junto = junto(r.obj);
    r.dorme = dorme(r.obj);
    r.cortado = r.obj.corte !== undefined;
    if (!temModelo(r.model) || (r.model.startsWith('obra|') && !obraGeo(r.model))) {
      console.warn('Modelo ausente:', r.model);
      return false;
    }
    r.def = isBuilding(r.obj.type) ? BUILDINGS[r.obj.type] : null;
    r.halo = r.model === 'lamp' || r.model === 'pier_ponta' || (!!r.def?.acao && !r.obj.obra); // obra não acende
    if (r.def) build(r);
    else {
      const looks = LOOKS[r.model];
      r.batch = getBatch(looks ? looks[Math.floor(hash(r.obj.cx, r.obj.cz, 27) * looks.length)] : r.model);
    }
    place(r);
    const on = !known || inView(r);
    show(r, on, !known || shades(r, on));
    write(r);
    if (r.halo) halos.push(r);
    return true;
  }
  function detach(r) {
    const i = tall.indexOf(r);
    if (i >= 0) tall.splice(i, 1);
    if (r.node) {
      group.remove(r.node);
      for (const d of doors) if (d.obj.id === r.obj.id) doors.delete(d);
      r.node = null;
    } else if (r.batch) {
      show(r, false, false);
      r.batch = null;
    }
    if (r.halo) halos.splice(halos.indexOf(r), 1);
  }

  function add(obj, pop) {
    if (recs.has(obj.id)) return;
    const r = { obj, model: '', def: null, halo: false, vis: false, node: null, batch: null, box: null, size0: null, level: 0, slot: -1, far: -1, high: -1, shade: -1, x: 0, y: 0, z: 0, yaw: 0, size: 1, pop: pop ? POP : 0, shake: 0 };
    if (!attach(r)) return;
    recs.set(obj.id, r);
    mexeu = true;
    if (pop) active.add(r);
    if (r.halo) writeHalos();
    if (isTree(r.model)) fruitDirty = true;
  }
  function remove(obj) {
    const r = recs.get(obj.id);
    if (!r) return;
    const lit = r.halo;
    detach(r);
    recs.delete(obj.id);
    active.delete(r);
    if (lit) writeHalos();
    if (isTree(r.model)) fruitDirty = true;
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
  /** Chão logo em frente à porta, qualquer que seja o lado dela. */
  function porch(obj) {
    const { cx, cz } = doorOf(obj), [dx, dz] = frontOf(obj);
    return { x: cellX(cx) + dx * 0.1, z: cellZ(cz) + dz * 0.1 };
  }
  function haloAt(r) {
    const def = r.def;
    return {
      x: r.x, y: r.y, z: r.z,
      ...(def && porch(r.obj)),
      s: r.model === 'pier_ponta' ? 0.95 : !def ? 1.9 : def.w > 5 ? 2.1 : def.w > 4 ? 1.5 : 1.3,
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
      if (known && Math.hypot(r.x - atX, r.z - atZ) > lampFar) continue; // sem névoa: longe, brilharia demais
      const { x, z, s } = haloAt(r);
      if (known && !onScreen(x, r.y, z, s + MARGIN, s + MARGIN, 0.1)) continue;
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
  /** Cercas em volta de uma célula que mudou: trocam de desenho, sem pulinho. */
  function emenda(cx, cz) {
    for (const v of vizinhasCerca(world, cx, cz)) {
      const r = recs.get(v.id);
      if (!r) continue;
      if (modelo(v) !== r.model) { remove(v); add(v, false); } else { place(r); write(r); }
    }
  }
  events.on('object:add', ({ obj }) => { add(obj, true); emenda(obj.cx, obj.cz); });
  events.on('object:remove', ({ obj }) => { remove(obj); emenda(obj.cx, obj.cz); });
  events.on('object:move', ({ from }) => { if (from) emenda(from.cx, from.cz); }); // a célula nova já veio em add ou change
  events.on('object:change', ({ obj }) => {
    const r = recs.get(obj.id);
    if (!r) { add(obj, true); return; }
    r.obj = obj;
    if (modelo(obj) !== r.model || junto(obj) !== r.junto || dorme(obj) !== r.dorme) {
      if (obj.corte !== undefined && !r.cortado && r.batch) derruba(r);
      // cresceu: troca de modelo com pulinho
      remove(obj);
      add(obj, true);
    } else {
      place(r); // mudou de lugar ou de lado (modo edição): pode ter entrado ou saído da tela
      mexeu = true;
      const on = !known || inView(r);
      show(r, on, !known || shades(r, on));
      write(r);
      if (r.halo) writeHalos();
    }
    emenda(obj.cx, obj.cz);
    fruitDirty = true;
  });
  events.on('terrain', () => {
    for (const r of recs.values()) {
      const y = world.topY(r.obj.cx, r.obj.cz);
      if (y === r.y) continue;
      r.y = y;
      write(r);
      if (r.halo) writeHalos();
      if (isTree(r.model)) fruitDirty = true;
    }
  });

  // ---------- história: golpes, árvore que tomba, obra pronta, píer e o que muda com o dia ----------
  const efeitos = ctx.historia.ativa ? criaEfeitos(ctx, group) : null;
  const inaugura = efeitos ? createInaugura(ctx) : null; // a câmera mostra a obra pronta
  const puff = (...a) => ctx.terrain?.puff?.(...a);
  /** Caiu no último golpe: a que estava em pé tomba, e o toco já está no lugar. */
  function derruba(r) {
    compose(r);
    if (LEAF[r.model]) efeitos?.tomba(r.batch.lots[0].geo, r.batch.lots[0].mat, mat, { x: r.x, z: r.z, top: r.batch.box.top * r.size, folha: LEAF[r.model] });
    else puff(r.x, r.y + 0.35, r.z, LASCA.pedra[0], 9, { spread: 0.4, up: 2 });
  }
  /** Peças do píer: uma por célula de ponte atrás de um porto pronto, a da ponta com o lampião. */
  function pier() {
    const quer = new Map();
    const { obj: porto, pier: cells = [] } = world.cais() ?? {};
    cells.forEach(([cx, cz], i) => quer.set(`${PIER}${cx},${cz}`, { id: `${PIER}${cx},${cz}`, type: i === cells.length - 1 ? 'pier_ponta' : 'pier', cx, cz, rot: porto.rot }));
    for (const r of [...recs.values()]) if (String(r.obj.id).startsWith(PIER)) { const q = quer.get(r.obj.id); if (!q || q.type !== r.obj.type || q.rot !== r.obj.rot) remove(r.obj); }
    for (const o of quer.values()) add(o, true);
  }
  /** Refaz o desenho de quem passar no teste, se mudou (o dia ou a estação virou, a plaquinha abriu). */
  function confere(teste) {
    for (const r of [...recs.values()]) {
      if (!teste(r.obj) || (modelo(r.obj) === r.model && dorme(r.obj) === r.dorme)) continue;
      remove(r.obj);
      add(r.obj, true);
    }
  }
  /** Lascas miúdas do golpe: saltam de onde a lâmina bateu, para o lado de quem bate, e caem depressa. */
  const lascas = [];
  let mLascas = null;
  function solta(x, y, z, dx, dz, cores) {
    if (!mLascas) {
      const g = new THREE.BoxGeometry(0.05, 0.016, 0.03);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      mLascas = new THREE.InstancedMesh(g, curve(new THREE.MeshLambertMaterial({ vertexColors: true })), 14);
      mLascas.frustumCulled = false;
      for (let i = 0; i < 14; i++) lascas.push({ t: 9, p: new THREE.Vector3(), v: new THREE.Vector3(), chao: 0, a: 0 });
      group.add(mLascas);
    }
    let falta = 7;
    lascas.forEach((l, i) => {
      if (!falta || l.t < 0.45) return;
      falta--;
      const lado = Math.random() * 1.6 - 0.8, f = 0.5 + Math.random() * 0.6;
      Object.assign(l, { t: 0, chao: world.groundY(x, z) + 0.02, a: Math.random() * 6 });
      l.p.set(x, y, z);
      l.v.set(dx * f - dz * lado, 0.9 + Math.random() * 0.9, dz * f + dx * lado);
      mLascas.setColorAt(i, hue.set(cores[falta % 3 ? 0 : 1]));
    });
    mLascas.instanceColor.needsUpdate = true;
    mLascas.visible = true;
  }
  function voa(dt) {
    if (!mLascas?.visible) return;
    let viva = false;
    lascas.forEach((l, i) => {
      l.t += dt;
      l.v.y -= 9 * dt;
      l.p.addScaledVector(l.v, dt);
      if (l.p.y < l.chao) { l.p.y = l.chao; l.v.set(0, 0, 0); }
      viva ||= l.t < 0.55;
      const k = Math.max(0, Math.min(1, (0.55 - l.t) / 0.15));
      mLascas.setMatrixAt(i, mat.compose(l.p, quat.setFromEuler(eul.set(l.a + l.t * 9, l.a * 2, l.t * 7)), scl.setScalar(k)));
    });
    mLascas.instanceMatrix.needsUpdate = true;
    mLascas.visible = viva;
  }
  // Torrão na lâmina da pá: ao cavar, sai do buraco e voa; ao erguer, vem cheio e cai na célula da frente.
  const ponta = new THREE.Vector3(), alvo = new THREE.Vector3(), TERRA = ['#8a5a38', '#b98a5a'];
  let torrao = null, cavou = false;
  function terraNaPa() {
    const { player } = ctx, acao = player?.rig.playing, vai = ctx.mode === 'fora' && (acao === 'dig' || acao === 'build') && player.toolTip(ponta);
    if (!vai) { if (torrao) torrao.visible = false; cavou = false; return; }
    const t = player.rig.clock;
    if (!torrao) {
      const bolas = [[0, 0, 0, 0.075, 0], [0.055, -0.012, 0.02, 0.05, 1], [-0.05, -0.012, -0.012, 0.052, 1], [0.008, 0.035, -0.03, 0.045, 0]].map(([x, y, z, raio, c]) => {
        const g = new THREE.SphereGeometry(raio, 9, 6).scale(1, 0.72, 1).translate(x, y, z), cor = new THREE.Color(TERRA[c]);
        g.deleteAttribute('uv');
        g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => cor.toArray()).flat(), 3));
        return g;
      });
      torrao = new THREE.Mesh(mergeGeometries(bolas), still);
      torrao.frustumCulled = false;
      group.add(torrao);
    }
    const { x, z } = player.pos, dx = x - ponta.x, dz = z - ponta.z, d = Math.hypot(dx, dz) || 1;
    ponta.x += dx / d * 0.07; ponta.z += dz / d * 0.07; ponta.y += 0.045; // no meio da lâmina
    let k = 0;
    if (acao === 'dig') {
      if (t >= 0.2 && !cavou) { cavou = true; solta(ponta.x, ponta.y, ponta.z, dx / d, dz / d, TERRA); }
      k = clamp((t - 0.2) / 0.05, 0, 1) * clamp((0.47 - t) / 0.08, 0, 1);
    } else {
      k = clamp((t - 0.04) / 0.06, 0, 1) * clamp((0.36 - t) / 0.06, 0, 1);
      if (t > 0.2) { // solta da lâmina e cai no lugar do bloco
        const [cx, cz] = player.frontCell(), q = Math.min(1, (t - 0.2) / 0.14);
        ponta.lerp(alvo.set(cellX(cx), world.topY(cx, cz) + 0.05, cellZ(cz)), q);
        ponta.y += 0.12 * Math.sin(q * Math.PI);
      }
    }
    torrao.visible = k > 0.01;
    torrao.position.copy(ponta);
    torrao.scale.setScalar(Math.max(0.01, k));
  }
  if (ctx.historia.ativa) {
    events.on('golpe', ({ obj, material = 'madeira' }) => {
      const r = recs.get(obj?.id);
      if (!r) return;
      r.shake = SHAKE;
      active.add(r);
      const p = ctx.player?.pos, dx = (p?.x ?? r.x) - r.x, dz = (p?.z ?? r.z + 1) - r.z, d = Math.hypot(dx, dz) || 1, [a, b] = LASCA[material] ?? LASCA.madeira;
      let x = r.x + dx / d * 0.2, z = r.z + dz / d * 0.2, y = r.y + (material === 'pedra' ? 0.3 : 0.45);
      if (ctx.player?.toolTip?.(ponta) && Math.hypot(ponta.x - r.x, ponta.z - r.z) < 0.7) { x = ponta.x; y = Math.max(r.y + 0.05, ponta.y); z = ponta.z; } // o fio da lâmina
      solta(x, y, z, dx / d, dz / d, [a, b]);
      if (LEAF[r.model]) puff(r.x, r.y + 1.3 * r.size, r.z + 0.2, LEAF[r.model], 5, { spread: 0.5, up: 0.4, gravity: 2.2, life: 0.95, size: 0.45 });
    });
    events.on('colheita', ({ obj }) => puff(cellX(obj.cx), world.topY(obj.cx, obj.cz) + 0.3, cellZ(obj.cz), '#7cc65a', 5, { spread: 0.15, up: 1.6 }));
    events.on('obra', ({ obj, fase: f }) => {
      const r = recs.get(obj.id), { cx, cz } = doorOf(obj), [fx, fz] = frontOf(obj), x = cellX(cx), z = cellZ(cz), y = world.topY(cx, cz);
      if (f === 'pronta') { pier(); efeitos.festa(still, { x: x - fx * 0.35, y, z: z - fz * 0.35, fx, fz, topo: r?.box?.top ?? 3 }); inaugura.mostra(obj, r?.box?.top ?? 3); }
      else if (f === 'material') puff(x - fx * 0.9, y + 0.3, z - fz * 0.9, '#d9c39a', 6, { spread: 0.5, up: 0.9 });
    });
    for (const n of ['terrain', 'object:remove', 'object:move', 'object:change']) events.on(n, ({ obj }) => { if (!obj || obj.type === 'porto') pier(); });
    events.on('day', () => confere((o) => o.corte !== undefined || o.type === 'horta'));
    events.on('estacao', () => confere((o) => o.type === 'horta'));
    events.on('abriu', () => confere((o) => o.type === 'placa_ilha'));
  }
  let brilho = 0, estrela = null;
  /** De vez em quando, uma planta pronta para colher dá uma piscadinha: uma estrelinha cresce e some em cima dela. */
  function brilha(dt) {
    brilho -= dt;
    if (estrela?.visible) {
      const t = 1 - Math.max(0, brilho - 0.6) / 0.6;
      estrela.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * t)));
      estrela.position.y += dt * 0.12;
      if (t >= 1) estrela.visible = false;
    }
    if (brilho > 0) return;
    brilho = 1.2;
    const prontas = [...recs.values()].filter((r) => r.vis && r.obj.type === 'horta' && !r.dorme && r.model.endsWith('_3'));
    const r = prontas[Math.floor(Math.random() * prontas.length)];
    if (!r) return;
    if (!estrela) {
      const raio = (x, y) => new THREE.OctahedronGeometry(1, 0).scale(x, y, 0.012);
      estrela = new THREE.Mesh(mergeGeometries([raio(0.02, 0.1), raio(0.1, 0.02)]), curve(new THREE.MeshBasicMaterial({ color: '#fff6c4' })));
      estrela.frustumCulled = false;
      group.add(estrela);
    }
    estrela.position.set(r.x + 0.12, r.y + r.batch.box.top + 0.04, r.z + 0.1);
    estrela.scale.setScalar(0.001);
    estrela.visible = true;
  }

  for (const o of world.objects) add(o, false);
  if (ctx.historia.ativa) pier();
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
      terraNaPa();
      voa(dt);
      if (efeitos) { efeitos.update(dt); inaugura.update(dt); brilha(dt); }
      const free = ctx.cam?.solta ?? null, high = ctx.cam?.emEdicao > 0; // menu e edição: a câmera não está no jogador
      const p = ctx.mode === 'dentro' ? null : free ?? ctx.player?.pos; // dentro de casa a posição é a da sala
      const c = ctx.camera;
      c.updateMatrixWorld();
      if (wide !== high) { wide = high; known = false; } // troca de vista: varre de novo
      reach = high ? 1e3 : FAR_B;
      reachLow = high ? 1e3 : FAR_S;
      lampFar = high ? 1e3 : FAR + 2;
      if (p) {
        atX = p.x;
        atZ = p.z;
        look(c);
        // frutas: refaz a cada 20° de giro; a folga de sidesOf esconde a troca
        const yaw = ctx.cam?.yaw ?? 0;
        if (Math.abs(Math.atan2(Math.sin(yaw - fruitYaw), Math.cos(yaw - fruitYaw))) > 0.35) { fruitYaw = yaw; fruitDirty = true; }
        const longe = high || c.position.distanceTo(p) > FRUTA_LEVE + (frutaLeve ? -SLACK : SLACK);
        if (longe !== frutaLeve) { frutaLeve = longe; fruitDirty = true; }
        const e = c.matrixWorldInverse.elements; // a coluna do Y do mundo dá a inclinação
        uTilt.value.set(e[5], e[6]);
        // numa cena, o que tem de aparecer é a fachada, não o jogador atrás dela
        const fachada = inaugura?.ponto, ve = fachada ?? p, emCena = ctx.cam?.emCena && !ctx.abertura?.deve;
        seen.set(ve.x, ve.y + 0.6, ve.z).applyMatrix4(c.matrixWorldInverse);
        const talk = ctx.player?.locked, open = !free && ctx.player && (fachada || !emCena) && hidden(ve, c.position, talk ? 1 : 0.2);
        hole = open ? damp(hole, talk ? 2.1 : 1.35, 9, dt) : damp(hole, 0, 7, dt);
        uSeen.value.set(seen.x, seen.y, seen.z, hole < 0.05 ? 0 : hole);
      }
      for (const r of active) {
        r.pop = Math.max(0, r.pop - dt);
        r.shake = Math.max(0, r.shake - dt);
        write(r);
        if (isTree(r.model)) fruitDirty = true;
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
