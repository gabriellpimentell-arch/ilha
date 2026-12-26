// História da ilha (1.0): missões, ferramentas, quem mora aqui e quem chega de barquinho. Lógica pura, sem THREE nem DOM.
// Contrato 1.0, seções 3, 5, 7 e 8; os dados ficam em data/historia.js. Na vila tudo é neutro. Dono: progressão.
//
// Os eventos só contam ou marcam que algo mudou. Quem fecha missão, premia, devolve item perdido e chama o barco é update(),
// entre um quadro e outro, ou o fim de uma conversa: nunca no meio de uma obra. Tudo o que decide mora em state.historia, então recarregar continua do mesmo ponto.
import { cellX, cellZ } from './core.js';
import { frontOf, lotOf } from './data/buildings.js';
import { campo, passa } from './progress.js';
import { PLANTAS, SOCORRO } from './data/horta.js';
import { BARCO, MISSOES, PLACA } from './data/historia.js';
import { AVISOS, FALAS, MOMENTOS, PENSA } from './data/falas-historia.js';
import { ITEMS } from './data/items.js';
import { NPCS } from './data/npcs.js';
import { DE_ONDE, LOTES, RECEITAS, obraDe } from './data/receitas.js';
import { CONFERE, olha } from './pedidos.js';

export const HISTORIA_V = 1;
const VILA = ['hand', 'shovel', 'can', 'net', 'rod', 'hoe'];           // as 6 de sempre
export const FERRAMENTAS = [...VILA, 'axe', 'pick'];                   // teclas 1 a 8, nesta ordem
const PREFEITO = 'capivara';
const VARRE = 1;       // s entre duas olhadas no mundo
const BARCO_MAX = 120; // s: se o barquinho não conseguir encostar, a pessoa desembarca assim mesmo
const PERTO = 16;      // blocos: mais longe que isso, o momento especial fica só no cartão
const EMPACOU = 180;   // s sem avançar nas primeiras missões até um pensamento ajudar

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const inteiro = (v, min, max, def) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : def);
const MISSAO = new Map(MISSOES.map((m) => [m.id, m]));
const alvoDe = (meta) => meta.alvo ?? meta.n ?? meta.leva?.n ?? 1;
const loteDe = (type, dono) => Object.keys(LOTES).find((id) => LOTES[id].type === type && LOTES[id].dono === dono) ?? null;
/** 'Vidrinho do mar' → 'Vidrinhos do mar'. */
const plural = (id) => ITEMS[id].nome.replace(/^\S+/, (p) => `${p}s`);

/** `vistos`: { [missão]: [ids] }, para as metas que pedem coisas diferentes (peixes mostrados, vizinhos presenteados). */
export const novaHistoria = () => ({
  v: HISTORIA_V, abriu: false, m: {}, metas: {}, vistos: {}, tem: {}, regador: 1, agua: 0, chegou: {}, viagem: null, prox: null, socorro: 0, abre: {},
});
/** Confere campo a campo o que veio do save; o que não servir volta ao padrão. Nunca devolve null. */
export function validHistoria(raw) {
  const s = novaHistoria();
  if (!isObj(raw)) return s;
  const gente = new Set(NPCS.map((n) => n.id));
  s.abriu = raw.abriu === true;
  for (const { id, metas } of MISSOES) {
    if (raw.m?.[id] === 1 || raw.m?.[id] === 2) s.m[id] = raw.m[id];
    if (Array.isArray(raw.metas?.[id])) s.metas[id] = metas.map((meta, i) => inteiro(raw.metas[id][i], 0, alvoDe(meta), 0));
    if (Array.isArray(raw.vistos?.[id])) s.vistos[id] = [...new Set(raw.vistos[id].filter((v) => typeof v === 'string' && (gente.has(v) || Object.hasOwn(ITEMS, v))))];
  }
  for (const id of FERRAMENTAS) if (id !== 'hand' && raw.tem?.[id] === true) s.tem[id] = true;
  s.regador = inteiro(raw.regador, 1, 2, 1);
  s.agua = inteiro(raw.agua, 0, 99, 0);
  if (isObj(raw.chegou)) for (const id of gente) if (Number.isFinite(raw.chegou[id])) s.chegou[id] = raw.chegou[id];
  for (const m of MISSOES) if (m.chega && s.m[m.id]) s.chegou[m.npc] ??= 0; // quem já pediu, já chegou
  if (gente.has(raw.viagem) && s.chegou[raw.viagem] === undefined) s.viagem = raw.viagem;
  if (Number.isFinite(raw.prox)) s.prox = raw.prox;
  s.socorro = inteiro(raw.socorro, 0, 1e6, 0);
  if (isObj(raw.abre)) for (const [k, v] of Object.entries(raw.abre)) if (v === true && /^[a-z_]+$/.test(k)) s.abre[k] = true;
  return s;
}

/** Na vila: tudo de pé, todo mundo em casa, as 6 ferramentas, nenhuma missão. */
const NEUTRA = () => ({
  ativa: false, parado: false, viagem: null, pronta: () => true, feita: () => true, aberta: () => false, abriu: () => true, liberou: () => true,
  fase: () => 'mora', naIlha: () => true, temFerramenta: (id) => VILA.includes(id), ferramentas: () => [...VILA], ganha: () => false,
  missaoDe: () => null, lembretes: () => [], abrir: () => false, leva: () => ({ ok: false, deu: {}, falta: [], pronta: false }), missoes: () => [], atual: () => null,
  pede: () => null, podeSocorro: () => false, socorro: () => false, placa: () => ({ n: PLACA.construcoes, total: PLACA.construcoes }), desembarca: () => false, update() {},
});

export function createHistoria(ctx) {
  const { state, world, events } = ctx, h = state.historia ?? null;
  if (!h) return NEUTRA();
  h.vistos ??= {};
  const agora = () => state.day * 1440 + state.minutes;
  const tenho = (id) => (Object.hasOwn(state.inv, id) ? Math.max(0, state.inv[id]) : 0);
  const naBandeja = (type, dono) => (state.bandeja ?? []).some((o) => o.type === type && o.dono === dono); // guardado no modo edição
  const mudou = (dados) => { events.emit('historia', dados); ctx.save?.mark(); };

  // ---------- perguntas simples ----------
  const obraEm = (type, dono) => world.buildingOf(type, dono)?.obj ?? null;
  /** De pé e sem obra? */
  function pronta(type, dono) {
    const o = obraEm(type, dono);
    return !!o && !o.obra;
  }
  const feita = (id) => h.m[id] === 2;
  const aberta = (id) => h.m[id] === 1;
  const temFerramenta = (id) => id === 'hand' || h.tem[id] === true;
  /** `depois` das receitas e `quando` dos objetivos: { missao, fase } ou { ferramenta }. */
  const liberou = (d) => !d || (d.ferramenta ? temFerramenta(d.ferramenta) : feita(d.missao) || (d.fase === 1 && aberta(d.missao)));
  const prontos = () => MISSOES.filter((m) => m.pedido && feita(m.id)).length;
  const podeAbrir = (m) => !h.m[m.id] && m.depois.every(feita) && prontos() >= (m.prontas ?? 0);

  /** 'longe' | 'barco' (a caminho) | 'espera' (chegou, ainda sem lugar) | 'mora'. */
  function fase(npc) {
    const m = MISSOES.find((o) => o.chega && o.npc === npc);
    if (!m) return 'mora';
    if (h.chegou[npc] === undefined) return h.viagem === npc ? 'barco' : 'longe';
    return feita(m.id) || pronta(m.metas[0].constroi, m.metas[0].dono) ? 'mora' : 'espera';
  }
  const naIlha = (npc) => ['espera', 'mora'].includes(fase(npc));

  function ganha(id, nivel) {
    if (!FERRAMENTAS.includes(id) || id === 'hand') return false;
    if (id === 'can' && nivel) h.regador = Math.max(h.regador, nivel);
    h.tem[id] = true;
    events.emit('ferramenta', { id });
    return true;
  }
  function abreChave(chave) {
    if (h.abre[chave]) return;
    h.abre[chave] = true;
    events.emit('abriu', { chave });
    if (chave === 'placa') ctx.ui?.toast?.(AVISOS.placa_abriu);
    if (chave === 'completa') momento = 'completa';
  }

  // ---------- metas ----------
  const valor = (m, i) => h.metas[m.id]?.[i] ?? 0;
  const cumpriu = (m, i) => valor(m, i) >= alvoDe(m.metas[i]);
  /** Anota o valor da meta. Chegou ao alvo, trava: cumprido vale para sempre. */
  function anota(m, i, v) {
    const n = Math.max(0, Math.min(alvoDe(m.metas[i]), v));
    if (cumpriu(m, i) || valor(m, i) === n) return;
    (h.metas[m.id] ??= m.metas.map(() => 0))[i] = n;
    sujo = true;
    if (aberta(m.id)) mudou({ id: m.id, fase: 'conta' });
  }
  const avisos = new Map(); // 'missão:meta' → { aviso, falta } da última olhada
  /** Metas que se leem do mundo. varre: pode fazer as contas mais demoradas. */
  function confereMeta(m, i, varre) {
    const meta = m.metas[i];
    if (cumpriu(m, i)) return;
    if (meta.constroi) { if (pronta(meta.constroi, meta.dono)) anota(m, i, 1); }
    else if (meta.poe) { const l = LOTES[meta.poe]; if (obraEm(l.type, l.dono)) anota(m, i, 1); }
    else if (meta.tem) anota(m, i, world.objects.filter((o) => o.type === meta.tem).length);
    else if (meta.confere && varre && CONFERE[meta.confere]) {
      const r = olha(ctx, meta);
      avisos.set(`${m.id}:${i}`, r);
      anota(m, i, r.valor);
    }
  }
  for (const evento of new Set(MISSOES.flatMap((m) => m.metas.map((o) => o.conta)).filter(Boolean))) {
    events.on(evento, (dados) => {
      if (ctx.editor?.ativo) return;
      for (const m of MISSOES) m.metas.forEach((meta, i) => {
        if (meta.conta !== evento || !(aberta(m.id) || (meta.sempre && !feita(m.id))) || !passa(meta.filtro, dados)) return;
        if (!meta.distinto) return anota(m, i, valor(m, i) + 1);
        const id = campo(dados, meta.distinto), lista = (h.vistos[m.id] ??= []);
        if (id == null || lista.includes(id)) return;
        lista.push(id);
        anota(m, i, lista.length);
      });
    });
  }

  // ---------- abrir e fechar missões ----------
  function comeca(m) {
    h.m[m.id] = 1;
    for (const id of m.daFerramentas ?? []) { // vai direto para a mão
      ganha(id);
      state.tool = id;
      state.hold = null;
    }
    for (const id in m.da) ctx.systems.addItem(id, m.da[id]);
    sujo = varrer = true;
    mudou({ id: m.id, fase: 'aberta' });
  }
  /** Conversou até o fim com quem a missão mandava procurar. */
  function ouviu(npc) {
    for (const m of MISSOES) if (aberta(m.id)) m.metas.forEach((meta, i) => { if (meta.fala === npc) anota(m, i, 1); });
    confere(false);
  }
  events.on('talk', ({ npc }) => ouviu(npc?.id));
  /** A pessoa aceitou o pedido: false se não for a hora. Em `acordar`, que já começa aberta, vale como a conversa inteira. */
  function abrir(id) {
    const m = MISSAO.get(id);
    if (!m) return false;
    if (id === 'acordar' && aberta(id)) { ouviu(PREFEITO); return true; }
    if (m.auto || !podeAbrir(m) || !naIlha(m.npc)) return false;
    comeca(m);
    return true;
  }
  function termina(m) {
    h.m[m.id] = 2; // marca antes: nenhum evento em cascata premia de novo
    delete h.vistos[m.id];
    const { coins, inv } = m.premio ?? {};
    if (coins) ctx.systems.addCoins(coins);
    for (const id in inv) ctx.systems.addItem(id, inv[id]);
    mobilia(m);
    for (const k of m.abre ?? []) abreChave(k);
    if (m.id === 'porto') marcaBarco(BARCO.primeiro);
    else if (m.chega || m.pedido) marcaBarco(BARCO.depoisDaObra);
    if (MISSOES.every((o) => feita(o.id))) abreChave('completa');
    if (MOMENTOS[m.id]) momento = m.id;
    mudou({ id: m.id, fase: 'feita', fala: FALAS[m.id]?.fim ?? '' });
  }
  /** O que a missão deixa ao lado da porta da construção; se já existe (ou está na bandeja), não repete. */
  function mobilia(m) {
    const casa = m.poe && world.buildingOf(m.metas[0].constroi, m.metas[0].dono);
    if (!casa) return;
    for (const type of m.poe) {
      if (naBandeja(type) || world.objects.some((o) => o.type === type)) continue;
      const c = world.vaga(casa.door.cx, casa.door.cz, 1.5);
      if (c) world.add({ type, cx: c[0], cz: c[1], rot: casa.obj.rot });
    }
  }
  /** Construções de vizinho já de pé, para a chave da plaquinha: { n, total }. */
  const placa = () => ({
    n: Math.min(PLACA.construcoes, MISSOES.filter((m) => (m.chega || m.pedido) && pronta(m.metas[0].constroi, m.metas[0].dono)).length), total: PLACA.construcoes,
  });

  /** Confere as metas das missões abertas, fecha as cumpridas e abre as que começam sozinhas, até nada mais mudar. */
  function confere(varre) {
    for (let andou = true; andou;) {
      andou = false;
      for (const m of MISSOES) {
        if (m.auto && podeAbrir(m)) comeca(m);
        if (!aberta(m.id)) continue;
        m.metas.forEach((_, i) => confereMeta(m, i, varre));
        if (!m.metas.every((_, i) => cumpriu(m, i))) continue;
        termina(m);
        andou = true;
      }
    }
    if (feita('porto') && !h.abre.placa && placa().n >= PLACA.construcoes) abreChave('placa');
  }

  /** Nada de missão se perde: devolve o terreno ou a bancada que sumiram da mochila e do chão, e a ferramenta que o prefeito deu. */
  function devolve() {
    for (const m of MISSOES) {
      if (!h.m[m.id]) continue;
      for (const id of m.daFerramentas ?? []) if (!temFerramenta(id)) ganha(id);
      for (const meta of m.metas) {
        const lote = meta.poe ?? (meta.constroi && loteDe(meta.constroi, meta.dono));
        if (lote) {
          const { type, dono } = LOTES[lote];
          if (!tenho(lote) && !obraEm(type, dono) && !naBandeja(type, dono)) ctx.systems.addItem(lote, 1);
        } else if (meta.tem && feita(m.id) && ITEMS[meta.tem]?.fixo && !tenho(meta.tem) && !naBandeja(meta.tem) && !world.objects.some((o) => o.type === meta.tem)) ctx.systems.addItem(meta.tem, 1);
      }
      if (feita(m.id)) mobilia(m);
    }
  }
  events.on('day', () => {
    for (const m of MISSOES) {
      const a = m.ajuda;
      if (!a || !aberta(m.id) || cumpriu(m, a.meta) || a.sem.some(tenho)) continue;
      for (const id in a.da) ctx.systems.addItem(id, a.da[id]);
      ctx.ui?.toast?.(a.texto);
    }
  });

  // ---------- conversa ----------
  /** O que tratar com este vizinho: { m, nova } (nova = ainda vai pedir: FALAS[m.id].pedir e abrir(m.id)), ou null. */
  function missaoDe(npc) {
    if (!naIlha(npc)) return null;
    const ouvir = MISSOES.find((m) => aberta(m.id) && m.metas.some((o) => o.fala === npc));
    const nova = ouvir ?? MISSOES.find((m) => m.npc === npc && podeAbrir(m));
    if (nova) return { m: nova, nova: true };
    const abertas = MISSOES.filter((m) => m.npc === npc && aberta(m.id));
    if (!abertas.length) return null;
    return { m: abertas[Math.floor(agora() / 60) % abertas.length], nova: false }; // com duas abertas, cada hora ele lembra de uma
  }
  /** Os lembretes que ainda fazem sentido: só do que falta nesta missão. */
  function lembretes(m) {
    const { lembrar = [], sobre = [] } = FALAS[m.id] ?? {}, l = lembrar.filter((_, i) => sobre[i] == null || !cumpriu(m, sobre[i]));
    return l.length ? l : lembrar;
  }
  const aceita = ({ itens, tipo }, id) => !!ITEMS[id] && (itens?.includes(id) || (!!tipo && ITEMS[id].tipo === tipo));
  const daMochila = (leva) => Object.keys(state.inv).filter((id) => tenho(id) > 0 && aceita(leva, id));
  /** Mostra ou entrega o que a missão aberta deste vizinho pede, aos poucos. deu: { item: n }; falta: as linhas ainda abertas. */
  function leva(npc) {
    const deu = {}, m = MISSOES.find((o) => o.npc === npc && aberta(o.id) && o.metas.some((meta, i) => meta.leva && !cumpriu(o, i)));
    if (!m || !naIlha(npc)) return { ok: false, deu, falta: [], pronta: false };
    m.metas.forEach((meta, i) => {
      if (!meta.leva || cumpriu(m, i)) return;
      const { n, distintos = 0, vale = {} } = meta.leva, vistos = (h.vistos[m.id] ??= []);
      if (meta.devolve) { // só mostra: cada tipo conta uma vez e fica com a pessoa
        for (const id of daMochila(meta.leva)) if (!vistos.includes(id) && vistos.length < n) { vistos.push(id); deu[id] = 1; }
        anota(m, i, vistos.length);
        return;
      }
      // Primeiro o que vale mais para ela; por último o que alguma obra pede e o que rende mais moedas.
      const fila = daMochila(meta.leva).sort((a, b) => (vale[b] ?? 1) - (vale[a] ?? 1) || !!material(a) - !!material(b) || ITEMS[a].venda - ITEMS[b].venda);
      let v = valor(m, i);
      for (let deuUm = true; deuUm && v < n;) {
        deuUm = false;
        for (const id of fila) {
          const resta = n - v, faltam = distintos - vistos.length;
          if (vistos.includes(id) && resta <= faltam) continue; // guarda lugar para os outros tipos
          if (!ctx.systems.takeItem(id, 1)) continue;
          if (!vistos.includes(id)) vistos.push(id);
          deu[id] = (deu[id] ?? 0) + 1;
          v += vale[id] ?? 1;
          deuUm = true;
          break;
        }
      }
      anota(m, i, v);
    });
    const falta = linhas(m).filter((l) => l.tem < l.precisa);
    ctx.save?.mark();
    confere(false);
    return { ok: Object.keys(deu).length > 0, deu, falta, pronta: feita(m.id) };
  }

  // ---------- o que mostrar ----------
  /** Material de uma obra da missão: [{ id, tem (entregue), precisa, bolsa }]. Vale também antes de fincar o terreno. */
  function materiais({ constroi, dono }) {
    if (!constroi || pronta(constroi, dono)) return [];
    const dado = obraEm(constroi, dono)?.obra ?? {};
    return Object.entries(obraDe(constroi, dono) ?? {}).map(([id, precisa]) => ({ id, tem: Math.min(precisa, dado[id] ?? 0), precisa, bolsa: tenho(id) }));
  }
  /** Linhas da aba Missões: { texto, arte, tem, precisa } e, quando há: bolsa (na mochila), deOnde, aviso (chave de AVISOS), falta, material:true. */
  function linhas(m) {
    return m.metas.flatMap((meta, i) => {
      if (meta.constroi) {
        const lote = loteDe(meta.constroi, meta.dono), nome = `Obra ${m.de}`;
        if (cumpriu(m, i) || pronta(meta.constroi, meta.dono)) return [{ texto: nome, arte: lote ?? 'ui_check', tem: 1, precisa: 1 }];
        const fincar = lote && !obraEm(meta.constroi, meta.dono) ? [{ texto: 'Fincar o terreno', arte: lote, tem: 0, precisa: 1 }] : [];
        return [...fincar, ...materiais(meta).map((o) => ({ texto: plural(o.id), arte: o.id, tem: o.tem, precisa: o.precisa, bolsa: o.bolsa, deOnde: DE_ONDE[o.id] ?? '', material: true }))];
      }
      const l = { texto: meta.texto, arte: meta.arte, tem: valor(m, i), precisa: alvoDe(meta) }, a = avisos.get(`${m.id}:${i}`);
      if (l.tem >= l.precisa) return [l];
      if (meta.leva) {
        const { vale = {} } = meta.leva, vistos = h.vistos[m.id] ?? [], ids = daMochila(meta.leva);
        l.bolsa = meta.devolve ? ids.filter((id) => !vistos.includes(id)).length : ids.reduce((s, id) => s + tenho(id) * (vale[id] ?? 1), 0);
      }
      if (a?.aviso) l.aviso = a.aviso;
      if (Number.isFinite(a?.falta)) l.falta = a.falta;
      return [l];
    });
  }
  const linha = (m, nova) => ({
    id: m.id, npc: m.npc, titulo: m.titulo, dica: m.dica, nova, premio: m.premio ?? {},
    obra: nova || !m.metas[0].constroi || pronta(m.metas[0].constroi, m.metas[0].dono) ? null : obraEm(m.metas[0].constroi, m.metas[0].dono), metas: nova ? [] : linhas(m),
  });
  /** As abertas, na ordem da história, e depois as que alguém da ilha quer pedir (uma por pessoa). */
  const missoes = () => [
    ...MISSOES.filter((m) => aberta(m.id)).map((m) => linha(m, false)),
    ...MISSOES.filter((m) => m.npc && podeAbrir(m) && missaoDe(m.npc)?.m === m).map((m) => linha(m, true)),
  ];
  /** A missão mais antiga aberta (ou por pedir), no formato dos objetivos. */
  function atual() {
    const l = missoes()[0];
    if (!l) return null;
    const alvo = Math.max(1, l.metas.length);
    return { goal: { id: l.id, titulo: l.titulo, dica: l.dica, premio: l.premio, alvo }, valor: l.metas.filter((o) => o.tem >= o.precisa).length, feito: false };
  }

  /** Tudo o que as missões abertas pedem em itens: { id, texto, tem (entregue), precisa }. */
  function* pedidos() {
    for (const m of MISSOES) {
      if (!aberta(m.id)) continue;
      for (const [i, meta] of m.metas.entries()) {
        if (cumpriu(m, i)) continue;
        for (const o of materiais(meta)) yield { ...o, texto: `${plural(o.id)} ${m.de}` };
        const r = meta.tem && !tenho(meta.tem) && RECEITAS.find((x) => x.id === meta.tem);
        if (r) for (const id in r.pede) yield { id, tem: 0, precisa: r.pede[id], bolsa: tenho(id), texto: `${plural(id)} ${m.de}` };
      }
    }
  }
  /** Algum material aberto usa este item, direto ou pela bancada? { texto, tem, precisa } contando o que está na mochila. */
  function material(item) {
    const viram = RECEITAS.filter((r) => r.grupo === 'materiais' && r.pede[item]);
    let cheio = null;
    for (const direto of [true, false]) for (const p of pedidos()) {
      const r = direto ? null : viram.find((x) => x.id === p.id);
      if (direto ? p.id !== item : !r) continue;
      const tem = p.tem + p.bolsa + (r ? Math.floor(tenho(item) / r.pede[item]) * (r.da ?? 1) : 0);
      const conta = { texto: p.texto, tem: Math.min(p.precisa, tem), precisa: p.precisa };
      if (tem < p.precisa) return conta;
      if (p.tem < p.precisa) cheio ??= conta; // já dá, mas ainda não foi entregue
    }
    return cheio;
  }
  /** Alguém pede este item agora? Para o aviso ao catar. */
  function pede(item) {
    const o = material(item);
    if (o) return o;
    for (const m of MISSOES) if (aberta(m.id)) for (const l of linhas(m)) {
      if (l.bolsa !== undefined && !l.material && m.metas.some((x) => x.texto === l.texto && aceita(x.leva, item))) return { texto: l.texto, tem: Math.min(l.precisa, l.tem + l.bolsa), precisa: l.precisa };
    }
    return null;
  }

  // ---------- sementes de socorro ----------
  /** Sem pé plantado, sem semente e com menos beterrabas do que uma tinta gasta? (só pergunta: é quando "Pedir sementes" aparece) */
  function podeSocorro() {
    const planta = Object.keys(PLANTAS).find((p) => SOCORRO.item === `semente_${p}`), basta = Math.max(1, ...RECEITAS.map((r) => r.pede[planta] ?? 0));
    return feita('prefeitura') && tenho(planta) < basta && !tenho(SOCORRO.item) && !world.objects.some((o) => o.type === 'horta' && o.planta === planta);
  }
  /** Dá as sementes de hoje. false = não precisa, ou as de hoje já foram. */
  function socorro() {
    if (!podeSocorro() || h.socorro === state.day) return false;
    h.socorro = state.day;
    ctx.systems.addItem(SOCORRO.item, SOCORRO.n);
    ctx.save?.mark();
    return true;
  }

  // ---------- barquinho ----------
  /** O próximo barco sai daqui a `min` minutos de jogo, ou antes, se já havia um marcado. */
  function marcaBarco(min) {
    const t = agora() + min;
    h.prox = h.prox !== null && h.prox > agora() ? Math.min(h.prox, t) : t;
  }
  const proximo = () => MISSOES.find((m) => m.chega && podeAbrir(m) && h.chegou[m.npc] === undefined)?.npc ?? null;
  const visitantes = () => MISSOES.filter((m) => m.chega && h.chegou[m.npc] !== undefined && !feita(m.id)).length;
  let navega = 0; // s que o barco atual já leva
  function barco(dt) {
    if (h.viagem) {
      if ((navega += dt) > BARCO_MAX) desembarca(h.viagem);
      return;
    }
    if (!feita('porto') || !pronta('porto') || visitantes() >= BARCO.juntos) return;
    const npc = proximo();
    if (!npc) return;
    if (h.prox === null) marcaBarco(BARCO.primeiro);
    if (agora() < h.prox) return;
    h.viagem = npc;
    navega = 0;
    events.emit('barco', { npc }); // barco.js traz o barquinho e chama desembarca(npc)
  }
  /** O barquinho encostou: só agora a pessoa existe na ilha. */
  function desembarca(npc) {
    if (!npc || h.viagem !== npc) return false;
    h.viagem = null;
    h.chegou[npc] = agora();
    h.prox = agora() + BARCO.entre;
    events.emit('chegada', { npc });
    ctx.save?.mark();
    return true;
  }

  // ---------- começo e quadro a quadro ----------
  let sujo = true, varrer = true, relogio = 0, parou = 0;
  for (const m of MISSOES) if (m.auto && !m.depois.length) h.m[m.id] ??= 1; // a primeira já começa aberta, sem aviso
  if (h.viagem) { // fechou o jogo com o barco a caminho: a pessoa já desembarcou
    h.chegou[h.viagem] = agora();
    h.viagem = null;
    h.prox = agora() + BARCO.entre;
  }
  if (h.prox !== null && h.prox > agora() + 1440) h.prox = null;
  for (const e of ['object:add', 'object:remove', 'object:change', 'object:move', 'terrain']) events.on(e, () => { varrer = true; });
  events.on('obra', () => { sujo = true; });
  for (const e of ['historia', 'obra', 'ferramenta', 'golpe']) events.on(e, () => { parou = 0; });

  // ---------- momentos especiais ----------
  let momento = h.abre.completa && !h.abre.viu_completa ? 'completa' : null; // o da cidade completa espera até alguém ver
  /** Mostra o que ficou pronto e deixa alguém falar, assim que a tela estiver livre. Só enfeite: a missão já está fechada e guardada. */
  async function celebra() {
    const { player, ui, cam } = ctx, id = momento, { quem, ve, falas } = MOMENTOS[id];
    if (!ctx.save || !ui?.say || !cam?.cena || ctx.mode !== 'fora' || ctx.switching || ui.isOpen || player.locked) return;
    momento = null;
    const o = obraEm(ve), lote = o ? lotOf(o) : null, media = (i) => lote.reduce((s, c) => s + c[i], 0) / lote.length;
    const x = lote && cellX(media(0)), z = lote && cellZ(media(1)), final = id === 'completa';
    if (!final && (!lote || Math.hypot(x - player.pos.x, z - player.pos.z) > PERTO)) return;
    const npc = NPCS.find((n) => n.id === quem);
    player.locked = true;
    try {
      if (lote) {
        if (!final) player.lookAt(x, z);
        // de frente para a porta, para qualquer lado que a construção esteja virada
        cam.cena({ x, z, dist: (id === 'terreno' ? 10 : 13) * (ctx.device?.quadro?.longe ?? 1), yaw: Math.atan2(...frontOf(o)) }, { s: 1.4 });
      }
      if (!player.busy) player.act('happy');
      await ui.say({ name: npc?.nome ?? '', voz: npc?.voz ?? 1, lines: falas });
      if (final) { h.abre.viu_completa = true; ctx.save?.mark(); }
    } catch (e) { console.error(e); } finally {
      player.locked = false;
      cam.cena(null, { s: 1 });
    }
  }
  /** 3 minutos sem avançar numa das primeiras missões: um pensamento, uma vez. */
  function lembra(dt) {
    const m = MISSOES.find((o) => aberta(o.id) && PENSA[o.id]);
    if (!m || !h.abriu || !ctx.save || ctx.ui?.isOpen || !ctx.ui?.pensa || h.abre[`pensou_${m.id}`]) return;
    if ((parou += dt) < EMPACOU) return;
    h.abre[`pensou_${m.id}`] = true;
    ctx.ui.pensa(PENSA[m.id]);
  }
  function update(dt) {
    if (ctx.editor?.ativo) return; // construção na bandeja não é construção perdida
    relogio += dt;
    const varre = relogio >= VARRE;
    if (varre) relogio = 0;
    if (sujo || (varre && varrer)) {
      const mundo = varre && varrer;
      sujo = false;
      if (mundo) varrer = false;
      confere(mundo);
    }
    if (varre) devolve();
    barco(dt);
    lembra(dt);
    if (momento) celebra();
  }

  return {
    ativa: true, pronta, feita, aberta, liberou, fase, naIlha, temFerramenta, ganha, missaoDe, lembretes, abrir, leva, missoes, atual, pede, podeSocorro, socorro, placa, desembarca, update,
    abriu: (chave) => h.abre[chave] === true,
    get parado() { return !h.tem.axe; },
    ferramentas: () => FERRAMENTAS.filter(temFerramenta),
    get viagem() { return h.viagem; },
  };
}
