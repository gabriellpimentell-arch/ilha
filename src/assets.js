// Carrega os GLB (embutidos no pacote) e entrega cópias leves dos modelos.
import { Group, Matrix4 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';
import { toon } from './material.js';
import { faceMaterial } from './face.js';

// O último vence quando o nome se repete. Os opcionais ainda estão sendo feitos: sem o arquivo em assets/, o jogo abre sem eles.
const ARQUIVOS = ['personagens', 'objetos', 'moveis', 'bichos', 'lojas', 'flora', 'praca', 'barracas', 'deserto', 'historia', 'oficina', 'guarda_roupa'];
const OPCIONAIS = new Set(['guarda_roupa']);

// Nomes repetidos: o Blender gera "head.001" e o Three "head_1"; cortamos os dois sufixos.
const clean = (o) => (o.userData.name ?? o.name).replace(/_\d+$/, '').replace(/\.?\d{3}$/, '');
/** O modelo (nó raiz) fica com o nome exato do GLB, até com número no fim (horta_tomate_1): só sai o ".001" do Blender. */
const modelName = (o) => (o.userData.name ?? o.name).replace(/\.\d{3}$/, '');

const CRITTERS = new Set(['pato', 'borboleta', 'borboleta_azul', 'caranguejo', 'passarinho', 'joaninha', 'libelula',
  'besouro', 'vagalume', 'sapo', 'caracol', 'abelha']);
const NO_SHADOW = new Set(['face', 'legL', 'legR', 'door', 'windows', 'bulb', 'screen']);

/**
 * Bytes de um modelo, ou null se é um dos opcionais e ainda não existe. A montagem embute todo assets/*.glb.
 * É require de propósito: com import(), o esbuild copiaria os bytes um a um como propriedades, e abrir levaria segundos a mais.
 */
function bytesDe(nome) {
  try {
    return require(`../assets/${nome}.glb`);
  } catch (e) {
    if (OPCIONAIS.has(nome)) return null;
    throw e;
  }
}

async function infla(bytes) {
  if (typeof DecompressionStream === 'undefined') return unzlibSync(bytes); // navegador antigo
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}

/** Refaz na memória o GLB que tools/comprime.mjs encolheu (lá está a explicação do formato). Um GLB inteiro passa direto. */
export async function abre(bytes) {
  if (bytes[0] !== 0x78) return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const z = await infla(bytes), nj = new DataView(z.buffer).getUint32(4, true), texto = z.subarray(8, 8 + nj);
  const json = JSON.parse(new TextDecoder().decode(texto)), papel = [];
  for (const m of json.meshes) for (const p of m.primitives) {
    for (const [nome, a] of Object.entries(p.attributes)) papel[a] = nome;
    if (p.indices !== undefined) papel[p.indices] = 'indices';
  }
  const nb = Math.ceil(json.buffers[0].byteLength / 4) * 4, out = new ArrayBuffer(28 + nj + nb), cab = new DataView(out);
  [0x46546c67, 2, out.byteLength, nj, 0x4e4f534a].forEach((v, i) => cab.setUint32(i * 4, v, true));
  new Uint8Array(out, 20, nj).set(texto);
  cab.setUint32(20 + nj, nb, true);
  cab.setUint32(24 + nj, 0x004e4942, true);

  let k = 8 + nj;
  /** Lê c pontos de n inteiros: cada um é a diferença para o anterior, em 3 planos de bytes. */
  const inteiros = (c, n) => {
    const a = new Int32Array(c * n);
    for (let j = 0; j < n; j++, k += c * 3) {
      for (let i = 0, v = 0; i < c; i++) {
        const q = z[k + i] | (z[k + c + i] << 8) | (z[k + 2 * c + i] << 16);
        a[i * n + j] = v += (q >>> 1) ^ -(q & 1);
      }
    }
    return a;
  };
  const passo = 2 ** -z[0], m = 2 ** (z[1] - 1) - 1, claro = 2 ** z[2] - 1;
  const linear = Uint16Array.from({ length: claro + 1 }, (_, i) => { // sRGB → linear de 16 bits
    const v = i / claro;
    return Math.round(65535 * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  });
  json.accessors.forEach((A, i) => {
    const V = json.bufferViews[A.bufferView], at = 28 + nj + (V.byteOffset ?? 0), c = A.count;
    if (papel[i] === 'POSITION') {
      const a = inteiros(c, 3), p = new Float32Array(out, at, c * 3);
      for (let j = 0; j < p.length; j++) p[j] = a[j] * passo;
    } else if (papel[i] === 'NORMAL') {
      const a = inteiros(c, 2), p = new Float32Array(out, at, c * 3);
      for (let j = 0, q = 0; j < p.length; j += 3) {
        let x = a[q++] / m, y = a[q++] / m;
        const w = 1 - Math.abs(x) - Math.abs(y);
        if (w < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); }
        const r = 1 / Math.sqrt(x * x + y * y + w * w);
        p[j] = x * r; p[j + 1] = y * r; p[j + 2] = w * r;
      }
    } else if (papel[i] === 'COLOR_0' && A.componentType === 5123 && A.type === 'VEC4') {
      const a = inteiros(c, 4), p = new Uint16Array(out, at, c * 4);
      for (let j = 0; j < p.length; j += 4) {
        const g = a[j];
        p[j] = linear[g + a[j + 1]]; p[j + 1] = linear[g]; p[j + 2] = linear[g + a[j + 2]]; p[j + 3] = linear[a[j + 3]];
      }
    } else if (papel[i] === 'indices') {
      new (A.componentType === 5125 ? Uint32Array : Uint16Array)(out, at, c).set(inteiros(c, 1));
    } else {
      new Uint8Array(out, at, V.byteLength).set(z.subarray(k, k += V.byteLength));
    }
  });
  return out;
}

export async function loadAssets() {
  const models = new Map();
  const merged = new Map();
  const loader = new GLTFLoader();
  for (const nome of ARQUIVOS) {
    const bytes = bytesDe(nome);
    if (!bytes) continue;
    const gltf = await loader.parseAsync(await abre(bytes), '');
    for (const root of [...gltf.scene.children]) {
      root.position.set(0, 0, 0);
      root.name = modelName(root);
      let neighbor = false; // tem cabeça e não é criatura nem jogador
      root.traverse((o) => { if (clean(o) === 'head' && root.name !== 'player') neighbor = true; });
      root.traverse((o) => {
        if (o !== root) o.name = clean(o);
        if (o.isMesh) {
          o.material = o.name === 'face' ? faceMaterial() : toon; // rosto em sprite (face.js)
          // Peças miúdas não mudam a sombra e custam um desenho extra cada.
          o.castShadow = CRITTERS.has(root.name) ? o.name === 'body'
            : neighbor ? o.name === 'body' || o.name === 'head' // vizinhos: só o volume
              : !NO_SHADOW.has(o.name);
          o.receiveShadow = true;
        }
      });
      models.set(root.name, root);
    }
  }

  const get = (name) => {
    const m = models.get(name);
    if (!m) throw new Error('Modelo não encontrado: ' + name);
    return m;
  };

  return {
    has: (name) => models.has(name),
    make(name) {
      const g = new Group();
      const copy = get(name).clone(true);
      g.name = name;
      g.add(copy);
      const parts = {};
      copy.traverse((o) => { if (o !== copy) parts[o.name] = o; });
      g.userData.parts = parts;
      return g;
    },
    geo(name) {
      if (!merged.has(name)) {
        const root = get(name);
        root.updateMatrixWorld(true);
        const inv = new Matrix4().copy(root.matrixWorld).invert();
        const list = [];
        root.traverse((o) => {
          if (!o.isMesh) return;
          const g = o.geometry.clone();
          g.applyMatrix4(new Matrix4().multiplyMatrices(inv, o.matrixWorld));
          list.push(g);
        });
        merged.set(name, mergeGeometries(list));
      }
      return merged.get(name);
    },
  };
}
