// Missões da Ilha do Recomeço (contrato 1.0, seção 4; números em docs/prompt/08-ilha-nova.md). Só dados. Dono: progressão.
// ESQUELETO: falta MISSOES. Os ids ficam nos saves: não mude nem reaproveite.
export const MISSOES = [];
/** Barquinho, em minutos de jogo (2 = 1 s); juntos: pedidos abertos ao mesmo tempo. */
export const BARCO = { primeiro: 60, depoisDaObra: 180, juntos: 2 };
/** Construções prontas depois do porto para destrancar a plaquinha. */
export const PLACA = { construcoes: 5 };
/** Começo: 7h do dia 1, sem nada. */
export const START_HISTORIA = { minutes: 420, coins: 0, inv: {}, tem: [] };
