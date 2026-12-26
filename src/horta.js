// Horta e água do regador (contrato 1.0). Lógica pura. Dono: sistemas.
// ESQUELETO (onda 0): na vila é neutro (regador sem limite); na história ainda não faz nada.
export function createHorta(ctx) {
  const nao = { ok: false, reason: 'Ainda não.' }, h = ctx.state.historia ?? null;
  return {
    estagio: () => 1,
    madura: () => false,
    canPlantar: () => nao,                 // (item, cx, cz)
    plantar: () => nao,
    regar: () => false,
    colher: () => false,
    arrancar: () => false,
    get agua() { return h ? h.agua : Infinity; },
    get cabe() { return h ? 0 : Infinity; },
    alcance: 1,
    temAgua: () => false,                  // (cx, cz)
    encher: () => false,
    chuva: () => 0,
    dia: () => 0,
  };
}
