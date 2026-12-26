// Fazer na bancada, cortar, catar e sacudir (contrato 1.0). Lógica pura, sem THREE nem DOM. Dono: sistemas.
// Números e receitas: data/receitas.js. Na vila tudo aqui é neutro.
import { ARADA, KINDS, N } from './core.js';
import { ITEMS } from './data/items.js';
import { CATA, CORTE, DE_ONDE, PISOS_ITEM, RECEITAS, SACODE } from './data/receitas.js';
import { AVISOS } from './data/falas-historia.js';

const own = (o, k) => Object.hasOwn(o, k);
const nomeDe = (id) => ITEMS[id]?.nome ?? id;
const LONGE_DA_PORTA = 2;   // células: o mar não larga nada na frente das portas
const MAR_PERTO = 3;        // células da água em que o mar larga as coisas
const RAIO_PEDREIRA = 6;    // células em volta do ponto `pedreira`

/** Item que calça este piso (índice em KINDS), ou null se o piso é de graça. */
export const itemDoPiso = (kind) => Object.keys(PISOS_ITEM).find((id) => PISOS_ITEM[id].includes(KINDS[kind]?.id)) ?? null;
/** Plural simples dos avisos: '+4 troncos'. */
const PLURAL = { pedra: 'pedras', ferro: 'ferros', fibra: 'fibras', prego: 'pregos', vidro: 'vidrinhos do mar' };
const quantos = (id, n) => `${n} ${n === 1 ? nomeDe(id).toLowerCase() : PLURAL[id] ?? `${nomeDe(id).toLowerCase()}s`}`;
/** '4 troncos e 1 galho' */
export const listaDe = (da) => {
  const p = Object.entries(da).filter(([, n]) => n > 0).map(([id, n]) => quantos(id, n));
  return p.length > 1 ? `${p.slice(0, -1).join(', ')} e ${p.at(-1)}` : p[0] ?? '';
};

export function createOficina(ctx) {
  const nao = (reason) => ({ ok: false, reason });
  if (!ctx.historia?.ativa) {
    return {
      receitas: () => [], fazer: () => ({ ...nao('Ainda não.'), fez: 0 }), corta: () => null, bate: () => ({ ...nao('Ainda não.'), caiu: false }),
      tira: () => false, cata: () => false, sacode: () => 0, dia() {},
    };
  }
  const { state, events, world, historia } = ctx, h = state.historia;
  const toast = (msg) => msg && ctx.ui?.toast?.(msg);
  const tem = (id) => (own(state.inv, id) ? state.inv[id] : 0);
  const naIlha = (type) => world.objects.some((o) => o.type === type);

  // ---------- bancada ----------
  function liberada({ depois }) {
    if (!depois) return true;
    if (depois.ferramenta) return historia.temFerramenta(depois.ferramenta);
    return historia.feita(depois.missao) || (depois.fase === 1 && historia.aberta(depois.missao));
  }
  /** Ferramenta que já se tem (neste nível), ou a bancada, que é uma só. */
  function jaTem(r) {
    if (r.ferramenta) return historia.temFerramenta(r.ferramenta) && (!r.nivel || h.regador >= r.nivel);
    return r.id === 'bancada' && (tem('bancada') > 0 || naIlha('bancada'));
  }
  const cabe = (r) => Math.min(...Object.entries(r.pede).map(([id, n]) => Math.floor(tem(id) / n)));
  /** Receitas já liberadas: com a bancada, as dela; sem (null), as que se fazem pela mochila. nova: ainda não se fez nenhuma vez. */
  const receitas = (bancada = null) => RECEITAS.filter((r) => !r.mao === !!bancada && liberada(r)).map((r) => {
    const ja = jaTem(r);
    return {
      id: r.id, grupo: r.grupo, da: r.da ?? 1, ferramenta: r.ferramenta ?? null, nivel: r.nivel ?? null, nome: r.nome ?? nomeDe(r.id), desc: r.desc ?? ITEMS[r.id]?.desc ?? '',
      pede: Object.entries(r.pede).map(([id, precisa]) => ({ id, tem: tem(id), precisa })),
      jaTem: ja, pode: !ja && cabe(r) > 0, max: ja ? 0 : r.ferramenta || r.id === 'bancada' ? Math.min(1, cabe(r)) : cabe(r),
      nova: !ja && (r.ferramenta ? true : !state.visto?.[r.id]),
    };
  });

  /** Faz até n vezes (o que der); { ok, reason, fez }. Ferramenta e bancada já vão para a mão. */
  function fazer(id, n = 1, bancada = null) {
    const r = RECEITAS.find((o) => o.id === id);
    const no = (reason) => ({ ...nao(reason), fez: 0 });
    if (!r || !liberada(r)) return no('Você ainda não sabe fazer isso.');
    if (!r.mao && !(bancada && world.find(bancada.id)?.type === 'bancada')) return no('Isso se faz na bancada.');
    if (jaTem(r)) return no(id === 'bancada' ? AVISOS.bancada_uma : 'Você já tem.');
    const falta = Object.entries(r.pede).find(([item, q]) => tem(item) < q)?.[0];
    if (falta) return no(`Falta ${nomeDe(falta).toLowerCase()}. ${DE_ONDE[falta] ?? ''}`.trim());
    const uma = r.ferramenta || id === 'bancada';
    const fez = Math.min(uma ? 1 : Math.max(1, Math.trunc(n) || 1), cabe(r));
    for (const item in r.pede) ctx.systems.takeItem(item, r.pede[item] * fez);
    if (r.ferramenta) {
      historia.ganha(r.ferramenta, r.nivel);
      state.tool = r.ferramenta;
      state.hold = null;
    } else {
      ctx.systems.addItem(id, (r.da ?? 1) * fez);
      if (id === 'bancada') { state.tool = 'hand'; state.hold = id; }
    }
    events.emit('fazer', { id, n: fez });
    ctx.save?.mark();
    return { ok: true, reason: '', fez };
  }

  // ---------- golpes ----------
  const golpes = new Map(); // id do objeto -> golpes já dados (não vai para o save)
  events.on('object:remove', ({ obj }) => golpes.delete(obj.id));
  const adulta = (o) => o.stage === undefined || o.stage >= 2;
  /** É a última noite do toco? */
  const brotou = (o) => !!CORTE[o.type].brota && state.day - o.corte >= CORTE[o.type].volta - 1;
  /** O que tira este objeto agora: { ferramenta, golpes, resto, falta }, ou null (nada a cortar, ou o toco já está brotando). */
  function corta(target) {
    const o = target && world.find(target.id), def = o && own(CORTE, o.type) ? CORTE[o.type] : null;
    if (!def || !adulta(o)) return null;
    const resto = o.corte !== undefined;
    if (resto && brotou(o)) return null;
    const n = resto ? def.resto.golpes : def.golpes;
    return { ferramenta: def.ferramenta, golpes: n, resto, falta: Math.max(1, n - (golpes.get(o.id) ?? 0)) };
  }
  function bate(target) {
    const o = target && world.find(target.id), c = corta(o);
    const no = (reason) => ({ ...nao(reason), caiu: false });
    if (!c) return no(o?.corte !== undefined ? AVISOS.toco_broto : o && own(CORTE, o.type) ? 'Ainda está crescendo.' : 'Aqui não tem o que cortar.');
    if (!historia.temFerramenta(c.ferramenta)) return no(c.ferramenta === 'pick' ? AVISOS.pedra_sem_picareta : AVISOS.arvore_mao);
    const falta = c.falta - 1;
    golpes.set(o.id, c.golpes - falta);
    events.emit('golpe', { obj: o, falta, material: c.ferramenta === 'pick' ? 'pedra' : 'madeira' });
    if (falta > 0) { ctx.save?.mark(); return { ok: true, reason: '', caiu: false }; }
    golpes.delete(o.id);
    if (c.resto) tiraResto(o);
    else derruba(o);
    return { ok: true, reason: '', caiu: true };
  }
  function derruba(o) {
    const def = CORTE[o.type], da = { ...def.da }, extra = ctx.systems.solta(o); // frutas maduras vão junto
    o.corte = state.day;
    delete o.watered;
    world.change(o);
    for (const id in da) ctx.systems.gather(id, da[id], o.cx, o.cz, 0.7);
    aviso({ ...da, ...extra });
    events.emit('corte', { obj: o, da, resto: false });
    ctx.save?.mark();
  }
  function tiraResto(o) {
    const { resto } = CORTE[o.type], da = { ...resto.da }, muda = resto.muda && ctx.systems.mudaDe(o);
    world.remove(o.id);
    for (const id in da) ctx.systems.gather(id, da[id], o.cx, o.cz);
    if (muda) { ctx.systems.gather(muda, 1, o.cx, o.cz); da[muda] = 1; }
    aviso(da);
    events.emit('corte', { obj: o, da, resto: true });
    ctx.save?.mark();
  }
  /** Mão vazia: arranca o toco ou a pedrinha que sobrou. */
  function tira(target) {
    const o = target && world.find(target.id);
    if (!o || o.corte === undefined) return false;
    if (brotou(o)) { toast(AVISOS.toco_broto); return false; }
    tiraResto(o);
    return true;
  }

  /** Avisa o que entrou; quando uma obra ou missão pede aquilo, traz a conta. */
  function aviso(da) {
    const pede = Object.keys(da).map((id) => ({ id, p: historia.pede(id) })).find((x) => x.p)?.p;
    toast(`+${listaDe(da)}${pede ? `. ${pede.texto}: ${pede.tem}/${pede.precisa}` : ''}`);
  }

  // ---------- catar e sacudir ----------
  function cata(target) {
    const o = target && world.find(target.id);
    if (!o || !own(CATA, o.type)) return false;
    const { da } = CATA[o.type];
    if (!world.remove(o.id)) return false;
    for (const id in da) ctx.systems.gather(id, da[id], o.cx, o.cz);
    aviso(da);
    return true;
  }
  /** Fibras do arbusto, uma vez por dia (`sacudida` = dia). Devolve quantas; systems.shake cuida da muda e do aviso. */
  function sacode(target) {
    const o = target && world.find(target.id);
    if (!o || !own(SACODE, o.type) || !adulta(o) || o.sacudida === state.day) return 0;
    let n = 0;
    for (const [id, q] of Object.entries(SACODE[o.type])) n += ctx.systems.gather(id, q, o.cx, o.cz, 0.6);
    o.sacudida = state.day;
    events.emit('shake', { obj: o });
    ctx.save?.mark();
    return n;
  }

  // ---------- de manhã ----------
  const ocupadas = () => new Set([...(ctx.mode !== 'dentro' && ctx.player ? [ctx.player.cell()] : []), ...(ctx.npcs?.cells?.() ?? [])].map(([x, z]) => z * N + x));
  /** Células livres em que a natureza pode pôr algo: nada de porta, terra arada, piso calçado, nem cantinho cercado de coisas. */
  function livres(vale) {
    const gente = ocupadas(), portas = world.buildings.map((b) => b.door), lista = [];
    for (let cz = 1; cz < N - 1; cz++) {
      for (let cx = 1; cx < N - 1; cx++) {
        const kind = world.kind(cx, cz);
        if (!vale(cx, cz, kind) || !world.canPlace(cx, cz) || kind === ARADA || itemDoPiso(kind) || gente.has(cz * N + cx)) continue;
        if (portas.some((p) => Math.abs(p.cx - cx) <= LONGE_DA_PORTA && Math.abs(p.cz - cz) <= LONGE_DA_PORTA)) continue;
        lista.push([cx, cz]);
      }
    }
    return lista;
  }
  const areia = (kind) => KINDS[kind].id.startsWith('areia');
  const sorteia = (lista) => lista.splice(Math.floor(Math.random() * lista.length), 1)[0];

  /** Praia: perto do mar; se a pessoa cobriu toda a areia, vale qualquer chão na beira. */
  function praia() {
    const sea = world.mar(), r = MAR_PERTO;
    const beira = (cx, cz) => {
      for (let z = Math.max(0, cz - r); z <= Math.min(N - 1, cz + r); z++) for (let x = Math.max(0, cx - r); x <= Math.min(N - 1, cx + r); x++) if (sea[z * N + x]) return true;
      return false;
    };
    const lista = livres((cx, cz, kind) => areia(kind) && beira(cx, cz));
    return lista.length ? lista : livres((cx, cz) => beira(cx, cz));
  }

  /** Vira o dia: o que foi cortado volta, o mar traz material e a pedreira se completa. */
  function dia() {
    for (const o of [...world.objects]) {
      if (o.corte === undefined || !own(CORTE, o.type)) continue;
      const { volta, brota } = CORTE[o.type], idade = state.day - o.corte;
      if (idade >= volta) { delete o.corte; if (o.type === 'tree') o.fruit = 0; world.change(o); }
      else if (brota && idade === volta - 1) world.change(o);
      golpes.delete(o.id);
    }
    const beira = praia();
    for (const [type, { manha, max }] of Object.entries(CATA)) {
      if (!manha) continue;
      let n = Math.min(manha, max - world.objects.filter((o) => o.type === type).length);
      for (; n > 0 && beira.length; n--) {
        const [cx, cz] = sorteia(beira);
        world.add({ type, cx, cz, rot: Math.floor(Math.random() * 4) });
      }
    }
    for (const [type, { repoe }] of Object.entries(CORTE)) {
      if (!repoe) continue;
      let n = repoe.total - world.objects.filter((o) => o.type === type).length;
      if (n <= 0) continue;
      const p = world.points[repoe.ponto] ?? world.spawn;
      const perto = livres((cx, cz) => Math.hypot(cx - p.cx, cz - p.cz) <= RAIO_PEDREIRA && folga(cx, cz));
      for (; n > 0; n--) {
        const lista = perto.length ? perto : beira;
        if (!lista.length) break;
        const [cx, cz] = sorteia(lista);
        if (folga(cx, cz)) world.add({ type, cx, cz, rot: Math.floor(Math.random() * 4) });
        else n++;
      }
    }
  }
  /** Pedra nova nunca encosta em construção nem em outra coisa que bloqueia: não fecha passagem. */
  function folga(cx, cz) {
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) if ((x || z) && world.blocked(cx + x, cz + z)) return false;
    return true;
  }

  return { receitas, fazer, corta, bate, tira, cata, sacode, dia };
}
