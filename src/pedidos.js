// Conferência das brincadeiras que olham o mundo (contrato 1.0). Só lê; historia.js chama no máximo uma vez por segundo. Lógica pura. Dono: progressão.
// Distância em blocos: o maior dos dois lados (diagonal conta 1). "Juntos" é lado a lado, sem diagonal.
import { KINDS, N, idx, inMap, isGrass } from './core.js';
import { doorOf, lotOf, stripOf } from './data/buildings.js';
import { ITEMS } from './data/items.js';
import { MAPA_HISTORIA } from './data/mapa-historia.js';
import { PISOS_ITEM } from './data/receitas.js';
import { LETTERS } from './world.js';

const LADOS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const PASTO_MAX = 400; // células: mais que isso não é um cercado fechado
const CERCAS = new Set(['fence', 'fence_white', 'porteira']);
const FORA = new Set(['bancada', 'cama_folhas']); // têm serventia: não contam como enfeite
/** Chão em que a carta "chega com formiga". */
const MATO = new Set(['areia', 'terra', 'folhas', 'arada', 'areia_rosa']);
const CALCADOS = new Set(Object.values(PISOS_ITEM).flat());

/** [nível, piso] da célula no mapa do começo. */
const antes = (cx, cz) => LETTERS[MAPA_HISTORIA.rows[cz]?.[cx] ?? '.'];
const longe = (cx, cz, celulas) => Math.min(...celulas.map(([x, z]) => Math.max(Math.abs(x - cx), Math.abs(z - cz))));

/** Grupos de células vizinhas que passam em vale(cx, cz). */
function grupos(vale) {
  const vista = new Uint8Array(N * N), lista = [];
  for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) {
    if (vista[idx(cx, cz)] || !vale(cx, cz)) continue;
    const g = [[cx, cz]];
    vista[idx(cx, cz)] = 1;
    for (let i = 0; i < g.length; i++) for (const [dx, dz] of LADOS) {
      const x = g[i][0] + dx, z = g[i][1] + dz;
      if (!inMap(x, z) || vista[idx(x, z)] || !vale(x, z)) continue;
      vista[idx(x, z)] = 1;
      g.push([x, z]);
    }
    lista.push(g);
  }
  return lista;
}
/** Água que a pessoa cavou. */
const aguaNova = (world) => grupos((x, z) => world.h(x, z) === 0 && antes(x, z)[0] > 0);
const maior = (lista) => lista.reduce((n, g) => Math.max(n, g.length), 0);

/**
 * O pasto em volta da porta do celeiro: { celulas: [[cx,cz]], fechado, porteira }, ou null sem celeiro.
 * Serve também para soltar os bichos (fazenda.js).
 */
export function pastoDe(world, celeiro = world.buildingOf('celeiro')?.obj) {
  if (!celeiro) return null;
  const { cx, cz } = doorOf(celeiro), celulas = [], vista = new Set();
  let porteira = false, fechado = true;
  const visita = (x, z, nivel) => {
    if (!inMap(x, z) || vista.has(idx(x, z))) return;
    const tipo = world.objectAt(x, z)?.type, h = world.h(x, z);
    if (tipo === 'porteira') porteira = true;
    if (CERCAS.has(tipo) || h === 0 || world.blocked(x, z) || Math.abs(h - nivel) > 1) return;
    vista.add(idx(x, z));
    celulas.push([x, z]);
  };
  visita(cx, cz, world.h(cx, cz));
  for (let i = 0; i < celulas.length && fechado; i++) {
    const [x, z] = celulas[i];
    for (const [dx, dz] of LADOS) visita(x + dx, z + dz, world.h(x, z));
    if (celulas.length > PASTO_MAX) fechado = false;
  }
  return { celulas, fechado: fechado && celulas.length > 0, porteira };
}

/** Os blocos [cx,cz] que faltam calçar no melhor trajeto a pé do porto à prefeitura, na ordem; null se não há passagem. */
export function falhasDoCaminho(world) {
  const de = world.buildingOf('porto')?.obj, para = world.buildingOf('townhall')?.obj;
  if (!de || !para) return null;
  // A frente das portas não se calça (world.canEdit): passa como se fosse calçada.
  const portas = new Set(world.buildings.flatMap((b) => stripOf(b.obj)).map(([x, z]) => idx(x, z)));
  const fim = new Set(stripOf(para).map(([x, z]) => idx(x, z)));
  // Flor no meio do caminho é enfeite, não falha (não dá para calçar embaixo dela).
  const custo = (x, z) => (portas.has(idx(x, z)) || world.objectAt(x, z)?.type.startsWith('flower_') || !(isGrass(world.kind(x, z)) || MATO.has(KINDS[world.kind(x, z)].id)) ? 0 : 1);
  const dist = new Int32Array(N * N).fill(-1), veio = new Int32Array(N * N).fill(-1);
  let agora = stripOf(de).filter(([x, z]) => !world.blocked(x, z)).map(([x, z]) => [x, z, -1]), depois = [];
  for (let n = 0; agora.length; n++, agora = depois, depois = []) {
    for (let i = 0; i < agora.length; i++) {
      const [x, z, antes] = agora[i], k = idx(x, z);
      if (dist[k] !== -1) continue;
      dist[k] = n;
      veio[k] = antes;
      if (fim.has(k)) {
        const faltam = [];
        for (let c = k; c >= 0; c = veio[c]) if (custo(c % N, Math.floor(c / N))) faltam.unshift([c % N, Math.floor(c / N)]);
        return faltam;
      }
      for (const [dx, dz] of LADOS) {
        const a = x + dx, b = z + dz;
        if (!inMap(a, b) || dist[idx(a, b)] !== -1 || !world.canStep(x, z, a, b)) continue;
        (custo(a, b) ? depois : agora).push([a, b, k]);
      }
    }
  }
  return null;
}

/** nome → ({ world }, meta) → { valor, aviso? (chave de AVISOS), falta? } */
const OLHA = {
  /** Montinhos do começo que já saíram. */
  entulho({ world }, { alvo }) {
    const e = (o) => o.type.startsWith('entulho_'), restam = world.objects.filter(e).length;
    return { valor: restam ? MAPA_HISTORIA.objects.filter(e).length - restam : alvo };
  },
  /** Piso calçado posto pela pessoa: o que já estava no mapa não conta. */
  pisos({ world }, { tipos }) {
    const vistos = new Set();
    let n = 0;
    for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) {
      const k = world.kind(cx, cz);
      if (world.h(cx, cz) === 0 || !CALCADOS.has(KINDS[k].id) || antes(cx, cz)[1] === k) continue;
      n++;
      vistos.add(k);
    }
    return { valor: tipos ? vistos.size : n };
  },
  enfeites({ world }, { tipos }) {
    const l = world.objects.filter((o) => ITEMS[o.type]?.tipo === 'enfeite' && !FORA.has(o.type));
    return { valor: tipos ? new Set(l.map((o) => o.type)).size : l.length };
  },
  canal({ world }, { perto }) {
    const porto = world.buildingOf('porto')?.obj;
    if (!porto) return { valor: 0 };
    const mar = world.mar(), lote = lotOf(porto), aqui = aguaNova(world).filter((g) => g.some(([x, z]) => longe(x, z, lote) <= perto));
    const valor = maior(aqui.filter(([[x, z]]) => mar[idx(x, z)]));
    return { valor, aviso: !valor && aqui.length ? 'canal_sem_mar' : null };
  },
  caminho({ world }) {
    const falta = falhasDoCaminho(world)?.length ?? Infinity;
    return { valor: falta === 0 ? 1 : 0, aviso: falta ? 'caminho_falha' : null, falta };
  },
  cercado({ world }, { alvo }) {
    const p = pastoDe(world);
    if (!p) return { valor: 0 };
    if (!p.fechado) return { valor: 0, aviso: world.objects.some((o) => CERCAS.has(o.type)) ? 'cercado_aberto' : null };
    const n = p.celulas.filter(([x, z]) => isGrass(world.kind(x, z))).length;
    return p.porteira ? { valor: n } : { valor: Math.min(n, alvo - 1), aviso: 'cercado_porteira' };
  },
  /** tipo: objeto; de: 'mar' ou tipo de construção; ate: blocos; piso: ids de KINDS aceitos embaixo. */
  perto({ world }, { tipo, de, ate, piso }) {
    const mar = de === 'mar' ? world.mar() : null, lote = mar ? null : world.buildings.filter((b) => b.obj.type === de).flatMap((b) => lotOf(b.obj));
    if (lote && !lote.length) return { valor: 0 };
    const noMar = (cx, cz) => {
      for (let z = cz - ate; z <= cz + ate; z++) for (let x = cx - ate; x <= cx + ate; x++) if (inMap(x, z) && mar[idx(x, z)]) return true;
      return false;
    };
    const vale = (o) => o.type === tipo && (!piso || piso.includes(KINDS[world.kind(o.cx, o.cz)].id)) && (mar ? noMar(o.cx, o.cz) : longe(o.cx, o.cz, lote) <= ate);
    return { valor: world.objects.filter(vale).length };
  },
  /** Blocos erguidos ao segundo degrau ou mais, juntos; o último da conta tem de ser um do terceiro. */
  morro({ world }, { alvo }) {
    let valor = 0;
    for (const g of grupos((x, z) => world.h(x, z) >= 2 && world.h(x, z) > antes(x, z)[0])) {
      const topo = g.some(([x, z]) => world.h(x, z) === 3) ? 1 : 0;
      valor = Math.max(valor, Math.min(alvo - 1, g.length - topo) + topo);
    }
    return { valor };
  },
  piscina({ world }, { perto }) {
    const casa = world.buildingOf('cottage_c', 'pinguim')?.obj;
    if (!casa) return { valor: 0 };
    const mar = world.mar(), lote = lotOf(casa), aqui = aguaNova(world).filter((g) => g.some(([x, z]) => longe(x, z, lote) <= perto));
    const valor = maior(aqui.filter(([[x, z]]) => !mar[idx(x, z)]));
    return { valor, aviso: !valor && aqui.length ? 'piscina_mar' : null };
  },
};
/** Olha o mundo para esta meta: { valor, aviso (chave de AVISOS ou null), falta (só no caminho: blocos sem calçar) }. */
export const olha = (ctx, meta) => ({ aviso: null, ...OLHA[meta.confere](ctx, meta) });
export const CONFERE = Object.fromEntries(Object.keys(OLHA).map((nome) => [nome, (ctx, meta) => OLHA[nome](ctx, meta).valor]));
