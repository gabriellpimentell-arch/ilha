// Verificador do protótipo (contratos 0.3, 0.7 e 0.8): node tests/check.mjs
// Lista erros e avisos com posição; termina com código 1 se houver erro.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { ARADA, N, KINDS, LEVEL_H, PONTE, isGrass, cellX, cellZ, toCell, idx, inMap, makeEvents } from '../src/core.js';
import { FRUTAS, createWorld } from '../src/world.js';
import * as mapa from '../src/data/map.js';
import { BUILDINGS, isBuilding } from '../src/data/buildings.js';
import { MELHORIAS } from '../src/data/vila.js';
import { createSystems, RULES } from '../src/systems.js';
import { createShop } from '../src/shop.js';
import { createProgress } from '../src/progress.js';
import * as itens from '../src/data/items.js';
import { GOALS } from '../src/data/goals.js';
import { getDialogue, CONVERSAS } from '../src/data/dialogues.js';
import { NPCS, ATIVIDADES } from '../src/data/npcs.js';
import { ROOMS, QUARTER } from '../src/data/rooms.js';
import { LOOK, LOOK_SLOTS, DEFAULT_LOOK, validLook } from '../src/outfit.js';

const { MAP, OFFSET_V2, OLD_OFFSET, V2_ROWS } = mapa;
const { ITEMS, START } = itens;
const SHOPS = itens.SHOPS ?? {};
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------- relatório ----------
const problems = [];
let area = '', checks = 0;
function report(level, msg, pos) {
  problems.push({ level, text: `[${area}]${pos === undefined ? '' : ` (${pos})`} ${msg}` });
}
/** Confere uma condição; se falhar, registra um erro. Devolve a condição. */
function must(cond, msg, pos) {
  checks++;
  if (!cond) report('ERRO', msg, pos);
  return !!cond;
}
function should(cond, msg, pos) {
  checks++;
  if (!cond) report('AVISO', msg, pos);
  return !!cond;
}
async function section(name, fn) {
  area = name;
  const before = checks;
  try {
    await fn();
  } catch (e) {
    report('ERRO', `exceção: ${String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ')}`);
  }
  console.log(`- ${name}: ${checks - before} verificações`);
}

// ---------- utilidades ----------
function seeded(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
Math.random = seeded(20260101); // tudo repetível, até os sorteios do jogo
const clone = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const f2 = (v) => v.toFixed(2);
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // frente para rot 0..3
const isFlower = (o) => o.type.startsWith('flower_');
const SOFT = ['flower_pink', 'flower_white', 'flower_purple'];                                 // novos que não bloqueiam
const HARD = ['palm', 'pine', 'flowerpot', 'sign', 'fence_white', 'parasol', 'barrel', 'crate']; // novos que bloqueiam
const NPC_IDS = ['coelho', 'raposa', 'capivara', 'gato', 'coruja', 'ovelha', 'porco', 'urso', 'cachorra'];
const CRITTERS = ['pato', 'borboleta', 'borboleta_azul', 'caranguejo', 'passarinho', 'joaninha', 'libelula', 'besouro', 'vagalume', 'sapo', 'caracol', 'abelha'];
const TOOL_IDS = ['hand', 'shovel', 'can', 'net', 'rod'];
const OPS = ['raise', 'lower', 'floor'];
const PISOS = KINDS.filter((k) => !k.oculto).length; // os ocultos (arada, ponte) ficam no fim da lista

/** Pegada de um objeto, calculada aqui e não no world.js. */
const sizeOf = (type) => (isBuilding(type) ? [BUILDINGS[type].w, BUILDINGS[type].d] : [1, 1]);
const covers = (o, cx, cz) => {
  const [w, d] = sizeOf(o.type);
  return cx >= o.cx && cx < o.cx + w && cz >= o.cz && cz < o.cz + d;
};
/** Construções com porta ou balcão: { o, def, door }. */
const withDoor = (objects) => objects.filter((o) => isBuilding(o.type) && BUILDINGS[o.type].acao)
  .map((o) => ({ o, def: BUILDINGS[o.type], door: { cx: o.cx + BUILDINGS[o.type].porta, cz: o.cz + BUILDINGS[o.type].d } }));
/** Lugares guardados para as melhorias da vila, escritos à parte (varal: 3 células na largura). */
const OBRAS = [[38, 25], [44, 25], [35, 26], ...[24, 30].flatMap((z) => [40, 41, 42].map((x) => [x, z]))];
const atObra = (cx, cz) => OBRAS.some(([x, z]) => x === cx && z === cz);
const atAnyDoor = (objects, cx, cz) => withDoor(objects).some(({ door }) => cz === door.cz && Math.abs(cx - door.cx) <= 1);

// Ilha da versão 0.2 (24x24), para conferir a migração. tests/jogo.cjs também lê esta lista.
const OLD_ROWS = [
  '........................', '........................', '........................', '........................',
  '.......gggggggGGGG......', '......ggggggggGHHGG.....', '.....gggggggggGHHGG.....', '....agggggggggGGCGGg....',
  '....aggggggggggGCGga....', '....agggggcgggggcgga....', '....agggggcgggggcgga....', '....agggggcccccccgga....',
  '....aggggccccgggggga....', '...aaggggccccggggggaa...', '...aaggggccccgg..ggaa...', '...aaaggggccggg..gaa....',
  '....aaagggccgggggaa.....', '....aaaaaaccaaaaaaa.....', '.....aaaaaaaaaaaaa......', '.......aaaaaaaa.........',
  '........................', '........................', '........................', '........................',
];
const OLD_HOUSE = { cx: 8, cz: 5 };

function findCell(test) {
  for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) if (test(cx, cz)) return [cx, cz];
  return null;
}
const inRing = (cx, cz) => cx <= 0 || cz <= 0 || cx >= N - 1 || cz >= N - 1;
const inBuilding = (w, cx, cz) => w.objects.some((o) => isBuilding(o.type) && covers(o, cx, cz));
const atDoor = (w, cx, cz) => atAnyDoor(w.objects, cx, cz);

/** ctx falso: mundo, sistemas e loja reais; interface, jogador e vizinhos de mentira. */
function fakeCtx({ saved, state = {}, progress = false } = {}) {
  const events = makeEvents();
  const ctx = {
    events,
    mode: 'fora',
    state: {
      v: 3, minutes: 480, day: 1, coins: START.coins, inv: { ...START.inv }, tool: 'hand', shovel: 'raise', floor: 2, hold: null,
      friendship: {}, talkedDay: {}, goals: {}, stats: {}, room: {}, album: {}, prizes: {}, buff: {}, visto: {}, ...state,
    },
    log: [],
    playerCell: [-9, -9],
    npcCells: [],
  };
  for (const name of ['day', 'hour', 'sleep', 'goal', 'item', 'coins', 'sell', 'buy', 'water', 'plant', 'shake', 'friend', 'catch', 'eat', 'gift', 'prize', 'buff', 'vila']) {
    events.on(name, (data) => ctx.log.push({ name, data }));
  }
  ctx.count = (name) => ctx.log.filter((e) => e.name === name).length;
  ctx.ui = { toast() {}, shop() {} };
  ctx.save = { mark() {} };
  ctx.bagged = []; // pedidos feitos à bolsa animada
  ctx.bag = { busy: false, update() {}, collect: (id, n = 1) => { ctx.bagged.push([id, n]); return Promise.resolve(); } };
  ctx.front = [-9, -9];
  ctx.player = { cell: () => ctx.playerCell, frontCell: () => ctx.front, pos: new THREE.Vector3(), rot: 0, rig: { playing: null } };
  ctx.npcs = { list: NPCS.map((data) => ({ id: data.id, data })), cells: () => ctx.npcCells };
  ctx.world = createWorld(MAP, saved, events);
  ctx.systems = createSystems(ctx);
  ctx.shop = createShop(ctx);
  if (progress) ctx.progress = createProgress(ctx);
  return ctx;
}

// ==================== 1. MAPA ====================
/** Células de água ligadas à borda do mapa (o resto da água é lago). */
function seaCells(world) {
  const seen = new Set([0]), queue = [[0, 0]];
  for (let q = 0; q < queue.length; q++) for (const [dx, dz] of DIRS) {
    const x = queue[q][0] + dx, z = queue[q][1] + dz;
    if (!inMap(x, z) || world.h(x, z) > 0 || seen.has(idx(x, z))) continue;
    seen.add(idx(x, z));
    queue.push([x, z]);
  }
  return seen;
}

function checkMap() {
  must(N === 64, `N = ${N}, contrato pede 64`);
  if (!must(MAP.rows.length === N, `tem ${MAP.rows.length} linhas, devia ter ${N}`)) return;
  let land = 0;
  MAP.rows.forEach((row, cz) => {
    must(row.length === N, `linha com ${row.length} letras, devia ter ${N}`, `linha ${cz}`);
    [...row].forEach((c, cx) => {
      if (c === '.') return;
      must(!inRing(cx, cz), 'terra no anel externo', `${cx},${cz}`);
    });
  });

  // Sobreposição calculada aqui, sem confiar no world.js (que descarta o que não cabe).
  const used = new Map();
  for (const o of MAP.objects) {
    const [w, d] = sizeOf(o.type);
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const cx = o.cx + x, cz = o.cz + z, key = `${cx},${cz}`;
      must(inMap(cx, cz) && MAP.rows[cz]?.[cx] !== '.', `${o.type} fora da terra`, key);
      must(!used.has(key), `${o.type} sobre ${used.get(key)}`, key);
      used.set(key, o.type);
    }
  }

  const world = createWorld(MAP);
  must(world.objects.length === MAP.objects.length, `world aceitou ${world.objects.length} de ${MAP.objects.length} objetos`);

  for (const h of world.heights) if (h > 0) land++;
  // A 0.6 tinha 1199; a 0.7 pede perto de +35%.
  must(land >= 1800 && land <= 2100, `${land} células de terra, esperado 1800 a 2100`);
  for (let i = 0; i < N * N; i++) {
    must(world.heights[i] <= 3 && KINDS[world.kinds[i]], `célula inválida: nível ${world.heights[i]}, piso ${world.kinds[i]}`, `${i % N},${(i - i % N) / N}`);
  }

  // Construções: chão plano, porta certa e frente livre no mesmo nível.
  const { house, spawn } = world;
  const mine = MAP.objects.filter((o) => isBuilding(o.type));
  must(Array.isArray(world.buildings) && world.buildings.length === mine.length, `world.buildings com ${world.buildings?.length}, o mapa tem ${mine.length}`);
  for (const o of mine) {
    const def = BUILDINGS[o.type], pos = `${o.type} ${o.cx},${o.cz}`, base = world.h(o.cx, o.cz);
    for (let z = 0; z < def.d; z++) for (let x = 0; x < def.w; x++) {
      const cx = o.cx + x, cz = o.cz + z;
      must(world.h(cx, cz) === base, `chão no nível ${world.h(cx, cz)}, devia ser ${base}`, `${pos} em ${cx},${cz}`);
      must(world.blocked(cx, cz) && world.objectAt(cx, cz)?.type === o.type, 'célula da pegada não bloqueia', `${pos} em ${cx},${cz}`);
    }
    const b = world.buildings?.find((v) => v.obj.cx === o.cx && v.obj.cz === o.cz);
    if (!must(b, 'fora de world.buildings', pos)) continue;
    must(b.def === def, 'def diferente de BUILDINGS', pos);
    if (def.acao) must(b.door?.cx === o.cx + def.porta && b.door?.cz === o.cz + def.d, `porta em ${b.door?.cx},${b.door?.cz}`, pos);
  }
  const reach = (cx, cz) => world.path(spawn.cx, spawn.cz, cx, cz);
  for (const { o, door } of withDoor(MAP.objects)) {
    const pos = `${o.type} ${o.cx},${o.cz}`, base = world.h(o.cx, o.cz);
    for (let i = -1; i <= 1; i++) {
      const cx = door.cx + i, cz = door.cz;
      must(world.h(cx, cz) === base, 'frente da porta em outro nível', `${pos} em ${cx},${cz}`);
      must(!world.objectAt(cx, cz), `${world.objectAt(cx, cz)?.type} na frente da porta`, `${pos} em ${cx},${cz}`);
    }
    must(reach(door.cx, door.cz), 'porta inalcançável desde o início', pos);
  }
  const amount = (test) => MAP.objects.filter(test).length;
  for (const type of ['house', 'townhall', 'pharmacy', 'florist', 'grocer', 'stall_fish', 'stall_food', 'fountain']) {
    must(amount((o) => o.type === type) === 1, `devia ter 1 ${type}, tem ${amount((o) => o.type === type)}`);
    must(world.building?.(type)?.obj?.type === type, `world.building('${type}') não achou`);
  }
  const cottages = amount((o) => o.type.startsWith('cottage_'));
  must(cottages >= 3 && cottages <= 4, `${cottages} chalés, contrato pede 3 a 4`);

  // A ilha antiga continua lá, na posição OLD_OFFSET.
  if (must(Number.isInteger(OLD_OFFSET?.x) && Number.isInteger(OLD_OFFSET?.z), 'map.js não exporta OLD_OFFSET {x,z}')) {
    must(house.cx === OLD_HOUSE.cx + OLD_OFFSET.x && house.cz === OLD_HOUSE.cz + OLD_OFFSET.z, `casa em ${house.cx},${house.cz} não bate com OLD_OFFSET`);
    let old = 0, lost = 0, moved = 0;
    OLD_ROWS.forEach((row, cz) => [...row].forEach((c, cx) => {
      if (c === '.') return;
      const h = world.h(cx + OLD_OFFSET.x, cz + OLD_OFFSET.z), was = 'GC'.includes(c) ? 2 : c === 'H' ? 3 : 1;
      old++;
      if (h === 0) lost++; else if (h !== was) moved++;
    }));
    must(lost === 0, `${lost} de ${old} células da ilha antiga viraram água`);
    should(moved === 0, `${moved} células da ilha antiga mudaram de nível`);
  }

  // A ilha da 0.6 está inteira em OFFSET_V2: nada virou água nem mudou de nível.
  if (must(Number.isInteger(OFFSET_V2?.x / 4) && Number.isInteger(OFFSET_V2?.z / 4), 'OFFSET_V2 devia ser múltiplo de 4')) {
    V2_ROWS.forEach((row, cz) => [...row].forEach((c, cx) => {
      if (c === '.') return;
      const x = cx + OFFSET_V2.x, z = cz + OFFSET_V2.z, was = 'GCKMFP'.includes(c) ? 2 : 'HN'.includes(c) ? 3 : 1;
      must(world.h(x, z) === was, `terra da 0.6 no nível ${world.h(x, z)}, era ${was}`, `${x},${z}`);
    }));
  }

  // Início e pontos.
  must(world.h(spawn.cx, spawn.cz) > 0 && !world.blocked(spawn.cx, spawn.cz), 'início em lugar inválido', `${spawn.cx},${spawn.cz}`);
  for (const name of ['praia', 'jardim', 'praca', 'mirante', 'casaCoelho', 'casaRaposa', 'vila', 'prefeitura', 'farmacia', 'floricultura',
    'hortifruti', 'pesca', 'lanches', 'pier', 'bosque', 'lago', 'casaCapivara', 'casaGato', 'casaCoruja', 'casaOvelha', 'casaPorco', 'casaUrso', 'casaCachorra',
    'pomar', 'praiaLeste', 'pierLeste', 'praiaRosa']) must(MAP.points[name], `falta o ponto ${name}`);
  const spots = new Map();
  for (const [name, p] of Object.entries(MAP.points)) {
    must(!spots.has(`${p.cx},${p.cz}`), `ponto ${name} na mesma célula de ${spots.get(`${p.cx},${p.cz}`)}`, `${p.cx},${p.cz}`);
    spots.set(`${p.cx},${p.cz}`, name);
    const pos = `${p.cx},${p.cz}`;
    must(world.h(p.cx, p.cz) > 0 && !world.blocked(p.cx, p.cz), `ponto ${name} em água ou bloqueado`, pos);
    should(!world.objectAt(p.cx, p.cz), `ponto ${name} em cima de ${world.objectAt(p.cx, p.cz)?.type}`, pos);
    const way = reach(p.cx, p.cz);
    if (!must(way, `ponto ${name} inalcançável`, pos)) continue;
    let prev = way[0];
    must(prev[0] === spawn.cx && prev[1] === spawn.cz && same(way.at(-1), [p.cx, p.cz]), `caminho até ${name} não liga as pontas`, pos);
    for (const c of way.slice(1)) {
      must(Math.abs(c[0] - prev[0]) + Math.abs(c[1] - prev[1]) === 1 && Math.abs(world.h(...c) - world.h(...prev)) <= 1
        && !world.blocked(...c) && world.h(...c) > 0, `passo inválido no caminho até ${name}`, c.join());
      prev = c;
    }
  }
  // Pontos das lojas: perto do balcão, sem tapar a célula de uso.
  for (const { def, door } of withDoor(MAP.objects)) {
    const p = MAP.points[def.loja ?? (def.acao === 'prefeitura' ? 'prefeitura' : '')];
    if (!p) continue;
    const name = def.loja ?? 'prefeitura', pos = `${p.cx},${p.cz}`;
    must(p.cx !== door.cx || p.cz !== door.cz, `ponto ${name} tapa a porta`, pos);
    must(Math.abs(p.cx - door.cx) <= 2 && Math.abs(p.cz - door.cz) <= 1, `ponto ${name} longe da porta em ${door.cx},${door.cz}`, pos);
  }

  // Passagem de 2 células da praça da vila até cada porta da vila.
  const open = (x, z) => world.h(x, z) > 0 && !world.blocked(x, z);
  const block = (x, z) => open(x, z) && open(x + 1, z) && open(x, z + 1) && open(x + 1, z + 1);
  const vila = MAP.points.vila;
  if (vila) {
    const seen = new Set(), queue = [];
    const push = (x, z) => { if (block(x, z) && !seen.has(idx(x, z))) { seen.add(idx(x, z)); queue.push([x, z]); } };
    for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) push(vila.cx + dx, vila.cz + dz);
    for (let q = 0; q < queue.length; q++) for (const [dx, dz] of DIRS) push(queue[q][0] + dx, queue[q][1] + dz);
    for (const { o, def, door } of withDoor(MAP.objects)) {
      if (def.acao !== 'loja' && def.acao !== 'prefeitura') continue;
      should([[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dz]) => seen.has(idx(door.cx + dx, door.cz + dz))), 'sem caminho de 2 células desde a praça da vila', `${o.type} ${door.cx},${door.cz}`);
    }
    for (const name of ['pomar', 'praiaLeste', 'pierLeste', 'praiaRosa', 'praia', 'pier']) {
      const p = MAP.points[name];
      must(p && [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dz]) => seen.has(idx(p.cx + dx, p.cz + dz))), 'sem caminho de 2 células desde a praça da vila', name);
    }
    // A volta pelo norte: a ponte liga o bosque ao pomar sem passar pela vila.
    const loop = world.path(MAP.points.bosque.cx, MAP.points.bosque.cz, MAP.points.pomar.cx, MAP.points.pomar.cz);
    must(loop?.length <= 45, `do bosque ao pomar são ${loop?.length} células`);
  }

  // Lago de água doce e píer de madeira com mar ao alcance da vara.
  const salty = seaCells(world);
  let fresh = 0, deck = 0, dockable = 0;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    if (world.h(x, z) === 0) { if (!salty.has(idx(x, z))) fresh++; continue; }
    if (world.kind(x, z) !== 9) continue;
    deck++;
    if (reach(x, z) && DIRS.some(([dx, dz]) => [1, 2, 3].some((k) => inMap(x + dx * k, z + dz * k) && salty.has(idx(x + dx * k, z + dz * k))))) dockable++;
  }
  must(fresh >= 4, `lago com ${fresh} células de água doce`);
  must(deck >= 4 && dockable > 0, `píer com ${deck} células de madeira, ${dockable} perto do mar`);

  const sea = findCell((x, z) => world.h(x, z) === 0);
  must(reach(...sea) === null, 'path chegou na água', sea.join());

  // Todo objeto precisa de uma célula vizinha alcançável (ou dele mesmo, se não bloqueia).
  for (const o of world.objects) {
    if (isBuilding(o.type)) continue; // portas já conferidas
    const pos = `${o.cx},${o.cz}`;
    // cerca de canto pode ficar cercada por outras: não atrapalha ninguém
    (o.type.startsWith('fence') ? should : must)(DIRS.some(([dx, dz]) => reach(o.cx + dx, o.cz + dz)), `${o.type} sem acesso`, pos);
    if (['sellbox', 'mailbox', 'bench'].includes(o.type)) {
      const [dx, dz] = DIRS[o.rot];
      should(reach(o.cx + dx, o.cz + dz), `frente de ${o.type} bloqueada`, pos);
    }
    if (isFlower(o) || o.type === 'tree') should(isGrass(world.kind(o.cx, o.cz)), `${o.type} fora da grama`, pos);
    if (o.type === 'shell') should([1, 19].includes(world.kind(o.cx, o.cz)), 'concha fora da areia', pos);
  }

  // Contagens do contrato.
  const trees = amount((o) => ['tree', 'palm', 'pine'].includes(o.type)), flowers = amount(isFlower), shells = amount((o) => o.type === 'shell');
  // Limites da 0.3 (26 e 45) na medida do mapa novo, mais o pomar.
  must(trees >= 8 && trees <= 58, `${trees} árvores, limite 58`);
  must(flowers >= 12 && flowers <= 68, `${flowers} flores, limite 68`);
  must(same([...FRUTAS].sort(), ['banana', 'cherry', 'orange', 'peach', 'pear']), `frutas: ${FRUTAS}`);
  for (const f of [undefined, ...FRUTAS]) {
    const n = amount((o) => o.type === 'tree' && o.fruta === f && o.stage === 2 && o.fruit > 0);
    must(n >= 2, `${n} árvore(s) adulta(s) de ${f ?? 'maçã'}, contrato pede 2`);
  }
  must(shells <= RULES.maxShells, `${shells} conchas, limite ${RULES.maxShells}`);
  for (const type of ['sellbox', 'mailbox']) must(amount((o) => o.type === type) === 1, `devia ter 1 ${type}`);
  should(new Set(world.kinds.filter((k, i) => world.heights[i] > 0)).size >= 6, 'o mapa usa menos de 6 pisos diferentes');

  // Quem bloqueia e quem não bloqueia.
  const lab = createWorld(MAP);
  for (const type of [...HARD, ...SOFT]) {
    const c = findCell((x, z) => lab.canPlace(x, z));
    const o = lab.add({ type, cx: c[0], cz: c[1], rot: 0 });
    if (must(o, `world.add recusou o tipo ${type}`)) must(lab.blocked(...c) === HARD.includes(type), `${type} ${HARD.includes(type) ? 'devia' : 'não devia'} bloquear`);
  }

  // Fruta da árvore: só as conhecidas, só em árvore, e volta do save.
  const spot = () => findCell((x, z) => lab.canPlace(x, z));
  for (const fruta of [...FRUTAS, 'fruit', 'uva', 7, null, undefined]) {
    const [cx, cz] = spot(), good = FRUTAS.includes(fruta), o = lab.add({ type: 'tree', cx, cz, stage: 2, fruit: 1, fruta });
    must(o && (good ? o.fruta === fruta : !('fruta' in o)), `árvore com fruta ${fruta} ficou com ${o?.fruta}`);
    must(createWorld(MAP, clone(lab.serialize())).objectAt(cx, cz)?.fruta === (good ? fruta : undefined), `fruta ${fruta} não voltou do save`);
  }
  must(!('fruta' in (lab.add({ type: 'bush', cx: spot()[0], cz: spot()[1], fruta: 'pear' }) ?? { fruta: 1 })), 'arbusto com fruta');

  // Vizinhos: os 9 do contrato; agenda aponta para lugares e atividades que existem.
  must(same([...NPCS.map((n) => n.id)].sort(), [...NPC_IDS].sort()), `vizinhos: ${NPCS.map((n) => n.id)}`);
  const NAMES = { coelho: 'Pipoca', raposa: 'Tobias', capivara: 'Barnabé', gato: 'Nino', coruja: 'Olívia', ovelha: 'Flora', porco: 'Chico', urso: 'Tião', cachorra: 'Mel' };
  const KEEPERS = { gato: 'pesca', coruja: 'farmacia', ovelha: 'floricultura', porco: 'hortifruti', urso: 'lanches' };
  for (const npc of NPCS) {
    must(npc.model === npc.id && npc.nome?.includes(NAMES[npc.id]), `modelo ${npc.model} ou nome ${npc.nome} fora do contrato`, npc.id);
    must(npc.voz >= 0.5 && npc.voz <= 2, `voz inválida: ${npc.voz}`, npc.id);
    must(npc.loja === KEEPERS[npc.id], `loja ${npc.loja}, esperado ${KEEPERS[npc.id]}`, npc.id);
    if (KEEPERS[npc.id]) for (let h = 8; h < 18; h++) {
      const now = npc.agenda.filter((a) => a.h <= h).at(-1) ?? npc.agenda.at(-1);
      for (const v of [now, now?.ou].filter(Boolean)) must(v.ponto === npc.loja, `às ${h}h está em ${v.ponto}, devia estar na loja`, npc.id);
    }
    must(MAP.points[npc.casa], `casa inexistente: ${npc.casa}`, npc.id);
    let last = -1;
    for (const a of npc.agenda) {
      must(a.h > last && a.h < 24, 'agenda fora de ordem', `${npc.id} ${a.h}h`);
      last = a.h;
      for (const v of [a, a.ou].filter(Boolean)) {
        must(MAP.points[v.ponto], `ponto inexistente: ${v.ponto}`, `${npc.id} ${a.h}h`);
        for (const x of v.fazer) must(ATIVIDADES[x], `atividade inexistente: ${x}`, `${npc.id} ${a.h}h`);
      }
    }
  }
}

// ==================== 2. REGRAS DO TERRENO ====================
function checkRules() {
  const original = clone(MAP);
  const events = makeEvents();
  let fired = 0, lastEvent = null;
  events.on('terrain', (d) => { fired++; lastEvent = d; });
  const w = createWorld(MAP, null, events);
  const open = (cx, cz) => !inRing(cx, cz) && !w.objectAt(cx, cz) && !atDoor(w, cx, cz);

  // Cada motivo de recusa, com os outros fora do caminho.
  const tree = w.objects.find((o) => o.type === 'tree');
  const grass = findCell((x, z) => open(x, z) && w.h(x, z) === 1 && w.kind(x, z) === 0);
  const other = w.objects.find((o) => o.type === 'townhall');
  const water = findCell((x, z) => open(x, z) && w.h(x, z) === 0);
  const high = findCell((x, z) => open(x, z) && w.h(x, z) === 3);
  must(high, 'o mapa não tem célula livre no nível 3 para testar');
  const cases = {
    'operação inválida': ['voar', ...grass],
    'anel externo': ['raise', 0, 5],
    casa: ['raise', w.house.cx + 1, w.house.cz + 1],
    'frente da porta': ['lower', w.house.door.cx, w.house.door.cz],
    objeto: ['floor', tree.cx, tree.cz, [], 7],
    'alguém na célula': ['raise', ...grass, [grass]],
    'nível máximo': high && ['raise', ...high],
    'já é água': ['lower', ...water],
    'piso na água': ['floor', ...water, [], 7],
    'mesmo piso': ['floor', ...grass, [], 0],
  };
  const reasons = new Map();
  const before = clone(w.serialize());
  for (const [name, args] of Object.entries(cases)) {
    if (!args) continue;
    const pos = args.slice(1, 3).join();
    const r = w.canEdit(...args);
    must(r.ok === false, `canEdit aceitou: ${name}`, pos);
    must(typeof r.reason === 'string' && r.reason.length > 0, `recusa sem motivo: ${name}`, pos);
    must(!reasons.has(r.reason), `mesmo motivo para "${name}" e "${reasons.get(r.reason)}": ${r.reason}`, pos);
    reasons.set(r.reason, name);
    must(w.edit(...args).ok === false, `edit aceitou: ${name}`, pos);
  }
  must(w.canEdit('floor', ...grass, [], 0).reason === 'Já é esse piso.', `motivo do piso repetido: ${w.canEdit('floor', ...grass, [], 0).reason}`);
  must(!w.canEdit('path', ...grass, [], 2).ok, 'a operação antiga path ainda é aceita');
  for (const k of [-1, KINDS.length, ARADA, PONTE, 1.5, NaN, null, undefined, '2']) must(!w.canEdit('floor', ...grass, [], k).ok, `floor aceitou o piso ${k}`);
  if (other) must(!w.canEdit('floor', other.cx + 1, other.cz + 1, [], 7).ok, 'piso debaixo da prefeitura');
  for (const op of OPS) {
    for (let i = 0; i < N; i++) {
      for (const [x, z] of [[i, 0], [i, N - 1], [0, i], [N - 1, i]]) must(!w.canEdit(op, x, z, [], 7).ok, `${op} no anel externo`, `${x},${z}`);
    }
    for (const { o, door } of withDoor(w.objects)) {
      for (let i = -1; i <= 1; i++) must(!w.canEdit(op, door.cx + i, door.cz, [], 7).ok, `${op} na frente de ${o.type}`, `${door.cx + i},${door.cz}`);
    }
    for (const [x, z] of [[-1, 5], [5, N], [99, 99]]) must(!w.canEdit(op, x, z, [], 7).ok, `${op} fora do mapa`, `${x},${z}`);
  }
  must(same(before, w.serialize()) && fired === 0, 'edição recusada mudou o mundo ou emitiu evento');

  // Água -> 1 -> 2 -> 3 -> recusa -> ... -> água.
  const at = water.join();
  for (let level = 1; level <= 3; level++) {
    must(w.edit('raise', ...water).ok && w.h(...water) === level, `raise não chegou ao nível ${level}`, at);
    must(w.topY(...water) === level * LEVEL_H && w.groundY(cellX(water[0]), cellZ(water[1])) === level * LEVEL_H, 'topY/groundY não batem', at);
    if (level === 1) must(w.kind(...water) === 1, 'água que subiu devia virar areia', at);
    must(lastEvent?.op === 'raise' && lastEvent.cx === water[0] && lastEvent.cz === water[1], 'evento terrain errado', at);
  }
  must(!w.edit('raise', ...water).ok && w.h(...water) === 3, 'passou do nível 3', at);
  for (let level = 2; level >= 0; level--) must(w.edit('lower', ...water).ok && w.h(...water) === level, `lower não chegou ao nível ${level}`, at);
  must(!w.edit('lower', ...water).ok && w.h(...water) === 0, 'desceu abaixo da água', at);
  for (let i = 1; i <= PISOS; i++) {
    const k = i % PISOS;
    must(w.edit('floor', ...grass, [], k).ok && w.kind(...grass) === k && w.h(...grass) === 1, `floor devia dar piso ${k}`, grass.join());
    must(lastEvent?.op === 'floor' && lastEvent.cx === grass[0] && lastEvent.cz === grass[1], 'evento terrain do piso errado', grass.join());
  }

  // 3000 edições aleatórias contra uma regra escrita à parte.
  const rnd = seeded(7);
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const allowed = (op, cx, cz, occ, k) => !inRing(cx, cz) && !atDoor(w, cx, cz) && !atObra(cx, cz)
    && !w.objects.some((o) => covers(o, cx, cz)) && !(w.h(cx, cz) > 0 && w.kind(cx, cz) === PONTE)
    && !occ.some((c) => c[0] === cx && c[1] === cz)
    && (op === 'raise' ? w.h(cx, cz) < 3 : w.h(cx, cz) > 0 && (op === 'lower' || w.kind(cx, cz) !== k));
  let accepted = 0, failed = 0;
  for (let i = 0; i < 3000 && failed < 5; i++) {
    const op = OPS[int(0, 2)], floor = int(0, PISOS - 1);
    const cx = int(-1, N), cz = int(-1, N), occ = [[int(1, N - 2), int(1, N - 2)], rnd() < 0.1 ? [cx, cz] : [0, 0]];
    const h0 = w.heights.slice(), k0 = w.kinds.slice();
    const want = allowed(op, cx, cz, occ, floor);
    const r = w.edit(op, cx, cz, occ, floor);
    if (r.ok) accepted++;
    const target = inMap(cx, cz) ? idx(cx, cz) : -1;
    let good = r.ok === want;
    for (let k = 0; k < N * N; k++) {
      let eh = h0[k], ek = k0[k];
      if (want && k === target) {
        if (op === 'floor') ek = floor;
        else {
          if (eh === 0 || (op === 'lower' && eh === 1)) ek = 1;
          eh += op === 'raise' ? 1 : -1;
        }
      }
      if (w.heights[k] !== eh || w.kinds[k] !== ek) good = false;
    }
    if (!must(good, `edição ${i} (${op}) quebrou as regras; aceita=${r.ok}, esperado=${want}`, `${cx},${cz}`)) failed++;

    // De vez em quando põe ou tira objetos, para as células mudarem de situação.
    if (i % 25 === 0) {
      const ox = int(0, N - 1), oz = int(0, N - 1);
      if (w.canPlace(ox, oz)) {
        must(w.h(ox, oz) > 0 && !atDoor(w, ox, oz) && !inBuilding(w, ox, oz), 'canPlace aceitou lugar ruim', `${ox},${oz}`);
        must(w.add({ type: ['fence', 'flower_red', 'tree', 'rock', ...HARD, ...SOFT][int(0, 14)], cx: ox, cz: oz, rot: int(0, 3) }), 'add recusou um lugar livre', `${ox},${oz}`);
      }
    } else if (i % 40 === 1) {
      const o = w.objects[int(1, w.objects.length - 1)];
      if (o && !isBuilding(o.type) && o.type !== 'placa_ilha') must(w.remove(o.id) && !w.find(o.id) && !w.objectAt(o.cx, o.cz), 'remove deixou resto', `${o.cx},${o.cz}`);
    }
  }
  must(accepted > 400, `só ${accepted} edições aceitas: teste fraco`);
  for (const o of w.objects) {
    must(w.h(o.cx, o.cz) > 0, `${o.type} na água depois das edições`, `${o.cx},${o.cz}`);
    must(w.objectAt(o.cx, o.cz) === o && w.find(o.id) === o, `${o.type} fora da grade`, `${o.cx},${o.cz}`);
  }
  must(w.add({ type: 'rock', cx: w.house.cx, cz: w.house.cz }) === null, 'add aceitou pedra dentro da casa');

  // Salvar e carregar.
  const uniqueIds = (world) => new Set(world.objects.map((o) => o.id)).size === world.objects.length;
  const saved = clone(w.serialize());
  const w2 = createWorld(MAP, clone(saved));
  const sorted = (s) => ({ ...s, objects: [...s.objects].sort((a, b) => a.id - b.id) });
  must(same(sorted(saved), sorted(clone(w2.serialize()))), 'serialize -> createWorld não devolve o mesmo mundo');
  must(saved.kinds.length === N * N && saved.heights.length === N * N && [...saved.kinds].every((c, i) => parseInt(c, 36) === w.kinds[i]), 'kinds devia ter 1 letra em base 36 por célula');
  must(new Set(saved.kinds).size > 10, 'teste fraco: poucos pisos no save');
  must(uniqueIds(w) && uniqueIds(w2), 'ids repetidos');
  const oldIds = new Set(w2.objects.map((o) => o.id));
  for (let i = 0; i < 5; i++) {
    const c = findCell((x, z) => w2.canPlace(x, z));
    const o = c && w2.add({ type: 'fence', cx: c[0], cz: c[1] });
    if (must(o, 'sem lugar para pôr objeto depois de carregar')) must(!oldIds.has(o.id), `id ${o.id} repetido depois de carregar`, c.join());
    if (o) oldIds.add(o.id);
  }
  const twins = clone(createWorld(MAP).serialize());
  twins.objects.forEach((o) => { o.id = 1; });
  must(uniqueIds(createWorld(MAP, twins)), 'save com ids iguais não foi corrigido');
  for (const bad of [{}, { heights: '12' }, { ...saved, kinds: 'x' }, { ...saved, objects: [] }, { ...saved, objects: null }]) {
    must(createWorld(MAP, bad).objects.length === MAP.objects.length, 'save estragado devia voltar ao mapa inicial');
  }
  must(same(original, clone(MAP)), 'MAP foi alterado pelo world.js');
}

// ==================== 3. SISTEMAS ====================
function checkSystems() {
  const STEP = 0.05;
  const grassFor = (ctx) => findCell((x, z) => ctx.world.canPlace(x, z) && ctx.world.kind(x, z) === 0);
  const plantOne = (ctx, id) => {
    ctx.state.inv[id] = (ctx.state.inv[id] ?? 0) + 1;
    const c = grassFor(ctx);
    const r = ctx.systems.plant(id, ...c);
    must(r.ok && r.obj && ctx.world.objectAt(...c) === r.obj, `não plantou ${id}: ${r.reason}`, c.join());
    return r.obj;
  };

  { // Relógio e virada natural.
    const ctx = fakeCtx({ state: { minutes: 1430 } }), s = ctx.systems;
    const tree = plantOne(ctx, 'seed_tree');
    must(tree.stage === 0 && s.water(tree) === true && s.water(tree) === false, 'regar duas vezes devia valer só uma');
    for (let i = 0; i < 400; i++) s.update(STEP); // 40 minutos de jogo
    must(ctx.state.day === 2 && ctx.count('day') === 1, `virada natural: dia ${ctx.state.day}, ${ctx.count('day')} eventos`);
    must(tree.stage === 1 && !tree.watered, `virada natural: estágio ${tree.stage}, esperado 1`);
    must(Math.abs(ctx.state.minutes - 30) < 0.2, `relógio em ${f2(ctx.state.minutes)} min, esperado 30`);
    s.sleep();
    must(tree.stage === 1, 'cresceu sem ser regada');
    const t = ctx.state.minutes;
    for (const dt of [0, -1, NaN, Infinity, undefined]) s.update(dt);
    must(ctx.state.minutes === t, 'dt inválido mexeu no relógio');
  }
  { // Cama: um só crescimento, mesmo colado na meia-noite.
    const ctx = fakeCtx({ state: { minutes: 1439.9 } }), s = ctx.systems;
    const tree = plantOne(ctx, 'seed_tree');
    s.water(tree);
    s.sleep();
    must(ctx.state.day === 2 && ctx.state.minutes === 420 && s.clock() === '07:00', `sleep: dia ${ctx.state.day}, ${s.clock()}`);
    for (let i = 0; i < 200; i++) s.update(STEP);
    must(ctx.state.day === 2 && ctx.count('day') === 1 && ctx.count('sleep') === 1, 'sleep virou o dia mais de uma vez');
    must(tree.stage === 1, `sleep: estágio ${tree.stage}, esperado 1`);
    // Segue até adulta e dá frutas no dia seguinte.
    s.water(tree);
    s.sleep();
    must(tree.stage === 2 && ctx.world.blocked(tree.cx, tree.cz), `árvore no estágio ${tree.stage}, esperado 2`);
    s.sleep();
    must(tree.fruit === 3, `árvore adulta com ${tree.fruit} frutas, esperado 3`);
    s.water(tree);
    s.sleep();
    must(tree.stage === 2 && tree.fruit === 3, 'árvore passou do estágio adulto');
  }
  { // Uma hora por vez, na ordem certa.
    const ctx = fakeCtx();
    for (let i = 0; i < 14405; i++) ctx.systems.update(STEP);
    const hours = ctx.log.filter((e) => e.name === 'hour').map((e) => e.data.hour);
    must(same(hours, Array.from({ length: 24 }, (_, i) => (9 + i) % 24)), `horas emitidas: ${hours.join(' ')}`);
    must(ctx.state.day === 2, `24 h de jogo: dia ${ctx.state.day}`);
    for (const [m, night] of [[0, true], [359, true], [360, false], [720, false], [1079, false], [1080, true]]) {
      ctx.state.minutes = m;
      must(ctx.systems.isNight() === night, `isNight errado às ${ctx.systems.clock()}`);
    }
  }
  { // Plantar: recusas não gastam nada.
    const ctx = fakeCtx({ state: { inv: { seed_red: 1, seed_tree: 1, fence: 1, fruit: 1 } } }), { systems: s, world: w } = ctx;
    const g = grassFor(ctx);
    const water = findCell((x, z) => w.h(x, z) === 0);
    const sand = findCell((x, z) => w.canPlace(x, z) && w.kind(x, z) === 1);
    const busy = w.objects.find((o) => o.type === 'rock');
    const inv = clone(ctx.state.inv), total = w.objects.length;
    const refuse = (name, id, c) => {
      const r = s.plant(id, ...c);
      must(r.ok === false && r.reason, `plantar devia recusar: ${name}`, c.join());
    };
    refuse('água', 'seed_red', water);
    refuse('areia', 'seed_red', sand);
    refuse('célula ocupada', 'seed_red', [busy.cx, busy.cz]);
    refuse('frente da porta', 'seed_red', [w.house.door.cx, w.house.door.cz]);
    refuse('item que não se planta', 'fruit', g);
    refuse('item sem estoque', 'seed_blue', g);
    refuse('item inexistente', 'nada', g);
    refuse('nome herdado', 'toString', g);
    refuse('fora do mapa', 'seed_red', [-1, 99]);
    ctx.playerCell = g;
    refuse('jogador na célula', 'seed_red', g);
    ctx.playerCell = [-9, -9];
    ctx.npcCells = [g];
    refuse('vizinho na célula', 'seed_red', g);
    ctx.npcCells = [];
    must(same(inv, ctx.state.inv) && w.objects.length === total, 'plantio recusado gastou item ou criou objeto');
    const f = s.plant('fence', ...sand);
    must(f.ok && !ctx.state.inv.fence, 'cerca devia caber na areia e sair da mochila', sand.join());
    must(s.collect(f.obj) && !s.collect(f.obj) && ctx.state.inv.fence === 1, 'cerca recolhida duas vezes ou perdida');

    // Muda não nasce em cima de alguém e segue regada.
    const tree = s.plant('seed_tree', ...g).obj;
    s.water(tree);
    ctx.playerCell = g;
    s.sleep();
    must(tree.stage === 0 && tree.watered, 'árvore cresceu em cima do jogador', g.join());
    ctx.playerCell = [-9, -9];
    s.sleep();
    must(tree.stage === 1, 'árvore não cresceu depois que o jogador saiu', g.join());
  }
  // Árvores de fruta, catálogo e economia: cada semente dá a árvore, a fruta e a semente de volta.
  for (const seed of Object.keys(ITEMS).filter((id) => ITEMS[id].planta === 'tree')) {
    const ctx = fakeCtx({ state: { inv: {} } }), s = ctx.systems, f = ITEMS[seed].fruta ?? 'fruit', o = plantOne(ctx, seed);
    must((o.fruta ?? 'fruit') === f, `plantou ${o.fruta}`, seed);
    for (let i = 0; i < 3; i++) { s.water(o); s.sleep(); }
    must(s.shakeTree(o) === 3 && ctx.state.inv[f] === 3, `sacudir não deu 3 ${f}`, seed);
    must(s.uproot(o) && ctx.state.inv[seed] === 1 && ctx.state.visto?.[f], 'arrancar não devolveu a semente certa', seed);
    must(ITEMS[seed].compra >= 4 * 3 * ITEMS[f].venda, 'semente se paga rápido demais', seed);
    if (!must(typeof s.catalog === 'function', 'sistemas sem catalog()', seed)) continue;
    const cat = s.catalog();
    must(cat.length === Object.keys(ITEMS).length && cat.find((x) => x.id === f).visto, 'catálogo incompleto', seed);
  }

  { // Colher, guardar e sacudir.
    const ctx = fakeCtx({ state: { inv: {} } }), { systems: s, world: w } = ctx;
    const flower = plantOne(ctx, 'seed_red');
    must(s.collect(flower) === false && w.find(flower.id), 'colheu um broto');
    s.water(flower);
    s.sleep();
    must(flower.stage === 1, `flor no estágio ${flower.stage}, esperado 1`);
    must(s.collect(flower) === true && s.collect(flower) === false && ctx.state.inv.flower === 1, 'flor colhida duas vezes');
    must(s.water(flower) === false, 'regou uma flor que já saiu');
    const shell = w.objects.find((o) => o.type === 'shell');
    must(s.collect(shell) === true && s.collect(shell) === false && ctx.state.inv.shell === 1, 'concha colhida duas vezes');
    for (const type of [...Object.keys(BUILDINGS), 'sellbox', 'mailbox', 'rock', 'bush', 'tree', 'palm', 'pine']) {
      const o = w.objects.find((x) => x.type === type);
      if (o) {
        must(s.collect(o) === false && w.find(o.id), `collect levou embora ${type}`, `${o.cx},${o.cz}`);
        if (isBuilding(type)) must(!s.uproot(o) && w.find(o.id), `uproot arrancou ${type}`, `${o.cx},${o.cz}`);
      }
    }
    for (const type of ['bush', 'palm', 'pine']) {
      const o = w.objects.find((x) => x.type === type);
      if (o) must(s.uproot(o) && !w.find(o.id), `não deu para arrancar ${type}`, `${o.cx},${o.cz}`);
    }
    must(ctx.bagged.some(([id]) => id === 'flower') && ctx.bagged.some(([id]) => id === 'shell'), `a bolsa não foi chamada ao colher: ${JSON.stringify(ctx.bagged)}`);
    must(s.collect(null) === false && s.collect({ id: 9999, type: 'shell' }) === false, 'collect aceitou objeto inexistente');

    const adult = w.objects.find((o) => o.type === 'tree' && !o.fruta && o.stage === 2 && o.fruit === 3);
    must(s.shakeTree(adult) === 3 && s.shakeTree(adult) === 0 && ctx.state.inv.fruit === 3, 'sacudir duas vezes deu frutas a mais');
    must(ctx.count('shake') === 1, 'evento shake sem fruta caindo');
    must(ctx.bagged.some(([id]) => id === 'fruit'), 'a bolsa não foi chamada ao sacudir');
    const young = w.objects.find((o) => o.type === 'tree' && o.stage < 2);
    if (young) must(s.shakeTree(young) === 0, 'árvore nova deu fruta', `${young.cx},${young.cz}`);
    s.sleep();
    must(adult.fruit === 3, 'frutas não voltaram no dia seguinte');
    must(ctx.state.stats.frutas === 3 && ctx.state.stats.conchas === 1, `contadores errados: ${JSON.stringify(ctx.state.stats)}`);
  }
  { // Conchas: limite, lugar certo e ilha sem areia.
    const ctx = fakeCtx(), w = ctx.world;
    for (let i = 0; i < 10; i++) {
      for (const o of w.objects.filter((x) => x.type === 'shell').slice(0, i % 5)) w.remove(o.id);
      ctx.systems.sleep();
      const shells = w.objects.filter((o) => o.type === 'shell');
      must(shells.length === RULES.maxShells, `${shells.length} conchas no dia novo, esperado ${RULES.maxShells}`);
      for (const o of shells) must(w.h(o.cx, o.cz) === 1 && [1, 19].includes(w.kind(o.cx, o.cz)), 'concha fora da praia', `${o.cx},${o.cz}`);
    }
    const saved = clone(createWorld(MAP).serialize());
    saved.kinds = '0'.repeat(N * N);
    saved.objects = saved.objects.filter((o) => o.type !== 'shell');
    const dry = fakeCtx({ saved });
    dry.systems.sleep();
    must(dry.state.day === 2 && !dry.world.objects.some((o) => o.type === 'shell'), 'concha nasceu sem areia livre');
  }
  { // Valores inválidos.
    const ctx = fakeCtx({ state: { coins: 50, inv: { fruit: 2 } } }), s = ctx.systems, st = ctx.state;
    for (const n of [0, -1, NaN, Infinity, 0.5, '3', null]) {
      s.addItem('fruit', n);
      must(st.inv.fruit === 2, `addItem(fruit, ${n}) mudou o estoque para ${st.inv.fruit}`);
      must(s.takeItem('fruit', n) === false && st.inv.fruit === 2, `takeItem(fruit, ${n}) passou`);
    }
    for (const id of ['nada', 'toString', '__proto__', undefined]) s.addItem(id, 1);
    must(same(Object.keys(st.inv), ['fruit']), `item inexistente entrou: ${Object.keys(st.inv)}`);
    must(s.takeItem('fruit', 3) === false && st.inv.fruit === 2 && s.takeItem('toString', 1) === false, 'takeItem sem estoque passou');
    must(s.takeItem('fruit', 2) === true && !st.inv.fruit, 'takeItem não zerou o estoque');
    for (const n of [NaN, Infinity, -Infinity, undefined, 'x']) {
      s.addCoins(n);
      must(st.coins === 50, `addCoins(${n}) deixou ${st.coins} moedas`);
    }
    must(s.addCoins(-9999) === -50 && st.coins === 0, `saldo negativo: ${st.coins}`);
    s.addFriend('coelho', NaN);
    must(st.friendship.coelho === 0, `amizade virou ${st.friendship.coelho} com NaN`);
    must(s.addFriend('coelho', 999) === 100 && s.addFriend('coelho', 5) === 100, 'amizade passou de 100');
    must(s.addFriend('coelho', -999) === 0, 'amizade abaixo de 0');

    const bad = fakeCtx({ state: { minutes: NaN, day: -4, coins: 'x', inv: { fruit: -3, shell: NaN, flower: 2.7 }, friendship: null, stats: { frutas: NaN } } });
    must(bad.state.minutes === 480 && bad.state.day === 1 && bad.state.coins === 0, 'save estragado não foi corrigido (tempo ou moedas)');
    must(same(bad.state.inv, { flower: 2 }) && bad.state.stats.frutas === 0, `save estragado: ${JSON.stringify(bad.state.inv)}`);
  }
}

/** Itens com efeito, coleção, prêmios e sorteio de peixes. */
/** Deserto: comer cura; o prefeito troca achados por melhorias na vila. */
function checkDesert() {
  const cura = [];
  const ctx = fakeCtx({ state: { inv: { fruit: 3, suco: 1, orange: 1 }, buff: {} } }), { state, systems, world } = ctx;
  must(systems.healing('fruit') === 0, 'fora do deserto a fruta cura');
  ctx.combate = { armado: true, vida: 3, max: 8, curar(n) { cura.push(n); this.vida = Math.min(this.max, this.vida + n); } };
  systems.useItem('fruit');
  must(same(cura, [2]) && ctx.combate.vida === 5 && state.inv.fruit === 2 && state.buff.correr > 0, 'fruta no deserto devia curar 1 coração e dar o gás');
  systems.useItem('suco');
  must(same(cura, [2, 4]) && ctx.combate.vida === 8 && !state.inv.suco, 'lanche no deserto devia curar 2 corações');
  systems.useItem('fruit');
  must(cura.length === 2 && state.inv.fruit === 1, 'de coração cheio, comer não cura');
  state.buff.correr = RULES.maxBuff; ctx.combate.vida = 7;
  must(systems.healing('fruit') === 1 && systems.useItem('fruit').ok && ctx.combate.vida === 8 && !state.inv.fruit, 'com o gás no máximo, devia poder comer para se curar');
  must(!systems.useItem('orange').ok && state.inv.orange === 1, 'sem nada a ganhar, a fruta devia ficar');
  ctx.combate = null;

  must(MELHORIAS.length === 3 && same(MELHORIAS.map((m) => m.pede), [{ flor_cacto: 3 }, { casca_dourada: 3 }, { areia_estelar: 3, ambar: 1 }]), 'custos das melhorias fora do contrato');
  for (const [cx, cz] of OBRAS) {
    must(!world.canPlace(cx, cz) && !world.edit('floor', cx, cz, [], 9).ok, 'lugar de melhoria não está guardado', `${cx},${cz}`);
    must(!world.objectAt(cx, cz) && world.h(cx, cz) === 1, 'lugar de melhoria ocupado no mapa', `${cx},${cz}`);
  }
  state.inv = { flor_cacto: 2, casca_dourada: 9, areia_estelar: 3 };
  for (const id of ['canteiro', 'estatua', 'nada', 'toString', undefined]) {
    const snap = clone(state);
    must(systems.entregar(id) === false && same(clone(state), snap), `entrega devia ser recusada: ${id}`);
  }
  state.inv.flor_cacto = 4; state.inv.ambar = 1;
  for (const [i, m] of MELHORIAS.entries()) {
    must(systems.melhorias()[i].pronto && !systems.melhorias()[i].feito, 'melhoria com tudo na mão não está pronta', m.id);
    must(systems.entregar(m.id) === true && state.vila[m.id] === true && systems.melhorias()[i].feito, 'não entregou', m.id);
    for (const o of m.obras) must(world.objects.some((p) => p.type === o.type && p.cx === o.cx && p.cz === o.cz), 'a obra não apareceu', m.id);
    must(systems.entregar(m.id) === false, 'entregou duas vezes', m.id);
  }
  must(same(state.inv, { flor_cacto: 1, casca_dourada: 6 }) && ctx.count('vila') === 3, `entregas gastaram errado: ${JSON.stringify(state.inv)}`);
  for (const o of world.objects.filter((p) => p.type.startsWith('vila_'))) must(!world.remove(o.id), 'dá para arrancar a melhoria da vila', o.type);
  must(!world.blocked(41, 24) && !world.blocked(40, 30) && world.blocked(38, 25) && world.blocked(35, 26), 'varal devia deixar passar; canteiro e estátua, não');
  for (const [n, q] of Object.entries(MAP.points)) must(world.path(world.spawn.cx, world.spawn.cz, q.cx, q.cz), `ponto ${n} inalcançável com a vila completa`);
  for (const { door } of withDoor(world.objects)) must(world.path(world.spawn.cx, world.spawn.cz, door.cx, door.cz), 'porta inalcançável com a vila completa', `${door.cx},${door.cz}`);

  // Num save antigo pode haver algo do jogador no lugar guardado: volta para a mochila.
  const old = createWorld(MAP).serialize();
  old.objects.push({ id: 999, type: 'lamp', cx: 38, cz: 25, rot: 0 }, { id: 998, type: 'flower_red', cx: 44, cz: 25, rot: 0, stage: 1 });
  const c2 = fakeCtx({ saved: old, state: { inv: { flor_cacto: 3 } } });
  must(c2.systems.entregar('canteiro') && same(c2.state.inv, { lamp: 1, seed_red: 1 }), `o que estava no lugar da obra: ${JSON.stringify(c2.state.inv)}`);
}

function checkCollection() {
  const STEP = 0.05;
  const run = (ctx, seconds) => { for (let t = 0; t < seconds; t += STEP) ctx.systems.update(STEP); };
  const ofType = (...tipos) => Object.keys(ITEMS).filter((id) => tipos.includes(ITEMS[id].tipo));

  // Comer e tomar remédio: gasta 1, liga o efeito e ele acaba.
  const span = {};
  for (const [id, tipo] of [...ofType('fruta').map((i) => [i, 'correr']), ['med_vitamina', 'correr'], ['med_cha', 'calma'], ['med_tonico', 'sorte']]) {
    const ctx = fakeCtx({ state: { inv: { [id]: 2 } } }), s = ctx.systems;
    must(s.buff(tipo) === false, `efeito ${tipo} ligado sem motivo`, id);
    const r = s.useItem(id);
    if (!must(r?.ok === true, `useItem recusou: ${r?.reason}`, id)) continue;
    must(ctx.state.inv[id] === 1, `sobraram ${ctx.state.inv[id]}, esperado 1`, id);
    must(s.buff(tipo) === true, `não ligou o efeito ${tipo}`, id);
    for (const other of ['correr', 'calma', 'sorte']) if (other !== tipo) must(!s.buff(other), `ligou também ${other}`, id);
    if (ITEMS[id].tipo === 'fruta') must(ctx.count('eat') === 1, 'sem evento eat', id);
    let t = 0;
    while (s.buff(tipo) && t < 400) { run(ctx, 1); t++; }
    span[id] = t;
    must(t > 1 && t < 400, `efeito ${tipo} durou ${t} s`, id);
    must(ctx.state.inv[id] === 1, 'o tempo gastou outro item', id);
  }
  for (const id of ['med_vitamina', 'med_cha', 'med_tonico']) must(Math.abs(span[id] - 90) <= 3, `efeito de ${span[id]} s reais, contrato pede 3 h de jogo (90 s)`, id);
  must(span.fruit < span.med_vitamina, `maçã dura ${span.fruit} s, devia ser menos que a vitamina`);
  for (const id of ofType('lanche')) {
    const ctx = fakeCtx({ state: { inv: { [id]: 1 } } });
    must(ctx.systems.useItem(id)?.ok && !ctx.state.inv[id] && ctx.count('eat') === 1, 'lanche não foi comido', id);
  }
  { // Recusas não gastam; semente e enfeite vão para a mão.
    const ctx = fakeCtx({ state: { inv: { shell: 1, seed_red: 1, fence: 1, med_adubo: 1 } } }), s = ctx.systems;
    for (const id of ['orange', 'nada', 'toString', '__proto__', undefined, null]) must(s.useItem(id)?.ok === false, `useItem aceitou ${id} sem ter`);
    must(s.useItem('shell')?.ok === false, 'concha não tem uso');
    must(s.useItem('med_adubo')?.ok === false, 'adubo sem planta à frente devia recusar');
    for (const id of ['seed_red', 'fence']) {
      const r = s.useItem(id);
      must(r?.ok && r.hold, `useItem devia pedir para segurar: ${JSON.stringify(r)}`, id);
    }
    must(same(ctx.state.inv, { shell: 1, seed_red: 1, fence: 1, med_adubo: 1 }), `gastou sem usar: ${JSON.stringify(ctx.state.inv)}`);
    const c = findCell((x, z) => ctx.world.canPlace(x, z) && isGrass(ctx.world.kind(x, z)));
    const tree = s.plant('seed_red', ...c).obj;
    ctx.front = c;
    must(s.useItem('med_adubo')?.ok && tree.stage === 1 && !ctx.state.inv.med_adubo, `adubo: estágio ${tree.stage}`);
    must(s.useItem('med_adubo')?.ok === false, 'adubo usado duas vezes');
  }
  { // Plantar em cada grama e recusar nos outros pisos.
    KINDS.forEach((k, i) => {
      const ctx = fakeCtx({ state: { inv: { seed_pink: 1 } } });
      const c = findCell((x, z) => ctx.world.canPlace(x, z) && !inRing(x, z) && ctx.world.kind(x, z) === 0);
      if (i) ctx.world.edit('floor', ...c, [], i);
      must(k.id === 'ponte' || ctx.systems.plant('seed_pink', ...c).ok === (isGrass(i) || i === ARADA), `plantar em ${k.id} devia dar ${isGrass(i) || i === ARADA}`);
    });
  }
  { // Coleção e prêmios.
    const ctx = fakeCtx({ state: { inv: {} } }), s = ctx.systems;
    const got = [];
    ctx.events.on('catch', (d) => got.push(d));
    s.addCatch('fish_tilapia');
    s.addCatch('fish_tilapia');
    must(ctx.state.inv.fish_tilapia === 2 && ctx.state.album.fish_tilapia === 2, `pegar 2 tilápias: ${JSON.stringify([ctx.state.inv, ctx.state.album])}`);
    must(got.length === 2 && got[0].id === 'fish_tilapia' && got[0].novo === true && !got[1].novo, `eventos catch: ${JSON.stringify(got)}`);
    must(s.album().find((a) => a.id === 'fish_tilapia')?.vezes === 2, 'album() não mostra a tilápia');
    s.addCatch('nada');
    must(!('nada' in ctx.state.album) && !('nada' in ctx.state.inv), 'bicho inexistente entrou no álbum');
    for (const id of ofType('peixe', 'bicho')) s.addCatch(id);
    const value = () => ctx.state.coins * 1000 + Object.values(ctx.state.inv).reduce((a, b) => a + b, 0);
    const before = value(), won = s.claimPrizes();
    must(Array.isArray(won) && won.length > 0 && value() > before, `coleção completa rendeu ${won?.length} prêmios`);
    must(ctx.count('prize') === won.length, `${ctx.count('prize')} eventos prize para ${won.length} prêmios`);
    const after = value();
    must(s.claimPrizes().length === 0 && value() === after, 'prêmio repetido');
    const again = fakeCtx({ state: clone(ctx.state) });
    must(again.systems.claimPrizes().length === 0, 'prêmio repetido depois de carregar');
    must(fakeCtx().systems.claimPrizes().length === 0, 'prêmio com a coleção vazia');
  }
  { // Peixes: só na hora e no lugar certos, e todos aparecem em algum momento.
    const ctx = fakeCtx(), seen = new Set();
    for (let h = 0; h < 24; h++) for (const lago of [false, true]) {
      ctx.state.minutes = h * 60 + 30;
      for (let i = 0; i < 400; i++) {
        const id = ctx.systems.pickFish({ lago }), it = ITEMS[id], pos = `${h}h ${lago ? 'lago' : 'mar'}`;
        if (id === 'boot') { seen.add(id); continue; }
        if (!must(it?.tipo === 'peixe', `pickFish deu ${id}`, pos)) break;
        seen.add(id);
        const [a, b] = it.horas ?? [0, 24], inTime = a <= b ? h >= a && h < b : h >= a || h < b;
        must(it.onde === 'tudo' || it.onde === (lago ? 'lago' : 'mar'), `${id} é de ${it.onde}`, pos);
        must(inTime, `${id} fora da hora ${a}-${b}`, pos);
      }
    }
    for (const id of ofType('peixe')) must(seen.has(id), 'nunca foi sorteado', id);
  }
  { // Save estragado nos campos novos não derruba nada.
    const ctx = fakeCtx({ state: { album: null, prizes: 'x', buff: { correr: NaN, calma: -5, nada: 3 }, room: null } });
    run(ctx, 1);
    must(!ctx.systems.buff('correr') && !ctx.systems.buff('calma'), 'efeito estragado ficou ligado');
    ctx.systems.addCatch('fish_tilapia');
    must(ctx.systems.album().length > 0, 'álbum estragado não se recuperou');
  }
}

// ==================== 4. LOJA E OBJETIVOS ====================
function checkShop() {
  const TYPES = ['tree', 'flower_red', 'flower_yellow', 'flower_blue', ...SOFT];
  const IDS = {
    fruta: ['fruit', 'orange', 'pear', 'grape', 'banana', 'watermelon', 'strawberry', 'cherry', 'peach'],
    lanche: ['suco', 'sanduiche', 'sorvete'],
    remedio: ['med_vitamina', 'med_cha', 'med_tonico', 'med_adubo'],
    semente: ['seed_tree', 'seed_red', 'seed_yellow', 'seed_blue', 'seed_pink', 'seed_white', 'seed_purple', ...FRUTAS.map((f) => `seed_${f}`)],
    enfeite: ['fence', 'fence_white', 'lamp', 'bench', 'flowerpot', 'parasol'],
    isca: ['isca'],
    peixe: ['sardinha', 'tilapia', 'palhaco', 'baiacu', 'dourado', 'polvo', 'lua', 'tubarao'].map((n) => `fish_${n}`),
    bicho: CRITTERS.map((n) => `bicho_${n}`),
    achado: ['flor_cacto', 'casca_dourada', 'areia_estelar', 'ambar'], // do deserto
  };
  for (const [tipo, ids] of Object.entries(IDS)) for (const id of ids) must(ITEMS[id]?.tipo === tipo, `falta o item, ou tipo ${ITEMS[id]?.tipo} em vez de ${tipo}`, id);
  for (const id of ['shell', 'flower', 'boot', 'bouquet']) must(ITEMS[id], 'falta o item', id);
  for (const f of FRUTAS) must(ITEMS[`seed_${f}`]?.planta === 'tree' && ITEMS[`seed_${f}`]?.fruta === f, `semente não planta árvore de ${f}`, `seed_${f}`);
  const known = new Set([...Object.values(IDS).flat(), 'shell', 'flower', 'boot', 'bouquet']);
  const sold = new Set(Object.values(SHOPS).flatMap((v) => v.itens));
  for (const [id, it] of Object.entries(ITEMS)) {
    must(known.has(id), 'item fora do contrato', id);
    must(it.nome && it.desc && it.tipo, 'item sem nome, descrição ou tipo', id);
    must(it.icone === undefined, 'ícone emoji devia ter saído', id);
    must(Number.isInteger(it.venda) && it.venda > 0, `venda inválida: ${it.venda}`, id);
    must(it.compra === null || (Number.isInteger(it.compra) && it.compra > 0), `compra inválida: ${it.compra}`, id);
    if (it.compra !== null) {
      must(it.venda < it.compra, `revenda ${it.venda} >= compra ${it.compra}`, id);
      must(sold.has(id), 'tem preço de compra, mas nenhuma loja vende', id);
    }
    must((it.tipo === 'semente') === !!it.planta && (it.tipo === 'enfeite') === !!it.coloca, 'tipo não combina com planta/coloca', id);
    if (it.planta) must(TYPES.includes(it.planta), `planta desconhecida: ${it.planta}`, id);
    if (it.tipo === 'peixe') {
      must(['mar', 'lago', 'tudo'].includes(it.onde), `lugar inválido: ${it.onde}`, id);
      must(it.horas === null || (it.horas?.length === 2 && it.horas.every((h) => h >= 0 && h <= 24)), `horas inválidas: ${it.horas}`, id);
      must(it.raro >= 0 && it.raro <= 1, `raridade inválida: ${it.raro}`, id);
    }
    if (it.tipo === 'bicho') must(id === `bicho_${it.modelo}` && CRITTERS.includes(it.modelo), `modelo errado: ${it.modelo}`, id);
  }
  must(same(Object.keys(SHOPS).sort(), ['farmacia', 'floricultura', 'hortifruti', 'lanches', 'lojinha', 'pesca']), `lojas: ${Object.keys(SHOPS)}`);
  for (const [name, v] of Object.entries(SHOPS)) {
    must(v.nome && v.itens?.length > 0, 'loja sem nome ou sem itens', name);
    must(new Set(v.itens).size === v.itens.length, 'item repetido na loja', name);
    for (const id of v.itens) must(ITEMS[id]?.compra > 0, `à venda sem preço de compra: ${id}`, name);
  }
  for (const def of Object.values(BUILDINGS)) if (def.loja) must(SHOPS[def.loja], `loja inexistente: ${def.loja}`, def.nome);
  for (const [name, ids] of Object.entries({ farmacia: IDS.remedio, floricultura: ['seed_pink', 'bouquet', 'flowerpot', 'flower'], hortifruti: ['orange', 'strawberry'], pesca: ['isca'], lanches: IDS.lanche })) {
    for (const id of ids) must(SHOPS[name]?.itens.includes(id), `não vende ${id}`, name);
  }
  for (const id in START.inv) must(ITEMS[id] && Number.isInteger(START.inv[id]), 'item inicial inválido', id);

  const ctx = fakeCtx({ state: { coins: 39, inv: { fruit: 3, shell: 1, flower: 2, seed_red: 2, fence: 1 } } });
  const opened = [];
  ctx.ui.shop = (id) => opened.push(id);
  const { shop, state } = ctx;
  const refuse = (name, fn) => {
    const before = clone(state), logs = ctx.log.length;
    must(fn() === false, `loja devia recusar: ${name}`);
    must(same(before, clone(state)) && ctx.log.length === logs, `recusa mudou o estado: ${name}`);
  };
  refuse('saldo insuficiente', () => shop.buy('seed_red', 1));
  refuse('vender mais do que tem', () => shop.sell('fruit', 4));
  refuse('vender o que não tem', () => shop.sell('seed_blue', 1));
  state.coins = 100000;
  for (const n of [0, -1, 1.5, NaN, Infinity, '2', null]) {
    refuse(`comprar ${n}`, () => shop.buy('seed_red', n));
    refuse(`vender ${n}`, () => shop.sell('fruit', n));
  }
  for (const id of ['fruit', 'nada', 'toString', '__proto__', undefined]) refuse(`comprar ${id}`, () => shop.buy(id, 1));
  for (const id of ['nada', 'toString', '__proto__', undefined]) refuse(`vender ${id}`, () => shop.sell(id, 1));
  refuse('compra acima do saldo', () => shop.buy('lamp', 1e6));

  for (const [name, v] of Object.entries(SHOPS)) {
    shop.open(name);
    must(opened.at(-1) === name, `open('${name}') abriu ${opened.at(-1)}`);
    for (const id of v.itens) {
      state.coins = 5000;
      const n = state.inv[id] ?? 0;
      must(shop.buy(id, 1, name) && state.inv[id] === n + 1 && state.coins === 5000 - ITEMS[id].compra, `compra errada de ${id}`, name);
      if (n) state.inv[id] = n; else delete state.inv[id];
    }
    const alien = Object.keys(ITEMS).find((id) => ITEMS[id].compra && !v.itens.includes(id));
    if (alien) refuse(`${alien} na loja ${name}`, () => shop.buy(alien, 1, name));
  }
  shop.open();
  must((opened.at(-1) ?? 'lojinha') === 'lojinha', 'open() sem nome devia abrir a lojinha');
  refuse('comprar em loja inexistente', () => shop.buy('seed_red', 1, 'toString'));

  state.coins = 100;
  must(shop.buy('seed_red', 2) && state.coins === 100 - 2 * ITEMS.seed_red.compra && state.inv.seed_red === 4, 'compra de 2 sementes errada');
  const c0 = state.coins;
  must(shop.sell('fruit', 1) && state.coins === c0 + ITEMS.fruit.venda && state.inv.fruit === 2, 'venda de 1 fruta errada');
  const c1 = state.coins, want = 2 * ITEMS.fruit.venda + ITEMS.shell.venda + 2 * ITEMS.flower.venda;
  const gain = shop.sellAll();
  must(gain === want && state.coins === c1 + want, `sellAll rendeu ${gain}, esperado ${want}`);
  must(same(state.inv, { seed_red: 4, fence: 1 }), `sellAll deixou ${JSON.stringify(state.inv)}`);
  const keep = { med_cha: 1, isca: 2, bouquet: 1, lamp: 1, seed_pink: 1 };
  Object.assign(state.inv, keep, { fish_dourado: 1, bicho_pato: 1, boot: 1 });
  const c2 = state.coins, gain2 = shop.sellAll();
  must(gain2 === ITEMS.fish_dourado.venda + ITEMS.bicho_pato.venda + ITEMS.boot.venda && state.coins === c2 + gain2, `sellAll de achados rendeu ${gain2}`);
  for (const id in keep) must(state.inv[id] === keep[id], 'sellAll vendeu o que devia guardar', id);
  Object.keys(keep).forEach((id) => delete state.inv[id]);
  must(shop.sellAll() === 0 && state.coins === c2 + gain2, 'sellAll vazio rendeu moedas');
}

async function checkIcons() {
  const icons = await import('../src/icons.js');
  // Os ids internos do SVG mudam a cada chamada: tira o número para comparar desenhos.
  const plain = (t) => t.replace(/(id="|url\(#|href="#)i[0-9a-z]+_/g, '$1'), spare = plain(icons.icon('isto_nao_existe', 40));
  const own = (id, t) => (icons.ICON_IDS ? icons.ICON_IDS.includes(id) : t !== spare);
  must(spare.includes('<svg'), 'id desconhecido devia dar um pacotinho');
  const seen = new Map();
  const UI = ['raise', 'lower', 'floor', 'bag', 'edit', 'rotate', 'check', 'close', 'reset', 'sound', 'mute', 'book', 'star', 'empty',
    'map', 'options', 'goals', 'home', 'help', 'play', 'new', 'music', 'screen', 'phone', 'tablet', 'monitor', 'leaf', 'catalog', 'back', 'calendar', 'coin', 'sun', 'moon', 'heart', 'heart_half', 'heart_empty', 'sword', 'shield'].map((n) => `ui_${n}`);
  for (const id of [...Object.keys(ITEMS), ...TOOL_IDS.map((n) => `tool_${n}`), ...UI]) {
    const t = plain(String(icons.icon(id, 40)));
    if (!must(t.includes('<svg') && t.includes('viewBox="0 0 48 48"'), 'ícone inválido', id)) continue;
    must(own(id, t), 'sem ícone próprio (caiu no de reserva)', id);
    must(!/NaN|undefined|\[object/.test(t), 'SVG quebrado', id);
    must((t.match(/<(\w+)[^>]*[^/]>/g) ?? []).length === (t.match(/<\/\w+>/g) ?? []).length, 'SVG com tag aberta', id);
    must(!seen.has(t), `mesmo desenho de ${seen.get(t)}`, id);
    seen.set(t, id);
    must(/^data:image\/svg\+xml/.test(icons.iconURL(id)) && /width/.test(decodeURIComponent(icons.iconURL(id))), 'iconURL inválido', id);
  }
  const swatches = KINDS.map((_, k) => plain(String(icons.kindIcon(k))));
  must(new Set(swatches).size === KINDS.length && swatches.every((t) => t.includes('<svg')), 'kindIcon repetido ou inválido');
}

function checkGoals() {
  const EVENTS = ['terrain', 'object:add', 'object:remove', 'object:change', 'item', 'coins', 'sell', 'buy', 'talk', 'water', 'plant', 'shake', 'enter', 'exit', 'day', 'hour', 'sleep', 'friend', 'catch', 'eat', 'gift', 'prize', 'buff', 'room', 'visit', 'look', 'mob', 'vila'];
  const tree = { id: 1, type: 'tree', cx: 5, cz: 5 };
  const npc = (i) => ({ npc: { id: NPCS[i % NPCS.length].id } });
  // Dados que o jogo real mandaria em cada evento.
  const sample = {
    talk: (g, i) => npc(i), shake: () => ({ obj: tree }), sell: () => ({ id: 'fruit', qtd: 1 }),
    terrain: (g) => ({ op: g.filtro?.op ?? 'raise', cx: 5, cz: 5 }), plant: () => ({ obj: tree }),
    water: () => ({ obj: tree }), enter: () => ({ onde: 'house' }), sleep: () => ({}), exit: () => ({}),
    buy: () => ({ id: 'seed_red', qtd: 1 }), item: () => ({ id: 'fruit', qtd: 1 }), catch: () => ({ id: 'fish_tilapia', novo: true }),
    eat: () => ({ id: 'fruit' }), gift: (g, i) => ({ npc: npc(i).npc, id: 'bouquet' }), prize: () => ({ marco: 'x' }), buff: () => ({ tipo: 'correr' }), room: () => ({ id: 'bed' }), visit: () => ({ ponto: 'vila' }), look: () => ({ ...DEFAULT_LOOK }),
    mob: (g, i) => ({ tipo: ['mob_cacto', 'mob_besouro', 'mob_brisa'][i % 3] }), vila: () => ({ id: 'canteiro' }),
  };
  const makers = clone(Object.keys(sample));
  for (const name of makers) { // põe no dado o que o filtro pede, e valores diferentes quando é "distinto"
    const base = sample[name];
    sample[name] = (g, i) => {
      const d = clone(base(g, i));
      const put = (way, v) => {
        const keys = way.split('.'), last = keys.pop();
        keys.reduce((o, k) => (o[k] ??= {}), d)[last] = v;
      };
      for (const [way, ok] of Object.entries(g.filtro ?? {})) put(way, Array.isArray(ok) ? ok[i % ok.length] : ok);
      if (g.distinto && !(g.distinto in (g.filtro ?? {})) && !g.distinto.startsWith('npc')) put(g.distinto, Object.keys(ITEMS)[i]);
      return d;
    };
  }
  const fresh = (state) => fakeCtx({ progress: true, state: { coins: 0, inv: {}, ...state } });
  const doneIds = (ctx) => ctx.progress.list().filter((x) => x.feito).map((x) => x.goal.id);

  must(new Set(GOALS.map((g) => g.id)).size === GOALS.length, 'ids de objetivo repetidos');
  for (const g of GOALS) {
    must(EVENTS.includes(g.evento), `evento fora do contrato: ${g.evento}`, g.id);
    must(g.titulo && g.dica && g.dica.length <= 110, 'título ou dica faltando ou longa', g.id);
    must(!/[Aa]perte [6-9]|undefined/.test(g.dica), `dica cita tecla que não existe mais: ${g.dica}`, g.id);
    must(Number.isInteger(g.alvo) && g.alvo > 0, `alvo inválido: ${g.alvo}`, g.id);
    for (const id in g.premio?.inv ?? {}) must(ITEMS[id] && g.premio.inv[id] > 0, `prêmio inexistente: ${id}`, g.id);
    if (!must(sample[g.evento], `sem exemplo do evento ${g.evento} neste teste`, g.id)) continue;

    const ctx = fresh();
    const fire = (i) => ctx.events.emit(g.evento, sample[g.evento](g, i));
    for (let i = 0; i < g.alvo - 1; i++) fire(i);
    must(!doneIds(ctx).includes(g.id), 'concluiu antes da hora', g.id);
    fire(g.alvo - 1);
    const done = doneIds(ctx);
    must(done.includes(g.id), `não concluiu com ${g.alvo} evento(s) ${g.evento}`, g.id);
    for (const id of done) must(GOALS.find((x) => x.id === id).evento === g.evento, `${g.evento} concluiu o objetivo errado: ${id}`, g.id);
    for (let i = 0; i < g.alvo * 3; i++) fire(i);

    // Prêmio: exatamente a soma dos concluídos, uma vez cada.
    const wanted = { coins: 0, inv: {} };
    for (const id of doneIds(ctx)) {
      const p = GOALS.find((x) => x.id === id).premio ?? {};
      wanted.coins += p.coins ?? 0;
      for (const k in p.inv ?? {}) wanted.inv[k] = (wanted.inv[k] ?? 0) + p.inv[k];
      must(ctx.log.filter((e) => e.name === 'goal' && e.data.goal.id === id).length === 1, `evento goal repetido ou ausente: ${id}`, g.id);
    }
    must(ctx.state.coins === wanted.coins, `prêmio de ${ctx.state.coins} moedas, esperado ${wanted.coins}`, g.id);
    const keys = new Set([...Object.keys(wanted.inv), ...Object.keys(ctx.state.inv)]);
    for (const k of keys) must(ctx.state.inv[k] === wanted.inv[k], `prêmio ${k}: ${ctx.state.inv[k]}, esperado ${wanted.inv[k]}`, g.id);
    for (const x of ctx.progress.list()) must(x.valor >= 0 && x.valor <= x.goal.alvo, `valor ${x.valor} fora de 0..${x.goal.alvo}`, x.goal.id);

    // Filtro: um dado diferente não conta.
    if (g.filtro) {
      const other = fresh();
      for (let i = 0; i < g.alvo + 1; i++) other.events.emit(g.evento, { op: 'voar', id: 'x', tipo: 'x', novo: null, npc: { id: 'x' }, obj: { type: 'fence' } });
      must(!doneIds(other).includes(g.id), 'contou evento que o filtro devia barrar', g.id);
    }
    if (g.distinto) {
      const other = fresh();
      for (let i = 0; i < 5; i++) other.events.emit(g.evento, sample[g.evento](g, 0));
      must(!doneIds(other).includes(g.id), 'contou o mesmo vizinho mais de uma vez', g.id);
    }

    // JSON ida e volta no meio do caminho e depois do fim.
    let part = fresh();
    for (let i = 0; i < g.alvo; i++) {
      part.events.emit(g.evento, sample[g.evento](g, i));
      const coins = part.state.coins;
      part = fresh(clone(part.state));
      must(part.state.coins === coins && part.count('goal') === 0, 'recarregar deu prêmio de novo', g.id);
    }
    must(doneIds(part).includes(g.id), 'perdeu a contagem ao salvar e carregar', g.id);
    part.events.emit(g.evento, sample[g.evento](g, 0));
    must(!part.log.some((e) => e.name === 'goal' && e.data.goal.id === g.id), 'prêmio repetido depois de carregar', g.id);
  }

  // Todos, na ordem; no fim atual() = null.
  const all = fresh();
  for (const g of GOALS) {
    const now = all.progress.atual();
    if (!doneIds(all).includes(g.id)) must(now?.goal.id === g.id, `atual() mostrou ${now?.goal.id}`, g.id);
    for (let i = 0; i < g.alvo; i++) all.events.emit(g.evento, sample[g.evento]?.(g, i) ?? {});
  }
  must(all.progress.atual() === null, `no fim, atual() = ${all.progress.atual()?.goal.id}, esperado null`);
  must(all.count('goal') === GOALS.length, `${all.count('goal')} prêmios para ${GOALS.length} objetivos`);
}

// ==================== 5. DIÁLOGOS ====================
function checkDialogues() {
  const BAD = /undefined|NaN|\bnull\b|\[object|\{\w*\}/;
  const text = (t, where) => {
    must(typeof t === 'string' && t.trim().length > 0, 'fala vazia', where);
    must(String(t).length <= 110, `fala com ${String(t).length} caracteres: "${String(t).slice(0, 40)}..."`, where);
    must(!BAD.test(t), `texto quebrado: "${t}"`, where);
  };
  const rnd = seeded(99);
  const one = (list) => list[Math.floor(rnd() * list.length)];
  const STATS = ['frutas', 'conchas', 'plantadas', 'regadas', 'terraUp', 'terraDown', 'conversas'];
  for (const npc of NPCS) {
    must(CONVERSAS[npc.id]?.length, 'vizinho sem conversas', npc.id);
    const ids = new Set();
    for (const e of CONVERSAS[npc.id] ?? []) {
      must(!ids.has(e.id), 'id de conversa repetido', e.id);
      ids.add(e.id);
      should(e.lines.length <= 3, `${e.lines.length} falas seguidas`, e.id);
      for (const t of e.lines) text(t.replaceAll('{n}', '9999').replaceAll('{d}', '999'), e.id);
    }
    for (let i = 0; i < 200; i++) {
      const stats = {};
      for (const k of STATS) if (rnd() < 0.7) stats[k] = Math.floor(rnd() * rnd() * 60);
      const hour = one([Math.floor(rnd() * 24), rnd() * 24]);
      const info = {
        hour, night: hour >= 18 || hour < 6, friendship: one([0, 24, 25, 59, 60, 100, Math.floor(rnd() * 101), undefined]),
        firstEver: rnd() < 0.15, talkedToday: rnd() < 0.4, day: 1 + Math.floor(rnd() * 30),
        stats: one([stats, stats, stats, {}, undefined]), goal: one([null, undefined, ...GOALS]),
      };
      const where = `${npc.id} #${i}`;
      let d;
      try {
        d = getDialogue(npc.id, info);
      } catch (e) {
        must(false, `exceção ${e.message} com ${JSON.stringify(info)}`, where);
        continue;
      }
      if (!must(Array.isArray(d?.lines) && d.lines.length > 0, 'sem falas', where)) continue;
      should(d.lines.length <= 3, `${d.lines.length} falas seguidas`, where);
      d.lines.forEach((t) => text(t, where));
      if (d.choices === undefined) continue;
      must(d.choices.length >= 2, 'menos de 2 escolhas', where);
      for (const c of d.choices) {
        text(c.texto, where);
        must(Array.isArray(c.resposta) && c.resposta.length > 0, `escolha sem resposta: ${c.texto}`, where);
        (c.resposta ?? []).forEach((t) => text(t, where));
        must(Number.isFinite(c.amizade), `amizade inválida em "${c.texto}"`, where);
      }
    }
  }
  must(getDialogue('ninguem', {}).lines.length > 0 && getDialogue(NPCS[0].id).lines.length > 0, 'getDialogue sem dados falhou');
}

// ==================== 6. MODELOS ====================
const models = new Map(); // nome -> { name, nodes, tris, root }
const cleanName = (n) => n.replace(/_\d+$/, '').replace(/\.?\d{3}$/, ''); // igual a assets.js
// Peças do guarda-roupa: só as do visual inicial contam no tamanho e no orçamento.
const VARIANT = /^(hair|top|bottom)_([a-z_]+)$/;
const DEFAULT_PIECES = new Set(LOOK_SLOTS.map((slot) => `${slot}_${DEFAULT_LOOK[slot]}`));

/** Lê um GLB (cabeçalho JSON + binário) e devolve os modelos, com a raiz levada à origem. */
function readGlb(file) {
  const b = fs.readFileSync(path.join(ROOT, 'assets', file));
  if (b.readUInt32LE(0) !== 0x46546c67 || b.readUInt32LE(4) !== 2) throw new Error(`${file} não é GLB 2`);
  let json = null, bin = null;
  for (let p = 12; p + 8 <= b.length;) {
    const len = b.readUInt32LE(p), type = b.readUInt32LE(p + 4), data = b.subarray(p + 8, p + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    else if (type === 0x004e4942) bin = data;
    p += 8 + len;
  }
  if (!json || !bin) throw new Error(`${file} incompleto`);
  must(!json.extensionsRequired?.length, `extensões exigidas: ${json.extensionsRequired}`, file);
  must(!json.images?.length && !json.textures?.length, 'tem textura de imagem', file);

  const READ = {
    5120: [1, 'readInt8', 127], 5121: [1, 'readUInt8', 255], 5122: [2, 'readInt16LE', 32767],
    5123: [2, 'readUInt16LE', 65535], 5125: [4, 'readUInt32LE', 4294967295], 5126: [4, 'readFloatLE', 1],
  };
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  function accessor(i) {
    const a = json.accessors[i], view = json.bufferViews[a.bufferView];
    if (a.sparse || !view) throw new Error(`${file}: accessor ${i} não suportado`);
    const [bytes, fn, max] = READ[a.componentType], size = SIZE[a.type];
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = view.byteStride ?? bytes * size;
    const out = new Array(a.count * size);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < size; c++) {
      const v = bin[fn](start + k * stride + c * bytes);
      out[k * size + c] = a.normalized ? v / max : v;
    }
    return { data: out, size, count: a.count };
  }

  const list = [];
  const scene = json.scenes[json.scene ?? 0];
  for (const rootIndex of scene.nodes) {
    const model = { name: cleanName(json.nodes[rootIndex].name ?? ''), nodes: [], variants: [], tris: 0, file };
    const visit = (i, parent) => {
      const src = json.nodes[i];
      const local = new THREE.Matrix4();
      if (src.matrix) local.fromArray(src.matrix);
      else {
        local.compose(new THREE.Vector3(...(src.translation ?? [0, 0, 0])),
          new THREE.Quaternion(...(src.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(src.scale ?? [1, 1, 1])));
      }
      if (!parent) {
        local.setPosition(0, 0, 0); // a posição da raiz só serve para as fotos
        const unit = new THREE.Matrix4();
        must(local.elements.every((v, k) => Math.abs(v - unit.elements[k]) < 1e-4), 'raiz girada ou com escala', model.name);
      }
      const world = parent ? parent.world.clone().multiply(local) : local.clone();
      const node = { name: parent ? cleanName(src.name ?? '') : model.name, parent, local, world, children: [], pos: [], nor: [], col: [], pts: [], tris: 0 };
      const variant = parent && VARIANT.test(node.name);
      if (variant) {
        model.variants.push(node);
        // a peça é juntada à malha da parte: tem que ter o mesmo pivô (sem posição, giro nem escala)
        must(local.elements.every((v, k) => Math.abs(v - new THREE.Matrix4().elements[k]) < 1e-4), 'peça com pivô diferente da parte', `${model.name}/${node.name}`);
      }
      if (!variant || DEFAULT_PIECES.has(node.name)) model.nodes.push(node);
      parent?.children.push(node);
      for (const prim of src.mesh === undefined ? [] : json.meshes[src.mesh].primitives) {
        must((prim.mode ?? 4) === 4, 'malha que não é de triângulos', `${model.name}/${node.name}`);
        const pos = accessor(prim.attributes.POSITION);
        const nor = prim.attributes.NORMAL === undefined ? null : accessor(prim.attributes.NORMAL);
        const col = prim.attributes.COLOR_0 === undefined ? null : accessor(prim.attributes.COLOR_0);
        must(col, 'malha sem cor por vértice', `${model.name}/${node.name}`);
        must(nor, 'malha sem normais', `${model.name}/${node.name}`);
        const order = prim.indices === undefined ? Array.from({ length: pos.count }, (_, k) => k) : accessor(prim.indices).data;
        for (const k of order) {
          for (let c = 0; c < 3; c++) { node.pos.push(pos.data[k * 3 + c]); node.nor.push(nor ? nor.data[k * 3 + c] : 0); }
          for (let c = 0; c < 4; c++) node.col.push(col && c < col.size ? col.data[k * col.size + c] : 1);
        }
        node.tris += order.length / 3;
      }
      for (let k = 0; k < node.pos.length; k += 3) {
        const v = new THREE.Vector3().fromArray(node.pos, k).applyMatrix4(world);
        node.pts.push([v.x, v.y, v.z]);
      }
      if (!variant || DEFAULT_PIECES.has(node.name)) model.tris += node.tris;
      for (const c of src.children ?? []) visit(c, node);
    };
    visit(rootIndex, null);
    model.root = model.nodes[0];
    model.pts = model.nodes.flatMap((n) => n.pts);
    list.push(model);
  }
  return list;
}

/** Caixa de uma lista de pontos, com giro em Y e posição opcionais. */
function boxOf(pts, { rot = 0, x = 0, y = 0, z = 0, maxY = Infinity } = {}) {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  const c = Math.cos(rot), s = Math.sin(rot);
  for (const p of pts) {
    if (p[1] > maxY) continue;
    const px = p[0] * c + p[2] * s + x, py = p[1] + y, pz = -p[0] * s + p[2] * c + z;
    b.x0 = Math.min(b.x0, px); b.x1 = Math.max(b.x1, px);
    b.y0 = Math.min(b.y0, py); b.y1 = Math.max(b.y1, py);
    b.z0 = Math.min(b.z0, pz); b.z1 = Math.max(b.z1, pz);
  }
  return b;
}
/** Quanto duas caixas entram uma na outra (menor eixo); <= 0 se não se tocam. */
const overlap = (a, b) => Math.min(
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
  Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0),
  Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0),
);
const partOf = (model, name) => model?.nodes.find((n) => n !== model.root && n.name === name);
const originOf = (node) => new THREE.Vector3().setFromMatrixPosition(node.world);

const PEOPLE = ['player', ...NPC_IDS];
const FLIERS = ['borboleta', 'borboleta_azul', 'libelula', 'vagalume', 'abelha', 'joaninha', 'besouro']; // podem ter a origem no corpo
const GEAR = ['shovel', 'net', 'rod', 'bobber', 'bag'];
const ONE_CELL = ['tree', 'sapling', 'sprout', 'bush', 'flower_red', 'flower_yellow', 'flower_blue', 'rock', 'shell', 'sellbox', 'mailbox', 'lamp', 'fence', 'bench', ...HARD, ...SOFT];
const TREES = FRUTAS.map((f) => `tree_${f}`), FRUITS = FRUTAS.map((f) => `fruit_${f}`); // 0.7: uma árvore e uma fruta por tipo
const GREEN = [...TREES, ...FRUITS, 'tree', 'sapling', 'sprout', 'bush', 'pine', 'palm', 'flowerpot', 'fruit', ...['red', 'yellow', 'blue', 'pink', 'white', 'purple'].map((c) => `flower_${c}`)];
const GREEN_MORE = ['tree_b', 'bush_b', 'relva_flor', 'relva_feto', 'relva_cogumelo', 'relva_trevo']; // variações e miudezas do gramado
const OBJECTS = [...ONE_CELL, 'rock_b', 'rock_c', 'fruit', ...Object.keys(BUILDINGS).filter((n) => n !== 'portal'), 'can'];
const STALLS = ['stall_fish', 'stall_food', 'fountain', 'portal'];
/** 0.7: praca.glb e barracas.glb são lidos depois e trocam os modelos de mesmo nome. Tetos do contrato. */
const PRACA = { bench: 2500, lamp: 2500, sellbox: 5000, mailbox: 2500, fountain: 12000, barrel: 1500, crate: 1500, fence: 900, fence_white: 900, sign: 1500, parasol: 2500, shell: 600 };
const FURNISH = ['bed', 'tv', 'tvstand', 'sofa', 'table', 'chair', 'rug', 'plantpot', 'shelf', 'floorlamp', 'picture', 'stove', 'fridge', 'radio', 'wardrobe', 'window', 'doormat'];

/** 0.8: deserto.glb. Tetos do contrato; ele não dá um para as peças da vila: valem os do cenário, e a estátua conta como pedra. */
const MOBS = ['mob_cacto', 'mob_besouro', 'mob_brisa', 'mob_guardiao'];
const VILA = [...new Set(MELHORIAS.flatMap((m) => m.obras.map((o) => o.type)))];
const DESERTO = {
  espada: 3500, escudo: 3500, portal: 10500, mob_cacto: 3500, mob_besouro: 3500, mob_brisa: 3500, mob_guardiao: 9000, mob_guardiao_bola: 9000, bolinha: 3500, estrelinha: 3500, presente: 3500, coracao: 3500, gema: 3500,
  ...Object.fromEntries(['cacto_a', 'cacto_b', 'cacto_flor', 'ossada', 'vaso', 'bau', 'tenda', 'moita_seca', 'tufo_seco', 'vila_canteiro', 'vila_varal'].map((n) => [n, 3500])),
  ...Object.fromEntries(['rocha_a', 'rocha_b', 'rocha_c', 'arco_ruina', 'coluna', 'coluna_caida', 'vila_estatua'].map((n) => [n, 5000])),
};
/** Nós que o jogo mexe: { modelo: [nós] }. */
const DESERTO_NOS = {
  mob_cacto: ['head', 'armL', 'armR', 'legL', 'legR'], mob_besouro: ['head', 'legL', 'legR'], mob_brisa: ['head', 'giro', 'folhas'],
  mob_guardiao: ['head', 'armL', 'armR', 'legL', 'legR', 'tail', 'runas', 'palpebras'], mob_guardiao_bola: ['runas'], portal: ['vortice', 'windows'], bau: ['lid'], vila_varal: ['windows'],
};

const SHOPWARE = [...new Set(Object.values(ROOMS).flatMap((r) => [...r.props, ...r.walls].map((p) => p[0])))].filter((n) => n.startsWith('sala_'));

function checkModels() {
  const budget = {
    player: 5000, ...Object.fromEntries(NPC_IDS.map((n) => [n, 4500])), // corpo da 0.8
    ...Object.fromEntries([...ONE_CELL, 'fruit', ...GEAR, 'can'].map((n) => [n, 500])),
    // plantas: teto folgado, a pedido (a vista mais cheia é medida em jogo.cjs)
    ...Object.fromEntries(GREEN.map((n) => [n, 2500])), tree: 8000, tree_b: 8000, bush: 5500, bush_b: 5500, rock: 5000, rock_b: 5000, rock_c: 5000, palm: 3500, pine: 3500, sapling: 1200, fruit: 300,
    ...Object.fromEntries(TREES.map((n) => [n, 6000])), ...Object.fromEntries(FRUITS.map((n) => [n, 400])),
    relva_flor: 250, relva_feto: 500, relva_cogumelo: 500, relva_trevo: 500, bag: 1700, ...Object.fromEntries(SHOPWARE.map((n) => [n, /^sala_(balcao_|banca_|expositor_flor$)/.test(n) ? 6000 : 4000])), net: 2400, shovel: 1500, // na mão, sempre de perto
   
    ...Object.fromEntries(Object.keys(BUILDINGS).map((n) => [n, n === 'house' || n === 'florist' ? 27000 : STALLS.includes(n) ? 18000 : 21000])), ...PRACA,
    ...Object.fromEntries(CRITTERS.map((n) => [n, 350])), ...Object.fromEntries(FURNISH.map((n) => [n, 4000])),
    ...DESERTO,
  };
  for (const [file, names] of [['personagens.glb', PEOPLE], ['bichos.glb', [...CRITTERS, ...GEAR]], ['objetos.glb', OBJECTS.filter((n) => !GREEN.includes(n))], ['flora.glb', [...GREEN, ...GREEN_MORE]], ['moveis.glb', FURNISH], ['lojas.glb', SHOPWARE], ['praca.glb', Object.keys(PRACA)], ['barracas.glb', ['stall_fish', 'stall_food']], ['deserto.glb', Object.keys(DESERTO)]]) {
    if (!must(fs.existsSync(path.join(ROOT, 'assets', file)), 'arquivo não existe', file)) continue;
    const swaps = ['praca.glb', 'barracas.glb'].includes(file);
    const full = fs.statSync(path.join(ROOT, 'assets', file)).size > 200;
    if (file === 'deserto.glb' && !should(full, 'arquivo ainda vazio: portal, monstrinhos e melhorias da vila sem conferir', file)) continue;
    if (!must(full, 'arquivo ainda vazio', file)) continue;
    const list = readGlb(file);
    const found = list.map((m) => m.name);
    for (const n of names) must(found.includes(n), `falta o modelo ${n}`, file);
    for (const n of found) should(names.includes(n) || n === 'brush', `modelo fora do contrato: ${n}`, file);
    must(new Set(found).size === found.length, 'modelos com nome repetido', file);
    for (const m of list) {
      must(!models.has(m.name) || swaps, 'modelo em dois arquivos GLB', m.name);
      models.set(m.name, m);
      must(m.tris > 0, 'modelo vazio', m.name);
      const max = budget[m.name];
      if (max) must(m.tris <= max * 1.02, `${m.tris} triângulos, limite ${max}`, m.name);
    }
  }

  const semDeserto = !models.has('portal'); // só com o arquivo vazio: já avisado acima

  // Base no chão. Estes têm a origem no centro ou no cabo.
  const noFloor = ['fruit', ...FRUITS, 'shovel', 'can', 'brush', 'net', 'rod', 'bobber', 'bag', 'espada', 'escudo', 'bolinha', 'estrelinha', ...FLIERS, 'picture', 'window', ...SHOPWARE.filter((n) => /cartaz|brasao|^sala_(bando_|ervas$|lousa$|relogio$)/.test(n))];
  for (const m of models.values()) {
    const b = boxOf(m.pts);
    if (!noFloor.includes(m.name)) must(m.name in DESERTO && m.name !== 'portal' && !VILA.includes(m.name) ? b.y0 >= -0.15 && b.y0 <= 0.06 : Math.abs(b.y0) <= 0.02, `base em y=${b.y0.toFixed(3)}, devia ser 0`, m.name); // no deserto, pedra e cacto entram um pouco na areia
    // Origem no centro da pegada (personagens são conferidos pelas pernas).
    if (isBuilding(m.name)) continue; // a pegada é conferida abaixo
    if (OBJECTS.includes(m.name) || FURNISH.includes(m.name)) {
      const ox = (b.x0 + b.x1) / 2, oz = (b.z0 + b.z1) / 2;
      if (m.name !== 'palm') must(Math.abs(ox) <= 0.12, `centro deslocado ${f2(ox)} m em X`, m.name);
      if (!['picture', 'window', 'can', 'sign', 'palm'].includes(m.name)) must(Math.abs(oz) <= 0.12, `centro deslocado ${f2(oz)} m em Z`, m.name);
    }
  }

  // Rig do jogador e dos vizinhos.
  const TREE = { body: null, legL: null, legR: null, head: 'body', armL: 'body', armR: 'body', face: 'head', handL: 'armL', handR: 'armR' };
  const OPTIONAL = { tail: 'body', earL: 'head', earR: 'head' };
  for (const name of PEOPLE) {
    const m = models.get(name);
    if (!m) continue;
    let complete = true;
    for (const [part, parent] of Object.entries(TREE)) {
      const node = partOf(m, part);
      if (!must(node, `falta o nó ${part}`, name)) { complete = false; continue; }
      must(node.parent === (parent ? partOf(m, parent) : m.root), `${part} devia ser filho de ${parent ?? 'raiz'}, é de ${node.parent.name}`, name);
    }
    for (const n of m.nodes.slice(1)) {
      if (VARIANT.test(n.name)) continue; // peças do guarda-roupa: conferidas abaixo
      if (n.name in OPTIONAL) must(n.parent.name === OPTIONAL[n.name], `${n.name} devia ser filho de ${OPTIONAL[n.name]}`, name);
      else should(n.name in TREE, `nó fora do contrato: ${n.name}`, name);
      must(m.nodes.filter((o) => o.name === n.name).length === 1, `nó repetido: ${n.name}`, name);
    }
    // Guarda-roupa: todo estilo da lista existe, e só nas partes que se movem juntas.
    if (name === 'player') {
      const OWNERS = { hair: ['head'], top: ['body', 'armL', 'armR'], bottom: ['body', 'legL', 'legR'] };
      for (const slot of Object.keys(OWNERS)) {
        for (const [style] of LOOK[slot].estilos) {
          const ps = m.variants.filter((v) => v.name === `${slot}_${style}`);
          must(ps.length > 0, `falta a peça ${slot}_${style}`, name);
          for (const v of ps) must(OWNERS[slot].includes(v.parent.name), `${v.name} pendurada em ${v.parent.name}`, name);
        }
      }
      for (const v of m.variants) must(LOOK[v.name.match(VARIANT)[1]].estilos.some(([id]) => id === v.name.match(VARIANT)[2]), `peça sem uso: ${v.name}`, name);
    } else must(m.variants.length === 0, 'só o jogador troca de roupa', name);
    if (!complete) continue;
    const at = (part) => originOf(partOf(m, part));
    const box = (part) => boxOf(partOf(m, part).pts);
    for (const p of ['arm', 'leg']) {
      must(at(`${p}L`).x > 0.02 && at(`${p}R`).x < -0.02, `${p}L devia estar em +X e ${p}R em -X`, name);
      for (const s of ['L', 'R']) {
        const b = box(p + s), y = at(p + s).y;
        must(y >= b.y1 - 0.08 && y <= b.y1 + 0.03, `pivô de ${p + s} em y=${f2(y)}, topo da peça em ${f2(b.y1)}`, name);
      }
    }
    must(Math.abs(at('legL').x + at('legR').x) <= 0.03, 'pernas não centradas na origem', name);
    for (const s of ['L', 'R']) must(at(`hand${s}`).y < at(`arm${s}`).y - 0.1, `arm${s} não aponta para baixo em repouso`, name);
    for (const s of ['L', 'R']) { // o nó da mão fica na ponta do braço, onde a ferramenta encaixa
      const b = box(`arm${s}`), h = at(`hand${s}`);
      must(h.x >= b.x0 - 0.05 && h.x <= b.x1 + 0.05 && h.y >= b.y0 - 0.05 && h.y <= b.y0 + 0.2 && h.z >= b.z0 - 0.08 && h.z <= b.z1 + 0.08, `hand${s} fora da mão`, name);
    }
    must(Math.abs(at('body').y - at('legL').y) <= 0.08, 'pivô do corpo fora do quadril', name);
    const face = box('face');
    must(face.z0 > 0, 'rosto não está virado para +Z', name);
    must(face.y0 > box('head').y0 && face.y1 < box('head').y1, 'rosto fora da cabeça', name);
    // Altura: orelhas não contam; a cabeça sim.
    const head = box('head'), total = boxOf(m.pts);
    must(head.y1 >= 1.15 && head.y1 <= 1.45, `altura ${f2(head.y1)} m, contrato pede ~1,3`, name);
    should(total.y1 <= 1.75, `altura com orelhas ${f2(total.y1)} m`, name);
    const share = (head.y1 - head.y0) / head.y1;
    should(share >= 0.38 && share <= 0.5, `cabeça com ${(share * 100).toFixed(0)}% da altura, contrato pede ~44%`, name);
  }
  const CRITTER_PARTS = ['body', 'head', 'wingL', 'wingR', 'legL', 'legR', 'clawL', 'clawR', 'glow', 'halo'];
  for (const name of CRITTERS) {
    const m = models.get(name);
    if (!m) continue;
    must(partOf(m, 'body')?.parent === m.root, 'falta o nó body na raiz', name);
    for (const n of m.nodes.slice(1)) should(CRITTER_PARTS.includes(n.name), `nó fora do contrato: ${n.name}`, name);
    for (const n of m.nodes.slice(1)) if (/[LR]$/.test(n.name)) {
      const b = boxOf(n.pts); // pelo meio da peça: élitros têm a dobradiça no centro do corpo
      must((b.x0 + b.x1) * (n.name.endsWith('L') ? 1 : -1) > 0, `${n.name} do lado errado`, name);
    }
    const b = boxOf(m.pts);
    must(b.x1 - b.x0 < 0.6 && b.y1 - b.y0 < 0.6, `grande demais: ${f2(b.x1 - b.x0)} x ${f2(b.y1 - b.y0)} m`, name);
    must(Math.abs(b.x0 + b.x1) / 2 <= 0.05, 'não está centrada em X', name);
  }

  // Deserto: monstrinhos, portal e peças da vila.
  if (!semDeserto) {
    for (const [name, parts] of Object.entries(DESERTO_NOS)) for (const p of parts) must(partOf(models.get(name), p), `falta o nó ${p}`, name);
    for (const name of MOBS) {
      const m = models.get(name);
      if (!m) continue;
      must(partOf(m, 'body')?.parent === m.root, 'falta o nó body na raiz', name);
      const b = boxOf(m.pts), [lo, hi] = name === 'mob_guardiao' ? [1.1, 2.4] : [0.4, 1.1];
      must(b.y1 >= lo && b.y1 <= hi, `altura ${f2(b.y1)} m, esperado ${lo} a ${hi}`, name);
      for (const n of m.nodes.slice(1)) if (/^(arm|leg)[LR]$/.test(n.name) && n.pts.length) must(((c) => (c.x0 + c.x1) * (n.name.endsWith('L') ? 1 : -1) > 0)(boxOf(n.pts)), `${n.name} do lado errado`, name);
    }
    const swirl = partOf(models.get('portal'), 'vortice');
    if (must(swirl?.tris > 0, 'falta a malha vortice', 'portal')) {
      const v = boxOf(swirl.pts), o = originOf(swirl);
      must(Math.abs(o.x) <= 0.05 && Math.abs(o.y - (v.y0 + v.y1) / 2) <= 0.1, 'vortice devia girar em torno do próprio centro', 'portal');
    }
    const p = boxOf(models.get('portal').pts);
    must(Math.abs(p.y1 - 2.8) <= 0.35, `altura ${f2(p.y1)} m, contrato pede ~2,8`, 'portal');
    for (const name of VILA) {
      const m = models.get(name);
      if (!m) continue;
      const b = boxOf(m.pts), half = name === 'vila_varal' ? 1.65 : 0.6;
      must(-b.x0 <= half && b.x1 <= half && -b.z0 <= 0.6 && b.z1 <= 0.6, `passa da pegada: x ${f2(b.x0)}..${f2(b.x1)}, z ${f2(b.z0)}..${f2(b.z1)}`, name);
      if (name !== 'vila_varal') continue;
      const low = boxOf(m.pts.filter(([x]) => Math.abs(x) < 1.1)); // no vão dá para passar
      must(low.y0 >= 1.2, `fio a ${f2(low.y0)} m do chão no meio do vão`, name);
    }
  }

  // Nós especiais.
  for (const [name, parts] of [['house', ['body', 'door', 'windows']], ['lamp', ['body', 'bulb']], ['tv', ['body', 'screen']], ['floorlamp', ['body', 'bulb']]]) {
    for (const p of parts) must(partOf(models.get(name), p)?.tris > 0, `falta a malha ${p}`, name);
  }

  for (const type of Object.keys(BUILDINGS)) {
    if (type === 'portal' && semDeserto) continue;
    if (!STALLS.includes(type)) must(partOf(models.get(type), 'windows')?.tris > 0, 'falta a malha windows', type);
    must(partOf(models.get(type), 'body')?.tris > 0, 'falta a malha body', type);
  }
  // Construções: dentro de w x d (beiral até 15 cm), com a origem no centro e a porta na coluna certa.
  for (const [type, def] of Object.entries(BUILDINGS)) {
    const m = models.get(type);
    if (!m) continue;
    const b = boxOf(m.pts), out = { esquerda: -def.w / 2 - b.x0, direita: b.x1 - def.w / 2, fundos: -def.d / 2 - b.z0, frente: b.z1 - def.d / 2 };
    for (const [side, v] of Object.entries(out)) must(v <= 0.16, `passa ${f2(v)} m da pegada ${def.w}x${def.d} (${side})`, type);
    must(b.x1 - b.x0 >= def.w * 0.7 && b.z1 - b.z0 >= def.d * 0.6, `só ${f2(b.x1 - b.x0)} x ${f2(b.z1 - b.z0)} m numa pegada ${def.w}x${def.d}`, type);
    if (type !== 'house') must(b.y1 >= 1 && b.y1 <= 6.5, `altura ${f2(b.y1)} m`, type);
    const door = partOf(m, 'door');
    if (door?.tris && type !== 'house') {
      const d = boxOf(door.pts), want = def.porta + 0.5 - def.w / 2;
      must(Math.abs((d.x0 + d.x1) / 2 - want) <= 0.2, `porta em x=${f2((d.x0 + d.x1) / 2)}, a coluna pede ${f2(want)}`, type);
      must(d.z0 > 0, 'porta não está virada para +Z', type);
    }
  }
  const house = models.get('house');
  if (house) {
    const b = boxOf(house.pts);
    must(Math.abs(b.y1 - 3.2) <= 0.2, `altura ${f2(b.y1)} m, contrato pede ~3,2`, 'house');
    const door = partOf(house, 'door');
    if (must(door, 'falta o nó door', 'house')) {
      const d = boxOf(door.pts), pivot = originOf(door);
      must(Math.abs(d.x1 - d.x0 - 0.9) <= 0.1, `porta com ${f2(d.x1 - d.x0)} m de largura, contrato pede ~0,9`, 'house');
      must(Math.abs(d.y1 - d.y0 - 1.3) <= 0.1, `porta com ${f2(d.y1 - d.y0)} m de altura, contrato pede ~1,3`, 'house');
      must(Math.abs(d.x0 + d.x1) / 2 <= 0.06 && d.z0 > 1.5, 'porta não está no centro da face +Z', 'house');
      must(Math.min(Math.abs(pivot.x - d.x0), Math.abs(pivot.x - d.x1)) <= 0.05, 'pivô da porta fora da dobradiça', 'house');
    }
  }
  // Pegada de 1 célula para o que fica abaixo de 0,8 m (a copa pode passar).
  for (const name of [...ONE_CELL, ...TREES, 'tree_b', 'bush_b', 'rock_b', 'rock_c']) {
    if (!models.has(name)) continue;
    const b = boxOf(models.get(name).pts, { maxY: 0.8 });
    const far = Math.max(-b.x0, b.x1, -b.z0, b.z1);
    if (name === 'pine') should(far <= 0.75, `galhos baixos passam ${f2(far - 0.5)} m da célula`, name); // copa em cone
    else if (TREES.includes(name)) must(far <= 0.75, `folhas baixas passam ${f2(far - 0.5)} m da célula`, name); // folha caída não atrapalha: quem bloqueia é a célula
    else must(far <= 0.55, `passa ${f2(far - 0.5)} m da própria célula`, name);
  }
  const purse = models.get('bag');
  if (purse) {
    const b = boxOf(purse.pts), flap = partOf(purse, 'flap');
    must(b.x1 - b.x0 >= 0.2 && b.x1 - b.x0 <= 0.42, `largura ${f2(b.x1 - b.x0)} m com as alças`, 'bag');
    must(partOf(purse, 'straps') && boxOf(partOf(purse, 'body').pts).z1 < -0.1, 'a bolsa devia ficar toda atrás das costas, com alças', 'bag');
    must(partOf(purse, 'body') && flap?.parent.name !== undefined, 'faltam as partes body e flap', 'bag');
    if (flap) must(originOf(flap).y >= boxOf(flap.pts).y1 - 0.05, 'dobradiça da aba não está em cima', 'bag');
  }
  for (const name of ['shovel', 'can', 'net', 'rod']) {
    if (!models.has(name)) continue;
    const b = boxOf(models.get(name).pts);
    must(b.y0 < -0.3 && b.y1 < 0.25, 'ferramenta não pende para baixo a partir do cabo', name);
  }
  for (const [name, y0, y1] of [['sellbox', 0.6, 1.15], ['fountain', 1, 2.3], ['lamp', 1.6, 2.4]]) {
    if (!models.has(name)) continue;
    const { y1: top } = boxOf(models.get(name).pts);
    must(top >= y0 && top <= y1, `altura ${f2(top)} m, esperado ${y0} a ${y1}`, name);
  }
  for (const name of ['picture', 'window']) {
    if (!models.has(name)) continue;
    const b = boxOf(models.get(name).pts);
    must(Math.abs(b.z0) <= 0.02, `costas em z=${f2(b.z0)}, devia ser 0`, name);
    must(Math.abs(b.y0 + b.y1) / 2 <= 0.1, 'origem fora do centro em Y', name);
  }
  const screen = partOf(models.get('tv'), 'screen');
  if (screen) must(boxOf(screen.pts).z0 > 0, 'tela não está virada para +Z', 'tv');

  // Modelos no mapa: um não pode atravessar o outro.
  const world = createWorld(MAP);
  const placed = [];
  let tris = 0;
  for (const o of world.objects) {
    const adult = o.fruta ? `tree_${o.fruta}` : 'tree';
    const model = models.get(o.type === 'tree' ? ['sprout', 'sapling', adult][o.stage] : isFlower(o) && o.stage === 0 ? 'sprout' : o.type);
    if (o.type === 'portal' && semDeserto) continue;
    if (!must(model, `sem modelo para ${o.type}${o.fruta ? ` de ${o.fruta}` : ''}`, `${o.cx},${o.cz}`)) continue;
    tris += model.tris + (o.fruit ?? 0) * (models.get(o.fruta ? `fruit_${o.fruta}` : 'fruit')?.tris ?? 0);
    const [w, d] = sizeOf(o.type), off = [(w - 1) / 2, (d - 1) / 2];
    placed.push({ o, box: boxOf(model.pts, { rot: o.rot * Math.PI / 2, x: cellX(o.cx) + off[0], y: world.topY(o.cx, o.cz), z: cellZ(o.cz) + off[1] }) });
  }
  placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => {
    const d = overlap(a.box, b.box);
    should(d <= 0.1, `${a.o.type} entra ${f2(d)} m em ${b.o.type} de ${b.o.cx},${b.o.cz}`, `${a.o.cx},${a.o.cz}`);
  }));
  for (const n of PEOPLE) tris += models.get(n)?.tris ?? 0;
  tris += 18 * 350; // criaturas no limite
  // O mapa todo; a vista mais cheia é medida em tests/jogo.cjs (com sombra, terreno e gramado).
  // Era 620 mil na 0.6; a terra cresceu 1,45 vez.
  must(tris <= 900000, `${tris} triângulos só de objetos e bonecos, limite 900000`);
  should(tris <= 870000, `${tris} triângulos sem contar terreno e sombras: pouca folga`);
  console.log(`  triângulos: ${[...models.values()].map((m) => `${m.name} ${m.tris}`).join(', ')}`);
  console.log(`  cena externa (objetos, bonecos e criaturas, sem terreno): ${tris}`);
}

// ==================== 7. INTERIOR ====================
/** Mesmo papel de loadAssets(), montado a partir dos GLB lidos acima. */
function nodeAssets() {
  const geometry = (pos, nor, col) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    return g;
  };
  const get = (name) => {
    if (!models.has(name)) throw new Error(`Modelo não encontrado: ${name}`);
    return models.get(name);
  };
  const cache = new Map();
  return {
    has: (name) => models.has(name),
    make(name) {
      const parts = {};
      const build = (node) => {
        const o = node.tris ? new THREE.Mesh(geometry(node.pos, node.nor, node.col)) : new THREE.Group();
        o.name = node.name;
        node.local.decompose(o.position, o.quaternion, o.scale);
        for (const c of node.children) {
          const child = build(c);
          parts[c.name] = child;
          o.add(child);
        }
        return o;
      };
      const g = new THREE.Group();
      g.add(build(get(name).root));
      g.userData.parts = parts;
      return g;
    },
    geo(name) {
      if (!cache.has(name)) {
        const pos = [], nor = [], col = [];
        for (const n of get(name).nodes) {
          if (!n.tris) continue;
          const g = geometry(n.pos, n.nor, n.col).applyMatrix4(n.world);
          for (const v of g.attributes.position.array) pos.push(v);
          for (const v of g.attributes.normal.array) nor.push(v);
          for (const v of n.col) col.push(v);
        }
        cache.set(name, geometry(pos, nor, col));
      }
      return cache.get(name);
    },
  };
}

/** Inundação numa grade de 5 cm com um círculo de raio r. Devolve { free, near }. */
function flood(bounds, rects, start, r) {
  const G = 0.05;
  const nx = Math.floor((bounds.x1 - bounds.x0) / G + 1e-6), nz = Math.floor((bounds.z1 - bounds.z0) / G + 1e-6);
  const free = (x, z) => x >= bounds.x0 - 1e-6 && x <= bounds.x1 + 1e-6 && z >= bounds.z0 - 1e-6 && z <= bounds.z1 + 1e-6
    && rects.every((c) => Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1)) >= r - 1e-6);
  const key = (i, k) => k * (nx + 1) + i;
  const X = (i) => bounds.x0 + i * G, Z = (k) => bounds.z0 + k * G;
  const ok = (i, k) => i >= 0 && k >= 0 && i <= nx && k <= nz && free(X(i), Z(k));
  const corners = (x, z) => {
    const i = Math.floor((x - bounds.x0) / G), k = Math.floor((z - bounds.z0) / G);
    return [[i, k], [i + 1, k], [i, k + 1], [i + 1, k + 1]];
  };
  const seen = new Set(), queue = [];
  const push = (i, k) => { if (ok(i, k) && !seen.has(key(i, k))) { seen.add(key(i, k)); queue.push([i, k]); } };
  if (free(start.x, start.z)) for (const [i, k] of corners(start.x, start.z)) push(i, k);
  for (let q = 0; q < queue.length; q++) for (const [dx, dz] of DIRS) push(queue[q][0] + dx, queue[q][1] + dz);
  return {
    free,
    /** O ponto é livre e encosta numa parte alcançada? */
    reached: (x, z) => free(x, z) && corners(x, z).some(([i, k]) => i >= 0 && i <= nx && seen.has(key(i, k))),
    /** Alguma posição alcançada fica a até d do ponto? */
    near: (x, z, d) => queue.some(([i, k]) => Math.hypot(X(i) - x, Z(k) - z) <= d),
  };
}

/** Lojas e prefeitura por dentro: nada atravessado, tudo alcançável, dono com caminho livre. */
function checkRooms() {
  const inside = Object.keys(BUILDINGS).filter((t) => ['prefeitura', 'loja'].includes(BUILDINGS[t].acao) && !t.startsWith('stall'));
  must(same(Object.keys(ROOMS).sort(), inside.sort()), `salas: ${Object.keys(ROOMS)}`);
  for (const [id, room] of Object.entries(ROOMS)) {
    const { x: X, z: Z } = room.size, R = 0.28, solid = [];
    const boxes = room.props.map(([model, x, z, turns = 0, w, d]) => {
      const place = { x, z, y: 0, rot: turns * QUARTER }, box = boxOf(models.get(model).pts, place), pos = `${id} ${model} ${x},${z}`;
      const out = Math.max(-X - box.x0, box.x1 - X, -Z - box.z0, box.z1 - Z);
      must(out <= 0.05, `atravessa a parede em ${f2(out)} m`, pos);
      if (w) {
        const r = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
        solid.push(r);
        const foot = boxOf(models.get(model).pts, { ...place, maxY: 0.7 });
        should(Math.max(r.x0 - foot.x0, foot.x1 - r.x1, r.z0 - foot.z0, foot.z1 - r.z1) <= 0.08, 'passa do colisor', pos);
      }
      return { box, pos, flat: !w };
    });
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      if (!a.flat && !b.flat) must(overlap(a.box, b.box) <= 0.04, `entra ${f2(overlap(a.box, b.box))} m em ${b.pos}`, a.pos);
    }));
    const free = (x, z, r) => Math.abs(x) <= X - r && Math.abs(z) <= Z - r
      && solid.every((c) => Math.hypot(x - Math.min(c.x1, Math.max(c.x0, x)), z - Math.min(c.z1, Math.max(c.z0, z))) >= r);
    // a pé, em passos de 5 cm, desde a entrada
    const seen = new Set(), queue = [[0, Math.round((Z - 1) * 20)]];
    must(free(0, Z - 1, R), 'entrada tapada', id);
    while (queue.length) {
      const [i, k] = queue.pop(), key = `${i},${k}`;
      if (seen.has(key) || !free(i / 20, k / 20, R)) continue;
      seen.add(key);
      queue.push([i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]);
    }
    const near = (x, z, r) => [...seen].some((s) => { const [i, k] = s.split(','); return Math.hypot(i / 20 - x, k / 20 - z) <= r; });
    must(near(0, Z - 0.33, 0.3), 'saída fora de alcance', id);
    for (const s of [room.service, ...room.spots]) must(near(s.x, s.z, 0.25), `"${s.label}" fora de alcance`, `${id} ${s.x},${s.z}`);
    must(near(room.keeper.x, room.keeper.z, 1.6), 'o dono está longe demais do cliente', id);
    const way = [[0, Z - 0.33], ...room.trail];
    must(same(room.trail.at(-1), [room.keeper.x, room.keeper.z]), 'o caminho não termina no balcão', id);
    way.slice(1).forEach(([x, z], i) => {
      const [a, b] = way[i];
      for (let t = 0; t <= 1; t += 0.05) must(free(a + (x - a) * t, b + (z - b) * t, 0.2), `o dono atravessa um móvel em ${f2(a + (x - a) * t)},${f2(b + (z - b) * t)}`, id);
    });
    must(NPCS.filter((n) => n.agenda.some((a) => a.sala === id)).length === 1, 'devia ter um dono', id);
  }
  const mayor = NPCS.find((n) => n.id === 'capivara').agenda;
  for (let h = 8; h < 18; h++) must(mayor.filter((a) => a.h <= h).at(-1).sala === 'townhall', `às ${h}h o prefeito não está na prefeitura`);
}

async function checkInterior() {
  if (!must(FURNISH.every((n) => models.has(n)), 'sem todos os móveis não dá para medir a sala')) return;
  // Canvas de mentira para a tela da TV.
  const pen = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
  const { createInterior } = await import('../src/interior.js');
  const ctx = fakeCtx();
  ctx.assets = nodeAssets();
  ctx.audio = { play() {} };
  ctx.mode = 'dentro';
  Object.assign(ctx.player, { busy: false, locked: false, teleport(x, z) { this.pos.set(x, 0, z); }, lookAt() {} });
  ctx.input = { x: 0, z: 0, run: false };
  const room = createInterior(ctx);
  ctx.interior = room;
  for (let i = 0; i < 10; i++) room.update(0.05);

  // A tabela de móveis não é exportada: lemos do arquivo para comparar com o GLB.
  const src = fs.readFileSync(path.join(ROOT, 'src/interior.js'), 'utf8');
  const size = src.match(/const X = ([\d.]+), Z = ([\d.]+)/);
  const X = size ? +size[1] : 3, Z = size ? +size[2] : 2.5;
  must(X === 3 && Z === 2.5, `sala de ${X * 2}x${Z * 2} m, contrato pede 6x5`);
  const grab = (name, re) => {
    const m = src.match(re);
    return must(m, `não achei ${name} em interior.js (atualize o teste)`) ? new Function('PI', 'X', 'Z', `return ${m[1]};`)(Math.PI, X, Z) : null;
  };
  const table = grab('FURNITURE', /const FURNITURE = (\[[\s\S]*?\r?\n\]);/);
  const LAMP = grab('LAMP', /const LAMP = (\{[^}]*\})/);
  const TV = grab('TV', /const TV = (\{[^}]*\})/);
  const RADIO = grab('RADIO', /const RADIO = (\{[^}]*\})/);
  if (!table || !LAMP || !TV || !RADIO) return;
  const top = (name) => boxOf(models.get(name).pts).y1;
  const items = [
    ...table,
    { model: 'floorlamp', rot: 0, ...LAMP },
    { model: 'tv', rot: 0, ...TV, y: top('tvstand') },
    { model: 'radio', ...RADIO, y: top('table') },
  ].map((f) => {
    const place = { rot: f.rot, x: f.x, y: f.y ?? 0, z: f.z };
    return { ...f, pos: `${f.x},${f.z}`, box: boxOf(models.get(f.model).pts, place), low: boxOf(models.get(f.model).pts, { ...place, maxY: 1.2 }), foot: boxOf(models.get(f.model).pts, { ...place, maxY: 0.32 }) };
  });

  for (const f of items) {
    const b = f.box, out = Math.max(-X - b.x0, b.x1 - X, -Z - b.z0, b.z1 - Z);
    must(out <= 0.05, `${f.model} atravessa a parede em ${f2(out)} m`, f.pos);
    if (f.w) {
      const r = { x0: f.x - f.w / 2, x1: f.x + f.w / 2, z0: f.z - f.d / 2, z1: f.z + f.d / 2 };
      const more = Math.max(r.x0 - f.foot.x0, f.foot.x1 - r.x1, r.z0 - f.foot.z0, f.foot.z1 - r.z1);
      should(more <= 0.06, `${f.model} passa ${f2(more)} m do colisor`, f.pos);
      const less = Math.max(f.box.x0 - r.x0, r.x1 - f.box.x1, f.box.z0 - r.z0, r.z1 - f.box.z1);
      should(less <= 0.1, `colisor de ${f.model} sobra ${f2(less)} m`, f.pos);
      must(room.colliders.some((c) => Math.abs(c.x0 - r.x0) + Math.abs(c.x1 - r.x1) + Math.abs(c.z0 - r.z0) + Math.abs(c.z1 - r.z1) < 1e-6), `${f.model} sem colisor`, f.pos);
    }
  }
  items.forEach((a, i) => items.slice(i + 1).forEach((b) => {
    const d = overlap(a.box, b.box);
    must(d <= 0.04, `${a.model} entra ${f2(d)} m em ${b.model} de ${b.pos}`, a.pos);
  }));

  // Alcance: com os móveis medidos e também com os colisores do jogo.
  const R = 0.28;
  const real = items.filter((f) => f.w).map((f) => f.low);
  const { spawn, exit, bounds } = room;
  must(Math.abs(bounds.x1 - (X - R)) < 1e-6 && Math.abs(bounds.z1 - (Z - R)) < 1e-6, 'bounds não descontam o raio 0,28');
  const targets = [...room.interactables, { id: 'saída', ...exit }];
  must(new Set(targets.map((t) => t.id)).size === targets.length, 'ids de interação repetidos');
  for (const [name, rects] of [['móveis do GLB', real], ['colisores', room.colliders]]) {
    const map = flood(bounds, rects, spawn, R);
    must(map.free(spawn.x, spawn.z), `entrada dentro de um móvel (${name})`, `${spawn.x},${spawn.z}`);
    for (const t of targets) must(map.reached(t.x, t.z), `${t.id} inalcançável da entrada (${name})`, `${t.x},${t.z}`);
  }
  // Passagem de 1 m: um círculo de 0,5 deve chegar ao alcance de cada ponto.
  const extra = 0.5 - R;
  const wide = flood({ x0: bounds.x0 + extra, x1: bounds.x1 - extra, z0: bounds.z0 + extra, z1: bounds.z1 - extra }, real, spawn, 0.5);
  for (const t of targets) {
    should(wide.near(t.x, t.z, t.r), `passagem com menos de 1 m até ${t.id}`, `${t.x},${t.z}`);
    if (t.id !== 'saída') must(typeof t.label === 'string' && t.label && typeof t.run === 'function', `${t.id} sem label ou run`, `${t.x},${t.z}`);
  }
  for (const id of ['bed', 'tv', 'wardrobe']) must(targets.some((t) => t.id === id), `falta a interação ${id}`);

  checkEdit(ctx, room, createInterior);
}

/** Edição da casa: mexe em tudo ao acaso e confere as regras com uma conta à parte. */
function checkEdit(ctx, room, createInterior) {
  const { edit, spawn, exit, bounds, interactables } = room;
  const R = 0.28, state = ctx.state;
  const rects = () => clone(room.colliders);
  const first = rects();
  const legal = (where) => {
    const list = rects();
    let ok = true;
    const no = (cond, msg) => { if (!must(cond, msg, where)) ok = false; };
    list.forEach((a, i) => {
      no(a.x0 >= -3.01 && a.x1 <= 3.01 && a.z0 >= -2.51 && a.z1 <= 2.51, `móvel fora da sala: ${JSON.stringify(a)}`);
      list.slice(i + 1).forEach((b) => no(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) <= 0.011 || Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) <= 0.011, 'dois móveis no mesmo lugar'));
    });
    const map = flood(bounds, list, spawn, R);
    no(map.free(spawn.x, spawn.z) && map.reached(exit.x, exit.z), 'entrada ou saída tapada');
    for (const id of ['bed', 'wardrobe']) {
      const t = interactables.find((o) => o.id === id);
      no(map.near(t.x, t.z, t.r), `${id} inalcançável`);
    }
    return ok;
  };

  must(!edit.active && edit.move(1, 0) !== true && same(rects(), first), 'mexeu em móvel sem estar editando');
  edit.start();
  if (!must(edit.active, 'edit.start() não ligou a edição')) return;
  must(ctx.player.locked === true, 'jogador solto durante a edição');
  const ids = (edit.items ?? []).map((o) => o.id);
  must(ids.length >= 14, `só ${ids.length} móveis editáveis`);
  for (const id of ids) {
    edit.pick(id);
    must(edit.selected === id, `pick não selecionou, ficou ${edit.selected}`, id);
  }
  edit.pick('nada');
  must(edit.selected === null, 'pick aceitou móvel inexistente');

  const rnd = seeded(31);
  let moved = 0, bad = 0;
  for (let i = 0; i < 400 && bad < 3; i++) {
    const id = ids[Math.floor(rnd() * ids.length)], [dx, dz] = DIRS[Math.floor(rnd() * 4)], steps = 1 + Math.floor(rnd() * 25);
    edit.pick(id);
    if (rnd() < 0.35) edit.rotate();
    for (let k = 0; k < steps; k++) edit.move(dx, dz);
    edit.pick(null); // soltar: posição inválida volta à última válida
    if (state.room[id]) moved++;
    if (!legal(`arrumação ${i}, ${id}`)) bad++;
  }
  must(moved > 100 && Object.keys(state.room).length >= 8, `teste fraco: ${moved} mudanças, ${Object.keys(state.room).length} móveis fora do lugar`);
  for (const [id, m] of Object.entries(state.room)) must(ids.includes(id) && [m.x, m.z, m.rot].every(Number.isFinite), `state.room inválido: ${JSON.stringify(m)}`, id);
  edit.stop();
  must(!edit.active && ctx.player.locked === false, 'stop() não soltou o jogador');
  must(flood(bounds, rects(), ctx.player.pos, R).free(ctx.player.pos.x, ctx.player.pos.z), 'jogador preso num móvel depois da edição');

  // Recarregar traz a mesma arrumação; restaurar volta ao começo; save estragado não derruba.
  const kept = rects(), fresh = (saved) => {
    const c = fakeCtx({ state: { room: saved } });
    Object.assign(c, { assets: ctx.assets, audio: ctx.audio, input: ctx.input, mode: 'dentro' });
    return createInterior(c);
  };
  must(same(clone(fresh(clone(state.room)).colliders), kept), 'arrumação diferente depois de recarregar');
  edit.start();
  edit.reset();
  edit.stop();
  must(same(rects(), first) && same(state.room, {}), 'Restaurar não voltou ao começo');
  for (const junk of [null, 'x', [], { bed: null }, { bed: { x: 'a', z: 0, rot: 0 } }, { nada: { x: 0, z: 0, rot: 0 } }, { bed: { x: 0, z: 2, rot: 0 } }, { bed: { x: 1e9, z: -1e9, rot: NaN } }, { sofa: { x: -2, z: 1.75, rot: 0 } }]) {
    must(same(clone(fresh(junk).colliders), first), `state.room estragado mudou a sala: ${JSON.stringify(junk)}`);
  }
}

// ==================== 8. GUARDA-ROUPA ====================
function checkLook() {
  must(same(validLook(DEFAULT_LOOK), DEFAULT_LOOK), 'visual padrão não passa na validação');
  must(same(LOOK_SLOTS, ['eyes', 'hair', 'top', 'bottom']), `LOOK_SLOTS: ${LOOK_SLOTS}`);
  const STYLES = {
    eyes: ['redondo', 'brilhante', 'gatinho', 'sonolento', 'pontinho', 'estrela', 'cilios', 'sereno'],
    hair: ['topete', 'curto', 'rabo', 'coque', 'chiquinhas', 'cacheado', 'longo', 'franjinha', 'tranca', 'espetado', 'moicano'],
    top: ['listrada', 'manga', 'regata', 'moletom', 'jardineira', 'colete', 'social', 'vestido'],
    bottom: ['bermuda', 'calca', 'saia', 'shortinho', 'saia_longa', 'jogger'],
  };
  for (const [slot, ids] of Object.entries(STYLES)) must(same([...(LOOK[slot]?.estilos ?? []).map(([id]) => id)].sort(), [...ids].sort()), `estilos: ${LOOK[slot]?.estilos.map(([id]) => id)}`, slot);
  must(LOOK.eyes?.cor === 'eyesColor' && LOOK.eyes.cores.length >= 6 && DEFAULT_LOOK.eyes === 'redondo', 'olhos: cor, quantidade de cores ou padrão errados');
  const v1 = validLook({ hair: 'coque', hairColor: '#f29ab6', top: 'moletom', topColor: '#5b8fd8', bottom: 'saia', bottomColor: '#4a4548' });
  must(v1.hair === 'coque' && v1.top === 'moletom' && v1.eyes === 'redondo' && v1.eyesColor === DEFAULT_LOOK.eyesColor, `visual da versão 0.2 perdido: ${JSON.stringify(v1)}`);
  for (const slot of LOOK_SLOTS) {
    const L = LOOK[slot];
    must(L.nome && L.estilos.every(([, nome]) => nome), 'sem nome', slot);
    must(L.estilos.some(([id]) => id === DEFAULT_LOOK[slot]), `estilo padrão fora da lista: ${slot}`);
    must(L.cores.some(([hex]) => hex === DEFAULT_LOOK[L.cor]), `cor padrão fora da lista: ${slot}`);
    must(new Set(L.cores.map(([hex]) => hex)).size === L.cores.length, `cor repetida em ${slot}`);
    for (const [hex, nome] of L.cores) must(/^#[0-9a-f]{6}$/.test(hex) && nome, `cor inválida ${hex}`, slot);
    for (const [id] of L.estilos) must(/^[a-z_]+$/.test(id), `estilo com nome inválido: ${id}`, slot);
  }
  // save velho (sem visual) ou estragado volta ao padrão, campo a campo
  for (const bad of [undefined, null, 'x', [], { hair: 'careca', topColor: 'red' }, { hair: '__proto__' }]) {
    const r = validLook(bad);
    must(LOOK_SLOTS.every((slot) => r[slot] === DEFAULT_LOOK[slot] && r[LOOK[slot].cor] === DEFAULT_LOOK[LOOK[slot].cor]), `visual estragado aceito: ${JSON.stringify(bad)}`);
  }
  const mix = validLook({ hair: 'coque', hairColor: '#f29ab6', top: 'nada', bottom: 'saia', bottomColor: '#000000' });
  must(mix.hair === 'coque' && mix.hairColor === '#f29ab6' && mix.top === DEFAULT_LOOK.top && mix.bottom === 'saia' && mix.bottomColor === DEFAULT_LOOK.bottomColor,
    `visual misturado errado: ${JSON.stringify(mix)}`);
}

// ==================== 9. SAVE ====================
const V1 = 'ilha-prototipo-v1', V2 = 'ilha-prototipo-v2', V3 = 'ilha-prototipo-v3';
const fakeStore = (data = {}) => ({
  data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; },
});
/** Save da versão 0.2 com mudanças do jogador: chão subido em (6,12), terra nova em (3,12), cerca em (15,13). */
function oldSave() {
  const rows = OLD_ROWS.map((r) => [...r]);
  const heights = rows.map((r) => r.map((c) => ('.' === c ? 0 : 'GC'.includes(c) ? 2 : c === 'H' ? 3 : 1)));
  const kinds = rows.map((r) => r.map((c) => ('.a'.includes(c) ? 1 : 'cC'.includes(c) ? 2 : 0)));
  heights[12][6] = 2;
  heights[12][3] = 1;
  const objects = [
    ['house', 8, 5], ['mailbox', 8, 9], ['sellbox', 13, 9], ['tree', 6, 5, 2, 3], ['tree', 14, 16, 1, 0], ['flower_red', 5, 11, 1], ['fence', 15, 13], ['bench', 9, 12],
  ].map(([type, cx, cz, stage, fruit], i) => ({ id: i + 1, type, cx, cz, rot: 0, ...(stage === undefined ? {} : { stage }), ...(fruit === undefined ? {} : { fruit }) }));
  return {
    v: 1, minutes: 700, day: 6, coins: 777, inv: { fruit: 3, seed_red: 2, lamp: 1 }, tool: 'path', seed: 'seed_red',
    friendship: { coelho: 40, raposa: 7 }, talkedDay: { coelho: 5 }, goals: { oi_vizinho: { v: 1, ok: true } }, stats: { frutas: 12 },
    world: { heights: heights.flat().join(''), kinds: kinds.flat().join(''), objects }, pos: { x: 0.5, z: 1.5 }, muted: true,
    look: { hair: 'coque', hairColor: '#f29ab6', top: 'moletom', topColor: '#5b8fd8', bottom: 'saia', bottomColor: '#4a4548' },
  };
}

/** Save da 0.6 (48x48) com mudanças do jogador, nas coordenadas da 0.6. */
function oldSave2(change = () => {}) {
  const LEVEL = (c) => (c === '.' ? 0 : 'GCKMFP'.includes(c) ? 2 : 'HN'.includes(c) ? 3 : 1);
  const heights = V2_ROWS.map((r) => [...r].map(LEVEL));
  const kinds = V2_ROWS.map((r) => [...r].map((c) => ('.a'.includes(c) ? 1 : c === 'N' ? 4 : c === 'H' ? 0 : 'gackmfsptdlr'.indexOf(c.toLowerCase()))));
  const objects = MAP.objects.map(clone).map((o) => ({ ...o, cx: o.cx - OFFSET_V2.x, cz: o.cz - OFFSET_V2.z }))
    .filter((o) => ![...mapa.V3_OBJECTS, ...mapa.V4_OBJECTS, ...mapa.V5_OBJECTS].some((n) => n.type === o.type && n.cx - OFFSET_V2.x === o.cx && n.cz - OFFSET_V2.z === o.cz))
    .concat([['bush', 23, 17], ['tree', 24, 17], ['bench', 26, 17]].map(([type, cx, cz]) => ({ type, cx, cz, rot: 0, ...(type === 'tree' && { stage: 2, fruit: 3 }) }))) // onde a 0.8 pôs o portal
    .map((o, i) => ({ ...o, id: i + 1 }));
  const at = (cx, cz) => objects.findIndex((o) => o.cx === cx && o.cz === cz);
  change({ heights, kinds, objects, at });
  return {
    v: 2, minutes: 900, day: 12, coins: 4321, inv: { fruit: 5, isca: 2, seed_pink: 1 }, tool: 'hand', shovel: 'floor', floor: 8, hold: 'seed_pink',
    friendship: { coelho: 61, urso: 12 }, talkedDay: { gato: 11 }, goals: { oi_vizinho: { v: 1, ok: true } }, stats: { frutas: 40, peixes: 9 },
    room: { bed: { x: 1.5, z: -1, rot: 1 } }, album: { fish_dourado: 2, bicho_sapo: 1 }, prizes: { peixes_4: true }, buff: { correr: 30 },
    world: { heights: heights.flat().join(''), kinds: kinds.flat().map((k) => k.toString(36)).join(''), objects }, pos: { x: 7.5, z: -2.5 }, muted: true,
    look: validLook({ hair: 'coque', eyes: 'gatinho' }),
  };
}

function checkV2(loadState) {
  const { x: ox, z: oz } = OFFSET_V2, base = createWorld(MAP), load = (raw) => loadState(fakeStore({ [V2]: JSON.stringify(raw) }));
  const plain = oldSave2(), text = JSON.stringify(plain), store = fakeStore({ [V2]: text }), p = loadState(store);
  must(store.data[V2] === text, 'a migração apagou ou mudou o save da versão 2');
  if (!must(p?.v === 3, 'não migrou o save da versão 2')) return;
  for (const k of ['minutes', 'day', 'coins', 'inv', 'tool', 'shovel', 'floor', 'hold', 'friendship', 'talkedDay', 'goals', 'room', 'album', 'prizes', 'buff', 'muted', 'look']) {
    must(same(p[k], plain[k]), `migração da versão 2 perdeu ${k}: ${JSON.stringify(p[k])}`);
  }
  must(p.stats.frutas === 40 && p.stats.peixes === 9, 'migração da versão 2 perdeu os contadores');
  must(same(p.visto, { fruit: true, isca: true, seed_pink: true, fish_dourado: true, bicho_sapo: true }), `visto migrado: ${JSON.stringify(p.visto)}`);
  // mesma célula: as duas grades são centradas na origem
  const step = (N - 48) / 2;
  must(same(p.pos, { x: 7.5 + ox - step, z: -2.5 + oz - step }), `posição migrada da versão 2: ${JSON.stringify(p.pos)}`);
  // Quem não mexeu em nada recebe exatamente a ilha nova.
  const key = (list) => list.map((o) => [o.type, o.cx, o.cz, o.rot, o.stage, o.fruit, o.fruta].join()).sort();
  must(p.world.heights === base.serialize().heights && p.world.kinds === base.serialize().kinds, 'save sem mudanças não ficou com o terreno novo');
  must(same(key(p.world.objects), key(base.objects)), 'save sem mudanças não ficou com os objetos novos');

  // Terreno mudado, objeto arrancado, objeto posto, estágio de planta.
  const TREE_CUT = [37, 24];
  const s = load(oldSave2(({ heights, kinds, objects, at }) => {
    heights[12][6] = 2;                          // gramado do jardim subido
    heights[16][5] = 0;                          // laguinho cavado perto de casa
    kinds[16][6] = 10;                           // lajota no gramado
    heights[18][24] = 0;                         // laguinho cavado onde a 0.8 pôs o portal
    heights[1][30] = 1; kinds[1][30] = 1;        // aterro no mar, onde a 0.7 tem o pomar
    heights[42][5] = 1; kinds[42][5] = 8;        // aterro num canto que continua mar
    objects.splice(at(...TREE_CUT), 1);          // árvore arrancada
    objects.splice(at(30, 19), 1);               // banco da praça guardado
    objects.push({ id: 900, type: 'fence_white', cx: 5, cz: 42, rot: 1 }, { id: 901, type: 'tree', cx: 25, cz: 21, rot: 0, stage: 1, fruit: 0, watered: true });
    objects[at(18, 14)].fruit = 1;
  }));
  if (!must(s, 'não migrou a ilha mudada da versão 2')) return;
  const w = createWorld(MAP, s.world), T = (x, z) => [x + ox, z + oz];
  must(w.h(...T(6, 12)) === 2 && w.h(...T(5, 16)) === 0 && w.kind(...T(6, 16)) === 10, 'terreno mudado pelo jogador na 0.6 não foi mantido');
  must(w.h(...T(30, 1)) === 1 && w.kind(...T(30, 1)) === 1, 'aterro do jogador onde a ilha cresceu não foi mantido');
  must(w.h(...T(5, 42)) === 1 && w.kind(...T(5, 42)) === 8 && w.objectAt(...T(5, 42))?.type === 'fence_white', 'aterro ou cerca do jogador no mar sumiu');
  must(!w.objectAt(...T(...TREE_CUT)) && !w.objectAt(...T(30, 19)), 'objeto que o jogador tirou voltou');
  const young = w.objectAt(...T(25, 21)), picked = w.objectAt(...T(18, 14));
  must(young?.type === 'tree' && young.stage === 1 && young.watered === true && !('fruta' in young), 'muda plantada na 0.6 perdeu o estado');
  must(picked?.type === 'tree' && picked.fruit === 1, 'árvore já sacudida voltou cheia');
  must(w.objects.length === base.objects.length, `${w.objects.length} objetos depois da migração, esperado ${base.objects.length}`);
  must(new Set(w.objects.map((o) => o.id)).size === w.objects.length, 'ids repetidos depois da migração');
  for (const [name, q] of Object.entries(MAP.points)) must(w.path(w.spawn.cx, w.spawn.cz, q.cx, q.cz), `ponto ${name} inalcançável depois da migração da versão 2`);

  // O jogador parado onde nasce um objeto novo continua no lugar.
  const born = mapa.V3_OBJECTS.find((o) => o.type !== 'bench' && V2_ROWS[o.cz - oz]?.[o.cx - ox] && V2_ROWS[o.cz - oz][o.cx - ox] !== '.' && base.blocked(o.cx, o.cz));
  if (born) {
    const pos = { x: cellX(born.cx), z: cellZ(born.cz) }, there = load({ ...oldSave2(), pos: { x: pos.x - ox + step, z: pos.z - oz + step } });
    must(same(there?.pos, pos), `objeto novo tomou o lugar do jogador: ${JSON.stringify(there?.pos)}`, `${born.cx},${born.cz}`);
  }
  const lost = load({ ...oldSave2(), pos: { x: 900, z: 'a' } });
  must(lost && lost.pos === null, 'posição estragada da versão 2 devia voltar ao início');

  // Estragado: nunca derruba a carga.
  const old = oldSave2();
  for (const world of [null, 7, {}, { heights: '1', kinds: '0', objects: [] }, { ...old.world, kinds: old.world.kinds.replace('0', 'z') }, { ...old.world, objects: null },
    { ...old.world, objects: [null, 3, { type: 'x' }, { type: 'tree' }, { type: 'house', cx: 1, cz: 1 }, { type: 'tree', cx: 9, cz: 9, stage: 99, fruta: {} }] }]) {
    let r;
    try { r = load({ ...old, world }); } catch (e) { r = e; }
    must(!(r instanceof Error) && (r === null || r.v === 3), `save v2 estragado derrubou a carga: ${r}`);
    if (r) must(createWorld(MAP, r.world).objects.length >= mapa.V3_OBJECTS.length, 'save v2 só com objetos ruins ficou sem ilha');
  }
  must(loadState(fakeStore({ [V2]: text, [V3]: '{"v":3,' }))?.coins === 4321, 'com o save v3 ilegível, devia valer o v2');
}

/** Saves de antes do portal (0.7 e anteriores) e as melhorias da vila. */
function checkPortal(loadState, fresh) {
  const base = createWorld(MAP), portal = base.building('portal'), clean = base.serialize();
  if (!must(portal, 'o mapa não tem o portal')) return;
  const lot = []; // pegada e frente
  for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) lot.push([31 + x, 25 + z]);
  /** Save v3 como a 0.7 gravava: sem portal nem o que veio com ele, com o que havia ali. */
  const before = (change = () => {}) => {
    const heights = base.heights.slice(), kinds = base.kinds.slice(), state = clone(fresh);
    for (const [x, z] of lot) kinds[idx(x, z)] = z === 27 ? 3 : 0;
    let id = 900;
    const objects = clean.objects.map(clone).filter((o) => !mapa.V4_OBJECTS.some((n) => n.type === o.type && n.cx === o.cx && n.cz === o.cz));
    const put = (type, cx, cz, more) => objects.push({ id: id++, type, cx, cz, rot: 0, ...more });
    const drop = (cx, cz) => { const i = objects.findIndex((o) => o.cx === cx && o.cz === cz); if (i >= 0) objects.splice(i, 1); };
    put('bush', 31, 25); put('tree', 32, 25, { stage: 2, fruit: 3 }); put('bench', 34, 25);
    delete state.deserto; delete state.vila;
    Object.assign(state, { coins: 555, inv: { fruit: 2 }, pos: null });
    change({ heights, kinds, objects, put, drop, state });
    return { ...state, world: { heights: [...heights].join(''), kinds: [...kinds].map((k) => k.toString(36)).join(''), objects } };
  };
  const load = (raw) => loadState(fakeStore({ [V3]: JSON.stringify(raw) }));
  const key = (list) => list.map((o) => [o.type, o.cx, o.cz, o.stage].join()).sort();
  const reach = (w, why) => { for (const [n, q] of Object.entries(MAP.points)) must(w.path(w.spawn.cx, w.spawn.cz, q.cx, q.cz), `ponto ${n} inalcançável: ${why}`); };
  const door = { x: cellX(32), z: cellZ(27) };

  const s = load(before());
  if (!must(s, 'não carregou o save da 0.7')) return;
  must(same(key(s.world.objects), key(clean.objects)) && s.world.kinds === clean.kinds, 'save da 0.7 sem mudanças não ficou igual à ilha nova');
  must(same(s.inv, { fruit: 2 }) && s.coins === 555, `enfeite do mapa virou item do jogador: ${JSON.stringify(s.inv)}`);
  must(same(s.vila, {}) && same(s.deserto, { visitas: 0, vencidos: 0, guardiao: 0, bau: 0 }), 'save da 0.7 sem os campos novos');
  const again = load({ ...s });
  must(same(key(again.world.objects), key(s.world.objects)) && again.world.kinds === s.world.kinds && again.world.heights === s.world.heights && same(again.inv, s.inv), 'carregar de novo mudou a ilha ou a mochila');

  // Tudo o que era do jogador volta; ele sai do caminho; o terreno é refeito.
  const mine = load(before(({ heights, kinds, put, drop, state }) => {
    drop(31, 25); drop(32, 25);
    put('lamp', 31, 25, { day: 3 }); put('fence', 33, 26); put('flower_red', 32, 27, { stage: 1 }); put('tree', 31, 26, { stage: 2, fruit: 1, fruta: 'peach', day: 4 }); put('shell', 33, 27);
    heights[idx(32, 26)] = 0; heights[idx(33, 25)] = 3; kinds[idx(32, 27)] = 9;
    state.pos = { x: cellX(32), z: cellZ(25) };
  }));
  if (must(mine, 'não carregou a ilha mudada da 0.7')) {
    must(same(Object.entries(mine.inv).sort(), Object.entries({ fence: 1, fruit: 2, lamp: 1, seed_peach: 1, seed_red: 1, shell: 1 })), `mochila depois do portal: ${JSON.stringify(mine.inv)}`);
    must(same(mine.pos, door), `jogador preso no portal: ${JSON.stringify(mine.pos)}`);
    const w = createWorld(MAP, mine.world);
    must(w.building('portal') && lot.every(([x, z]) => w.h(x, z) === base.h(x, z) && w.kind(x, z) === base.kind(x, z)), 'terreno do portal não foi refeito');
    must(mine.visto.lamp && mine.visto.seed_peach, 'item devolvido sem contar como visto');
    reach(w, 'jogador mexeu no lugar do portal');
  }
  // Portal cercado de água por todos os lados.
  const moat = load(before(({ heights }) => { for (let z = 27; z <= 29; z++) for (let x = 29; x <= 36; x++) heights[idx(x, z)] = 0; }));
  if (must(moat, 'não carregou a ilha com o fosso')) must(createWorld(MAP, moat.world).path(41, 31, 32, 27), 'portal inalcançável depois do fosso');

  // Versões antigas: jogador parado onde nasceu o portal.
  const v2 = loadState(fakeStore({ [V2]: JSON.stringify({ ...oldSave2(({ objects, at }) => { objects.splice(at(24, 17), 1); objects.push({ id: 950, type: 'lamp', cx: 24, cz: 17, rot: 0, day: 5 }); }), pos: { x: cellX(32), z: cellZ(25) } }) }));
  must(same(v2?.pos, door) && v2.inv.lamp === 1, `v2 em cima do portal: ${JSON.stringify([v2?.pos, v2?.inv])}`);
  if (v2) reach(createWorld(MAP, v2.world), 'v2 com o portal');

  // Campos novos estragados não entram nem derrubam.
  const bad = load({ ...before(), deserto: { visitas: 'x', vencidos: 3.7, guardiao: -4, bau: 9, nada: 1 }, vila: { canteiro: 'sim', varal: true, toString: true } });
  must(same(bad?.deserto, { visitas: 0, vencidos: 3, guardiao: 0, bau: 9 }) && same(bad?.vila, { varal: true }), `campos do deserto estragados: ${JSON.stringify([bad?.deserto, bad?.vila])}`);
  for (const v of [null, 7, [], 'x']) must(load({ ...before(), deserto: v, vila: v })?.coins === 555, `deserto/vila = ${JSON.stringify(v)} derrubou o save`);
  // Peça da vila sem a entrega some; com a entrega e sem a peça, volta.
  must(createWorld(MAP, bad.world).objects.filter((o) => o.type === 'vila_varal').length === 2, 'melhoria feita não voltou do save');
  const fake = load(before(({ put }) => { put('vila_estatua', 35, 26); put('vila_canteiro', 20, 30); }));
  must(!fake.world.objects.some((o) => o.type.startsWith('vila_')), 'peça da vila sem entrega ficou');
}

async function checkSave() {
  const { newState, loadState, createSave, clearSave } = await import('../src/save.js');
  const fresh = newState();
  must(fresh.v === 3, `versão ${fresh.v}, esperado 3`);
  for (const [k, v] of Object.entries({ tool: 'hand', shovel: 'raise', floor: 2, hold: null, room: {}, album: {}, prizes: {}, buff: {} })) must(same(fresh[k], v), `estado novo: ${k} = ${JSON.stringify(fresh[k])}`);
  must(same(Object.keys(fresh.visto).sort(), Object.keys(START.inv).sort()), `estado novo: visto = ${JSON.stringify(fresh.visto)}`);
  must(fresh.look.eyes === 'redondo', 'estado novo sem olhos');
  must(loadState(fakeStore()) === null, 'sem save devia dar null');

  // Ida e volta da versão 3.
  const store = fakeStore(), ctx = fakeCtx();
  Object.assign(ctx.state, clone(fresh), {
    coins: 321, tool: 'hand', shovel: 'floor', floor: 9, hold: 'fence', inv: { isca: 3, bicho_sapo: 1, fence: 1 }, room: { bed: { x: 1, z: 1, rot: 1 } },
    album: { fish_dourado: 2 }, prizes: { x: true }, buff: { correr: 60 }, look: validLook({ eyes: 'gatinho' }), visto: { orange: true, isca: true },
  });
  const c = findCell((x, z) => ctx.world.canPlace(x, z) && !inRing(x, z) && ctx.world.kind(x, z) === 0);
  ctx.world.edit('floor', ...c, [], 11);
  const want = clone(ctx.state);
  must(createSave(ctx, () => ({ x: 3, z: -4 }), store).saveNow() !== false && store.data[V3], 'não gravou na chave v3');
  const back = loadState(store);
  if (must(back?.v === 3, 'não carregou o próprio save')) {
    for (const k of ['coins', 'tool', 'shovel', 'floor', 'hold', 'inv', 'room', 'album', 'prizes', 'buff', 'look', 'friendship']) must(same(back[k], want[k]), `perdeu ${k}: ${JSON.stringify(back[k])}`);
    must(same(back.visto, { orange: true, isca: true, bicho_sapo: true, fence: true, fish_dourado: true }), `visto: ${JSON.stringify(back.visto)}`);
    must(same(back.pos, { x: 3, z: -4 }), `posição: ${JSON.stringify(back.pos)}`);
    must(createWorld(MAP, back.world).kind(...c) === 11, 'piso novo não voltou do save', c.join());
  }
  for (const tool of TOOL_IDS) must(loadState(fakeStore({ [V3]: JSON.stringify({ ...JSON.parse(store.data[V3]), tool, hold: null }) }))?.tool === tool, `perdeu a ferramenta ${tool}`);
  // Dado estragado não derruba nem entra (os avisos no console são esperados).
  console.warn = () => {};
  const bad = { ...JSON.parse(store.data[V3]), tool: 'raise', shovel: 'x', floor: 99, hold: 'toString', room: { bed: { x: 'a' }, nada: 3 }, album: 'x', visto: { nada: true, pear: 'x', peach: true, toString: true }, prizes: [], buff: { correr: 'x' }, pos: { x: 900, z: 0 } };
  const fixed = loadState(fakeStore({ [V3]: JSON.stringify(bad) }));
  if (must(fixed, 'campos estragados descartaram o save inteiro')) {
    must(TOOL_IDS.includes(fixed.tool) && ['raise', 'lower', 'floor'].includes(fixed.shovel) && KINDS[fixed.floor] && fixed.hold === null, `campos estragados: ${JSON.stringify([fixed.tool, fixed.shovel, fixed.floor, fixed.hold])}`);
    must(!Object.values(fixed.room).some((m) => !Number.isFinite(m?.x)), `room estragado: ${JSON.stringify(fixed.room)}`);
    must(fixed.visto.peach && !fixed.visto.nada && !fixed.visto.pear && !Object.hasOwn(fixed.visto, 'toString'), `visto estragado: ${JSON.stringify(fixed.visto)}`);
    must(same(fixed.album, {}) && !fixed.buff.correr && fixed.pos === null, 'album, buff ou pos estragados entraram');
  }
  for (const text of ['', '{', 'null', '[]', '{"v":3}', '{"v":2}', '{"v":7}']) must(loadState(fakeStore({ [V3]: text })) === null, `save ilegível aceito: ${text}`);

  checkV2(loadState);
  checkPortal(loadState, fresh);

  // Migração da versão 1.
  const old = oldSave(), before = JSON.stringify(old), both = fakeStore({ [V1]: before });
  const s = loadState(both);
  must(both.data[V1] === before, 'a migração apagou ou mudou o save antigo');
  if (must(s?.v === 3, 'não migrou o save da versão 1') && OLD_OFFSET) {
    for (const k of ['minutes', 'day', 'coins', 'inv', 'friendship', 'talkedDay', 'goals', 'muted']) must(same(s[k], old[k]), `migração perdeu ${k}: ${JSON.stringify(s[k])}`);
    must(s.stats.frutas === 12, 'migração perdeu os contadores');
    must(Object.entries(old.look).every(([k, v]) => s.look[k] === v) && s.look.eyes === 'redondo', `visual migrado: ${JSON.stringify(s.look)}`);
    must(TOOL_IDS.includes(s.tool), `ferramenta antiga ficou: ${s.tool}`);
    const dx = OLD_OFFSET.x - (N - 24) / 2, dz = OLD_OFFSET.z - (N - 24) / 2;
    must(s.pos && Math.abs(s.pos.x - 0.5 - dx) < 1e-6 && Math.abs(s.pos.z - 1.5 - dz) < 1e-6, `posição migrada ${JSON.stringify(s.pos)}, esperado ${0.5 + dx},${1.5 + dz}`);
    const w = createWorld(MAP, s.world), at = (x, z) => [x + OLD_OFFSET.x, z + OLD_OFFSET.z];
    must(w.h(...at(6, 12)) === 2, `chão subido pelo jogador voltou ao nível ${w.h(...at(6, 12))}`, at(6, 12).join());
    must(w.h(...at(3, 12)) >= 1, 'terra nova do jogador sumiu', at(3, 12).join());
    must(w.objectAt(...at(15, 13))?.type === 'fence', 'cerca do jogador sumiu', at(15, 13).join());
    const young = w.objectAt(...at(14, 16));
    must(young?.type === 'tree' && young.stage === 1, 'árvore nova do jogador perdeu o estágio', at(14, 16).join());
    must(!w.objectAt(...at(18, 6)) || w.objectAt(...at(18, 6)).type !== 'tree', 'árvore que o jogador arrancou voltou', at(18, 6).join());
    for (const o of MAP.objects) if (isBuilding(o.type)) must(w.objectAt(o.cx, o.cz)?.type === o.type, `migração perdeu ${o.type}`);
    must(w.objects.filter((o) => o.type === 'sellbox').length === 1 && w.objects.filter((o) => o.type === 'mailbox').length === 1, 'migração duplicou ou perdeu a caixa');
    must(w.h(toCell(s.pos.x), toCell(s.pos.z)) > 0, 'jogador migrado caiu na água');
    must(!w.objectAt(...at(18, 15)), 'árvore da 0.2 que não estava no save apareceu');
    for (const f of FRUTAS) must(w.objects.filter((o) => o.fruta === f).length >= 2, `save da versão 1 sem o pomar (${f})`);
    for (const id of ['fruit', 'lamp']) must(s.visto[id] === true, `visto sem ${id} depois da migração`);
    for (const [name, p] of Object.entries(MAP.points)) must(w.path(w.spawn.cx, w.spawn.cz, p.cx, p.cz), `ponto ${name} inalcançável depois da migração`);
    must(loadState(fakeStore({ [V1]: before, [V3]: store.data[V3] }))?.coins === 321, 'com os dois saves, devia valer o v3');
  }
  for (const world of [null, {}, { heights: '1', kinds: '0', objects: [] }]) {
    let r;
    try { r = loadState(fakeStore({ [V1]: JSON.stringify({ ...old, world }) })); } catch (e) { r = e; }
    must(!(r instanceof Error) && (r === null || r.v === 3), `save v1 sem mundo derrubou a carga: ${r}`);
  }
  const all = fakeStore({ [V1]: before, [V2]: JSON.stringify(oldSave2()), [V3]: store.data[V3] });
  clearSave(all);
  must(!all.data[V1] && !all.data[V2] && !all.data[V3] && loadState(all) === null, 'recomeçar do zero devia apagar as três chaves');
}

// ==================== execução ====================
console.log('Verificador da ilha');
await section('mapa', checkMap);
await section('regras', checkRules);
await section('sistemas', checkSystems);
await section('deserto e melhorias', checkDesert);
await section('coleção e efeitos', checkCollection);
await section('loja', checkShop);
await section('ícones', checkIcons);
await section('objetivos', checkGoals);
await section('diálogos', checkDialogues);
await section('modelos', checkModels);
await section('interior', checkInterior);
await section('salas', checkRooms);
await section('guarda-roupa', checkLook);
await section('save', checkSave);

const seen = new Set();
for (const level of ['ERRO', 'AVISO']) {
  for (const p of problems) {
    const line = `${level} ${p.text}`;
    if (p.level !== level || seen.has(line)) continue;
    seen.add(line);
    console.log(line);
  }
}
const errors = problems.filter((p) => p.level === 'ERRO').length;
console.log(`\n${checks} verificações, ${errors} erro(s), ${problems.length - errors} aviso(s)`);
process.exitCode = errors ? 1 : 0;
