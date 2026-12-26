// Mundo da ilha: alturas, pisos, objetos e as regras do terreno.
// Lógica pura, sem THREE nem DOM (roda também nos testes em Node).
import { ARADA, N, KINDS, LEVEL_H, PONTE, cellX, cellZ, toCell, idx, inMap, isGrass, isTillable } from './core.js';
import { BUILDINGS, PIER, cellAt, cellsOf, doorOf, footprint, isBuilding, lotOf, pierOf, stripOf } from './data/buildings.js';
import { CORTE } from './data/receitas.js';
import { PLANTAS } from './data/horta.js';
import { isObra, obraCells } from './data/vila.js';

export const MAX_LEVEL = 3;
const GRASS = 0, SAND = 1;
const PATH_LIMIT = N * N; // máximo de células visitadas por busca

// Letra do mapa -> [nível, piso]
export const LETTERS = {
  '.': [0, 1],
  a: [1, 1], g: [1, 0], c: [1, 2], k: [1, 3], m: [1, 4], f: [1, 5], s: [1, 6],
  p: [1, 7], t: [1, 8], d: [1, 9], l: [1, 10], r: [1, 11],
  x: [1, 12], o: [1, 13], z: [1, 14], w: [1, 15], y: [1, 16], i: [1, 17], e: [1, 18], b: [1, 19],
  G: [2, 0], C: [2, 2], K: [2, 3], M: [2, 4], F: [2, 5], P: [2, 7],
  H: [3, 0], N: [3, 4],
  B: [1, PONTE], R: [1, ARADA],
};

// 1.0: só existem na Ilha do Recomeço (mapa com `moradas`); a vila continua sem conhecer nenhum deles.
const HISTORIA_BLOQUEIA = ['entulho_a', 'entulho_b', 'entulho_c', 'banco_quebrado', 'poste_torto', 'vaso_quebrado', 'coluna_caida', 'bancada', 'cama_folhas', 'porto'];
const SO_HISTORIA = new Set([...HISTORIA_BLOQUEIA, 'galho', 'pedrinha', 'vidrinho', 'tronco', 'horta']);
const OPS = ['raise', 'lower', 'floor', 'till', 'untill'], OPS_HISTORIA = [...OPS, 'land', 'beach'];
const DUAS = new Set(['coluna_caida', 'cama_folhas']); // ocupam 2 células

const BLOCKING = new Set([...Object.keys(BUILDINGS), ...HISTORIA_BLOQUEIA, 'tree', 'sapling', 'rock', 'sellbox', 'mailbox', 'lamp',
  'fence', 'bench', 'bush', 'palm', 'pine', 'flowerpot', 'sign', 'fence_white', 'parasol', 'barrel', 'crate', 'vila_canteiro', 'vila_estatua',
  'placa_ilha', 'cocho', 'feno']); // 0.9: a placa que abre o modo edição, e a fazendinha
const TYPES = new Set([...BLOCKING, ...SO_HISTORIA, 'sprout', 'shell', 'flower_red', 'flower_yellow', 'flower_blue',
  'flower_pink', 'flower_white', 'flower_purple', 'vila_varal', 'porteira']);

/** Plantas sem fruta que também nascem de muda (0.9). */
export const WILD = new Set(['pine', 'palm', 'bush']);

/** Frutas possíveis no campo `fruta` de uma árvore; sem o campo, a árvore é de maçã. */
export const FRUTAS = ['orange', 'pear', 'cherry', 'peach', 'banana'];

const isInt = Number.isInteger;
const conta = (v) => (isInt(v) && v > 0 ? v : 0);
/** Só o que a obra já recebeu, em números inteiros. */
const entregue = (obra) => Object.fromEntries(Object.entries(obra).filter(([id, n]) => /^[a-z_]+$/.test(id) && conta(n)));
/** Campos da 1.0 conferidos; o que não servir some. Devolve false se o objeto não vale nada. */
function confere(o) {
  if (o.corte !== undefined && !(isInt(o.corte) && o.corte >= 0 && Object.hasOwn(CORTE, o.type) && (o.stage ?? 2) === 2)) delete o.corte;
  if (o.obra !== undefined) {
    if (isBuilding(o.type) && o.obra && typeof o.obra === 'object' && !Array.isArray(o.obra)) o.obra = entregue(o.obra);
    else delete o.obra;
  }
  if (o.dono !== undefined && !(o.type.startsWith('cottage_') && typeof o.dono === 'string' && /^[a-z]+$/.test(o.dono))) delete o.dono;
  if (o.pier !== undefined && (o.type !== 'porto' || o.obra || !isInt(o.pier) || o.pier < 1 || o.pier > PIER)) delete o.pier;
  if (o.type !== 'horta') return true;
  if (typeof o.planta !== 'string' || !Object.hasOwn(PLANTAS, o.planta)) return false;
  o.noites = conta(o.noites);
  o.watered = o.watered === true;
  return true;
}

const okKinds = (t) => {
  for (let i = 0; i < t.length; i++) if (!(parseInt(t[i], 36) < KINDS.length)) return false;
  return true;
};

/** O mundo salvo tem o formato certo? raiz: construção que ele precisa ter. (usado também por save.js) */
export function validWorld(w, raiz = 'house') {
  return !!w
    && typeof w.heights === 'string' && w.heights.length === N * N && /^[0-3]+$/.test(w.heights)
    && typeof w.kinds === 'string' && w.kinds.length === N * N && okKinds(w.kinds)
    && Array.isArray(w.objects)
    && w.objects.some((o) => o?.type === raiz && buildingFits(o));
}

const quarter = (rot) => (isInt(rot) ? ((rot % 4) + 4) % 4 : 0);
const inner = (cx, cz) => cx >= 1 && cz >= 1 && cx < N - 1 && cz < N - 1;
/** A construção (já com rot 0..3) e a frente da porta cabem dentro do anel de mar? */
const buildingFits = (o) => isInt(o.cx) && isInt(o.cz) && [...lotOf({ ...o, rot: quarter(o.rot) }), ...stripOf({ ...o, rot: quarter(o.rot) })].every(([x, z]) => inner(x, z));

export function createWorld(map, saved, events = { emit() {} }) {
  const heights = new Uint8Array(N * N);
  const kinds = new Uint8Array(N * N);
  const objects = [];
  const byId = new Map();
  const grid = new Array(N * N).fill(null); // objeto que ocupa cada célula
  const buildings = [];                     // { obj, def, door:{cx,cz} }: a entrada é sempre a mesma; `door` muda quando ela é movida
  const reserved = new Uint8Array(N * N);   // 1 = faixa livre em frente às portas; 2 = guardada para uma melhoria da vila
  let nextId = 1;

  // Construções, casa, pontos e início mudam de lugar: os objetos abaixo são sempre os mesmos, só os campos mudam (refresh).
  const original = map.objects.filter((o) => isBuilding(o.type));
  const house = {}, spawn = { ...map.spawn }, points = {};
  const links = [];                         // [ponto, { type, n, i, j }]: pontos que andam junto com a construção ao lado
  const raiz = map.raiz ?? 'house', historia = !!map.moradas;
  const link = (p) => {
    if (map.moradas) return; // história: só as moradas andam (refresh)
    let best = null, dist = 3.2;
    for (const o of original) {
      const door = doorOf(o), d = Math.hypot(door.cx - p.cx, door.cz - p.cz);
      if (d < dist) { best = o; dist = d; }
    }
    if (best) links.push([p, { type: best.type, n: original.filter((o) => o.type === best.type).indexOf(best), i: p.cx - best.cx, j: p.cz - best.cz }]);
  };
  for (const [name, p] of Object.entries(map.points ?? {})) link(points[name] = { ...p });
  link(spawn);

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
    return o.stage !== 0; // broto não bloqueia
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
  const gridOf = (o) => cellsOf(o).map(([x, z]) => idx(x, z));

  /** Põe o objeto na grade, completando os campos. Devolve null se não couber. */
  function insert(data) {
    if (!data || !TYPES.has(data.type) || !isInt(data.cx) || !isInt(data.cz) || !inMap(data.cx, data.cz)) return null;
    if (!historia && SO_HISTORIA.has(data.type)) return null;
    if (isBuilding(data.type) && !buildingFits(data)) return null;
    data.rot = quarter(data.rot);
    if (DUAS.has(data.type) && !cellsOf(data).every(([x, z]) => inner(x, z) && h(x, z) > 0)) return null;
    const cells = gridOf(data);
    if (cells.some((k) => grid[k])) return null;
    if (!confere(data)) return null;

    if (data.type !== 'tree' || !FRUTAS.includes(data.fruta)) delete data.fruta;
    if (data.type === 'tree') {
      data.stage = isInt(data.stage) ? Math.min(2, Math.max(0, data.stage)) : 2;
      data.fruit = isInt(data.fruit) ? Math.min(3, Math.max(0, data.fruit)) : 0;
    } else if (data.type.startsWith('flower_')) {
      data.stage = data.stage === 0 ? 0 : 1;
    } else if (WILD.has(data.type) && (data.stage === 0 || data.stage === 1)) { /* muda plantada pelo jogador: 0 broto, 1 mudinha, sem o campo = adulta */
    } else delete data.stage;
    if (!isInt(data.id) || data.id < 1 || byId.has(data.id)) data.id = nextId;
    nextId = Math.max(nextId, data.id + 1);

    objects.push(data);
    byId.set(data.id, data);
    for (const k of cells) grid[k] = data;
    if (isBuilding(data.type)) {
      data.n = numberOf(data);
      buildings.push({ obj: data, def: BUILDINGS[data.type], door: doorOf(data) });
      // A frente da porta fica em terra: ninguém fica preso.
      for (const [x, z] of stripOf(data)) if (heights[idx(x, z)] === 0) heights[idx(x, z)] = 1;
    }
    return data;
  }

  /** Qual das construções iguais do mapa é esta (0, 1, ...): segue com ela quando é movida. */
  function numberOf(o) {
    const same = original.filter((m) => m.type === o.type), used = new Set(buildings.filter((b) => b.obj.type === o.type).map((b) => b.obj.n));
    if (isInt(o.n) && o.n >= 0 && !used.has(o.n)) return o.n;
    const here = same.findIndex((m, i) => m.cx === o.cx && m.cz === o.cz && !used.has(i));
    if (here >= 0) return here;
    let n = 0;
    while (used.has(n)) n++;
    return n;
  }
  const building = (type, n) => buildings.find((b) => b.obj.type === type && (n === undefined || b.obj.n === n)) ?? null;

  const buildingOf = (type, dono) => buildings.find((b) => b.obj.type === type && (dono === undefined || b.obj.dono === dono)) ?? null;

  /** Refaz o que depende de onde as construções estão: portas, faixas livres, casa, pontos e lugares guardados. */
  function refresh() {
    reserved.fill(0);
    for (const b of buildings) {
      Object.assign(b.door, doorOf(b.obj));
      for (const [x, z] of stripOf(b.obj)) reserved[idx(x, z)] = 1;
    }
    const obras = map.obras ?? [];
    for (const place of obras) {
      // Só enquanto a melhoria não foi feita; depois a peça já ocupa o lugar dela, onde quer que esteja.
      if (objects.filter((o) => o.type === place.type).length >= obras.filter((o) => o.type === place.type).length) continue;
      for (const [x, z] of obraCells(place)) reserved[idx(x, z)] ||= 2;
    }
    const casa = building('house'), { obj, door } = casa ?? building(raiz); // sem casa ainda (história): vale a porta da prefeitura
    Object.assign(house, { existe: !!casa && !casa.obj.obra, cx: obj.cx, cz: obj.cz, rot: obj.rot, ...footprint(obj), door });
    for (const [nome, { type, dono }] of Object.entries(map.moradas ?? {})) {
      const b = buildingOf(type, dono), p = points[nome];
      if (!p) continue;
      if (b && (!b.obj.obra || type === raiz)) [p.cx, p.cz] = cellAt(b.obj, b.def.porta + 1, b.def.d);
      else Object.assign(p, map.points[nome === 'chegada' ? nome : 'chegada'], nome === 'chegada' ? null : points.chegada);
    }
    for (const [p, link] of links) {
      const b = building(link.type, link.n);
      if (!b) continue;
      const [cx, cz] = cellAt(b.obj, link.i, link.j);
      p.cx = Math.min(N - 2, Math.max(1, cx));
      p.cz = Math.min(N - 2, Math.max(1, cz));
    }
    spawn.x = cellX(spawn.cx);
    spawn.z = cellZ(spawn.cz);
  }

  function add(obj) {
    const o = insert(obj);
    if (!o) return null;
    refresh();
    events.emit('object:add', { obj: o });
    return o;
  }

  /** Tira da ilha sem perguntar nada. */
  function take(o) {
    byId.delete(o.id);
    objects.splice(objects.indexOf(o), 1);
    for (const k of gridOf(o)) grid[k] = null;
    if (isBuilding(o.type)) buildings.splice(buildings.findIndex((b) => b.obj === o), 1);
    events.emit('object:remove', { obj: o });
  }

  function remove(id) {
    const o = byId.get(id);
    if (!o || isBuilding(o.type) || isObra(o.type) || o.type === 'placa_ilha') return false; // só o modo edição move estes
    take(o);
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
  /** Onde a peça da vila vai: no lugar guardado ou, se uma construção (ou a frente dela) o tomou, na vaga mais próxima. */
  function spotOf(place) {
    const taken = ([x, z]) => isBuilding(objectAt(x, z)?.type) || objectAt(x, z)?.type === 'placa_ilha' || reserved[idx(x, z)] === 1;
    if (!obraCells(place).some(taken)) return place;
    let best = null, dist = Infinity;
    for (let cz = 1; cz < N - 1; cz++) for (let cx = 1; cx < N - 1; cx++) {
      const d = Math.hypot(cx - place.cx, cz - place.cz);
      if (d < dist && obraCells({ ...place, cx, cz }).every(([x, z]) => canPlace(x, z) && h(x, z) === h(cx, cz))) { best = { ...place, cx, cz }; dist = d; }
    }
    return best;
  }
  /** Ergue uma peça da vila: tira o que estiver no lugar, refaz o chão e põe. Devolve { obj, saiu: [objetos retirados] }; obj null = não há vaga na ilha. */
  function erect(wanted) {
    const saiu = [], place = spotOf(wanted);
    if (!place) return { obj: null, saiu };
    if (place !== wanted) return { obj: add({ ...place }), saiu };
    for (const [cx, cz] of obraCells(place)) {
      const o = objectAt(cx, cz);
      if (o && remove(o.id)) saiu.push(o);
      restore(cx, cz);
    }
    return { obj: add({ ...place }), saiu };
  }

  // ---------- água, porto e píer (história) ----------
  let marDe = null, marca = null;
  /** Água ligada à borda do mapa (o resto da água é lago): 1 por célula. `solta`: células de tábuas a contar como água. Só leia. */
  function mar(solta = null) {
    if (!solta && marDe && heights.every((v, k) => v === marDe[k])) return marca;
    const sea = new Uint8Array(N * N), stack = [];
    const visit = (cx, cz) => {
      const k = idx(cx, cz);
      if (!inMap(cx, cz) || sea[k] || (heights[k] && !solta?.has(k))) return;
      sea[k] = 1;
      stack.push(k);
    };
    for (let i = 0; i < N; i++) { visit(i, 0); visit(i, N - 1); visit(0, i); visit(N - 1, i); }
    while (stack.length) {
      const k = stack.pop(), cx = k % N, cz = (k - cx) / N;
      visit(cx + 1, cz); visit(cx - 1, cz); visit(cx, cz + 1); visit(cx, cz - 1);
    }
    if (!solta) { marDe = heights.slice(); marca = sea; }
    return sea;
  }
  /** O píer que o porto tem agora: células de tábua, da terra para o mar. */
  const pierCells = (o) => pierOf(o).slice(0, o.pier ?? 0);
  /** Quantas células de água seguidas há atrás do porto (até PIER + 1), contando como água o píer que ele já tem. */
  function aguaAtras(to, own) {
    const minhas = new Set(pierCells(own).map(([x, z]) => idx(x, z))), sea = mar(minhas.size ? minhas : null);
    const n = pierOf(to).findIndex(([x, z]) => !inner(x, z) || !sea[idx(x, z)]);
    return n < 0 ? PIER + 1 : n;
  }
  /** Porto pronto: `on` estende as tábuas sobre a água, sem ocupar a vaga do barco; senão, recolhe. */
  function pier(o, on) {
    const cells = on ? pierOf(o).slice(0, Math.max(0, aguaAtras(o, o) - 1)) : pierCells(o);
    for (const [x, z] of cells) {
      heights[idx(x, z)] = on ? 1 : 0;
      kinds[idx(x, z)] = on ? PONTE : SAND;
    }
    if (on && cells.length) o.pier = cells.length;
    else delete o.pier;
    batch(on ? 'bridge' : 'unbridge', cells);
  }
  /** O porto pronto: { obj, pier: [[cx, cz], ...] (pode ser vazio), vaga: [cx, cz] onde o barco encosta }; null sem porto. */
  function cais() {
    const b = building('porto');
    if (!b || b.obj.obra) return null;
    const cells = pierCells(b.obj);
    return { obj: b.obj, pier: cells, vaga: pierOf(b.obj)[cells.length] };
  }
  const tem = (cells, cx, cz) => cells.some(([x, z]) => x === cx && z === cz);
  const isPier = (cx, cz) => isBridge(cx, cz) && !!cais() && tem(cais().pier, cx, cz);
  const isVaga = (cx, cz) => { const c = historia && cais(); return !!c && c.vaga[0] === cx && c.vaga[1] === cz; };
  /** O mapa original tinha terra aqui? (água nova é a que o jogador cavou) */
  const eraTerra = (cx, cz) => inMap(cx, cz) && LETTERS[map.rows[cz][cx]][0] > 0;

  /** Célula livre mais próxima de (cx,cz), a pelo menos `longe` m: [cx, cz] ou null. */
  function vaga(cx, cz, longe = 0) {
    let best = null, dist = Infinity;
    for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d >= longe && d < dist && canPlace(x, z) && Math.abs(h(x, z) - Math.max(1, h(cx, cz))) <= 1) { best = [x, z]; dist = d; }
    }
    return best;
  }
  /** Terminou a obra: o terreno vira a construção de verdade (e o porto estende o píer). */
  function finish(id) {
    const o = byId.get(id);
    if (!o?.obra) return false;
    delete o.obra;
    if (o.type === 'porto') pier(o, true);
    refresh();
    change(o);
    return true;
  }
  /** Tira um terreno em obra. Devolve o objeto, ou null. A construção que o mapa exige nunca sai. */
  function unplot(id) {
    const o = byId.get(id);
    if (!o?.obra || o.type === raiz) return null;
    take(o);
    refresh();
    return o;
  }

  // ---------- regras do terreno ----------
  const no = (reason) => ({ ok: false, reason });
  const YES = { ok: true, reason: '' };
  const isRing = (cx, cz) => cx <= 0 || cz <= 0 || cx >= N - 1 || cz >= N - 1;
  const isReserved = (cx, cz) => reserved[idx(cx, cz)] > 0;

  /** O personagem mexe numa célula. op: 'raise' | 'lower' | 'floor' (este usa `floor`, índice em KINDS) | 'till' (arar) | 'untill' (desfazer) | só na história: 'land' (enche com grama) | 'beach' (vira praia). */
  function canEdit(op, cx, cz, occupied = [], floor = undefined) {
    if (!(historia ? OPS_HISTORIA : OPS).includes(op)) return no('Ferramenta errada.');
    if (isRing(cx, cz)) return no('O mar é fundo demais aqui.');
    const o = objectAt(cx, cz);
    if (o && isBuilding(o.type)) return no(o.type === 'house' ? 'A casa está aqui.' : 'Tem uma construção aqui.');
    if (isReserved(cx, cz)) return no(reserved[idx(cx, cz)] === 1 ? 'A frente da porta fica livre.' : 'O prefeito guardou este lugar para a vila.');
    if (o) return no('Tem algo em cima.');
    if (occupied.some((c) => c[0] === cx && c[1] === cz)) return no('Tem alguém aqui.');
    const level = h(cx, cz);
    if (kind(cx, cz) === PONTE && level > 0) return no('Tem uma ponte aqui.');
    if (level === 0 && isVaga(cx, cz)) return no('O barquinho para aqui.');
    if (op === 'land' && level > 0 && isGrass(kind(cx, cz))) return no('Já tem terra aqui.');
    if (op === 'beach' && level > 0 && kind(cx, cz) === SAND) return no('Já é praia.');
    if (op === 'beach' && level > 1) return no('Alto demais para ser praia.');
    if (op === 'till') {
      if (level <= 0) return no('Não dá para arar a água.');
      if (kind(cx, cz) === ARADA) return no('Esta terra já está arada.');
      if (!isTillable(kind(cx, cz))) return no('Só dá para arar grama ou terra.');
    }
    if (op === 'untill' && kind(cx, cz) !== ARADA) return no('Aqui não tem terra arada.');
    if (op === 'raise' && level >= MAX_LEVEL) return no('Já está bem alto.');
    if (op === 'lower' && level <= 0) return no('Aqui já é água.');
    if (op === 'floor') {
      if (level <= 0) return no('Não dá para pôr piso na água.');
      if (!isInt(floor) || !KINDS[floor] || KINDS[floor].oculto) return no('Escolha um piso.');
      if (kind(cx, cz) === floor) return no('Já é esse piso.');
    }
    return YES;
  }

  function edit(op, cx, cz, occupied = [], floor = undefined) {
    const r = canEdit(op, cx, cz, occupied, floor);
    if (!r.ok) return r;
    const k = idx(cx, cz);
    if (op === 'floor') kinds[k] = floor;
    else if (op === 'land' || op === 'beach') {
      kinds[k] = op === 'land' ? GRASS : SAND;
      heights[k] ||= 1;
    } else if (op === 'till') kinds[k] = ARADA;
    else if (op === 'untill') kinds[k] = GRASS;
    else {
      // Água que sobe (ou terra que vira água) fica com fundo de areia.
      if (heights[k] === 0 || (op === 'lower' && heights[k] === 1)) kinds[k] = SAND;
      heights[k] += op === 'raise' ? 1 : -1;
    }
    events.emit('terrain', { op, cx, cz });
    return YES;
  }

  /** Cabe um objeto novo nesta célula? */
  const canPlace = (cx, cz) => inMap(cx, cz) && h(cx, cz) > 0 && kind(cx, cz) !== PONTE && !objectAt(cx, cz) && !isReserved(cx, cz);
  /** Idem para um objeto de qualquer tamanho: todas as células livres e da mesma altura. */
  const canPlaceObj = (o) => cellsOf(o).every(([x, z]) => inner(x, z) && canPlace(x, z) && h(x, z) === h(o.cx, o.cz));

  // ---------- modo edição (editor.js): muda tudo, sem as travas do personagem ----------
  const isBridge = (cx, cz) => h(cx, cz) > 0 && kind(cx, cz) === PONTE;
  /** Várias células de uma vez: quem desenha atualiza num golpe só. */
  const batch = (op, cells) => { if (cells.length) events.emit('terrain', { op, cells, cx: -1, cz: -1 }); };

  /**
   * O objeto (da ilha ou da bandeja) cabe em (cx,cz) virado para `rot`? Não muda nada.
   * Devolve { ok, reason, saem: [objetos que voltariam para a bandeja] }.
   */
  function fits(obj, cx, cz, rot = obj.rot ?? 0) {
    const to = { type: obj.type, cx, cz, rot: quarter(rot) }, big = isBuilding(obj.type), saem = new Set();
    const bad = (reason) => ({ ok: false, reason, saem: [] });
    if (!isInt(cx) || !isInt(cz) || (big ? !buildingFits(to) : !inner(cx, cz))) return bad('Fica fora da ilha.');
    const lot = isObra(obj.type) ? obraCells(to) : cellsOf(to);
    for (const [x, z] of lot) {
      if (!inner(x, z)) return bad('Fica fora da ilha.');
      if (h(x, z) === 0) return bad('Na água não dá.');
      if (isBridge(x, z)) return bad('Tem uma ponte aqui.');
      const o = objectAt(x, z);
      if (o && o.id !== obj.id) {
        if (isBuilding(o.type)) return bad(`${BUILDINGS[o.type].nome} já está aqui.`);
        if (o.type === 'horta') return bad('Tem uma plantinha da horta aqui.');
        saem.add(o);
      }
      const front = buildings.find((b) => b.obj.id !== obj.id && stripOf(b.obj).some(([a, c]) => a === x && c === z));
      if (front) return bad(`É a frente da porta: ${front.def.nome}.`);
    }
    for (const [x, z] of big ? stripOf(to) : []) {
      const o = objectAt(x, z);
      if (o && o.id !== obj.id) {
        if (isBuilding(o.type)) return bad('A porta ficaria tapada.');
        if (o.type === 'horta') return bad('Tem uma plantinha da horta aqui.');
        saem.add(o);
      }
      // calçada dividida: aplainar para esta não pode deixar a porta da outra num degrau alto demais
      const other = buildings.find((b) => b.obj.id !== obj.id && stripOf(b.obj).some(([a, c]) => a === x && c === z));
      if (other && Math.abs(baseOf(to) - h(other.obj.cx, other.obj.cz)) > 1) return bad(`Fecharia a porta: ${other.def.nome}.`);
    }
    if (obj.type === 'porto' && !aguaAtras(to, obj)) return bad('O porto fica de costas para o mar.');
    return { ok: true, reason: '', saem: [...saem] };
  }

  /**
   * Põe o objeto em (cx,cz) virado para `rot`: move quem já está na ilha (mesmo id) ou devolve quem estava na bandeja.
   * Construção aplaina o chão embaixo dela e da porta. Devolve { ok, reason, saiu: [objetos que foram para a bandeja] }.
   */
  function settle(obj, cx, cz, rot = obj.rot ?? 0) {
    const r = fits(obj, cx, cz, rot);
    if (!r.ok) return { ok: false, reason: r.reason, saiu: [] };
    for (const o of r.saem) take(o);
    const mine = byId.get(obj.id) === obj, from = mine ? { cx: obj.cx, cz: obj.cz, rot: obj.rot } : null;
    if (mine) for (const k of gridOf(obj)) grid[k] = null;
    if (mine && obj.pier) pier(obj, false);
    Object.assign(obj, { cx, cz, rot: quarter(rot) });
    if (isBuilding(obj.type)) level(obj);
    if (mine) for (const k of gridOf(obj)) grid[k] = obj;
    else insert(obj);
    if (obj.type === 'porto' && !obj.obra) pier(obj, true);
    refresh();
    events.emit(mine ? 'object:change' : 'object:add', { obj });
    events.emit('object:move', { obj, from }); // from: null se veio da bandeja
    return { ok: true, reason: '', saiu: r.saem };
  }

  /** Altura mais comum embaixo da construção: é nela que o chão fica plano. */
  function baseOf(o) {
    const count = [0, 0, 0, 0];
    for (const [x, z] of lotOf(o)) count[h(x, z)]++;
    return Math.max(1, count.indexOf(Math.max(...count)));
  }
  /** Deixa plano o chão da construção e da frente da porta, na altura mais comum embaixo dela. */
  function level(obj) {
    const lot = lotOf(obj), cells = [], to = baseOf(obj);
    for (const [x, z] of [...lot, ...stripOf(obj)]) {
      const k = idx(x, z);
      if (kinds[k] === PONTE) kinds[k] = SAND;
      else if (heights[k] === to) continue;
      if (heights[k] === 0) kinds[k] = SAND;
      heights[k] = to;
      cells.push([x, z]);
    }
    batch('aplaina', cells);
  }

  /** Guarda na bandeja um objeto que não é construção. Devolve o objeto, ou null. */
  function lift(id) {
    const o = byId.get(id);
    if (!o || isBuilding(o.type)) return null;
    take(o);
    refresh();
    return o;
  }

  /**
   * Muda o terreno de uma célula no modo edição. op:
   * 'raise' | 'lower' relevo; 'floor' piso (`floor`); 'land' terra com grama; 'beach' praia; 'water' tira a terra;
   * 'bridge' ponte sobre a água; 'unbridge' desfaz a ponte. dry = true só confere.
   * Devolve { ok, reason, saiu: [objetos que foram para a bandeja] }.
   */
  function sculpt(op, cx, cz, floor = undefined, dry = false) {
    const bad = (reason) => ({ ok: false, reason, saiu: [] });
    if (!inner(cx, cz)) return bad('O mar é fundo demais aqui.');
    const k = idx(cx, cz), was = heights[k], o = grid[k], bridge = isBridge(cx, cz);
    let to = was, floorTo = kinds[k];
    if (op === 'bridge') {
      if (was > 0) return bad(bridge ? 'Já tem ponte aqui.' : 'Ponte é só sobre a água.');
      to = 1; floorTo = PONTE;
    } else if (op === 'unbridge') {
      if (!bridge) return bad('Aqui não tem ponte.');
      if (isPier(cx, cz)) return bad('É o píer do porto.');
      to = 0; floorTo = SAND;
    } else if (op === 'floor') {
      if (was === 0) return bad('Não dá para pôr piso na água.');
      if (bridge) return bad('Tem uma ponte aqui.');
      if (!isInt(floor) || !KINDS[floor] || KINDS[floor].oculto) return bad('Escolha um piso.');
      if (kinds[k] === floor) return bad('Já é esse piso.');
      floorTo = floor;
    } else if (op === 'land' || op === 'beach') {
      floorTo = op === 'land' ? GRASS : SAND;
      if (was > 0 && kinds[k] === floorTo) return bad(op === 'land' ? 'Já tem terra aqui.' : 'Já é praia.');
      to = op === 'beach' ? 1 : Math.max(1, was);
    } else if (op === 'raise') {
      if (bridge) return bad('Tem uma ponte aqui.');
      if (was >= MAX_LEVEL) return bad('Já está bem alto.');
      to = was + 1;
      if (was === 0) floorTo = SAND;
    } else if (op === 'lower' || op === 'water') {
      if (was === 0) return bad('Aqui já é água.');
      if (bridge) return bad('Tem uma ponte aqui.');
      to = op === 'water' ? 0 : was - 1;
      if (to === 0) floorTo = SAND;
    } else return bad('Ferramenta errada.');
    if (o && isBuilding(o.type)) return bad(`${BUILDINGS[o.type].nome} está aqui.`);
    if (was === 0 && isVaga(cx, cz)) return bad('O barquinho para aqui.');
    if (to !== was && reserved[k] === 1) return bad('A frente da porta fica livre.');
    if (dry) return { ok: true, reason: '', saiu: o && to === 0 ? [o] : [] };
    const saiu = [];
    if (o && to === 0) { take(o); refresh(); saiu.push(o); }
    heights[k] = to;
    kinds[k] = floorTo;
    events.emit('terrain', { op, cx, cz });
    return { ok: true, reason: '', saiu };
  }

  /** Volta a ilha a um retrato tirado com serialize() (desfazer do modo edição). Só avisa do que mudou. */
  function load(data) {
    const cells = [], want = new Map(data.objects.map((o) => [o.id, o])), doors = new Map(buildings.map((b) => [b.obj.id, b.door]));
    for (const o of [...objects]) {
      const w = want.get(o.id);
      if (w && w.type === o.type && w.cx === o.cx && w.cz === o.cz && w.rot === o.rot) {
        want.delete(o.id);
        if (o.type === 'porto') o.pier = w.pier;
      } else take(o);
    }
    for (let k = 0; k < N * N; k++) {
      const a = +data.heights[k], b = parseInt(data.kinds[k], 36);
      if (heights[k] === a && kinds[k] === b) continue;
      heights[k] = a;
      kinds[k] = b;
      cells.push([k % N, Math.floor(k / N)]);
    }
    batch('desfaz', cells);
    const back = [...want.values()].sort((a, b) => isBuilding(b.type) - isBuilding(a.type)).map((o) => insert({ ...o })).filter(Boolean);
    for (const b of buildings) b.door = doors.get(b.obj.id) ?? b.door; // a porta é sempre o mesmo objeto
    refresh();
    for (const obj of back) {
      events.emit('object:add', { obj });
      events.emit('object:move', { obj, from: null });
    }
  }

  const serialize = () => ({
    heights: heights.join(''),
    kinds: Array.from(kinds, (k) => k.toString(36)).join(''), // 1 letra por célula
    objects: objects.map((o) => ({ ...o })),
  });

  // ---------- montagem ----------
  const usesSave = validWorld(saved, raiz);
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
  const homeData = list.find((o) => o?.type === raiz && buildingFits(o));
  if (!homeData) throw new Error(raiz === 'house' ? 'O mapa precisa de uma casa.' : 'O mapa precisa da prefeitura.');
  insert({ ...homeData });
  // Construções primeiro (têm prioridade no espaço); depois o resto, menos o que ficou na água ou sobreposto.
  const isOther = (o) => o && o !== homeData && o.type !== raiz;
  for (const o of list) if (isOther(o) && isBuilding(o.type)) insert({ ...o });
  for (const o of list) if (isOther(o) && !isBuilding(o.type) && h(o.cx, o.cz) > 0) insert({ ...o });
  // Píer: tábuas que não estão mais lá não contam.
  for (const { obj } of buildings) if (obj.pier && !pierCells(obj).every(([x, z]) => isBridge(x, z))) delete obj.pier;

  refresh();

  return {
    heights, kinds, objects, house, buildings, building, buildingOf, spawn, points,
    /** Modo edição. */
    fits, settle, lift, sculpt, load, isBridge,
    h, kind, topY, groundY, objectAt, blocked, canStep, canEdit, edit, canPlace,
    add, remove, change, find, path, serialize, restore, erect,
    /** História (1.0). */
    finish, unplot, vaga, canPlaceObj, mar, cais, isPier, eraTerra,
  };
}
