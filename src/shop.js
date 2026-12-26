// Lojas e caixa de vendas: só lógica. Textos, sons e botões ficam em ui.js.
import { ITEMS, SHOPS, idsItens, vendaDe } from './data/items.js';
import { naEstacao } from './data/horta.js';
import { ESTACOES, estacaoDe } from './tempo.js';

const validQty = (n) => Number.isSafeInteger(n) && n > 0;

const KEEP = ['semente', 'enfeite', 'remedio', 'isca', 'horta']; // "vender tudo" não mexe nestes, nem no buquê (igual em ui.js)

export function createShop(ctx) {
  /** Ilha do Recomeço? Sem ctx.historia, é a vila. */
  const nova = () => ctx.historia?.ativa === true;
  const getItem = (id) => (Object.hasOwn(ITEMS, id) && (nova() || !ITEMS[id].historia) ? ITEMS[id] : null);
  const getShop = (id) => (Object.hasOwn(SHOPS, id) && (nova() || id !== 'cartola') ? SHOPS[id] : null);

  /** Quanto pagam por este item nesta ilha; 0 = não se vende. */
  const preco = (id) => { const item = getItem(id); return !item || item.fixo ? 0 : vendaDe(id, nova()); };
  /** Entra no "Vender achados"? */
  const achado = (id) => preco(id) > 0 && !KEEP.includes(ITEMS[id].tipo) && id !== 'bouquet' && !ITEMS[id].cidade;

  /** O que a loja vende agora: na vila, a lista de sempre; na história, com os extras e só as sementes de horta da estação. */
  function itens(shopId = 'lojinha') {
    const shop = getShop(shopId);
    if (!shop) return [];
    if (!nova()) return shop.itens;
    const estacao = ESTACOES[estacaoDe(ctx.state)].id;
    return [...shop.itens, ...(shop.historia ?? [])].filter((id) => (!ITEMS[id].horta || naEstacao(id, estacao))
      && !(shop.ate?.[id] && ctx.historia.pronta(shop.ate[id])));
  }

  /** Vende n unidades (em qualquer loja). Retorna false, sem mudar nada, se não puder. */
  function sell(id, n = 1) {
    const valor = preco(id);
    if (!valor || !validQty(n) || !((ctx.state.inv[id] || 0) >= n)) return false;
    if (!ctx.systems.takeItem(id, n)) return false;
    ctx.systems.addCoins(valor * n);
    ctx.events.emit('sell', { id, qtd: n });
    return true;
  }

  /** Compra n unidades numa loja. Retorna false, sem mudar nada, se não puder. */
  function buy(id, n = 1, shopId = 'lojinha') {
    const item = getItem(id);
    if (!item || !validQty(n) || !itens(shopId).includes(id) || !(item.compra > 0)) return false;
    const cost = item.compra * n;
    if (!(ctx.state.coins >= cost)) return false; // também recusa saldo inválido (NaN)
    ctx.systems.addCoins(-cost);
    ctx.systems.addItem(id, n);
    ctx.events.emit('buy', { id, qtd: n, loja: shopId });
    return true;
  }

  /** Vende tudo que foi coletado (ver achado). Retorna o ganho. */
  function sellAll() {
    let total = 0;
    for (const id of idsItens(nova())) {
      const n = achado(id) ? ctx.state.inv[id] || 0 : 0, valor = preco(id);
      if (sell(id, n)) total += valor * n;
    }
    return total;
  }

  return { open: (shopId = 'lojinha') => ctx.ui.shop(getShop(shopId) ? shopId : 'lojinha'), itens, preco, achado, sell, buy, sellAll };
}
