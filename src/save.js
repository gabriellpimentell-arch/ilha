// Salvar e carregar no navegador. Dado estragado nunca derruba o jogo: volta ao início.
import { N } from './core.js';
import { ITEMS, START } from './data/items.js';
import { validWorld } from './world.js';
import { DEFAULT_LOOK, validLook } from './outfit.js';

export const SAVE_VERSION = 1; // mude junto com o formato do state
const KEY = `ilha-prototipo-v${SAVE_VERSION}`;
const TOOLS = ['hand', 'raise', 'lower', 'path', 'can', 'plant'];
const WAIT = 1000;      // salva 1 s depois da última mudança...
const MAX_WAIT = 5000;  // ...mas nunca espera mais que isto

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, min, max, def) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const copy = (v) => JSON.parse(JSON.stringify(v));

export function newState() {
  return {
    v: SAVE_VERSION, minutes: 480, day: 1, coins: START.coins, inv: { ...START.inv },
    tool: 'hand', seed: null, friendship: {}, talkedDay: {}, goals: {}, stats: {},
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

/** Confere campo a campo; devolve um state completo ou null se não der para aproveitar. */
export function validState(raw) {
  if (!isObj(raw) || raw.v !== SAVE_VERSION || !validWorld(raw.world)) return null;
  const s = newState();
  s.minutes = num(raw.minutes, 0, 1439.99, s.minutes);
  s.day = Math.trunc(num(raw.day, 1, 1e6, 1));
  s.coins = Math.trunc(num(raw.coins, 0, 1e9, s.coins));
  s.inv = numbers(raw.inv, 0, 9999, (id) => Object.hasOwn(ITEMS, id));
  s.tool = TOOLS.includes(raw.tool) ? raw.tool : 'hand';
  s.seed = typeof raw.seed === 'string' && Object.hasOwn(ITEMS, raw.seed) ? raw.seed : null;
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

function storage() {
  try { return globalThis.localStorage ?? null; } catch { return null; } // pode ser bloqueado
}

export function loadState(store = storage()) {
  try {
    const text = store?.getItem(KEY);
    return text ? validState(JSON.parse(text)) : null;
  } catch (e) {
    console.warn('Save ilegível, começando de novo:', e);
    return null;
  }
}

export function clearSave(store = storage()) {
  try { store?.removeItem(KEY); } catch (e) { console.warn('Não deu para apagar o save:', e); }
}

const CHANGES = ['terrain', 'object:add', 'object:remove', 'object:change', 'item', 'coins', 'sell', 'buy',
  'talk', 'water', 'plant', 'enter', 'exit', 'day', 'hour', 'goal', 'sleep', 'friend', 'look'];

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
