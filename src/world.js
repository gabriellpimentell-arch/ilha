// Mundo da ilha: alturas, pisos, objetos e as regras do terreno.
// Lógica pura, sem THREE nem DOM (roda também nos testes em Node).
import { N, LEVEL_H, cellX, cellZ, toCell, idx, inMap } from './core.js';

export const MAX_LEVEL = 3;
const GRASS = 0, SAND = 1, PATH = 2;
const HOUSE_W = 5, HOUSE_D = 4;
const PATH_LIMIT = N * N; // máximo de células visitadas por busca

// Letra do mapa -> [nível, piso]
const LETTERS = {
  '.': [0, SAND], a: [1, SAND], g: [1, GRASS], c: [1, PATH],
  G: [2, GRASS], C: [2, PATH], H: [3, GRASS],
};

const NEXT_KIND = { [GRASS]: PATH, [PATH]: SAND, [SAND]: GRASS };
const BLOCKING = new Set(['house', 'tree', 'sapling', 'rock', 'sellbox', 'mailbox', 'lamp', 'fence', 'bench', 'bush']);
const TYPES = new Set([...BLOCKING, 'sprout', 'flower_red', 'flower_yellow', 'flower_blue', 'shell']);

const isInt = Number.isInteger;

/** O mundo salvo tem o formato certo? (usado também por save.js) */
export function validWorld(w) {
  return !!w
    && typeof w.heights === 'string' && w.heights.length === N * N && /^[0-3]+$/.test(w.heights)
    && typeof w.kinds === 'string' && w.kinds.length === N * N && /^[0-2]+$/.test(w.kinds)
    && Array.isArray(w.objects)
    && w.objects.some((o) => o?.type === 'house' && houseFits(o));
}

const houseFits = (o) => isInt(o.cx) && isInt(o.cz)
  && o.cx >= 1 && o.cz >= 1 && o.cx + HOUSE_W < N && o.cz + HOUSE_D < N - 1;

export function createWorld(map, saved, events = { emit() {} }) {
  const heights = new Uint8Array(N * N);
  const kinds = new Uint8Array(N * N);
  const objects = [];
  const byId = new Map();
  const grid = new Array(N * N).fill(null); // objeto que ocupa cada célula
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
    if (o.type !== 'house') return [idx(o.cx, o.cz)];
    const list = [];
    for (let z = 0; z < HOUSE_D; z++) for (let x = 0; x < HOUSE_W; x++) list.push(idx(o.cx + x, o.cz + z));
    return list;
  }

  /** Põe o objeto na grade, completando os campos. Devolve null se não couber. */
  function insert(data) {
    if (!data || !TYPES.has(data.type) || !isInt(data.cx) || !isInt(data.cz) || !inMap(data.cx, data.cz)) return null;
    if (data.type === 'house' && !houseFits(data)) return null;
    const cells = cellsOf(data);
    if (cells.some((k) => grid[k])) return null;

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
    return data;
  }

  function add(obj) {
    const o = insert(obj);
    if (o) events.emit('object:add', { obj: o });
    return o;
  }

  function remove(id) {
    const o = byId.get(id);
    if (!o) return false;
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

  // ---------- regras do terreno ----------
  const no = (reason) => ({ ok: false, reason });
  const YES = { ok: true, reason: '' };
  const isRing = (cx, cz) => cx <= 0 || cz <= 0 || cx >= N - 1 || cz >= N - 1;
  // As 3 células logo à frente da parede da porta.
  const isReserved = (cx, cz) => cz === house.door.cz && Math.abs(cx - house.door.cx) <= 1;

  function canEdit(op, cx, cz, occupied = []) {
    if (op !== 'raise' && op !== 'lower' && op !== 'path') return no('Ferramenta errada.');
    if (isRing(cx, cz)) return no('O mar é fundo demais aqui.');
    const o = objectAt(cx, cz);
    if (o?.type === 'house') return no('A casa está aqui.');
    if (isReserved(cx, cz)) return no('A frente da porta fica livre.');
    if (o) return no('Tem algo em cima.');
    if (occupied.some((c) => c[0] === cx && c[1] === cz)) return no('Tem alguém aqui.');
    const level = h(cx, cz);
    if (op === 'raise' && level >= MAX_LEVEL) return no('Já está bem alto.');
    if (op === 'lower' && level <= 0) return no('Aqui já é água.');
    if (op === 'path' && level <= 0) return no('Não dá para pôr piso na água.');
    return YES;
  }

  function edit(op, cx, cz, occupied = []) {
    const r = canEdit(op, cx, cz, occupied);
    if (!r.ok) return r;
    const k = idx(cx, cz);
    if (op === 'path') kinds[k] = NEXT_KIND[kinds[k]];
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
    kinds: kinds.join(''),
    objects: objects.map((o) => ({ ...o })),
  });

  // ---------- montagem ----------
  const usesSave = validWorld(saved);
  if (usesSave) {
    for (let i = 0; i < N * N; i++) {
      heights[i] = +saved.heights[i];
      kinds[i] = +saved.kinds[i];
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
  const homeData = list.find((o) => o?.type === 'house' && houseFits(o));
  if (!homeData) throw new Error('O mapa precisa de uma casa.');
  const home = insert({ ...homeData });
  const house = {
    cx: home.cx, cz: home.cz, w: HOUSE_W, d: HOUSE_D,
    door: { cx: home.cx + Math.floor(HOUSE_W / 2), cz: home.cz + HOUSE_D },
  };
  // A frente da porta é sempre terra: é o lugar seguro do jogo.
  for (let i = -1; i <= 1; i++) {
    const k = idx(house.door.cx + i, house.door.cz);
    if (heights[k] === 0) heights[k] = 1;
  }
  for (const o of list) {
    if (!o || o === homeData || o.type === 'house') continue;
    if (h(o.cx, o.cz) > 0) insert({ ...o }); // ignora o que ficou na água ou sobreposto
  }

  const spawn = { ...map.spawn, x: cellX(map.spawn.cx), z: cellZ(map.spawn.cz) };

  return {
    heights, kinds, objects, house, spawn, points: map.points ?? {},
    h, kind, topY, groundY, objectAt, blocked, canStep, canEdit, edit, canPlace,
    add, remove, change, find, path, serialize,
  };
}
