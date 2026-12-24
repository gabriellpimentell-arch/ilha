// Interiores das lojas e da prefeitura. Cada sala tem o mesmo formato da casa (interior.js), para o jogador,
// a câmera e a interação não precisarem saber em qual delas estão. O desenho de cada uma está em data/rooms.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUARTER, ROOMS } from './data/rooms.js';
import { addMerged, buildRoom, roomLight, windowPane } from './interior.js';
import { pick } from './core.js';

const RADIUS = 0.28;      // do jogador
const KEEPER_R = 0.26;    // meia largura do dono, que também bloqueia
const FLAT = ['rug', 'doormat', 'sala_tapete'];
const WALL_ROT = { n: 0, o: QUARTER, l: -QUARTER };

export function createRooms(ctx) {
  const rooms = new Map(Object.entries(ROOMS).map(([id, def]) => [id, createRoom(ctx, id, def)]));
  return { list: [...rooms.values()], has: (id) => rooms.has(id), get: (id) => rooms.get(id) };
}

function createRoom(ctx, id, def) {
  const { assets } = ctx;
  const { x: X, z: Z } = def.size;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2b1d1a');
  buildRoom(scene, assets.geo('bed').attributes.color?.itemSize ?? 3, X, Z, def.look);

  // ---------- móveis: tudo parado, em duas malhas (com e sem sombra) ----------
  const dummy = new THREE.Object3D();
  const placed = (geo, x, y, z, rot) => {
    dummy.position.set(x, y, z);
    dummy.rotation.y = rot;
    dummy.updateMatrix();
    return geo.clone().applyMatrix4(dummy.matrix);
  };
  const solid = [], flat = [], panes = [], colliders = [];
  for (const [model, x, z, turns = 0, w, d] of def.props) {
    (FLAT.includes(model) ? flat : solid).push(placed(assets.geo(model), x, 0, z, turns * QUARTER));
    if (w) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  }
  for (const [model, wall, along, y] of def.walls) {
    const at = wall === 'n' ? [along, y, -Z] : [wall === 'o' ? -X : X, y, along];
    flat.push(placed(assets.geo(model), ...at, WALL_ROT[wall]));
    if (model === 'window') panes.push(placed(windowPane(assets.geo(model)), ...at, WALL_ROT[wall]));
  }
  addMerged(scene, [mergeGeometries(solid)], true);
  addMerged(scene, [mergeGeometries(flat)], false);
  const glass = new THREE.MeshBasicMaterial({ color: '#a9e0f5' });
  scene.add(new THREE.Mesh(mergeGeometries(panes), glass));
  const light = roomLight(ctx, scene, X, Z);

  // ---------- quem atende: está sempre no balcão (npc.js) ----------
  let keeper = null;
  function setKeeper(npc) {
    keeper = npc;
    const { x, z } = def.keeper;
    colliders.push({ x0: x - KEEPER_R, x1: x + KEEPER_R, z0: z - KEEPER_R, z1: z + KEEPER_R });
  }

  const interactables = def.spots.map((s, i) => ({
    id: `ponto${i}`, x: s.x, z: s.z, r: 0.6, label: s.label,
    run: s.coleta ? () => ctx.ui.collection({ mayor: false }) : () => ctx.ui.toast(pick(s.say)),
  }));

  return {
    id, scene, size: { x: X, z: Z },
    bounds: { x0: -X + RADIUS, x1: X - RADIUS, z0: -Z + RADIUS, z1: Z - RADIUS },
    colliders,
    spawn: { x: 0, z: Z - 1.0, rot: Math.PI },
    exit: { x: 0, z: Z - 0.33, r: 0.6 },
    interactables,
    keeper: def.keeper, setKeeper,
    get staff() { return keeper; },
    update() { light.update(glass); },
  };
}
