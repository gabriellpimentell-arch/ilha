// Economia: entra moeda vendendo fruta, concha e flor (e prêmios de objetivos); sai comprando semente e enfeite.
// 1ª compra: começa com 10; faltam 30 para uma semente de flor = 3 frutas (24) + 1 flor (10), meta de ~2 min.
// Revenda: sempre 25% da compra ou menos, então comprar e revender dá prejuízo.
// Flor: colher rende 10 + semente (4) = 14, menos que os 40 da compra. Só compensa replantando: 4 colheitas
// empatam, e cada uma pede regar e esperar 1 dia. O limite é o espaço na ilha.
// Árvore: 3 frutas = 24 por colheita; os 100 voltam em 5 colheitas.
// Dia 1, no máximo: ~6 árvores (144) + ~12 flores com sementes (168) + ~4 conchas (48) = ~360 moedas.
// Isso paga banco + poste (280) ou várias sementes, mas não a loja toda: é preciso escolher.
export const ITEMS = {
  fruit: { nome: 'Fruta', icone: '🍎', venda: 8, compra: null },
  shell: { nome: 'Concha', icone: '🐚', venda: 12, compra: null },
  flower: { nome: 'Flor', icone: '🌸', venda: 10, compra: null },
  seed_tree: { nome: 'Semente de árvore', icone: '🌰', venda: 10, compra: 100, planta: 'tree' },
  seed_red: { nome: 'Semente de flor vermelha', icone: '🌹', venda: 4, compra: 40, planta: 'flower_red' },
  seed_yellow: { nome: 'Semente de flor amarela', icone: '🌻', venda: 4, compra: 40, planta: 'flower_yellow' },
  seed_blue: { nome: 'Semente de flor azul', icone: '💙', venda: 4, compra: 40, planta: 'flower_blue' },
  fence: { nome: 'Cerca', icone: '🚧', venda: 6, compra: 24, coloca: true },
  lamp: { nome: 'Poste de luz', icone: '🏮', venda: 40, compra: 160, coloca: true },
  bench: { nome: 'Banco', icone: '🪑', venda: 30, compra: 120, coloca: true },
};

/** Estado inicial. Quem usa deve COPIAR `inv` ({ ...START.inv }), não guardar a referência. */
export const START = {
  coins: 10,
  inv: { seed_red: 2, seed_yellow: 1, seed_tree: 1 },
};

/** Itens à venda, na ordem em que aparecem na loja. */
export const SHOP = ['seed_red', 'seed_yellow', 'seed_blue', 'seed_tree', 'fence', 'bench', 'lamp'];
