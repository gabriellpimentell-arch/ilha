// Regras do jogo: tempo, plantas, coleta, inventário, moedas e amizade.
// Lógica pura, sem THREE nem DOM (roda em Node com um mundo falso).
import { N, clamp } from './core.js';
import { ITEMS } from './data/items.js';

/** Todos os números das regras ficam aqui. */
export const RULES = {
  minutesPerSecond: 2, // 1 h de jogo = 30 s reais
  wakeHour: 7,
  nightStart: 18,
  nightEnd: 6,
  treeAdult: 2, // estágio final da árvore
  flowerAdult: 1, // estágio final da flor
  maxFruit: 3,
  seedChance: 0.5, // chance de semente ao colher uma flor
  maxShells: 4,
  shellEveryHours: 3, // além de completar no dia novo
  maxFriend: 100,
};

const DAY = 24 * 60;
const KIND_GRASS = 0;
const KIND_SAND = 1;
const STATS = ['frutas', 'conchas', 'plantadas', 'regadas', 'terraUp', 'terraDown', 'conversas'];

/** Inteiro sem NaN nem infinito (inválido vira 0). */
const int = (v) => (Number.isFinite(v) ? Math.trunc(v) : 0);
const isFlower = (type) => typeof type === 'string' && type.startsWith('flower_');
const isPlant = (type) => type === 'tree' || isFlower(type);
const adultStage = (type) => (type === 'tree' ? RULES.treeAdult : RULES.flowerAdult);
// Planta sem estágio definido é tratada como adulta.
const stageOf = (obj) => (Number.isFinite(obj.stage) ? obj.stage : adultStage(obj.type));
const isAdult = (obj) => stageOf(obj) >= adultStage(obj.type);
const itemDef = (id) => (Object.hasOwn(ITEMS, id) ? ITEMS[id] : null);

export function createSystems(ctx) {
  const { state, events, world } = ctx;
  const toast = (msg) => ctx.ui?.toast?.(msg);

  // ---------- estado sempre válido (saves antigos ou estragados) ----------
  state.minutes = Number.isFinite(state.minutes) ? ((state.minutes % DAY) + DAY) % DAY : 480;
  state.day = Math.max(1, int(state.day));
  state.coins = Math.max(0, int(state.coins));
  state.inv ??= {};
  for (const id of Object.keys(state.inv)) {
    const n = int(state.inv[id]);
    if (n > 0) state.inv[id] = n;
    else delete state.inv[id];
  }
  state.friendship ??= {};
  state.stats ??= {};
  for (const k of STATS) state.stats[k] = Math.max(0, int(state.stats[k]));

  // ---------- contadores ----------
  const count = (key, n = 1) => { state.stats[key] = int(state.stats[key]) + n; };
  events.on('item', ({ id, qtd }) => {
    if (id === 'fruit') count('frutas', qtd);
    else if (id === 'shell') count('conchas', qtd);
  });
  events.on('plant', ({ obj }) => { if (isPlant(obj?.type)) count('plantadas'); });
  events.on('water', () => count('regadas'));
  events.on('terrain', ({ op }) => {
    if (op === 'raise') count('terraUp');
    else if (op === 'lower') count('terraDown');
  });
  events.on('talk', () => count('conversas'));

  // ---------- inventário, moedas e amizade ----------
  /** Dá n itens; devolve quantos entraram. */
  function addItem(id, n = 1) {
    const qtd = int(n);
    if (qtd <= 0 || !itemDef(id)) return 0;
    state.inv[id] = Math.max(0, int(state.inv[id])) + qtd;
    events.emit('item', { id, qtd });
    return qtd;
  }

  /** Gasta n itens; false (sem gastar nada) se não houver o bastante. */
  function takeItem(id, n = 1) {
    const qtd = int(n);
    const have = Object.hasOwn(state.inv, id) ? int(state.inv[id]) : 0;
    if (qtd <= 0 || have < qtd) return false;
    if (have === qtd) delete state.inv[id];
    else state.inv[id] = have - qtd;
    return true;
  }

  /** Soma (ou tira, se negativo) moedas, sem passar de zero; devolve a mudança real. */
  function addCoins(n) {
    const before = Math.max(0, int(state.coins));
    state.coins = Math.max(0, before + int(n));
    const delta = state.coins - before;
    if (delta !== 0) events.emit('coins', { delta });
    return delta;
  }

  /** Muda a amizade (0..100); devolve o valor novo. */
  function addFriend(id, n) {
    if (!id) return 0;
    const before = clamp(int(state.friendship[id]), 0, RULES.maxFriend);
    const value = clamp(before + int(n), 0, RULES.maxFriend);
    state.friendship[id] = value;
    if (value !== before) {
      const nome = ctx.npcs?.list?.find((p) => p.id === id)?.data?.nome;
      if (value > before) toast(`+${value - before} amizade${nome ? ` com ${nome}` : ''}`);
      events.emit('friend', { npc: id, value });
    }
    return value;
  }

  // ---------- mundo ----------
  /** Tem jogador ou vizinho na célula? (dentro de casa o jogador não conta) */
  function occupied(cx, cz) {
    const p = ctx.mode !== 'dentro' ? ctx.player?.cell?.() : null;
    if (p && p[0] === cx && p[1] === cz) return true;
    return (ctx.npcs?.cells?.() ?? []).some((c) => c[0] === cx && c[1] === cz);
  }

  /** Versão atual do objeto, ou null se já saiu do mundo. */
  const live = (obj) => (obj ? world.find(obj.id) ?? null : null);

  function plant(itemId, cx, cz) {
    const item = itemDef(itemId);
    const type = item?.planta || (item?.coloca ? itemId : null);
    const no = (reason) => ({ ok: false, reason });
    if (!type) return no('Isso não dá para plantar.');
    if (!(state.inv[itemId] > 0)) return no('Você não tem mais disso.');
    if (!world.canPlace(cx, cz)) return no('Não cabe aqui.');
    if (occupied(cx, cz)) return no('Tem alguém aí.');
    const grows = isPlant(type);
    if (grows && world.kind(cx, cz) !== KIND_GRASS) return no('Plantas só crescem na grama.');
    if (!takeItem(itemId, 1)) return no('Você não tem mais disso.');

    const data = { type, cx, cz, rot: 0, day: state.day };
    if (grows) Object.assign(data, { stage: 0, watered: false });
    if (type === 'tree') data.fruit = 0;
    const obj = world.add(data) ?? data;
    events.emit('plant', { obj });
    return { ok: true, reason: '', obj };
  }

  function water(target) {
    const obj = live(target);
    if (!obj || !isPlant(obj.type)) return false;
    if (obj.watered) {
      toast('Já está regada.');
      return false;
    }
    obj.watered = true;
    world.change(obj); // emite object:change
    events.emit('water', { obj });
    return true;
  }

  /** Solta as frutas para o inventário; devolve quantas caíram. */
  function shakeTree(target) {
    const obj = live(target);
    if (!obj || obj.type !== 'tree') return 0;
    if (!isAdult(obj)) {
      toast('Ainda está crescendo.');
      return 0;
    }
    const n = clamp(int(obj.fruit), 0, RULES.maxFruit);
    if (n === 0) {
      toast('Sem frutas hoje.');
      return 0;
    }
    obj.fruit = 0;
    world.change(obj);
    events.emit('shake', { obj });
    addItem('fruit', n);
    toast(n === 1 ? '+1 fruta' : `+${n} frutas`);
    return n;
  }

  /** Colhe ou guarda um objeto do chão; true se pegou. */
  function collect(target) {
    const obj = live(target);
    if (!obj) return false;

    if (obj.type === 'shell') {
      world.remove(obj.id);
      addItem('shell', 1);
      toast('+1 concha');
      return true;
    }
    if (isPlant(obj.type) && !isAdult(obj)) {
      toast('Ainda está crescendo.');
      return false;
    }
    if (isFlower(obj.type)) {
      world.remove(obj.id);
      addItem('flower', 1);
      const seed = Object.keys(ITEMS).find((id) => ITEMS[id].planta === obj.type);
      const gotSeed = seed && Math.random() < RULES.seedChance && addItem(seed, 1) > 0;
      toast(gotSeed ? '+1 flor e +1 semente' : '+1 flor');
      return true;
    }
    if (itemDef(obj.type)?.coloca) {
      world.remove(obj.id);
      addItem(obj.type, 1);
      toast(`${itemDef(obj.type).nome}: de volta à mochila`);
      return true;
    }
    return false;
  }

  /** Arranca planta, arbusto ou pedra: nenhuma célula fica presa para sempre. Planta devolve a semente. */
  function uproot(target) {
    const obj = live(target);
    if (!obj) return false;
    if (isFlower(obj.type) && isAdult(obj)) return collect(obj);
    if (!isPlant(obj.type) && obj.type !== 'bush' && obj.type !== 'rock') return false;
    const seed = Object.keys(ITEMS).find((id) => ITEMS[id].planta === obj.type);
    const fruit = obj.type === 'tree' && isAdult(obj) ? clamp(int(obj.fruit), 0, RULES.maxFruit) : 0;
    world.remove(obj.id);
    if (fruit) addItem('fruit', fruit);
    if (seed) addItem(seed, 1);
    toast(seed ? 'Arrancou e guardou a semente' : 'Espaço livre!');
    return true;
  }

  /** Põe até `max` conchas na areia, sem passar do limite da ilha. */
  function spawnShells(max) {
    let left = Math.min(max, RULES.maxShells - world.objects.filter((o) => o.type === 'shell').length);
    if (left <= 0) return;
    // Lista finita de células livres: sem sorteio às cegas, sem laço infinito.
    const free = [];
    for (let cz = 0; cz < N; cz++) {
      for (let cx = 0; cx < N; cx++) {
        if (world.h(cx, cz) === 1 && world.kind(cx, cz) === KIND_SAND
          && world.canPlace(cx, cz) && !occupied(cx, cz)) free.push([cx, cz]);
      }
    }
    while (left > 0 && free.length) {
      const [[cx, cz]] = free.splice(Math.floor(Math.random() * free.length), 1);
      world.add({ type: 'shell', cx, cz, rot: Math.floor(Math.random() * 4) });
      left--;
    }
  }

  // ---------- tempo ----------
  function growAll() {
    let grown = 0;
    for (const obj of [...world.objects]) {
      if (!isPlant(obj.type)) continue;
      let changed = false;
      if (isAdult(obj)) {
        if (obj.type === 'tree' && int(obj.fruit) < RULES.maxFruit) {
          obj.fruit = RULES.maxFruit;
          changed = true;
        }
      } else if (obj.watered) {
        // A muda bloqueia a passagem: não cresce em cima de alguém (segue regada para amanhã).
        if (obj.type === 'tree' && occupied(obj.cx, obj.cz)) continue;
        obj.stage = stageOf(obj) + 1;
        grown++;
        changed = true;
      }
      if (obj.watered) {
        obj.watered = false;
        changed = true;
      }
      if (changed) world.change(obj);
    }
    return grown;
  }

  /** Único lugar onde o dia vira: meia-noite e cama passam por aqui, uma vez cada. */
  function newDay(minutes) {
    state.day += 1;
    state.minutes = minutes;
    const grown = growAll();
    spawnShells(RULES.maxShells);
    events.emit('day', { day: state.day });
    events.emit('hour', { hour: minutes / 60 });
    if (grown > 0) toast(grown === 1 ? 'Uma planta cresceu!' : `${grown} plantas cresceram!`);
  }

  function update(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const total = state.minutes + dt * RULES.minutesPerSecond;
    const last = Math.floor(total / 60);
    for (let h = Math.floor(state.minutes / 60) + 1; h <= last; h++) {
      const hour = h % 24;
      if (hour === 0) {
        newDay(0);
        continue;
      }
      state.minutes = hour * 60;
      if (hour % RULES.shellEveryHours === 0) spawnShells(1);
      events.emit('hour', { hour });
    }
    state.minutes = total % DAY;
  }

  /** Dorme até as próximas 7h. Depois da meia-noite o dia já virou: só avança o relógio. */
  function sleep() {
    const wake = RULES.wakeHour * 60;
    if (state.minutes < wake) {
      state.minutes = wake;
      const grown = growAll(); // o que foi regado de madrugada também cresce
      events.emit('hour', { hour: RULES.wakeHour });
      if (grown > 0) toast(grown === 1 ? 'Uma planta cresceu!' : `${grown} plantas cresceram!`);
    } else newDay(wake);
    events.emit('sleep', {});
  }

  /** Hora inteira, 0..23 (para transições suaves use state.minutes / 60). */
  const hour = () => Math.floor(state.minutes / 60);
  const clock = () => {
    const two = (v) => String(v).padStart(2, '0');
    return `${two(hour())}:${two(Math.floor(state.minutes % 60))}`;
  };
  const isNight = () => hour() >= RULES.nightStart || hour() < RULES.nightEnd;

  return {
    update, hour, clock, isNight, addFriend, water, plant, sleep,
    collect, uproot, shakeTree, addItem, takeItem, addCoins,
  };
}
