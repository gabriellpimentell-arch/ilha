// Verificador do protótipo: node ilha/tests/check.mjs
// Lista erros e avisos com posição; termina com código 1 se houver erro.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { N, LEVEL_H, cellX, cellZ, idx, inMap, makeEvents } from '../src/core.js';
import { createWorld } from '../src/world.js';
import { MAP } from '../src/data/map.js';
import { createSystems, RULES } from '../src/systems.js';
import { createShop } from '../src/shop.js';
import { createProgress } from '../src/progress.js';
import { ITEMS, START, SHOP } from '../src/data/items.js';
import { GOALS } from '../src/data/goals.js';
import { getDialogue, CONVERSAS } from '../src/data/dialogues.js';
import { NPCS, ATIVIDADES } from '../src/data/npcs.js';
import { LOOK, LOOK_SLOTS, DEFAULT_LOOK, validLook } from '../src/outfit.js';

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

function findCell(test) {
  for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) if (test(cx, cz)) return [cx, cz];
  return null;
}
const inRing = (cx, cz) => cx <= 0 || cz <= 0 || cx >= N - 1 || cz >= N - 1;
const inHouse = (w, cx, cz) => cx >= w.house.cx && cx < w.house.cx + w.house.w
  && cz >= w.house.cz && cz < w.house.cz + w.house.d;
const atDoor = (w, cx, cz) => cz === w.house.door.cz && Math.abs(cx - w.house.door.cx) <= 1;

/** ctx falso: mundo, sistemas e loja reais; interface, jogador e vizinhos de mentira. */
function fakeCtx({ saved, state = {}, progress = false } = {}) {
  const events = makeEvents();
  const ctx = {
    events,
    mode: 'fora',
    state: {
      v: 1, minutes: 480, day: 1, coins: START.coins, inv: { ...START.inv }, tool: 'hand',
      friendship: {}, talkedDay: {}, goals: {}, stats: {}, ...state,
    },
    log: [],
    playerCell: [-9, -9],
    npcCells: [],
  };
  for (const name of ['day', 'hour', 'sleep', 'goal', 'item', 'coins', 'sell', 'buy', 'water', 'plant', 'shake', 'friend']) {
    events.on(name, (data) => ctx.log.push({ name, data }));
  }
  ctx.count = (name) => ctx.log.filter((e) => e.name === name).length;
  ctx.ui = { toast() {}, shop() {} };
  ctx.player = { cell: () => ctx.playerCell };
  ctx.npcs = { list: NPCS.map((data) => ({ id: data.id, data })), cells: () => ctx.npcCells };
  ctx.world = createWorld(MAP, saved, events);
  ctx.systems = createSystems(ctx);
  ctx.shop = createShop(ctx);
  if (progress) ctx.progress = createProgress(ctx);
  return ctx;
}

// ==================== 1. MAPA ====================
function checkMap() {
  if (!must(MAP.rows.length === N, `tem ${MAP.rows.length} linhas, devia ter ${N}`)) return;
  let x0 = N, x1 = -1, z0 = N, z1 = -1;
  MAP.rows.forEach((row, cz) => {
    must(row.length === N, `linha com ${row.length} letras, devia ter ${N}`, `linha ${cz}`);
    [...row].forEach((c, cx) => {
      must('.agcGCH'.includes(c), `letra inválida "${c}"`, `${cx},${cz}`);
      if (c === '.') return;
      must(!inRing(cx, cz), 'terra no anel externo', `${cx},${cz}`);
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); z0 = Math.min(z0, cz); z1 = Math.max(z1, cz);
    });
  });
  const wide = x1 - x0 + 1, deep = z1 - z0 + 1;
  should(wide >= 14 && wide <= 18 && deep >= 14 && deep <= 18, `ilha de ${wide}x${deep}, contrato pede ~16x16`);

  // Sobreposição calculada aqui, sem confiar no world.js (que descarta o que não cabe).
  const used = new Map();
  for (const o of MAP.objects) {
    const [w, d] = o.type === 'house' ? [5, 4] : [1, 1];
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const cx = o.cx + x, cz = o.cz + z, key = `${cx},${cz}`;
      must(inMap(cx, cz) && MAP.rows[cz][cx] !== '.', `${o.type} fora da terra`, key);
      must(!used.has(key), `${o.type} sobre ${used.get(key)}`, key);
      used.set(key, o.type);
    }
  }

  const world = createWorld(MAP);
  must(world.objects.length === MAP.objects.length, `world aceitou ${world.objects.length} de ${MAP.objects.length} objetos`);

  // Casa plana e porta livre.
  const { house, spawn } = world;
  const base = world.h(house.cx, house.cz);
  for (let z = 0; z < house.d; z++) for (let x = 0; x < house.w; x++) {
    const cx = house.cx + x, cz = house.cz + z;
    must(world.h(cx, cz) === base, `chão da casa no nível ${world.h(cx, cz)}, devia ser ${base}`, `${cx},${cz}`);
  }
  for (let i = -1; i <= 1; i++) {
    const cx = house.door.cx + i, cz = house.door.cz;
    must(world.h(cx, cz) === base, 'frente da porta em outro nível', `${cx},${cz}`);
    must(!world.objectAt(cx, cz), `${world.objectAt(cx, cz)?.type} na frente da porta`, `${cx},${cz}`);
  }

  // Início e pontos.
  const reach = (cx, cz) => world.path(spawn.cx, spawn.cz, cx, cz);
  must(world.h(spawn.cx, spawn.cz) > 0 && !world.blocked(spawn.cx, spawn.cz), 'início em lugar inválido', `${spawn.cx},${spawn.cz}`);
  must(reach(house.door.cx, house.door.cz), 'porta sem caminho desde o início', `${house.door.cx},${house.door.cz}`);
  for (const name of ['praia', 'jardim', 'praca', 'mirante', 'casaCoelho', 'casaRaposa']) must(MAP.points[name], `falta o ponto ${name}`);
  for (const [name, p] of Object.entries(MAP.points)) {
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
  const sea = findCell((x, z) => world.h(x, z) === 0);
  must(reach(...sea) === null, 'path chegou na água', sea.join());

  // Todo objeto precisa de uma célula vizinha alcançável (ou dele mesmo, se não bloqueia).
  for (const o of world.objects) {
    if (o.type === 'house') continue;
    const pos = `${o.cx},${o.cz}`;
    must(DIRS.some(([dx, dz]) => reach(o.cx + dx, o.cz + dz)), `${o.type} sem acesso`, pos);
    if (['sellbox', 'mailbox', 'bench'].includes(o.type)) {
      const [dx, dz] = DIRS[o.rot];
      should(reach(o.cx + dx, o.cz + dz), `frente de ${o.type} bloqueada`, pos);
    }
    if (isFlower(o) || o.type === 'tree') should(world.kind(o.cx, o.cz) === 0, `${o.type} fora da grama`, pos);
    if (o.type === 'shell') should(world.kind(o.cx, o.cz) === 1, 'concha fora da areia', pos);
  }

  // Contagens do contrato.
  const n = (test) => MAP.objects.filter(test).length;
  const trees = n((o) => o.type === 'tree'), flowers = n(isFlower), shells = n((o) => o.type === 'shell');
  must(trees >= 5 && trees <= 7, `${trees} árvores, contrato pede 5 a 7`);
  must(flowers >= 10 && flowers <= 14, `${flowers} flores, contrato pede 10 a 14`);
  must(shells <= RULES.maxShells, `${shells} conchas, limite ${RULES.maxShells}`);
  for (const type of ['house', 'sellbox', 'mailbox']) must(n((o) => o.type === type) === 1, `devia ter 1 ${type}`);

  // Agenda dos vizinhos aponta para lugares e atividades que existem.
  for (const npc of NPCS) {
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
  const water = findCell((x, z) => open(x, z) && w.h(x, z) === 0);
  const high = findCell((x, z) => open(x, z) && w.h(x, z) === 3);
  must(high, 'o mapa não tem célula livre no nível 3 para testar');
  const cases = {
    'operação inválida': ['voar', ...grass],
    'anel externo': ['raise', 0, 5],
    casa: ['raise', w.house.cx + 1, w.house.cz + 1],
    'frente da porta': ['lower', w.house.door.cx, w.house.door.cz],
    objeto: ['path', tree.cx, tree.cz],
    'alguém na célula': ['raise', ...grass, [grass]],
    'nível máximo': high && ['raise', ...high],
    'já é água': ['lower', ...water],
    'piso na água': ['path', ...water],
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
  for (const op of ['raise', 'lower', 'path']) {
    for (let i = 0; i < N; i++) {
      for (const [x, z] of [[i, 0], [i, N - 1], [0, i], [N - 1, i]]) must(!w.canEdit(op, x, z).ok, `${op} no anel externo`, `${x},${z}`);
    }
    for (let i = -1; i <= 1; i++) must(!w.canEdit(op, w.house.door.cx + i, w.house.door.cz).ok, `${op} na frente da porta`, `${w.house.door.cx + i},${w.house.door.cz}`);
    for (const [x, z] of [[-1, 5], [5, N], [99, 99]]) must(!w.canEdit(op, x, z).ok, `${op} fora do mapa`, `${x},${z}`);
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
  for (const k of [2, 1, 0]) must(w.edit('path', ...grass).ok && w.kind(...grass) === k && w.h(...grass) === 1, `path devia dar piso ${k}`, grass.join());

  // 3000 edições aleatórias contra uma regra escrita à parte.
  const rnd = seeded(7);
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const allowed = (op, cx, cz, occ) => !inRing(cx, cz) && !inHouse(w, cx, cz) && !atDoor(w, cx, cz)
    && !w.objects.some((o) => o.type !== 'house' && o.cx === cx && o.cz === cz)
    && !occ.some((c) => c[0] === cx && c[1] === cz)
    && (op === 'raise' ? w.h(cx, cz) < 3 : w.h(cx, cz) > 0);
  let accepted = 0, failed = 0;
  for (let i = 0; i < 3000 && failed < 5; i++) {
    const op = ['raise', 'lower', 'path'][int(0, 2)];
    const cx = int(-1, N), cz = int(-1, N), occ = [[int(1, N - 2), int(1, N - 2)], rnd() < 0.1 ? [cx, cz] : [0, 0]];
    const h0 = w.heights.slice(), k0 = w.kinds.slice();
    const want = allowed(op, cx, cz, occ);
    const r = w.edit(op, cx, cz, occ);
    if (r.ok) accepted++;
    const target = inMap(cx, cz) ? idx(cx, cz) : -1;
    let good = r.ok === want;
    for (let k = 0; k < N * N; k++) {
      let eh = h0[k], ek = k0[k];
      if (want && k === target) {
        if (op === 'path') ek = [2, 0, 1][ek];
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
        must(w.h(ox, oz) > 0 && !atDoor(w, ox, oz) && !inHouse(w, ox, oz), 'canPlace aceitou lugar ruim', `${ox},${oz}`);
        must(w.add({ type: ['fence', 'flower_red', 'tree', 'rock'][int(0, 3)], cx: ox, cz: oz, rot: int(0, 3) }), 'add recusou um lugar livre', `${ox},${oz}`);
      }
    } else if (i % 40 === 1) {
      const o = w.objects[int(1, w.objects.length - 1)];
      if (o && o.type !== 'house') must(w.remove(o.id) && !w.find(o.id) && !w.objectAt(o.cx, o.cz), 'remove deixou resto', `${o.cx},${o.cz}`);
    }
  }
  must(accepted > 500, `só ${accepted} edições aceitas: teste fraco`);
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
    for (const type of ['house', 'sellbox', 'mailbox', 'rock', 'bush', 'tree']) {
      const o = w.objects.find((x) => x.type === type);
      if (o) must(s.collect(o) === false && w.find(o.id), `collect levou embora ${type}`, `${o.cx},${o.cz}`);
    }
    must(s.collect(null) === false && s.collect({ id: 9999, type: 'shell' }) === false, 'collect aceitou objeto inexistente');

    const adult = w.objects.find((o) => o.type === 'tree' && o.stage === 2 && o.fruit === 3);
    must(s.shakeTree(adult) === 3 && s.shakeTree(adult) === 0 && ctx.state.inv.fruit === 3, 'sacudir duas vezes deu frutas a mais');
    must(ctx.count('shake') === 1, 'evento shake sem fruta caindo');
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
      for (const o of shells) must(w.h(o.cx, o.cz) === 1 && w.kind(o.cx, o.cz) === 1, 'concha fora da praia', `${o.cx},${o.cz}`);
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

// ==================== 4. LOJA E OBJETIVOS ====================
function checkShop() {
  const TYPES = ['tree', 'flower_red', 'flower_yellow', 'flower_blue'];
  for (const id of ['fruit', 'shell', 'flower', 'seed_tree', 'seed_red', 'seed_yellow', 'seed_blue', 'fence', 'lamp', 'bench']) must(ITEMS[id], `falta o item ${id}`);
  for (const [id, it] of Object.entries(ITEMS)) {
    must(it.nome && it.icone, 'item sem nome ou ícone', id);
    must(Number.isInteger(it.venda) && it.venda > 0, `venda inválida: ${it.venda}`, id);
    must(it.compra === null || (Number.isInteger(it.compra) && it.compra > 0), `compra inválida: ${it.compra}`, id);
    if (it.compra !== null) must(it.venda < it.compra, `revenda ${it.venda} >= compra ${it.compra}`, id);
    if (it.planta) must(TYPES.includes(it.planta), `planta desconhecida: ${it.planta}`, id);
  }
  for (const id of SHOP) must(ITEMS[id]?.compra > 0, 'à venda sem preço de compra', id);
  must(new Set(SHOP).size === SHOP.length, 'item repetido na loja');
  for (const id in START.inv) must(ITEMS[id] && Number.isInteger(START.inv[id]), 'item inicial inválido', id);

  const ctx = fakeCtx({ state: { coins: 39, inv: { fruit: 3, shell: 1, flower: 2, seed_red: 2, fence: 1 } } });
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

  state.coins = 100;
  must(shop.buy('seed_red', 2) && state.coins === 100 - 2 * ITEMS.seed_red.compra && state.inv.seed_red === 4, 'compra de 2 sementes errada');
  const c0 = state.coins;
  must(shop.sell('fruit', 1) && state.coins === c0 + ITEMS.fruit.venda && state.inv.fruit === 2, 'venda de 1 fruta errada');
  const c1 = state.coins, want = 2 * ITEMS.fruit.venda + ITEMS.shell.venda + 2 * ITEMS.flower.venda;
  const gain = shop.sellAll();
  must(gain === want && state.coins === c1 + want, `sellAll rendeu ${gain}, esperado ${want}`);
  must(same(state.inv, { seed_red: 4, fence: 1 }), `sellAll deixou ${JSON.stringify(state.inv)}`);
  must(shop.sellAll() === 0 && state.coins === c1 + want, 'sellAll vazio rendeu moedas');
}

function checkGoals() {
  const EVENTS = ['terrain', 'object:add', 'object:remove', 'object:change', 'item', 'coins', 'sell', 'buy', 'talk', 'water', 'plant', 'shake', 'enter', 'exit', 'day', 'hour', 'sleep', 'friend'];
  const tree = { id: 1, type: 'tree', cx: 5, cz: 5 };
  const npc = (i) => ({ npc: { id: NPCS[i % NPCS.length].id } });
  // Dados que o jogo real mandaria em cada evento.
  const sample = {
    talk: (g, i) => npc(i), shake: () => ({ obj: tree }), sell: () => ({ id: 'fruit', qtd: 1 }),
    terrain: (g) => ({ op: g.filtro?.op ?? 'raise', cx: 5, cz: 5 }), plant: () => ({ obj: tree }),
    water: () => ({ obj: tree }), enter: () => ({}), sleep: () => ({}),
  };
  const fresh = (state) => fakeCtx({ progress: true, state: { coins: 0, inv: {}, ...state } });
  const doneIds = (ctx) => ctx.progress.list().filter((x) => x.feito).map((x) => x.goal.id);

  must(new Set(GOALS.map((g) => g.id)).size === GOALS.length, 'ids de objetivo repetidos');
  for (const g of GOALS) {
    must(EVENTS.includes(g.evento), `evento fora do contrato: ${g.evento}`, g.id);
    must(g.titulo && g.dica && g.dica.length <= 110, 'título ou dica faltando ou longa', g.id);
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
      for (let i = 0; i < g.alvo + 1; i++) other.events.emit(g.evento, { op: 'path', obj: { type: 'fence' } });
      must(!doneIds(other).includes(g.id), 'contou evento que o filtro devia barrar', g.id);
    }
    if (g.distinto) {
      const other = fresh();
      for (let i = 0; i < 5; i++) other.events.emit(g.evento, npc(0));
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
const VARIANT = /^(hair|top|bottom)_([a-z]+)$/;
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

const PEOPLE = ['player', 'coelho', 'raposa'];
const CRITTERS = ['pato', 'borboleta', 'caranguejo', 'passarinho'];
const OBJECTS = ['tree', 'sapling', 'sprout', 'fruit', 'bush', 'flower_red', 'flower_yellow', 'flower_blue', 'rock', 'shell', 'house', 'sellbox', 'mailbox', 'lamp', 'fence', 'bench', 'shovel', 'can', 'brush'];
const FURNISH = ['bed', 'tv', 'tvstand', 'sofa', 'table', 'chair', 'rug', 'plantpot', 'shelf', 'floorlamp', 'picture', 'stove', 'fridge', 'radio', 'wardrobe', 'window', 'doormat'];

function checkModels() {
  const budget = {
    player: 2600, coelho: 2200, raposa: 2200, tree: 600, sapling: 250, flower_red: 70, flower_yellow: 70, flower_blue: 70, house: 1000,
    ...Object.fromEntries(CRITTERS.map((n) => [n, 300])), ...Object.fromEntries(FURNISH.map((n) => [n, 600])),
  };
  for (const [file, names] of [['personagens.glb', [...PEOPLE, ...CRITTERS]], ['objetos.glb', OBJECTS], ['moveis.glb', FURNISH]]) {
    const list = readGlb(file);
    const found = list.map((m) => m.name);
    for (const n of names) must(found.includes(n), `falta o modelo ${n}`, file);
    for (const n of found) should(names.includes(n), `modelo fora do contrato: ${n}`, file);
    must(new Set(found).size === found.length, 'modelos com nome repetido', file);
    for (const m of list) {
      models.set(m.name, m);
      must(m.tris > 0, 'modelo vazio', m.name);
      const max = budget[m.name];
      if (max) must(m.tris <= max * 1.02, `${m.tris} triângulos, limite ${max}`, m.name);
    }
  }

  // Base no chão. Estes têm a origem no centro ou no cabo.
  const noFloor = ['fruit', 'shovel', 'can', 'brush', 'borboleta', 'picture', 'window'];
  for (const m of models.values()) {
    const b = boxOf(m.pts);
    if (!noFloor.includes(m.name)) must(Math.abs(b.y0) <= 0.02, `base em y=${b.y0.toFixed(3)}, devia ser 0`, m.name);
    // Origem no centro da pegada (personagens são conferidos pelas pernas).
    if (OBJECTS.includes(m.name) || FURNISH.includes(m.name)) {
      const ox = (b.x0 + b.x1) / 2, oz = (b.z0 + b.z1) / 2;
      must(Math.abs(ox) <= 0.12, `centro deslocado ${f2(ox)} m em X`, m.name);
      if (!['picture', 'window', 'can'].includes(m.name)) must(Math.abs(oz) <= 0.12, `centro deslocado ${f2(oz)} m em Z`, m.name);
    }
  }

  // Rig dos três bonecos.
  const TREE = { body: null, legL: null, legR: null, head: 'body', armL: 'body', armR: 'body', face: 'head', handR: 'armR' };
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
      for (const slot of LOOK_SLOTS) {
        for (const [style] of LOOK[slot].estilos) {
          const ps = m.variants.filter((v) => v.name === `${slot}_${style}`);
          must(ps.length > 0, `falta a peça ${slot}_${style}`, name);
          for (const v of ps) must(OWNERS[slot].includes(v.parent.name), `${v.name} pendurada em ${v.parent.name}`, name);
        }
      }
      for (const v of m.variants) must(LOOK[v.name.split('_')[0]].estilos.some(([id]) => `${v.name.split('_')[0]}_${id}` === v.name), `peça sem uso: ${v.name}`, name);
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
    must(at('handR').y < at('armR').y - 0.1, 'braço não aponta para baixo em repouso', name);
    must(Math.abs(at('body').y - at('legL').y) <= 0.08, 'pivô do corpo fora do quadril', name);
    const face = box('face');
    must(face.z0 > 0, 'rosto não está virado para +Z', name);
    must(face.y0 > box('head').y0 && face.y1 < box('head').y1, 'rosto fora da cabeça', name);
    // Altura: orelhas não contam; a cabeça sim.
    const head = box('head'), total = boxOf(m.pts);
    must(head.y1 >= 0.95 && head.y1 <= 1.2, `altura ${f2(head.y1)} m, contrato pede ~1,1`, name);
    should(total.y1 <= 1.4, `altura com orelhas ${f2(total.y1)} m`, name);
    const share = (head.y1 - head.y0) / head.y1;
    should(share >= 0.38 && share <= 0.54, `cabeça com ${(share * 100).toFixed(0)}% da altura, contrato pede ~45%`, name);
  }
  const CRITTER_PARTS = ['body', 'head', 'wingL', 'wingR', 'legL', 'legR', 'clawL', 'clawR'];
  for (const name of CRITTERS) {
    const m = models.get(name);
    if (!m) continue;
    must(partOf(m, 'body')?.parent === m.root, 'falta o nó body na raiz', name);
    for (const n of m.nodes.slice(1)) must(CRITTER_PARTS.includes(n.name), `nó fora do contrato: ${n.name}`, name);
    for (const n of m.nodes) if (/[LR]$/.test(n.name)) must(Math.sign(originOf(n).x) === (n.name.endsWith('L') ? 1 : -1), `${n.name} do lado errado`, name);
    const b = boxOf(m.pts);
    must(b.x1 - b.x0 < 0.6 && b.y1 - b.y0 < 0.6, `grande demais: ${f2(b.x1 - b.x0)} x ${f2(b.y1 - b.y0)} m`, name);
    must(Math.abs(b.x0 + b.x1) / 2 <= 0.05, 'não está centrada em X', name);
  }

  // Nós especiais.
  for (const [name, parts] of [['house', ['body', 'door', 'windows']], ['lamp', ['body', 'bulb']], ['tv', ['body', 'screen']], ['floorlamp', ['body', 'bulb']]]) {
    for (const p of parts) must(partOf(models.get(name), p)?.tris > 0, `falta a malha ${p}`, name);
  }

  // Casa: pegada 5x4 (beiral até 15 cm), altura, porta e dobradiça.
  const house = models.get('house');
  if (house) {
    const b = boxOf(house.pts);
    must(b.x1 - b.x0 <= 5.3 && b.x1 - b.x0 >= 4.5, `largura ${f2(b.x1 - b.x0)} m, pegada é 5`, 'house');
    must(b.z1 - b.z0 <= 4.3 && b.z1 - b.z0 >= 3.5, `fundo ${f2(b.z1 - b.z0)} m, pegada é 4`, 'house');
    must(Math.abs(b.y1 - 3.2) <= 0.2, `altura ${f2(b.y1)} m, contrato pede ~3,2`, 'house');
    const door = partOf(house, 'door');
    if (door) {
      const d = boxOf(door.pts), pivot = originOf(door);
      must(Math.abs(d.x1 - d.x0 - 0.9) <= 0.1, `porta com ${f2(d.x1 - d.x0)} m de largura, contrato pede ~0,9`, 'house');
      must(Math.abs(d.y1 - d.y0 - 1.3) <= 0.1, `porta com ${f2(d.y1 - d.y0)} m de altura, contrato pede ~1,3`, 'house');
      must(Math.abs(d.x0 + d.x1) / 2 <= 0.06 && d.z0 > 1.5, 'porta não está no centro da face +Z', 'house');
      must(Math.min(Math.abs(pivot.x - d.x0), Math.abs(pivot.x - d.x1)) <= 0.05, 'pivô da porta fora da dobradiça', 'house');
    }
  }
  // Pegada de 1 célula para o que fica abaixo de 0,8 m (a copa pode passar).
  for (const name of ['tree', 'sapling', 'sprout', 'bush', 'flower_red', 'flower_yellow', 'flower_blue', 'rock', 'shell', 'sellbox', 'mailbox', 'lamp', 'fence', 'bench']) {
    if (!models.has(name)) continue;
    const b = boxOf(models.get(name).pts, { maxY: 0.8 });
    const far = Math.max(-b.x0, b.x1, -b.z0, b.z1);
    must(far <= 0.55, `passa ${f2(far - 0.5)} m da própria célula`, name);
  }
  for (const name of ['shovel', 'can', 'brush']) {
    if (!models.has(name)) continue;
    const b = boxOf(models.get(name).pts);
    must(b.y0 < -0.3 && b.y1 < 0.25, 'ferramenta não pende para baixo a partir do cabo', name);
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
    const model = models.get(o.type === 'tree' ? ['sprout', 'sapling', 'tree'][o.stage] : isFlower(o) && o.stage === 0 ? 'sprout' : o.type);
    if (!must(model, `sem modelo para ${o.type}`, `${o.cx},${o.cz}`)) continue;
    tris += model.tris + (o.fruit ?? 0) * (models.get('fruit')?.tris ?? 0);
    const off = o.type === 'house' ? [2, 1.5] : [0, 0];
    placed.push({ o, box: boxOf(model.pts, { rot: o.rot * Math.PI / 2, x: cellX(o.cx) + off[0], y: world.topY(o.cx, o.cz), z: cellZ(o.cz) + off[1] }) });
  }
  placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => {
    const d = overlap(a.box, b.box);
    should(d <= 0.1, `${a.o.type} entra ${f2(d)} m em ${b.o.type} de ${b.o.cx},${b.o.cz}`, `${a.o.cx},${a.o.cz}`);
  }));
  for (const n of PEOPLE) tris += models.get(n)?.tris ?? 0;
  tris += 5 * 300; // criaturas no limite
  must(tris <= 25000, `${tris} triângulos só de objetos e bonecos, limite 25000`);
  should(tris <= 20000, `${tris} triângulos sem contar terreno e sombras: pouca folga`);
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

async function checkInterior() {
  if (!must(FURNISH.every((n) => models.has(n)), 'sem todos os móveis não dá para medir a sala')) return;
  // Canvas de mentira para a tela da TV.
  const pen = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
  const { createInterior } = await import('../src/interior.js');
  const ctx = fakeCtx();
  ctx.assets = nodeAssets();
  ctx.audio = { play() {} };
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
  for (const id of ['bed', 'tv']) must(targets.some((t) => t.id === id), `falta a interação ${id}`);
}

// ==================== 8. GUARDA-ROUPA ====================
function checkLook() {
  must(same(validLook(DEFAULT_LOOK), DEFAULT_LOOK), 'visual padrão não passa na validação');
  for (const slot of LOOK_SLOTS) {
    const L = LOOK[slot];
    must(L.estilos.some(([id]) => id === DEFAULT_LOOK[slot]), `estilo padrão fora da lista: ${slot}`);
    must(L.cores.some(([hex]) => hex === DEFAULT_LOOK[L.cor]), `cor padrão fora da lista: ${slot}`);
    must(new Set(L.cores.map(([hex]) => hex)).size === L.cores.length, `cor repetida em ${slot}`);
    for (const [hex, nome] of L.cores) must(/^#[0-9a-f]{6}$/.test(hex) && nome, `cor inválida ${hex}`, slot);
    for (const [id] of L.estilos) must(/^[a-z]+$/.test(id), `estilo com nome inválido: ${id}`, slot);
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

// ==================== execução ====================
console.log('Verificador da ilha');
await section('mapa', checkMap);
await section('regras', checkRules);
await section('sistemas', checkSystems);
await section('loja', checkShop);
await section('objetivos', checkGoals);
await section('diálogos', checkDialogues);
await section('modelos', checkModels);
await section('interior', checkInterior);
await section('guarda-roupa', checkLook);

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
