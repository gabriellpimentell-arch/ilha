// Salvar e carregar no navegador. Dado estragado nunca derruba o jogo: volta ao início.
// O save da versão 0.2 (v1) é migrado: a ilha antiga entra no mapa novo, em OLD_OFFSET.
import { N, KINDS, idx, inMap, isGrass, toCell } from './core.js';
import { ITEMS, START } from './data/items.js';
import { isBuilding } from './data/buildings.js';
import { MAP, NEW_OBJECTS, OLD_OFFSET, OLD_ROWS } from './data/map.js';
import { LETTERS, createWorld, validWorld } from './world.js';
import { DEFAULT_LOOK, validLook } from './outfit.js';

export const SAVE_VERSION = 2; // mude junto com o formato do state
const KEY = `ilha-prototipo-v${SAVE_VERSION}`, KEY_V1 = 'ilha-prototipo-v1';
const TOOLS = ['hand', 'shovel', 'can', 'net', 'rod'];
const SHOVEL = ['raise', 'lower', 'floor'];
const WAIT = 1000;      // salva 1 s depois da última mudança...
const MAX_WAIT = 5000;  // ...mas nunca espera mais que isto

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, min, max, def) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const copy = (v) => JSON.parse(JSON.stringify(v));

export function newState() {
  return {
    v: SAVE_VERSION, minutes: 480, day: 1, coins: START.coins, inv: { ...START.inv },
    tool: 'hand', shovel: 'raise', floor: 2, hold: null, friendship: {}, talkedDay: {}, goals: {}, stats: {},
    room: {}, album: {}, prizes: {}, buff: {},
    world: null, pos: null, muted: false, look: { ...DEFAULT_LOOK },
  };
}

/** Objeto só com números válidos. */
function numbers(src, min, max, accept = () => true) {
  const out = {};
  if (isObj(src)) {
    for (const [k, v] of Object.entries(src)) {
      if (Number.isFinite(v) && accept(k)) out[k] = num(Math.trunc(v), min, max, 0);
    }
  }
  return out;
}

const isItem = (id) => typeof id === 'string' && Object.hasOwn(ITEMS, id);

/** Confere campo a campo; devolve um state completo ou null se não der para aproveitar. */
export function validState(raw) {
  if (!isObj(raw) || raw.v !== SAVE_VERSION || !validWorld(raw.world)) return null;
  const s = newState();
  s.minutes = num(raw.minutes, 0, 1439.99, s.minutes);
  s.day = Math.trunc(num(raw.day, 1, 1e6, 1));
  s.coins = Math.trunc(num(raw.coins, 0, 1e9, s.coins));
  s.inv = numbers(raw.inv, 0, 9999, isItem);
  s.tool = TOOLS.includes(raw.tool) ? raw.tool : 'hand';
  s.shovel = SHOVEL.includes(raw.shovel) ? raw.shovel : 'raise';
  s.floor = KINDS[raw.floor] ? raw.floor : 2;
  s.hold = isItem(raw.hold) && s.inv[raw.hold] > 0 ? raw.hold : null;
  s.album = numbers(raw.album, 0, 1e6, isItem);
  if (isObj(raw.buff)) {
    for (const [k, v] of Object.entries(raw.buff)) if (v > 0 && Number.isFinite(v)) s.buff[k] = Math.min(v, 1440);
  }
  if (isObj(raw.prizes)) for (const [k, v] of Object.entries(raw.prizes)) if (v === true) s.prizes[k] = true;
  if (isObj(raw.room)) { // interior.js confere se cada lugar ainda serve
    for (const [k, o] of Object.entries(raw.room)) {
      if (isObj(o) && [o.x, o.z, o.rot].every(Number.isFinite)) s.room[k] = { x: o.x, z: o.z, rot: o.rot };
    }
  }
  s.friendship = numbers(raw.friendship, 0, 100);
  s.talkedDay = numbers(raw.talkedDay, 0, 1e6);
  s.stats = numbers(raw.stats, 0, 1e9);
  if (isObj(raw.goals)) {
    for (const [id, g] of Object.entries(raw.goals)) {
      if (!isObj(g)) continue;
      s.goals[id] = { v: Math.trunc(num(g.v, 0, 1e6, 0)), ok: g.ok === true };
      if (Array.isArray(g.ids)) s.goals[id].ids = g.ids.filter((i) => typeof i === 'string');
    }
  }
  s.world = raw.world;
  const half = N / 2;
  if (isObj(raw.pos) && Math.abs(raw.pos.x) < half && Math.abs(raw.pos.z) < half) {
    s.pos = { x: raw.pos.x, z: raw.pos.z };
  }
  s.muted = raw.muted === true;
  s.look = validLook(raw.look); // save sem visual (antigo) fica com o padrão
  return copy(s);
}

// ---------- migração do save v1 (mapa de 24x24) ----------
const OLD_N = 24;
/** O que não couber no mapa novo volta para o inventário. */
const REFUND = {
  fence: 'fence', lamp: 'lamp', bench: 'bench', tree: 'seed_tree',
  flower_red: 'seed_red', flower_yellow: 'seed_yellow', flower_blue: 'seed_blue',
};
const V1_TOOLS = {
  raise: { tool: 'shovel', shovel: 'raise' }, lower: { tool: 'shovel', shovel: 'lower' },
  path: { tool: 'shovel', shovel: 'floor' }, can: { tool: 'can' },
};
const oldLetter = (cx, cz) => LETTERS[OLD_ROWS[cz][cx]];

function validV1World(w) {
  return isObj(w) && Array.isArray(w.objects)
    && typeof w.heights === 'string' && w.heights.length === OLD_N * OLD_N && /^[0-3]+$/.test(w.heights)
    && typeof w.kinds === 'string' && w.kinds.length === OLD_N * OLD_N && /^[0-2]+$/.test(w.kinds);
}

/** Põe o terreno e os objetos da ilha antiga no mapa novo. `refund(id)` recebe o que não coube. */
function migrateWorld(old, refund) {
  const { x: ox, z: oz } = OLD_OFFSET;
  const base = createWorld(MAP, null);
  // Célula que o mapa novo fez questão de ocupar: construção, frente de porta ou caminho novo.
  const taken = (cx, cz) => {
    const nx = cx + ox, nz = cz + oz;
    if (isBuilding(base.objectAt(nx, nz)?.type)) return true;
    if (base.buildings.some(({ def, door }) => def.acao && nz === door.cz && Math.abs(nx - door.cx) <= 1)) return true;
    const [h, k] = oldLetter(cx, cz), kind = base.kind(nx, nz);
    return base.h(nx, nz) > 0 && (h !== base.h(nx, nz) || k !== kind) && !isGrass(kind) && kind !== 1;
  };

  // Terreno: só o que o jogador mudou em relação ao mapa antigo.
  for (let cz = 1; cz < OLD_N - 1; cz++) {
    for (let cx = 1; cx < OLD_N - 1; cx++) {
      const i = cz * OLD_N + cx, h = +old.heights[i], k = +old.kinds[i], was = oldLetter(cx, cz);
      if ((h === was[0] && (k === was[1] || h === 0)) || taken(cx, cz)) continue;
      const at = idx(cx + ox, cz + oz);
      base.heights[at] = h;
      base.kinds[at] = h === 0 ? 1 : k;
    }
  }

  // Objetos: construções, depois os do jogador, depois os novos onde sobrou lugar.
  const objects = base.buildings.map(({ obj }) => obj);
  const used = new Set();
  const cell = (o) => idx(o.cx, o.cz);
  for (const o of old.objects) {
    if (!isObj(o) || o.type === 'house' || o.type === 'path') continue; // piso antigo não é objeto
    const ok = Number.isInteger(o.cx) && Number.isInteger(o.cz) && o.cx >= 0 && o.cz >= 0 && o.cx < OLD_N && o.cz < OLD_N;
    const { id, ...rest } = o;
    const moved = { ...rest, cx: o.cx + ox, cz: o.cz + oz };
    if (ok && !taken(o.cx, o.cz) && base.heights[cell(moved)] > 0 && !used.has(cell(moved))) {
      used.add(cell(moved));
      objects.push(moved);
    } else if (Object.hasOwn(REFUND, o.type)) refund(REFUND[o.type]);
  }
  const essential = base.objects.filter((o) => (o.type === 'sellbox' || o.type === 'mailbox') && !objects.some((p) => p.type === o.type));
  for (const o of [...essential, ...NEW_OBJECTS]) {
    if (isBuilding(o.type) || used.has(cell(o)) || !(base.heights[cell(o)] > 0)) continue;
    used.add(cell(o));
    objects.push(o);
  }
  objects.forEach((o, i) => { objects[i] = { ...o, id: i + 1 }; });
  return createWorld(MAP, { ...base.serialize(), objects }).serialize();
}

/** Save v1 -> state atual, ou null se não der para aproveitar. */
export function migrateV1(raw) {
  if (!isObj(raw) || raw.v !== 1 || !validV1World(raw.world)) return null;
  const inv = isObj(raw.inv) ? { ...raw.inv } : {};
  const world = migrateWorld(raw.world, (id) => { inv[id] = (Number.isFinite(inv[id]) ? inv[id] : 0) + 1; });
  // As duas grades são centradas na origem: o deslocamento em metros desconta a diferença de tamanho.
  let pos = null;
  if (isObj(raw.pos) && Number.isFinite(raw.pos.x) && Number.isFinite(raw.pos.z)) {
    const grow = (N - OLD_N) / 2;
    pos = { x: raw.pos.x + OLD_OFFSET.x - grow, z: raw.pos.z + OLD_OFFSET.z - grow };
    const w = createWorld(MAP, world), cx = toCell(pos.x), cz = toCell(pos.z);
    if (!inMap(cx, cz) || w.h(cx, cz) === 0 || w.blocked(cx, cz)) pos = null; // sem lugar: volta ao início
  }
  const tools = V1_TOOLS[raw.tool] ?? { tool: 'hand' };
  const hold = tools.tool === 'hand' ? raw.seed : null; // segurar item e ferramenta ao mesmo tempo não dá
  return validState({ ...raw, v: SAVE_VERSION, inv, world, pos, shovel: 'raise', ...tools, hold });
}

function storage() {
  try { return globalThis.localStorage ?? null; } catch { return null; } // pode ser bloqueado
}

/** Lê e converte uma chave; qualquer problema vira null. */
function read(store, key, convert) {
  try {
    const text = store?.getItem(key);
    return text ? convert(JSON.parse(text)) : null;
  } catch (e) {
    console.warn(`Save ilegível (${key}):`, e);
    return null;
  }
}

export function loadState(store = storage()) {
  return read(store, KEY, validState) ?? read(store, KEY_V1, migrateV1);
}

export function clearSave(store = storage()) {
  try { store?.removeItem(KEY); store?.removeItem(KEY_V1); } catch (e) { console.warn('Não deu para apagar o save:', e); }
}

const CHANGES = ['terrain', 'object:add', 'object:remove', 'object:change', 'item', 'coins', 'sell', 'buy',
  'talk', 'water', 'plant', 'enter', 'exit', 'day', 'hour', 'goal', 'sleep', 'friend', 'look',
  'catch', 'eat', 'gift', 'prize', 'buff', 'room', 'visit'];

/** Salvamento automático. `getPos()` devolve a posição do jogador do lado de fora. */
export function createSave(ctx, getPos, store = storage()) {
  let timer = null, firstMark = 0, off = false, warned = false;

  function saveNow() {
    clearTimeout(timer);
    timer = null;
    if (off || !store) return false;
    try {
      store.setItem(KEY, JSON.stringify({ ...ctx.state, v: SAVE_VERSION, pos: getPos(), world: ctx.world.serialize() }));
      return true;
    } catch (e) {
      console.warn('Não deu para salvar:', e);
      if (!warned) ctx.ui?.toast('Não consegui salvar neste navegador.');
      warned = true;
      return false;
    }
  }

  function mark() {
    if (off) return;
    const now = Date.now();
    if (timer === null) firstMark = now;
    clearTimeout(timer);
    timer = setTimeout(saveNow, Math.min(WAIT, Math.max(0, firstMark + MAX_WAIT - now)));
  }

  for (const name of CHANGES) ctx.events.on(name, mark);
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  }

  return {
    mark,
    saveNow,
    /** Para de salvar (usado quando o jogo quebra, para não gravar estado ruim). */
    stop() { off = true; clearTimeout(timer); },
    /** Apaga tudo; quem chama recarrega a página. */
    reset() { off = true; clearTimeout(timer); clearSave(store); },
  };
}
