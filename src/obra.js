// Terreno → obra → construção pronta (contrato 1.0, seções 6 a 8). Lógica pura, sem THREE nem DOM.
// Materiais: OBRAS (data/receitas.js). Frases: AVISOS (data/falas-historia.js). O que cabe no chão é de world.js (fits, settle, finish, unplot).
import { N, isGrass } from './core.js';
import { BUILDINGS, doorOf, frontOf, isBuilding, lotOf, stripOf } from './data/buildings.js';
import { AVISOS } from './data/falas-historia.js';
import { ITEMS } from './data/items.js';
import { seedOf } from './systems.js';
import { CATA, DE_ONDE, LOTES, obraDe } from './data/receitas.js';

const ARVORES = new Set(['tree', 'pine', 'palm']);
const FIXOS = new Set(['mailbox', 'sellbox', 'placa_ilha', 'bancada', 'cama_folhas', 'horta']);
/** O que sai do caminho do terreno e o que volta para a mochila (flor, muda, arbusto, concha, enfeite, achado do chão); null = não sai. */
function devolve(o) {
  if (FIXOS.has(o.type) || isBuilding(o.type) || o.type === 'rock' || o.corte !== undefined) return null;
  if (ARVORES.has(o.type) && (o.stage ?? 2) === 2) return null;
  if (CATA[o.type]) return CATA[o.type].da;
  if (o.type.startsWith('flower_') && o.stage !== 0) return { flower: 1 };
  const id = ITEMS[o.type]?.coloca || ITEMS[o.type]?.colocaHistoria || o.type === 'shell' ? o.type : seedOf(o);
  return ITEMS[id] ? { [id]: 1 } : null;
}
const LADOS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const TRANCA = 'Assim uma porta ficaria sem caminho. Um pouquinho mais para lá?', SEM_CAMINHO = 'Falta um caminho a pé até esta porta.';
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
/** 'Construa a casa do Zeca' → 'Casa do Zeca'. */
const nomeDoLote = (l) => maiuscula(l.aviso.replace(/^Construa (a |o )?/, ''));

export function createObra(ctx) {
  const { world, state, events } = ctx;
  const ativa = !!state.historia;
  const tenho = (id) => Math.max(0, Math.trunc(state.inv[id] ?? 0));
  const loteDe = (o) => Object.keys(LOTES).find((id) => LOTES[id].type === o?.type && LOTES[id].dono === o.dono) ?? null;
  const gastou = (obj) => Object.values(obj.obra ?? {}).some((n) => n > 0);

  function nome(obj) {
    const id = obj?.dono ? loteDe(obj) : null;
    return id ? nomeDoLote(LOTES[id]) : BUILDINGS[obj?.type]?.nome ?? '';
  }
  /** Todos os materiais da obra, na ordem dos dados: { id, tem (já entregue), precisa, bolsa (na mochila) }. */
  function falta(obj) {
    if (!obj?.obra) return [];
    return Object.entries(obraDe(obj.type, obj.dono) ?? {}).map(([id, precisa]) => ({ id, tem: Math.min(precisa, obj.obra[id] ?? 0), precisa, bolsa: tenho(id) }));
  }
  /** Média de cada material: a obra cresce com qualquer coisa que se entregue. */
  function progresso(obj) {
    if (!obj?.obra) return 1;
    const l = falta(obj);
    return l.length ? l.reduce((s, m) => s + m.tem / m.precisa, 0) / l.length : 0;
  }

  // ---------- pôr o terreno ----------
  const nao = (reason) => ({ ok: false, reason, saem: [] });
  const cantoDe = (at) => (Array.isArray(at) ? { cx: at[0], cz: at[1] } : { cx: at?.cx, cz: at?.cz });
  const temPorta = (o) => !!BUILDINGS[o.type].acao || o.type === 'celeiro';
  const celula = ({ cx, cz }) => cz * N + cx;
  /**
   * A pé, da porta da prefeitura, chega-se a quais destas portas (índices de célula)? Devolve as que ficaram de fora.
   * cheias: células do terreno novo; livres: as que ele esvazia. Para assim que acha todas.
   */
  function semCaminho(portas, cheias = null, livres = null) {
    const faltam = new Set(portas), vista = new Uint8Array(N * N), inicio = celula(world.house.door), fila = [];
    const passa = (k, cx, cz) => !cheias?.has(k) && world.h(cx, cz) > 0 && (livres?.has(k) || !world.blocked(cx, cz));
    if (passa(inicio, inicio % N, Math.floor(inicio / N))) { fila.push(inicio); vista[inicio] = 1; faltam.delete(inicio); }
    for (let i = 0; i < fila.length && faltam.size; i++) {
      const cx = fila[i] % N, cz = (fila[i] - cx) / N, h = world.h(cx, cz);
      for (const [dx, dz] of LADOS) {
        const x = cx + dx, z = cz + dz, k = z * N + x;
        if (x < 0 || z < 0 || x >= N || z >= N || vista[k] || !passa(k, x, z) || Math.abs(world.h(x, z) - h) > 1) continue;
        vista[k] = 1;
        faltam.delete(k);
        fila.push(k);
      }
    }
    return faltam;
  }
  /** Motivo para não pôr este terreno: a porta dele, ou uma que hoje se alcança, ficaria sem caminho a pé. null = tudo bem. */
  function tranca(o, lote, saem) {
    const outras = world.buildings.filter((b) => temPorta(b.obj)).map((b) => celula(b.door)), minha = temPorta(o) ? celula(doorOf(o)) : -1;
    const fora = semCaminho(minha < 0 ? outras : [...outras, minha], new Set(lote.map(([x, z]) => z * N + x)), new Set(saem.map(celula)));
    if (!fora.size) return null;
    const semMinha = fora.delete(minha);
    const antes = semCaminho(fora); // porta que já estava sem caminho não é culpa deste terreno
    return [...fora].some((k) => !antes.has(k)) ? TRANCA : semMinha ? SEM_CAMINHO : null;
  }
  /**
   * O terreno (item `lote_*`) cabe com o canto noroeste em `at` ({cx,cz}, ver lotAhead), virado para `rot`?
   * occupied: [[cx,cz]] de quem está em pé por ali. saem: o que voltariam para a mochila.
   */
  function canPor(item, at, rot = 0, occupied = []) {
    const l = ativa ? LOTES[item] : null;
    if (!l) return nao('');
    const o = { type: l.type, ...cantoDe(at), rot: ((rot % 4) + 4) % 4 };
    if (l.dono) o.dono = l.dono;
    if (!Number.isInteger(o.cx) || !Number.isInteger(o.cz)) return nao(AVISOS.terreno_borda);
    const lote = lotOf(o), frente = stripOf(o), todas = [...lote, ...frente];
    if (todas.some(([x, z]) => x < 1 || z < 1 || x >= N - 1 || z >= N - 1)) return nao(AVISOS.terreno_borda);
    if (todas.some(([x, z]) => isBuilding(world.objectAt(x, z)?.type) || world.isBridge(x, z))) return nao(AVISOS.terreno_dono);
    if (todas.some(([x, z]) => world.h(x, z) === 0)) return nao(AVISOS.terreno_agua);
    if (o.type === 'celeiro') { // não tem calçada guardada, mas os bichos saem pela porta
      const { cx, cz } = doorOf(o);
      if (!world.h(cx, cz)) return nao(AVISOS.terreno_agua);
      if (isBuilding(world.objectAt(cx, cz)?.type)) return nao(AVISOS.terreno_dono);
      if (Math.abs(world.h(cx, cz) - world.h(o.cx, o.cz)) > 1) return nao(AVISOS.terreno_degrau);
    }
    const portas = world.buildings.flatMap((b) => stripOf(b.obj));
    if (lote.some(([x, z]) => portas.some(([a, c]) => a === x && c === z))) return nao(AVISOS.terreno_porta);
    const saem = [];
    for (const [x, z] of todas) {
      const c = world.objectAt(x, z);
      if (!c || saem.includes(c)) continue;
      if (!devolve(c)) return nao(ARVORES.has(c.type) ? AVISOS.terreno_arvore : c.type === 'rock' ? AVISOS.terreno_pedra : AVISOS.terreno_dono);
      saem.push(c);
    }
    if (occupied.some(([x, z]) => lote.some(([a, c]) => a === x && c === z))) return nao(AVISOS.terreno_gente);
    const alturas = todas.map(([x, z]) => world.h(x, z));
    if (Math.max(...alturas) !== Math.min(...alturas)) return nao(AVISOS.terreno_degrau);
    const r = world.fits(o, o.cx, o.cz, o.rot);
    if (!r.ok) return nao(l.type === 'porto' ? AVISOS.porto_costas : r.reason);
    const presa = tranca(o, lote, saem);
    return presa ? nao(presa) : { ok: true, reason: '', saem };
  }

  /** Finca as estacas: gasta o item e põe a obra no mundo. */
  function por(item, at, rot = 0, occupied = []) {
    const r = canPor(item, at, rot, occupied);
    if (!r.ok) return { ok: false, reason: r.reason, obj: null };
    if (!tenho(item) || !ctx.systems.takeItem(item, 1)) return { ok: false, reason: '', obj: null };
    const { type, dono } = LOTES[item], { cx, cz } = cantoDe(at), obj = { type, ...(dono && { dono }), obra: {} };
    for (const o of r.saem) {
      world.remove(o.id);
      for (const [id, n] of Object.entries(devolve(o))) ctx.systems.addItem(id, n);
    }
    const s = world.settle(obj, cx, cz, rot);
    if (!s.ok) { // não deve acontecer: canPor já conferiu
      ctx.systems.addItem(item, 1);
      return { ok: false, reason: s.reason, obj: null };
    }
    events.emit('obra', { obj, fase: 'terreno', deu: {} });
    return { ok: true, reason: '', obj };
  }

  // ---------- entregar e recolher ----------
  const resta = (obj) => falta(obj).filter((m) => m.tem < m.precisa);
  /** '6 tábuas', '1 vidrinho do mar'. */
  const quantos = (id, n) => `${n} ${ITEMS[id].nome.toLowerCase().replace(/^\S+/, (p) => (n > 1 ? `${p}s` : p))}`;
  function frase(obj) {
    const l = resta(obj);
    return AVISOS.falta.replace('{falta}', l.map((m) => quantos(m.id, m.precisa - m.tem)).join(', ')).replace('{deOnde}', DE_ONDE[l[0].id] ?? '').trim();
  }
  /** Entrega tudo o que a mochila tem e a obra pede. A última entrega deixa a construção pronta na hora. */
  function entregar(obj) {
    const nada = (reason) => ({ ok: false, reason, deu: {}, pronta: false });
    if (!ativa || !obj?.obra || world.find(obj.id) !== obj || !obraDe(obj.type, obj.dono)) return nada('');
    const deu = {};
    for (const { id, tem, precisa, bolsa } of falta(obj)) {
      const n = Math.min(bolsa, precisa - tem);
      if (n <= 0 || !ctx.systems.takeItem(id, n)) continue;
      obj.obra[id] = tem + n;
      deu[id] = n;
    }
    const pronta = !resta(obj).length;
    if (!Object.keys(deu).length && !pronta) return nada(frase(obj));
    if (pronta) world.finish(obj.id);
    else world.change(obj);
    events.emit('obra', { obj, fase: 'material', deu });
    if (pronta) events.emit('obra', { obj, fase: 'pronta', deu });
    return { ok: true, reason: '', deu, pronta };
  }
  /** Tira o terreno do chão enquanto ninguém entregou nada; ele volta para a mochila. O chafariz antigo só sai depois do pedido do prefeito. */
  function recolher(obj) {
    const item = ativa && obj?.obra && world.find(obj.id) === obj && !gastou(obj) ? loteDe(obj) : null;
    if (!item || (obj.type === 'fountain' && !(ctx.historia?.aberta('chafariz') ?? true))) return false;
    if (!world.unplot(obj.id)) return false;
    ctx.systems.addItem(item, 1);
    events.emit('obra', { obj, fase: 'recolhida', deu: {} });
    return true;
  }

  // ---------- sugestão ----------
  /** Um bom lugar para este terreno: { cx, cz, rot } ou null. Perto da prefeitura (o porto, perto da chegada), com folga em volta e porta alcançável. */
  function sugere(item) {
    const l = ativa ? LOTES[item] : null, raiz = world.house;
    if (!l) return null;
    const porto = l.type === 'porto', perto = porto ? world.points.chegada : raiz.door, lista = [];
    for (let cz = 1; cz < N - 1; cz++) for (let cx = 1; cx < N - 1; cx++) {
      if (world.h(cx, cz)) lista.push([cx, cz, Math.hypot(cx + 2 - perto.cx, cz + 2 - perto.cz)]);
    }
    lista.sort((a, b) => a[2] - b[2]);
    for (const folga of [1, 0]) for (const [cx, cz] of lista) for (const rot of [0, 1, 3, 2]) {
      const at = { cx, cz };
      if (!canPor(item, at, rot).ok) continue;
      const o = { type: l.type, cx, cz, rot }, lote = lotOf(o);
      // folga: 1 célula de passagem em volta, para nada ficar fechado
      if (folga && !porto && !lote.every(([x, z]) => [-1, 0, 1].every((j) => [-1, 0, 1].every((i) => {
        const v = world.objectAt(x + i, z + j);
        return world.h(x + i, z + j) > 0 && !isBuilding(v?.type);
      })))) continue;
      if (folga && !porto && !lote.every(([x, z]) => isGrass(world.kind(x, z)))) continue; // a grama primeiro; praia e praça ficam livres
      const { cx: px, cz: pz } = doorOf(o), [fx, fz] = frontOf(o);
      if (world.path(raiz.door.cx, raiz.door.cz, px, pz) && !lote.some(([x, z]) => x === px + fx && z === pz + fz)) return { cx, cz, rot };
    }
    return null;
  }

  return { falta, progresso, nome, canPor, por, entregar, recolher, sugere };
}
