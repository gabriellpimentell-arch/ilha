// História da ilha (1.0): missões, ferramentas, quem mora aqui e quem chega de barquinho. Lógica pura, sem THREE nem DOM.
// ESQUELETO (onda 0): assinaturas do contrato 1.0, seção 7. Na vila tudo é neutro. Dono: progressão.
import { MISSOES } from './data/historia.js';
import { NPCS } from './data/npcs.js';

export const HISTORIA_V = 1;
const VILA = ['hand', 'shovel', 'can', 'net', 'rod', 'hoe'];           // as 6 de sempre
export const FERRAMENTAS = [...VILA, 'axe', 'pick'];                   // teclas 1 a 8, nesta ordem
const PREFEITO = 'capivara';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const inteiro = (v, min, max, def) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : def);

export const novaHistoria = () => ({
  v: HISTORIA_V, abriu: false, m: {}, metas: {}, tem: {}, regador: 1, agua: 0, chegou: {}, viagem: null, prox: null, socorro: 0, abre: {},
});
/** Confere campo a campo o que veio do save; o que não servir volta ao padrão. Nunca devolve null. */
export function validHistoria(raw) {
  const s = novaHistoria();
  if (!isObj(raw)) return s;
  const gente = new Set(NPCS.map((n) => n.id));
  s.abriu = raw.abriu === true;
  for (const { id, metas = [] } of MISSOES) {
    if (raw.m?.[id] === 1 || raw.m?.[id] === 2) s.m[id] = raw.m[id];
    if (Array.isArray(raw.metas?.[id])) s.metas[id] = metas.map((_, i) => inteiro(raw.metas[id][i], 0, 1e6, 0));
  }
  for (const id of FERRAMENTAS) if (id !== 'hand' && raw.tem?.[id] === true) s.tem[id] = true;
  s.regador = inteiro(raw.regador, 1, 2, 1);
  s.agua = inteiro(raw.agua, 0, 99, 0);
  if (isObj(raw.chegou)) for (const id of gente) if (Number.isFinite(raw.chegou[id])) s.chegou[id] = raw.chegou[id];
  if (gente.has(raw.viagem) && s.chegou[raw.viagem] === undefined) s.viagem = raw.viagem;
  if (Number.isFinite(raw.prox)) s.prox = raw.prox;
  s.socorro = inteiro(raw.socorro, 0, 1e6, 0);
  if (isObj(raw.abre)) for (const [k, v] of Object.entries(raw.abre)) if (v === true && /^[a-z_]+$/.test(k)) s.abre[k] = true;
  return s;
}

export function createHistoria(ctx) {
  const { state, world } = ctx, h = state.historia ?? null, ativa = !!h;
  /** De pé e sem obra? Na vila, sempre. */
  function pronta(type, dono) {
    if (!ativa) return true;
    const b = world.buildingOf(type, dono);
    return !!b && !b.obj.obra;
  }
  const temFerramenta = (id) => (ativa ? id === 'hand' || h.tem[id] === true : VILA.includes(id));
  /** 'longe' | 'barco' | 'espera' (chegou, ainda sem lugar) | 'mora'. */
  function fase(npc) {
    if (!ativa || npc === PREFEITO) return 'mora';
    if (h.chegou[npc] !== undefined) return 'espera';
    return h.viagem === npc ? 'barco' : 'longe';
  }
  return {
    ativa, pronta, fase, temFerramenta,
    feita: (id) => !ativa || h.m[id] === 2,
    aberta: (id) => ativa && h.m[id] === 1,
    abriu: (chave) => !ativa || h.abre[chave] === true,
    get parado() { return ativa && !h.tem.axe; },
    naIlha: (npc) => ['espera', 'mora'].includes(fase(npc)),
    ferramentas: () => FERRAMENTAS.filter(temFerramenta),
    ganha(id, nivel) {
      if (!ativa || !FERRAMENTAS.includes(id)) return false;
      h.tem[id] = true;
      if (id === 'can' && nivel) h.regador = nivel;
      ctx.events.emit('ferramenta', { id });
      return true;
    },
    missaoDe: () => null, // { m, nova }
    abrir: () => false,
    leva: () => ({ ok: false, deu: {}, falta: [] }),
    missoes: () => [],    // [{ id, npc, titulo, dica, nova, obra, metas:[{ texto, arte, tem, precisa }] }]
    pede: () => null,     // { texto, tem, precisa }
    socorro: () => false,
    get viagem() { return h?.viagem ?? null; },
    desembarca: () => false,
    update() {},
  };
}
