// Terreno → obra → construção pronta (contrato 1.0). Lógica pura. Dono: level.
// ESQUELETO (onda 0): na vila é neutro; na história ainda não faz nada.
import { BUILDINGS } from './data/buildings.js';

export function createObra(ctx) {
  const nao = { ok: false, reason: 'Ainda não.' };
  void ctx;
  return {
    falta: () => [],                                   // [{ id, tem, precisa, bolsa }]
    progresso: (obj) => (obj?.obra ? 0 : 1),           // 0..1
    nome: (obj) => BUILDINGS[obj?.type]?.nome ?? '',
    canPor: () => ({ ...nao, saem: [] }),              // (item, at, rot, occupied)
    por: () => ({ ...nao, obj: null }),
    entregar: () => ({ ...nao, deu: {}, pronta: false }),
    recolher: () => false,
    sugere: () => null,                                // { cx, cz, rot }
  };
}
