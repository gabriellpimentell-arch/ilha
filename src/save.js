// Salvar e carregar no navegador. Dado estragado nunca derruba o jogo: volta ao início.
// Todo save passa por `complete`: o que o mapa ganhou depois dele (`state.mapa`), a construção que falte e a melhoria da vila já feita são postos no lugar.
// Saves antigos são migrados para o mapa novo: o da 0.6 (v2, 48x48) entra em OFFSET_V2 e o da 0.2 (v1, 24x24) em OLD_OFFSET.
import { N, KINDS, cellX, cellZ, idx, inMap, isGrass, toCell } from './core.js';
import { ITEMS, START } from './data/items.js';
import { doorOf, isBuilding, lotOf, stripOf } from './data/buildings.js';
import { MAP, MUDOU_V5, OFFSET_V2, OLD_OFFSET, OLD_ROWS, PLACA, V2_AGORA, V2_ROWS, V3_OBJECTS, V4_OBJECTS, V4_SAIU, V5_OBJECTS } from './data/map.js';
import { MAPA_HISTORIA } from './data/mapa-historia.js';
import { START_HISTORIA } from './data/historia.js';
import { MELHORIAS } from './data/vila.js';
import { FERRAMENTAS, novaHistoria, validHistoria } from './historia.js';
import { seedOf } from './systems.js';
import { novoTempo, validTempo } from './tempo.js';
import { LETTERS, WILD, createWorld, validWorld } from './world.js';
import { DEFAULT_LOOK, validLook } from './outfit.js';

export const SAVE_VERSION = 3; // mude junto com o formato do state
const KEY = `ilha-prototipo-v${SAVE_VERSION}`, KEY_V2 = 'ilha-prototipo-v2', KEY_V1 = 'ilha-prototipo-v1';
/** As duas ilhas do jogador (contrato 1.0): cada uma com sua chave, uma nunca mexe na outra. */
export const VAGAS = { vila: { chave: KEY, nome: 'A vila pronta' }, historia: { chave: 'ilha-historia-v1', nome: 'Ilha do Recomeço' } };
const PONTEIRO = 'ilha-ativa';
const isVaga = (v) => typeof v === 'string' && Object.hasOwn(VAGAS, v);
/** Chaves da vaga, da mais nova para a mais antiga. */
export const chavesDe = (vaga) => (vaga === 'vila' ? [KEY, KEY_V2, KEY_V1] : [VAGAS[vaga].chave]);
export const mapaDe = (vaga) => (vaga === 'historia' ? MAPA_HISTORIA : MAP);
/** Ilha que abre no jogo; sem escolha gravada, a vila. */
export function vagaAtiva(store = storage()) {
  try {
    const v = store?.getItem(PONTEIRO);
    return isVaga(v) ? v : 'vila';
  } catch { return 'vila'; }
}
export function defineAtiva(vaga, store = storage()) {
  if (!store || !isVaga(vaga)) return false;
  try { store.setItem(PONTEIRO, vaga); return true; } catch { return false; }
}
const TOOLS = ['hand', 'shovel', 'can', 'net', 'rod', 'hoe'];
const SHOVEL = ['raise', 'lower', 'floor'], SHOVEL_HISTORIA = [...SHOVEL, 'land', 'beach'];
const WAIT = 1000;      // salva 1 s depois da última mudança...
const MAX_WAIT = 5000;  // ...mas nunca espera mais que isto

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, min, max, def) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const copy = (v) => JSON.parse(JSON.stringify(v));

const isItem = (id) => typeof id === 'string' && Object.hasOwn(ITEMS, id);
/** Itens que já passaram pela mochila: { id: true }. */
function seen(...lists) {
  const out = {};
  for (const list of lists) if (isObj(list)) for (const [id, n] of Object.entries(list)) if (isItem(id) && (n === true || n > 0)) out[id] = true;
  return out;
}

export function newState(vaga = 'vila') {
  const s = novoEstado();
  if (vaga !== 'historia') return s;
  const { minutes, coins, inv, tem } = START_HISTORIA, historia = novaHistoria();
  for (const id of tem) historia.tem[id] = true;
  return { ...s, minutes, coins, inv: { ...inv }, visto: seen(inv), mapa: MAPA_HISTORIA.versao, historia };
}
function novoEstado() {
  return {
    v: SAVE_VERSION, minutes: 480, day: 1, coins: START.coins, inv: { ...START.inv },
    tool: 'hand', shovel: 'raise', floor: 2, hold: null, friendship: {}, talkedDay: {}, goals: {}, stats: {},
    room: {}, album: {}, prizes: {}, buff: {}, visto: seen(START.inv), deserto: { visitas: 0, vencidos: 0, guardiao: 0, bau: 0 }, vila: {},
    tempo: novoTempo(), mapa: MAP.versao, bandeja: [], // bandeja: objetos fora do lugar no modo edição (editor.js)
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
export function validState(raw, vaga = 'vila') {
  const historia = vaga === 'historia';
  if (!isObj(raw) || raw.v !== SAVE_VERSION || (historia && !isObj(raw.historia)) || !validWorld(raw.world, mapaDe(vaga).raiz)) return null;
  const s = newState(vaga);
  if (historia) s.historia = validHistoria(raw.historia);
  s.minutes = num(raw.minutes, 0, 1439.99, s.minutes);
  s.day = Math.trunc(num(raw.day, 1, 1e6, 1));
  s.coins = Math.trunc(num(raw.coins, 0, 1e9, s.coins));
  s.inv = numbers(raw.inv, 0, 9999, isItem);
  s.tool = (historia ? FERRAMENTAS.filter((t) => s.historia.tem[t]) : TOOLS).includes(raw.tool) ? raw.tool : 'hand';
  s.shovel = (historia ? SHOVEL_HISTORIA : SHOVEL).includes(raw.shovel) ? raw.shovel : 'raise';
  s.floor = KINDS[raw.floor] ? raw.floor : 2;
  s.hold = isItem(raw.hold) && s.inv[raw.hold] > 0 ? raw.hold : null;
  s.album = numbers(raw.album, 0, 1e6, isItem);
  s.visto = seen(raw.visto, s.inv, s.album); // save antigo começa com a mochila e o álbum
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
  if (isObj(raw.deserto)) for (const k in s.deserto) s.deserto[k] = Math.trunc(num(raw.deserto[k], 0, 1e6, 0));
  if (isObj(raw.vila)) for (const { id } of MELHORIAS) if (raw.vila[id] === true) s.vila[id] = true;
  const half = N / 2;
  if (isObj(raw.pos) && Math.abs(raw.pos.x) < half && Math.abs(raw.pos.z) < half) {
    s.pos = { x: raw.pos.x, z: raw.pos.z };
  }
  s.tempo = validTempo(raw.tempo);
  s.mapa = Number.isInteger(raw.mapa) ? raw.mapa : 4;
  s.bandeja = Array.isArray(raw.bandeja) ? raw.bandeja.filter(isObj) : [];
  s.world = raw.world;
  const before = copy(s);
  try {
    if (historia) completeHistoria(s);
    else complete(s);
  } catch (e) {
    console.warn('Não deu para completar a vila:', e); // sem o portal, mas com a ilha do jogador inteira
    Object.assign(s, before);
  }
  s.muted = raw.muted === true;
  s.look = validLook(raw.look); // save sem visual (antigo) fica com o padrão
  return copy(s);
}

// ---------- o que o mapa ganhou depois do save ----------
/** Item que devolve um objeto tirado do chão: enfeite volta inteiro; planta, como semente. */
function refundOf(o) {
  if (ITEMS[o.type]?.coloca || o.type === 'shell') return o.type;
  return o.type === 'tree' || WILD.has(o.type) || o.type?.startsWith?.('flower_') ? seedOf(o) : undefined;
}
const giveBack = (inv) => (o) => {
  const id = refundOf(o);
  if (id) inv[id] = (Number.isFinite(inv[id]) ? inv[id] : 0) + 1;
};
/** Enfeite que era do próprio mapa e saiu para dar lugar ao portal: some sem voltar para a mochila. */
const retired = (o, cx, cz) => o.day === undefined && V4_SAIU.some(([type, x, z]) => o.type === type && cx === x && cz === z);
/** Células de uma construção: a pegada e, na frente, a faixa livre da porta. */
const fullLot = (o) => [...lotOf(o), ...stripOf(o)];
const PORTAL = MAP.objects.find((o) => o.type === 'portal'), PORTAL_LOT = new Set(fullLot(PORTAL).map(([x, z]) => idx(x, z)));

/** Células a partir de (cx,cz), da mais perto para a mais longe. */
function around(cx, cz) {
  const list = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) list.push([x, z]);
  return list.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz));
}
/** Põe o objeto na célula livre mais próxima de (cx,cz). */
function nearest(w, o, cx, cz, at = -1) {
  const cell = around(cx, cz).find(([x, z]) => idx(x, z) !== at && w.canPlace(x, z));
  return cell ? w.add({ ...o, cx: cell[0], cz: cell[1] }) : null;
}

/** Na história a ilha é o que o jogador fez dela: só o que sobrou na bandeja volta, para perto da casa (ou da prefeitura). */
function completeHistoria(s) {
  const w = createWorld(MAPA_HISTORIA, s.world), { door } = w.house;
  for (const { cx, cz, id, ...o } of s.bandeja) nearest(w, o, door.cx, door.cz, cellOf(s.pos));
  s.bandeja = [];
  s.mapa = MAPA_HISTORIA.versao;
  s.world = w.serialize();
}

/** Põe no mundo de `s` o que o mapa ganhou depois dele, as melhorias da vila já feitas (`s.vila`) e o que sobrou na bandeja. */
function complete(s) {
  const w = createWorld(MAP, s.world), back = giveBack(s.inv);
  const at = cellOf(s.pos), inLot = (o) => lotOf(o).some(([x, z]) => idx(x, z) === at);
  const fresh = s.mapa < 5;
  // Terra da 0.9: só onde o chão ainda é o de antes (o que o jogador já mexeu fica como ele deixou).
  if (fresh) {
    for (const { cx, cz, antes } of MUDOU_V5) {
      const [h, k] = LETTERS[antes], o = w.objectAt(cx, cz);
      if (w.h(cx, cz) === h && (h === 0 || w.kind(cx, cz) === k) && !isBuilding(o?.type)) w.restore(cx, cz);
    }
  }
  // Construção não some nem se multiplica: falta quando o save tem menos do tipo que o mapa (cada uma sabe seu número, `n`).
  const missing = MAP.objects.filter((o) => isBuilding(o.type)
    && !w.building(o.type, MAP.objects.filter((m) => m.type === o.type).indexOf(o)));
  const clear = ([cx, cz]) => {
    const o = w.objectAt(cx, cz);
    if (!o || isBuilding(o.type)) return;
    if (w.remove(o.id) && !retired(o, cx, cz)) back(o);
  };
  for (const b of missing) {
    if (lotOf(b).some(([x, z]) => isBuilding(w.objectAt(x, z)?.type))) continue; // o lugar já tem outra construção
    for (const c of fullLot(b)) { clear(c); w.restore(...c); }
    if (b.type === 'portal') for (const [type, cx, cz] of V4_SAIU) if (w.objectAt(cx, cz)?.type === type) clear([cx, cz]);
    w.add({ ...b });
    if (inLot(b)) { // o jogador estava bem ali: sai pela frente
      const door = doorOf(b);
      s.pos = { x: cellX(door.cx), z: cellZ(door.cz) };
    }
  }
  if (fresh) for (const o of V5_OBJECTS) if (!isBuilding(o.type) && o !== PLACA && idx(o.cx, o.cz) !== at && w.canPlace(o.cx, o.cz)) w.add({ ...o });
  if (missing.some((o) => o.type === 'portal')) {
    // plantas e luzes em volta, onde sobrou lugar
    for (const o of V4_OBJECTS) if (!isBuilding(o.type) && idx(o.cx, o.cz) !== at && w.canPlace(o.cx, o.cz)) w.add({ ...o });
    // o jogador pode ter cavado ou cercado a rua: abre a chegada
    const { door } = w.building('portal') ?? {}, { vila } = MAP.points;
    if (door && !w.path(vila.cx, vila.cz, door.cx, door.cz)) {
      for (let cz = door.cz; cz <= door.cz + 1; cz++) for (let cx = door.cx - 2; cx <= vila.cx; cx++) { clear([cx, cz]); w.restore(cx, cz); }
    }
  }
  // Melhorias: só as que o jogador entregou. A peça que o jogador mudou de lugar conta como feita.
  for (const { id, obras } of MELHORIAS) {
    const mine = w.objects.filter((o) => obras.some((p) => p.type === o.type)).length + s.bandeja.filter((o) => obras.some((p) => p.type === o.type)).length;
    if (!s.vila[id]) { for (const o of [...w.objects]) if (obras.some((p) => p.type === o.type)) w.lift(o.id); continue; }
    const free = obras.filter((o) => !w.objects.some((p) => p.type === o.type && p.cx === o.cx && p.cz === o.cz));
    for (const o of free.slice(0, Math.max(0, obras.length - mine))) w.erect(o).saiu.forEach(back);
  }
  // Fechou o jogo no meio da edição: o que estava na bandeja volta para perto da placa.
  for (const { cx, cz, id, ...o } of s.bandeja) nearest(w, o, PLACA.cx, PLACA.cz, at);
  s.bandeja = [];
  // Sem a placa não dá para editar: sempre existe uma.
  if (!w.objects.some((o) => o.type === 'placa_ilha')) nearest(w, PLACA, PLACA.cx, PLACA.cz, at);
  s.mapa = MAP.versao;
  const world = w.serialize();
  s.world = world;
  s.visto = seen(s.visto, s.inv);
}

// ---------- migração dos saves antigos ----------
const N_V1 = 24, N_V2 = 48;
const V1_TOOLS = {
  raise: { tool: 'shovel', shovel: 'raise' }, lower: { tool: 'shovel', shovel: 'lower' },
  path: { tool: 'shovel', shovel: 'floor' }, can: { tool: 'can' },
};
const v1Letter = (cx, cz) => LETTERS[OLD_ROWS[cz][cx]];
const v2Letter = (cx, cz) => LETTERS[V2_ROWS[cz][cx]];

function validOldWorld(w, n, kinds) {
  return isObj(w) && Array.isArray(w.objects)
    && typeof w.heights === 'string' && w.heights.length === n * n && /^[0-3]+$/.test(w.heights)
    && typeof w.kinds === 'string' && w.kinds.length === n * n && [...w.kinds].every((k) => parseInt(k, 36) < kinds);
}

/**
 * Põe o terreno e os objetos de um mundo antigo de n x n no mapa novo.
 * letter: terreno original daquela versão (só o que o jogador mudou é levado). taken: célula que o mapa novo reservou.
 * extras: objetos que surgiram depois, postos onde sobrou lugar. keep: célula do jogador, que fica livre.
 * refund(objeto): recebe o que não couber no mapa novo, para voltar à mochila.
 */
function migrateWorld(old, { n, offset, letter, taken = () => false, extras, keep = -1, refund = () => {} }) {
  const base = createWorld(MAP, null), edited = new Set();
  const cell = (o) => idx(o.cx, o.cz);
  for (let cz = 1; cz < n - 1; cz++) {
    for (let cx = 1; cx < n - 1; cx++) {
      const i = cz * n + cx, h = +old.heights[i], k = parseInt(old.kinds[i], 36), was = letter(cx, cz);
      if ((h === was[0] && (k === was[1] || h === 0)) || taken(cx, cz, base)) continue;
      const at = idx(cx + offset.x, cz + offset.z);
      if (isBuilding(base.objectAt(cx + offset.x, cz + offset.z)?.type)) continue;
      base.heights[at] = h;
      base.kinds[at] = h === 0 ? 1 : k;
      edited.add(at);
    }
  }

  // Objetos: construções, depois os do jogador, depois os novos onde sobrou lugar.
  const objects = base.buildings.map(({ obj }) => obj), used = new Set();
  for (const o of old.objects) {
    if (!isObj(o) || isBuilding(o.type) || o.type === 'path') continue; // piso antigo não é objeto
    const ok = Number.isInteger(o.cx) && Number.isInteger(o.cz) && o.cx >= 0 && o.cz >= 0 && o.cx < n && o.cz < n;
    const { id, ...rest } = o;
    const moved = { ...rest, cx: o.cx + offset.x, cz: o.cz + offset.z };
    if (ok && !taken(o.cx, o.cz, base) && !retired(o, moved.cx, moved.cz) && base.heights[cell(moved)] > 0 && !used.has(cell(moved))) {
      used.add(cell(moved));
      objects.push(moved);
    } else if (!ok || !retired(o, moved.cx, moved.cz)) refund(o);
  }
  if (keep >= 0) used.add(keep);
  const essential = base.objects.filter((o) => (o.type === 'sellbox' || o.type === 'mailbox') && !objects.some((p) => p.type === o.type));
  for (const o of [...essential, ...extras]) {
    if (isBuilding(o.type) || used.has(cell(o)) || edited.has(cell(o)) || !(base.heights[cell(o)] > 0)) continue;
    used.add(cell(o));
    objects.push(o);
  }
  return createWorld(MAP, { ...base.serialize(), objects: objects.map((o, i) => ({ ...o, id: i + 1 })) }).serialize();
}

/** Posição em metros no mapa novo. As grades são centradas na origem: desconta a diferença de tamanho. */
function migratePos(pos, n, offset) {
  if (!isObj(pos) || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
  const grow = (N - n) / 2;
  return { x: pos.x + offset.x - grow, z: pos.z + offset.z - grow };
}
const cellOf = (pos) => (pos && inMap(toCell(pos.x), toCell(pos.z)) ? idx(toCell(pos.x), toCell(pos.z)) : -1);
/** Sem lugar para ficar em pé, volta ao início (null). */
function standing(pos, world) {
  if (cellOf(pos) < 0) return null;
  const w = createWorld(MAP, world), cx = toCell(pos.x), cz = toCell(pos.z);
  const { obj, door } = w.building('portal') ?? {};
  if (obj && w.objectAt(cx, cz) === obj) return { x: cellX(door.cx), z: cellZ(door.cz) }; // estava onde nasceu o portal
  return w.h(cx, cz) === 0 || w.blocked(cx, cz) ? null : pos;
}

/** Save v1 (0.2, ilha de 24x24) -> state atual, ou null se não der para aproveitar. */
export function migrateV1(raw) {
  if (!isObj(raw) || raw.v !== 1 || !validOldWorld(raw.world, N_V1, 3)) return null;
  const inv = isObj(raw.inv) ? { ...raw.inv } : {};
  const in2 = { x: OLD_OFFSET.x - OFFSET_V2.x, z: OLD_OFFSET.z - OFFSET_V2.z }; // onde a ilha antiga ficava na 0.6
  // Célula que a vila fez questão de ocupar: construção, frente de porta ou caminho novo.
  const taken = (cx, cz, base) => {
    const nx = cx + OLD_OFFSET.x, nz = cz + OLD_OFFSET.z;
    if (isBuilding(base.objectAt(nx, nz)?.type)) return true;
    if (base.buildings.some(({ def, door }) => def.acao && nz === door.cz && Math.abs(nx - door.cx) <= 1)) return true;
    const [h, k] = v1Letter(cx, cz), [h2, k2] = v2Letter(cx + in2.x, cz + in2.z);
    return h2 > 0 && (h !== h2 || k !== k2) && !isGrass(k2) && k2 !== 1;
  };
  const moved = migratePos(raw.pos, N_V1, OLD_OFFSET);
  const world = migrateWorld(raw.world, {
    n: N_V1, offset: OLD_OFFSET, letter: v1Letter, taken, keep: cellOf(moved),
    extras: [...V2_AGORA, ...V3_OBJECTS, ...V4_OBJECTS, ...V5_OBJECTS], refund: giveBack(inv),
  });
  const tools = V1_TOOLS[raw.tool] ?? { tool: 'hand' };
  const hold = tools.tool === 'hand' ? raw.seed : null; // segurar item e ferramenta ao mesmo tempo não dá
  return validState({ ...raw, v: SAVE_VERSION, mapa: MAP.versao, inv, world, pos: standing(moved, world), shovel: 'raise', ...tools, hold });
}

/** Save v2 (0.3 a 0.6, ilha de 48x48) -> state atual, ou null se não der para aproveitar. */
export function migrateV2(raw) {
  if (!isObj(raw) || raw.v !== 2 || !validOldWorld(raw.world, N_V2, KINDS.length)) return null;
  const inv = isObj(raw.inv) ? { ...raw.inv } : {}, moved = migratePos(raw.pos, N_V2, OFFSET_V2);
  const world = migrateWorld(raw.world, {
    n: N_V2, offset: OFFSET_V2, letter: v2Letter, extras: [...V3_OBJECTS, ...V4_OBJECTS, ...V5_OBJECTS], keep: cellOf(moved), refund: giveBack(inv),
    taken: (cx, cz) => PORTAL_LOT.has(idx(cx + OFFSET_V2.x, cz + OFFSET_V2.z)),
  });
  return validState({ ...raw, v: SAVE_VERSION, mapa: MAP.versao, inv, world, pos: standing(moved, world) });
}

export function storage() {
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

export function loadState(store = storage(), vaga = vagaAtiva(store)) {
  if (vaga === 'historia') return read(store, VAGAS.historia.chave, (raw) => validState(raw, vaga));
  return read(store, KEY, validState) ?? read(store, KEY_V2, migrateV2) ?? read(store, KEY_V1, migrateV1);
}

/** Apaga só esta ilha. */
export function clearSave(store = storage(), vaga = vagaAtiva(store)) {
  try { for (const key of chavesDe(vaga)) store?.removeItem(key); } catch (e) { console.warn('Não deu para apagar o save:', e); }
}

const CHANGES = ['terrain', 'object:add', 'object:remove', 'object:change', 'item', 'coins', 'sell', 'buy',
  'talk', 'water', 'plant', 'enter', 'exit', 'day', 'hour', 'goal', 'sleep', 'friend', 'look',
  'catch', 'eat', 'gift', 'prize', 'buff', 'room', 'visit', 'mob', 'vila', 'object:move', 'estacao', 'clima',
  'historia', 'ferramenta', 'fazer', 'obra', 'golpe', 'corte', 'encheu', 'colheita', 'barco', 'chegada', 'abriu', 'acordou'];

/** Salvamento automático. `getPos()` devolve a posição do jogador do lado de fora. A vaga é fixada aqui: trocar a ilha ativa depois não muda onde ele grava. */
export function createSave(ctx, getPos, store = storage(), vaga = vagaAtiva(store)) {
  const { chave } = VAGAS[vaga];
  let timer = null, firstMark = 0, off = false, warned = false;

  function saveNow() {
    clearTimeout(timer);
    timer = null;
    if (off || !store) return false;
    try {
      store.setItem(chave, JSON.stringify({ ...ctx.state, v: SAVE_VERSION, pos: getPos(), world: ctx.world.serialize() }));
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
    stop() { off = true; clearTimeout(timer); timer = null; },
    /** Volta a salvar depois de um stop() (a troca de ilha não deu certo). */
    retoma() { off = false; mark(); },
    /** Apaga tudo; quem chama recarrega a página. */
    reset() { off = true; clearTimeout(timer); clearSave(store, vaga); },
  };
}
