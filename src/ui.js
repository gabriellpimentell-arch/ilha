// Interface: relógio, avisos, conversa, janela única com abas, lojas, guarda-roupa, editor da casa e toque.
// A estrutura fica em index.html e o visual em style.css; aqui só o comportamento.
import { ITEMS, SHOPS, PRIZES } from './data/items.js';
import { KINDS, clamp } from './core.js';
import { LOOK, LOOK_SLOTS } from './outfit.js';
import { icon as drawIcon, kindIcon, ICON_IDS } from './icons.js';
import { ESTACOES } from './tempo.js';
import { createMapView } from './mapview.js';
import { optionsPanel } from './options.js';

/** Ferramentas na ordem das teclas 1 a 6. uso: o que "Usar" faz com ela. */
export const TOOLS = [
  { id: 'hand', nome: 'Mão', uso: 'Guarda enfeites e arranca plantas e pedras.' },
  { id: 'shovel', nome: 'Pá', uso: 'Mexe no bloco à sua frente.' },
  { id: 'can', nome: 'Regador', uso: 'Planta regada cresce no dia seguinte.' },
  { id: 'net', nome: 'Rede', uso: 'Chegue devagar e pegue bichinhos.' },
  { id: 'rod', nome: 'Vara', uso: 'De frente para a água. Boia afundou? Use de novo!' },
  { id: 'hoe', nome: 'Enxada', uso: 'Prepara a terra: nela, as plantas crescem mais rápido.' },
];
const toolArt = (id) => (id === 'hoe' ? 'hoe' : `tool_${id}`);
/** Painel de testes. ate: última hora em que o período ainda vale. */
const PERIODOS = [
  { nome: 'Manhã', arte: 'ui_manha', hora: 7, ate: 9 },
  { nome: 'Dia', arte: 'ui_dia', hora: 12, ate: 15 },
  { nome: 'Tarde', arte: 'ui_tarde', hora: 17.5, ate: 18 },
  { nome: 'Noite', arte: 'ui_noite', hora: 21, ate: 23 },
];
const periodoDe = (h) => (h < 5 ? 3 : PERIODOS.findIndex((p) => h <= p.ate));
/** Nome e desenho de cada clima; no inverno a chuva é neve. */
const climaInfo = (id, neve) => ({
  sol: { nome: 'Ensolarado', arte: 'ui_sol' },
  ameno: { nome: 'Ameno', arte: 'ui_ameno' },
  chuva: neve ? { nome: 'Neve', arte: 'ui_neve' } : { nome: 'Chuvoso', arte: 'ui_chuva' },
})[id];
const QUARTO = Math.PI / 4; // rad que cada botão de girar a câmera soma

/** Desenho simples para ícones que ainda não existem em icons.js; some sozinho quando existirem. */
const letra = (t, cor) => `<text x="12" y="19" text-anchor="middle" font-size="20" font-weight="700" fill="${cor}">${t}</text>`;
const traco = (d) => `<path d="${d}" fill="none" stroke="#4a3a35" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const PROVISORIO = {
  hoe: traco('M8 21L15 5M15 5l-7 1-2 4'), ui_testes: traco('M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6'),
  ui_girar_esq: traco('M6 5v5h5M6 10a7 7 0 1 1-1 5'), ui_girar_dir: traco('M18 5v5h-5M18 10a7 7 0 1 0 1 5'), ui_girar: traco('M18 5v5h-5M18 10a7 7 0 1 0 1 5'),
  ui_primavera: letra('✿', '#e77fae'), ui_verao: letra('☀', '#e8a020'), ui_outono: letra('❧', '#c9682c'), ui_inverno: letra('❄', '#4a9cc9'),
  ui_sol: letra('☀', '#e8a020'), ui_ameno: letra('☁', '#7d97a8'), ui_chuva: letra('☂', '#3f7fc4'), ui_neve: letra('❄', '#4a9cc9'),
  ui_manha: letra('☼', '#e58a4a'), ui_dia: letra('☀', '#e8a020'), ui_tarde: letra('◒', '#d9692f'), ui_noite: letra('☾', '#5b63b5'),
};
const icon = (id, px = 40) => (!PROVISORIO[id] || ICON_IDS.includes(id) ? drawIcon(id, px)
  : `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true">${PROVISORIO[id]}</svg>`);
/** O que a pá faz, na ordem das teclas Z, X e C. */
const SHOVEL = [
  { id: 'raise', nome: 'Subir', tecla: 'Z' },
  { id: 'lower', nome: 'Abaixar', tecla: 'X' },
  { id: 'floor', nome: 'Piso', tecla: 'C' },
];
/** Abas da janela única: id, nome, ícone e tecla que abre direto. */
const TABS = [
  { id: 'mochila', nome: 'Mochila', arte: 'ui_bag', tecla: 'I' },
  { id: 'colecao', nome: 'Coleção', arte: 'ui_book', tecla: 'B' },
  { id: 'mapa', nome: 'Mapa', arte: 'ui_map', tecla: 'N' },
  { id: 'objetivos', nome: 'Objetivos', arte: 'ui_goals', tecla: 'O' },
  { id: 'opcoes', nome: 'Opções', arte: 'ui_options', tecla: 'H' },
];
const TYPES = {
  fruta: 'Frutas', lanche: 'Lanches', remedio: 'Remédios', achado: 'Achados', semente: 'Sementes',
  enfeite: 'Enfeites', isca: 'Iscas', peixe: 'Peixes', bicho: 'Bichos',
};
const MIN_BLOCKS = 24;      // a mochila sempre mostra pelo menos isto
const DOUBLE = 0.4;         // s entre os dois toques que usam o item direto
const HOLD_WAIT = 0.35, HOLD_EVERY = 0.07; // s: segurar uma seta do editor repete

const LETTER = 0.035;       // s por letra na tela (o murmúrio sai a cada 2 letras = 0,07 s)
const COMMA = 0.12;         // pausa extra na pontuação
const TOAST = 2.8;          // s de cada aviso
const FLASH = 1.5;          // s do ícone do que está na mão, ao trocar
const HURT = 0.45;          // s de tremida dos corações
const FADE = 0.2;           // s para escurecer e para clarear
const MAP_EVERY = 0.33;     // s entre desenhos do mapa aberto (os vizinhos andam)
const PINCH = 0.35;         // s: segundo dedo logo depois do primeiro é zoom, não direcional
const CONFIRM = new Set(['KeyE', 'Enter', 'NumpadEnter', 'Space']);
const DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const STEP = { ArrowUp: -1, ArrowLeft: -1, KeyW: -1, KeyA: -1, ArrowDown: 1, ArrowRight: 1, KeyS: 1, KeyD: 1 };

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const { data, ...rest } = props;
  const e = Object.assign(document.createElement(tag), rest);
  if (data) Object.assign(e.dataset, data);
  e.append(...kids.filter((k) => k || k === 0));
  return e;
};

export function createUI(ctx) {
  const { state, events } = ctx;
  const root = $('ui');
  const play = (name) => ctx.audio?.play(name);
  const holdable = (id) => !!(ITEMS[id]?.planta || ITEMS[id]?.coloca);
  const owned = () => Object.keys(ITEMS).filter((id) => state.inv[id] > 0);
  const inside = () => ctx.mode === 'dentro';
  /** No deserto, com espada e escudo na mão. */
  const armed = () => !!ctx.combate?.armado;
  /** No modo edição da ilha (editor.js) só a interface dele aparece. */
  const islandEdit = () => !!ctx.editor?.ativo;
  const noTools = () => toast(armed() ? 'Aqui no deserto, só espada e escudo.' : 'Ferramentas só lá fora.');
  const onTouch = () => root.classList.contains('toque');

  // ---------- botões: som, sem roubar o foco do teclado ----------
  root.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    if (b.id !== 'btUsar' && b.id !== 'btDefender') play('ui_select'); // usar já tem o som da própria ação
  });

  // ---------- forma da tela ----------
  let mapWait = 0; // s até o próximo desenho do mapa
  /** 'pe' (celular em pé), 'deitado' (celular deitado) ou 'amplo'. O CSS se guia por data-forma. */
  function layout() {
    const k = parseFloat(getComputedStyle(root).getPropertyValue('--k')) || 1;
    const w = innerWidth / k, h = innerHeight / k, tall = h >= w;
    const small = (w < 620 && tall) || (h < 500 && !tall);
    root.dataset.forma = !small && !root.classList.contains('celular') ? 'amplo' : tall ? 'pe' : 'deitado';
    fillGrids();
    mapWait = 0; // o mapa se refaz no tamanho novo
  }
  // device.js muda classes e --k no #ui; sem ele, vale só o tamanho da tela.
  new MutationObserver(layout).observe(root, { attributes: true, attributeFilter: ['class', 'style'] });
  window.addEventListener('resize', layout);

  // ---------- avisos ----------
  const toasts = [];
  /** art: ícone opcional ao lado do texto. */
  function toast(msg, art) {
    if (!msg) return;
    const old = toasts.find((t) => t.msg === msg);
    if (old) { old.left = TOAST; return; }
    const node = el('div', { className: 'aviso' }, art && pic(art, 28), el('span', { textContent: msg }));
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
      closeSide();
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
    closeSide();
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
  let win = null; // { draw, extra, sel, onClose, hub, mayor }
  const TARGETS = 'button:not(:disabled), input:not(:disabled), select:not(:disabled)';

  /**
   * draw(): o miolo. opts.tipo: 'abas' (janela única), 'loja' ou 'lado' (encostada, sem escurecer o jogo).
   * opts.extra(): canto do título. opts.onClose: chamado ao fechar.
   */
  function openWindow(title, art, draw, { tipo, extra, onClose, mayor } = {}) {
    if (talk || veil.active || editing) return false; // nada abre por cima de conversa, troca de cena ou edição
    if (islandEdit()) return false;
    closeSide();
    releaseTouch();
    if (!win) play('ui_open');
    for (const t of toasts) t.left = Math.min(t.left, 0.25); // aviso velho não tapa a janela
    win?.onClose?.();
    win = { sel: 0, onClose, hub: tipo === 'abas', mayor };
    $('janela').dataset.tipo = tipo;
    $('fundo').classList.toggle('lado', tipo === 'lado');
    root.classList.toggle('vestindo', tipo === 'lado');
    $('marcadores').hidden = !win.hub;
    $('fundo').hidden = false;
    fill(title, art, draw, extra);
    return true;
  }
  /** Troca o conteúdo da janela aberta, do alto e com a marca no que está escolhido. */
  function fill(title, art, draw, extra) {
    Object.assign(win, { draw, extra });
    $('titulo').textContent = title;
    $('tituloArte').innerHTML = icon(art, 32);
    $('corpo').replaceChildren();
    refresh();
    const list = winButtons(), first = $('corpo').querySelector('.ativo, .ativa') ?? $('corpo').querySelector(TARGETS) ?? $('fechar');
    win.sel = Math.max(0, list.indexOf(first));
    markButton(false);
  }
  function closeWindow(quiet = false) {
    if (!win) return;
    const done = win.onClose;
    win = null;
    $('fundo').hidden = true;
    root.classList.remove('vestindo');
    if (quiet !== true) play('ui_close');
    done?.();
    if (flashLater) flash();
  }
  /** Redesenha a janela mantendo a rolagem e o botão marcado. */
  function refresh() {
    if (!win) return;
    const scrollers = () => [...$('corpo').querySelectorAll('.rola')];
    const tops = scrollers().map((s) => s.scrollTop);
    $('extra').replaceChildren(...(win.extra?.() ?? []));
    $('corpo').replaceChildren(...win.draw().filter(Boolean));
    fillGrids();
    scrollers().forEach((s, i) => { s.scrollTop = tops[i] ?? 0; });
    markButton(false);
  }
  const winButtons = () => [...$('janela').querySelectorAll(TARGETS)].filter((b) => b.offsetParent);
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
      // nas opções cada linha ocupa a largura toda: vale a mais próxima, onde quer que esteja o botão
      const d = ahead + (dz && b.closest('.opcoes') ? drift * 0.02 : side * 2 + drift * 0.3);
      if (d < score) { score = d; best = i; }
    });
    return best;
  }

  /** Setas para os lados num controle deslizante ou numa lista mudam o valor. */
  function adjust(input, dir) {
    if (input.type === 'range') {
      const span = (input.max || 100) - (input.min || 0), step = +input.step || 1;
      const times = Math.max(1, Math.round(span / step / 20));
      if (dir > 0) input.stepUp(times); else input.stepDown(times);
    } else if (input.tagName === 'SELECT') input.selectedIndex = clamp(input.selectedIndex + dir, 0, input.length - 1);
    else return false;
    for (const type of ['input', 'change']) input.dispatchEvent(new Event(type, { bubbles: true }));
    return true;
  }
  root.addEventListener('change', (e) => e.target.blur?.()); // as setas voltam a andar pela janela

  /** Q e E: aba anterior ou próxima (na janela única, as de cima; nas outras, as de dentro). */
  function turnTab(dir) {
    const list = [...(win.hub ? $('marcadores') : $('corpo')).querySelectorAll('[role=tab]')];
    const i = list.findIndex((b) => b.ariaSelected === 'true');
    if (list.length) { play('ui_select'); list[(i + dir + list.length) % list.length].click(); }
  }

  function windowKey(e) {
    const dir = STEP[e.code], buttons = winButtons(), now = buttons[win.sel];
    if (dir) {
      const [dx, dz] = DIRS[e.code];
      if (dx && adjust(now, dx)) return;
      const scroller = $('corpo').querySelector('.rola');
      const next = neighbor(buttons, win.sel, [dx, dz]);
      // Página só de leitura (objetivos, ajuda): as setas rolam a lista.
      const reading = scroller && !scroller.querySelector(TARGETS) && scroller.scrollHeight > scroller.clientHeight + 2;
      if (dz && reading && (next < 0 || !buttons[next].closest('#marcadores') || scroller.scrollTop > 0 || dz > 0)) {
        const top = scroller.scrollTop;
        scroller.scrollTop += dz * 70;
        if (scroller.scrollTop !== top) return;
      }
      if (next < 0) return;
      win.sel = next;
      buttons[next].pick?.(); // andar pela grade já mostra o item
      markButton();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyQ' || e.code === 'KeyE') { turnTab(e.code === 'KeyQ' ? -1 : 1); return; }
    if (e.code === 'Escape' || e.code === 'Tab') { closeWindow(); return; }
    if (CONFIRM.has(e.code)) {
      if (now?.confirm) { play('ui_select'); now.confirm(); } else now?.click();
      return;
    }
    if (!win.hub) return;
    const tab = TABS.find((t) => e.code === `Key${t.tecla}`);
    if (tab) { if (tab.id === hubTab) closeWindow(); else { play('ui_select'); $(tabId(tab)).click(); } }
    else if (hubTab === 'mochila') toolKey(e);
  }
  // Clicar com o mouse também leva a marca do teclado. Vem antes do onclick do botão.
  $('janela').addEventListener('click', (e) => {
    const i = win ? winButtons().indexOf(e.target.closest(TARGETS)) : -1;
    if (i >= 0) { win.sel = i; markButton(false); }
  }, true);
  $('fechar').innerHTML = icon('ui_close', 24);
  $('fechar').onclick = closeWindow;
  $('fundo').addEventListener('click', (e) => { if (e.target === $('fundo')) closeWindow(); });

  // ---------- peças das janelas ----------
  const pic = (id, px, className = 'desenho') => el('span', { className, innerHTML: icon(id, px) });
  const note = (text) => el('p', { className: 'nota', textContent: text });
  const coins = (n) => el('span', { className: 'preco' }, el('span', { className: 'moeda' }), ` ${n}`);
  const balance = () => el('b', { id: 'qtdMoedas', className: 'ficha', ariaLabel: `Você tem ${state.coins} moedas` }, coins(state.coins));
  const chip = (...kids) => el('span', { className: 'ficha' }, ...kids);
  const action = (text, onclick, className = 'acao', data = {}) => el('button', { textContent: text, className, onclick, data });
  const scroll = (...kids) => el('div', { className: 'rola' }, ...kids);
  const buttons = (...list) => el('div', { className: 'botoes' }, ...list);

  /** Subabas no alto do miolo. list = [[id, nome, contagem?]]. */
  const tabs = (list, current, choose) => el('div', { className: 'abas', role: 'tablist' },
    ...list.map(([id, nome, conta]) => el('button', {
      role: 'tab', className: id === current ? 'ativo' : '', ariaSelected: String(id === current), data: { aba: id },
      onclick: () => { choose(id); $('corpo').replaceChildren(); refresh(); }, // aba nova começa do alto
    }, el('span', { textContent: nome }), conta && el('small', { textContent: conta }))));

  /** Um quadradinho. pick: mostrar no detalhe; confirm: Enter no teclado (o clique só seleciona). */
  function block({ id, label, tag, badge, ghost, chosen, hand, pick, confirm }) {
    const b = el('button', {
      className: `bloco${chosen ? ' ativo' : ''}${ghost ? ' sombra' : ''}`, title: label, ariaLabel: label, ariaPressed: String(!!chosen),
      innerHTML: icon(id, 48), onclick: pick, data: { item: id },
    });
    if (ghost) b.append(el('em', { textContent: '?' }));
    if (hand) b.append(pic('tool_hand', 22, 'naMao'));
    if (tag !== undefined) b.append(el('i', { textContent: tag }));
    if (badge !== undefined) b.append(coins(badge));
    b.pick = pick;
    b.confirm = confirm;
    return b;
  }
  /** Grade com quadrinhos vazios até completar a última linha e, com `min`, a altura toda. wide: poucos blocos, maiores. */
  const grid = (blocks, min = 0, wide = false) => el('div', { className: `grade${wide ? ' larga' : ''}`, data: { min } }, ...blocks);
  function fillGrids() {
    for (const g of $('corpo').querySelectorAll('.grade')) {
      g.querySelectorAll('.vazio').forEach((v) => v.remove());
      const css = getComputedStyle(g), cols = css.gridTemplateColumns.split(' ').length, full = g.querySelectorAll('.bloco').length;
      const gap = parseFloat(css.columnGap), cell = parseFloat(css.gridTemplateColumns) + gap;
      const rows = +g.dataset.min && Math.floor((g.parentElement.clientHeight - 8 + gap) / cell); // quantas linhas cabem à vista
      const total = Math.max(+g.dataset.min, rows * cols, full);
      g.append(...Array.from({ length: Math.ceil(total / cols) * cols - full }, () => el('span', { className: 'bloco vazio' })));
    }
  }
  /** Lista que rola de um lado e o detalhe do escolhido do outro (embaixo, em tela em pé), sempre à vista. */
  const pane = (left, detail) => el('div', { className: 'painel' }, el('div', { className: 'lista' }, ...left.filter(Boolean)),
    el('div', { className: 'detalhe rola' }, ...detail));
  const about = (id, name, text, ghost) => el('div', { className: 'sobre' }, pic(id, 72, ghost ? 'desenho sombra' : 'desenho'),
    el('div', {}, el('b', { textContent: name }), el('small', { textContent: text })));
  const chips = (...list) => el('div', { className: 'fichas' }, ...list);
  /** Leva a marca do teclado ao primeiro botão do detalhe. */
  function toDetail() {
    const i = winButtons().findIndex((b) => b.closest('.detalhe'));
    if (i >= 0) { win.sel = i; markButton(); }
  }
  const keep = (list, id) => (list.includes(id) ? id : list[0] ?? null);

  const prizeText = ({ coins: money, inv } = {}) => [
    money && `${money} moedas`,
    ...Object.entries(inv ?? {}).map(([id, n]) => `${n}x ${ITEMS[id]?.nome ?? id}`),
  ].filter(Boolean).join(', ');
  const prizeChips = (prize = {}) => el('span', { className: 'premio', title: `Prêmio: ${prizeText(prize)}`, ariaLabel: `Prêmio: ${prizeText(prize)}` },
    prize.coins && coins(prize.coins), ...Object.entries(prize.inv ?? {}).map(([id, n]) => el('span', {}, pic(id, 26), n > 1 && `x${n}`)));

  /** Cartão de meta: objetivo ou prêmio da coleção. */
  function goalCard({ art, title, text, value, total, prize, done, now }) {
    const bar = el('span', { className: 'barra' }, el('span', { style: `width:${Math.round(value / total * 100)}%` }));
    return el('div', { className: `meta${done ? ' feito' : ''}${now ? ' agora' : ''}` }, pic(done ? 'ui_check' : art, 38),
      el('div', { className: 'texto' }, el('b', { textContent: title }), text && el('small', { textContent: text }),
        !done && el('div', { className: 'pe' }, bar, el('span', { className: 'conta', textContent: `${value}/${total}` }), prizeChips(prize))));
  }

  // ---------- janela única ----------
  let hubTab = 'mochila';
  const tabId = ({ id }) => `aba${id[0].toUpperCase()}${id.slice(1)}`;
  $('marcadores').append(...TABS.map((t) => el('button', {
    id: tabId(t), role: 'tab', title: `${t.nome} (${t.tecla})`, ariaLabel: t.nome, onclick: () => showTab(t.id),
    innerHTML: `${icon(t.arte, 34)}<span>${t.nome}</span><kbd>${t.tecla}</kbd>`,
  })));

  function showTab(id) {
    hubTab = id;
    const t = TABS.find((o) => o.id === id), page = pages[id];
    for (const o of TABS) {
      $(tabId(o)).classList.toggle('ativo', o === t);
      $(tabId(o)).ariaSelected = String(o === t);
    }
    $('janela').dataset.aba = id;
    page.enter?.();
    fill(t.nome, t.arte, page.draw, page.extra);
  }
  /** Abre a janela única na aba pedida, ou na última usada. mayor: aberta pelo prefeito, que é quem entrega os prêmios. */
  function hub(id = hubTab, { mayor = false } = {}) {
    if (!openWindow('', 'ui_bag', () => [], { tipo: 'abas', mayor })) return;
    showTab(pages[id] ? id : 'mochila');
  }
  const bag = () => hub('mochila');
  const goals = () => hub('objetivos');

  // ---------- aba Mochila: ferramentas e um item por bloco ----------
  /** O que clicar no item faz agora: { texto } se dá para usar, { aviso } se não. */
  function itemAction(id) {
    const it = ITEMS[id];
    if (state.hold === id) return { texto: 'Guardar' };
    const friend = ctx.interact.giftFor(id); // vizinho perto que ainda pode ganhar presente hoje
    if (friend) return { texto: `Dar para ${friend.data.nome}` };
    if (it.tipo === 'fruta' || it.tipo === 'lanche') return { texto: 'Comer' };
    if (it.cidade) return { aviso: 'O Prefeito Barnabé aceita para melhorar a vila.' };
    if (id === 'bouquet') return { aviso: 'Chegue perto de um vizinho para dar de presente (um por dia).' };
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
    if (state.hold === id) { setTool('hand'); return; }
    closeWindow(); // o jogo só aceita ações com a janela fechada, e assim dá para ver a animação
    Promise.resolve(ctx.interact.useItem(id)).then((r) => { if (r?.ok === false) toast(r.reason); });
    drawHud();
  }

  let bagItem = null, bagTool = false; // o detalhe mostra o item ou a ferramenta
  let last = { id: null, at: 0 };
  /** Segundo clique seguido no mesmo bloco? */
  function twice(id) {
    const now = performance.now() / 1000, yes = last.id === id && now - last.at < DOUBLE;
    last = { id: yes ? null : id, at: now };
    return yes;
  }

  const toolButton = (art, nome, tecla, on, data, onclick) => el('button', {
    className: `ferramenta${on ? ' ativa' : ''}`, title: `${nome} (${tecla})`, ariaLabel: nome, ariaPressed: String(!!on), data,
    innerHTML: `${icon(art, 38)}<span>${nome}</span><kbd>${tecla}</kbd>`, onclick,
  });
  function pickTool(id, close) {
    if (inside()) { noTools(); return; }
    setTool(id);
    bagTool = true;
    if (close) closeWindow(); else refresh();
  }
  const toolbar = () => el('div', { className: 'ferramentas', role: 'group', ariaLabel: 'Ferramentas' }, ...TOOLS.map((t, i) => {
    const b = toolButton(toolArt(t.id), t.nome, i + 1, t.id === state.tool && !state.hold, { tool: t.id }, () => pickTool(t.id, twice(t.id)));
    b.confirm = () => pickTool(t.id, bagTool && t.id === state.tool && !state.hold); // Enter de novo fecha
    return b;
  }));
  function toolDetail() {
    const t = TOOLS.find((o) => o.id === state.tool);
    if (t.id !== 'shovel') return [about(toolArt(t.id), t.nome, t.uso)];
    const floor = KINDS[state.floor];
    return [
      state.shovel !== 'floor' && about('tool_shovel', t.nome, t.uso),
      el('div', { className: 'modos', role: 'group', ariaLabel: 'O que a pá faz' }, ...SHOVEL.map((m) => toolButton(`ui_${m.id}`, m.nome, m.tecla,
        m.id === state.shovel, { shovel: m.id }, () => setShovel(m.id)))),
      state.shovel === 'floor' && el('b', { className: 'nomePiso', textContent: floor?.nome ?? '' }),
      state.shovel === 'floor' && el('div', { className: 'pisos', role: 'group', ariaLabel: 'Pisos' }, ...KINDS.map((k, i) => !k.oculto && el('button', {
        className: `piso${i === state.floor ? ' ativa' : ''}`, title: k.nome, ariaLabel: `Piso: ${k.nome}`, ariaPressed: String(i === state.floor),
        innerHTML: kindIcon(i, 44), data: { floor: i }, onclick: () => { setFloor(i); if (twice(`piso${i}`)) closeWindow(); },
      })).filter(Boolean)),
    ];
  }
  function itemDetail() {
    if (!bagItem) return [note('Vazia por enquanto. Conchas, frutas, peixes e bichinhos vêm parar aqui.')];
    const it = ITEMS[bagItem], act = itemAction(bagItem), heal = ctx.systems.healing?.(bagItem) ?? 0;
    return [
      about(bagItem, it.nome, it.desc),
      chips(chip(`Você tem ${state.inv[bagItem]}`), heal > 0 ? chip(...hearts(heal, heal).map((h) => pic(h, 22)))
        : it.venda > 0 && chip('Vale', coins(it.venda))),
      act.texto ? buttons(action(act.texto, () => useItem(bagItem))) : note(act.aviso),
    ];
  }
  /** "Dia 8" com o desenho da estação; o nome dela some em tela estreita. */
  function dayChip() {
    const nome = ESTACOES[ctx.tempo?.estacao]?.nome;
    if (!nome) return chip(`Dia ${state.day}`);
    const c = chip(pic(`ui_${ctx.tempo.id}`, 22), el('span', { textContent: `Dia ${state.day}` }), el('span', { className: 'estacao', textContent: `· ${nome}` }));
    c.id = 'qtdDia';
    c.title = `Dia ${state.day}, ${nome}`;
    return c;
  }
  const bagPage = {
    enter() {
      bagTool = state.tool !== 'hand' && !state.hold && !inside();
      if (state.hold) bagItem = state.hold;
    },
    extra: () => [dayChip(), balance()],
    draw() {
      const list = owned();
      bagItem = keep(list, bagItem);
      return [pane([!armed() && toolbar(), scroll(grid(list.map((id) => block({
        id, label: `${ITEMS[id].nome}, ${state.inv[id]}`, tag: state.inv[id], chosen: !bagTool && id === bagItem, hand: id === state.hold,
        pick: (e) => {
          bagItem = id;
          bagTool = false;
          if (e && twice(id)) useItem(id); else refresh();
        },
        confirm: () => useItem(id),
      })), MIN_BLOCKS))], bagTool ? toolDetail() : itemDetail())];
    },
  };

  // ---------- aba Coleção ----------
  const speciesOf = (tipo) => Object.keys(ITEMS).filter((id) => ITEMS[id].tipo === tipo);
  const isCaught = (id) => state.album?.[id] > 0;
  const hours = ([a, b]) => `das ${a}h às ${b}h`;
  const PLACE = { mar: 'no mar', lago: 'no lago', tudo: 'no mar e no lago' };
  const sellers = (id) => Object.values(SHOPS).filter((s) => s.itens.includes(id)).map((s) => s.nome).join(', ');
  const clue = (id, it = ITEMS[id]) => (it.tipo === 'peixe' ? `Vive ${PLACE[it.onde]}${it.horas ? `, ${hours(it.horas)}` : ', a qualquer hora'}.`
    : it.tipo === 'bicho' ? 'Pegue com a rede. Chegue devagarinho!'
      : sellers(id) ? `À venda: ${sellers(id)}.` : 'Procure pela ilha.');
  /** Todos os itens do jogo: [{ id, visto }]. */
  const catalog = () => ctx.systems.catalog?.() ?? Object.keys(ITEMS).map((id) => ({ id, visto: !!(state.visto?.[id] || state.inv[id] > 0 || isCaught(id)) }));

  let shelf = 'peixe';
  const shelfPick = {};
  /** Grade de descobertas com o detalhe do escolhido. list = [{ id, visto }]; groups: separa por tipo. */
  function discoveries(list, groups) {
    const ids = list.map((o) => o.id), id = keep(ids, shelfPick[shelf]), it = ITEMS[id];
    const seen = list.find((o) => o.id === id)?.visto, n = state.album?.[id] ?? 0;
    const cell = ({ id: k, visto }) => block({
      id: k, label: visto ? ITEMS[k].nome : 'Ainda não descoberto', tag: (!groups && state.album?.[k]) || undefined, ghost: !visto,
      chosen: k === id, pick: () => { shelfPick[shelf] = k; refresh(); },
    });
    const kinds = groups ? Object.keys(TYPES).filter((t) => list.some((o) => ITEMS[o.id].tipo === t)) : [null];
    return pane([scroll(...kinds.flatMap((t) => {
      const some = t ? list.filter((o) => ITEMS[o.id].tipo === t) : list;
      return [t && el('h3', { textContent: TYPES[t] }), grid(some.map(cell), 0, !groups)];
    }))], [
      about(id, seen ? it.nome : '???', seen ? it.desc : clue(id), !seen),
      seen && note(clue(id)),
      seen && chips(n > 0 && chip(`Já pegou ${n}`), state.inv[id] > 0 && chip(`Na mochila: ${state.inv[id]}`), it.venda > 0 && chip('Vale', coins(it.venda))),
    ]);
  }
  function prizes() {
    const count = Object.keys(ITEMS).filter(isCaught).length;
    const done = (p) => !!state.prizes?.[p.marco];
    const ready = PRIZES.some((p) => count >= p.marco && !done(p));
    const claim = () => {
      const got = ctx.systems.claimPrizes() ?? [];
      if (got.length) { toast('Prêmios guardados na mochila!', 'ui_bag'); play('goal'); }
      refresh();
    };
    return scroll(
      ready && (win.mayor ? action('Receber prêmios', claim, 'acao cheio') : note('Tem prêmio esperando! Fale com o prefeito, na prefeitura.')),
      el('div', { className: 'metas' }, ...PRIZES.map((p) => goalCard({
        art: 'ui_star', title: `${p.marco} espécies`, text: done(p) ? 'Recebido!' : '', value: Math.min(count, p.marco), total: p.marco,
        prize: p, done: done(p), now: count >= p.marco && !done(p),
      }))));
  }
  const album = (tipo) => speciesOf(tipo).map((id) => ({ id, visto: isCaught(id) }));
  const tally = (list) => `${list.filter((o) => o.visto).length}/${list.length}`;
  const collectionPage = {
    draw() {
      const list = shelf === 'itens' ? catalog() : album(shelf);
      return [
        tabs([['peixe', 'Peixes', tally(album('peixe'))], ['bicho', 'Bichos', tally(album('bicho'))], ['itens', 'Itens', tally(catalog())], ['premios', 'Prêmios']],
          shelf, (id) => { shelf = id; }),
        shelf === 'premios' ? prizes() : discoveries(list, shelf === 'itens'),
      ];
    },
  };
  const collection = ({ mayor = true } = {}) => hub('colecao', { mayor });

  // ---------- aba Mapa ----------
  let map = null;
  const mapPage = {
    draw() {
      map ??= createMapView(ctx);
      mapWait = 0; // desenha no próximo quadro, já com o tamanho certo
      return [el('div', { className: 'mapa' }, map.canvas)];
    },
  };
  function updateMap(dt) {
    if (!win?.hub || hubTab !== 'mapa' || (mapWait -= dt) > 0) return;
    mapWait = MAP_EVERY;
    map.draw();
  }

  // ---------- aba Objetivos ----------
  // As dicas citam o botão e a tecla: "toque em Agir (E)". No toque, a tecla some.
  const KEY_HINT = / \((?:[A-Z]|\d|Espaço)\)/g;
  const touchGoal = (goal) => (goal && onTouch() ? { ...goal, dica: goal.dica.replace(KEY_HINT, '') } : goal);
  const goalsPage = {
    extra() {
      const list = ctx.progress.list();
      return [chip(`${list.filter((g) => g.feito).length} de ${list.length}`)];
    },
    draw() {
      const now = ctx.progress.atual()?.goal, list = ctx.progress.list();
      return [scroll(!now && note('Tudo feito! Aproveite a ilha.'),
        el('div', { className: 'metas' }, ...[...list.filter((g) => !g.feito), ...list.filter((g) => g.feito)].map(({ goal, valor, feito }) => goalCard({
          art: 'ui_star', title: goal.titulo, text: feito ? '' : touchGoal(goal).dica, value: valor, total: goal.alvo, prize: goal.premio, done: feito, now: goal === now,
        }))))];
    },
  };

  // ---------- aba Opções ----------
  const HELP = [
    ['W A S D', 'Andar. Com Shift, correr'],
    ['E', 'Agir: conversar, colher, entrar'],
    ['Espaço', 'Usar o que está na mão'],
    ['Q E', 'Girar a câmera (E gira quando não há com o que agir)'],
    ['R', 'Girar a cerca ou o enfeite; trocar o piso da pá'],
    ['1 2 3 4 5 6', 'Escolher a ferramenta'],
    ['Z X C', 'Pá: subir, abaixar, piso'],
    ['Tab', 'Abrir e fechar a janela. Nela, Q e E trocam de aba'],
    ['M', 'Ligar e desligar o som'],
    ['Roda', 'Aproximar a câmera'],
  ];
  const HELP_TOUCH = [
    ['Lado esquerdo', 'Arraste para andar. Mais longe, corre'],
    ['Agir', 'Conversar, colher, entrar'],
    ['Usar', 'Usa o que está na mão'],
    ['Ferramenta', 'O botão embaixo do relógio troca o que está na mão'],
    ['Relógio', 'Abre a janela'],
    ['Setas redondas', 'Giram a câmera'],
    ['Dois dedos', 'Aproximam a câmera'],
  ];
  // No deserto; a tecla entre parênteses some no toque.
  const TIPS_DESERT = [
    ['ui_sword', 'No deserto, Bater (Espaço ou clique) deixa o monstrinho tontinho, e ele vira amigo.'],
    ['ui_shield', 'Segure Defender (F, K ou botão direito) de frente: o escudo apara tudo.'],
    ['ui_heart', 'Levou um susto? Comer uma fruta devolve um coração.'],
  ];
  const TIPS = [
    ['tool_rod', 'Vara na mão, de frente para a água. Boia afundou? Use de novo.'],
    ['tool_net', 'Rede na mão, chegue devagar e use perto do bichinho.'],
    ['tool_can', 'Plante na grama e regue: cresce no dia seguinte.'],
    ['hoe', 'Com a enxada, prepare a terra antes de plantar: cresce ainda mais rápido.'],
    ['ui_edit', 'Em casa, "Editar casa" muda os móveis de lugar.'],
  ];
  let optTab = 'ajustes', asking = false; // asking: confirmando o recomeço
  const big = (art, text, onclick, className = 'suave') => {
    const b = action('', onclick, `${className} grande`);
    b.append(pic(art, 34), el('span', { textContent: text }));
    return b;
  };
  const optionPages = {
    ajustes: () => [ctx.options ? optionsPanel(ctx.options)
      : big(state.muted ? 'ui_mute' : 'ui_sound', state.muted ? 'Ligar o som' : 'Desligar o som', () => { toggleMute(); refresh(); })],
    ajuda: () => [
      el('div', { className: 'ajuda' }, ...(onTouch() ? HELP_TOUCH : HELP).map(([keys, text]) => el('div', {},
        el('span', {}, ...(onTouch() ? [keys] : keys.split(' ')).map((k) => el('kbd', { textContent: k }))), el('span', { textContent: text })))),
      el('div', { className: 'dicas' }, ...[...TIPS, ...TIPS_DESERT].map(([art, text]) => el('div', {}, pic(art, 36), el('small', { textContent: onTouch() ? text.replace(/ \([^)]*\)/g, '') : text })))),
    ],
    jogo: () => (asking ? [
      note('A ilha, a mochila e as amizades voltam ao começo. Não dá para desfazer.'),
      big('ui_back', 'Não, continuar jogando', () => { asking = false; refresh(); }),
      big('ui_reset', 'Sim, apagar tudo', restart, 'perigo'),
    ] : [
      big('ui_home', 'Voltar para casa', () => { closeWindow(); ctx.goHome?.(); }),
      ctx.toMenu && big('ui_leaf', 'Voltar ao menu', () => { closeWindow(); ctx.toMenu(); }),
      big('ui_reset', 'Recomeçar do zero', () => { asking = true; refresh(); }, 'perigo'),
    ]),
  };
  function restart() {
    if (ctx.newGame) { closeWindow(true); ctx.newGame(); return; }
    ctx.save?.reset();
    location.reload();
  }
  const optionsPage = {
    enter() { asking = false; },
    draw: () => [
      tabs([['ajustes', 'Ajustes'], ['ajuda', 'Ajuda'], ['jogo', 'Jogo']], optTab, (id) => { optTab = id; asking = false; }),
      scroll(...optionPages[optTab]().filter(Boolean)),
    ],
  };
  const help = () => { optTab = 'ajuda'; hub('opcoes'); };

  const pages = { mochila: bagPage, colecao: collectionPage, mapa: mapPage, objetivos: goalsPage, opcoes: optionsPage };

  // ---------- melhorias da vila (abre pela conversa com o prefeito) ----------
  function melhorias() {
    const deliver = (m) => {
      if (!ctx.systems.entregar(m.id)) { play('error'); refresh(); return; }
      play('goal');
      toast(m.texto, m.arte);
      refresh();
    };
    const card = (m) => el('div', { className: `meta obra${m.feito ? ' feito' : ''}${m.pronto ? ' agora' : ''}`, data: { obra: m.id } }, pic(m.feito ? 'ui_check' : m.arte, 46),
      el('div', { className: 'texto' }, el('b', { textContent: m.nome }), el('small', { textContent: m.feito ? 'Pronto! Fica na vila para sempre.' : m.desc }),
        !m.feito && el('div', { className: 'pe' }, ...m.itens.map(({ id, tem, precisa }) => el('span', {
          className: `ficha${tem >= precisa ? ' tem' : ''}`, title: ITEMS[id].nome, ariaLabel: `${ITEMS[id].nome}: ${Math.min(tem, precisa)} de ${precisa}`,
        }, pic(id, 26), `${Math.min(tem, precisa)}/${precisa}`)), el('span', { className: 'conta', textContent: m.pronto ? '' : falta(m) }))),
      m.pronto && action('Entregar', () => deliver(m)));
    const falta = (m) => `Falta ${ITEMS[m.itens.find((i) => i.tem < i.precisa).id].nome.toLowerCase()}`; // só o primeiro que falta
    openWindow('Melhorar a vila', 'ui_home', () => {
      const list = ctx.systems.melhorias();
      return [scroll(note(list.every((m) => m.feito) ? 'A vila nunca esteve tão bonita. Obrigado!' : 'Traga achados do deserto, depois do portal, e a vila fica mais bonita.'),
        el('div', { className: 'metas' }, ...list.map(card)))];
    }, { tipo: 'vila', extra: () => { const l = ctx.systems.melhorias(); return [chip(`${l.filter((m) => m.feito).length} de ${l.length}`)]; } });
  }

  // ---------- lojas ----------
  const KEEP = new Set(['semente', 'enfeite', 'remedio', 'isca']); // "Vender achados" não mexe nestes, nem no buquê, nem no que a vila usa
  const isFind = (id) => !KEEP.has(ITEMS[id].tipo) && id !== 'bouquet' && !ITEMS[id].cidade;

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
      return pane([scroll(grid(store.itens.map((id) => block({
        id, label: `${ITEMS[id].nome}, ${ITEMS[id].compra} moedas`, badge: ITEMS[id].compra, chosen: id === item, pick: choose(id), confirm: toDetail,
      }))))], [about(item, it.nome, it.desc), chips(chip(`Você tem ${have}`)), buttons(offer(1), offer(5))]);
    }
    function selling() {
      const list = owned().filter((id) => ITEMS[id].venda > 0);
      item = keep(list, item);
      if (!item) return note('Nada para vender ainda. Que tal sacudir uma árvore ou pescar?');
      const it = ITEMS[item], n = state.inv[item];
      const finds = list.filter(isFind), gain = finds.reduce((s, id) => s + ITEMS[id].venda * state.inv[id], 0);
      const sellFinds = () => {
        const before = state.coins;
        for (const id of finds) ctx.shop.sell(id, state.inv[id]);
        toast(`+${state.coins - before} moedas`);
        refresh();
      };
      return pane([scroll(grid(list.map((id) => block({
        id, label: `${ITEMS[id].nome}, ${state.inv[id]}, vale ${ITEMS[id].venda}`, tag: state.inv[id], badge: ITEMS[id].venda,
        chosen: id === item, pick: choose(id), confirm: toDetail,
      }))))], [
        about(item, it.nome, it.desc),
        buttons(price('Vender 1 por', it.venda, () => sell(item, 1)), n > 1 && price(`Vender ${n} por`, it.venda * n, () => sell(item, n))),
        gain > 0 && buttons(price('Vender achados por', gain, sellFinds, 'suave')),
      ]);
    }
    openWindow(store.nome, 'ui_coin', () => [
      tabs([['comprar', 'Comprar'], ['vender', 'Vender']], tab, (id) => { tab = id; item = null; }),
      tab === 'comprar' ? buying() : selling(),
    ], { tipo: 'loja', extra: () => [balance()] }); // a marca começa na aba: Enter sem querer não vende nem compra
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
        scroll(
          el('div', { className: 'estilos', role: 'group', ariaLabel: 'Estilo' }, ...L.estilos.map(([id, nome]) => el('button', {
            textContent: nome, className: look[slot] === id ? 'ativo' : '', ariaPressed: String(look[slot] === id),
            onclick: () => choose({ [slot]: id }),
          }))),
          el('div', { className: 'cores', role: 'group', ariaLabel: 'Cor' }, ...L.cores.map(([hex, nome]) => el('button', {
            className: look[L.cor] === hex ? 'cor ativo' : 'cor', title: nome,
            ariaLabel: `${L.nome}: ${nome}`, ariaPressed: String(look[L.cor] === hex),
            style: `--c:${hex}`, onclick: () => choose({ [L.cor]: hex }),
          })))),
      ];
    };
    // o jogador vira para a câmera e ela chega perto; a janela fica do lado (ou embaixo, em tela em pé)
    const wide = innerWidth > innerHeight * 1.1;
    const opened = openWindow('Guarda-roupa', 'ui_star', draw, {
      tipo: 'lado', onClose: () => { player.rig.still = false; ctx.cam.focus(null); },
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

  // ---------- ferramentas, pá e item na mão ----------
  /** O que está na mão agora: [desenho, nome]. */
  function inHand(px) {
    const { hold, tool, shovel, floor } = state;
    if (hold) return [icon(hold, px), `${ITEMS[hold].nome} x${state.inv[hold] ?? 0}`];
    if (tool !== 'shovel') return [icon(toolArt(tool), px), TOOLS.find((t) => t.id === tool)?.nome ?? ''];
    if (shovel === 'floor') return [kindIcon(floor, px), KINDS[floor]?.nome ?? ''];
    return [icon(`ui_${shovel}`, px), SHOVEL.find((m) => m.id === shovel)?.nome ?? ''];
  }
  let flashLeft = 0, flashLater = false; // com janela aberta, espera fechar
  /** Mostra por um instante o que está na mão. */
  function flash() {
    flashLater = !!win;
    if (win || inside()) return;
    const [art, name] = inHand(44);
    $('rapido').replaceChildren(el('span', { className: 'desenho', innerHTML: art }), el('b', { textContent: name }));
    $('rapido').hidden = false;
    flashLeft = FLASH;
  }

  const touched = () => { ctx.save?.mark(); drawHud(); flash(); refresh(); };
  /** Escolhe a ferramenta; o que estava na mão volta para a mochila. */
  function setTool(id) {
    state.tool = id;
    state.hold = null;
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
  /** Há o que girar agora, na mão ou à frente? Quem sabe é interact.js (podeGirar). Com a pá, não: R troca o piso e o botão dela ocupa o lugar. */
  const canSpin = () => !!ctx.interact?.gira && !inside() && !islandEdit() && state.tool !== 'shovel' && (ctx.interact.podeGirar ?? !!(state.hold && ITEMS[state.hold]?.coloca));
  function spin() {
    if (!canSpin()) return false;
    return ctx.interact.gira() !== false;
  }
  /** R: gira o enfeite da mão ou da frente ou, se não há o que girar, troca o piso da pá ou a semente. */
  function cycle() {
    if (spin()) return;
    if (state.hold) {
      const list = owned().filter(holdable);
      state.hold = list[(list.indexOf(state.hold) + 1) % list.length];
    } else if (state.tool === 'shovel' && state.shovel === 'floor') {
      do state.floor = (state.floor + 1) % KINDS.length; while (KINDS[state.floor].oculto);
    } else return;
    play('ui_select');
    touched();
  }
  /** 1 a 6 escolhem a ferramenta; Z, X e C, o que a pá faz. */
  function toolKey(e) {
    const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code)?.[1];
    const mode = SHOVEL.find((m) => e.code === `Key${m.tecla}`)?.id;
    if (!n && !mode) return false;
    if (inside()) { noTools(); return true; }
    play('ui_select');
    closeSide();
    bagTool = true;
    if (n) setTool(TOOLS[n - 1].id); else setShovel(mode);
    return true;
  }
  // ---------- deserto: corações, Bater e Defender ----------
  /** Desenhos dos corações para `vida` metades de `max`. */
  const hearts = (vida, max) => Array.from({ length: Math.ceil(max / 2) }, (_, i) => (vida >= i * 2 + 2 ? 'ui_heart' : vida > i * 2 ? 'ui_heart_half' : 'ui_heart_empty'));
  let hurtLeft = 0, lastVida = null;
  function drawHearts() {
    const on = armed(), box = $('coracoes');
    if (changed('armed', on)) {
      box.hidden = !on;
      root.classList.toggle('armado', on);
      $('btDefender').hidden = !on;
      lastVida = null;
      if (!on) { defend(false); box.classList.remove('tremer'); }
    }
    if (!on) return;
    const { vida, max } = ctx.combate;
    if (vida === lastVida && box.childElementCount === Math.ceil(max / 2)) return;
    const list = hearts(vida, max);
    if (box.childElementCount !== list.length) box.replaceChildren(...list.map(() => el('span')));
    list.forEach((id, i) => {
      const s = box.children[i];
      if (s.dataset.arte === id) return;
      const grew = lastVida !== null && vida > lastVida;
      s.dataset.arte = id;
      s.innerHTML = icon(id, 30);
      s.classList.remove('pulsa');
      if (grew) { void s.offsetWidth; s.classList.add('pulsa'); }
    });
    if (lastVida !== null && vida < lastVida) {
      box.classList.remove('tremer');
      void box.offsetWidth; // recomeça a tremida
      box.classList.add('tremer');
      hurtLeft = HURT;
    }
    lastVida = vida;
    box.setAttribute('aria-label', `Vida: ${String(vida / 2).replace('.', ',')} de ${max / 2} corações`);
  }
  events.on('vida', drawHearts);

  let defending = false;
  function defend(on) {
    if (on === defending) return;
    defending = on;
    $('btDefender').classList.toggle('apertado', on);
    ctx.combate?.defender?.(on);
  }
  $('btDefenderIcone').innerHTML = icon('ui_shield', 38);
  $('btDefender').addEventListener('pointerdown', (e) => {
    if (e.button || !armed()) return;
    $('btDefender').setPointerCapture(e.pointerId);
    defend(true);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) $('btDefender').addEventListener(name, () => defend(false));

  $('btModo').onclick = () => {
    const i = SHOVEL.findIndex((m) => m.id === state.shovel);
    setShovel(SHOVEL[(i + 1) % SHOVEL.length].id);
  };

  // ---------- laterais: gaveta de ferramentas, painel de testes e botões de girar ----------
  // Nada aqui pausa o jogo: a gaveta fecha ao tocar fora; o painel fica aberto até fechar, para ver o efeito andando.
  let side = null; // 'gaveta' | 'painelTestes' | null
  const SIDES = { gaveta: 'btFerramentas', painelTestes: 'btTestes' };
  function openSide(id) {
    side = id;
    for (const [box, bt] of Object.entries(SIDES)) {
      $(box).hidden = box !== id;
      $(bt).setAttribute('aria-expanded', String(box === id));
    }
    root.classList.toggle('testando', id === 'painelTestes');
    if (id === 'gaveta') drawDrawer();
    if (id === 'painelTestes') drawTests();
  }
  const closeSide = () => { if (side) openSide(null); };
  for (const [box, bt] of Object.entries(SIDES)) $(bt).onclick = () => openSide(side === box ? null : box);
  window.addEventListener('pointerdown', (e) => {
    if (side === 'gaveta' && !e.target.closest?.('#gaveta, #btFerramentas')) closeSide();
  }, true);

  $('gaveta').append(...TOOLS.map((t, i) => toolButton(toolArt(t.id), t.nome, i + 1, false, { gaveta: t.id }, () => {
    closeSide();
    bagTool = true;
    setTool(t.id);
  })));
  function drawDrawer() {
    for (const b of $('gaveta').children) {
      const on = b.dataset.gaveta === state.tool && !state.hold;
      b.classList.toggle('ativa', on);
      b.ariaPressed = String(on);
    }
  }

  /** Muda o tempo e já mostra o que passou a valer. */
  const setTempo = (fn) => () => { fn(); ctx.save?.mark(); drawHud(); };
  const testButton = (nome, arte, data, onclick) => el('button', { ariaPressed: 'false', data, innerHTML: `${arte ? icon(arte, 26) : ''}<span>${nome}</span>`, onclick: setTempo(onclick) });
  const testRow = (nome, ...kids) => el('div', { className: 'linha', role: 'group', ariaLabel: nome }, el('b', { textContent: nome }), ...kids);
  const hourOut = el('output', { id: 'testeHoraTexto' });
  const hourBar = el('input', { id: 'testeHora', type: 'range', min: 0, max: 23, step: 1, ariaLabel: 'Hora do dia', oninput: () => setTempo(() => ctx.tempo.setHora(+hourBar.value))() });
  $('testesCorpo').append(
    testRow('Período', ...PERIODOS.map((p, i) => testButton(p.nome, p.arte, { periodo: i }, () => ctx.tempo.setHora(p.hora)))),
    el('label', { className: 'hora' }, el('b', { textContent: 'Hora' }), hourBar, hourOut),
    testRow('Clima', ...[null, 'sol', 'ameno', 'chuva'].map((c) => testButton(c ? climaInfo(c).nome : 'Automático', c ? climaInfo(c).arte : 'ui_rotate', { clima: c ?? 'auto' }, () => ctx.tempo.setClima(c)))),
    testRow('Estação', ...ESTACOES.map((e, i) => testButton(e.nome, `ui_${e.id}`, { estacao: i }, () => ctx.tempo.setEstacao(i)))),
  );
  $('fecharTestes').innerHTML = icon('ui_close', 20);
  $('fecharTestes').onclick = closeSide;
  /** Marca o que está valendo; no Automático, o clima do momento ganha um contorno. */
  function drawTests() {
    const { tempo } = ctx, h = Math.floor(state.minutes / 60), fixo = state.tempo?.clima ?? null;
    const mark = (sel, on, now = false) => {
      const b = $('testesCorpo').querySelector(sel);
      b.classList.toggle('ativo', on);
      b.classList.toggle('agora', now);
      b.ariaPressed = String(on);
    };
    PERIODOS.forEach((_, i) => mark(`[data-periodo="${i}"]`, i === periodoDe(h)));
    ESTACOES.forEach((_, i) => mark(`[data-estacao="${i}"]`, i === tempo.estacao));
    mark('[data-clima=auto]', !fixo);
    for (const c of ['sol', 'ameno', 'chuva']) mark(`[data-clima=${c}]`, fixo === c, !fixo && tempo.clima === c);
    if (changed('testNeve', tempo.neve)) {
      const { nome, arte } = climaInfo('chuva', tempo.neve);
      $('testesCorpo').querySelector('[data-clima=chuva]').innerHTML = `${icon(arte, 26)}<span>${nome}</span>`;
    }
    if (+hourBar.value !== h) hourBar.value = h;
    hourBar.setAttribute('aria-valuetext', `${h} horas`);
    hourOut.textContent = ctx.systems.clock();
  }

  $('btTestes').innerHTML = icon('ui_testes', 28);
  for (const [id, arte, dir] of [['btCamEsq', 'ui_girar_esq', -1], ['btCamDir', 'ui_girar_dir', 1]]) {
    $(id).innerHTML = icon(arte, 26);
    $(id).onclick = () => ctx.cam.gira?.(dir * QUARTO);
  }
  $('btVirar').innerHTML = `${icon('ui_girar', 30)}<span>Girar</span><kbd>R</kbd>`;
  $('btVirar').onclick = spin;

  // ---------- editor da casa ----------
  let editing = false;
  let holding = null; // seta apertada: { dx, dz, t }

  function startEdit() {
    if (!inside() || !ctx.interior.edit || editing || talk || win || veil.active || ctx.switching || ctx.player.busy) return;
    if (ctx.player.rig.playing === 'sleep') return;
    closeSide();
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
      : `Toque em um móvel para mudar de lugar${onTouch() ? '' : ' (ou Q e E)'}.`;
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
  $('btEditar').innerHTML = `${icon('ui_edit', 26)}<span>Editar casa</span>`;
  $('btEditar').onclick = startEdit;

  // ---------- tela do jogo (só mexe no DOM quando algo muda) ----------
  const shown = {};
  const changed = (key, value) => shown[key] !== value && ((shown[key] = value), true);

  function drawHud() {
    drawHearts();
    const clock = ctx.systems.clock(), night = ctx.systems.isNight();
    if (changed('clock', clock)) $('hora').textContent = clock;
    if (changed('night', night)) {
      $('astro').className = night ? 'lua' : 'sol';
      $('astro').innerHTML = icon(night ? 'ui_moon' : 'ui_sun', 30);
    }
    // Estação ao lado da hora; o clima é um selo no sol ou na lua, só quando não está aberto.
    const { estacao = 0, clima = 'sol', neve = false } = ctx.tempo ?? {}, tempoNome = climaInfo(clima, neve);
    if (changed('estacao', estacao)) $('estacao').innerHTML = icon(`ui_${ESTACOES[estacao].id}`, 22);
    if (changed('clima', `${clima}|${neve}`)) {
      $('clima').hidden = clima === 'sol';
      $('clima').innerHTML = icon(tempoNome.arte, 20);
    }
    if (changed('relogio', `${night}|${estacao}|${clima}`)) {
      const agora = `${night ? 'Noite' : 'Dia'}, ${ESTACOES[estacao].nome}, ${tempoNome.nome.toLowerCase()}`;
      $('relogio').setAttribute('aria-label', `Abrir a janela. ${agora}.`);
      $('relogio').title = `${agora}. Abrir a janela (Tab)`;
    }
    if (side === 'painelTestes') drawTests();
    const place = `${inside()}|${ctx.interior?.id}`;
    if (changed('place', place)) $('btEditar').hidden = !inside() || !ctx.interior.edit; // só a sua casa
    // Dentro das casas não há ferramentas e a câmera é fixa; no deserto a câmera gira, mas a mão é da espada.
    if (changed('gaveta', inside())) { $('btFerramentas').hidden = inside(); if (side === 'gaveta') closeSide(); }
    if (changed('gira', !!ctx.cam?.gira && (!inside() || !!ctx.interior?.aberto))) $('camera').hidden = !shown.gira;
    if (changed('virar', canSpin())) $('btVirar').hidden = !shown.virar;
    if (state.hold && !(state.inv[state.hold] > 0)) state.hold = null; // acabou
    const { tool, shovel, floor, hold } = state;
    if (changed('ferramenta', `${hold}|${tool}`)) {
      const nome = hold ? ITEMS[hold].nome : TOOLS.find((t) => t.id === tool)?.nome ?? '';
      $('btFerramentas').innerHTML = icon(hold ?? toolArt(tool), 32);
      $('btFerramentas').setAttribute('aria-label', `Ferramentas. Na mão: ${nome}`);
      if (side === 'gaveta') drawDrawer();
    }
    const held = hold ? `${hold} ${state.inv[hold]}` : '', first = !('held' in shown);
    if (changed('held', held) && held && !first) flash(); // pegou da mochila ou plantou um

    if (changed('art', `${hold}|${tool}|${shovel}|${floor}|${inside()}|${armed()}`)) {
      const digging = tool === 'shovel' && !hold && !inside();
      $('btUsarIcone').innerHTML = armed() ? icon('ui_sword', 42) : digging ? icon('tool_shovel', 42) : inHand(42)[0];
      $('btModo').hidden = !digging;
      if (digging) {
        const [art, name] = inHand(34);
        $('btModo').innerHTML = `${art}<span>${SHOVEL.map((m) => `<i${m.id === shovel ? ' class="ativo"' : ''}></i>`).join('')}</span>`;
        $('btModo').setAttribute('aria-label', `Pá: ${name}. Trocar`);
      }
    }
    // Texto curto do que "Usar" faria agora; sem nada para usar, o botão some.
    const label = armed() ? 'Bater' : ctx.interact?.usingLabel || '';
    if (changed('using', label)) {
      $('btUsar').hidden = !label;
      $('btUsarTexto').textContent = label.split(' ')[0];
      $('btUsar').setAttribute('aria-label', label || 'Usar');
      $('btUsar').title = label;
    }
  }

  function toggleMute() {
    ctx.audio.setMuted(!state.muted);
    ctx.save?.mark();
    toast(state.muted ? 'Som desligado' : 'Som ligado', state.muted ? 'ui_mute' : 'ui_sound');
  }

  let promptText = null;
  function prompt(text) {
    if (text === promptText) return;
    promptText = text;
    $('dica').hidden = $('btAgir').hidden = !text;
    if (text) $('dicaTexto').textContent = text;
  }
  $('relogio').onclick = () => hub();
  $('dica').onclick = () => ctx.interact?.act();
  $('btAgirIcone').innerHTML = icon('tool_hand', 34);

  events.on('goal', ({ goal }) => toast(`${goal.titulo}: feito! Ganhou ${prizeText(goal.premio)}.`, 'ui_star'));

  // ---------- toque ----------
  const touch = (ctx.touch = { x: 0, z: 0, use: false });
  const zone = $('direcional'), ring = $('aro'), knob = $('pino');
  let stick = null; // { id, x, y, at, far }: dedo do direcional e o centro, onde ele encostou
  if (!state.pos) root.classList.add('ensina'); // jogo novo: o direcional fica à vista até ser usado

  const reach = () => ring.offsetWidth * 0.36; // px do centro até a borda
  function moveStick(e) {
    const REACH = reach();
    let x = (e.clientX - stick.x) / REACH, z = (e.clientY - stick.y) / REACH;
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    stick.far = Math.max(stick.far, len);
    knob.style.transform = `translate(${x * REACH}px, ${z * REACH}px)`;
    touch.x = len < 0.18 ? 0 : x;
    touch.z = len < 0.18 ? 0 : z;
  }
  function releaseStick() {
    stick = null;
    touch.x = touch.z = 0;
    ring.classList.remove('ligado');
    ring.style.cssText = knob.style.transform = '';
  }
  function releaseTouch() {
    releaseStick();
    stopUse();
    defend(false);
  }
  function stopUse() {
    if (touch.use && armed()) ctx.combate.soltar?.();
    touch.use = false;
  }
  /** Zoom de dois dedos que começou na área do direcional: devolve os dedos para a tela do jogo. */
  const toCanvas = (id, x, y) => $('tela').dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
  function secondFinger(e) {
    if (!stick || e.pointerId === stick.id || e.timeStamp - stick.at > PINCH * 1000 || stick.far > 0.5) return;
    const { id, x, y } = stick;
    releaseStick();
    toCanvas(id, x, y);
    if (e.currentTarget === zone) toCanvas(e.pointerId, e.clientX, e.clientY);
  }
  $('tela').addEventListener('pointerdown', secondFinger);
  zone.addEventListener('pointerdown', (e) => {
    if (stick) { secondFinger(e); return; }
    const room = reach() * 0.8; // perto da beirada o centro chega para dentro
    const x = clamp(e.clientX, room, innerWidth - room), y = clamp(e.clientY, room, innerHeight - room);
    stick = { id: e.pointerId, x, y, at: e.timeStamp, far: 0 };
    zone.setPointerCapture(e.pointerId);
    const r = zone.getBoundingClientRect();
    ring.style.cssText = `left:${x - r.left}px; top:${y - r.top}px`;
    ring.classList.add('ligado');
    root.classList.remove('ensina');
    moveStick(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === stick?.id) moveStick(e); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zone.addEventListener(name, (e) => { if (e.pointerId === stick?.id) releaseStick(); });
    $('btUsar').addEventListener(name, stopUse);
  }
  $('btUsar').addEventListener('pointerdown', (e) => {
    if (e.button) return;
    $('btUsar').setPointerCapture(e.pointerId);
    touch.use = true;
    if (armed()) ctx.combate.atacar(); else ctx.interact?.useTool();
  });
  // "Agir" usa click: se abrisse a janela no toque inicial, o mesmo dedo a fecharia ao soltar.
  $('btAgir').onclick = () => ctx.interact?.act();
  root.addEventListener('contextmenu', (e) => e.preventDefault()); // segurar o botão não abre menu

  // device.js liga e desliga a classe "toque"; sem ele, vale o ponteiro.
  if (!ctx.device && matchMedia('(pointer: coarse)').matches) root.classList.add('toque');
  window.addEventListener('pointerdown', (e) => {
    root.classList.remove('teclas');
    if (!ctx.device && e.pointerType === 'touch') root.classList.add('toque');
  });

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
    if (root.hidden) return true; // o menu principal está na frente
    if (!ctx.device) root.classList.remove('toque');
    root.classList.add('teclas'); // mostra a marca do teclado nas janelas
    if (e.code === 'Tab') e.preventDefault();
    if (veil.active || talk || win || editing) {
      if (STEP[e.code] || CONFIRM.has(e.code) || e.code === 'Escape') e.preventDefault();
      if (veil.active) return true;
      if (talk) talkKey(e); else if (win) windowKey(e); else editorKey(e);
      return true;
    }
    if (islandEdit()) return false; // as teclas são do editor da ilha
    if (e.repeat) return false;
    if (toolKey(e)) return true;
    if (e.code === 'KeyR') { // Q e E são da câmera (main.js)
      if (!inside()) cycle();
      return true;
    }
    if (e.code === 'Escape' && side) { play('ui_close'); closeSide(); return true; }
    const action = {
      Tab: () => hub(), Escape: () => hub(), KeyI: bag, KeyB: () => hub('colecao'), KeyN: () => hub('mapa'), KeyO: goals, KeyH: help, KeyM: toggleMute,
    }[e.code];
    action?.();
    return !!action;
  }

  // ---------- quadro a quadro ----------
  let tick = 0;
  function update(dt) {
    if (changed('edicaoIlha', islandEdit())) { root.classList.toggle('na-edicao', shown.edicaoIlha); if (shown.edicaoIlha) { closeSide(); releaseTouch(); } }
    updateVeil(dt);
    updateTalk(dt);
    updateEditor(dt);
    updateMap(dt);
    for (let i = toasts.length - 1; i >= 0; i--) {
      const t = toasts[i];
      t.left -= dt;
      t.node.classList.toggle('saindo', t.left < 0.25);
      if (t.left <= 0) { t.node.remove(); toasts.splice(i, 1); }
    }
    if (hurtLeft > 0 && (hurtLeft -= dt) <= 0) $('coracoes').classList.remove('tremer');
    if (flashLeft > 0 && (flashLeft -= dt) <= 0) $('rapido').hidden = true;
    tick -= dt;
    if (tick <= 0) { tick = 0.15; drawHud(); }
  }
  layout();

  return {
    toast, say, prompt, fade, shop, collection, melhorias, bag, wardrobe, goals, hub, touchGoal, update, key, setTool, releaseTouch,
    get isOpen() { return !!(talk || win || veil.active || editing); },
    show() { root.hidden = false; layout(); drawHud(); },
    /** Some com tudo (menu principal na frente). */
    hide() { closeWindow(true); closeSide(); releaseTouch(); root.hidden = true; },
  };
}
