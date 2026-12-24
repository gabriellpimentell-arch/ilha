// Construções que ocupam várias células. (cx,cz) = canto noroeste; a frente é sempre +Z.
// w x d: pegada em células. porta: coluna da porta ou balcão (0..w-1); a célula de uso é (cx+porta, cz+d).
// As que têm sala em data/rooms.js atendem do lado de dentro.
// loja: id em SHOPS (data/items.js). acao: 'casa' | 'loja' | 'prefeitura' | 'bater' | 'portal' | null.
export const BUILDINGS = {
  house: { w: 5, d: 4, porta: 2, nome: 'Sua casa', acao: 'casa' },
  townhall: { w: 7, d: 5, porta: 3, nome: 'Prefeitura', acao: 'prefeitura' },
  pharmacy: { w: 5, d: 4, porta: 2, nome: 'Farmacinha', acao: 'loja', loja: 'farmacia' },
  florist: { w: 5, d: 4, porta: 2, nome: 'Floricultura', acao: 'loja', loja: 'floricultura' },
  grocer: { w: 5, d: 4, porta: 2, nome: 'Hortifruti', acao: 'loja', loja: 'hortifruti' },
  stall_fish: { w: 3, d: 2, porta: 1, nome: 'Barraca de pesca', acao: 'loja', loja: 'pesca' },
  stall_food: { w: 3, d: 2, porta: 1, nome: 'Barraca de lanches', acao: 'loja', loja: 'lanches' },
  cottage_a: { w: 4, d: 4, porta: 1, nome: 'Casa de vizinho', acao: 'bater' },
  cottage_b: { w: 4, d: 4, porta: 2, nome: 'Casa de vizinho', acao: 'bater' },
  cottage_c: { w: 4, d: 4, porta: 1, nome: 'Casa de vizinho', acao: 'bater' },
  portal: { w: 3, d: 2, porta: 1, nome: 'Portal', acao: 'portal' }, // leva ao Deserto Dourado (deserto.js)
  fountain: { w: 3, d: 3, porta: 1, nome: 'Chafariz', acao: null },
};
export const isBuilding = (type) => Object.hasOwn(BUILDINGS, type);
