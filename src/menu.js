// Menu principal: título desenhado, Continuar, Novo jogo e Opções sobre a ilha viva (visual em menu.css).
import { desenho, optionsPanel } from './options.js';

// Letras do título: cada uma é um traço grosso e redondo. O sol é o pingo do "I" e a folha brota do "l".
const LETRAS = [
  { d: 'M72 142V226', gira: -3, luz: 'M61 146v34' },
  { d: 'M166 78V194Q166 226 196 226', gira: 2, luz: 'M155 84v60' },
  { d: 'M254 78V226M254 176Q258 138 292 138Q328 138 328 178V226', gira: -2, luz: 'M243 84v58M280 134q12-7 24-1' },
  { d: 'M476 152V226M476 183A43 43 0 1 1 390 183A43 43 0 1 1 476 183', gira: 3, luz: 'M382 168q6-24 28-29' },
];
const RAIOS = Array.from({ length: 10 }, (_, i) => `<path d="M72 44V34" transform="rotate(${i * 36} 72 76)"/>`).join('');
const ONDA = 'M8 238q20-20 42 0t42 0 42 0 42 0 42 0 42 0 42 0 42 0 42 0 42 0 42 0 42 0';
const TITULO = `<svg class="inicio-titulo" viewBox="0 0 532 304" role="img" aria-label="Ilha">
<defs>
  <linearGradient id="inicioAreia" x1="0" y1="70" x2="0" y2="235" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#fffdf5"/><stop offset=".55" stop-color="#fff0c9"/><stop offset="1" stop-color="#ffd07a"/></linearGradient>
  <linearGradient id="inicioMar" x1="0" y1="225" x2="0" y2="292" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#6fdbe2"/><stop offset="1" stop-color="#2f9fb8"/></linearGradient>
  <radialGradient id="inicioSol" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fff2a8"/><stop offset=".6" stop-color="#ffcf5a"/><stop offset="1" stop-color="#f7a53c"/></radialGradient>
</defs>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
  <g class="t-sol">
    <g stroke="#4a3a35" stroke-width="21">${RAIOS}</g><circle cx="72" cy="76" r="33" fill="#4a3a35"/>
    <g stroke="#ffcf5a" stroke-width="9">${RAIOS}</g><circle cx="72" cy="76" r="25" fill="url(#inicioSol)"/>
    <path d="M58 72q3-10 12-12" stroke="#fff" stroke-width="5" opacity=".85"/>
  </g>
  ${LETRAS.map(({ d, gira, luz }, i) => `<g class="t-letra" style="--i:${i}"><g transform="rotate(${gira} ${[72, 180, 291, 433][i]} 226)">
    <path d="${d}" stroke="#4a3a35" stroke-width="66"/><path d="${d}" stroke="#4a3a35" stroke-width="66" transform="translate(0 7)"/>
    <path d="${d}" stroke="#eba95a" stroke-width="46"/><path d="${d}" stroke="url(#inicioAreia)" stroke-width="42" transform="translate(-1 -3)"/>
    <path d="${luz}" stroke="#fff" stroke-width="8"/></g></g>`).join('')}
  <g class="t-folha" stroke="#4a3a35" stroke-width="9">
    <path d="M168 54q2-16-3-26" stroke="#4a3a35" stroke-width="13"/>
    <path d="M167 36C170 6 200-2 232 8C226 38 196 50 167 36Z" fill="#7cc65a"/>
    <path d="M164 34C150 14 130 12 112 22C120 44 144 50 164 34Z" fill="#58a84f"/>
    <path d="M178 31Q198 24 216 15M155 32Q142 27 128 27" stroke="#dff5b8" stroke-width="4"/>
  </g>
  <g class="t-onda">
    <path d="${ONDA}Q500 276 450 284Q266 306 80 284Q22 276 8 238Z" fill="#4a3a35" stroke="#4a3a35" stroke-width="19"/>
    <path d="${ONDA}Q500 276 450 284Q266 306 80 284Q22 276 8 238Z" fill="url(#inicioMar)"/>
    <path d="${ONDA}" stroke="#fff" stroke-width="10"/>
    <path d="M58 264q16-12 32 0t32 0M212 272q18-13 36 0t36 0 36 0M404 262q15-11 30 0t30 0" stroke="#c9f5f3" stroke-width="6" opacity=".85"/>
  </g>
</g></svg>`;

function cria(tag, props = {}, ...filhos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...filhos);
  return n;
}
const CIMA = new Set(['ArrowUp', 'KeyW']), BAIXO = new Set(['ArrowDown', 'KeyS']);

/** `temJogo()`: há ilha para continuar. `continuar()` e `novo()` começam a jogar. */
export function createMenu(ctx, { temJogo, continuar, novo }) {
  const raiz = cria('div', { id: 'inicio', hidden: true });
  const marca = cria('h1', { className: 'inicio-marca', innerHTML: TITULO });
  const lugar = cria('div', { className: 'inicio-lugar' });
  raiz.append(marca, lugar);
  document.body.append(raiz);
  let vista = 'casa', ativo = false, saida = 0;
  const som = (nome) => ctx.audio.play(nome);

  function botao(nome, icone, fn, { nota, classe = '' } = {}) {
    const b = cria('button', { type: 'button', className: `inicio-botao ${classe}` });
    const arte = desenho(icone, 34);
    if (arte) b.append(cria('span', { className: 'inicio-icone', innerHTML: arte }));
    const t = cria('span', { className: 'inicio-texto' }, nome);
    if (nota) t.append(cria('small', { textContent: nota }));
    b.append(t);
    b.onclick = () => { if (ativo) fn(); };
    return b;
  }

  const VISTAS = {
    casa() {
      const { day, coins } = ctx.state, tem = temJogo();
      const lista = cria('nav', { className: 'inicio-lista', ariaLabel: 'Menu principal' });
      if (tem) {
        lista.append(botao('Continuar', 'ui_play', () => { som('ui_open'); continuar(); },
          { nota: `Dia ${day} · ${coins.toLocaleString('pt-BR')} ${coins === 1 ? 'moeda' : 'moedas'}`, classe: 'forte' }));
      }
      lista.append(
        botao('Novo jogo', 'ui_new', () => { if (tem) abre('confirma'); else { som('ui_open'); novo(); } }, { classe: tem ? '' : 'forte' }),
        botao('Opções', 'ui_options', () => abre('opcoes')),
      );
      return lista;
    },
    confirma() {
      return cartao('Começar outra ilha?', cria('div', { className: 'inicio-corpo' },
        cria('p', { textContent: `Sua ilha de agora, no dia ${ctx.state.day}, será apagada para sempre.` }),
        botao('Ficar com a minha', 'ui_back', volta, { classe: 'forte' }),
        botao('Apagar e começar', 'ui_new', () => { som('ui_open'); novo(); }, { classe: 'perigo' })));
    },
    opcoes() {
      return cartao('Opções', cria('div', { className: 'inicio-corpo' }, optionsPanel(ctx.options)), true);
    },
  };

  function cartao(titulo, corpo, comVolta) {
    const topo = cria('header', {}, cria('h2', { textContent: titulo }));
    if (comVolta) topo.append(cria('button', { type: 'button', className: 'inicio-volta', textContent: 'Pronto', onclick: volta }));
    const c = cria('section', { className: `inicio-cartao ${vista}` }, topo, corpo);
    c.setAttribute('aria-label', titulo);
    return c;
  }

  const focaveis = () => [...lugar.querySelectorAll('button, input')].filter((n) => n.tabIndex >= 0);
  /** `foca`: 0 = primeiro; ou o texto do botão que deve receber o foco. */
  function monta(nova, foca = '') {
    vista = nova;
    raiz.dataset.vista = nova;
    lugar.replaceChildren(VISTAS[nova]());
    if (ctx.device.toque) return; // no dedo, o anel de foco só atrapalha
    const lista = focaveis();
    (lista.find((n) => foca && n.textContent.startsWith(foca)) ?? lista[nova === 'opcoes' ? 1 : 0])?.focus({ preventScroll: true });
  }
  function abre(nova) { som('ui_open'); monta(nova); }
  function volta() {
    if (vista === 'casa') return;
    const de = vista;
    som('ui_close');
    monta('casa', de === 'opcoes' ? 'Opções' : 'Novo jogo');
  }
  raiz.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    get active() { return ativo; },
    show() {
      clearTimeout(saida);
      raiz.hidden = false;
      raiz.classList.remove('saindo');
      ativo = true;
      monta('casa');
    },
    hide() {
      if (!ativo) return;
      ativo = false;
      raiz.classList.add('saindo');
      document.activeElement?.blur?.();
      saida = setTimeout(() => { raiz.hidden = true; lugar.replaceChildren(); }, 450);
    },
    key(e) {
      if (!ativo) return;
      const d = CIMA.has(e.code) ? -1 : BAIXO.has(e.code) ? 1 : 0;
      if (d) {
        e.preventDefault();
        const lista = focaveis(), i = lista.indexOf(document.activeElement);
        const alvo = lista[i < 0 ? 0 : (i + d + lista.length) % lista.length];
        alvo?.focus();
        alvo?.scrollIntoView({ block: 'nearest' });
        if (!e.repeat) som('ui_select');
      } else if (e.code === 'Escape') volta();
    },
  };
}
