// Loja e caixa de vendas: só lógica. Textos, sons e botões ficam em ui.js.
import { ITEMS, SHOP } from './data/items.js';

const validQty = (n) => Number.isSafeInteger(n) && n > 0;
const getItem = (id) => (Object.hasOwn(ITEMS, id) ? ITEMS[id] : null);

export function createShop(ctx) {
  /** Vende n unidades. Retorna false, sem mudar nada, se não puder. */
  function sell(id, n = 1) {
    const item = getItem(id);
    if (!item || !validQty(n) || !((ctx.state.inv[id] || 0) >= n)) return false;
    if (!ctx.systems.takeItem(id, n)) return false;
    ctx.systems.addCoins(item.venda * n);
    ctx.events.emit('sell', { id, qtd: n });
    return true;
  }

  /** Compra n unidades. Retorna false, sem mudar nada, se não puder. */
  function buy(id, n = 1) {
    const item = getItem(id);
    if (!item || !validQty(n) || !SHOP.includes(id) || !(item.compra > 0)) return false;
    const cost = item.compra * n;
    if (!(ctx.state.coins >= cost)) return false; // também recusa saldo inválido (NaN)
    ctx.systems.addCoins(-cost);
    ctx.systems.addItem(id, n);
    ctx.events.emit('buy', { id, qtd: n });
    return true;
  }

  /** Vende só o que foi coletado (fruta, concha, flor); guarda sementes e enfeites. Retorna o ganho. */
  function sellAll() {
    let total = 0;
    for (const id of Object.keys(ITEMS)) {
      const item = ITEMS[id];
      if (item.planta || item.coloca) continue;
      const n = ctx.state.inv[id] || 0;
      if (sell(id, n)) total += item.venda * n;
    }
    return total;
  }

  return { open: () => ctx.ui.shop(), sell, buy, sellAll };
}
