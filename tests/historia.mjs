// Ilha do Recomeço em Node (contrato 1.0, seção 12): node tests/historia.mjs [parte do nome da seção, com vírgulas]. check.mjs roda as mesmas seções.
// O robô (robo-historia.js) joga as 20 missões; aqui ficam o jogo falso em volta dele, os dados, as arrumações sorteadas e os dois saves.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ARADA, KINDS, N, inMap, isGrass, makeEvents, toCell } from '../src/core.js';
import { BUILDINGS, cellAt, cellsOf, doorOf, frontOf, isBuilding, lotOf, stripOf } from '../src/data/buildings.js';
import { FALAS, ESPERA } from '../src/data/falas-historia.js';
import { GOALS, NA_HISTORIA } from '../src/data/goals.js';
import { MISSOES } from '../src/data/historia.js';
import { PLANTAS, REGADOR, SOCORRO, naEstacao } from '../src/data/horta.js';
import { ITEMS, SHOPS } from '../src/data/items.js';
import { MAP } from '../src/data/map.js';
import { MAPA_HISTORIA } from '../src/data/mapa-historia.js';
import { NPCS } from '../src/data/npcs.js';
import { CATA, CORTE, LOTES, OBRAS, PISOS_ITEM, RECEITAS, SACODE, obraDe } from '../src/data/receitas.js';
import { FERRAMENTAS, createHistoria } from '../src/historia.js';
import { createHorta } from '../src/horta.js';
import { createObra } from '../src/obra.js';
import { createOficina } from '../src/oficina.js';
import { CONFERE } from '../src/pedidos.js';
import { createProgress } from '../src/progress.js';
import { VAGAS, clearSave, createSave, defineAtiva, loadState, mapaDe, newState, vagaAtiva } from '../src/save.js';
import { confere, empacota, grava, resumo } from '../src/saves.js';
import { createShop } from '../src/shop.js';
import { createSystems } from '../src/systems.js';
import { createTempo } from '../src/tempo.js';
import { createWorld } from '../src/world.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ROBO = fs.readFileSync(path.join(AQUI, 'robo-historia.js'), 'utf8');
const corpo = new Function('c', 'passo', 'op', `return (async () => {${ROBO}\n})()`);

/** localStorage de mentira. cheio: recusa gravar mais que isto (caracteres somados). */
export function loja(data = {}, cheio = Infinity) {
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem(k, v) {
      const soma = Object.entries(data).reduce((s, [i, t]) => s + (i === k ? 0 : t.length), 0) + String(v).length;
      if (soma > this.cheio) throw new Error('QuotaExceededError');
      data[k] = String(v);
    },
    removeItem(k) { delete data[k]; }, cheio,
  };
}
/** Um jogo sem tela, montado na mesma ordem de main.js. */
export function jogo({ vaga = 'historia', state = newState(vaga), store = null } = {}) {
  const ctx = { state, events: makeEvents(), mode: 'fora', avisos: [], input: {} };
  ctx.ui = { toast: (t) => t && ctx.avisos.push(t), isOpen: false };
  ctx.world = createWorld(mapaDe(vaga), state.world, ctx.events);
  state.world = null;
  const s = ctx.world.spawn, pos = { x: s.x, y: 0.5, z: s.z };
  ctx.player = { pos, rot: 0, cell: () => [toCell(pos.x), toCell(pos.z)], frontCell: () => [toCell(pos.x), toCell(pos.z) + 1] };
  ctx.npcs = { list: [], cells: () => [] };
  ctx.historia = createHistoria(ctx);
  ctx.obra = createObra(ctx);
  ctx.oficina = createOficina(ctx);
  ctx.horta = createHorta(ctx);
  ctx.tempo = createTempo(ctx);
  ctx.systems = createSystems(ctx);
  ctx.shop = createShop(ctx);
  ctx.progress = createProgress(ctx);
  if (store) ctx.save = createSave(ctx, () => ({ x: pos.x, z: pos.z }), store, vaga);
  ctx.passo = async (seg = 1) => {
    for (let t = 0; t < seg - 1e-9;) {
      const dt = Math.min(0.25, seg - t);
      ctx.tempo.update(dt);
      ctx.systems.update(dt);
      ctx.historia.update(dt);
      t += dt;
    }
  };
  return ctx;
}
export const dadosDoRobo = { dados: { RECEITAS, CATA, CORTE, PLANTAS, ITEMS, SHOPS }, KINDS, LOTES, MISSOES, CONFERE, lotOf, cellAt, naEstacao };
export const joga = (ctx, op = {}) => corpo(ctx, ctx.passo, { ...dadosDoRobo, ...op });

// ==================== seções ====================
const own = (o, k) => Object.hasOwn(o, k);
const item = (id) => own(ITEMS, id);

function dados({ must }) {
  const ids = new Set(MISSOES.map((m) => m.id)), gente = new Set(NPCS.map((n) => n.id));
  must(ids.size === 20 && MISSOES.length === 20, `${MISSOES.length} missões, com ${ids.size} ids`);
  for (const [i, m] of MISSOES.entries()) {
    must(m.npc === null || gente.has(m.npc), `${m.id}: npc ${m.npc} não existe`);
    must(m.titulo && m.dica && m.metas.length > 0, `${m.id}: falta título, dica ou meta`);
    for (const d of m.depois) must(MISSOES.findIndex((o) => o.id === d) >= 0 && MISSOES.findIndex((o) => o.id === d) < i, `${m.id}: depende de ${d}, que não vem antes`);
    for (const id of [...Object.keys(m.da ?? {}), ...Object.keys(m.premio?.inv ?? {}), ...Object.keys(m.ajuda?.da ?? {})]) must(item(id), `${m.id}: item ${id} não existe`);
    for (const id of m.daFerramentas ?? []) must(FERRAMENTAS.includes(id), `${m.id}: ferramenta ${id} não existe`);
    if (!m.auto) must(FALAS[m.id]?.pedir?.length, `${m.id}: faltam as falas de pedir`);
    for (const t of m.metas) {
      if (t.constroi) {
        must(own(BUILDINGS, t.constroi) && obraDe(t.constroi, t.dono), `${m.id}: ${t.constroi} não tem material em OBRAS`);
        const lote = Object.keys(LOTES).find((id) => LOTES[id].type === t.constroi && LOTES[id].dono === t.dono);
        must(lote || MAPA_HISTORIA.objects.some((o) => o.type === t.constroi && o.obra), `${m.id}: ninguém dá o terreno de ${t.constroi}`);
      }
      if (t.confere) must(own(CONFERE, t.confere), `${m.id}: conferência ${t.confere} não existe`);
      if (t.leva) for (const id of t.leva.itens ?? []) must(item(id), `${m.id}: item ${id} não existe`);
      if (t.poe) must(own(LOTES, t.poe), `${m.id}: terreno ${t.poe} não existe`);
    }
  }
  // tudo o que se pede tem de onde vir
  const cai = new Set(['shell', 'flower', ...Object.keys(PLANTAS), ...Object.values(CATA).flatMap((c) => Object.keys(c.da)), ...Object.values(CORTE).flatMap((c) => Object.keys(c.da)), ...Object.values(SACODE).flatMap(Object.keys)]);
  for (let andou = true; andou;) {
    andou = false;
    for (const r of RECEITAS) if (!r.ferramenta && !cai.has(r.id) && Object.keys(r.pede).every((id) => cai.has(id))) { cai.add(r.id); andou = true; }
  }
  for (const [nome, lista] of [...RECEITAS.map((r) => [`receita ${r.id}`, r.pede]), ...Object.entries(OBRAS).map(([k, v]) => [`obra ${k}`, v])]) {
    for (const id in lista) must(item(id) && cai.has(id) && lista[id] > 0, `${nome}: ${id} não tem de onde vir`);
  }
  for (const r of RECEITAS) {
    must(r.ferramenta ? FERRAMENTAS.includes(r.ferramenta) : item(r.id), `receita ${r.id}: não sai nada`);
    if (r.depois?.missao) must(ids.has(r.depois.missao), `receita ${r.id}: missão ${r.depois.missao} não existe`);
  }
  for (const p in PLANTAS) must(item(p) && item(`semente_${p}`) && PLANTAS[p].noites > 0 && PLANTAS[p].rende > 0, `planta ${p} incompleta`);
  for (const e of ['primavera', 'verao', 'outono', 'inverno']) must(Object.keys(PLANTAS).filter((p) => naEstacao(p, e)).length >= 3, `menos de 3 plantas para semear em ${e}`);
  must(item(SOCORRO.item) && REGADOR.length === 2, 'socorro ou regador errado');
  for (const id in PISOS_ITEM) for (const k of PISOS_ITEM[id]) must(item(id) && KINDS.some((x) => x.id === k), `${id}: piso ${k} não existe`);
  for (const id in ITEMS) if (own(LOTES, id) || ITEMS[id].tipo === 'material') must(ITEMS[id].fixo, `${id} devia ser fixo (não se vende nem se dá)`);
  for (const g of GOALS.filter((o) => o.historia).map((o) => ({ ...o, ...NA_HISTORIA[o.id] }))) must(!/vila|portal|deserto/i.test(`${g.titulo} ${g.dica}`), `objetivo ${g.id} fala da vila ou do deserto na história`);
  for (const id in ESPERA) must(gente.has(id), `ESPERA de ${id}, que não existe`);
}

function mapa({ must }) {
  const w = createWorld(MAPA_HISTORIA, null), { door } = w.building('townhall'), M = MAPA_HISTORIA;
  must(M.rows.length === N && M.rows.every((r) => r.length === N), 'o mapa não é 64 x 64');
  must(w.objects.length === M.objects.length, `${M.objects.length - w.objects.length} objeto(s) do mapa não couberam`);
  must(!w.building('house') && !w.building('portal') && w.building('townhall').obj.obra && w.building('fountain').obj.obra, 'o começo devia ter só a prefeitura e o chafariz, quebrados');
  for (const p in MAP.points) must(w.points[p], `falta o ponto ${p}`);
  for (const p of ['chegada', 'pedreira']) must(w.points[p], `falta o ponto ${p}`);
  let terra = 0, ilhado = 0, plana = 0;
  const visto = new Uint8Array(N * N), fila = [[w.spawn.cx, w.spawn.cz]];
  visto[w.spawn.cz * N + w.spawn.cx] = 1;
  for (let i = 0; i < fila.length; i++) for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const x = fila[i][0] + a, z = fila[i][1] + b;
    if (inMap(x, z) && !visto[z * N + x] && w.canStep(...fila[i], x, z)) { visto[z * N + x] = 1; fila.push([x, z]); }
  }
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (w.h(x, z)) {
    terra++;
    if (!w.blocked(x, z) && !visto[z * N + x]) ilhado++;
    if (w.h(x, z) === 1 && isGrass(w.kind(x, z)) && w.canPlace(x, z)) plana++;
  }
  must(terra >= 2000, `só ${terra} blocos de terra`);
  must(ilhado === 0, `${ilhado} blocos não se alcançam a pé`);
  must(plana >= 700, `só ${plana} blocos planos de grama livre para a cidade`);
  must(w.path(w.spawn.cx, w.spawn.cz, door.cx, door.cz), 'da praia não se chega à prefeitura');
  const n = (t) => w.objects.filter(t).length;
  must(n((o) => ['tree', 'pine', 'palm'].includes(o.type)) === 40 && n((o) => o.type === 'rock') === 12 && n((o) => o.type.startsWith('entulho_')) === 10, 'a conta de árvores, pedras ou entulho mudou (08, seção 1)');
  const c = jogo();
  for (const id in LOTES) must(LOTES[id].type === 'fountain' || c.obra.sugere(id), `${id}: nenhum lugar no mapa do começo`);
}

async function rapido({ must, linha }) {
  const c = jogo(), r = await joga(c);
  for (const f of r.falhas) must(false, f);
  must(r.feitas === MISSOES.length, `o robô fez ${r.feitas} de ${MISSOES.length} missões`);
  must(c.historia.abriu('placa'), 'a plaquinha devia ter destrancado');
  linha?.(`${r.feitas} missões em ${r.dia} dias`);
}
async function honesto({ must, should, linha }) {
  const c = jogo(), r = await joga(c, { honesto: true, dias: 30 });
  for (const f of r.falhas) must(false, f);
  if (r.marcos.porto) {
    should(r.marcos.porto.min <= 50, `porto só aos ${r.marcos.porto.min} minutos (a meta do 08 é até 50)`);
    should(r.marcos.porto.dia <= 4, `porto só no dia ${r.marcos.porto.dia}`);
  }
  linha?.(r.linhas.join(' | '));
}

/** Gerador com semente, para as arrumações se repetirem. */
const sorte = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Uma pessoa que muda a ilha antes e durante a história: cava, sobe, planta, cerca e recolhe o chafariz. */
export async function arrumacoes({ must }, so = null) {
  const { random } = Math;
  try { for (let s = 1; s <= 10; s++) {
    if (so && s !== so.s) continue;
    Math.random = sorte(s * 104729); // o que o mar traz de manhã também se repete: quem falha hoje falha amanhã
    const c = jogo(), rnd = sorte(s * 7919), { world: w } = c;
    const mexe = () => {
      for (let i = 0; i < 60; i++) {
        const x = 2 + Math.floor(rnd() * (N - 4)), z = 2 + Math.floor(rnd() * (N - 4)), op = ['raise', 'lower', 'floor', 'raise'][Math.floor(rnd() * 4)];
        const o = w.objectAt(x, z), p = w.building('townhall').door;
        if (!o && w.canEdit(op, x, z, [], 2).ok && !(op === 'raise' && w.h(x, z) > 1)) {
          w.edit(op, x, z, [], 2);
          if (w.buildings.some((b) => b.def.acao && !w.path(p.cx, p.cz, b.door.cx, b.door.cz))) w.edit(op === 'lower' ? 'raise' : 'lower', x, z); // ninguém se tranca de propósito
        } else if (w.canPlace(x, z) && rnd() < 0.3) w.add({ type: rnd() < 0.5 ? 'fence' : 'bush', cx: x, cz: z, rot: 0 });
      }
    };
    mexe();
    const r = await joga(c, { antes: (id) => { if (['terreno', 'casa', 'flora', 'olivia'].includes(id)) mexe(); } });
    so?.fim(c, r);
    for (const f of r.falhas) must(false, `arrumação ${s}: ${f}`);
    must(r.feitas === MISSOES.length, `arrumação ${s}: parou em ${r.feitas} missões`);
  } } finally { Math.random = random; }
}

/** Fechar e abrir o jogo em cada missão não perde nada. */
async function recarrega({ must }) {
  for (const id of ['bancada', 'prefeitura', 'terreno', 'chafariz', 'porto', 'flora', 'nino', 'celeiro']) {
    const store = loja(), a = jogo({ store });
    const r = await joga(a, { ate: id });
    must(!r.falhas.length, `${id}: ${r.falhas[0]}`);
    a.save.saveNow();
    const antes = JSON.parse(store.getItem(VAGAS.historia.chave)), state = loadState(store, 'historia');
    if (!must(state, `${id}: o save não abriu`)) continue;
    const emOrdem = (v) => JSON.stringify(v, (_, o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))) : o)); // a ordem dos campos não importa
    must(emOrdem(state.historia) === emOrdem(antes.historia), `${id}: a história mudou ao recarregar`);
    must(JSON.stringify(state.inv) === JSON.stringify(antes.inv), `${id}: a mochila mudou ao recarregar`);
    const limpa = (l) => JSON.stringify(l.map((o) => [o.type, o.cx, o.cz, o.rot, o.obra, o.dono, o.corte, o.planta, o.noites, o.watered]).sort());
    must(limpa(state.world.objects) === limpa(antes.world.objects), `${id}: algum objeto mudou ao recarregar`);
    must(state.world.heights === antes.world.heights && state.world.kinds === antes.world.kinds, `${id}: o chão mudou ao recarregar`);
    const b = jogo({ state, store }), r2 = await joga(b, { ate: 'olivia' });
    must(!r2.falhas.length, `depois de recarregar em ${id}: ${r2.falhas[0]}`);
  }
}

/** Cada tipo novo de objeto vai para o save e volta igual. */
function objetos({ must }) {
  const w = createWorld(MAPA_HISTORIA, null), chao = [];
  for (let z = 2; z < N - 2; z += 3) for (let x = 2; x < N - 2; x += 3) if ([0, 1].every((i) => [0, 1].every((j) => w.canPlace(x + i, z + j) && w.h(x + i, z + j) === 1))) chao.push([x, z]);
  const novos = [...Object.keys(CATA).map((type) => ({ type })), { type: 'bancada' }, { type: 'cama_folhas' }, { type: 'cama_folhas', rot: 1 }, { type: 'tree', stage: 2, fruit: 0, corte: 3 }, { type: 'pine', corte: 4 }, { type: 'rock', corte: 4 }];
  for (const o of novos) {
    const [cx, cz] = chao.shift(), p = w.add({ rot: 0, ...o, cx, cz });
    must(p && cellsOf(p).every(([x, z]) => w.objectAt(x, z) === p), `${o.type}: não entrou no mundo`);
  }
  const [hx, hz] = chao.shift();
  w.edit('floor', hx, hz, [], 0);
  w.edit('till', hx, hz);
  must(w.kind(hx, hz) === ARADA && w.add({ type: 'horta', planta: 'tomate', noites: 2, watered: true, day: 3, cx: hx, cz: hz, rot: 0 }), 'a horta não entrou no mundo');
  must(!w.add({ type: 'horta', planta: 'inventada', noites: 0, cx: chao[0][0], cz: chao[0][1], rot: 0 }), 'planta que não existe devia ser recusada');
  const ida = w.serialize(), volta = createWorld(MAPA_HISTORIA, JSON.parse(JSON.stringify(ida))).serialize();
  const chave = (s) => JSON.stringify([s.heights, s.kinds, s.objects.map((o) => JSON.stringify(o, Object.keys(o).sort())).sort()]);
  must(chave(ida) === chave(volta), 'o mundo não voltou igual do save');
}

/** Duas ilhas, um arquivo para cada, e nada se perde. */
async function vagas({ must }) {
  const store = loja();
  must(vagaAtiva(store) === 'vila', 'sem ponteiro, abre a vila');
  must(!defineAtiva('outra', store) && defineAtiva('historia', store) && vagaAtiva(store) === 'historia', 'o ponteiro não troca de ilha');
  const h = jogo({ store }), v = jogo({ vaga: 'vila', store });
  must(!v.historia.ativa && v.state.historia === undefined, 'a vila não pode ter história');
  await joga(h, { ate: 'terreno' });
  v.systems.addItem('shell', 9);
  h.save.saveNow();
  v.save.saveNow();
  must(resumo('vila', store).moedas === 30 && resumo('historia', store).feitas >= 4, 'resumo errado');
  const texto = {}, vagasTodas = ['vila', 'historia'];
  for (const vaga of vagasTodas) {
    const p = empacota(vaga, store), r = confere(p.texto);
    must(/^minha-ilha-dia-\d+\.json$/.test(p.nome) && r.ok && r.vaga === vaga, `${vaga}: o arquivo não volta`);
    texto[vaga] = p.texto;
  }
  for (let i = 0; i < 3; i++) for (const vaga of vagasTodas) {
    const r = confere(texto[vaga]);
    must(grava(vaga, r.state, store).ok && loadState(store, vaga), `${vaga}: não gravou`);
    const s = loadState(store, vaga), o = JSON.parse(texto[vaga]).state;
    must(JSON.stringify(s.inv) === JSON.stringify(o.inv) && s.day === o.day && JSON.stringify(s.historia) === JSON.stringify(o.historia), `${vaga}: voltou diferente na volta ${i + 1}`);
  }
  // arquivos estragados: nada muda
  const antes = JSON.stringify(store.data), bom = texto.historia, obj = () => JSON.parse(bom), ruim = (f) => { const p = obj(); f(p); return JSON.stringify(p); };
  const estragados = [
    '', 'oi', '[]', 'null', '{}', '42', '{"jogo":"ilha"}', bom.slice(0, -40), bom.slice(20), bom.replaceAll('"objects"', '"objetos"'), '<html></html>', 'x'.repeat(3.1e6),
    ruim((p) => { p.jogo = 'outro'; }), ruim((p) => { p.vaga = '__proto__'; }), ruim((p) => { p.state = null; }), ruim((p) => { p.state = []; }), ruim((p) => { p.state.world.heights = '9'; }),
    ruim((p) => { p.state.world.kinds = p.state.world.kinds.replace(/./g, 'z'); }), ruim((p) => { p.state.world.objects = []; }), ruim((p) => { delete p.state.historia; }), ruim((p) => { p.vaga = 'vila'; }),
  ];
  estragados.forEach((t, i) => { const r = confere(t); must(!r.ok && r.motivo === 'estragado', `arquivo estragado ${i + 1} passou`); });
  for (const f of [(p) => { p.formato = 2; }, (p) => { p.state.v = 99; }, (p) => { p.state.historia.v = 99; }]) must(confere(ruim(f)).motivo === 'novo', 'arquivo de versão mais nova devia avisar');
  must(JSON.stringify(store.data) === antes, 'conferir mexeu nas ilhas');
  // sem espaço: a de antes fica
  const cheia = loja({ ...store.data }), a = cheia.getItem(VAGAS.historia.chave);
  cheia.cheio = Object.values(cheia.data).join('').length;
  const grande = confere(bom).state;
  grande.stats = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`x${i}`, i]));
  must(!grava('historia', grande, cheia).ok && cheia.getItem(VAGAS.historia.chave) === a, 'sem espaço, a ilha de antes devia ficar');
  // apagar uma não toca na outra, e a que parou de salvar não grava por cima
  const s2 = loja({ ...store.data }), velho = jogo({ store: s2 });
  velho.save.stop();
  clearSave(s2, 'historia');
  velho.save.saveNow();
  must(!s2.getItem(VAGAS.historia.chave) && s2.getItem(VAGAS.vila.chave), 'apagar a história mexeu na vila, ou o jogo antigo gravou depois do stop()');
}

/** Gastar tudo, largar o lote ou perder a bancada nunca trava. */
async function naoTrava({ must }) {
  const c = jogo();
  await joga(c, { ate: 'chafariz' });
  const b = c.world.objects.find((o) => o.type === 'bancada');
  if (b) c.world.remove(b.id);
  for (const id in c.state.inv) delete c.state.inv[id];
  c.state.coins = 0;
  await c.passo(3);
  must(c.state.inv.bancada === 1, 'a bancada perdida devia voltar para a mochila');
  must(c.state.inv.lote_casa === 1 || c.world.building('house'), 'o terreno da casa sumiu de vez');
  c.systems.takeItem('bancada', 1);
  c.world.add({ type: 'bancada', cx: c.world.vaga(c.world.house.door.cx, c.world.house.door.cz, 3)[0], cz: c.world.vaga(c.world.house.door.cx, c.world.house.door.cz, 3)[1], rot: 0 });
  const r = await joga(c, { honesto: true, ate: 'porto', dias: c.state.day + 15 });
  must(!r.falhas.length && c.historia.feita('porto'), `sem nada na mochila, não chegou ao porto: ${r.falhas[0] ?? ''}`);
}

/** Terreno nenhum tranca uma porta: a barraca de pesca de frente para a porta de casa, a 1 bloco, prendia quem saía dela. */
async function trancas({ must }) {
  const c = jogo(), { world: w, obra } = c;
  await joga(c, { ate: 'prefeitura' });
  for (const o of [...w.objects]) if (!isBuilding(o.type)) w.remove(o.id); // campo limpo
  c.state.inv.lote_casa = 1;
  must(obra.por('lote_casa', { cx: 32, cz: 34 }, 0).ok, 'a casa não coube no campo ao sul');
  w.finish(w.building('house').obj.id);
  const casa = w.building('house').door, p = w.building('townhall').door;
  // a saída de casa fica só em frente: água dos dois lados
  const [fx, fz] = frontOf(w.building('house').obj);
  for (const l of [-3, -2, 2, 3]) for (const f of [0, 1, 2]) { const x = casa.cx + fx * f + fz * l, z = casa.cz + fz * f + fx * l, v = w.objectAt(x, z); if (v && !isBuilding(v.type)) w.remove(v.id); w.edit('lower', x, z); }
  must(w.path(p.cx, p.cz, casa.cx, casa.cz), 'o teste já começou trancado');
  let n = 0;
  for (let rot = 0; rot < 4; rot++) for (let z = -7; z <= 7; z++) for (let x = -7; x <= 7; x++) {
    const at = { cx: casa.cx + x, cz: casa.cz + z };
    if (!obra.canPor('lote_pesca', at, rot).ok) continue;
    c.state.inv.lote_pesca = 1;
    const r = obra.por('lote_pesca', at, rot);
    if (!r.ok) continue;
    n++;
    const d = w.building('stall_fish').door;
    must(w.path(p.cx, p.cz, casa.cx, casa.cz) && w.path(p.cx, p.cz, d.cx, d.cz), 'a barraca de pesca tranca a porta de casa e o jogo deixa');
    obra.recolher(r.obj);
  }
  must(n > 5, `só ${n} lugares para a barraca perto de casa`);
}

/** Tudo o que o código chama dos módulos novos existe, na história e na vila (interact.js chamou historia.daSocorro, que não havia). */
function chamadas({ must }) {
  const jogos = { historia: jogo(), vila: jogo({ vaga: 'vila' }) }, src = path.join(AQUI, '../src');
  for (const f of fs.readdirSync(src).filter((n) => n.endsWith('.js'))) {
    const t = fs.readFileSync(path.join(src, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '');
    for (const [, mod, nome] of t.matchAll(/(?<![\w$.'"/]|state\.|raw\.)(?:ctx\.)?(historia|obra|oficina|horta)\.(\w+)\(/g)) {
      for (const v in jogos) must(nome in jogos[v][mod], `${f}: ${mod}.${nome}() não existe (${v})`);
    }
  }
}

export const SECOES = [
  ['história: chamadas', chamadas], ['história: portas', trancas],
  ['história: dados', dados], ['história: mapa', mapa], ['história: objetos', objetos], ['história: robô rápido', rapido], ['história: robô honesto', honesto],
  ['história: arrumações', arrumacoes], ['história: recarregar', recarrega], ['história: não trava', naoTrava], ['história: duas ilhas', vagas],
];
void isBuilding, doorOf, stripOf;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const so = (process.argv[2] ?? '').split(',').filter(Boolean);
  let erros = 0, avisos = 0;
  for (const [nome, fn] of SECOES) {
    if (so.length && !so.some((s) => nome.includes(s))) continue;
    const t = Date.now(), vistos = new Set();
    const diz = (nivel) => (ok, msg) => { if (!ok && !vistos.has(msg)) { vistos.add(msg); nivel === 'ERRO' ? erros++ : avisos++; console.log(`${nivel} [${nome}] ${msg}`); } return !!ok; };
    try { await fn({ must: diz('ERRO'), should: diz('AVISO'), linha: (s) => console.log(`  ${s}`) }); } catch (e) { erros++; console.log(`ERRO [${nome}] exceção: ${e.stack.split('\n').slice(0, 5).join(' | ')}`); }
    console.log(`- ${nome} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  }
  console.log(`${erros} erro(s), ${avisos} aviso(s)`);
  process.exitCode = erros ? 1 : 0;
}
