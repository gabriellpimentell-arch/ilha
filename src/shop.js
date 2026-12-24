// Lojas e caixa de vendas: só lógica. Textos, sons e botões ficam em ui.js.
import { ITEMS, SHOPS } from './data/items.js';

const validQty = (n) => Number.isSafeInteger(n) && n > 0;
const getItem = (id) => (Object.hasOwn(ITEMS, id) ? ITEMS[id] : null);

const KEEP = ['semente', 'enfeite', 'remedio', 'isca']; // "vender tudo" não mexe nestes, nem no buquê (igual em ui.js)
const isLoot = (id) => !KEEP.includes(getItem(id)?.tipo) && id !== 'bouquet' && !getItem(id)?.cidade;

export function createShop(ctx) {
  /** Vende n unidades (em qualquer loja). Retorna false, sem mudar nada, se não puder. */
  function sell(id, n = 1) {
    const item = getItem(id);
    if (!item || !validQty(n) || !((ctx.state.inv[id] || 0) >= n)) return false;
    if (!ctx.systems.takeItem(id, n)) return false;
    ctx.systems.addCoins(item.venda * n);
    ctx.events.emit('sell', { id, qtd: n });
    return true;
  }

  /** Compra n unidades numa loja. Retorna false, sem mudar nada, se não puder. */
  function buy(id, n = 1, shopId = 'lojinha') {
    const item = getItem(id);
    const shop = Object.hasOwn(SHOPS, shopId) ? SHOPS[shopId] : null;
    if (!item || !validQty(n) || !shop?.itens.includes(id) || !(item.compra > 0)) return false;
    const cost = item.compra * n;
    if (!(ctx.state.coins >= cost)) return false; // também recusa saldo inválido (NaN)
    ctx.systems.addCoins(-cost);
    ctx.systems.addItem(id, n);
    ctx.events.emit('buy', { id, qtd: n, loja: shopId });
    return true;
  }

  /** Vende tudo que foi coletado (ver isLoot). Retorna o ganho. */
  function sellAll() {
    let total = 0;
    for (const id of Object.keys(ITEMS)) {
      const n = isLoot(id) ? ctx.state.inv[id] || 0 : 0;
      if (sell(id, n)) total += ITEMS[id].venda * n;
    }
    return total;
  }

  return { open: (shopId = 'lojinha') => ctx.ui.shop(Object.hasOwn(SHOPS, shopId) ? shopId : 'lojinha'), sell, buy, sellAll };
}
