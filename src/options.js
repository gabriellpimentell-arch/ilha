// Opções do jogo: ficam fora do save, valem na hora e aparecem no menu e na aba Opções.
import { icon } from './icons.js';

const KEY = 'ilha-opcoes';

/** tipo: 'escolha' (valores), 'deslizante' (0..1) ou 'liga'. inicial = valor de fábrica. */
const OPCOES = [
  { id: 'som', nome: 'Som do jogo', tipo: 'liga', grupo: 'Som', inicial: true },
  { id: 'musica', nome: 'Música', tipo: 'deslizante', grupo: 'Som', inicial: 0.8 },
  { id: 'efeitos', nome: 'Efeitos', tipo: 'deslizante', grupo: 'Som', inicial: 0.8 },
  { id: 'ambiente', nome: 'Mar e bichos', tipo: 'deslizante', grupo: 'Som', inicial: 0.8 },
  {
    id: 'aparelho', nome: 'Aparelho', tipo: 'escolha', grupo: 'Tela', inicial: 'auto',
    valores: [['auto', 'Automático'], ['computador', 'Computador'], ['celular', 'Celular'], ['tablet', 'Tablet']],
  },
  {
    id: 'tamanho', nome: 'Botões e letras', tipo: 'escolha', grupo: 'Tela', inicial: 'normal',
    valores: [['pequeno', 'Pequeno'], ['normal', 'Normal'], ['grande', 'Grande']],
  },
  {
    id: 'graficos', nome: 'Gráficos', tipo: 'escolha', grupo: 'Tela', inicial: 'auto',
    valores: [['auto', 'Automático'], ['leve', 'Leve'], ['medio', 'Médio'], ['alto', 'Alto']],
  },
];
const TELA_CHEIA = { id: 'telaCheia', nome: 'Tela cheia', tipo: 'liga', grupo: 'Tela', inicial: false, passageira: true };

/** Devolve o valor se servir para a opção; senão, undefined. */
function valido(o, v) {
  if (o.tipo === 'liga') return typeof v === 'boolean' ? v : undefined;
  if (o.tipo === 'deslizante') return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : undefined;
  return o.valores.some(([id]) => id === v) ? v : undefined;
}

function guarda() {
  try { return globalThis.localStorage ?? null; } catch { return null; } // pode ser bloqueado
}

// ---------- tela cheia (nem todo navegador deixa) ----------
const raiz = () => document.documentElement;
const podeTelaCheia = () => !!((document.fullscreenEnabled && raiz().requestFullscreen)
  || (document.webkitFullscreenEnabled && raiz().webkitRequestFullscreen));
const emTelaCheia = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function pedeTelaCheia(liga) {
  if (liga === emTelaCheia()) return;
  if (liga) await (raiz().requestFullscreen?.() ?? raiz().webkitRequestFullscreen());
  else await (document.exitFullscreen?.() ?? document.webkitExitFullscreen());
}

export function createOptions(ctx, store = guarda()) {
  const list = podeTelaCheia() ? [...OPCOES, TELA_CHEIA] : [...OPCOES];
  const porId = Object.fromEntries(list.map((o) => [o.id, o]));
  const fns = new Set();

  let salvo = {};
  try { salvo = JSON.parse(store?.getItem(KEY) || '{}'); } catch { /* estragado: começa do padrão */ }
  if (!salvo || typeof salvo !== 'object') salvo = {};
  const valor = {};
  for (const o of list) valor[o.id] = (o.passageira ? undefined : valido(o, salvo[o.id])) ?? o.inicial;
  // O mudo antigo morava no save: vale até a primeira escolha.
  if (valido(porId.som, salvo.som) === undefined && ctx.state?.muted) valor.som = false;

  function grava() {
    const sai = {};
    for (const o of list) if (!o.passageira) sai[o.id] = valor[o.id];
    try { store?.setItem(KEY, JSON.stringify(sai)); } catch { /* cheio ou bloqueado: vale só agora */ }
  }
  const avisa = (id) => { for (const fn of [...fns]) fn(id, valor[id]); };

  function set(id, v) {
    const o = porId[id];
    const novo = o && valido(o, v);
    if (novo === undefined || novo === valor[id]) return;
    valor[id] = novo;
    if (id === 'telaCheia') {
      const confere = () => { valor.telaCheia = emTelaCheia(); avisa(id); };
      pedeTelaCheia(novo).then(confere, confere); // o navegador pode recusar
    } else grava();
    avisa(id);
  }

  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(ev, () => set('telaCheia', emTelaCheia())); // saiu com Esc
  }

  return {
    list,
    get: (id) => valor[id],
    set,
    /** fn(id, valor) a cada mudança. Devolve a função que cancela. */
    on(fn) { fns.add(fn); return () => fns.delete(fn); },
    /** Complemento do nome, ex.: o que o Automático escolheu. Quem sabe preenche: { id: () => texto }. */
    notas: {},
  };
}

/** Botão mais próximo na direção da seta ([dx, dz]), ou -1: janelas e menu têm grades, não só listas. */
export function vizinho(list, from, [dx, dz]) {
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

// ---------------------------------------------------------------- PAINEL

const ICONES = {
  Som: 'ui_music', Tela: 'ui_screen',
  aparelho: { auto: 'ui_leaf', computador: 'ui_monitor', celular: 'ui_phone', tablet: 'ui_tablet' },
};
const vazio = icon('ui_que_nao_existe', 24);
/** Desenho do ícone, ou nada enquanto ele não existir. */
export const desenho = (id, px = 24) => (id && icon(id, 24) !== vazio ? icon(id, px) : '');

function cria(tag, classe, texto) {
  const n = document.createElement(tag);
  if (classe) n.className = classe;
  if (texto !== undefined) n.textContent = texto;
  return n;
}

/** Cada controle devolve { node, mostra(valor) }. */
const CONTROLES = {
  liga(o, options) {
    const node = cria('button', 'op-liga');
    node.type = 'button';
    node.setAttribute('role', 'switch');
    node.setAttribute('aria-label', o.nome);
    node.append(cria('i'));
    node.onclick = () => options.set(o.id, !options.get(o.id));
    return { node, mostra: (v) => node.setAttribute('aria-checked', v), lado: () => options.set(o.id, !options.get(o.id)) };
  },
  deslizante(o, options) {
    const node = cria('div', 'op-desliza'), barra = cria('input'), conta = cria('b');
    Object.assign(barra, { type: 'range', min: 0, max: 100, step: 5 });
    barra.setAttribute('aria-label', o.nome);
    barra.oninput = () => options.set(o.id, barra.value / 100);
    node.append(barra, conta);
    return {
      node,
      mostra(v) {
        const n = Math.round(v * 100);
        if (+barra.value !== n) barra.value = n;
        barra.style.setProperty('--v', `${n}%`);
        conta.textContent = n;
      },
      lado: (d) => options.set(o.id, Math.round((options.get(o.id) + d * 0.05) * 20) / 20),
    };
  },
  escolha(o, options) {
    const node = cria('div', 'op-escolha');
    node.setAttribute('role', 'radiogroup');
    node.setAttribute('aria-label', o.nome);
    const botoes = o.valores.map(([v, nome]) => {
      const b = cria('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.innerHTML = desenho(ICONES[o.id]?.[v], 26);
      b.append(cria('span', '', nome));
      b.onclick = () => options.set(o.id, v);
      node.append(b);
      return b;
    });
    const qual = () => o.valores.findIndex(([v]) => v === options.get(o.id));
    return {
      node,
      mostra() {
        const i = qual(), focado = botoes.includes(document.activeElement);
        botoes.forEach((b, k) => {
          b.setAttribute('aria-checked', k === i);
          b.tabIndex = k === i ? 0 : -1;
        });
        if (focado) botoes[i].focus();
      },
      lado(d) {
        const i = Math.min(botoes.length - 1, Math.max(0, qual() + d));
        options.set(o.id, o.valores[i][0]);
      },
    };
  },
};

/** Painel pronto com todos os controles (visual em menu.css). Esquerda e direita mudam o valor focado. */
export function optionsPanel(options) {
  const painel = cria('div', 'opcoes');
  const partes = {};
  const linhas = {};
  for (const o of options.list) {
    let g = partes[o.grupo];
    if (!g) {
      g = partes[o.grupo] = cria('section', 'opcoes-grupo');
      const h = cria('h3');
      h.innerHTML = desenho(ICONES[o.grupo], 26);
      h.append(o.grupo);
      g.append(h);
      painel.append(g);
    }
    const linha = cria('div', `opcao ${o.tipo}`), nome = cria('span', 'opcao-nome', o.nome), nota = cria('small');
    const c = CONTROLES[o.tipo](o, options);
    nome.append(nota);
    linha.append(nome, c.node);
    linha.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation(); // as setas também andam e trocam de aba
      c.lado(d);
    });
    g.append(linha);
    linhas[o.id] = { linha, mostra: c.mostra, nota };
  }
  const sons = options.list.filter((o) => o.grupo === 'Som' && o.id !== 'som');
  function mostra() {
    for (const o of options.list) {
      const l = linhas[o.id];
      l.mostra(options.get(o.id));
      l.nota.textContent = options.notas?.[o.id]?.() ?? '';
    }
    for (const o of sons) linhas[o.id].linha.classList.toggle('calada', !options.get('som')); // com o som desligado
  }
  mostra();
  // Fora da página o painel se desliga sozinho: quem usa não precisa limpar nada.
  let entrou = false;
  const para = options.on(() => {
    if (painel.isConnected) entrou = true;
    else if (entrou) { para(); return; }
    mostra();
  });
  return painel;
}
