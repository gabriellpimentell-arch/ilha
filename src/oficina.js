// Fazer na bancada, cortar, catar e sacudir (contrato 1.0). Lógica pura. Dono: sistemas.
// ESQUELETO (onda 0): na vila é neutro; na história ainda não faz nada.
export function createOficina(ctx) {
  const nao = { ok: false, reason: 'Ainda não.' };
  void ctx;
  return {
    receitas: () => [],                    // (bancada) → [{ id, pede:[{ id, tem, precisa }], da, ferramenta, jaTem, pode, nova, grupo }]
    fazer: () => ({ ...nao, fez: 0 }),     // (id, n, bancada)
    corta: () => null,                     // (obj) → { ferramenta, golpes }
    bate: () => ({ ...nao, caiu: false }), // (obj)
    cata: () => false,
    sacode: () => 0,
    dia() {},
  };
}
