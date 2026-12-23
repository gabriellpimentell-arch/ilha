// Interface: relógio, moedas, aba de ferramentas, item na mão, conversa, janelas, editor da casa, avisos e toque.
// A estrutura fica em index.html e o visual em style.css; aqui só o comportamento.
import { ITEMS, SHOPS, PRIZES } from './data/items.js';
import { KINDS, clamp } from './core.js';
import { LOOK, LOOK_SLOTS } from './outfit.js';
import { icon, kindIcon } from './icons.js';

/** Ferramentas na ordem das teclas 1 a 5. */
export const TOOLS = [
  { id: 'hand', nome: 'Mão' },
  { id: 'shovel', nome: 'Pá' },
  { id: 'can', nome: 'Regador' },
  { id: 'net', nome: 'Rede' },
  { id: 'rod', nome: 'Vara' },
];
/** O que a pá faz, na ordem das teclas Z, X e C. */
const SHOVEL = [
  { id: 'raise', nome: 'Subir', tecla: 'Z' },
  { id: 'lower', nome: 'Abaixar', tecla: 'X' },
  { id: 'floor', nome: 'Piso', tecla: 'C' },
];
const COLUMNS = 6;          // blocos por linha na mochila, nas lojas e na coleção
const MIN_BLOCKS = 24;      // a mochila sempre mostra pelo menos isto
const DOUBLE = 0.4;         // s entre os dois toques que usam o item direto
const HOLD_WAIT = 0.35, HOLD_EVERY = 0.07; // s: segurar uma seta do editor repete

const LETTER = 0.035;       // s por letra na tela (o murmúrio sai a cada 2 letras = 0,07 s)
const COMMA = 0.12;         // pausa extra na pontuação
const TOAST = 2.8;          // s de cada aviso
const FADE = 0.2;           // s para escurecer e para clarear
const CONFIRM = new Set(['KeyE', 'Enter', 'NumpadEnter', 'Space']);
const DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const STEP = { ArrowUp: -1, ArrowLeft: -1, KeyW: -1, KeyA: -1, ArrowDown: 1, ArrowRight: 1, KeyS: 1, KeyD: 1 };

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

export function createUI(ctx) {
  const { state, events } = ctx;
  const root = $('ui');
  const play = (name) => ctx.audio?.play(name);
  const holdable = (id) => !!(ITEMS[id]?.planta || ITEMS[id]?.coloca);
  const owned = () => Object.keys(ITEMS).filter((id) => state.inv[id] > 0);
  const inside = () => ctx.mode === 'dentro';

  // ---------- botões: som, sem roubar o foco do teclado ----------
  root.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    if (b.id !== 'btUsar') play('ui_select'); // usar já tem o som da própria ação
  });

  // ---------- avisos ----------
  const toasts = [];
  function toast(msg) {
    if (!msg) return;
    const old = toasts.find((t) => t.msg === msg);
    if (old) { old.left = TOAST; return; }
    const node = el('div', { className: 'aviso', textContent: msg });
    $('avisos').append(node);
    toasts.push({ msg, node, left: TOAST });
    if (toasts.length > 3) toasts.shift().node.remove();
  }

  // ---------- escurecer a tela ----------
  const veil = { node: $('veu'), v: 0, goal: 0, active: false, dark: false, done: null };
  let fadeQueue = Promise.resolve();
  const veilTo = (goal) => new Promise((ok) => { veil.goal = goal; veil.done = ok; });

  /** Escurece, roda fn e clareia. Chamadas simultâneas esperam a vez. */
  function fade(fn) {
    if (veil.dark) return Promise.resolve().then(fn); // já está escuro: evita um esperar pelo outro
    const run = async () => {
      veil.active = true;
      releaseTouch();
      try {
        await veilTo(1);
        veil.dark = true;
        await fn?.();
      } finally {
        veil.dark = false;
        await veilTo(0);
        veil.active = false;
      }
    };
    const p = fadeQueue.then(run);
    fadeQueue = p.catch(() => {});
    return p;
  }

  function updateVeil(dt) {
    if (!veil.done) return;
    const d = dt / FADE;
    veil.v = veil.goal > veil.v ? Math.min(veil.goal, veil.v + d) : Math.max(veil.goal, veil.v - d);
    veil.node.style.opacity = veil.v;
    veil.node.style.pointerEvents = veil.v > 0 ? 'auto' : 'none';
    if (veil.v === veil.goal) {
      const ok = veil.done;
      veil.done = null;
      ok();
    }
  }

  // ---------- conversa ----------
  let talk = null; // { lines, i, n, t, choices, voz, sel, ready, resolve }

  /** Mostra as falas. Resolve com o índice da escolha, ou null. */
  function say({ name = '', lines = [], choices = null, voz = 1 }) {
    if (talk) endTalk(null);
    const list = lines.filter(Boolean);
    const opts = choices?.length ? choices : null;
    if (!list.length && !opts) return Promise.resolve(null);
    if (!list.length) list.push('...');
    releaseTouch();
    return new Promise((resolve) => {
      talk = { lines: list, i: 0, n: 0, t: 0, choices: opts, voz, sel: 0, ready: false, resolve };
      $('nome').textContent = name;
      $('nome').hidden = !name;
      $('conversa').hidden = false;
      root.classList.add('falando');
      startLine();
    });
  }

  function startLine() {
    talk.n = 0;
    talk.t = 0;
    talk.ready = false;
    $('escolhas').replaceChildren();
    $('seguir').hidden = true;
    drawLine();
  }

  function drawLine() {
    const text = talk.lines[talk.i];
    $('dito').textContent = text.slice(0, talk.n);
    $('porDizer').textContent = text.slice(talk.n); // invisível: segura o espaço e evita pulo de linha
    if (talk.n < text.length || talk.ready) return;
    talk.ready = true;
    if (talk.choices && talk.i === talk.lines.length - 1) {
      $('escolhas').replaceChildren(...talk.choices.map((c, i) => el('button', { textContent: c.texto, onclick: () => endTalk(i) })));
      markChoice();
    } else $('seguir').hidden = false;
  }

  const markChoice = () => [...$('escolhas').children].forEach((b, i) => b.classList.toggle('sel', i === talk.sel));

  function updateTalk(dt) {
    if (!talk || talk.ready) return;
    const text = talk.lines[talk.i];
    talk.t += dt;
    let moved = false;
    while (talk.t >= LETTER && talk.n < text.length) {
      talk.t -= LETTER;
      const ch = text[talk.n++];
      moved = true;
      if (talk.n % 2 || ch === '?') ctx.audio?.voice(ch, talk.voz);
      if (',.!?;:'.includes(ch) && text[talk.n] === ' ') talk.t -= COMMA;
    }
    if (moved) drawLine();
  }

  function advance() {
    if (!talk) return;
    if (!talk.ready) {
      talk.n = talk.lines[talk.i].length;
      drawLine();
    } else if (talk.i < talk.lines.length - 1) {
      talk.i++;
      startLine();
    } else if (!talk.choices) endTalk(null);
  }

  function endTalk(result) {
    const t = talk;
    if (!t) return;
    talk = null;
    $('conversa').hidden = true;
    root.classList.remove('falando');
    t.resolve(result);
  }

  $('conversa').addEventListener('click', (e) => { if (!e.target.closest('button')) advance(); });

  function talkKey(e) {
    const dir = STEP[e.code];
    const choosing = talk.ready && $('escolhas').children.length > 0;
    if (dir && choosing) {
      talk.sel = (talk.sel + dir + talk.choices.length) % talk.choices.length;
      markChoice();
      play('ui_select');
    } else if (!e.repeat && CONFIRM.has(e.code)) {
      if (choosing) { play('ui_select'); endTalk(talk.sel); } else advance();
    } else if (!e.repeat && e.code === 'Escape') {
      if (choosing) endTalk(null); else advance();
    }
  }

  // ---------- janelas ----------
  let win = null; // { draw, sel, onClose }

  /** opts.lado: janela encostada na lateral, sem escurecer o jogo. opts.blocos: grade que rola, detalhe fixo. opts.onClose: chamado ao fechar. */
  function openWindow(title, draw, sel = 1, opts = {}) {
    if (talk || veil.active || editing) return false; // nada abre por cima de conversa, troca de cena ou edição
    releaseTouch();
    togglePanel(false);
    if (!win) play('ui_open');
    win?.onClose?.();
    win = { draw, sel, onClose: opts.onClose }; // 0 é o botão de fechar
    $('titulo').textContent = title;
    $('fundo').classList.toggle('lado', !!opts.lado);
    $('janela').classList.toggle('blocos', !!opts.blocos);
    root.classList.toggle('vestindo', !!opts.lado);
    $('fundo').hidden = false;
    $('corpo').replaceChildren();
    refresh();
    return true;
  }
  function closeWindow() {
    if (!win) return;
    const done = win.onClose;
    win = null;
    $('fundo').hidden = true;
    root.classList.remove('vestindo');
    play('ui_close');
    done?.();
  }
  /** Redesenha a janela mantendo a rolagem e o botão marcado. */
  function refresh() {
    if (!win) return;
    const scroller = () => $('corpo').querySelector('.rola') ?? $('corpo');
    const top = scroller().scrollTop;
    $('corpo').replaceChildren(...win.draw().filter(Boolean));
    scroller().scrollTop = top;
    markButton(false);
  }
  const winButtons = () => [...$('janela').querySelectorAll('button:not(:disabled)')];
  function markButton(scroll = true) {
    const list = winButtons();
    win.sel = clamp(win.sel, 0, list.length - 1);
    list.forEach((b, i) => b.classList.toggle('sel', i === win.sel));
    if (scroll) list[win.sel].scrollIntoView({ block: 'nearest' });
  }
  /** Botão mais próximo na direção da seta (as janelas têm grades, não só listas). */
  function neighbor(list, from, [dx, dz]) {
    const a = list[from].getBoundingClientRect();
    let best = -1, score = Infinity;
    list.forEach((b, i) => {
      if (i === from) return;
      const r = b.getBoundingClientRect();
      // distância entre as bordas na direção da seta, e desvio para o lado
      const ahead = dx ? (dx > 0 ? r.left - a.right : a.left - r.right) : (dz > 0 ? r.top - a.bottom : a.top - r.bottom);
      if (ahead < -4) return;
      const side = dx ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right);
      const drift = dx ? Math.abs(r.top + r.height / 2 - a.top - a.height / 2) : Math.abs(r.left + r.width / 2 - a.left - a.width / 2);
      if (dx && side > 0) return; // para os lados, só na mesma linha
      const d = ahead + side * 2 + drift * 0.3;
      if (d < score) { score = d; best = i; }
    });
    return best;
  }

  function windowKey(e) {
    const dir = STEP[e.code];
    if (dir) {
      const buttons = winButtons();
      // Só há o botão de fechar (ex.: objetivos): as setas rolam a lista.
      if (buttons.length === 1) { $('corpo').scrollTop += dir * 60; return; }
      const next = neighbor(buttons, win.sel, DIRS[e.code]);
      win.sel = next >= 0 ? next : (win.sel + dir + buttons.length) % buttons.length;
      const picked = winButtons()[win.sel];
      if (picked.matches('.bloco')) picked.pick(); // andar pela grade já mostra o item
      markButton();
    } else if (e.repeat) return;
    else if (CONFIRM.has(e.code)) {
      const b = winButtons()[win.sel];
      if (b?.confirm) { play('ui_select'); b.confirm(); } else b?.click();
    } else if (e.code === 'Escape') closeWindow();
  }
  // Clicar com o mouse também leva a marca do teclado. Vem antes do onclick do botão.
  $('janela').addEventListener('click', (e) => {
    const i = win ? winButtons().indexOf(e.target.closest('button')) : -1;
    if (i >= 0) { win.sel = i; markButton(false); }
  }, true);
  $('fechar').onclick = closeWindow;
  $('fundo').addEventListener('click', (e) => { if (e.target === $('fundo')) closeWindow(); });

  const pic = (id, px, className = 'desenho') => el('span', { className, innerHTML: icon(id, px) });
  // Linha de lista: desenho, nome, detalhe e um botão opcional.
  const row = (art, name, detail, button) => el('div', { className: 'linha' }, art,
    el('span', { className: 'texto' }, el('b', { textContent: name }), el('small', { textContent: detail })),
    button || '');
  const heading = (text) => el('h3', { textContent: text });
  const note = (text) => el('p', { className: 'nota', textContent: text });
  const coins = (n) => el('span', { className: 'preco' }, el('span', { className: 'moeda' }), ` ${n}`);
  const balance = () => el('b', { className: 'saldo', ariaLabel: `Você tem ${state.coins} moedas` }, coins(state.coins));
  const action = (text, onclick, className = 'acao') => el('button', { textContent: text, className, onclick });

  /** Abas no topo da janela. list = [[id, nome]]; extra vai no canto direito. */
  const tabs = (list, current, choose, extra) => el('div', { className: 'abas', role: 'tablist' },
    ...list.map(([id, nome]) => el('button', {
      textContent: nome, role: 'tab', className: id === current ? 'ativo' : '', ariaSelected: String(id === current),
      onclick: () => { choose(id); $('corpo').replaceChildren(); refresh(); }, // aba nova começa do alto
    })), extra || '');

  /** Um quadradinho. pick: mostrar no detalhe; confirm: Enter no teclado (o clique só seleciona). */
  function block({ id, label, tag, badge, ghost, chosen, pick, confirm }) {
    const b = el('button', {
      className: `bloco${chosen ? ' ativo' : ''}${ghost ? ' sombra' : ''}`, title: label, ariaLabel: label, ariaPressed: String(!!chosen),
      innerHTML: icon(id, 44), onclick: pick,
    });
    if (tag !== undefined) b.append(el('i', { textContent: tag }));
    if (badge !== undefined) b.append(coins(badge));
    b.pick = pick;
    b.confirm = confirm;
    return b;
  }
  /** Grade que rola em cima (ou à esquerda) e o detalhe do escolhido, sempre à vista. */
  function pane(blocks, detail, min = 0) {
    const total = Math.max(min, Math.ceil(blocks.length / COLUMNS) * COLUMNS);
    const empty = Array.from({ length: total - blocks.length }, () => el('span', { className: 'bloco vazio' }));
    return el('div', { className: 'painel' },
      el('div', { className: 'rola' }, el('div', { className: 'grade' }, ...blocks, ...empty)),
      el('div', { className: 'detalhe' }, ...detail.filter(Boolean)));
  }
  const about = (id, name, text, ghost) => el('div', { className: 'sobre' }, pic(id, 56, ghost ? 'desenho sombra' : 'desenho'),
    el('div', {}, el('b', { textContent: name }), el('small', { textContent: text })));
  const buttons = (...list) => el('div', { className: 'botoes' }, ...list.filter(Boolean));
  /** Leva a marca do teclado ao primeiro botão do detalhe. */
  function toDetail() {
    const i = winButtons().findIndex((b) => b.closest('.detalhe'));
    if (i >= 0) { win.sel = i; markButton(); }
  }
  const keep = (list, id) => (list.includes(id) ? id : list[0] ?? null);

  // ---------- mochila: um item por bloco ----------
  /** O que clicar no item faz agora: { texto } se dá para usar, { aviso } se não. */
  function itemAction(id) {
    const it = ITEMS[id];
    const friend = ctx.interact.giftFor(id); // vizinho perto que ainda pode ganhar presente hoje
    if (friend) return { texto: `Dar para ${friend.data.nome}` };
    if (it.tipo === 'fruta' || it.tipo === 'lanche') return { texto: 'Comer' };
    if (id === 'bouquet') return { aviso: 'É um presente. Chegue perto de um vizinho (um presente por dia).' };
    if (it.tipo === 'isca') return { aviso: 'É usada sozinha quando você pesca.' };
    if (id !== 'med_adubo' && it.tipo === 'remedio') return { texto: 'Usar' };
    if (id === 'med_adubo' || holdable(id) || it.tipo === 'bicho') {
      if (inside()) return { aviso: 'Só dá para usar lá fora.' };
      return { texto: holdable(id) ? 'Segurar' : it.tipo === 'bicho' ? 'Soltar' : 'Usar' };
    }
    return { aviso: 'Dá para vender em qualquer loja.' };
  }

  function useItem(id) {
    if (!itemAction(id).texto) { play('error'); return; }
    closeWindow(); // o jogo só aceita ações com a janela fechada, e assim dá para ver a animação
    Promise.resolve(ctx.interact.useItem(id)).then((r) => { if (r?.ok === false) toast(r.reason); });
    drawHud();
  }

  let bagItem = null;
  function bag() {
    let last = { id: null, at: 0 };
    openWindow('Mochila', () => {
      const list = owned();
      bagItem = keep(list, bagItem);
      const act = bagItem && itemAction(bagItem);
      return [pane(list.map((id) => block({
        id, label: `${ITEMS[id].nome}, ${state.inv[id]}`, tag: state.inv[id], chosen: id === bagItem,
        pick: (e) => {
          const now = performance.now() / 1000;
          if (e && last.id === id && now - last.at < DOUBLE) { useItem(id); return; }
          if (e) last = { id, at: now };
          bagItem = id;
          refresh();
        },
        confirm: () => useItem(id),
      })), bagItem ? [
        about(bagItem, ITEMS[bagItem].nome, ITEMS[bagItem].desc),
        act.texto ? buttons(action(act.texto, () => useItem(bagItem))) : note(act.aviso),
      ] : [note('Vazia por enquanto. Conchas, frutas, peixes e bichinhos vêm parar aqui.')], MIN_BLOCKS)];
    }, 1, { blocos: true });
  }

  // ---------- lojas ----------
  const KEEP = new Set(['semente', 'enfeite', 'remedio', 'isca']); // "Vender achados" não mexe nestes (nem no buquê)
  const isFind = (id) => !KEEP.has(ITEMS[id].tipo) && id !== 'bouquet';

  function shop(shopId = 'lojinha') {
    const store = SHOPS[shopId] ?? SHOPS.lojinha;
    let tab = 'comprar', item = null;
    const failed = (msg) => { toast(msg); play('error'); };
    const sell = (id, n) => { if (!ctx.shop.sell(id, n)) failed('Não deu para vender.'); refresh(); };
    const buy = (id, n) => { if (!ctx.shop.buy(id, n, shopId)) failed('Faltam moedas.'); refresh(); };
    const price = (text, value, onclick, className = 'acao') => {
      const b = action(`${text} `, onclick, className);
      b.append(coins(value));
      return b;
    };
    const choose = (id) => () => { item = id; refresh(); };

    function buying() {
      item = keep(store.itens, item);
      const it = ITEMS[item], have = state.inv[item] ?? 0;
      const offer = (n) => price(n > 1 ? `${n} por` : 'Comprar por', it.compra * n, () => buy(item, n), state.coins >= it.compra * n ? 'acao' : 'acao caro');
      return pane(store.itens.map((id) => block({
        id, label: `${ITEMS[id].nome}, ${ITEMS[id].compra} moedas`, badge: ITEMS[id].compra, chosen: id === item, pick: choose(id), confirm: toDetail,
      })), [
        about(item, it.nome, `${it.desc} Você tem ${have}.`),
        buttons(offer(1), offer(5)),
      ]);
    }
    function selling() {
      const list = owned().filter((id) => ITEMS[id].venda > 0);
      item = keep(list, item);
      if (!item) return note('Nada para vender ainda. Que tal sacudir uma árvore ou pescar?');
      const it = ITEMS[item], n = state.inv[item];
      const gain = list.filter(isFind).reduce((s, id) => s + ITEMS[id].venda * state.inv[id], 0);
      return pane(list.map((id) => block({
        id, label: `${ITEMS[id].nome}, ${state.inv[id]}, vale ${ITEMS[id].venda}`, tag: state.inv[id], badge: ITEMS[id].venda,
        chosen: id === item, pick: choose(id), confirm: toDetail,
      })), [
        about(item, it.nome, it.desc),
        buttons(price('Vender 1 por', it.venda, () => sell(item, 1)), n > 1 && price(`Vender ${n} por`, it.venda * n, () => sell(item, n))),
        gain > 0 && buttons(price('Vender achados por', gain, () => { toast(`+${ctx.shop.sellAll()} moedas`); win.sel = 0; refresh(); }, 'suave')),
      ]);
    }
    openWindow(store.nome, () => [
      tabs([['comprar', 'Comprar'], ['vender', 'Vender']], tab, (id) => { tab = id; item = null; }, balance()),
      tab === 'comprar' ? buying() : selling(),
    ], 0, { blocos: true }); // começa em "Fechar": apertar E sem querer não vende nem compra
  }

  // ---------- coleção (álbum de peixes e bichos) ----------
  const SPECIES = { peixe: 'Peixes', bicho: 'Bichos' };
  const speciesOf = (tipo) => Object.keys(ITEMS).filter((id) => ITEMS[id].tipo === tipo);
  const hours = ([a, b]) => `das ${a}h às ${b}h`;
  const PLACE = { mar: 'no mar', lago: 'no lago', tudo: 'no mar e no lago' };
  const clue = (it) => (it.tipo === 'peixe'
    ? `Vive ${PLACE[it.onde]}${it.horas ? `, ${hours(it.horas)}` : ', a qualquer hora'}.`
    : 'Pegue com a rede. Chegue devagarinho!');

  /** mayor: aberta pelo prefeito, que é quem entrega os prêmios. */
  function collection({ mayor = true } = {}) {
    let tab = 'peixe';
    const chosen = {};
    const caught = () => Object.keys(state.album ?? {}).filter((id) => ITEMS[id] && state.album[id] > 0);

    function species() {
      const list = speciesOf(tab);
      const id = keep(list, chosen[tab]), it = ITEMS[id], n = state.album?.[id] ?? 0;
      return pane(list.map((k) => {
        const times = state.album?.[k] ?? 0;
        return block({
          id: k, label: times ? `${ITEMS[k].nome}, ${times}` : 'Ainda não encontrado', tag: times || undefined, ghost: !times,
          chosen: k === id, pick: () => { chosen[tab] = k; refresh(); },
        });
      }), [
        about(id, n ? it.nome : '???', n ? `${it.desc} ${clue(it)}` : clue(it), !n),
        note(n ? `Você já pegou ${n}.` : 'Ainda não apareceu na sua coleção.'),
      ]);
    }
    function prizes() {
      const count = caught().length;
      const done = (p) => !!state.prizes?.[p.marco];
      const ready = PRIZES.some((p) => count >= p.marco && !done(p));
      const claim = () => {
        const got = ctx.systems.claimPrizes() ?? [];
        if (got.length) { toast('Prêmios guardados na mochila!'); play('goal'); }
        refresh();
      };
      return el('div', { className: 'rola' },
        note(`Você já encontrou ${count} de ${speciesOf('peixe').length + speciesOf('bicho').length} espécies.`),
        ready && (mayor ? action('Receber prêmios', claim, 'cheio acao') : note('Tem prêmio esperando! Fale com o prefeito, na prefeitura.')) || '',
        ...PRIZES.map((p) => {
          const r = row(pic('ui_star', 30), `${p.marco} espécies`, done(p) ? 'Recebido!' : `Prêmio: ${prizeText(p)}.`,
            el('span', { className: 'conta', textContent: `${Math.min(count, p.marco)}/${p.marco}` }));
          r.classList.toggle('feito', done(p));
          return r;
        }));
    }
    const count = (tipo) => `${SPECIES[tipo]} ${speciesOf(tipo).filter((id) => state.album?.[id] > 0).length}/${speciesOf(tipo).length}`;
    openWindow('Coleção', () => [
      tabs([['peixe', count('peixe')], ['bicho', count('bicho')], ['premios', 'Prêmios']], tab, (id) => { tab = id; }),
      tab === 'premios' ? prizes() : species(),
    ], 1, { blocos: true });
  }

  // ---------- guarda-roupa: cada escolha vale na hora e é salva ----------
  let wardrobeTab = LOOK_SLOTS[0];
  /** spot: onde o jogador fica para se ver (opcional). */
  function wardrobe(spot) {
    const player = ctx.player;
    const choose = (change) => {
      player.setLook({ ...state.look, ...change });
      // ao mexer nos olhos eles ficam abertos, para se ver a escolha
      const eyes = wardrobeTab === 'eyes' ? 'aberto' : 'feliz';
      player.rig.mood({ eyes, mouth: 'risada', cheeks: 'forte' }, 0.7);
      refresh();
    };
    const draw = () => {
      const slot = wardrobeTab, L = LOOK[slot], look = state.look;
      return [
        tabs(LOOK_SLOTS.map((s) => [s, LOOK[s].nome]), slot, (id) => { wardrobeTab = id; }),
        el('div', { className: 'rola' },
          heading('Estilo'),
          el('div', { className: 'estilos' }, ...L.estilos.map(([id, nome]) => el('button', {
            textContent: nome, className: look[slot] === id ? 'ativo' : '', ariaPressed: String(look[slot] === id),
            onclick: () => choose({ [slot]: id }),
          }))),
          heading('Cor'),
          el('div', { className: 'cores' }, ...L.cores.map(([hex, nome]) => el('button', {
            className: look[L.cor] === hex ? 'cor ativo' : 'cor', title: nome,
            ariaLabel: `${L.nome}: ${nome}`, ariaPressed: String(look[L.cor] === hex),
            style: `--c:${hex}`, onclick: () => choose({ [L.cor]: hex }),
          })))),
      ];
    };
    // o jogador vira para a câmera e ela chega perto; a janela fica do lado (ou embaixo, em tela em pé)
    const wide = innerWidth > innerHeight * 1.1;
    const opened = openWindow('Guarda-roupa', draw, 1, {
      lado: true, blocos: true,
      onClose: () => { player.rig.still = false; ctx.cam.focus(null); },
    });
    if (!opened) return;
    player.rig.still = true; // olhando para a câmera, para ver a escolha
    if (spot) player.teleport(spot.x, spot.z, 0);
    else player.rot = 0;
    const p = player.pos;
    // tela deitada: personagem à esquerda da janela; em pé: acima dela (a janela ocupa a metade de baixo)
    if (wide) ctx.cam.focus(p.x + 0.55, p.y + 0.85, p.z, { dist: 4.4 });
    else ctx.cam.focus(p.x, p.y - 0.6, p.z, { dist: 6.4 });
  }

  // As dicas citam o botão e a tecla: "toque em Agir (E)". No toque, a tecla some.
  const KEY_HINT = / \((?:[A-Z]|\d|Espaço)\)/g;
  function touchGoal(goal) {
    if (!goal || !root.classList.contains('toque')) return goal;
    return { ...goal, dica: goal.dica.replace(KEY_HINT, '') };
  }

  const prizeText = ({ coins: money, inv } = {}) => [
    money && `${money} moedas`,
    ...Object.entries(inv ?? {}).map(([id, n]) => `${n}x ${ITEMS[id]?.nome ?? id}`),
  ].filter(Boolean).join(', ');

  const goals = () => openWindow('Objetivos', () => [
    note('Sem pressa: faça na ordem que quiser.'),
    ...ctx.progress.list().map(({ goal, valor, feito }) => {
      const r = row(pic('ui_star', 30), goal.titulo, feito ? 'Feito!' : `${touchGoal(goal).dica} Prêmio: ${prizeText(goal.premio)}.`,
        el('span', { className: 'conta', textContent: `${valor}/${goal.alvo}` }));
      r.classList.toggle('feito', feito);
      return r;
    }),
  ]);

  const HELP = [
    ['Andar', 'WASD ou setas (Shift corre)'],
    ['Agir', 'E: conversar, colher, entrar, comprar'],
    ['Usar o que está na mão', 'Espaço (segure com a pá)'],
    ['Mochila', 'I. Clique no item para usar'],
    ['Ferramentas', '1 mão, 2 pá, 3 regador, 4 rede, 5 vara'],
    ['Com a pá', 'Z sobe, X abaixa, C troca o piso'],
    ['Trocar piso ou item na mão', 'Q e R'],
    ['Coleção, objetivos, som', 'B, O, M'],
    ['Editar a casa', 'Q e E escolhem, setas movem, R gira'],
    ['Aproximar a câmera', 'Roda do mouse'],
  ];
  const HELP_TOUCH = [
    ['Andar', 'Arraste o direcional (até a borda corre)'],
    ['Agir', 'Conversar, colher, entrar, comprar'],
    ['Usar', 'Usa o que está na mão (segure com a pá)'],
    ['Mochila', 'Toque no item para usar'],
    ['Ferramentas', 'Botão acima de Usar. A pá mexe nos blocos'],
    ['Aproximar a câmera', 'Pinça com dois dedos'],
  ];
  const help = () => openWindow('Ajuda', () => [
    ...(root.classList.contains('toque') ? HELP_TOUCH : HELP).map(([a, b]) => el('div', { className: 'ajuda' }, el('b', { textContent: a }), el('span', { textContent: b }))),
    note('Pescar: com a vara, use de frente para a água. Quando a boia afundar, use de novo.'),
    note('Bichinhos: com a rede, chegue perto e use. Tudo vai para a mochila.'),
    note('Com a mão vazia, "Usar" guarda enfeites e arranca plantas e pedras. Plantas só crescem na grama.'),
    note('Dentro de casa, "Editar casa" muda os móveis de lugar.'),
    action('Ver objetivos', goals, 'cheio'),
    action('Voltar para casa', () => { closeWindow(); ctx.goHome?.(); }, 'cheio'),
    action('Recomeçar do zero', askReset, 'cheio perigo'),
  ]);


  const askReset = () => openWindow('Recomeçar?', () => [
    note('A ilha, a mochila e as amizades voltam ao começo. Não dá para desfazer.'),
    el('button', { className: 'cheio', textContent: 'Não, continuar jogando', onclick: closeWindow }),
    el('button', {
      className: 'cheio perigo', textContent: 'Sim, apagar tudo',
      onclick: () => { ctx.save?.reset(); location.reload(); },
    }),
  ]);

  // ---------- ferramentas, pá e item na mão ----------
  const pressed = (b, on) => { b.classList.toggle('ativa', on); b.setAttribute('aria-pressed', on); };
  const toolButton = (art, nome, tecla, onclick) => el('button', {
    className: 'ferramenta', title: `${nome} (${tecla})`, ariaLabel: nome,
    innerHTML: `${icon(art, 32)}<span>${nome}</span><kbd>${tecla}</kbd>`, onclick,
  });
  const toolButtons = TOOLS.map((t, i) => toolButton(`tool_${t.id}`, t.nome, i + 1, () => setTool(t.id)));
  const shovelButtons = SHOVEL.map((m) => toolButton(`ui_${m.id}`, m.nome, m.tecla, () => setShovel(m.id)));
  const floorButtons = KINDS.map((k, i) => el('button', {
    className: 'piso', title: k.nome, ariaLabel: `Piso: ${k.nome}`, innerHTML: kindIcon(i), onclick: () => setFloor(i),
  }));
  const floorName = el('b');
  $('painelFerramentas').append(...toolButtons);
  $('modosPa').append(...shovelButtons);
  $('pisos').append(floorName, el('div', {}, ...floorButtons));

  let panelOpen = false;
  function togglePanel(open = !panelOpen) {
    if (open === panelOpen) return;
    panelOpen = open;
    drawHud();
  }
  $('btFerramentas').onclick = () => togglePanel();
  $('tela').addEventListener('pointerdown', () => togglePanel(false));

  const touched = () => { ctx.save?.mark(); drawHud(); };
  /** Escolhe a ferramenta; o que estava na mão volta para a mochila. */
  function setTool(id) {
    state.tool = id;
    state.hold = null;
    panelOpen = false;
    ctx.player?.setTool(id);
    touched();
  }
  function setShovel(mode) {
    state.shovel = mode;
    if (state.tool !== 'shovel' || state.hold) setTool('shovel');
    else touched();
  }
  function setFloor(kind) {
    state.floor = kind;
    touched();
  }
  /** Q e R: troca o item na mão ou o piso. */
  function cycle(dir) {
    if (state.hold) {
      const list = owned().filter(holdable);
      state.hold = list[(list.indexOf(state.hold) + dir + list.length) % list.length];
    } else if (state.tool === 'shovel' && state.shovel === 'floor') {
      state.floor = (state.floor + dir + KINDS.length) % KINDS.length;
    } else return;
    play('ui_select');
    touched();
  }
  $('btGuardar').onclick = () => setTool('hand');

  // ---------- editor da casa ----------
  let editing = false;
  let holding = null; // seta apertada: { dx, dz, t }

  function startEdit() {
    if (!inside() || !ctx.interior.edit || editing || talk || win || veil.active || ctx.switching || ctx.player.busy) return;
    if (ctx.player.rig.playing === 'sleep') return;
    releaseTouch();
    ctx.interior.edit.onChange = drawEditor;
    ctx.interior.edit.start();
    if (!ctx.interior.edit.active) return;
    editing = true;
    root.classList.add('editando');
    $('editor').hidden = false;
    prompt(null);
    play('ui_open');
    drawEditor();
  }
  function stopEdit() {
    if (!editing) return;
    editing = false;
    holding = null;
    ctx.interior.edit.stop();
    root.classList.remove('editando');
    $('editor').hidden = true;
    play('ui_close');
  }
  /** info: aviso do editor, { reason } quando o lugar não serve. */
  function drawEditor(info) {
    const on = !!ctx.interior.edit.selected;
    $('editorDica').textContent = info?.reason ? info.reason : on
      ? `${ctx.interior.edit.label}: arraste ou use as setas.`
      : `Toque em um móvel para mudar de lugar${root.classList.contains('toque') ? '' : ' (ou Q e E)'}.`;
    for (const b of $('editor').querySelectorAll('[data-movel]')) b.disabled = !on;
    if (!on) holding = null;
  }
  const nudge = (dx, dz) => ctx.interior.edit.move(dx, dz);
  /** Escolhe o móvel anterior ou o próximo, para quem usa só o teclado. */
  function nextPiece(dir) {
    const { items, selected } = ctx.interior.edit;
    const i = items.findIndex((it) => it.id === selected);
    ctx.interior.edit.pick(items[i < 0 ? 0 : (i + dir + items.length) % items.length].id);
    play('ui_select');
  }
  function turn() {
    if (ctx.interior.edit.selected) ctx.interior.edit.rotate();
  }
  for (const b of $('editor').querySelectorAll('[data-seta]')) {
    const [dx, dz] = b.dataset.seta.split(',').map(Number);
    b.addEventListener('pointerdown', (e) => {
      if (e.button || b.disabled) return;
      b.setPointerCapture(e.pointerId);
      holding = { dx, dz, t: HOLD_WAIT };
      nudge(dx, dz);
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { holding = null; });
    b.onclick = (e) => { if (!e.detail) nudge(dx, dz); }; // Tab + Enter
  }
  function updateEditor(dt) {
    if (!holding) return;
    holding.t -= dt;
    if (holding.t > 0) return;
    holding.t = HOLD_EVERY;
    nudge(holding.dx, holding.dz);
  }
  $('btGirar').innerHTML = `${icon('ui_rotate', 26)}<span>Girar</span>`;
  $('btGirar').onclick = turn;
  $('btRestaurar').innerHTML = `${icon('ui_reset', 26)}<span>Restaurar</span>`;
  $('btRestaurar').onclick = () => { ctx.interior.edit.reset(); drawEditor(); };
  $('btPronto').innerHTML = `${icon('ui_check', 26)}<span>Pronto</span>`;
  $('btPronto').onclick = stopEdit;
  $('btEditar').innerHTML = `${icon('ui_edit', 28)}<span>Editar casa</span>`;
  $('btEditar').onclick = startEdit;

  // ---------- painel fixo (só mexe no DOM quando algo muda) ----------
  const shown = {};
  const changed = (key, value) => shown[key] !== value && ((shown[key] = value), true);

  function drawHud() {
    const clock = ctx.systems.clock();
    if (changed('clock', clock)) $('hora').textContent = clock;
    if (changed('day', state.day)) $('dia').textContent = `Dia ${state.day}`;
    const night = ctx.systems.isNight();
    if (changed('night', night)) $('astro').className = night ? 'lua' : 'sol';
    if (changed('coins', state.coins)) $('qtdMoedas').textContent = state.coins;

    const now = ctx.progress?.atual();
    const text = now ? now.goal.titulo + (now.goal.alvo > 1 ? ` (${now.valor}/${now.goal.alvo})` : '') : 'Tudo feito! Aproveite a ilha.';
    if (changed('goal', text)) $('objTexto').textContent = text;

    if (changed('muted', state.muted)) {
      $('btSom').innerHTML = icon(state.muted ? 'ui_mute' : 'ui_sound', 28);
      $('btSom').setAttribute('aria-pressed', state.muted);
    }
    drawTools();
  }

  function drawTools() {
    if (state.hold && !(state.inv[state.hold] > 0)) state.hold = null; // acabou
    const { tool, shovel, floor, hold } = state;
    const digging = tool === 'shovel' && !hold;
    const art = hold ?? (digging ? `ui_${shovel}` : `tool_${tool}`);

    if (changed('place', inside())) {
      $('ferragem').hidden = inside();
      $('btEditar').hidden = !inside() || !ctx.interior.edit; // só a sua casa
      if (inside()) panelOpen = false;
    }
    if (changed('panel', panelOpen)) {
      $('painelFerramentas').hidden = !panelOpen;
      $('btFerramentas').setAttribute('aria-expanded', panelOpen);
    }
    if (changed('tool', `${tool}|${hold}`)) {
      TOOLS.forEach((t, i) => pressed(toolButtons[i], t.id === tool && !hold));
      $('btFerramentas').innerHTML = `${icon(`tool_${tool}`, 32)}<span>Ferramentas</span>`;
    }
    if (changed('digging', digging && !panelOpen)) $('modosPa').hidden = !shown.digging;
    if (changed('shovel', shovel)) SHOVEL.forEach((m, i) => pressed(shovelButtons[i], m.id === shovel));
    if (changed('paving', shown.digging && shovel === 'floor')) $('pisos').hidden = !shown.paving;
    if (changed('floor', floor)) {
      floorButtons.forEach((b, i) => pressed(b, i === floor));
      floorName.textContent = KINDS[floor]?.nome ?? '';
    }
    if (changed('hold', hold && !panelOpen ? `${hold}|${state.inv[hold]}` : '')) {
      $('naMao').hidden = !shown.hold;
      if (shown.hold) $('naMaoTexto').textContent = `${ITEMS[hold].nome} x${state.inv[hold]}`;
    }
    if (changed('art', art)) $('btUsarIcone').innerHTML = icon(art, 40);
    // Texto curto do que "Usar" faria agora; sem nada para usar, o botão fica apagado.
    const label = ctx.interact?.usingLabel || '';
    if (changed('using', label)) {
      $('btUsar').classList.toggle('apagado', !label);
      $('btUsarTexto').textContent = label.split(' ')[0] || 'Usar';
      $('btUsar').setAttribute('aria-label', label || 'Usar');
      $('btUsar').title = `${label || 'Usar'} (Espaço)`;
    }
  }

  function toggleMute() {
    ctx.audio.setMuted(!state.muted);
    ctx.save?.mark();
    drawHud();
  }
  const album = () => collection({ mayor: false });
  $('btMochila').innerHTML = icon('ui_bag', 30);
  $('btMochila').onclick = bag;
  $('btColecao').innerHTML = icon('ui_book', 30);
  $('btColecao').onclick = album;
  $('btSom').onclick = toggleMute;
  $('btAjuda').textContent = '?';
  $('btAjuda').onclick = help;
  $('objetivo').onclick = goals;
  $('dica').onclick = () => ctx.interact?.act();

  let promptText = null;
  function prompt(text) {
    if (text === promptText) return;
    promptText = text;
    $('dica').hidden = !text;
    $('btAgir').classList.toggle('apagado', !text);
    if (text) $('dicaTexto').textContent = text;
  }


  events.on('goal', ({ goal }) => toast(`${goal.titulo}: feito! Ganhou ${prizeText(goal.premio)}.`));

  // ---------- toque ----------
  const touch = (ctx.touch = { x: 0, z: 0, use: false });
  const stick = $('direcional'), knob = $('pino');
  const reach = () => stick.offsetWidth * 0.36; // px do centro até a borda
  let stickId = null;

  function moveStick(e) {
    const r = stick.getBoundingClientRect(), REACH = reach();
    let x = (e.clientX - r.left - r.width / 2) / REACH;
    let z = (e.clientY - r.top - r.height / 2) / REACH;
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    knob.style.transform = `translate(${x * REACH}px, ${z * REACH}px)`;
    touch.x = len < 0.18 ? 0 : x;
    touch.z = len < 0.18 ? 0 : z;
  }
  function releaseStick() {
    stickId = null;
    touch.x = touch.z = 0;
    knob.style.transform = '';
  }
  function releaseTouch() {
    releaseStick();
    touch.use = false;
  }
  stick.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    togglePanel(false);
    moveStick(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(name, (e) => { if (e.pointerId === stickId) releaseStick(); });
    $('btUsar').addEventListener(name, () => { touch.use = false; });
  }
  $('btUsar').addEventListener('pointerdown', (e) => {
    if (e.button) return;
    togglePanel(false);
    $('btUsar').setPointerCapture(e.pointerId);
    touch.use = true;
    ctx.interact?.useTool();
  });
  // "Agir" usa click: se abrisse a janela no toque inicial, o mesmo dedo a fecharia ao soltar.
  $('btUsar').onclick = (e) => { if (!e.detail) ctx.interact?.useTool(); }; // Tab + Enter
  $('btAgir').onclick = () => ctx.interact?.act();
  root.addEventListener('contextmenu', (e) => e.preventDefault()); // segurar o botão não abre menu

  if (matchMedia('(pointer: coarse)').matches) root.classList.add('toque');
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') root.classList.add('toque'); });

  // ---------- teclado (main.js repassa; devolve true se a tecla já foi usada) ----------
  function editorKey(e) {
    const step = DIRS[e.code];
    if (step) nudge(...step);
    else if (e.repeat) return;
    else if (e.code === 'KeyR') turn();
    else if (e.code === 'KeyQ' || e.code === 'KeyE') nextPiece(e.code === 'KeyQ' ? -1 : 1);
    else if (e.code === 'Escape') stopEdit();
  }

  function key(e) {
    root.classList.remove('toque');
    // Botão focado com Tab: deixa o navegador clicar nele.
    if (e.target?.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) return true;
    if (veil.active || talk || win || editing) {
      if (STEP[e.code] || CONFIRM.has(e.code) || e.code === 'Escape') e.preventDefault();
      if (veil.active) return true;
      if (talk) talkKey(e); else if (win) windowKey(e); else editorKey(e);
      return true;
    }
    if (e.repeat) return false;
    const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)?.[1];
    const mode = { KeyZ: 'raise', KeyX: 'lower', KeyC: 'floor' }[e.code];
    if (n || mode) {
      if (inside()) { toast('Ferramentas só lá fora.'); return true; }
      play('ui_select');
      if (n) setTool(TOOLS[n - 1].id); else setShovel(mode);
      return true;
    }
    if (e.code === 'KeyQ' || e.code === 'KeyR') {
      if (!inside()) cycle(e.code === 'KeyQ' ? -1 : 1);
      return true;
    }
    if (e.code === 'Escape' && panelOpen) { togglePanel(false); return true; }
    const action = { KeyI: bag, KeyO: goals, KeyB: album, KeyH: help, Escape: help, KeyM: toggleMute }[e.code];
    action?.();
    return !!action;
  }


  // ---------- quadro a quadro ----------
  let tick = 0;
  function update(dt) {
    updateVeil(dt);
    updateTalk(dt);
    updateEditor(dt);
    for (let i = toasts.length - 1; i >= 0; i--) {
      const t = toasts[i];
      t.left -= dt;
      t.node.classList.toggle('saindo', t.left < 0.25);
      if (t.left <= 0) { t.node.remove(); toasts.splice(i, 1); }
    }
    tick -= dt;
    if (tick <= 0) { tick = 0.15; drawHud(); }
  }

  return {
    toast, say, prompt, fade, shop, collection, bag, wardrobe, goals, touchGoal, update, key, setTool, releaseTouch,
    get isOpen() { return !!(talk || win || veil.active || editing); },
    show() { root.hidden = false; drawHud(); },
  };
}
