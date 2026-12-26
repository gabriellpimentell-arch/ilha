// Interface: relógio, avisos, conversa, janela única com abas, lojas, guarda-roupa, editor da casa e toque.
// Na Ilha do Recomeço, também: Fazer (bancada), obra (plaquinha), Missões, cartãozinho, pensamento e dica (contrato 1.0).
// A estrutura fica em index.html e o visual em style.css; aqui só o comportamento.
import { ITEMS, SHOPS, PRIZES, idsItens } from './data/items.js';
import { BUILDINGS } from './data/buildings.js';
import { AVISOS, PENSA } from './data/falas-historia.js';
import { MISSOES } from './data/historia.js';
import { NPCS } from './data/npcs.js';
import { DE_ONDE, GRUPOS, LOTES, PISOS_ITEM } from './data/receitas.js';
import { KINDS, clamp } from './core.js';
import { LOOK, LOOK_SLOTS } from './outfit.js';
import { ICON_IDS, icon, kindIcon } from './icons.js';
import { rostos } from './mapa/gente.js';
import { pinceis } from './mapa/pincel.js';
import { ESTACOES } from './tempo.js';
import { createMapView } from './mapview.js';
import { createArquivo } from './menu.js';
import { optionsPanel, vizinho as neighbor } from './options.js';

/** Ferramentas na ordem das teclas 1 a 8 (as duas últimas, só na história). uso: o que "Usar" faz com ela. */
export const TOOLS = [
  { id: 'hand', nome: 'Mão', uso: 'Guarda enfeites e arranca plantas e pedras.' },
  { id: 'shovel', nome: 'Pá', uso: 'Mexe no bloco à sua frente.' },
  { id: 'can', nome: 'Regador', uso: 'Planta regada cresce no dia seguinte.' },
  { id: 'net', nome: 'Rede', uso: 'Chegue devagar e pegue bichinhos.' },
  { id: 'rod', nome: 'Vara', uso: 'De frente para a água. Boia afundou? Use de novo!' },
  { id: 'hoe', nome: 'Enxada', uso: 'Prepara a terra: nela, as plantas crescem mais rápido.' },
  { id: 'axe', nome: 'Machadinho', curto: 'Machado', uso: 'Derruba árvores. Elas voltam em dois dias!' },
  { id: 'pick', nome: 'Picareta', uso: 'Quebra as pedras grandes e acha ferro.' },
];
/** O que muda no uso delas na história. */
const USO_HISTORIA = {
  hand: 'Guarda enfeites, cata o que está no chão e tira mudas e flores.',
  can: 'Uma gota por bloco. Encha no mar, no lago ou no chafariz.',
  hoe: 'Prepara a terra para plantar a horta.',
};
/** Primeiro desenho que existir na lista; sem nenhum, o último (vira o pacotinho). */
const TEM_ARTE = new Set(ICON_IDS);
const arte = (...ids) => ids.find((id) => TEM_ARTE.has(id)) ?? ids.at(-1);
const toolArt = (id) => arte(...(id === 'hoe' ? ['hoe'] : [`tool_${id}`, id]));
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
/** O que a pá faz, na ordem das teclas Z, X e C. */
const SHOVEL = [
  { id: 'raise', nome: 'Subir', tecla: 'Z' },
  { id: 'lower', nome: 'Abaixar', tecla: 'X' },
  { id: 'floor', nome: 'Piso', tecla: 'C' },
];
/** Na história, em blocos inteiros: Terra enche até o chão, Praia faz areia e Morro sobe um degrau. */
const SHOVEL_HISTORIA = [
  { id: 'land', nome: 'Terra', tecla: 'Z' },
  { id: 'lower', nome: 'Abaixar', tecla: 'X' },
  { id: 'floor', nome: 'Piso', tecla: 'C' },
  { id: 'beach', nome: 'Praia', tecla: 'V' },
  { id: 'raise', nome: 'Morro', tecla: 'G' },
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
  enfeite: 'Enfeites', isca: 'Iscas', peixe: 'Peixes', bicho: 'Bichos', material: 'Materiais', horta: 'Colheitas', piso: 'Pisos',
};
/** Id do piso (KINDS) -> item que ele gasta; fora daqui, é de graça. */
const BLOCO_DE = Object.fromEntries(Object.entries(PISOS_ITEM).flatMap(([item, pisos]) => pisos.map((k) => [k, item])));
const GOTA = icon('ui_gota', 16);
/** Onde se compra em cada loja: a construção que precisa estar pronta. */
const PREDIO = { cartola: 'townhall', ...Object.fromEntries(Object.entries(BUILDINGS).filter(([, b]) => b.loja).map(([type, b]) => [b.loja, type])) };
const MIN_BLOCKS = 24;      // a mochila sempre mostra pelo menos isto
const DOUBLE = 0.4;         // s entre os dois toques que usam o item direto
const HOLD_WAIT = 0.35, HOLD_EVERY = 0.07; // s: segurar uma seta do editor repete

const LETTER = 0.035;       // s por letra na tela (o murmúrio sai a cada 2 letras = 0,07 s)
const COMMA = 0.12;         // pausa extra na pontuação
const TOAST = 2.8;          // s de cada aviso
const CONTA = 2;            // s do aviso com a conta de uma obra
const CARTAO = 4;           // s do cartãozinho de missão, antes de voar para o relógio
const VOO = 0.45;           // s do voo
const DICA_MAX = 25;        // s: uma dica esquecida some sozinha
const FLASH = 1.5;          // s do ícone do que está na mão, ao trocar
const HURT = 0.45;          // s de tremida dos corações
const FADE = 0.2;           // s para escurecer e para clarear
const MAP_EVERY = 0.33;     // s entre desenhos do mapa aberto (os vizinhos andam)
const PINCH = 0.35;         // s: segundo dedo logo depois do primeiro é zoom, não direcional
const CONFIRM = new Set(['KeyE', 'Enter', 'NumpadEnter', 'Space']);
const DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const STEP = { ArrowUp: -1, ArrowLeft: -1, KeyW: -1, KeyA: -1, ArrowDown: 1, ArrowRight: 1, KeyS: 1, KeyD: 1 };

const $ = (id) => document.getElementById(id);
/** 'Tábua' → 'Tábuas', 'Piso de pedra' → 'Pisos de pedra', 'Cerca branca' → 'Cercas brancas'. */
const plural = (nome) => nome.replace(/^.*?(?= d[eo] | da |$)/, (p) => p.replace(/sol\b/, 'sóis').replace(/([^s\s])(?=\s|$)/g, '$1s'));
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
  /** Ilha do Recomeço? Tudo o que é só dela começa por aqui. */
  const nova = ctx.historia?.ativa === true;
  const holdable = (id) => !!(ITEMS[id]?.planta || ITEMS[id]?.coloca || (nova && ITEMS[id]?.colocaHistoria));
  const owned = () => idsItens(nova).filter((id) => state.inv[id] > 0);
  const modos = nova ? SHOVEL_HISTORIA : SHOVEL;
  const modeArt = (m) => `${nova ? 'pa' : 'ui'}_${m.id}`;
  /** Ferramentas que a pessoa tem; `tecla` é sempre a mesma para cada uma. */
  const ferramentas = () => TOOLS.map((t, i) => ({ ...t, tecla: i + 1, uso: (nova && USO_HISTORIA[t.id]) || t.uso })).filter((t) => (nova ? ctx.historia.temFerramenta(t.id) : t.tecla <= 6));
  /** Blocos que restam do piso k (índice em KINDS); null = de graça. */
  const blocos = (k) => (nova && BLOCO_DE[KINDS[k]?.id] ? state.inv[BLOCO_DE[KINDS[k].id]] ?? 0 : null);
  /** Na história, moeda só serve depois da prefeitura pronta. */
  const usaMoeda = () => !nova || ctx.historia.pronta('townhall');
  const inside = () => ctx.mode === 'dentro';
  /** No deserto, com espada e escudo na mão. */
  const armed = () => !!ctx.combate?.armado;
  /** No modo edição da ilha (editor.js) só a interface dele aparece. */
  const islandEdit = () => !!ctx.editor?.ativo;
  /** A tela de criar o personagem (criador.js) está aberta: tudo aqui espera. */
  const criando = () => !!ctx.criador?.aberto;
  const noTools = () => toast(armed() ? 'Aqui no deserto, só espada e escudo.' : 'Ferramentas só lá fora.');
  const onTouch = () => root.classList.contains('toque');

  // ---------- botões: som, sem roubar o foco do teclado ----------
  root.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    if (!['btUsar', 'btDefender', 'btVirar'].includes(b.id)) play('ui_select'); // estes já têm o som da própria ação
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
  /** art: ícone opcional ao lado do texto. conta: aviso de `chave`, que troca de número no lugar em vez de empilhar. */
  function toast(msg, art, chave) {
    if (!msg) return;
    const s = chave ? CONTA : TOAST, old = toasts.find((t) => t.msg === msg || (chave && t.chave === chave));
    if (old) {
      old.left = s;
      if (old.msg !== msg) { old.msg = msg; old.node.lastChild.textContent = msg; }
      return;
    }
    const node = el('div', { className: 'aviso' }, art && pic(art, 28), el('span', { textContent: msg }));
    $('avisos').append(node);
    toasts.push({ msg, node, left: s, chave });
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
    if (talk || veil.active || editing || criando()) return false; // nada abre por cima de conversa, troca de cena ou edição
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
  const abas = TABS.map((o) => (nova && o.id === 'objetivos' ? { ...o, nome: 'Missões', arte: 'ui_missao' } : o));
  let hubTab = 'mochila';
  const tabId = ({ id }) => `aba${id[0].toUpperCase()}${id.slice(1)}`;
  $('marcadores').append(...abas.map((t) => el('button', {
    id: tabId(t), role: 'tab', title: `${t.nome} (${t.tecla})`, ariaLabel: t.nome, onclick: () => showTab(t.id),
    innerHTML: `${icon(t.arte, 34)}<span>${t.nome}</span><kbd>${t.tecla}</kbd>`,
  })));

  function showTab(id) {
    hubTab = id;
    const t = abas.find((o) => o.id === id), page = pages[id];
    for (const o of abas) {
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
    if (nova && it.tipo === 'material') return { aviso: `Para obras e para a bancada. ${DE_ONDE[id] ?? ''}` };
    if (nova && it.tipo === 'piso' && !it.coloca) return { aviso: 'Escolha a pá, em Piso, e ponha onde quiser.' };
    const friend = ctx.interact.giftFor(id); // vizinho perto que ainda pode ganhar presente hoje
    if (friend) return { texto: `Dar para ${friend.data.nome}` };
    if (it.tipo === 'fruta' || it.tipo === 'lanche' || it.tipo === 'horta') return { texto: 'Comer' };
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
    innerHTML: `${icon(art, 38)}<span>${TOOLS.find((t) => t.nome === nome)?.curto ?? nome}</span><kbd>${tecla}</kbd>`, onclick,
  });
  /** Na história, o regador mostra as gotas e o piso calçado, os blocos que restam. */
  const selo = (n, agua) => el('i', { className: `selo${agua ? ' agua' : ''}${n > 0 ? '' : ' acabou'}`, innerHTML: agua ? GOTA : '' }, String(n));
  const gotas = (id) => nova && id === 'can' && selo(ctx.horta.agua, true);
  function pickTool(id, close) {
    if (inside()) { noTools(); return; }
    setTool(id);
    bagTool = true;
    if (close) closeWindow(); else refresh();
  }
  const toolbar = () => el('div', { className: 'ferramentas', role: 'group', ariaLabel: 'Ferramentas', data: { n: ferramentas().length } }, ...ferramentas().map((t) => {
    const b = toolButton(toolArt(t.id), t.nome, t.tecla, t.id === state.tool && !state.hold, { tool: t.id }, () => pickTool(t.id, twice(t.id)));
    b.append(gotas(t.id) || '');
    b.confirm = () => pickTool(t.id, bagTool && t.id === state.tool && !state.hold); // Enter de novo fecha
    return b;
  }));
  function toolDetail() {
    const t = ferramentas().find((o) => o.id === state.tool) ?? ferramentas()[0];
    if (t.id === 'can' && nova) return [about(toolArt(t.id), t.nome, t.uso), chips(chip(pic('ui_gota', 20), `${ctx.horta.agua} de ${ctx.horta.cabe} gotas`))];
    if (t.id !== 'shovel') return [about(toolArt(t.id), t.nome, t.uso)];
    const floor = KINDS[state.floor], resta = blocos(state.floor);
    const lista = KINDS.map((k, i) => i).filter((i) => !KINDS[i].oculto && blocos(i) !== 0);
    return [
      state.shovel !== 'floor' && about('tool_shovel', t.nome, t.uso),
      el('div', { className: 'modos', role: 'group', ariaLabel: 'O que a pá faz', data: { n: modos.length } }, ...modos.map((m) => toolButton(modeArt(m), m.nome, m.tecla,
        m.id === state.shovel, { shovel: m.id }, () => setShovel(m.id)))),
      state.shovel === 'floor' && el('b', { className: 'nomePiso', textContent: `${floor?.nome ?? ''}${resta === null ? '' : `: ${resta === 1 ? 'resta 1 bloco' : `restam ${resta} blocos`}`}` }),
      state.shovel === 'floor' && el('div', { className: 'pisos', role: 'group', ariaLabel: 'Pisos' }, ...lista.map((i) => {
        const k = KINDS[i], n = blocos(i), b = el('button', {
          className: `piso${i === state.floor ? ' ativa' : ''}`, title: k.nome, ariaLabel: `Piso: ${k.nome}${n === null ? '' : `, ${n}`}`, ariaPressed: String(i === state.floor),
          innerHTML: kindIcon(i, 44), data: { floor: i }, onclick: () => { setFloor(i); if (twice(`piso${i}`)) closeWindow(); },
        });
        if (n !== null) b.append(selo(n));
        return b;
      })),
      state.shovel === 'floor' && nova && !Object.keys(PISOS_ITEM).some((id) => state.inv[id] > 0) && note('Pedra, madeira e tijolinho se fazem na bancada.'),
    ];
  }
  function itemDetail() {
    if (!bagItem) return [note('Vazia por enquanto. Conchas, frutas, peixes e bichinhos vêm parar aqui.')];
    const it = ITEMS[bagItem], act = itemAction(bagItem), heal = ctx.systems.healing?.(bagItem) ?? 0;
    return [
      about(bagItem, it.nome, it.desc),
      chips(chip(`Você tem ${state.inv[bagItem]}`), heal > 0 ? chip(...hearts(heal, heal).map((h) => pic(h, 22)))
        : vale(bagItem) > 0 && usaMoeda() && chip('Vale', coins(vale(bagItem)))),
      act.texto ? buttons(action(act.texto, () => useItem(bagItem))) : note(act.aviso),
      ITEMS[bagItem].tipo === 'material' && montar(false),
    ];
  }
  /** Preço de venda nesta ilha; 0 = não se vende. */
  const vale = (id) => ctx.shop?.preco(id) ?? ITEMS[id].venda;
  /** História: a bancada se faz aqui mesmo, com troncos, e vai direto para a mão. Já dá: botão no alto da mochila; falta tronco: no detalhe do material. */
  function montar(pronta) {
    const r = nova && ctx.oficina.receitas(null).find((o) => o.id === 'bancada');
    if (!r || r.jaTem || r.pode !== pronta) return null;
    const monta = () => {
      const feito = ctx.oficina.fazer('bancada', 1, null);
      if (!feito.ok) { toast(feito.reason); play('error'); return; }
      ctx.player?.setTool(state.tool);
      closeWindow();
      toast('Bancada na mão. Escolha um lugar e toque em Usar.', 'bancada');
      touched();
    };
    const b = action('', r.pode ? monta : () => { play('error'); toast(DE_ONDE[r.pede[0].id], r.pede[0].id); }, `${r.pode ? 'acao' : 'caro'} montar`);
    b.append(pic('bancada', 34), el('span', { textContent: 'Montar bancada' }), ...r.pede.map((p) => conta(p)));
    return buttons(b);
  }
  /** "3/8" com o desenho; verde quando já chega. */
  const conta = ({ id, tem, precisa }) => el('span', { className: `ficha${tem >= precisa ? ' tem' : ''}`, title: ITEMS[id]?.nome ?? '' }, pic(id, 24), `${Math.min(tem, precisa)}/${precisa}`);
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
    extra: () => [dayChip(), usaMoeda() && balance()].filter(Boolean),
    draw() {
      const list = owned(), materiais = nova ? list.filter((id) => ['material', 'piso'].includes(ITEMS[id].tipo) && !ITEMS[id].coloca) : [];
      const outros = materiais.length ? list.filter((id) => !materiais.includes(id)) : list;
      bagItem = keep([...outros, ...materiais], bagItem);
      const bloco = (id) => block({
        id, label: `${ITEMS[id].nome}, ${state.inv[id]}`, tag: state.inv[id], chosen: !bagTool && id === bagItem, hand: id === state.hold,
        pick: (e) => {
          bagItem = id;
          bagTool = false;
          if (e && twice(id)) useItem(id); else refresh();
        },
        confirm: () => useItem(id),
      });
      const partes = materiais.length ? [el('h3', { textContent: 'Materiais' }), grid(materiais.map(bloco)), el('h3', { textContent: 'O resto da mochila' }), grid(outros.map(bloco), 1)] : [grid(outros.map(bloco), MIN_BLOCKS)];
      return [pane([!armed() && toolbar(), nova && montar(true), scroll(...partes)], bagTool ? toolDetail() : itemDetail())];
    },
  };

  // ---------- aba Coleção ----------
  const speciesOf = (tipo) => Object.keys(ITEMS).filter((id) => ITEMS[id].tipo === tipo);
  const isCaught = (id) => state.album?.[id] > 0;
  const hours = ([a, b]) => `das ${a}h às ${b}h`;
  const PLACE = { mar: 'no mar', lago: 'no lago', tudo: 'no mar e no lago' };
  const lojas = () => (nova ? Object.keys(PREDIO).filter((s) => SHOPS[s] && ctx.historia.pronta(PREDIO[s])) : Object.keys(SHOPS));
  const sellers = (id) => lojas().filter((s) => (ctx.shop?.itens(s) ?? SHOPS[s].itens).includes(id)).map((s) => SHOPS[s].nome).join(', ');
  const clue = (id, it = ITEMS[id]) => (it.tipo === 'peixe' ? `Vive ${PLACE[it.onde]}${it.horas ? `, ${hours(it.horas)}` : ', a qualquer hora'}.`
    : it.tipo === 'bicho' ? 'Pegue com a rede. Chegue devagarinho!'
      : sellers(id) ? `À venda: ${sellers(id)}.` : (nova && DE_ONDE[id]) || 'Procure pela ilha.');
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
      seen && chips(n > 0 && chip(`Já pegou ${n}`), state.inv[id] > 0 && chip(`Na mochila: ${state.inv[id]}`), vale(id) > 0 && usaMoeda() && chip('Vale', coins(vale(id)))),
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
      ready && (win.mayor ? action('Receber prêmios', claim, 'acao cheio') : note(ctx.historia?.abriu('colecao') === false ? 'Tem prêmio esperando! O prefeito entrega quando a prefeitura ficar pronta.' : 'Tem prêmio esperando! Fale com o prefeito, na prefeitura.')),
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
  if (nova) {
    for (const [i, linhaNova] of [
      [HELP.findIndex(([k]) => k.startsWith('1 2')), ['1–8', 'Escolher a ferramenta que você tem']],
      [HELP.findIndex(([k]) => k.startsWith('Z')), ['Z X C V G', 'Pá: terra, abaixar, piso, praia, morro']],
    ]) HELP[i] = linhaNova;
    TIPS.splice(0, TIPS.length,
      ['tool_axe', 'Machadinho na mão e segure Usar: a árvore cai e volta em dois dias.'],
      ['bancada', 'Na bancada, os troncos viram tábuas. O pontinho dourado é receita nova.'],
      ['ui_martelo', 'Chegue perto da plaquinha de uma obra e entregue aos poucos.'],
      ['tool_can', 'Ficou sem gotas? Use o regador de frente para a água.'],
      ['ui_missao', 'Esqueceu o que fazer? Toque no relógio e veja as Missões.']);
    TIPS_DESERT.length = 0;
  }
  /** O recado de guardar e trazer, o arquivo conferido e a trava enquanto trabalha. */
  const arquivo = nova && createArquivo(ctx);
  let recado = '', pacote = null, ocupado = false;
  async function comArquivo(passo) {
    if (ocupado) return;
    ocupado = true;
    try { recado = await passo() ?? ''; } finally { ocupado = false; }
    refresh();
  }
  const guardarTrazer = () => [
    recado && el('p', { className: 'nota recado', textContent: recado }),
    big('ui_guardar', 'Guardar minha ilha', () => comArquivo(() => arquivo.guarda(ctx.saves.ativa))),
    big('ui_trazer', 'Trazer uma ilha de volta', () => comArquivo(async () => {
      const r = await arquivo.escolhe();
      if (r?.pacote) pacote = r.pacote;
      return r?.recado;
    })),
  ];
  function conferencia() {
    const { arte: art, nome, achei, sai } = arquivo.conferencia(pacote);
    const troca = (guardando) => () => comArquivo(async () => { const r = await arquivo.troca(pacote, guardando); if (r) pacote = null; return r; });
    return [
      el('div', { className: 'meta agora achei' }, pic(art, 72), el('div', { className: 'texto' }, el('b', { textContent: `Encontrei: ${nome}` }), ...achei.map((x) => el('small', { textContent: x })))),
      sai && note(sai),
      sai && big('ui_guardar', 'Guardar a de agora e trocar', troca(true), 'acao'),
      big('ui_trazer', sai ? 'Trocar sem guardar' : 'Trazer esta ilha', troca(false), sai ? 'perigo' : 'acao'),
      big('ui_back', 'Deixar como está', () => { pacote = null; refresh(); }),
    ];
  }
  let optTab = 'ajustes', asking = false; // asking: confirmando o recomeço
  const big = (art, text, onclick, className = 'suave') => {
    const b = action('', onclick, `${className} grande`);
    b.append(pic(art, 34), el('span', { textContent: text }));
    return b;
  };
  const optionPages = {
    ajustes: () => [ctx.criador && big(arte('ui_personagem', 'ui_star'), 'Mudar o visual', () => criar('opcoes')), ctx.options ? optionsPanel(ctx.options)
      : big(state.muted ? 'ui_mute' : 'ui_sound', state.muted ? 'Ligar o som' : 'Desligar o som', () => { toggleMute(); refresh(); })],
    ajuda: () => [
      el('div', { className: 'ajuda' }, ...(onTouch() ? HELP_TOUCH : HELP).map(([keys, text]) => el('div', {},
        el('span', {}, ...(onTouch() ? [keys] : keys.split(' ')).map((k) => el('kbd', { textContent: k }))), el('span', { textContent: text })))),
      el('div', { className: 'dicas' }, ...[...TIPS, ...TIPS_DESERT].map(([art, text]) => el('div', {}, pic(art, 36), el('small', { textContent: onTouch() ? text.replace(/ \([^)]*\)/g, '') : text })))),
    ],
    jogo: () => (asking ? [
      note(`A ilha, a mochila e as amizades voltam ao começo. Não dá para desfazer.${nova ? ' A vila pronta não muda.' : ''}`),
      big('ui_back', 'Não, continuar jogando', () => { asking = false; refresh(); }),
      big('ui_reset', 'Sim, apagar tudo', restart, 'perigo'),
    ] : pacote ? conferencia() : [
      big('ui_home', !nova || ctx.historia.pronta('house') ? 'Voltar para casa' : 'Voltar para a prefeitura', () => { closeWindow(); ctx.goHome?.(); }),
      ...(nova ? guardarTrazer() : []),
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
    enter() { asking = false; recado = ''; pacote = null; },
    draw: () => [
      tabs([['ajustes', 'Ajustes'], ['ajuda', 'Ajuda'], ['jogo', 'Jogo']], optTab, (id) => { optTab = id; asking = false; recado = ''; pacote = null; }),
      scroll(...optionPages[optTab]().filter(Boolean)),
    ],
  };
  const help = () => { optTab = 'ajuda'; hub('opcoes'); };

  // ---------- aba Missões (Ilha do Recomeço): as abertas em cima, os objetivos embaixo ----------
  const NOME = Object.fromEntries(NPCS.map((n) => [n.id, n.nome]));
  const retratos = new Map();
  /** Rosto do vizinho, o mesmo do mapa. */
  function rosto(id, className = 'desenho rosto') {
    if (!retratos.has(id)) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), r = 40, b = pinceis(g);
      c.width = 116; c.height = 128;
      b.linha = 0.1;
      g.lineCap = g.lineJoin = 'round';
      g.setTransform(r, 0, 0, r, c.width / 2, 76);
      rostos(b).rosto(NPCS.find((n) => n.id === id)?.model ?? id);
      retratos.set(id, c.toDataURL());
    }
    return el('span', { className }, el('img', { src: retratos.get(id), alt: '' }));
  }
  const obraArt = (type, dono) => arte(`obra_${type}:${dono}`, `obra_${type}`, 'ui_martelo');
  /** O desenho de uma missão: quem pediu ou, sem ninguém, o que ela constrói. */
  const caraDe = (m) => (m.npc ? rosto(m.npc) : pic(m.obra ? obraArt(m.obra.type, m.obra.dono) : 'ui_missao', 46));
  /** Uma linha de "tem/precisa". bolsa: o que está na mochila e ainda não foi entregue (parte listrada da barra). */
  function linha({ arte: art, texto, tem, precisa, bolsa = 0, sub }) {
    const ok = tem >= precisa, pct = (n) => `${Math.min(100, Math.round(n / precisa * 100))}%`;
    return el('div', { className: `linhaTem${ok ? ' ok' : ''}` }, pic(arte(art, 'ui_star'), 34),
      el('div', {}, el('span', { className: 'nome', textContent: texto }), el('span', { className: 'conta', textContent: ok && precisa === 1 ? '' : `${Math.min(tem, precisa)}/${precisa}` }),
        precisa > 1 && el('span', { className: 'barra' }, el('span', { style: `width:${pct(tem)}` }), bolsa > 0 && !ok && el('span', { className: 'bolsa', style: `width:${pct(Math.min(bolsa, precisa - tem))}` })),
        sub && !ok && el('small', { textContent: sub })),
      ok && pic('ui_check', 26));
  }
  /** O que dizer embaixo da linha: o aviso da brincadeira, o que está na mochila ou de onde vem. */
  function subDe(l) {
    if (l.aviso) return AVISOS[l.aviso] ?? '';
    const faltam = l.precisa - l.tem;
    if (l.bolsa > 0) return l.bolsa >= faltam ? 'Já está na mochila: é só entregar.' : `Mais ${l.bolsa} na mochila.`;
    return l.deOnde ?? '';
  }
  function missionCard(m) {
    const quem = NOME[m.npc];
    if (m.nova) {
      return el('div', { className: 'meta missao nova', data: { missao: m.id } }, caraDe(m), el('div', { className: 'texto' }, el('b', { textContent: m.titulo }), el('small', { textContent: `${quem} quer falar com você.` })));
    }
    return el('div', { className: 'meta missao', data: { missao: m.id } }, caraDe(m), el('div', { className: 'texto' }, el('b', { textContent: m.titulo }), el('small', { textContent: touchGoal(m).dica })),
      el('div', { className: 'linhas' }, ...m.metas.map((l) => linha({ ...l, sub: subDe(l) }))));
  }
  const missionsPage = {
    extra: () => [chip(pic('ui_star', 20), `${MISSOES.filter((m) => ctx.historia.feita(m.id)).length} de ${MISSOES.length}`)],
    draw() {
      const list = ctx.historia.missoes(), minhas = new Set(MISSOES.map((m) => m.id)), goals = ctx.progress.list().filter((g) => !minhas.has(g.goal.id));
      const acabou = MISSOES.length > 0 && MISSOES.every((m) => ctx.historia.feita(m.id));
      return [scroll(
        !list.length && note(acabou ? AVISOS.completa : ctx.historia.viagem ? AVISOS.barco : 'Nada para agora. Que tal passear? Logo alguém aparece.'),
        list.length > 0 && el('div', { className: 'metas missoes' }, ...list.map(missionCard)),
        goals.length > 0 && el('h3', { textContent: 'Para fazer quando quiser' }),
        goals.length > 0 && el('div', { className: 'metas' }, ...[...goals.filter((g) => !g.feito), ...goals.filter((g) => g.feito)].map(({ goal, valor, feito }) => goalCard({
          art: 'ui_star', title: goal.titulo, text: feito ? '' : touchGoal(goal).dica, value: valor, total: goal.alvo, prize: goal.premio, done: feito,
        }))))];
    },
  };

  const pages = { mochila: bagPage, colecao: collectionPage, mapa: mapPage, objetivos: nova ? missionsPage : goalsPage, opcoes: optionsPage };

  // ---------- bancada: Fazer ----------
  let receita = null; // a escolhida, para reabrir nela
  /** obj: a bancada do mundo (null = pela mochila). */
  function fazer(obj = null) {
    if (!nova) return false;
    const todas = () => ctx.oficina.receitas(obj);
    const artOf = (r) => (r.ferramenta ? arte(r.id, `tool_${r.id}`) : r.id);
    const nomeDe = (r) => r.nome ?? ITEMS[r.id]?.nome ?? r.id;
    const max = (r) => (r.pode ? r.max ?? Math.min(...r.pede.map((p) => Math.floor(p.tem / p.precisa))) : 0);
    function faz(r, n) {
      const feito = ctx.oficina.fazer(r.id, n, obj);
      if (!feito.ok) { toast(feito.reason); play('error'); refresh(); return; }
      if (r.ferramenta) {
        setTool(r.ferramenta);
        const t = TOOLS.findIndex((o) => o.id === r.ferramenta);
        toast(`${nomeDe(r)} na mão!${onTouch() ? '' : ` Tecla ${t + 1}.`}`, artOf(r));
      } else toast(`+${(feito.fez || 1) * r.da} ${(feito.fez || 1) * r.da > 1 ? plural(nomeDe(r)) : nomeDe(r)}`, artOf(r), `fazer_${r.id}`);
      drawHud();
      refresh();
    }
    function detail(r) {
      const n = max(r);
      return [
        about(artOf(r), nomeDe(r), r.desc ?? ITEMS[r.id]?.desc ?? ''),
        r.jaTem ? note('Você já tem. Está pronta para usar!') : el('div', { className: 'linhas' }, ...r.pede.map((p) => linha({
          arte: p.id, texto: ITEMS[p.id]?.nome ?? p.id, tem: p.tem, precisa: p.precisa, sub: DE_ONDE[p.id],
        }))),
        !r.jaTem && buttons(
          action(r.ferramenta ? 'Fazer' : `Fazer ${r.da}`, () => (n ? faz(r, 1) : falta(r)), n ? 'acao' : 'caro', { fazer: 1 }),
          n > 1 && !r.ferramenta && action(`Fazer tudo: ${n * r.da}`, () => faz(r, n), 'suave', { fazer: 'tudo' })),
      ];
    }
    function falta(r) {
      const p = r.pede.find((o) => o.tem < o.precisa);
      play('error');
      if (p) toast(`${ITEMS[p.id]?.nome ?? p.id}: ${DE_ONDE[p.id] ? DE_ONDE[p.id][0].toLowerCase() + DE_ONDE[p.id].slice(1) : 'ainda falta.'}`, p.id);
    }
    return openWindow('Fazer', 'ui_fazer', () => {
      const list = todas();
      if (!list.length) return [note('Ainda não sei fazer nada aqui. Fale com o prefeito!')];
      const escolhida = list.find((r) => r.id === receita) ?? list[0];
      receita = escolhida.id;
      return [pane([scroll(...Object.entries(GRUPOS).flatMap(([g, nome]) => {
        const some = list.filter((r) => r.grupo === g);
        return some.length ? [el('h3', { textContent: nome }), grid(some.map((r) => {
          const b = block({ id: artOf(r), label: `${nomeDe(r)}${r.nova ? ', receita nova' : ''}`, tag: max(r) > 1 ? max(r) * r.da : undefined, chosen: r === escolhida, pick: () => { receita = r.id; refresh(); }, confirm: toDetail });
          b.dataset.receita = r.id;
          if (r.nova) b.append(el('span', { className: 'ponto' }));
          if (r.jaTem) b.append(pic('ui_check', 20, 'ja')); else if (!max(r)) b.classList.add('falta');
          return b;
        }))] : [];
      }))], detail(escolhida))];
    }, { tipo: 'fazer' });
  }

  // ---------- obra: a plaquinha ----------
  /** Título da plaquinha: "Construa sua casa". */
  function avisoDa(o) {
    if (o.type === 'townhall') return MISSOES.find((m) => m.id === 'prefeitura')?.titulo ?? 'Reconstrua a prefeitura';
    return Object.values(LOTES).find((l) => l.type === o.type && l.dono === o.dono)?.aviso ?? ctx.obra.nome(o);
  }
  function obra(o) {
    if (!nova || !o?.obra) return false;
    const deu = new Set(); // o que acabou de entrar pula na lista
    const entrega = () => {
      const r = ctx.obra.entregar(o);
      if (!r.ok) { toast(r.reason); play('error'); refresh(); return; }
      if (r.pronta) { closeWindow(true); return; } // a festa é lá fora
      Object.keys(r.deu).forEach((id) => deu.add(id));
      play('build');
      refresh();
      deu.clear();
    };
    const recolhe = () => { if (ctx.obra.recolher(o)) { closeWindow(); toast(AVISOS.terreno_voltou, arte(...Object.keys(LOTES).filter((id) => LOTES[id].type === o.type && LOTES[id].dono === o.dono))); } else { play('error'); toast(AVISOS.terreno_comecou); } };
    const desenhoDa = obraArt(o.type, o.dono);
    return openWindow(avisoDa(o), desenhoDa, () => {
      const list = ctx.obra.falta(o), total = Math.round(ctx.obra.progresso(o) * 100), nada = list.every((m) => !m.tem), levo = list.some((m) => m.bolsa > 0 && m.tem < m.precisa);
      const missao = ctx.historia.missoes().find((m) => m.obra === o), brinca = (missao?.metas ?? []).filter((l) => !l.material);
      const podeRecolher = nada && o.type !== 'townhall' && (o.type !== 'fountain' || ctx.historia.aberta('chafariz'));
      const linhas = list.map((m) => {
        const l = linha({ arte: m.id, texto: ITEMS[m.id].nome, tem: m.tem, precisa: m.precisa, bolsa: m.bolsa, sub: subDe({ ...m, deOnde: DE_ONDE[m.id] }) });
        if (deu.has(m.id)) l.classList.add('pulsa');
        return l;
      });
      return [
        scroll(
          el('div', { className: 'andamento' }, pic(desenhoDa, 72), el('div', {}, el('span', { className: 'barra' }, el('span', { style: `width:${total}%` })), el('small', { textContent: nada ? 'Traga aos poucos, na ordem que quiser.' : `${total}% pronto` }))),
          el('div', { className: 'linhas largas' }, ...linhas),
          brinca.length > 0 && el('h3', { textContent: missao.npc ? `${NOME[missao.npc]} também pediu` : 'E também' }),
          brinca.length > 0 && el('div', { className: 'linhas largas' }, ...brinca.map((l) => linha({ ...l, sub: subDe(l) })))),
        buttons(action('Entregar o que tenho', entrega, levo ? 'acao' : 'caro', { obra: 'entregar' }), podeRecolher && action('Recolher o terreno', recolhe, 'suave', { obra: 'recolher' })),
      ];
    }, { tipo: 'obra' });
  }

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
  function shop(shopId = 'lojinha') {
    if (!SHOPS[shopId]) shopId = 'lojinha';
    const store = SHOPS[shopId];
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
      const itens = ctx.shop.itens(shopId);
      item = keep(itens, item);
      const it = ITEMS[item], have = state.inv[item] ?? 0;
      const offer = (n) => price(n > 1 ? `${n} por` : 'Comprar por', it.compra * n, () => buy(item, n), state.coins >= it.compra * n ? 'acao' : 'acao caro');
      return pane([scroll(grid(itens.map((id) => block({
        id, label: `${ITEMS[id].nome}, ${ITEMS[id].compra} moedas`, badge: ITEMS[id].compra, chosen: id === item, pick: choose(id), confirm: toDetail,
      }))))], [about(item, it.nome, it.desc), chips(chip(`Você tem ${have}`)), buttons(offer(1), offer(5))]);
    }
    function selling() {
      const list = owned().filter((id) => vale(id) > 0);
      item = keep(list, item);
      if (!item) return note('Nada para vender ainda. Que tal sacudir uma árvore ou pescar?');
      const it = ITEMS[item], n = state.inv[item];
      const finds = list.filter(ctx.shop.achado), gain = finds.reduce((s, id) => s + vale(id) * state.inv[id], 0);
      const sellFinds = () => {
        const before = state.coins;
        for (const id of finds) ctx.shop.sell(id, state.inv[id]);
        toast(`+${state.coins - before} moedas`);
        refresh();
      };
      return pane([scroll(grid(list.map((id) => block({
        id, label: `${ITEMS[id].nome}, ${state.inv[id]}, vale ${vale(id)}`, tag: state.inv[id], badge: vale(id),
        chosen: id === item, pick: choose(id), confirm: toDetail,
      }))))], [
        about(item, it.nome, it.desc),
        buttons(price('Vender 1 por', vale(item), () => sell(item, 1)), n > 1 && price(`Vender ${n} por`, vale(item) * n, () => sell(item, n))),
        gain > 0 && buttons(price('Vender achados por', gain, sellFinds, 'suave')),
      ]);
    }
    openWindow(store.nome, 'ui_coin', () => [
      tabs([['comprar', 'Comprar'], ['vender', 'Vender']], tab, (id) => { tab = id; item = null; }),
      tab === 'comprar' ? buying() : selling(),
    ], { tipo: 'loja', extra: () => [balance()] }); // a marca começa na aba: Enter sem querer não vende nem compra
  }

  // ---------- guarda-roupa: cada escolha vale na hora e é salva ----------
  /** Abre a tela de criar o personagem. onde: 'guarda-roupa' (com o lugar do espelho) ou 'opcoes'. */
  function criar(onde, spot) {
    if (talk || veil.active || editing || criando() || islandEdit()) return;
    closeWindow(true);
    closeSide();
    releaseTouch();
    prompt(null);
    // se ela não abrir (placa de vídeo fraca), o guarda-roupa simples continua servindo
    (async () => ctx.criador.abre(onde))().catch((e) => { console.warn(e); guardaRoupa(spot); });
  }
  let wardrobeTab = LOOK_SLOTS[0];
  /** spot: onde o jogador fica para se ver (opcional). */
  const wardrobe = (spot) => (ctx.criador ? criar('guarda-roupa', spot) : guardaRoupa(spot));
  function guardaRoupa(spot) {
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
    if (shovel === 'floor') return [kindIcon(floor, px), `${KINDS[floor]?.nome ?? ''}${blocos(floor) === null ? '' : ` x${blocos(floor)}`}`];
    const m = modos.find((o) => o.id === shovel) ?? modos[0];
    return [icon(modeArt(m), px), m.nome];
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
  /** Mostra o botão Girar? Com a pá ele não aparece (o botão dela ocupa o lugar), mas a tecla R vale sempre. */
  const canSpin = () => state.tool !== 'shovel' && !!ctx.interact?.podeGirar;
  const spin = () => ctx.interact.gira();
  /** R: gira o enfeite da mão ou da frente ou, se não há o que girar, troca o piso da pá ou a semente. */
  function cycle() {
    if (spin()) return;
    if (state.hold) {
      const list = owned().filter(holdable);
      state.hold = list[(list.indexOf(state.hold) + 1) % list.length];
    } else if (state.tool === 'shovel' && state.shovel === 'floor') {
      do state.floor = (state.floor + 1) % KINDS.length; while (KINDS[state.floor].oculto || blocos(state.floor) === 0);
    } else return;
    play('ui_select');
    touched();
  }
  /** Os números escolhem a ferramenta (1 a 6; na história, até 8); as letras, o que a pá faz. */
  function toolKey(e) {
    const n = (nova ? /^(?:Digit|Numpad)([1-8])$/ : /^(?:Digit|Numpad)([1-6])$/).exec(e.code)?.[1];
    const mode = modos.find((m) => e.code === `Key${m.tecla}`)?.id;
    if (!n && !mode) return false;
    if (nova && !ctx.historia.temFerramenta(n ? TOOLS[n - 1].id : 'shovel')) return true; // ainda não tem: a tecla não responde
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
    const i = modos.findIndex((m) => m.id === state.shovel);
    setShovel(modos[(i + 1) % modos.length].id);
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

  /** Refaz os botões só quando a pessoa ganhou ferramenta. */
  function fillDrawer() {
    const list = ferramentas();
    if (list.map((t) => t.id).join() === [...$('gaveta').children].map((b) => b.dataset.gaveta).join()) return;
    $('gaveta').dataset.n = list.length;
    $('gaveta').replaceChildren(...list.map((t) => toolButton(toolArt(t.id), t.nome, t.tecla, false, { gaveta: t.id }, () => {
      closeSide();
      bagTool = true;
      setTool(t.id);
    })));
  }
  function drawDrawer() {
    fillDrawer();
    if (nova) for (const b of $('gaveta').children) { b.querySelector('.selo')?.remove(); b.append(gotas(b.dataset.gaveta) || ''); }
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

  fillDrawer();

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
    const restam = !nova || hold ? null : tool === 'can' ? ctx.horta.agua : tool === 'shovel' && shovel === 'floor' ? blocos(floor) : null; // gotas ou blocos
    if (changed('ferramenta', `${hold}|${tool}|${restam}`)) {
      const nome = hold ? ITEMS[hold].nome : TOOLS.find((t) => t.id === tool)?.nome ?? '';
      $('btFerramentas').innerHTML = icon(hold ?? toolArt(tool), 32);
      if (restam !== null) $('btFerramentas').append(selo(restam, tool === 'can'));
      $('btFerramentas').setAttribute('aria-label', `Ferramentas. Na mão: ${nome}${restam === null ? '' : `, ${restam} ${tool === 'can' ? 'gotas' : 'blocos'}`}`);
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
        $('btModo').innerHTML = `${art}<span>${modos.map((m) => `<i${m.id === shovel ? ' class="ativo"' : ''}></i>`).join('')}</span>`;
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
    // No teclado, a dica do Espaço só aparece quando a ferramenta faria algo ali.
    const uso = !nova || armed() ? '' : !state.hold && ['axe', 'pick', 'can', 'hoe'].includes(state.tool) ? ctx.interact.acaoFerramenta : label;
    const motivo = uso ? ctx.interact.motivoUso : ''; // o terreno não cabe ali: diz por quê, no lugar da tecla
    // Se E já faz a mesma coisa (limpar, pegar, colher), basta uma dica e um botão.
    const igual = nova && !!uso && !!promptText && !['rod', 'net'].includes(state.tool) && uso.split(' ')[0] === promptText.split(' ')[0];
    if (changed('uso', `${uso}|${motivo}|${igual}|${label}`)) {
      $('btUsar').hidden = !label || igual;
      $('dicaUso').hidden = !uso || igual;
      $('dicaUso').querySelector('kbd').hidden = !!motivo;
      $('dicaUso').classList.toggle('motivo', !!motivo); // no toque, só o motivo aparece
      $('dicaUsoTexto').textContent = motivo || uso;
      duasDicas();
    }
  }

  function toggleMute() {
    ctx.audio.setMuted(!state.muted);
    ctx.save?.mark();
    toast(state.muted ? 'Som desligado' : 'Som ligado', state.muted ? 'ui_mute' : 'ui_sound');
  }

  const duasDicas = () => root.classList.toggle('duas-dicas', !$('dica').hidden && !$('dicaUso').hidden);
  let promptText = null;
  function prompt(text) {
    if (text === promptText) return;
    promptText = text;
    $('dica').hidden = $('btAgir').hidden = !text;
    if (text) $('dicaTexto').textContent = text;
    duasDicas();
  }
  $('relogio').onclick = () => hub();
  $('dica').onclick = () => ctx.interact?.act();
  $('dicaUso').onclick = () => ctx.interact?.useTool();
  $('btAgirIcone').innerHTML = icon('tool_hand', 34);

  events.on('goal', ({ goal }) => toast(`${goal.titulo}: feito! Ganhou ${prizeText(goal.premio)}.`, 'ui_star'));

  // ---------- história: cartãozinho, pensamento e dica (nada fica fixo na tela) ----------
  const cartoes = [];
  let cartaoLeft = 0, voando = false;
  /** Missão nova ou pronta: desce no alto, fica 4 s (mais um pouco, se quem pediu agradece) e voa para o relógio. arte: id de ícone ou de vizinho. */
  function cartao({ arte: art = 'ui_missao', titulo, texto = '', fala = '', premio = null }) {
    if (!titulo || cartoes.some((c) => c.titulo === titulo && c.texto === texto)) return;
    cartoes.push({ art, titulo, texto, fala, premio });
  }
  function fimDoCartao() {
    cartoes.shift();
    $('cartao').hidden = true;
    root.classList.remove('com-cartao');
    cartaoLeft = 0;
    voando = false;
  }
  function updateCartao(dt) {
    const box = $('cartao');
    if (!cartoes.length) return;
    const livre = !(criando() || talk || win || veil.active || editing || side === 'gaveta' || root.hidden || islandEdit());
    if (box.hidden) { // espera a conversa ou a janela sair da frente
      if (!livre) return;
      const { art, titulo, texto, fala, premio } = cartoes[0];
      box.replaceChildren(NOME[art] ? rosto(art) : pic(arte(art, 'ui_missao'), 46), el('span', {}, el('small', { textContent: texto }), el('b', { textContent: titulo }), fala && el('q', { textContent: fala }), premio && prizeChips(premio)));
      box.style.cssText = '';
      box.classList.remove('voando');
      box.hidden = false;
      root.classList.add('com-cartao');
      root.style.setProperty('--cartao', `${box.offsetHeight + 8}px`); // os avisos descem o tanto que ele ocupa
      cartaoLeft = CARTAO + VOO + fala.length * 0.03;
      return;
    }
    if (!livre) { fimDoCartao(); return; } // já foi lido, ou a janela mostra o resto
    cartaoLeft -= dt;
    if (cartaoLeft < VOO && !voando) {
      voando = true;
      const a = box.getBoundingClientRect(), b = $('relogio').getBoundingClientRect();
      box.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.12)`;
      box.classList.add('voando');
    }
    if (cartaoLeft > 0) return;
    fimDoCartao();
    $('relogio').classList.remove('chegou');
    void $('relogio').offsetWidth;
    $('relogio').classList.add('chegou');
  }
  $('cartao').onclick = () => { fimDoCartao(); hub('objetivos'); };
  if (nova) {
    events.on('historia', ({ id, fase, fala }) => {
      const m = MISSOES.find((o) => o.id === id);
      if (!m || (fase !== 'aberta' && fase !== 'feita')) return;
      const constroi = m.metas.find((x) => x.constroi);
      cartao({
        arte: m.npc ?? (constroi ? obraArt(constroi.constroi, constroi.dono) : 'ui_missao'), titulo: m.titulo,
        ...(fase === 'aberta' ? { texto: 'Missão nova!' } : { texto: 'Missão pronta!', fala, premio: prizeText(m.premio) && m.premio }),
      });
    });
    events.on('ferramenta', ({ id }) => {
      if (win) return; // feita na bancada: a janela já avisa
      const t = TOOLS.find((o) => o.id === id);
      toast(`Você ganhou: ${t.nome}!${onTouch() ? '' : ` Tecla ${TOOLS.indexOf(t) + 1}.`}`, toolArt(id));
    });
    events.on('chegada', ({ npc }) => toast(AVISOS.chegada.replace('{nome}', NOME[npc] ?? ''), 'ui_star'));
    events.on('barco', () => toast(AVISOS.barco, 'ui_barco'));
    events.on('item', ({ id }) => { if (!win) pegou.add(id); });
  }
  /** Pegou o que alguém pede: "Tábuas da prefeitura 16/30". Conta uma vez por quadro, depois que tudo entrou. */
  const pegou = new Set();
  function contaPegos() {
    if (!pegou.size) return;
    for (const id of pegou) {
      const p = ctx.historia.pede(id);
      if (!p || toasts.some((t) => t.msg.includes(`${p.texto} ${p.tem}/`))) continue; // quem deu o item já contou
      toast(`${p.texto} ${p.tem}/${p.precisa}`, id, `conta_${p.texto}`);
    }
    pegou.clear();
  }

  let pensaLeft = 0;
  /** Balãozinho que acompanha o jogador; se um aviso ou o cartãozinho está no lugar dele, espera. Aceita o texto ou a chave de PENSA. */
  function pensa(texto) {
    if (!texto) return;
    const frase = PENSA[texto] ?? texto;
    $('pensamentoTexto').textContent = frase;
    $('pensamento').hidden = false;
    pensaLeft = 2.4 + frase.length * 0.055;
    segueBalao();
  }
  function segueBalao() {
    const p = ctx.player?.pos;
    if (!p) return;
    const box = $('pensamento'), v = p.clone();
    v.y += 1.62; // logo acima da cabeça
    v.project(ctx.camera);
    const w = box.offsetWidth, h = box.offsetHeight, W = root.clientWidth, H = root.clientHeight;
    const alto = Math.max(0, ...[$('cartao'), $('avisos').lastElementChild].map((n) => (n && !n.hidden ? n.getBoundingClientRect().bottom : 0)));
    const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, tapado = y - h < alto + 6, topo = $('relogio').getBoundingClientRect().bottom + 6;
    box.style.transform = `translate(${Math.round(clamp(x - w / 2, 8, W - w - 8))}px, ${Math.round(clamp(y - h, topo, H - h - 8))}px)`;
    box.style.setProperty('--rabo', `${Math.round(clamp(x - clamp(x - w / 2, 8, W - w - 8), 24, w - 24))}px`);
    box.style.visibility = tapado ? 'hidden' : '';
    return !tapado;
  }
  function updatePensa(dt) {
    if (pensaLeft <= 0) return;
    if (win) pensaLeft = 0;
    else if (segueBalao()) pensaLeft -= dt;
    if (pensaLeft <= 0) $('pensamento').hidden = true;
  }

  let dicaAgora = null, dicaLeft = 0;
  /** Uma dica por vez: dica('andar', texto) mostra; dica('andar', null) tira quando a pessoa já fez. */
  function dica(chave, texto) {
    if (!texto) {
      if (chave && dicaAgora !== chave) return;
      dicaAgora = null;
      $('dicaUnica').hidden = true;
      return;
    }
    dicaAgora = chave;
    dicaLeft = DICA_MAX;
    $('dicaUnica').textContent = texto;
    $('dicaUnica').dataset.chave = chave;
    $('dicaUnica').hidden = false;
  }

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
    if (criando()) { return true; } // as teclas são dela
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
    if (changed('criando', criando())) root.classList.toggle('criando', shown.criando);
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
    if (nova) {
      contaPegos();
      updateCartao(dt);
    }
    updatePensa(dt);
    if (dicaAgora && (dicaLeft -= dt) <= 0) dica(null, null);
    tick -= dt;
    if (tick <= 0) { tick = 0.15; drawHud(); }
  }
  layout();

  return {
    fazer, obra, cartao, pensa, dica,
    toast, say, prompt, fade, shop, collection, melhorias, bag, wardrobe, goals, hub, touchGoal, update, key, setTool, releaseTouch,
    get isOpen() { return !!(talk || win || veil.active || editing || criando()); },
    show() { root.hidden = false; layout(); drawHud(); },
    /** Some com tudo (menu principal na frente). */
    hide() { closeWindow(true); closeSide(); releaseTouch(); dica(null, null); pensaLeft = 0; $('pensamento').hidden = true; root.hidden = true; },
  };
}
