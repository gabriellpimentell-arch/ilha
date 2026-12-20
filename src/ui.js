// Interface: relógio, moedas, ferramentas, conversa, janelas, avisos e toque.
// A estrutura fica em index.html e o visual em style.css; aqui só o comportamento.
import { ITEMS, SHOP } from './data/items.js';
import { clamp } from './core.js';
import { LOOK, LOOK_SLOTS } from './outfit.js';

const svg = (inner) => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">${inner}</svg>`;
const BLOCK = '<path d="M4 15h16v5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20z" fill="#b98a5a"/><path d="M4 15a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 15v1.8H4z" fill="#74b84e"/>';

/** Ferramentas na ordem das teclas 1 a 6. */
export const TOOLS = [
  { id: 'hand', nome: 'Mão', icone: svg('<path d="M6.5 12V7.2a1.5 1.5 0 0 1 3 0V5a1.5 1.5 0 0 1 3 0v-.4a1.5 1.5 0 0 1 3 0V6.6a1.5 1.5 0 0 1 3 0V15c0 4-2.5 6.5-6.2 6.5-2.8 0-4.5-1.2-5.8-3.5l-2.8-4.7c-.8-1.5 1.1-2.8 2.2-1.7z" fill="#f7d0ae" stroke="#4a3a35" stroke-width="1.3" stroke-linejoin="round"/>') },
  { id: 'raise', nome: 'Subir', icone: svg(`${BLOCK}<path d="M12 2l5 5.5h-3V12h-4V7.5H7z" fill="#e2705a"/>`) },
  { id: 'lower', nome: 'Baixar', icone: svg(`${BLOCK}<path d="M12 12L7 6.5h3V2h4v4.5h3z" fill="#2f8fa3"/>`) },
  { id: 'path', nome: 'Piso', icone: svg('<g fill="#d9b98a" stroke="#9a6b45" stroke-width="1.2"><rect x="3" y="4" width="10" height="7" rx="2.4"/><rect x="14.5" y="5" width="6.5" height="7" rx="2.4"/><rect x="3" y="13" width="7" height="7" rx="2.4"/><rect x="11.5" y="13.5" width="9.5" height="6.5" rx="2.4"/></g>') },
  { id: 'can', nome: 'Regar', icone: svg('<path d="M15 10c5-4 6 5 1 6" fill="none" stroke="#2f8fa3" stroke-width="2"/><path d="M8 13L3.5 8" stroke="#2f8fa3" stroke-width="2.4" stroke-linecap="round"/><path d="M7 9.5h9.5V19a1.5 1.5 0 0 1-1.5 1.5H8.5A1.5 1.5 0 0 1 7 19z" fill="#59c9d6" stroke="#2f8fa3" stroke-width="1.3"/><path d="M1.8 10.5v2M3.8 12v2" stroke="#59c9d6" stroke-width="1.5" stroke-linecap="round"/>') },
  { id: 'plant', nome: 'Plantar', icone: svg('<path d="M12 20v-8" stroke="#58a84f" stroke-width="2.2" stroke-linecap="round"/><path d="M12 13C6 13 4 9.5 4 6c5 0 8 2 8 7z" fill="#7cc65a"/><path d="M12 11c0-4 2.5-6.5 8-6.5 0 4.5-3 6.5-8 6.5z" fill="#58a84f"/><path d="M5.5 20.5h13" stroke="#b98a5a" stroke-width="2.6" stroke-linecap="round"/>') },
];

const ICON = {
  bag: svg('<path d="M8 8V6a4 4 0 0 1 8 0v2" fill="none" stroke="#4a3a35" stroke-width="1.8"/><rect x="4" y="7.5" width="16" height="13" rx="4" fill="#d8a56c" stroke="#4a3a35" stroke-width="1.3"/><rect x="8" y="12.5" width="8" height="5" rx="1.8" fill="#fbf0d9"/>'),
  sound: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.500-4H4z" fill="#4a3a35"/><path d="M15 9c1.500 1.500 1.500 4.500 0 6M17.500 6.500c3 3 3 8 0 11" fill="none" stroke="#4a3a35" stroke-width="1.8" stroke-linecap="round"/>'),
  mute: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.500-4H4z" fill="#4a3a35"/><path d="M15.500 9.500l5 5M20.500 9.500l-5 5" stroke="#c9472f" stroke-width="2" stroke-linecap="round"/>'),
};

const LETTER = 0.035;       // s por letra na tela (o murmúrio sai a cada 2 letras = 0,07 s)
const COMMA = 0.12;         // pausa extra na pontuação
const TOAST = 2.8;          // s de cada aviso
const FADE = 0.2;           // s para escurecer e para clarear
const CONFIRM = new Set(['KeyE', 'Enter', 'NumpadEnter', 'Space']);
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
  const canPlant = () => Object.keys(ITEMS).filter((id) => (ITEMS[id].planta || ITEMS[id].coloca) && state.inv[id] > 0);

  // ---------- botões: som, sem roubar o foco do teclado ----------
  root.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    play('ui_select');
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

  /** opts.lado: janela encostada na lateral, sem escurecer o jogo. opts.onClose: chamado ao fechar. */
  function openWindow(title, draw, sel = 1, opts = {}) {
    if (talk || veil.active) return false; // nada abre por cima de conversa ou troca de cena
    releaseTouch();
    if (!win) play('ui_open');
    win?.onClose?.();
    win = { draw, sel, onClose: opts.onClose }; // 0 é o botão de fechar
    $('titulo').textContent = title;
    $('fundo').classList.toggle('lado', !!opts.lado);
    $('fundo').hidden = false;
    $('corpo').scrollTop = 0;
    refresh();
    return true;
  }
  function closeWindow() {
    if (!win) return;
    const done = win.onClose;
    win = null;
    $('fundo').hidden = true;
    play('ui_close');
    done?.();
  }
  /** Redesenha a janela mantendo a rolagem e o botão marcado. */
  function refresh() {
    if (!win) return;
    const top = $('corpo').scrollTop;
    $('corpo').replaceChildren(...win.draw().filter(Boolean));
    $('corpo').scrollTop = top;
    markButton(false);
  }
  const winButtons = () => [...$('janela').querySelectorAll('button:not(:disabled)')];
  function markButton(scroll = true) {
    const list = winButtons();
    win.sel = clamp(win.sel, 0, list.length - 1);
    list.forEach((b, i) => b.classList.toggle('sel', i === win.sel));
    if (scroll) list[win.sel].scrollIntoView({ block: 'nearest' });
  }
  function windowKey(e) {
    const dir = STEP[e.code];
    if (dir) {
      const buttons = winButtons();
      // Só há o botão de fechar (ex.: objetivos): as setas rolam a lista.
      if (buttons.length === 1) { $('corpo').scrollTop += dir * 60; return; }
      win.sel = (win.sel + dir + buttons.length) % buttons.length;
      markButton();
    } else if (e.repeat) return;
    else if (CONFIRM.has(e.code)) winButtons()[win.sel]?.click();
    else if (e.code === 'Escape') closeWindow();
  }
  $('fechar').onclick = closeWindow;
  $('fundo').addEventListener('click', (e) => { if (e.target === $('fundo')) closeWindow(); });

  // Linha de lista: ícone, nome, detalhe e um botão opcional.
  const row = (icon, name, detail, button) => el('div', { className: 'linha' },
    el('span', { className: 'icone', textContent: icon }),
    el('span', { className: 'texto' }, el('b', { textContent: name }), el('small', { textContent: detail })),
    button || '');
  const heading = (text) => el('h3', { textContent: text });
  const note = (text) => el('p', { className: 'nota', textContent: text });
  const owned = () => Object.keys(ITEMS).filter((id) => state.inv[id] > 0);

  const shop = () => openWindow('Lojinha', () => {
    const sellable = owned().filter((id) => ITEMS[id].venda > 0);
    const finds = sellable.filter((id) => !ITEMS[id].planta && !ITEMS[id].coloca);
    const gain = finds.reduce((s, id) => s + ITEMS[id].venda * state.inv[id], 0);
    return [
      el('p', { className: 'saldo' }, el('span', { className: 'moeda' }), ` Você tem ${state.coins} moedas`),
      heading('Vender'),
      gain > 0 && el('button', {
        className: 'cheio', textContent: `Vender todos os achados (+${gain})`,
        onclick: () => { toast(`+${ctx.shop.sellAll()} moedas`); win.sel = 0; refresh(); },
      }),
      ...sellable.map((id) => row(ITEMS[id].icone, ITEMS[id].nome, `Você tem ${state.inv[id]}`, el('button', {
        textContent: `Vender +${ITEMS[id].venda}`, ariaLabel: `Vender ${ITEMS[id].nome} por ${ITEMS[id].venda}`,
        onclick: () => {
          if (!ctx.shop.sell(id, 1)) { toast('Não deu para vender.'); play('error'); }
          refresh();
        },
      }))),
      !sellable.length && note('Nada para vender ainda. Que tal sacudir uma árvore?'),
      heading('Comprar'),
      ...SHOP.map((id) => row(ITEMS[id].icone, ITEMS[id].nome, `Você tem ${state.inv[id] ?? 0}`, el('button', {
        className: state.coins >= ITEMS[id].compra ? 'compra' : 'compra caro',
        textContent: `Comprar ${ITEMS[id].compra}`, ariaLabel: `Comprar ${ITEMS[id].nome} por ${ITEMS[id].compra}`,
        onclick: () => {
          if (!ctx.shop.buy(id, 1)) { toast('Faltam moedas.'); play('error'); }
          refresh();
        },
      }))),
    ];
  }, 0); // começa em "Fechar": apertar E sem querer não vende nem compra

  // ---------- guarda-roupa: cada escolha vale na hora e é salva ----------
  /** spot: onde o jogador fica para se ver (opcional). */
  function wardrobe(spot) {
    const player = ctx.player;
    const choose = (change) => {
      player.setLook({ ...state.look, ...change });
      player.rig.mood({ eyes: 'feliz', mouth: 'risada', cheeks: 'forte' }, 0.7);
      refresh();
    };
    const draw = () => LOOK_SLOTS.flatMap((slot) => {
      const L = LOOK[slot], look = state.look;
      return [
        heading(L.nome),
        el('div', { className: 'estilos' }, ...L.estilos.map(([id, nome]) => el('button', {
          textContent: nome, className: look[slot] === id ? 'ativo' : '', ariaPressed: String(look[slot] === id),
          onclick: () => choose({ [slot]: id }),
        }))),
        el('div', { className: 'cores' }, ...L.cores.map(([hex, nome]) => el('button', {
          className: look[L.cor] === hex ? 'cor ativo' : 'cor', title: nome,
          ariaLabel: `${L.nome}: ${nome}`, ariaPressed: String(look[L.cor] === hex),
          style: `--c:${hex}`, onclick: () => choose({ [L.cor]: hex }),
        }))),
      ];
    });
    // o jogador vira para a câmera e ela chega perto; a janela fica do lado (ou embaixo, em tela em pé)
    const wide = innerWidth > innerHeight * 1.1;
    const opened = openWindow('Guarda-roupa', draw, 1, {
      lado: true,
      onClose: () => ctx.cam.focus(null),
    });
    if (!opened) return;
    if (spot) player.teleport(spot.x, spot.z, 0);
    else player.rot = 0;
    const p = player.pos;
    // tela deitada: personagem à esquerda da janela; em pé: acima dela (a janela ocupa a metade de baixo)
    if (wide) ctx.cam.focus(p.x + 0.55, p.y + 0.85, p.z, { dist: 4.4 });
    else ctx.cam.focus(p.x, p.y - 0.15, p.z, { dist: 6.2 });
  }

  // No toque as dicas citam os botões da tela, não teclas.
  const TOUCH_WORDS = [
    ['Ande com WASD', 'Use o direcional'], ['aperte E', 'toque em Agir'], ['Aperte 2', 'Escolha Subir'],
    ['Aperte 3', 'Escolha Baixar'], ['Aperte 5', 'Escolha Regar'], ['Aperte 6', 'Escolha Plantar'],
    ['use Espaço', 'toque no botão da ferramenta'],
  ];
  function touchGoal(goal) {
    if (!goal || !root.classList.contains('toque')) return goal;
    return { ...goal, dica: TOUCH_WORDS.reduce((s, [a, b]) => s.replace(a, b), goal.dica) };
  }

  const prizeText = ({ coins, inv } = {}) => [
    coins && `${coins} moedas`,
    ...Object.entries(inv ?? {}).map(([id, n]) => `${n}x ${ITEMS[id]?.nome ?? id}`),
  ].filter(Boolean).join(', ');

  const goals = () => openWindow('Objetivos', () => [
    note('Sem pressa: faça na ordem que quiser.'),
    ...ctx.progress.list().map(({ goal, valor, feito }) => {
      const r = row(feito ? '★' : '☆', goal.titulo, feito ? 'Feito!' : `${touchGoal(goal).dica} Prêmio: ${prizeText(goal.premio)}.`,
        el('span', { className: 'conta', textContent: `${valor}/${goal.alvo}` }));
      r.classList.toggle('feito', feito);
      return r;
    }),
  ]);

  const bag = () => openWindow('Mochila', () => {
    const list = owned();
    return [
      !list.length && note('Vazia por enquanto. Conchas, flores e frutas aparecem aqui.'),
      ...list.map((id) => row(ITEMS[id].icone, ITEMS[id].nome, `x${state.inv[id]}`,
        (ITEMS[id].planta || ITEMS[id].coloca) && el('button', {
          textContent: 'Usar', ariaLabel: `Usar ${ITEMS[id].nome}`,
          onclick: () => { state.seed = id; setTool('plant'); closeWindow(); },
        }))),
    ];
  });

  const HELP = [
    ['Andar', 'WASD ou setas (Shift corre)'],
    ['Interagir', 'E: conversar, colher, sacudir, entrar'],
    ['Usar ferramenta', 'Espaço (segure para repetir)'],
    ['Trocar ferramenta', '1 a 6'],
    ['Trocar semente', 'Q e R'],
    ['Mochila, objetivos, som', 'I, O, M'],
    ['Aproximar a câmera', 'Roda do mouse'],
  ];
  const HELP_TOUCH = [
    ['Andar', 'Arraste o direcional (até a borda corre)'],
    ['Interagir', 'Botão "Agir"'],
    ['Usar ferramenta', 'Botão com o desenho (segure para repetir)'],
    ['Trocar ferramenta ou semente', 'Toque na barra de baixo'],
    ['Aproximar a câmera', 'Pinça com dois dedos'],
  ];
  const help = () => openWindow('Ajuda', () => [
    ...(root.classList.contains('toque') ? HELP_TOUCH : HELP).map(([a, b]) => el('div', { className: 'ajuda' }, el('b', { textContent: a }), el('span', { textContent: b }))),
    note('Com a Mão, "usar" guarda cercas, bancos e postes e arranca plantas, arbustos e pedras. Terra nova nasce como areia: use Piso para virar grama e poder plantar.'),
    el('button', { className: 'cheio', textContent: 'Ver objetivos', onclick: goals }),
    el('button', { className: 'cheio', textContent: 'Voltar para casa', onclick: () => { closeWindow(); ctx.goHome?.(); } }),
    el('button', { className: 'cheio perigo', textContent: 'Recomeçar do zero', onclick: askReset }),
  ]);

  const askReset = () => openWindow('Recomeçar?', () => [
    note('A ilha, a mochila e as amizades voltam ao começo. Não dá para desfazer.'),
    el('button', { className: 'cheio', textContent: 'Não, continuar jogando', onclick: closeWindow }),
    el('button', {
      className: 'cheio perigo', textContent: 'Sim, apagar tudo',
      onclick: () => { ctx.save?.reset(); location.reload(); },
    }),
  ]);

  // ---------- ferramentas e sementes ----------
  const toolButtons = TOOLS.map((t, i) => el('button', {
    className: 'ferramenta', title: `${t.nome} (${i + 1})`, ariaLabel: t.nome,
    innerHTML: `${t.icone}<span>${t.nome}</span><kbd>${i + 1}</kbd>`,
    onclick: () => setTool(t.id),
  }));
  $('ferramentas').append(...toolButtons);

  function setTool(id) {
    state.tool = id;
    ctx.player?.setTool(id);
    ctx.save?.mark();
    drawHud();
  }
  function cycleSeed(dir) {
    const list = canPlant();
    if (!list.length) return;
    state.seed = list[(list.indexOf(state.seed) + dir + list.length) % list.length];
    ctx.save?.mark();
    play('ui_select');
    drawHud();
  }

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

    if (changed('tool', state.tool)) {
      TOOLS.forEach((t, i) => {
        toolButtons[i].classList.toggle('ativa', t.id === state.tool);
        toolButtons[i].setAttribute('aria-pressed', t.id === state.tool);
        if (t.id === state.tool) $('btUsar').innerHTML = t.icone;
      });
    }
    if (changed('muted', state.muted)) {
      $('btSom').innerHTML = state.muted ? ICON.mute : ICON.sound;
      $('btSom').setAttribute('aria-pressed', state.muted);
    }
    drawSeeds();
  }

  function drawSeeds() {
    const list = canPlant();
    if (!list.includes(state.seed)) state.seed = list[0] ?? null;
    const visible = state.tool === 'plant' && ctx.mode !== 'dentro';
    const key = visible ? `${state.seed}|${list.map((id) => id + state.inv[id])}` : '';
    if (!changed('seeds', key)) return;
    $('sementes').hidden = !visible;
    if (!visible) return;
    $('sementes').replaceChildren(...(list.length
      ? list.map((id) => el('button', {
        className: id === state.seed ? 'semente ativa' : 'semente', title: ITEMS[id].nome,
        ariaLabel: `${ITEMS[id].nome}, ${state.inv[id]}`,
        onclick: () => { state.seed = id; ctx.save?.mark(); drawHud(); },
      }, el('span', { textContent: ITEMS[id].icone }), el('i', { textContent: state.inv[id] })))
      : [el('span', { className: 'nota', textContent: 'Sem sementes. Compre na lojinha.' })]));
    $('sementes').querySelector('.ativa')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function toggleMute() {
    ctx.audio.setMuted(!state.muted);
    ctx.save?.mark();
    drawHud();
  }
  $('btMochila').innerHTML = ICON.bag;
  $('btMochila').onclick = bag;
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
    $('btAgir').classList.toggle('aceso', !!text);
    if (text) $('dicaTexto').textContent = text;
  }

  events.on('goal', ({ goal }) => toast(`★ ${goal.titulo}: feito! Ganhou ${prizeText(goal.premio)}.`));

  // ---------- toque ----------
  const touch = (ctx.touch = { x: 0, z: 0, use: false });
  const stick = $('direcional'), knob = $('pino');
  const REACH = 44; // px do centro até a borda
  let stickId = null;

  function moveStick(e) {
    const r = stick.getBoundingClientRect();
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
    moveStick(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(name, (e) => { if (e.pointerId === stickId) releaseStick(); });
    $('btUsar').addEventListener(name, () => { touch.use = false; });
  }
  $('btUsar').addEventListener('pointerdown', (e) => {
    $('btUsar').setPointerCapture(e.pointerId);
    touch.use = true;
    ctx.interact?.useTool();
  });
  // "Agir" usa click: se abrisse a janela no toque inicial, o mesmo dedo a fecharia ao soltar.
  $('btAgir').textContent = 'Agir';
  $('btAgir').onclick = () => ctx.interact?.act();
  root.addEventListener('contextmenu', (e) => e.preventDefault()); // segurar o botão não abre menu

  if (matchMedia('(pointer: coarse)').matches) root.classList.add('toque');
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') root.classList.add('toque'); });

  // ---------- teclado (main.js repassa; devolve true se a tecla já foi usada) ----------
  function key(e) {
    root.classList.remove('toque');
    // Botão focado com Tab: deixa o navegador clicar nele.
    if (e.target?.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) return true;
    if (veil.active || talk || win) {
      if (STEP[e.code] || CONFIRM.has(e.code) || e.code === 'Escape') e.preventDefault();
      if (veil.active) return true;
      if (talk) talkKey(e); else windowKey(e);
      return true;
    }
    if (e.repeat) return false;
    const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code)?.[1];
    if (n) {
      const id = TOOLS[n - 1].id;
      if (id === 'plant' && state.tool === 'plant') cycleSeed(1);
      else { play('ui_select'); setTool(id); }
      return true;
    }
    if (e.code === 'KeyQ' || e.code === 'KeyR') {
      if (state.tool === 'plant') cycleSeed(e.code === 'KeyQ' ? -1 : 1);
      return true;
    }
    const action = { KeyI: bag, KeyO: goals, KeyH: help, Escape: help, KeyM: toggleMute }[e.code];
    action?.();
    return !!action;
  }

  // ---------- quadro a quadro ----------
  let tick = 0;
  function update(dt) {
    updateVeil(dt);
    updateTalk(dt);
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
    toast, say, prompt, fade, shop, wardrobe, goals, touchGoal, update, key, setTool, releaseTouch,
    get isOpen() { return !!(talk || win || veil.active); },
    show() { root.hidden = false; drawHud(); },
  };
}
