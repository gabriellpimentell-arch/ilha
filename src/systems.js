// Regras do jogo: tempo, plantas, coleta, inventário, moedas, amizade, efeitos, álbum e sorteio de peixes.
// Lógica pura, sem THREE nem DOM (roda em Node com um mundo falso).
import { ARADA, N, KINDS, cellX, cellZ, clamp, isGrass } from './core.js';
import { cellsOf } from './data/buildings.js';
import { GIRAM, ITEMS, PRIZES, TIPOS, idsItens } from './data/items.js';
import { MELHORIAS } from './data/vila.js';
import { LOTES } from './data/receitas.js';
import { AVISOS } from './data/falas-historia.js';
import { itemDoPiso } from './oficina.js';
import { WILD } from './world.js';

/** Todos os números das regras ficam aqui. */
export const RULES = {
  minutesPerSecond: 2, // 1 h de jogo = 30 s reais
  wakeHour: 7,
  nightStart: 18,
  nightEnd: 6,
  treeAdult: 2, // estágio final da árvore, do pinheiro, do coqueiro e do arbusto
  flowerAdult: 1, // estágio final da flor
  maxFruit: 3,
  seedChance: 0.5, // chance de semente ao colher uma flor
  mudaChance: 0.25, // chance de cair muda (ou semente, na flor) ao sacudir: uma tentativa por planta por dia
  aradaGrow: 1, // estágios por dia que a terra arada dá sozinha; a rega soma mais um, como na grama
  maxShells: 8,
  shellFromSea: 2, // conchas só a até tantas células do mar
  shellEveryHours: 3, // além de completar no dia novo
  maxFriend: 100,
  maxBuff: 12 * 60, // minutos de jogo acumulados de um efeito
  bootChance: 0.07, // bota velha no lugar do peixe (metade com isca)
  fishPower: 1.6, // quanto maior, mais raros são os peixes raros...
  fishHelp: 0.6, // ...e quanto a isca e o tônico tiram, cada um
  heal: { fruta: 2, lanche: 4 }, // metades de coração que comer devolve no deserto
};

const DAY = 24 * 60;
const isSand = (k) => KINDS[k]?.som === 'areia' && KINDS[k].id.startsWith('areia'); // areia e areia rosa
const STATS = ['frutas', 'conchas', 'plantadas', 'regadas', 'terraUp', 'terraDown', 'conversas', 'peixes', 'bichos', 'presentes', 'aradas'];
const TOOLS = ['hand', 'shovel', 'can', 'net', 'rod', 'hoe'];
const SHOVEL = ['raise', 'lower', 'floor'];
/** Modos da pá na Ilha do Recomeço: Terra, Abaixar, Piso, Praia, Morro. */
export const SHOVEL_HISTORIA = ['land', 'lower', 'floor', 'beach', 'raise'];
const BUFFS = {
  correr: { on: 'Que energia! Você corre mais rápido.', off: 'A energia extra acabou.' },
  calma: { on: 'Os bichinhos confiam em você.', off: 'Os bichinhos voltaram a ficar ariscos.' },
  sorte: { on: 'Os peixes vão morder logo!', off: 'A sorte na pesca passou.' },
};
const UPROOT = ['bush', 'rock', 'palm', 'pine']; // enfeites da natureza que dá para tirar

/** Inteiro sem NaN nem infinito (inválido vira 0). */
const int = (v) => (Number.isFinite(v) ? Math.trunc(v) : 0);
const isFlower = (type) => typeof type === 'string' && type.startsWith('flower_');
const isPlant = (type) => type === 'tree' || isFlower(type);
const adultStage = (type) => (isFlower(type) ? RULES.flowerAdult : RULES.treeAdult);
// Planta sem estágio definido é tratada como adulta.
const stageOf = (obj) => (Number.isFinite(obj.stage) ? obj.stage : adultStage(obj.type));
const isAdult = (obj) => stageOf(obj) >= adultStage(obj.type);
/** Cresce e bebe água? Pinheiro, coqueiro e arbusto só contam enquanto são mudas (com `stage`). */
export const isCrop = (obj) => !!obj && obj.corte === undefined && (isPlant(obj.type) || (WILD.has(obj.type) && Number.isFinite(obj.stage)));
/** Dá para sacudir? Árvore, pinheiro, coqueiro e arbusto adultos, e flor aberta. */
export const canShake = (obj) => !!obj && obj.corte === undefined && (isPlant(obj.type) || WILD.has(obj.type)) && isAdult(obj);
const inAlbum = (item) => item?.tipo === 'peixe' || item?.tipo === 'bicho';
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// Árvore de fruta: item que ela dá -> semente. Árvore sem `fruta`, ou com uma que não existe, é macieira.
const TREE_SEEDS = new Map(Object.keys(ITEMS).filter((id) => ITEMS[id].planta === 'tree' && !ITEMS[id].muda).map((id) => [ITEMS[id].fruta ?? 'fruit', id]));
// Mudas: fruta (árvore) ou tipo (pinheiro, coqueiro, arbusto) -> item.
const MUDAS = new Map(Object.keys(ITEMS).filter((id) => ITEMS[id].muda).map((id) => [ITEMS[id].planta === 'tree' ? ITEMS[id].fruta ?? 'fruit' : ITEMS[id].planta, id]));
/** Item que a árvore dá. */
export const fruitOf = (obj) => (TREE_SEEDS.has(obj?.fruta) ? obj.fruta : 'fruit');
/** Muda desta árvore, pinheiro, coqueiro ou arbusto, ou undefined. */
export const mudaOf = (obj) => MUDAS.get(obj.type === 'tree' ? fruitOf(obj) : obj.type);
/** Item que volta para a mochila ao tirar esta planta: o mesmo que a fez nascer (`muda: true` marca a árvore que veio de muda). undefined = nenhum. */
export function seedOf(obj) {
  if (obj.type === 'tree') return obj.muda ? mudaOf(obj) : TREE_SEEDS.get(fruitOf(obj));
  return WILD.has(obj.type) ? mudaOf(obj) : Object.keys(ITEMS).find((id) => ITEMS[id].planta === obj.type);
}
/** Nome da planta: 'laranjeira', 'flor vermelha'. */
export const plantName = (obj) => ITEMS[seedOf(obj)]?.nasce ?? 'planta';
/** '1 laranja', '3 laranjas' (n = 0 dá só o plural). */
export function fruitText(id, n) {
  const nome = ITEMS[id].nome.toLowerCase();
  return n === 1 ? `1 ${nome}` : `${n ? `${n} ` : ''}${nome}s`;
}
/** '1 muda de pinheiro', '1 semente de flor azul'. */
const oneOf = (id) => `1 ${ITEMS[id].nome.toLowerCase()}`;
/** A hora h está em [ini, fim)? O intervalo pode virar a meia-noite. */
const inHours = (range, h) => !range || (range[0] <= range[1] ? h >= range[0] && h < range[1] : h >= range[0] || h < range[1]);
const itemDef = (id) => (Object.hasOwn(ITEMS, id) ? ITEMS[id] : null);

export function createSystems(ctx) {
  const { state, events, world } = ctx;
  const toast = (msg) => ctx.ui?.toast?.(msg);
  const nova = ctx.historia?.ativa === true; // Ilha do Recomeço (contrato 1.0)
  /** Vai para a mão (state.hold) e depois para o chão. */
  const holdable = (item) => !!(item?.planta || item?.coloca || (nova && item?.colocaHistoria));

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

  if (!(nova ? ctx.historia.temFerramenta(state.tool) : TOOLS.includes(state.tool))) state.tool = 'hand';
  if (nova && state.shovel === 'raise' && !(state.stats.terraUp > 0)) state.shovel = 'land'; // a pá nova começa em Terra
  if (!(nova ? SHOVEL_HISTORIA : SHOVEL).includes(state.shovel)) state.shovel = nova ? 'land' : 'raise';
  if (!KINDS[state.floor] || KINDS[state.floor].oculto) state.floor = 2;
  if (!holdable(itemDef(state.hold)) || !(state.inv[state.hold] > 0)) state.hold = null;
  for (const k of ['room', 'album', 'prizes', 'buff', 'talkedDay', 'vila', 'deserto']) if (!isObj(state[k])) state[k] = {};
  for (const id of Object.keys(state.album)) {
    if (!inAlbum(itemDef(id)) || !(int(state.album[id]) > 0)) delete state.album[id];
  }
  for (const k of Object.keys(state.buff)) {
    if (!BUFFS[k] || !(state.buff[k] > 0)) delete state.buff[k];
    else state.buff[k] = Math.min(state.buff[k], RULES.maxBuff);
  }

  // O que já passou pela mochila (save antigo começa com o que há nela e no álbum).
  if (!isObj(state.visto)) state.visto = {};
  for (const id of Object.keys(state.visto)) if (!itemDef(id) || state.visto[id] !== true) delete state.visto[id];
  for (const id of [...Object.keys(state.inv), ...Object.keys(state.album)]) if (itemDef(id)) state.visto[id] = true;

  // ---------- contadores ----------
  const count = (key, n = 1) => { state.stats[key] = int(state.stats[key]) + n; };
  events.on('plant', ({ obj }) => { if (isCrop(obj) || obj.type === 'horta') count('plantadas'); });
  events.on('water', () => count('regadas'));
  events.on('terrain', ({ op }) => {
    if (ctx.editor?.ativo) return; // só conta o que o personagem faz
    if (op === 'raise' || op === 'land' || op === 'beach') count('terraUp');
    else if (op === 'lower') count('terraDown');
    else if (op === 'till') count('aradas');
  });
  events.on('talk', () => count('conversas'));
  events.on('gift', () => count('presentes'));
  if (nova) events.on('corte', ({ obj, resto }) => { if (!resto && obj.type !== 'rock') count('arvores'); });

  // ---------- inventário, moedas e amizade ----------
  /** Dá n itens; devolve quantos entraram. Todo item entra por aqui: é o que preenche o catálogo. */
  function addItem(id, n = 1) {
    const qtd = int(n);
    if (qtd <= 0 || !itemDef(id)) return 0;
    state.inv[id] = Math.max(0, int(state.inv[id])) + qtd;
    (state.visto ??= {})[id] = true;
    events.emit('item', { id, qtd });
    return qtd;
  }

  /** Gasta n itens; false (sem gastar nada) se não houver o bastante. */
  function takeItem(id, n = 1) {
    const qtd = int(n);
    const have = Object.hasOwn(state.inv, id) ? int(state.inv[id]) : 0;
    if (qtd <= 0 || have < qtd) return false;
    if (have === qtd) {
      delete state.inv[id];
      if (state.hold === id) state.hold = null;
    }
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

  /** Coletou no mundo: dá o item e manda para a bolsinha, saindo da célula. */
  function gather(id, n, cx, cz, up = 0.4) {
    const got = addItem(id, n);
    if (got) ctx.bag?.collect(id, got, { x: cellX(cx), y: (world.topY?.(cx, cz) ?? 0.5) + up, z: cellZ(cz) });
    return got;
  }

  // ---------- efeitos ----------
  const buff = (tipo) => state.buff[tipo] > 0;

  function addBuff(tipo, minutes, quiet = false) {
    state.buff[tipo] = Math.min(RULES.maxBuff, (state.buff[tipo] || 0) + minutes);
    events.emit('buff', { tipo });
    if (!quiet) toast(BUFFS[tipo].on);
  }

  /** Metades de coração que este item devolveria agora (0 fora do deserto ou de coração cheio). */
  function healing(id) {
    const c = ctx.combate, n = RULES.heal[itemDef(id)?.tipo] ?? 0;
    return c?.armado && n ? Math.max(0, Math.min(n, c.max - c.vida)) : 0;
  }

  function passBuffs(minutes) {
    for (const tipo in state.buff) {
      state.buff[tipo] -= minutes;
      if (state.buff[tipo] > 0) continue;
      delete state.buff[tipo];
      toast(BUFFS[tipo]?.off);
    }
  }

  // ---------- usar itens ----------
  /** Usa o item: come, toma, aduba, solta o bicho ou põe na mão (hold). Só gasta se der certo. */
  function useItem(id) {
    const item = itemDef(id);
    const no = (reason) => ({ ok: false, reason });
    if (!item) return no('Isso não dá para usar.');
    if (!(state.inv[id] > 0)) return no('Você não tem mais disso.');
    if (holdable(item)) {
      state.hold = id;
      state.tool = 'hand';
      ctx.save?.mark();
      return { ok: true, reason: '', hold: true };
    }
    if (item.efeito) {
      const [tipo, minutes] = item.efeito;
      const heal = healing(id);
      if (state.buff[tipo] >= RULES.maxBuff && !heal) return no('Você já tomou bastante. Guarde para depois!');
      takeItem(id, 1);
      if (heal) {
        ctx.combate.curar(RULES.heal[item.tipo]);
        toast('Que delícia! O coração agradece.');
      }
      addBuff(tipo, minutes, heal > 0);
      events.emit('eat', { id });
    } else if (id === 'med_adubo') {
      const reason = fertilize();
      if (reason) return no(reason);
    } else if (item.tipo === 'bicho') {
      if (ctx.mode === 'dentro') return no('Solte lá fora, ele vai gostar mais.');
      const p = ctx.player.pos, r = ctx.player.rot;
      if (!ctx.critters.release(item.modelo, p.x + Math.sin(r) * 0.9, p.z + Math.cos(r) * 0.9)) return no('Não dá para soltar aqui.');
      takeItem(id, 1);
      toast(`${item.nome}: livre de novo!`);
    } else if (item.tipo === 'material') return no('É para construir. Veja o que dá para fazer na bancada.');
    else if (item.tipo === 'piso') return no('Escolha este piso na pá, em Piso.');
    else if (item.tipo === 'isca') return no('A isca vai sozinha quando você pesca.');
    else if (id === 'bouquet') return no('Chegue perto de um vizinho para dar o buquê.');
    else if (item.cidade) return no('O Prefeito Barnabé aceita para melhorar a vila.');
    else return no(item.tipo === 'peixe' ? 'Guarde para vender em qualquer loja.' : 'É bom para vender em qualquer loja.');
    ctx.save?.mark();
    return { ok: true, reason: '' };
  }

  /** Aduba a planta à frente (ou embaixo) do jogador; devolve o motivo se não der. */
  function fertilize() {
    if (ctx.mode === 'dentro') return 'O adubo é para as plantas lá de fora.';
    const cells = [ctx.player.frontCell(), ctx.player.cell()].map((c) => world.objectAt(c[0], c[1]));
    if (nova && cells.some((o) => ctx.horta.aduba(o))) {
      takeItem('med_adubo', 1);
      toast('A planta deu uma esticada!');
      return '';
    }
    const plants = cells.filter(isCrop);
    if (!plants.length) return 'Fique de frente para uma planta.';
    const obj = plants.find((o) => !isAdult(o));
    if (!obj) return 'Essa planta já cresceu tudo.';
    if (obj.type === 'tree' && occupied(obj.cx, obj.cz)) return 'Tem alguém em cima da muda.';
    takeItem('med_adubo', 1);
    grow(obj, 1);
    world.change(obj);
    toast('A planta deu uma esticada!');
    return '';
  }

  // ---------- álbum, pesca e prêmios ----------
  /** Pegou um peixe ou bicho (ou a bota): dá o item e anota no álbum. */
  function addCatch(id) {
    const item = itemDef(id);
    if (!item || !addItem(id, 1)) return false;
    let novo = false;
    if (inAlbum(item)) {
      novo = !state.album[id];
      state.album[id] = int(state.album[id]) + 1;
      count(item.tipo === 'peixe' ? 'peixes' : 'bichos');
    }
    toast(novo ? `Novo na coleção: ${item.nome}!` : `+1 ${item.nome}`);
    events.emit('catch', { id, novo, tipo: item.tipo });
    if (novo && colecao() && PRIZES.some((p) => p.marco === species())) toast('O prefeito tem um prêmio para você!');
    return true;
  }

  const album = () => Object.keys(ITEMS).filter((id) => inAlbum(ITEMS[id])).map((id) => ({ id, vezes: int(state.album[id]) }));
  /** Todos os itens do jogo, em ordem de tipo: [{ id, visto }]. */
  const catalog = () => TIPOS.flatMap((tipo) => idsItens(nova).filter((id) => ITEMS[id].tipo === tipo))
    .map((id) => ({ id, visto: state.visto?.[id] === true }));
  /** Quantas espécies diferentes já foram pegas. */
  const species = () => Object.keys(state.album).length;

  /** O prefeito já guarda a coleção? (na história, só com a prefeitura de pé) */
  const colecao = () => !nova || (ctx.historia.pronta('townhall') && ctx.historia.abriu('colecao'));
  /** Entrega os prêmios do prefeito já merecidos; devolve [{marco, coins, inv}] dos entregues agora. */
  function claimPrizes() {
    if (!colecao()) return [];
    const n = species();
    const won = PRIZES.filter((p) => n >= p.marco && !state.prizes[p.marco]);
    for (const p of won) {
      state.prizes[p.marco] = true; // marca antes: nenhum evento em cascata entrega de novo
      addCoins(p.coins);
      for (const id in p.inv) addItem(id, p.inv[id]);
      events.emit('prize', { marco: p.marco });
    }
    if (won.length) ctx.save?.mark();
    return won;
  }

  // ---------- melhorias da vila (achados do deserto entregues ao prefeito) ----------
  /** [{ id, nome, desc, arte, feito, texto, pronto, itens: [{ id, tem, precisa }] }], na ordem de data/vila.js. */
  const melhorias = () => MELHORIAS.map((m) => {
    const feito = state.vila[m.id] === true;
    const itens = Object.entries(m.pede).map(([id, precisa]) => ({ id, precisa, tem: Math.max(0, int(state.inv[id])) }));
    return { id: m.id, nome: m.nome, desc: m.desc, arte: m.arte, texto: m.feito, feito, itens, pronto: !feito && itens.every((i) => i.tem >= i.precisa) };
  });

  /** Entrega tudo o que a melhoria pede e faz a obra na vila; false (sem gastar nada) se faltar algo ou já estiver feita. */
  function entregar(id) {
    const m = MELHORIAS.find((o) => o.id === id);
    if (!m || !melhorias().find((o) => o.id === id).pronto) return false;
    for (const item in m.pede) takeItem(item, m.pede[item]);
    state.vila[id] = true; // marca antes: nenhum evento em cascata entrega de novo
    for (const obra of m.obras) {
      for (const o of world.erect(obra).saiu) { // o que o jogador tinha posto ali volta para a mochila
        const back = itemDef(o.type)?.coloca || o.type === 'shell' ? o.type : seedOf(o);
        if (back) addItem(back, 1);
      }
    }
    events.emit('vila', { id });
    ctx.save?.mark();
    return true;
  }

  /** Sorteia o que morde. `isca`: usou isca neste arremesso? (sem dizer, vale ter isca na bolsa) */
  function pickFish({ lago = false, isca = state.inv.isca > 0 } = {}) {
    if (Math.random() < RULES.bootChance * (isca ? 0.5 : 1)) return 'boot';
    const place = lago ? 'lago' : 'mar', h = hour();
    const power = RULES.fishPower - RULES.fishHelp * ((isca ? 1 : 0) + (buff('sorte') ? 1 : 0));
    const list = Object.entries(ITEMS)
      .filter(([, f]) => f.tipo === 'peixe' && (f.onde === 'tudo' || f.onde === place) && inHours(f.horas, h))
      .map(([id, f]) => [id, (1 - f.raro) ** power]);
    let roll = Math.random() * list.reduce((sum, [, w]) => sum + w, 0);
    for (const [id, w] of list) if ((roll -= w) < 0) return id;
    return list[0][0];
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

  /** Este item pode ser plantado (ou posto) nesta célula agora? Não muda nada: { ok, reason }. */
  function canPlant(itemId, cx, cz, rot = 0) {
    const item = itemDef(itemId);
    const no = (reason) => ({ ok: false, reason });
    if (!holdable(item)) return no('Isso não dá para plantar.');
    if (!(state.inv[itemId] > 0)) return no('Você não tem mais disso.');
    if (nova) {
      if (item.horta) return ctx.horta.canPlantar(itemId, cx, cz);
      if (itemId === 'ponte') return world.sculpt('bridge', cx, cz, undefined, true);
      if (Object.hasOwn(LOTES, itemId)) return no('Terreno se põe com a pegada inteira.'); // quem põe é obra.js
      if (itemId === 'bancada' && world.objects.some((o) => o.type === 'bancada')) return no(AVISOS.bancada_uma);
      if (itemId === 'cama_folhas') {
        const { cells, ok } = deita(cx, cz, rot);
        if (!ok) return no(world.h(cx, cz) === 0 ? 'Na água não dá.' : 'Precisa de dois blocos livres. Tente girar.');
        return cells.some(([x, z]) => occupied(x, z)) ? no('Tem alguém aí.') : { ok: true, reason: '' };
      }
    }
    if (!world.canPlace(cx, cz)) return no(world.h(cx, cz) === 0 ? 'Na água não dá.' : 'Não cabe aqui.');
    if (occupied(cx, cz)) return no('Tem alguém aí.');
    const kind = world.kind(cx, cz);
    if (item.planta && !isGrass(kind) && kind !== ARADA && !(item.areia && isSand(kind))) return no('Plantas só crescem na grama ou na terra arada.');
    return { ok: true, reason: '' };
  }

  /** A cama de folhas ocupa 2 células: o travesseiro e os pés, para onde ela olha. */
  function deita(cx, cz, rot) {
    const o = { type: 'cama_folhas', cx, cz, rot: ((int(rot) % 4) + 4) % 4 };
    return { cells: cellsOf(o), ok: world.canPlaceObj(o) };
  }

  /** Planta a semente ou a muda, ou põe o enfeite virado para `rot` (0..3). */
  function plant(itemId, cx, cz, rot = 0) {
    const r = canPlant(itemId, cx, cz, rot);
    if (!r.ok) return r;
    if (nova && ITEMS[itemId].horta) return ctx.horta.plantar(itemId, cx, cz);
    if (nova && itemId === 'ponte') {
      const p = world.sculpt('bridge', cx, cz);
      if (p.ok) takeItem(itemId, 1);
      return p;
    }
    const item = itemDef(itemId), type = item.planta || itemId;
    takeItem(itemId, 1);

    const data = { type, cx, cz, rot: item.planta ? 0 : int(rot), day: state.day };
    if (item.planta) Object.assign(data, { stage: item.muda ? 1 : 0, watered: false });
    if (item.muda && type === 'tree') data.muda = true; // tirada do chão, volta a ser muda
    if (type === 'tree') {
      data.fruit = 0;
      const fruta = fruitOf(item);
      if (fruta !== 'fruit') data.fruta = fruta; // macieira fica sem o campo, como sempre
    }
    const obj = world.add(data) ?? data;
    events.emit('plant', { obj, item: itemId });
    return { ok: true, reason: '', obj };
  }

  function water(target) {
    const obj = live(target);
    if (nova) return (isCrop(obj) || obj?.type === 'horta') && ctx.horta.regar(obj); // aqui a água é contada
    if (!isCrop(obj)) return false;
    if (obj.watered) {
      toast('Já está regada.');
      return false;
    }
    obj.watered = true;
    world.change(obj); // emite object:change
    events.emit('water', { obj });
    return true;
  }

  /**
   * Sacode árvore, pinheiro, coqueiro, arbusto ou flor aberta: caem as frutas e, às vezes, uma muda (na flor, uma semente).
   * A sorte da muda é tentada uma vez por planta por dia (`obj.sacudida` = dia). Devolve quantas frutas caíram.
   */
  function shake(target) {
    const obj = live(target);
    if (!obj || obj.corte !== undefined || !(isPlant(obj.type) || WILD.has(obj.type))) return 0;
    if (!isAdult(obj)) {
      toast('Ainda está crescendo.');
      return 0;
    }
    const tree = obj.type === 'tree', fruta = tree ? fruitOf(obj) : null;
    const n = tree ? clamp(int(obj.fruit), 0, RULES.maxFruit) : 0;
    const tenta = obj.sacudida !== state.day;
    const muda = tenta && Math.random() < RULES.mudaChance ? mudaOf(obj) ?? seedOf(obj) : null;
    if (!n && !tenta) {
      toast(tree ? `Sem ${fruitText(fruta, 0)} por hoje.` : nova && obj.type === 'bush' ? AVISOS.arbusto_hoje : 'Por hoje caiu tudo. Tente amanhã!');
      return 0;
    }
    const fibras = nova ? ctx.oficina.sacode(obj) : 0; // já avisa com `shake`
    obj.sacudida = state.day;
    obj.fruit = tree ? 0 : obj.fruit;
    if (n) world.change(obj);
    else ctx.save?.mark(); // nada muda no desenho
    if (!fibras) events.emit('shake', n ? { obj, fruta } : { obj });
    if (n) {
      gather(fruta, n, obj.cx, obj.cz, 1.1);
      count('frutas', n);
    }
    if (muda) gather(muda, 1, obj.cx, obj.cz, isFlower(obj.type) ? 0.5 : 1.1);
    const pede = fibras ? ctx.historia.pede('fibra') : null; // a conta da obra que pede corda
    const got = [fibras && `${fibras} fibras`, n && fruitText(fruta, n), muda && oneOf(muda)].filter(Boolean).join(' e ');
    toast(got ? `+${got}${pede ? `. ${pede.texto}: ${pede.tem}/${pede.precisa}` : ''}` : tree ? `Sem ${fruitText(fruta, 0)} hoje.` : 'Só balançou, não caiu nada.');
    return n;
  }

  /** Enfeite que a mão guarda (na história, a porteira também). */
  const guardavel = (type) => !!(itemDef(type)?.coloca || (nova && itemDef(type)?.colocaHistoria));

  /** Colhe ou guarda um objeto do chão; true se pegou. */
  function collect(target) {
    const obj = live(target);
    if (!obj) return false;

    if (obj.type === 'shell') {
      world.remove(obj.id);
      gather('shell', 1, obj.cx, obj.cz);
      count('conchas');
      toast('+1 concha');
      return true;
    }
    if (isPlant(obj.type) && !isAdult(obj)) {
      toast('Ainda está crescendo.');
      return false;
    }
    if (isFlower(obj.type)) {
      world.remove(obj.id);
      gather('flower', 1, obj.cx, obj.cz);
      const seed = seedOf(obj);
      const gotSeed = seed && Math.random() < RULES.seedChance && gather(seed, 1, obj.cx, obj.cz) > 0;
      toast(gotSeed ? '+1 flor e +1 semente' : '+1 flor');
      return true;
    }
    if (guardavel(obj.type)) {
      world.remove(obj.id);
      gather(obj.type, 1, obj.cx, obj.cz);
      toast(`${itemDef(obj.type).nome}: de volta à mochila`);
      return true;
    }
    return false;
  }

  /** Na história, árvore adulta e pedra grande pedem ferramenta: o motivo, ou ''. */
  function semMao(obj) {
    if (!nova || obj.corte !== undefined) return '';
    if (obj.type === 'rock') return AVISOS.pedra_sem_picareta;
    return ['tree', 'pine', 'palm'].includes(obj.type) && isAdult(obj) ? AVISOS.arvore_mao : '';
  }

  /** As frutas maduras de uma árvore que vai cair vão para a mochila: { fruta: n }. */
  function solta(obj) {
    const n = obj.type === 'tree' ? clamp(int(obj.fruit), 0, RULES.maxFruit) : 0;
    if (!n) return {};
    const fruta = fruitOf(obj);
    obj.fruit = 0;
    gather(fruta, n, obj.cx, obj.cz, 1.1);
    count('frutas', n);
    return { [fruta]: n };
  }

  /** Arranca planta, arbusto ou pedra: nenhuma célula fica presa para sempre. Planta devolve a semente ou a muda. */
  function uproot(target) {
    const obj = live(target);
    if (!obj) return false;
    if (nova) {
      if (obj.corte !== undefined) return ctx.oficina.tira(obj);
      if (obj.type === 'horta') return ctx.horta.arrancar(obj);
      const motivo = semMao(obj);
      if (motivo) { toast(motivo); return false; }
    }
    if (isFlower(obj.type) && isAdult(obj)) return collect(obj);
    if (!isPlant(obj.type) && !UPROOT.includes(obj.type)) return false;
    const seed = seedOf(obj), fruta = fruitOf(obj);
    const fruit = obj.type === 'tree' && isAdult(obj) ? clamp(int(obj.fruit), 0, RULES.maxFruit) : 0;
    world.remove(obj.id);
    if (fruit) {
      gather(fruta, fruit, obj.cx, obj.cz, 1.1);
      count('frutas', fruit);
    }
    if (seed) gather(seed, 1, obj.cx, obj.cz);
    toast(seed ? `Guardou ${fruit ? `${fruitText(fruta, fruit)} e ` : ''}${oneOf(seed)}` : 'Espaço livre!');
    return true;
  }

  /** Dá um quarto de volta num enfeite com lado que já está no chão; true se girou. */
  function girar(target) {
    const obj = live(target);
    if (!obj || !(GIRAM.has(obj.type) || (nova && obj.type === 'bancada'))) return false;
    obj.rot = (int(obj.rot) + 1) % 4;
    world.change(obj);
    return true;
  }

  // ---------- a pá na Ilha do Recomeço ----------
  /** A pá mexeria aqui? Como world.canEdit, mais o bloco que o piso calçado gasta. */
  function canTerreno(op, cx, cz, gente = [], floor = state.floor) {
    if (nova && world.objectAt(cx, cz)?.type === 'horta') return { ok: false, reason: AVISOS.horta_ferramenta };
    const r = world.canEdit(op, cx, cz, gente, op === 'floor' ? floor : undefined);
    if (!nova || !r.ok || op !== 'floor') return r;
    const item = itemDoPiso(floor);
    return item && !(state.inv[item] > 0) && itemDoPiso(world.kind(cx, cz)) !== item ? { ok: false, reason: AVISOS.piso_acabou } : r;
  }
  /** Usa a pá (ou a enxada). O piso calçado que sai do chão volta para a mochila. */
  function terreno(op, cx, cz, gente = [], floor = state.floor) {
    const r = canTerreno(op, cx, cz, gente, floor);
    if (!r.ok) return r;
    const antes = world.h(cx, cz) > 0 ? itemDoPiso(world.kind(cx, cz)) : null;
    const e = world.edit(op, cx, cz, gente, op === 'floor' ? floor : undefined);
    if (!nova || !e.ok) return e;
    const depois = world.h(cx, cz) > 0 ? itemDoPiso(world.kind(cx, cz)) : null;
    if (antes !== depois) { // trocar o desenho do mesmo piso não gasta nada
      if (depois) takeItem(depois, 1);
      if (antes) addItem(antes, 1);
    }
    return e;
  }
  /** Pega de volta um pedaço de ponte (o píer do porto, não). */
  function tiraPonte(cx, cz) {
    if (!nova) return false;
    const r = occupied(cx, cz) ? { ok: false, reason: 'Tem alguém contando com esta ponte.' } : world.sculpt('unbridge', cx, cz);
    if (!r.ok) { toast(r.reason); return false; }
    gather('ponte', 1, cx, cz);
    toast('Ponte: de volta à mochila');
    return true;
  }

  /** Marca as células de mar: água ligada à borda do mapa (o resto da água é lago). */
  function seaCells() {
    const sea = new Uint8Array(N * N);
    const stack = [];
    const visit = (cx, cz) => {
      if (cx < 0 || cz < 0 || cx >= N || cz >= N || sea[cz * N + cx] || world.h(cx, cz) !== 0) return;
      sea[cz * N + cx] = 1;
      stack.push(cx, cz);
    };
    for (let i = 0; i < N; i++) { visit(i, 0); visit(i, N - 1); visit(0, i); visit(N - 1, i); }
    while (stack.length) {
      const cz = stack.pop(), cx = stack.pop();
      visit(cx + 1, cz); visit(cx - 1, cz); visit(cx, cz + 1); visit(cx, cz - 1);
    }
    return sea;
  }

  /** Põe até `max` conchas na praia, sem passar do limite da ilha. */
  function spawnShells(max) {
    let left = Math.min(max, RULES.maxShells - world.objects.filter((o) => o.type === 'shell').length);
    if (left <= 0) return;
    // Lista finita de células livres: sem sorteio às cegas, sem laço infinito.
    const free = [];
    const sea = seaCells(), r = RULES.shellFromSea;
    const nearSea = (cx, cz) => {
      for (let z = Math.max(0, cz - r); z <= Math.min(N - 1, cz + r); z++) {
        for (let x = Math.max(0, cx - r); x <= Math.min(N - 1, cx + r); x++) if (sea[z * N + x]) return true;
      }
      return false;
    };
    for (let cz = 0; cz < N; cz++) {
      for (let cx = 0; cx < N; cx++) {
        if (world.h(cx, cz) === 1 && isSand(world.kind(cx, cz)) && nearSea(cx, cz)
          && world.canPlace(cx, cz) && !occupied(cx, cz)) free.push([cx, cz]);
      }
    }
    while (left > 0 && free.length) {
      const [[cx, cz]] = free.splice(Math.floor(Math.random() * free.length), 1);
      world.add({ type: 'shell', cx, cz, rot: Math.floor(Math.random() * 4) });
      left--;
    }
  }

  // ---------- crescer e chover ----------
  /** Avança n estágios. Pinheiro, coqueiro e arbusto adultos perdem o campo `stage`. */
  function grow(obj, n) {
    obj.stage = Math.min(adultStage(obj.type), stageOf(obj) + n);
    if (!WILD.has(obj.type) || !isAdult(obj)) return;
    delete obj.stage;
    delete obj.watered;
  }

  /**
   * Na grama, cresce 1 estágio por dia quem foi regado. Na terra arada cresce sozinho, e o dobro se regado.
   * acorda = true: madrugada dormida. O dia já tinha virado, então só vale a rega (nem fruta nova, nem o empurrão da terra arada).
   */
  function growAll(acorda = false) {
    let grown = 0;
    for (const obj of [...world.objects]) {
      if (!isCrop(obj)) continue;
      let changed = false;
      const steps = (obj.watered ? 1 : 0) + (!acorda && world.kind(obj.cx, obj.cz) === ARADA ? RULES.aradaGrow : 0);
      if (isAdult(obj)) {
        if (!acorda && obj.type === 'tree' && int(obj.fruit) < RULES.maxFruit) {
          obj.fruit = RULES.maxFruit;
          changed = true;
        }
      } else if (steps) {
        // A muda bloqueia a passagem: não cresce em cima de alguém (segue regada para amanhã).
        if (!isFlower(obj.type) && occupied(obj.cx, obj.cz)) continue;
        grow(obj, steps);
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

  let nextRain = 0, rainTold = false;
  /** Chuva (neve não) rega toda planta que ainda cresce, uma olhada por segundo. Não conta como rega do jogador. */
  function rain(dt) {
    const t = ctx.tempo;
    if (t?.clima !== 'chuva' || t.neve) { rainTold = false; nextRain = 0; return; }
    if ((nextRain -= dt) > 0) return;
    nextRain = 1;
    let n = nova ? ctx.horta.chuva() : 0;
    for (const obj of [...world.objects]) {
      if (!isCrop(obj) || isAdult(obj) || obj.watered) continue;
      obj.watered = true;
      world.change(obj);
      n++;
    }
    if (!n || rainTold) return;
    rainTold = true;
    toast('A chuva está regando as plantas!');
  }

  // ---------- tempo ----------
  /** Único lugar onde o dia vira: meia-noite e cama passam por aqui, uma vez cada. */
  function newDay(minutes) {
    state.day += 1;
    state.minutes = minutes;
    let grown = growAll();
    if (nova) { grown += ctx.horta.dia(); ctx.oficina.dia(); }
    spawnShells(RULES.maxShells);
    events.emit('day', { day: state.day });
    events.emit('hour', { hour: minutes / 60 });
    if (grown > 0) toast(grown === 1 ? 'Uma planta cresceu!' : `${grown} plantas cresceram!`);
  }

  function update(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    if (ctx.historia?.parado) return; // até ganhar o machadinho, a manhã espera
    passBuffs(dt * RULES.minutesPerSecond);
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
    rain(dt);
  }

  /** Dorme até as próximas 7h. Depois da meia-noite o dia já virou: só avança o relógio. */
  function sleep() {
    if (ctx.historia?.parado) return;
    const wake = RULES.wakeHour * 60;
    passBuffs((wake - state.minutes + DAY) % DAY || DAY);
    if (state.minutes < wake) {
      state.minutes = wake;
      const grown = growAll(true) + (nova ? ctx.horta.dia() : 0); // o que foi regado de madrugada também cresce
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
    update, hour, clock, isNight, addFriend, water, canPlant, plant, sleep,
    canTerreno, terreno, tiraPonte, semMao, gather, solta, mudaDe: mudaOf,
    collect, uproot, shake, shakeTree: shake, girar, addItem, takeItem, addCoins,
    buff, useItem, healing, melhorias, entregar, addCatch, album, catalog, species, claimPrizes, pickFish,
  };
}
