// História da ilha: missões do prefeito, visitantes que chegam de barquinho, receitas da bancada e obras. Só lógica, sem THREE.
// state.historia (null = vila pronta, saves até a 0.9) = { m: { [missão]: 1 pedida | 2 feita }, chegou: { [vizinho]: minuto }, viagem: vizinho|null, prox: minuto|null }
import { BARCO, LOTES, MISSOES, OBRAS, RECEITAS } from './data/historia.js';
import { ITEMS } from './data/items.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.hasOwn(o, k);
const MISSAO = new Map(MISSOES.map((m) => [m.id, m]));
const DE_FORA = new Set(MISSOES.filter((m) => m.chega).map((m) => m.npc));

export const novaHistoria = () => ({ m: {}, chegou: {}, viagem: null, prox: null });
/** Confere o que veio do save; null se este save não tem história. */
export function validHistoria(raw) {
  if (!isObj(raw)) return null;
  const s = novaHistoria();
  if (isObj(raw.m)) for (const id of MISSAO.keys()) if (raw.m[id] === 1 || raw.m[id] === 2) s.m[id] = raw.m[id];
  if (isObj(raw.chegou)) for (const id of DE_FORA) if (Number.isFinite(raw.chegou[id])) s.chegou[id] = raw.chegou[id];
  if (DE_FORA.has(raw.viagem) && !own(s.chegou, raw.viagem)) s.viagem = raw.viagem;
  if (Number.isFinite(raw.prox)) s.prox = raw.prox;
  return s;
}

export function createHistoria(ctx) {
  const { state, events, world } = ctx;
  const h = state.historia, ativa = !!h;
  const agora = () => state.day * 1440 + state.minutes;
  const feita = (id) => !ativa || h.m[id] === 2;
  const pedida = (id) => ativa && h.m[id] === 1;
  const liberada = (m) => m.depois.every(feita);
  const tem = (id) => (own(state.inv, id) ? state.inv[id] : 0);
  const temFerramenta = (id) => id === 'hand' || state.tem?.[id] === true;
  const obraDe = (meta) => world.buildings.find(({ obj }) => obj.type === meta.constroi && (!meta.dono || obj.dono === meta.dono))?.obj ?? null;

  /** O que falta para a meta: [{ id, tem, precisa }] (vazio quando não é de contar). */
  function itensDe(m) {
    const { junta, ferramentas, constroi } = m.meta;
    if (junta) return Object.keys(junta).map((id) => ({ id, tem: Math.min(tem(id), junta[id]), precisa: junta[id] }));
    if (ferramentas) return ferramentas.map((id) => ({ id, tem: temFerramenta(id) ? 1 : 0, precisa: 1 }));
    if (constroi) { const o = obraDe(m.meta); return o?.obra ? falta(o) : []; }
    return [];
  }
  function cumprida(m) {
    const { junta, ferramentas, constroi, tem: tipo } = m.meta;
    if (junta || ferramentas) return itensDe(m).every((i) => i.tem >= i.precisa);
    if (constroi) { const o = obraDe(m.meta); return !!o && !o.obra; }
    return world.objects.some((o) => o.type === tipo);
  }

  // ---------- missões ----------
  /** Quem está na ilha: 'longe' | 'barco' (vindo) | 'espera' (chegou, sem lugar próprio) | 'mora'. */
  function fase(npc) {
    if (!ativa) return 'mora';
    const m = MISSOES.find((o) => o.npc === npc && o.chega);
    if (!m) return npc !== 'capivara' || feita('prefeitura') ? 'mora' : 'espera'; // o prefeito espera ao ar livre até ter prefeitura
    if (feita(m.id)) return 'mora';
    if (own(h.chegou, npc)) return 'espera';
    return h.viagem === npc ? 'barco' : 'longe';
  }
  const naIlha = (npc) => ['espera', 'mora'].includes(fase(npc));
  /** Missão que este vizinho tem agora: { m, nova } (nova = ainda vai pedir), ou null. */
  function missaoDe(npc) {
    if (!ativa || !naIlha(npc)) return null;
    const andando = MISSOES.find((m) => m.npc === npc && pedida(m.id));
    if (andando) return { m: andando, nova: false };
    const nova = MISSOES.find((m) => m.npc === npc && !h.m[m.id] && liberada(m));
    return nova ? { m: nova, nova: true } : null;
  }
  /** O jogador ouviu o pedido até o fim: a missão começa e o que ela dá vai para a mochila. */
  function aceitar(id) {
    const m = MISSAO.get(id);
    if (!m || !ativa || h.m[id] || !liberada(m)) return false;
    h.m[id] = 1;
    for (const item in m.da) ctx.systems.addItem(item, m.da[item]);
    events.emit('historia', { id, fase: 'pedida' });
    confere();
    return true;
  }
  /** Fecha as missões cujas metas já se cumpriram. */
  function confere() {
    if (!ativa) return;
    for (const m of MISSOES) {
      if (!pedida(m.id) || !cumprida(m)) continue;
      h.m[m.id] = 2;
      if (m.id === 'casa') mobilia();
      if (m.id === 'porto') h.prox = agora() + BARCO.primeiro;
      else if (m.chega) h.prox = Math.min(h.prox ?? Infinity, agora() + BARCO.depoisDaObra);
      events.emit('historia', { id: m.id, fase: 'feita', texto: m.fim });
    }
    ctx.save?.mark();
  }
  /** Caixa de correio, lojinha e placa de edição nascem ao lado da casa nova. */
  function mobilia() {
    const casa = world.building('house');
    if (!casa) return;
    for (const type of ['mailbox', 'sellbox', 'placa_ilha']) {
      if (world.objects.some((o) => o.type === type)) continue;
      const c = world.vaga(casa.door.cx, casa.door.cz, 1.5);
      if (c) world.add({ type, cx: c[0], cz: c[1], rot: 0 });
    }
  }
  /** Para a interface, na ordem da história: [{ id, npc, titulo, dica, nova, itens }]. nova = falta ir conversar com `npc`. */
  function missoes() {
    if (!ativa) return [];
    return MISSOES.filter((m) => h.m[m.id] !== 2 && (pedida(m.id) || (liberada(m) && naIlha(m.npc) && missaoDe(m.npc)?.m === m)))
      .map((m) => ({ id: m.id, npc: m.npc, titulo: m.titulo, dica: m.dica, nova: !pedida(m.id), itens: pedida(m.id) ? itensDe(m) : [] }));
  }

  // ---------- receitas ----------
  /** [{ id, pede: [{id,tem,precisa}], da, mao, ferramenta, jaTem, pode }] já liberadas. */
  const receitas = () => RECEITAS.filter((r) => !r.depois || feita(r.depois)).map((r) => {
    const pede = Object.keys(r.pede).map((id) => ({ id, tem: tem(id), precisa: r.pede[id] })), jaTem = !!r.ferramenta && temFerramenta(r.id);
    return { id: r.id, pede, da: r.da ?? 1, mao: !!r.mao, ferramenta: !!r.ferramenta, jaTem, pode: !jaTem && pede.every((i) => i.tem >= i.precisa) };
  });
  /** Faz a receita; { ok, reason }. Ferramenta entra no cinto e já vai para a mão. */
  function fazer(id) {
    const r = receitas().find((o) => o.id === id);
    if (!r) return { ok: false, reason: 'Você ainda não sabe fazer isso.' };
    if (r.jaTem) return { ok: false, reason: 'Você já tem uma.' };
    if (!r.pode) return { ok: false, reason: 'Falta material.' };
    for (const { id: item, precisa } of r.pede) ctx.systems.takeItem(item, precisa);
    if (r.ferramenta) (state.tem ??= {})[id] = true;
    else ctx.systems.addItem(id, r.da);
    events.emit('fazer', { id, ferramenta: r.ferramenta });
    confere();
    return { ok: true, reason: '' };
  }

  // ---------- obras ----------
  /** Material que a obra ainda pede: [{ id, tem (já entregue), precisa, bolsa (com o jogador) }]. */
  const falta = (obj) => Object.entries(OBRAS[obj.type] ?? {}).map(([id, precisa]) => ({ id, tem: Math.min(precisa, Math.trunc(obj.obra?.[id]) || 0), precisa, bolsa: tem(id) }));
  /** Põe o terreno do item no chão. at = { cx, cz } do canto (data/buildings.js `lotAhead`). { ok, reason, obj }. */
  function canPorLote(item, at, rot, dentro = () => false) {
    const lote = own(LOTES, item) ? LOTES[item] : null;
    if (!lote || !(tem(item) > 0)) return { ok: false, reason: 'Você não tem este terreno.', saem: [] };
    const r = world.fits({ type: lote.type, rot }, at.cx, at.cz, rot);
    if (r.ok && dentro(lote.type, at, rot)) return { ok: false, reason: 'Tem alguém aí.', saem: [] };
    if (r.ok && r.saem.some((o) => ['mailbox', 'sellbox', 'placa_ilha', 'bancada'].includes(o.type))) return { ok: false, reason: 'Tem algo importante no caminho.', saem: [] };
    return r;
  }
  function porLote(item, at, rot, dentro) {
    const r = canPorLote(item, at, rot, dentro);
    if (!r.ok) return r;
    const { type, dono } = LOTES[item], obj = { type, rot, obra: {}, ...(dono ? { dono } : {}) };
    const s = world.settle(obj, at.cx, at.cz, rot);
    if (!s.ok) return s;
    ctx.systems.takeItem(item, 1);
    for (const o of s.saiu) ctx.systems.guarda(o); // planta e enfeite que estavam ali voltam para a mochila
    events.emit('obra', { obj, fase: 'terreno' });
    ctx.save?.mark();
    return { ok: true, reason: '', obj };
  }
  /** Entrega o que o jogador tem para a obra. { ok, reason, deu: { item: n }, pronta }. */
  function entregarObra(obj) {
    if (!obj?.obra) return { ok: false, reason: 'Aqui não tem obra.', deu: {}, pronta: false };
    const m = MISSOES.find((o) => o.meta.constroi === obj.type && (!o.meta.dono || o.meta.dono === obj.dono));
    if (ativa && m && !h.m[m.id]) return { ok: false, reason: 'Converse com o Prefeito Barnabé primeiro.', deu: {}, pronta: false };
    const deu = {};
    for (const { id, tem: ja, precisa } of falta(obj)) {
      const n = Math.min(precisa - ja, tem(id));
      if (n > 0 && ctx.systems.takeItem(id, n)) { obj.obra[id] = ja + n; deu[id] = n; }
    }
    const pronta = falta(obj).every((i) => i.tem >= i.precisa);
    if (!pronta && !Object.keys(deu).length) return { ok: false, reason: 'Você não tem o material que falta.', deu, pronta };
    if (pronta) world.finish(obj.id);
    else world.change(obj);
    events.emit('obra', { obj, fase: pronta ? 'pronta' : 'material', deu });
    confere();
    return { ok: true, reason: '', deu, pronta };
  }
  /** Tira do chão um terreno que ainda não recebeu nada e devolve o item. */
  function recolher(obj) {
    if (!obj?.obra || falta(obj).some((i) => i.tem > 0)) return false;
    const item = Object.keys(LOTES).find((id) => LOTES[id].type === obj.type && LOTES[id].dono === obj.dono);
    if (!item || !world.unplot(obj.id)) return false;
    ctx.systems.addItem(item, 1);
    return true;
  }

  // ---------- barquinho ----------
  /** Próximo a embarcar: missão de fora já liberada e ainda não pedida, na ordem da história. */
  const proximo = () => MISSOES.find((m) => m.chega && !h.m[m.id] && !own(h.chegou, m.npc) && liberada(m))?.npc ?? null;
  const esperando = () => MISSOES.filter((m) => m.chega && own(h.chegou, m.npc) && h.m[m.id] !== 2).length;
  let olha = 0;
  function update(dt) {
    if (!ativa || (olha -= dt) > 0) return;
    olha = 0.5;
    if (!feita('porto') || h.viagem) return;
    if (h.prox === null) h.prox = agora() + BARCO.primeiro;
    if (agora() < h.prox || esperando() >= BARCO.juntos || !world.building('porto')) return;
    const npc = proximo();
    if (!npc) return;
    h.viagem = npc;
    events.emit('barco', { npc }); // barco.js traz o barquinho e chama desembarca(npc)
  }
  /** O barquinho encostou: o visitante está na ilha. */
  function desembarca(npc) {
    if (!ativa || h.viagem !== npc) return false;
    h.viagem = null;
    h.chegou[npc] = agora();
    h.prox = agora() + BARCO.espera;
    events.emit('chegada', { npc });
    ctx.save?.mark();
    return true;
  }

  let sujo = true;
  if (ativa) for (const e of ['object:add', 'object:change', 'item']) events.on(e, () => { sujo = true; });
  return {
    ativa, feita, pedida, fase, naIlha, missaoDe, aceitar, confere, missoes, receitas, fazer, temFerramenta,
    falta, canPorLote, porLote, entregarObra, recolher, desembarca,
    get viagem() { return h?.viagem ?? null; },
    update(dt) { if (sujo) { sujo = false; confere(); } update(dt); },
  };
}
export { LOTES, OBRAS, MISSOES };
