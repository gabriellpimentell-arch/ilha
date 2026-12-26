// Construções que ocupam várias células. (cx,cz) = canto noroeste da pegada JÁ GIRADA.
// rot 0..3 = quartos de volta (yaw = rot * PI/2): frente para +Z, +X, -Z, -X. Use footprint, doorOf e lotOf: nunca faça a conta à mão.
// w x d: pegada em células com rot 0. porta: coluna da porta ou balcão (0..w-1), vista de frente com rot 0.
// As que têm sala em data/rooms.js atendem do lado de dentro.
// loja: id em SHOPS (data/items.js). acao: 'casa' | 'loja' | 'prefeitura' | 'bater' | 'portal' | 'porto' | null.
import { N } from '../core.js';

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
  celeiro: { w: 4, d: 3, porta: 1, nome: 'Celeiro', acao: null }, // 0.9, na fazendinha
};
// Só na Ilha do Recomeço, e por isso fora das listas de tipos da vila: de costas para o mar; pronto, estende o píer (pierOf).
Object.defineProperty(BUILDINGS, 'porto', { value: { w: 3, d: 2, porta: 1, nome: 'Porto', acao: 'porto' } });
export const isBuilding = (type) => Object.hasOwn(BUILDINGS, type);

/** Pegada da construção no mapa, já girada: { w (em x), d (em z) }. */
export function footprint({ type, rot = 0 }) {
  const { w, d } = BUILDINGS[type];
  return rot % 2 ? { w: d, d: w } : { w, d };
}
/** Célula do mundo do ponto local (i, j) da construção: i = coluna, j = fileira de trás para a frente (j = d é a calçada). */
export function cellAt({ type, cx, cz, rot = 0 }, i, j) {
  const { w, d } = BUILDINGS[type];
  if (rot === 1) return [cx + j, cz + w - 1 - i];
  if (rot === 2) return [cx + w - 1 - i, cz + d - 1 - j];
  if (rot === 3) return [cx + d - 1 - j, cz + i];
  return [cx + i, cz + j];
}
/** Direção da frente: [dx, dz]. */
export const frontOf = ({ rot = 0 }) => [[0, 1], [1, 0], [0, -1], [-1, 0]][rot];
/** Célula de uso, em frente à porta: { cx, cz }. */
export function doorOf(o) {
  const { d, porta } = BUILDINGS[o.type], [cx, cz] = cellAt(o, porta, d);
  return { cx, cz };
}
/** Todas as células da construção. */
export function lotOf(o) {
  const { w, d } = footprint(o), list = [];
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) list.push([o.cx + x, o.cz + z]);
  return list;
}
/** As 3 células livres em frente à porta ([] se a construção não se usa). */
export function stripOf(o) {
  const { d, porta, acao } = BUILDINGS[o.type];
  return acao ? [-1, 0, 1].map((i) => cellAt(o, porta + i, d)) : [];
}
/** Todas as células de qualquer objeto, a primeira é sempre (cx,cz). As peças da vila (vila_*) ocupam só a delas na grade. */
export function cellsOf(o) {
  if (isBuilding(o.type)) return lotOf(o);
  const { cx, cz, rot = 0 } = o;
  if (o.type === 'coluna_caida') return [[cx, cz], rot % 2 ? [cx, cz + 1] : [cx + 1, cz]];
  if (o.type === 'cama_folhas') { // (cx,cz) = travesseiro; os pés vão para a frente
    const [dx, dz] = frontOf(o);
    return [[cx, cz], [cx + dx, cz + dz]];
  }
  return [[cx, cz]];
}
/** Píer mais comprido que um porto estende; atrás dele fica sempre 1 célula de água para o barco. */
export const PIER = 4;
/** Células atrás do porto, da terra para o mar: até PIER de píer e a vaga do barco. O píer de verdade é world.cais(). */
export const pierOf = (o) => (o.type === 'porto' ? Array.from({ length: PIER + 1 }, (_, i) => cellAt(o, 1, -1 - i)) : []);
/**
 * Canto noroeste do lote para quem está de frente para a célula (cx,cz), olhando para [dx,dz] (um dos 4 lados): o terreno
 * começa ali e segue para longe do jogador, centrado nele. Se a frente olha para o jogador, sobra 1 célula de calçada.
 */
export function lotAhead(type, [cx, cz], [dx, dz], rot = 0) {
  const o = { type, rot }, { w, d } = footprint(o), [fx, fz] = frontOf(o), gap = BUILDINGS[type].acao && fx === -dx && fz === -dz ? 1 : 0;
  if (dx) return { cx: dx > 0 ? cx + gap : cx - gap - w + 1, cz: cz - (d >> 1) };
  return { cx: cx - (w >> 1), cz: dz > 0 ? cz + gap : cz - gap - d + 1 };
}
/** Ponto do mundo em metros: u = da esquerda para a direita (0..w), v = do fundo para a frente (0..d), vistos de frente com rot 0. */
export function pontoOf({ type, cx, cz, rot = 0 }, u, v) {
  const { w, d } = BUILDINGS[type];
  const [x, z] = [[cx + u, cz + v], [cx + v, cz + w - u], [cx + w - u, cz + d - v], [cx + d - v, cz + u]][rot];
  return { x: x - N / 2, z: z - N / 2 };
}
/** Onde fica a plaquinha de uma obra: na borda da frente, ao lado da porta. { x, z, yaw } */
export function placaOf(o) {
  const { d, porta } = BUILDINGS[o.type], ruina = o.type === 'townhall';
  return { ...pontoOf(o, porta + (ruina ? 2 : 1) + 0.5, ruina ? d + 0.1 : d - 0.12), yaw: yawOf(o) };
}
/** Ângulo em Y (rad) de qualquer objeto. */
export const yawOf = ({ rot = 0 }) => rot * Math.PI / 2;
