// Menu principal: título desenhado, um cartão para cada ilha e Opções, sobre a ilha viva (visual em menu.css).
// Aqui também mora a conversa de guardar em arquivo e trazer de volta, que a aba Opções do jogo reaproveita.
import { desenho, optionsPanel, vizinho } from './options.js';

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
const SETAS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

// ---------------------------------------------------------------- AS DUAS ILHAS
/** Desenho, convite de quem ainda não tem a ilha e o nome do que se conta nela. */
const ILHAS = {
  vila: { arte: 'ui_ilha_vila', convite: 'A vila já está de pé. É só passear!', conta: 'objetivos' },
  historia: { arte: 'ui_ilha_historia', convite: 'Acorde na praia e construa a sua cidade.', conta: 'missões' },
};
const moedas = (n) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'moeda' : 'moedas'}`;
const placar = ({ vaga, feitas: n, total }) => (total ? `${n} de ${total} ${ILHAS[vaga].conta}` : '');

const RECADOS = {
  guardou: (dia) => `Ilha guardada! Procure por minha-ilha-dia-${dia} nos seus arquivos.`,
  naoGuardou: 'O navegador não deixou guardar o arquivo. Tente em outro navegador.',
  vazia: 'Esta ilha ainda não começou. Não há o que guardar.',
  estragado: 'Não consegui ler esta ilha. A sua de agora continua inteirinha.',
  novo: 'Esta ilha é de uma versão mais nova do jogo. Atualize o jogo e tente de novo.',
  espaco: 'Não coube neste navegador. A sua ilha de agora continua inteirinha.',
  outro: 'Não deu para trocar agora. A sua ilha de agora continua inteirinha.',
};

/**
 * Guardar e trazer (docs/prompt/05, seção 3), sem desenhar nada: serve ao menu e à aba Opções.
 * Cada passo devolve o recado para mostrar, ou null.
 */
export function createArquivo(ctx) {
  const { saves } = ctx;
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const deAgora = (vaga) => saves.lista().find((i) => i.vaga === vaga)?.resumo ?? null;
  const naoDeu = (r) => (!r || r.ok ? null : RECADOS[r.motivo] ?? RECADOS.outro);
  async function guarda(vaga) {
    const r = await saves.guarda(vaga);
    return r === 'guardou' ? RECADOS.guardou(deAgora(vaga)?.dia ?? 1) : r === 'fechou' ? null : r === 'vazia' ? RECADOS.vazia : RECADOS.naoGuardou;
  }
  return {
    guarda,
    /** Escolhe e confere um arquivo, sem mudar nada: null (desistiu), { recado } ou { pacote }. */
    async escolhe() {
      const texto = await saves.escolhe();
      if (texto === null) return null;
      const p = saves.confere(texto);
      return p.ok ? { pacote: p } : { recado: RECADOS[p.motivo] ?? RECADOS.estragado };
    },
    /** O que o cartão de conferência diz. sai: '' se o lugar está vazio. */
    conferencia({ vaga, resumo }) {
      const { nome } = saves.lista().find((i) => i.vaga === vaga), agora = deAgora(vaga);
      return {
        arte: ILHAS[vaga].arte, nome,
        achei: [`Dia ${resumo.dia}`, moedas(resumo.moedas), placar(resumo)].filter(Boolean),
        sai: agora ? `A sua ilha de agora, no dia ${agora.dia}, sai do lugar.` : '',
      };
    },
    /** Põe no jogo a ilha conferida; se deu certo, a página recarrega e isto não volta. */
    async troca(pacote, guardando) {
      if (guardando) {
        const r = await saves.guarda(pacote.vaga);
        if (r === 'fechou') return null;
        if (r !== 'guardou') return RECADOS.naoGuardou;
        await espera(900); // o navegador precisa de um instante para começar a baixar, antes de a página recarregar
      }
      return naoDeu(await saves.traz(pacote));
    },
    naoDeu,
  };
}

/** `temJogo()`: a ilha desta página já começou. `continuar()` e `novo()` jogam nela; a outra ilha é com ctx.saves. */
export function createMenu(ctx, { temJogo, continuar, novo }) {
  const raiz = cria('div', { id: 'inicio', hidden: true });
  const marca = cria('h1', { className: 'inicio-marca', innerHTML: TITULO });
  const lugar = cria('div', { className: 'inicio-lugar' });
  raiz.append(marca, lugar);
  document.body.append(raiz);
  const { saves } = ctx, arquivo = createArquivo(ctx);
  let vista = 'casa', ativo = false, saida = 0, ocupado = false;
  let qual = null, pacote = null, recado = null; // ilha do cartão aberto, arquivo conferido e o que dizer
  const som = (nome) => ctx.audio.play(nome);

  function botao(nome, icone, fn, { nota, classe = '' } = {}) {
    const b = cria('button', { type: 'button', className: `inicio-botao ${classe}` });
    const figura = desenho(icone, 34);
    if (figura) b.append(cria('span', { className: 'inicio-icone', innerHTML: figura }));
    const t = cria('span', { className: 'inicio-texto' }, nome);
    if (nota) t.append(cria('small', {}, ...[nota].flat().flatMap((p, i) => [i ? ' · ' : '', cria('span', { textContent: p })])));
    b.append(t);
    b.onclick = () => { if (ativo && !ocupado) fn(); };
    return b;
  }
  /** Um passo demorado de cada vez; o que ele devolver vira recado. */
  async function faz(passo) {
    if (ocupado) return;
    ocupado = true;
    lugar.classList.add('ocupado');
    try {
      const r = await passo();
      if (r) diz(r);
    } finally {
      ocupado = false;
      lugar.classList.remove('ocupado');
    }
  }
  const diz = (texto) => { recado = texto; abre('recado'); };

  /** As duas ilhas; a desta página usa os números de agora. */
  const ilhas = () => saves.lista().map((i) => {
    if (!i.ativa) return i;
    const { day: dia, coins } = ctx.state;
    return { ...i, resumo: temJogo() ? i.resumo ?? { vaga: i.vaga, dia, moedas: coins, feitas: 0, total: 0 } : null };
  });
  const joga = (i) => { som('ui_open'); if (i.ativa) continuar(); else faz(async () => arquivo.naoDeu(await saves.joga(i.vaga))); };
  const comeca = (i) => { som('ui_open'); if (i.ativa) novo(); else faz(async () => arquivo.naoDeu(await saves.nova(i.vaga))); };
  const traz = () => faz(async () => {
    const r = await arquivo.escolhe();
    if (r?.recado) return r.recado;
    if (r) { pacote = r.pacote; abre('confere'); }
    return null;
  });

  function cartaoDaIlha(i, alguma) {
    const { arte: figura, convite } = ILHAS[i.vaga], r = i.resumo;
    const c = cria('article', { className: 'inicio-ilha' });
    c.append(
      cria('span', { className: 'inicio-foto', innerHTML: desenho(figura, 96) }),
      cria('div', { className: 'inicio-nome' }, cria('h2', { textContent: i.nome }), ...(r ? [] : [cria('p', { textContent: convite })])),
      r ? botao('Continuar', 'ui_play', () => joga(i), { nota: [`Dia ${r.dia}`, moedas(r.moedas)], classe: 'forte' })
        : botao('Novo jogo', 'ui_new', () => comeca(i), { classe: alguma ? '' : 'forte' }),
    );
    if (r) {
      if (r.total) c.querySelector('.inicio-nome').append(cria('p', { className: 'inicio-feitas', innerHTML: desenho('ui_star', 20) }, placar(r)));
      const mais = cria('button', { type: 'button', className: 'inicio-mais', title: 'Guardar ou começar de novo', innerHTML: '<i></i><i></i><i></i>' });
      mais.setAttribute('aria-label', `${i.nome}: guardar ou começar de novo`);
      mais.onclick = () => { if (ativo && !ocupado) { qual = i.vaga; abre('ilha'); } };
      c.append(mais);
    }
    return c;
  }
  const aIlha = () => ilhas().find((i) => i.vaga === qual);
  const corpo = (...filhos) => cria('div', { className: 'inicio-corpo' }, ...filhos);
  const texto = (t, classe = '') => cria('p', { textContent: t, className: classe });

  const VISTAS = {
    casa() {
      const lista = ilhas(), alguma = lista.some((i) => i.resumo);
      const pe = cria('div', { className: 'inicio-pe' }, botao('Opções', 'ui_options', () => abre('opcoes')), botao('Trazer uma ilha', 'ui_trazer', traz));
      const nav = cria('nav', { className: 'inicio-lista' }, ...lista.map((i) => cartaoDaIlha(i, alguma)), pe);
      nav.setAttribute('aria-label', 'Menu principal');
      return nav;
    },
    ilha() {
      const i = aIlha();
      return cartao(i.nome, corpo(
        botao('Guardar em arquivo', 'ui_guardar', () => faz(() => arquivo.guarda(i.vaga)), { nota: 'Uma cópia, para não perder nunca.' }),
        botao('Começar de novo', 'ui_new', () => abre('confirma'), { nota: 'Só esta ilha. A outra não muda.' }),
      ), 'Voltar');
    },
    confirma() {
      const i = aIlha();
      return cartao('Começar de novo?', corpo(
        texto(`A sua ilha, no dia ${i.resumo.dia}, será apagada para sempre. A outra ilha não muda.`),
        botao('Ficar com a minha', 'ui_back', volta, { classe: 'forte' }),
        botao('Guardar em arquivo', 'ui_guardar', () => faz(() => arquivo.guarda(i.vaga))),
        botao('Apagar e começar', 'ui_new', () => comeca(i), { classe: 'perigo' }),
      ));
    },
    confere() {
      const { arte: figura, nome, achei, sai } = arquivo.conferencia(pacote);
      const troca = (guardando) => () => faz(() => arquivo.troca(pacote, guardando));
      return cartao('Encontrei uma ilha!', corpo(
        cria('div', { className: 'inicio-achei' }, cria('span', { className: 'inicio-foto', innerHTML: desenho(figura, 96) }), cria('div', {}, cria('b', { textContent: nome }), ...achei.map((t) => texto(t)))),
        ...(sai ? [
          texto(sai, 'inicio-aviso'),
          botao('Guardar a de agora e trocar', 'ui_guardar', troca(true), { classe: 'forte' }),
          botao('Trocar sem guardar', 'ui_trazer', troca(false), { classe: 'perigo' }),
        ] : [botao('Trazer esta ilha', 'ui_trazer', troca(false), { classe: 'forte' })]),
        botao('Deixar como está', 'ui_back', volta),
      ));
    },
    recado: () => cartao('Recado', corpo(texto(recado, 'inicio-recado'), botao('Entendi', 'ui_check', volta, { classe: 'forte' }))),
    opcoes: () => cartao('Opções', corpo(optionsPanel(ctx.options)), 'Pronto'),
  };

  /** `voltar`: texto do botão no alto (sem ele, quem volta são os botões do cartão). */
  function cartao(titulo, miolo, voltar) {
    const topo = cria('header', {}, cria('h2', { textContent: titulo }));
    if (voltar) topo.append(cria('button', { type: 'button', className: 'inicio-volta', textContent: voltar, onclick: volta }));
    const c = cria('section', { className: `inicio-cartao de-${vista}` }, topo, miolo);
    c.setAttribute('aria-label', titulo);
    return c;
  }

  const focaveis = () => [...lugar.querySelectorAll('button, input')].filter((n) => n.tabIndex >= 0);
  /** `foca`: o começo do texto (ou do rótulo) do botão que deve receber o foco; sem ele, o amarelo ou o primeiro. */
  function monta(nova, foca = '') {
    vista = nova;
    raiz.dataset.vista = nova;
    lugar.replaceChildren(VISTAS[nova]());
    lugar.scrollTop = 0;
    if (ctx.device.toque) return; // no dedo, o anel de foco só atrapalha
    const lista = focaveis(), minha = nova === 'casa' ? lugar.querySelectorAll('.inicio-ilha')[ilhas().findIndex((i) => i.ativa)] : null;
    (lista.find((n) => foca && (n.getAttribute('aria-label') ?? n.textContent).startsWith(foca)) ?? minha?.querySelector('.inicio-botao')
      ?? lugar.querySelector('.forte') ?? lista[1] ?? lista[0])?.focus({ preventScroll: true });
  }
  function abre(nova) { som('ui_open'); monta(nova); }
  function volta() {
    if (vista === 'casa' || ocupado) return;
    const de = vista;
    som('ui_close');
    if (de === 'confirma') { monta('ilha', 'Começar'); return; }
    monta('casa', de === 'opcoes' ? 'Opções' : de === 'ilha' ? aIlha()?.nome : de === 'confere' ? 'Trazer' : '');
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
      const d = SETAS[e.code];
      if (d) {
        e.preventDefault();
        const agora = document.activeElement, ilha = agora?.closest?.('.inicio-ilha'), par = d[0] && ilha?.querySelector(d[0] > 0 ? '.inicio-mais' : '.inicio-botao');
        // para cima e para baixo, de botão em botão; o "..." de cada ilha fica à direita do Continuar
        const lista = focaveis().filter((n) => n === agora || n === par || !n.matches('.inicio-mais')), i = lista.indexOf(agora);
        let j = i < 0 ? 0 : par && par !== agora ? lista.indexOf(par) : vizinho(lista, i, d);
        if (j < 0 && d[1]) j = d[1] > 0 ? 0 : lista.length - 1; // passou da ponta: dá a volta
        if (j < 0) return;
        lista[j].focus();
        lista[j].scrollIntoView({ block: 'nearest' });
        if (!e.repeat) som('ui_select');
      } else if (e.code === 'Escape') volta();
    },
  };
}
