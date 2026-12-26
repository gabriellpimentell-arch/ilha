// Horta e água do regador (contrato 1.0). Lógica pura, sem THREE nem DOM. Dono: sistemas.
// Objeto `horta`: { planta, noites (as que já contaram), watered, day (último dia que contou) }. Plantas e regador: data/horta.js.
// Na vila tudo é neutro: o regador não tem limite e não há o que semear.
import { ARADA } from './core.js';
import { ITEMS } from './data/items.js';
import { PLANTAS, REGADOR, naEstacao } from './data/horta.js';
import { AVISOS } from './data/falas-historia.js';
import { ESTACOES, estacaoDe } from './tempo.js';

const DA = { primavera: 'da primavera', verao: 'do verão', outono: 'do outono', inverno: 'do inverno' };
/** 'do verão', 'da primavera e do outono' */
const deQue = (lista) => lista.map((e) => DA[e]).join(', ').replace(/, ([^,]*)$/, ' e $1');

export function createHorta(ctx) {
  const nao = (reason) => ({ ok: false, reason });
  if (!ctx.historia?.ativa) {
    return {
      estagio: () => 1, madura: () => false, dorme: () => false, canPlantar: () => nao('Ainda não.'), plantar: () => nao('Ainda não.'),
      sede: () => 'Nenhuma planta aqui.', regar: () => false, colher: () => false, arrancar: () => false, aduba: () => false,
      agua: Infinity, cabe: Infinity, alcance: 1, temAgua: () => false, encher: () => false, chuva: () => 0, dia: () => 0,
    };
  }
  const { state, events, world, historia } = ctx, h = state.historia;
  const toast = (msg) => ctx.ui?.toast?.(msg);
  const planta = (o) => PLANTAS[o.planta];
  const live = (o) => { const v = o && world.find(o.id); return v?.type === 'horta' ? v : null; };
  const regador = () => REGADOR[h.regador - 1] ?? REGADOR[0];
  const estacao = (day = state.day) => ESTACOES[estacaoDe({ ...state, day })].id;

  // ---------- como ela está ----------
  const madura = (o) => o.noites >= planta(o).noites;
  /** A de colheita contínua descansa fora da estação dela (mas o que já amadureceu ainda se colhe). */
  const dorme = (o, day) => !!planta(o).continua && !madura(o) && !naEstacao(o.planta, estacao(day));
  /** Desenho: 1 broto, 2 crescendo (ou dormindo), 3 pronta. */
  const estagio = (o) => (madura(o) ? 3 : dorme(o) || o.noites > 0 ? 2 : 1);

  // ---------- semear ----------
  function canPlantar(item, cx, cz) {
    const def = ITEMS[item];
    if (!def?.horta) return nao('Isso não é semente de horta.');
    if (!(state.inv[item] > 0)) return nao('Você não tem mais disso.');
    if (world.h(cx, cz) === 0) return nao('Na água não dá.');
    if (world.objectAt(cx, cz)) return nao('Já tem algo plantado aqui.');
    if (world.kind(cx, cz) !== ARADA) return nao(AVISOS.semente_chao);
    if (!world.canPlace(cx, cz)) return nao('Não cabe aqui.');
    if (!naEstacao(def.horta, estacao())) return nao(AVISOS.semente_estacao.replace('{estacao}', deQue(PLANTAS[def.horta].estacoes)));
    return { ok: true, reason: '' };
  }
  function plantar(item, cx, cz) {
    const r = canPlantar(item, cx, cz);
    if (!r.ok) return r;
    // day = ontem: a noite que vem conta, mesmo que ainda seja de madrugada
    const obj = world.add({ type: 'horta', cx, cz, rot: 0, planta: ITEMS[item].horta, noites: 0, watered: chovendo(), day: state.day - 1 });
    if (!obj) return nao('Não cabe aqui.');
    ctx.systems.takeItem(item, 1);
    events.emit('plant', { obj, item });
    return { ok: true, reason: '', obj };
  }

  // ---------- água ----------
  const chovendo = () => ctx.tempo?.clima === 'chuva' && !ctx.tempo.neve;
  /** Motivo para não regar esta planta (da horta, flor ou muda); '' = pode. */
  function sede(o) {
    if (!o) return 'Nenhuma planta aqui.';
    if (o.watered) return 'Já está regada.';
    if (o.type === 'horta') {
      if (madura(o) && !planta(o).continua) return 'Já está pronta. É só colher!';
      if (dorme(o)) return AVISOS.horta_dormindo;
    }
    return h.agua > 0 ? '' : AVISOS.regador_vazio;
  }
  /** Rega e gasta 1 gota. Quem sabe se é planta que bebe água é systems.water. */
  function regar(target) {
    const o = target && world.find(target.id), motivo = sede(o);
    if (motivo) { toast(motivo); return false; }
    h.agua -= 1;
    o.watered = true;
    world.change(o);
    events.emit('water', { obj: o });
    return true;
  }
  /** Mar, lago, canal ou chafariz pronto. */
  function temAgua(cx, cz) {
    if (world.h(cx, cz) === 0) return true;
    const o = world.objectAt(cx, cz);
    return o?.type === 'fountain' && !o.obra;
  }
  function encher() {
    const { cabe } = regador();
    if (!historia.temFerramenta('can') || h.agua >= cabe) return false;
    h.agua = cabe;
    events.emit('encheu', { agua: cabe });
    return true;
  }
  /** Chuva: rega a horta inteira e enche o regador, sem gastar nada. Devolve quantos pés molhou. */
  function chuva() {
    let n = 0;
    for (const o of [...world.objects]) {
      if (o.type !== 'horta' || o.watered) continue;
      o.watered = true;
      world.change(o);
      n++;
    }
    if (historia.temFerramenta('can')) h.agua = Math.max(h.agua, regador().cabe);
    return n;
  }

  // ---------- crescer e colher ----------
  /**
   * Fim da noite: 1 noite a mais para quem foi regado, uma vez por dia (`day`), e a terra seca. Sem água só espera; nunca morre.
   * Também se chama ao acordar depois da meia-noite: aí só conta quem ainda não contou hoje. Devolve quantas cresceram.
   */
  function dia() {
    let n = 0;
    for (const o of [...world.objects]) {
      if (o.type !== 'horta' || !o.watered || o.day === state.day) continue;
      o.day = state.day;
      o.watered = false;
      if (!madura(o) && !dorme(o, state.day - 1)) { o.noites += 1; n++; }
      world.change(o);
    }
    return n;
  }
  function colher(target) {
    const o = live(target);
    if (!o || !madura(o)) return false;
    const { rende, continua, noites } = planta(o), item = o.planta;
    if (continua) { o.noites = noites - 1; world.change(o); }
    else world.remove(o.id);
    ctx.systems.gather(item, rende, o.cx, o.cz, 0.5);
    toast(`+${rende} ${nome(item, rende)}`);
    events.emit('colheita', { obj: o, planta: item, item, qtd: rende });
    ctx.save?.mark();
    return true;
  }
  const nome = (item, n) => (n === 1 ? planta({ planta: item }).nome.toLowerCase() : `${planta({ planta: item }).nome.toLowerCase()}s`);
  /** Mão vazia: a pronta é colhida; as outras voltam a ser semente. */
  function arrancar(target) {
    const o = live(target);
    if (!o) return false;
    if (madura(o)) return colher(o);
    const semente = `semente_${o.planta}`;
    world.remove(o.id);
    ctx.systems.gather(semente, 1, o.cx, o.cz);
    toast(`Guardou 1 ${ITEMS[semente].nome.toLowerCase()}`);
    return true;
  }
  /** Adubo: adianta 1 noite. */
  function aduba(target) {
    const o = live(target);
    if (!o || madura(o) || dorme(o)) return false;
    o.noites += 1;
    world.change(o);
    return true;
  }

  return {
    estagio, madura, dorme, canPlantar, plantar, sede, regar, colher, arrancar, aduba, temAgua, encher, chuva, dia,
    get agua() { return h.agua; },
    get cabe() { return regador().cabe; },
    get alcance() { return regador().alcance; },
  };
}
