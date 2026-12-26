// A horta da Ilha do Recomeço. Só dados; a regra fica em src/horta.js. Números: docs/prompt/08-ilha-nova.md, seção 4.
// Chave = item da colheita (`strawberry` e `watermelon` são as frutas de sempre). Semente = `semente_` + chave (preço em items.js).
// noites: quantas noites REGADAS até ficar madura. rende: itens por colheita. continua: depois de madura dá toda noite, sem replantar.
// estacoes: ids de ESTACOES (tempo.js) em que se planta e, na contínua, em que ela produz; sem o campo = o ano todo.
export const PLANTAS = {
  beterraba: { nome: 'Beterraba', noites: 1, rende: 1 },
  cenoura: { nome: 'Cenoura', noites: 2, rende: 1, estacoes: ['primavera', 'outono', 'inverno'] },
  couve: { nome: 'Couve', noites: 2, rende: 1, estacoes: ['inverno', 'primavera'] },
  strawberry: { nome: 'Morango', noites: 3, rende: 3, continua: true, estacoes: ['primavera'] },
  tomate: { nome: 'Tomate', noites: 3, rende: 2, continua: true, estacoes: ['verao'] },
  milho: { nome: 'Milho', noites: 3, rende: 1, continua: true, estacoes: ['verao', 'outono'] },
  watermelon: { nome: 'Melancia', noites: 3, rende: 4, estacoes: ['verao'] },
  abobora: { nome: 'Abóbora', noites: 3, rende: 1, estacoes: ['outono'] },
};

/** Esta planta (ou semente) é desta estação? `estacao` = id de ESTACOES. */
export function naEstacao(id, estacao) {
  const p = PLANTAS[id.replace(/^semente_/, '')];
  return !!p && (!p.estacoes || p.estacoes.includes(estacao));
}

/** Por nível (state.historia.regador - 1). cabe: gotas (1 por bloco regado); alcance: blocos em fila. */
export const REGADOR = [{ cabe: 12, alcance: 1 }, { cabe: 30, alcance: 3 }];

/** De graça, uma vez por dia, para quem ficou sem beterraba, sem pé plantado e sem semente. */
export const SOCORRO = { item: 'semente_beterraba', n: 3 };
