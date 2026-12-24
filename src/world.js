// Mundo da ilha: alturas, pisos, objetos e as regras do terreno.
// Lógica pura, sem THREE nem DOM (roda também nos testes em Node).
import { N, KINDS, LEVEL_H, cellX, cellZ, toCell, idx, inMap } from './core.js';
import { BUILDINGS, isBuilding } from './data/buildings.js';
import { isObra, obraCells } from './data/vila.js';

export const MAX_LEVEL = 3;
const SAND = 1;
const PATH_LIMIT = N * N; // máximo de células visitadas por busca

// Letra do mapa -> [nível, piso]
export const LETTERS = {
  '.': [0, 1],
  a: [1, 1], g: [1, 0], c: [1, 2], k: [1, 3], m: [1, 4], f: [1, 5], s: [1, 6],
  p: [1, 7], t: [1, 8], d: [1, 9], l: [1, 10], r: [1, 11],
  x: [1, 12], o: [1, 13], z: [1, 14], w: [1, 15], y: [1, 16], i: [1, 17], e: [1, 18], b: [1, 19],
  G: [2, 0], C: [2, 2], K: [2, 3], M: [2, 4], F: [2, 5], P: [2, 7],
  H: [3, 0], N: [3, 4],
};

const BLOCKING = new Set([...Object.keys(BUILDINGS), 'tree', 'sapling', 'rock', 'sellbox', 'mailbox', 'lamp',
  'fence', 'bench', 'bush', 'palm', 'pine', 'flowerpot', 'sign', 'fence_white', 'parasol', 'barrel', 'crate', 'vila_canteiro', 'vila_estatua']);
const TYPES = new Set([...BLOCKING, 'sprout', 'shell', 'flower_red', 'flower_yellow', 'flower_blue',
  'flower_pink', 'flower_white', 'flower_purple', 'vila_varal']);

/** Frutas possíveis no campo `fruta` de uma árvore; sem o campo, a árvore é de maçã. */
export const FRUTAS = ['orange', 'pear', 'cherry', 'peach', 'banana'];

const isInt = Number.isInteger;

const okKinds = (t) => {
  for (let i = 0; i < t.length; i++) if (!(parseInt(t[i], 36) < KINDS.length)) return false;
  return true;
};

/** O mundo salvo tem o formato certo? (usado também por save.js) */
export function validWorld(w) {
  return !!w
    && typeof w.heights === 'string' && w.heights.length === N * N && /^[0-3]+$/.test(w.heights)
    && typeof w.kinds === 'string' && w.kinds.length === N * N && okKinds(w.kinds)
    && Array.isArray(w.objects)
    && w.objects.some((o) => o?.type === 'house' && buildingFits(o));
}

const buildingFits = (o) => {
  const { w, d } = BUILDINGS[o.type];
  return isInt(o.cx) && isInt(o.cz) && o.cx >= 1 && o.cz >= 1 && o.cx + w < N && o.cz + d < N - 1;
};

export function createWorld(map, saved, events = { emit() {} }) {
  const heights = new Uint8Array(N * N);
  const kinds = new Uint8Array(N * N);
  const objects = [];
  const byId = new Map();
  const grid = new Array(N * N).fill(null); // objeto que ocupa cada célula
  const buildings = [];                     // { obj, def, door:{cx,cz} }
  const reserved = new Uint8Array(N * N);   // 1 = faixa livre em frente às portas; 2 = guardada para uma melhoria da vila
  let nextId = 1;

  // ---------- consultas ----------
  const h = (cx, cz) => (inMap(cx, cz) ? heights[idx(cx, cz)] : 0);
  const kind = (cx, cz) => (inMap(cx, cz) ? kinds[idx(cx, cz)] : SAND);
  const topY = (cx, cz) => h(cx, cz) * LEVEL_H;
  const groundY = (x, z) => topY(toCell(x), toCell(z));
  const objectAt = (cx, cz) => (inMap(cx, cz) ? grid[idx(cx, cz)] : null);
  const find = (id) => byId.get(id) ?? null;

  function blocked(cx, cz) {
    if (!inMap(cx, cz)) return true;
    const o = grid[idx(cx, cz)];
    if (!o || !BLOCKING.has(o.type)) return false;
    return !(o.type === 'tree' && o.stage === 0); // broto de árvore não bloqueia
  }

  // ---------- passagem ----------
  const free = (cx, cz) => h(cx, cz) > 0 && !blocked(cx, cz);
  const nearLevel = (ax, az, bx, bz) => Math.abs(h(ax, az) - h(bx, bz)) <= 1;

  /** Dá para ir de uma célula para a vizinha (8 direções)? */
  function canStep(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    if (dx === 0 && dz === 0) return true; // nunca prende quem já está na célula
    if (Math.abs(dx) > 1 || Math.abs(dz) > 1) return false;
    if (!free(bx, bz) || !nearLevel(ax, az, bx, bz)) return false;
    if (dx === 0 || dz === 0) return true;
    // Diagonal: as duas laterais precisam estar livres e com degrau baixo dos dois lados.
    for (const [sx, sz] of [[bx, az], [ax, bz]]) {
      if (!free(sx, sz) || !nearLevel(ax, az, sx, sz) || !nearLevel(sx, sz, bx, bz)) return false;
    }
    return true;
  }

  /** Caminho mais curto em 4 direções, incluindo a célula inicial; null se não houver. */
  function path(ax, az, bx, bz, limit = PATH_LIMIT) {
    if (![ax, az, bx, bz].every(isInt) || !inMap(ax, az) || !inMap(bx, bz)) return null;
    const start = idx(ax, az), goal = idx(bx, bz);
    if (start === goal) return [[ax, az]];
    if (!free(bx, bz)) return null;
    const from = new Int16Array(N * N).fill(-1);
    from[start] = start;
    const queue = [start];
    for (let i = 0; i < queue.length && i < limit; i++) {
      const cur = queue[i], cx = cur % N, cz = (cur - cx) / N;
      for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const nx = cx + dx, nz = cz + dz;
        if (!inMap(nx, nz)) continue;
        const k = idx(nx, nz);
        if (from[k] !== -1 || !canStep(cx, cz, nx, nz)) continue;
        from[k] = cur;
        if (k === goal) return trace(from, start, goal);
        queue.push(k);
      }
    }
    return null;
  }

  function trace(from, start, goal) {
    const out = [];
    for (let k = goal; ; k = from[k]) {
      const cx = k % N;
      out.push([cx, (k - cx) / N]);
      if (k === start) return out.reverse();
    }
  }

  // ---------- objetos ----------
  function cellsOf(o) {
    if (!isBuilding(o.type)) return [idx(o.cx, o.cz)];
    const { w, d } = BUILDINGS[o.type], list = [];
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) list.push(idx(o.cx + x, o.cz + z));
    return list;
  }

  /** Põe o objeto na grade, completando os campos. Devolve null se não couber. */
  function insert(data) {
    if (!data || !TYPES.has(data.type) || !isInt(data.cx) || !isInt(data.cz) || !inMap(data.cx, data.cz)) return null;
    if (isBuilding(data.type) && !buildingFits(data)) return null;
    const cells = cellsOf(data);
    if (cells.some((k) => grid[k])) return null;

    if (data.type !== 'tree' || !FRUTAS.includes(data.fruta)) delete data.fruta;
    data.rot = isInt(data.rot) ? ((data.rot % 4) + 4) % 4 : 0;
    if (data.type === 'tree') {
      data.stage = isInt(data.stage) ? Math.min(2, Math.max(0, data.stage)) : 2;
      data.fruit = isInt(data.fruit) ? Math.min(3, Math.max(0, data.fruit)) : 0;
    } else if (data.type.startsWith('flower_')) {
      data.stage = data.stage === 0 ? 0 : 1;
    }
    if (!isInt(data.id) || data.id < 1 || byId.has(data.id)) data.id = nextId;
    nextId = Math.max(nextId, data.id + 1);

    objects.push(data);
    byId.set(data.id, data);
    for (const k of cells) grid[k] = data;
    if (isBuilding(data.type)) addBuilding(data);
    return data;
  }

  function addBuilding(obj) {
    const def = BUILDINGS[obj.type];
    const door = { cx: obj.cx + def.porta, cz: obj.cz + def.d };
    buildings.push({ obj, def, door });
    if (!def.acao) return;
    // As 3 células em frente à porta ficam livres e em terra: ninguém fica preso.
    for (let i = -1; i <= 1; i++) {
      const k = idx(door.cx + i, door.cz);
      reserved[k] = 1;
      if (heights[k] === 0) heights[k] = 1;
    }
  }
  const building = (type) => buildings.find((b) => b.obj.type === type) ?? null;

  function add(obj) {
    const o = insert(obj);
    if (o) events.emit('object:add', { obj: o });
    return o;
  }

  function remove(id) {
    const o = byId.get(id);
    if (!o || isBuilding(o.type) || isObra(o.type)) return false; // construção e melhoria da vila não saem do lugar
    byId.delete(id);
    objects.splice(objects.indexOf(o), 1);
    for (const k of cellsOf(o)) grid[k] = null;
    events.emit('object:remove', { obj: o });
    return true;
  }

  /** Avisa que o objeto mudou (estágio, regado, frutas). */
  function change(obj) {
    if (byId.get(obj?.id) === obj) events.emit('object:change', { obj });
  }

  /** Volta uma célula ao chão original do mapa; avisa se algo mudou. */
  function restore(cx, cz) {
    const [level, floor] = LETTERS[map.rows[cz][cx]], k = idx(cx, cz);
    if (heights[k] === level && kinds[k] === floor) return;
    heights[k] = level;
    kinds[k] = floor;
    events.emit('terrain', { op: 'obra', cx, cz });
  }
  /** Ergue uma peça da vila: tira o que estiver no lugar, refaz o chão e põe. Devolve { obj, saiu: [objetos retirados] }. */
  function erect(place) {
    const saiu = [];
    for (const [cx, cz] of obraCells(place)) {
      const o = objectAt(cx, cz);
      if (o && remove(o.id)) saiu.push(o);
      restore(cx, cz);
    }
    return { obj: add({ ...place }), saiu };
  }

  // ---------- regras do terreno ----------
  const no = (reason) => ({ ok: false, reason });
  const YES = { ok: true, reason: '' };
  const isRing = (cx, cz) => cx <= 0 || cz <= 0 || cx >= N - 1 || cz >= N - 1;
  const isReserved = (cx, cz) => reserved[idx(cx, cz)] > 0;

  /** op: 'raise' | 'lower' | 'floor' (este usa `floor`, índice em KINDS). */
  function canEdit(op, cx, cz, occupied = [], floor = undefined) {
    if (op !== 'raise' && op !== 'lower' && op !== 'floor') return no('Ferramenta errada.');
    if (isRing(cx, cz)) return no('O mar é fundo demais aqui.');
    const o = objectAt(cx, cz);
    if (o && isBuilding(o.type)) return no(o.type === 'house' ? 'A casa está aqui.' : 'Tem uma construção aqui.');
    if (isReserved(cx, cz)) return no(reserved[idx(cx, cz)] === 1 ? 'A frente da porta fica livre.' : 'O prefeito guardou este lugar para a vila.');
    if (o) return no('Tem algo em cima.');
    if (occupied.some((c) => c[0] === cx && c[1] === cz)) return no('Tem alguém aqui.');
    const level = h(cx, cz);
    if (op === 'raise' && level >= MAX_LEVEL) return no('Já está bem alto.');
    if (op === 'lower' && level <= 0) return no('Aqui já é água.');
    if (op === 'floor') {
      if (level <= 0) return no('Não dá para pôr piso na água.');
      if (!isInt(floor) || !KINDS[floor]) return no('Escolha um piso.');
      if (kind(cx, cz) === floor) return no('Já é esse piso.');
    }
    return YES;
  }

  function edit(op, cx, cz, occupied = [], floor = undefined) {
    const r = canEdit(op, cx, cz, occupied, floor);
    if (!r.ok) return r;
    const k = idx(cx, cz);
    if (op === 'floor') kinds[k] = floor;
    else {
      // Água que sobe (ou terra que vira água) fica com fundo de areia.
      if (heights[k] === 0 || (op === 'lower' && heights[k] === 1)) kinds[k] = SAND;
      heights[k] += op === 'raise' ? 1 : -1;
    }
    events.emit('terrain', { op, cx, cz });
    return YES;
  }

  /** Cabe um objeto novo nesta célula? */
  const canPlace = (cx, cz) => inMap(cx, cz) && h(cx, cz) > 0 && !objectAt(cx, cz) && !isReserved(cx, cz);

  const serialize = () => ({
    heights: heights.join(''),
    kinds: Array.from(kinds, (k) => k.toString(36)).join(''), // 1 letra por célula
    objects: objects.map((o) => ({ ...o })),
  });

  // ---------- montagem ----------
  const usesSave = validWorld(saved);
  if (usesSave) {
    for (let i = 0; i < N * N; i++) {
      heights[i] = +saved.heights[i];
      kinds[i] = parseInt(saved.kinds[i], 36);
    }
  } else {
    for (let cz = 0; cz < N; cz++) {
      for (let cx = 0; cx < N; cx++) {
        const letter = LETTERS[map.rows[cz]?.[cx] ?? '.'];
        if (!letter) throw new Error(`Letra desconhecida no mapa: "${map.rows[cz][cx]}" em ${cx},${cz}`);
        heights[idx(cx, cz)] = letter[0];
        kinds[idx(cx, cz)] = letter[1];
      }
    }
  }

  const list = usesSave ? saved.objects : map.objects;
  const homeData = list.find((o) => o?.type === 'house' && buildingFits(o));
  if (!homeData) throw new Error('O mapa precisa de uma casa.');
  const home = insert({ ...homeData });
  const house = {
    cx: home.cx, cz: home.cz, w: BUILDINGS.house.w, d: BUILDINGS.house.d,
    door: { ...buildings[0].door },
  };
  // Construções primeiro (têm prioridade no espaço); depois o resto, menos o que ficou na água ou sobreposto.
  const isOther = (o) => o && o !== homeData && o.type !== 'house';
  for (const o of list) if (isOther(o) && isBuilding(o.type)) insert({ ...o });
  for (const o of list) if (isOther(o) && !isBuilding(o.type) && h(o.cx, o.cz) > 0) insert({ ...o });

  for (const place of map.obras ?? []) for (const [cx, cz] of obraCells(place)) reserved[idx(cx, cz)] ||= 2;

  const spawn = { ...map.spawn, x: cellX(map.spawn.cx), z: cellZ(map.spawn.cz) };

  return {
    heights, kinds, objects, house, buildings, building, spawn, points: map.points ?? {},
    h, kind, topY, groundY, objectAt, blocked, canStep, canEdit, edit, canPlace,
    add, remove, change, find, path, serialize, restore, erect,
  };
}
