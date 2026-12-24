// Carrega os GLB (embutidos no pacote) e entrega cópias leves dos modelos.
import { Group, Matrix4 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from './material.js';
import { faceMaterial } from './face.js';
import personagens from '../assets/personagens.glb';
import objetos from '../assets/objetos.glb';
import moveis from '../assets/moveis.glb';
import bichos from '../assets/bichos.glb';
import lojas from '../assets/lojas.glb';
import flora from '../assets/flora.glb';
import praca from '../assets/praca.glb';
import barracas from '../assets/barracas.glb';
import deserto from '../assets/deserto.glb';

// Nomes repetidos: o Blender gera "head.001" e o Three "head_1"; cortamos os dois sufixos.
const clean = (o) => (o.userData.name ?? o.name).replace(/_\d+$/, '').replace(/\.?\d{3}$/, '');

const CRITTERS = new Set(['pato', 'borboleta', 'borboleta_azul', 'caranguejo', 'passarinho', 'joaninha', 'libelula',
  'besouro', 'vagalume', 'sapo', 'caracol', 'abelha']);
const NO_SHADOW = new Set(['face', 'legL', 'legR', 'door', 'windows', 'bulb', 'screen']);

export async function loadAssets() {
  const models = new Map();
  const merged = new Map();
  const loader = new GLTFLoader();
  for (const bytes of [personagens, objetos, moveis, bichos, lojas, flora, praca, barracas, deserto]) { // o último vence quando o nome se repete
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const gltf = await loader.parseAsync(buf, '');
    for (const root of [...gltf.scene.children]) {
      root.position.set(0, 0, 0);
      let neighbor = false; // tem cabeça e não é criatura nem jogador
      root.traverse((o) => { if (clean(o) === 'head' && root.name !== 'player') neighbor = true; });
      root.traverse((o) => {
        o.name = clean(o);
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
