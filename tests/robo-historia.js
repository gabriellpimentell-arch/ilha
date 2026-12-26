// Robô da Ilha do Recomeço: joga as 20 missões só com a API pública (contrato 1.0, seção 12). Corpo de função com (c, passo, op), dentro da página
// (jogo.cjs) ou em Node (historia.mjs). c = ctx; passo(s) = avança o jogo s segundos.
// op.honesto: nada aparece na mochila: corta, cata, planta, pesca e compra tudo. Sem ele, os materiais são dados e só a história é conferida.
// op.dias: limite de dias (30). op.ate: para quando esta missão ficar feita. op.antes(missao): chamado ao fechar cada missão.
// Devolve { falhas: [], linhas: [], feitas, dia, minutos (reais, contando o andar), marcos: { missao: { dia, min } } }.
const { world: w, state, historia, obra, oficina, horta, systems, events } = c, h = state.historia, N = 64;
const falhas = [], linhas = [], marcos = {}, honesto = !!op.honesto;
const DIAS = op.dias ?? 30, ANDAR = 3; // s de caminhada até cada coisa
let seg = 0;
const gasta = async (s) => { seg += s; await passo(s); };
const tem = (id) => state.inv[id] ?? 0;
const acha = (teste) => w.objects.find(teste);
const LADOS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const celulas = (teste, perto) => {
  const l = [];
  for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) if (teste(x, z)) l.push([x, z]);
  return perto ? l.sort((a, b) => Math.hypot(a[0] - perto[0], a[1] - perto[1]) - Math.hypot(b[0] - perto[0], b[1] - perto[1])) : l;
};
const casa = () => [w.house.door.cx, w.house.door.cz];
/** Tudo continua alcançável a pé, da prefeitura a cada porta? */
const ligado = () => { const p = w.building('townhall').door; return w.buildings.every((b) => !b.def.acao || !!w.path(p.cx, p.cz, b.door.cx, b.door.cz)); };
/** Chão liso, longe de porta e sem nada em volta. */
const limpo = (x, z, r = 1) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (!w.canPlace(x + i, z + j) || w.h(x + i, z + j) !== w.h(x, z)) return false; return true; };

// ---------- conseguir coisas ----------
const D = op.dados; // { RECEITAS, CATA, CORTE, PLANTAS, ITEMS, SHOPS }
const receita = (id) => D.RECEITAS.find((r) => r.id === id);
const dormiu = { n: 0 };
async function dorme() {
  if (historia.parado) return;
  systems.sleep();
  dormiu.n++;
  await gasta(4);
}
async function corta(o) {
  await gasta(ANDAR);
  for (let i = 0; i < 12; i++) {
    const r = oficina.bate(o);
    await gasta(0.6);
    if (!r.ok) return false;
    if (r.caiu) return true;
  }
  return false;
}
/** Faz a receita n vezes, juntando antes o que ela pede. */
async function faz(id, n = 1) {
  const r = receita(id);
  if (!r) return false;
  if (!r.mao && !acha((o) => o.type === 'bancada')) return false;
  if (r.depois?.ferramenta && !(await ferramenta(r.depois.ferramenta))) return false; // tijolo e prego só aparecem com a picareta
  for (const item in r.pede) if (!(await junta(item, r.pede[item] * n))) return false;
  await gasta(ANDAR);
  const f = oficina.fazer(id, n, r.mao ? null : acha((o) => o.type === 'bancada'));
  return f.ok;
}
async function ferramenta(id) {
  if (historia.temFerramenta(id)) return true;
  return faz(D.RECEITAS.find((r) => r.ferramenta === id && !r.nivel)?.id);
}
/** Põe n do item na mochila. false = hoje não dá mais (dorme e tenta amanhã). */
async function junta(id, n) {
  if (tem(id) >= n) return true;
  if (!honesto && !receita(id)) { systems.addItem(id, n - tem(id)); return true; }
  const r = receita(id);
  if (r && !r.ferramenta) return faz(id, Math.ceil((n - tem(id)) / (r.da ?? 1)));
  for (let voltas = 0; tem(id) < n && voltas < 400; voltas++) {
    if (id === 'beterraba' || (D.PLANTAS[id] && !['strawberry', 'watermelon'].includes(id))) return false; // só a horta dá
    const chao = acha((o) => D.CATA[o.type]?.da[id]);
    if (chao) { await gasta(ANDAR); oficina.cata(chao); await gasta(0.6); continue; }
    if (id === 'fibra') {
      const b = acha((o) => o.type === 'bush' && o.stage === undefined && o.sacudida !== state.day);
      if (!b) return false;
      await gasta(ANDAR); systems.shake(b); await gasta(0.6);
      continue;
    }
    if (id === 'shell') {
      const s = acha((o) => o.type === 'shell');
      if (!s) return false;
      await gasta(ANDAR); systems.collect(s); await gasta(0.6);
      continue;
    }
    if (id === 'flower') {
      const f = acha((o) => o.type.startsWith('flower_') && o.stage !== 0);
      if (!f) return false;
      await gasta(ANDAR); systems.collect(f);
      continue;
    }
    if (D.ITEMS[id].tipo === 'fruta') {
      const t = acha((o) => o.type === 'tree' && o.stage === 2 && o.corte === undefined && o.fruit > 0 && (o.fruta ?? 'fruit') === id);
      if (!t) return false;
      await gasta(ANDAR); systems.shake(t); await gasta(0.6);
      continue;
    }
    const corte = Object.keys(D.CORTE).filter((t) => D.CORTE[t].da[id] && historia.temFerramenta(D.CORTE[t].ferramenta));
    if (!corte.length && Object.values(D.CORTE).some((x) => x.da[id])) {
      const f = Object.values(D.CORTE).find((x) => x.da[id]).ferramenta;
      if (f === 'axe' || !(await ferramenta(f))) return false;
      continue;
    }
    const alvo = corte.length && acha((o) => corte.includes(o.type) && o.corte === undefined && (o.stage ?? 2) === 2);
    if (alvo) { if (!(await corta(alvo))) return false; continue; }
    return false;
  }
  return tem(id) >= n;
}
/** Um objeto no chão perto da porta. */
async function poe(item, teste = (x, z) => limpo(x, z), perto = casa()) {
  if (!(await junta(item, 1))) return false;
  const c0 = celulas((x, z) => systems.canPlant(item, x, z).ok && teste(x, z), perto).find(([x, z]) => {
    const r = systems.plant(item, x, z);
    if (r.ok && (!w.blocked(x, z) || ligado())) return true;
    if (r.ok) { w.remove(r.obj.id); systems.addItem(item, 1); }
    return false;
  });
  await gasta(ANDAR);
  return !!c0;
}

// ---------- horta: uma volta por dia ----------
const canteiro = [];
const estacao = () => c.tempo.id;
async function cuidaDaHorta(querem) {
  if (!honesto && !querem.length) return;
  if (!(await ferramenta('hoe')) || !(await ferramenta('can'))) return;
  for (const o of w.objects.filter((v) => v.type === 'horta' && horta.madura(v))) { horta.colher(o); await gasta(1); }
  for (const planta of querem) {
    const semente = `semente_${planta}`;
    if (!tem(semente) && historia.abriu('cartola')) {
      const quer = 6, preco = D.ITEMS[semente].compra;
      if (state.coins < preco * quer) for (const v of ['shell', 'fruit', 'orange']) { await junta(v, tem(v) + 6); while (tem(v) > 0 && state.coins < preco * quer) c.shop.sell(v, 1); }
      while (state.coins >= preco && tem(semente) < quer) if (!c.shop.buy(semente, 1, 'cartola')) break;
      if (!tem(semente)) historia.socorro();
    }
    while (tem(semente) > 0) {
      let vaga = canteiro.find(([x, z]) => horta.canPlantar(semente, x, z).ok);
      if (!vaga) {
        vaga = celulas((x, z) => limpo(x, z, 0) && w.canEdit('till', x, z).ok, canteiro[0] ?? [casa()[0] + 8, casa()[1] + 8])[0];
        if (!vaga) break;
        w.edit('till', ...vaga);
        canteiro.push(vaga);
        await gasta(0.8);
      }
      const r = horta.plantar(semente, ...vaga);
      await gasta(0.8);
      if (!r.ok) break;
    }
  }
  for (const o of w.objects.filter((v) => v.type === 'horta' && !v.watered && !horta.madura(v))) {
    if (h.agua < 1) { horta.encher(); await gasta(ANDAR * 2); }
    horta.regar(o);
    await gasta(0.8);
  }
}

// ---------- brincadeiras que mudam o mundo ----------
const vizinhas = (x, z) => LADOS.map(([a, b]) => [x + a, z + b]);
const cava = (x, z) => w.canEdit('lower', x, z).ok && w.h(x, z) === 1 && w.eraTerra(x, z);
const BRINCA = {
  async entulho() { const e = acha((o) => o.type.startsWith('entulho_')); if (!e) return false; await gasta(ANDAR); return oficina.cata(e); },
  async pisos() {
    const itens = ['piso_pedra', 'piso_madeira', 'piso_fino'], KINDS = op.KINDS, desenhos = ['pedra', 'madeira', 'tijolo'];
    for (const [i, item] of itens.entries()) {
      if (!(await junta(item, 8))) return false;
      const k = KINDS.findIndex((v) => v.id === desenhos[i]);
      for (const [x, z] of celulas((a, b) => KINDS[w.kind(a, b)].id === 'grama' && systems.canTerreno('floor', a, b, [], k).ok && limpo(a, b, 0), [casa()[0], casa()[1] + 14]).slice(0, 8)) { systems.terreno('floor', x, z, [], k); await gasta(0.6); }
    }
    return true;
  },
  async enfeites() { for (const id of ['bench', 'lamp', 'flowerpot', 'fence']) if (!(await poe(id, (x, z) => limpo(x, z), [casa()[0], casa()[1] + 10]))) return false; return true; },
  /** Cava a partir do mar, encostado no porto, sem ilhar ninguém. */
  async canal(meta) {
    if (!(await ferramenta('shovel'))) return false;
    const lote = op.lotOf(w.building('porto').obj), longe = (x, z) => Math.min(...lote.map(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - z))));
    const mar = w.mar(), agua = (x, z) => mar[z * N + x];
    for (const [x, z] of celulas((a, b) => cava(a, b) && longe(a, b) <= meta.perto && vizinhas(a, b).some(([i, j]) => agua(i, j)), [lote[0][0], lote[0][1]])) {
      const feitas = [[x, z]], desfaz = () => feitas.splice(0).reverse().forEach(([a, b]) => w.edit('raise', a, b));
      w.edit('lower', x, z);
      while (feitas.length < meta.alvo) {
        const prox = feitas.flatMap(([a, b]) => vizinhas(a, b)).find(([a, b]) => { if (!cava(a, b)) return false; w.edit('lower', a, b); if (ligado()) return true; w.edit('raise', a, b); return false; });
        if (!prox) break;
        feitas.push(prox);
      }
      if (feitas.length >= meta.alvo && ligado()) { await gasta(ANDAR + 0.6 * feitas.length); return true; }
      desfaz();
    }
    return false;
  },
  async caminho() {
    if (!(await ferramenta('shovel'))) return false;
    const a = w.building('porto').door, b = w.building('townhall').door, k = op.KINDS.findIndex((v) => v.id === 'caminho');
    for (const [x, z] of w.path(a.cx, a.cz, b.cx, b.cz) ?? []) {
      const o = w.objectAt(x, z);
      if (o?.type === 'horta') horta.arrancar(o);
      else if (o && !systems.collect(o)) oficina.cata(o);
      if (w.canEdit('floor', x, z, [], k).ok) { w.edit('floor', x, z, [], k); await gasta(0.6); }
    }
    return true;
  },
  /** 6 x 4 blocos na frente do celeiro, com cerca em volta e a porteira no meio. */
  async cercado() {
    const o = w.building('celeiro').obj, { miolo, beira } = pasto(o);
    await aplaina([...miolo, ...beira].filter(daParaAplainar)); // a ilha pode ter mudado desde a obra
    for (const [x, z] of miolo) { const v = w.objectAt(x, z); if (v && !w.blocked(x, z)) systems.collect(v) || oficina.cata(v) || systems.uproot(v); if (op.KINDS[w.kind(x, z)].id !== 'grama' && w.canEdit('floor', x, z, [], 0).ok) w.edit('floor', x, z, [], 0); }
    const falta = beira.filter(([x, z]) => !w.blocked(x, z) && !/^(fence|fence_white|porteira)$/.test(w.objectAt(x, z)?.type));
    if (!(await junta('fence', Math.max(0, falta.length - 1)))) return false;
    let porteira = !!acha((v) => v.type === 'porteira');
    for (const [x, z] of falta) {
      const v = w.objectAt(x, z);
      if (v) systems.collect(v) || oficina.cata(v) || systems.uproot(v);
      const r = systems.plant(porteira || !tem('porteira') ? 'fence' : 'porteira', x, z);
      if (!r.ok) return false;
      porteira = true;
      await gasta(0.8);
    }
    return true;
  },
  async perto(meta) {
    if (meta.de === 'mar') return poe(meta.tipo, (x, z) => meta.piso.includes(op.KINDS[w.kind(x, z)].id) && beiraMar(x, z, meta.ate), [w.points.chegada.cx, w.points.chegada.cz]);
    const lote = op.lotOf(w.building(meta.de).obj), falta = meta.alvo - op.CONFERE.perto(c, meta);
    for (let i = 0; i < falta; i++) if (!(await poe(meta.tipo, (x, z) => Math.min(...lote.map(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - z)))) <= meta.ate, lote[0]))) return false;
    return true;
  },
  async morro() {
    if (!(await ferramenta('shovel'))) return false;
    const F = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0]];
    const roda = (x, z) => { const l = []; for (let j = -1; j <= 2; j++) for (let i = -1; i <= 3; i++) l.push([x + i, z + j]); return l; };
    const at = celulas((x, z) => roda(x, z).every((v) => daParaAplainar(v) && !w.objectAt(...v)), [casa()[0], casa()[1] + 8])[0];
    if (!at) return false;
    await aplaina(roda(...at));
    for (const [a, b] of [...F, [0, 0]]) { w.edit('raise', at[0] + a, at[1] + b); await gasta(0.6); }
    return true;
  },
  async piscina(meta) {
    if (!(await ferramenta('shovel'))) return false;
    const lote = op.lotOf(w.buildingOf('cottage_c', 'pinguim').obj), F = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
    for (const [x, z] of celulas((a, b) => F.every(([i, j]) => cava(a + i, b + j)), lote[0])) {
      if (!F.some(([i, j]) => lote.some(([a, b]) => Math.max(Math.abs(a - x - i), Math.abs(b - z - j)) <= meta.perto))) continue;
      if ([-1, 0, 1, 2, 3].some((i) => [-1, 0, 1, 2].some((j) => w.h(x + i, z + j) === 0))) continue;
      F.forEach(([i, j]) => w.edit('lower', x + i, z + j));
      if (ligado()) { await gasta(ANDAR + 4); return true; }
      F.forEach(([i, j]) => w.edit('raise', x + i, z + j));
    }
    return false;
  },
};
const beiraMar = (x, z, r) => { const m = w.mar(); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (x + i >= 0 && z + j >= 0 && x + i < N && z + j < N && m[(z + j) * N + x + i]) return true; return false; };
/** Células de dentro e da beira do cercado de um celeiro. */
function pasto(o) {
  const miolo = [], beira = [], em = (i, j) => op.cellAt(o, i, j);
  for (let j = 3; j < 7; j++) { for (let i = -1; i < 5; i++) miolo.push(em(i, j)); beira.push(em(-2, j), em(5, j)); }
  for (let i = -1; i < 5; i++) beira.push(em(i, 7));
  beira.push(em(-1, 2), em(4, 2));
  return { miolo, beira };
}

/** Dá para deixar este bloco no nível 1, sem nada que bloqueie? E deixa. */
const daParaAplainar = ([x, z]) => {
  const o = w.objectAt(x, z);
  if (x < 1 || z < 1 || x >= N - 1 || z >= N - 1 || (o && (w.blocked(x, z) || w.h(x, z) !== 1))) return false;
  return !!o || (w.h(x, z) === 1 ? w.canPlace(x, z) : w.canEdit(w.h(x, z) < 1 ? 'raise' : 'lower', x, z).ok);
};
async function aplaina(l) {
  for (const [x, z] of l) for (let i = 0; i < 3 && w.h(x, z) !== 1; i++) { if (!(await ferramenta('shovel')) || !w.edit(w.h(x, z) < 1 ? 'raise' : 'lower', x, z).ok) return; await gasta(0.6); }
}

/** Finca o terreno. O celeiro procura um lugar em que o cercado também caiba. */
async function finca(lote) {
  if (!tem(lote)) return false;
  let at = obra.sugere(lote);
  if (lote === 'lote_celeiro') {
    for (const [cx, cz] of celulas((x, z) => w.h(x, z) === 1, casa())) {
      const o = { type: 'celeiro', cx, cz, rot: 0 }, { miolo, beira } = pasto(o);
      if ([...miolo, ...beira].every(daParaAplainar) && obra.canPor(lote, { cx, cz }, 0).ok) { await aplaina([...miolo, ...beira]); at = { cx, cz, rot: 0 }; break; }
    }
  }
  if (!at) { falhas.push(`${lote}: nenhum lugar na ilha`); return false; }
  await gasta(ANDAR);
  const r = obra.por(lote, at, at.rot);
  if (!r.ok) falhas.push(`${lote}: ${r.reason}`);
  else if (!ligado()) falhas.push(`${lote}: fechou o caminho até alguma porta`);
  return r.ok;
}

// ---------- uma missão ----------
const loteDe = (type, dono) => Object.keys(op.LOTES).find((id) => op.LOTES[id].type === type && op.LOTES[id].dono === dono);
async function meta(m, i) {
  const t = m.metas[i];
  if (t.constroi) {
    const o = w.buildingOf(t.constroi, t.dono)?.obj;
    if (!o) return finca(loteDe(t.constroi, t.dono));
    let andou = false;
    for (const { id, tem: ja, precisa } of obra.falta(o)) if (ja < precisa) {
      const antes = tem(id);
      await junta(id, precisa - ja);
      andou ||= tem(id) > antes || antes > 0;
    }
    await gasta(ANDAR);
    return obra.entregar(o).ok || andou;
  }
  if (t.fala) return historia.abrir(m.id);
  if (t.poe) return !!w.buildingOf(op.LOTES[t.poe].type, op.LOTES[t.poe].dono) || finca(t.poe);
  if (t.tem) return poe(t.tem);
  if (t.confere) return BRINCA[t.confere](t);
  if (t.leva) {
    const { tipo, itens, n, distintos = 0 } = t.leva;
    if (tipo === 'bicho') { if (!(await ferramenta('net'))) return false; for (const id of ['bicho_borboleta', 'bicho_joaninha', 'bicho_caracol']) if (!tem(id)) { await gasta(20); systems.addCatch(id); } }
    else if (tipo === 'peixe') { if (!(await ferramenta('rod'))) return false; for (let k = 0; k < 40 && Object.keys(state.inv).filter((v) => v.startsWith('fish_')).length < distintos; k++) { await gasta(12); systems.addCatch(systems.pickFish({})); } }
    else if (tipo === 'horta') { if (!honesto) systems.addItem('cenoura', 3); }
    else for (const id of itens.slice(0, 2)) await junta(id, n / 2);
    return historia.leva(m.npc).ok;
  }
  if (t.conta === 'corte') { const a = acha((o) => o.type === 'tree' || o.type === 'pine'); return !!a && corta(a); }
  if (t.conta === 'colheita') {
    if (!honesto) { systems.addItem('semente_beterraba', Math.max(0, 8 - tem('semente_beterraba'))); await cuidaDaHorta(['beterraba']); }
    return false; // é a noite que faz crescer
  }
  if (t.conta === 'plant') {
    const s = Object.keys(state.inv).find((id) => /^flower_/.test(D.ITEMS[id]?.planta ?? ''));
    return !!s && poe(s, (x, z) => limpo(x, z, 0));
  }
  if (t.conta === 'gift') {
    for (const npc of t.filtro['npc.id'].filter((id) => historia.naIlha(id)).slice(0, 5)) {
      if (!(await junta('fruit', 1))) return false;
      systems.takeItem('fruit', 1);
      events.emit('gift', { npc: { id: npc }, id: 'fruit' }); // quem emite no jogo é interact.js, com a pessoa ao lado
      await gasta(ANDAR + 2);
    }
    return true;
  }
  falhas.push(`${m.id}: o robô não sabe cumprir ${JSON.stringify(t)}`);
  return false;
}

// ---------- o jogo ----------
const M = op.MISSOES, aberta = (m) => historia.aberta(m.id), alvo = (t) => t.alvo ?? t.n ?? t.leva?.n ?? 1;
const cumprida = (m, i) => (h.metas[m.id]?.[i] ?? 0) >= alvo(m.metas[i]);
// recomeco.cjs joga pela tela e só pede ao robô um pedaço: fincar um terreno ou cumprir as brincadeiras de uma missão aberta.
if (op.finca) return { ok: await finca(op.finca), falhas };
if (op.brinca) {
  const m = M.find((v) => v.id === op.brinca);
  for (let v = 0; v < 6 && !m.metas.every((t, i) => t.constroi || t.leva || cumprida(m, i)); v++) {
    for (let i = 0; i < m.metas.length; i++) if (!m.metas[i].constroi && !m.metas[i].leva && !cumprida(m, i)) await meta(m, i);
    await gasta(2.2);
  }
  return { ok: m.metas.every((t, i) => t.constroi || t.leva || cumprida(m, i)), falhas, metas: h.metas[m.id] };
}
let parado = 0, ultima = '';
await gasta(0.5);
for (let volta = 0; volta < 3000 && !M.every((m) => historia.feita(m.id)) && state.day <= DIAS && falhas.length < 5; volta++) {
  if (historia.viagem) { await gasta(14); if (historia.viagem) historia.desembarca(historia.viagem); }
  for (const l of historia.missoes()) if (l.nova && historia.abrir(l.id)) await gasta(8);
  const abertas = M.filter(aberta), pedem = abertas.some((m) => m.id === 'pipoca') && !(h.metas.pipoca?.[1] >= 6);
  const quer = [];
  if (historia.feita('terreno')) quer.push('beterraba');
  if (pedem) quer.push(['cenoura', 'couve', 'tomate', 'milho'].find((p) => op.naEstacao(p, estacao())));
  if (honesto && (quer.length || w.objects.some((o) => o.type === 'horta'))) await cuidaDaHorta(quer);
  let andou = false;
  for (const m of abertas) for (let i = 0; i < m.metas.length; i++) if (aberta(m) && !cumprida(m, i)) andou = (await meta(m, i)) || andou;
  await gasta(1.2); // a conferência olha o mundo uma vez por segundo
  for (const m of M) if (historia.feita(m.id) && !marcos[m.id]) { marcos[m.id] = { dia: state.day, min: Math.round(seg / 6) / 10 }; parado = 0; op.antes?.(m.id); }
  if (op.ate && historia.feita(op.ate)) break;
  if (honesto && !historia.temFerramenta('pick') && historia.aberta('casa')) await ferramenta('pick');
  const agora = JSON.stringify([h.m, h.metas, w.buildings.map((b) => b.obj.obra)]);
  if (agora === ultima) { if (++parado > 14) { falhas.push(`parou no dia ${state.day} com ${abertas.map((m) => `${m.id} ${JSON.stringify(h.metas[m.id] ?? [])}`).join(', ')}`); break; } } else parado = 0;
  ultima = agora;
  if (!andou || parado) await dorme();
}
const feitas = M.filter((m) => historia.feita(m.id)).length;
if (!op.ate && feitas < M.length) falhas.push(`${feitas} de ${M.length} missões até o dia ${state.day}; faltam ${M.filter((m) => !historia.feita(m.id)).map((m) => m.id).join(' ')}`);
if (Object.values(state.inv).some((n) => !(n > 0))) falhas.push(`mochila com número ruim: ${JSON.stringify(state.inv)}`);
for (const id in marcos) linhas.push(`${id}: dia ${marcos[id].dia}, ${marcos[id].min} min`);
return { falhas, linhas, feitas, dia: state.day, minutos: Math.round(seg / 60), marcos };
