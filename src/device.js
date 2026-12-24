// Aparelho: descobre se é computador, celular ou tablet e ajusta interface, câmera e nível gráfico.
import { clamp } from './core.js';

const TIPOS = ['computador', 'celular', 'tablet'];
const LADO_TABLET = 600;  // px CSS: menor lado da tela a partir do qual é tablet
const TAMANHO = { pequeno: 0.88, normal: 1, grande: 1.16 };

/**
 * Só a decisão, sem tocar na página. `env`: { grosso (ponteiro principal é o dedo), pontos (maxTouchPoints),
 * mac (diz que é Mac), lado (menor lado da TELA em px CSS) }.
 * Notebook com tela de toque tem mouse como ponteiro principal: continua computador.
 */
export function detecta({ grosso, pontos, mac, lado }) {
  const dedo = grosso || (mac && pontos > 1); // nenhum Mac tem tela de toque: é um iPad disfarçado
  if (!dedo) return 'computador';
  return lado >= LADO_TABLET ? 'tablet' : 'celular';
}

function ambiente(w, h) {
  const s = window.screen;
  return {
    grosso: matchMedia('(pointer: coarse)').matches,
    pontos: navigator.maxTouchPoints || 0,
    mac: /Mac/.test(navigator.userAgentData?.platform || navigator.platform || ''),
    lado: Math.min(s?.width || w, s?.height || h),
  };
}

/** Espaço visível de verdade: no celular, desconta a barra do navegador. */
function visivel() {
  const v = window.visualViewport;
  const usa = v && Math.abs(v.scale - 1) < 0.01;
  return [Math.max(1, Math.round(usa ? v.width : window.innerWidth)), Math.max(1, Math.round(usa ? v.height : window.innerHeight))];
}

export function createDevice(ctx) {
  const fns = new Set();
  const d = { tipo: 'computador', detectado: 'computador', deitado: true, toque: false, w: 1, h: 1, k: 1, quadro: { fov: 35, longe: 1 } };
  let dedo = null; // último jeito de jogar: true = dedo, false = mouse ou teclado

  function refresh() {
    const [w, h] = visivel();
    const escolha = ctx.options?.get('aparelho') ?? 'auto';
    d.w = w;
    d.h = h;
    d.detectado = detecta(ambiente(w, h));
    d.tipo = TIPOS.includes(escolha) ? escolha : d.detectado;
    d.deitado = w >= h;
    d.toque = dedo ?? d.tipo !== 'computador';

    // Escala da interface: acompanha a tela sem nunca ficar miúda nem estourar.
    const menor = Math.min(w, h);
    const base = d.tipo === 'computador' ? clamp(Math.min(w / 1280, h / 720), 0.9, 1.75)
      : d.tipo === 'tablet' ? clamp(menor / 740, 1, 1.25) : clamp(menor / 390, 0.84, 1.1);
    d.k = Math.round(base * (TAMANHO[ctx.options?.get('tamanho')] ?? 1) * 100) / 100;

    // Enquadramento: em pé, abre o campo e afasta para ver largura suficiente; deitado e baixinho, aproxima.
    const emPe = clamp((1.25 - w / h) / 0.79, 0, 1);
    d.quadro = { fov: 35 + 11 * emPe, longe: (1 + 0.42 * emPe) * (h < 480 ? 0.88 : 1) };

    for (const n of [document.getElementById('ui'), document.body]) {
      if (!n) continue;
      for (const t of TIPOS) n.classList.toggle(t, t === d.tipo);
      n.classList.toggle('deitado', d.deitado);
      n.classList.toggle('em-pe', !d.deitado);
      n.classList.toggle('toque', d.toque);
      n.style.setProperty('--k', d.k);
    }
    document.documentElement.style.setProperty('--alto', `${h}px`);
    for (const fn of fns) fn(d);
  }

  /** Mudou de dedo para mouse ou teclado (ou o contrário): troca os controles. */
  function usa(comDedo) {
    if (d.toque === comDedo && dedo !== null) return;
    dedo = comDedo;
    if (d.toque !== comDedo) refresh();
  }
  window.addEventListener('pointerdown', (e) => usa(e.pointerType === 'touch' || (e.pointerType !== 'mouse' && d.tipo !== 'computador')), true);
  window.addEventListener('keydown', () => usa(false), true);

  let espera = 0;
  const girou = () => { refresh(); clearTimeout(espera); espera = setTimeout(refresh, 350); }; // o iPhone acerta as medidas depois
  window.addEventListener('resize', refresh);
  window.addEventListener('orientationchange', girou);
  window.visualViewport?.addEventListener('resize', refresh);
  matchMedia('(pointer: coarse)').addEventListener?.('change', () => { dedo = null; refresh(); }); // teclado do tablet saiu ou entrou
  ctx.options?.on((id) => {
    if (id === 'aparelho') dedo = null;
    if (id === 'aparelho' || id === 'tamanho') refresh();
  });
  if (ctx.options?.notas) {
    ctx.options.notas.aparelho = () => (ctx.options.get('aparelho') === 'auto' ? `Percebi: ${d.detectado}` : '');
  }

  // Nada de zoom nem de rolar a página com os dedos (o menu.css cuida do resto).
  const nao = (e) => e.preventDefault();
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, nao, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', nao);

  refresh();
  return Object.assign(d, {
    refresh,
    /** fn(device) sempre que algo mudar. */
    on(fn) { fns.add(fn); },
  });
}

// ---------------------------------------------------------------- GRÁFICOS

/** razao = teto de pixels por ponto; sombra = lado do mapa; alterna = sombra quadro sim, quadro não. */
const NIVEIS = {
  leve: { razao: 1, sombra: 1024, alterna: true, grama: 'leve' },
  medio: { razao: 1.5, sombra: 1024, alterna: false, grama: 'medio' },
  alto: { razao: 2, sombra: 2048, alterna: false, grama: 'alto' },
};
const GRAMA = { leve: 0.35, medio: 0.7, alto: 1 }; // enquanto o gramado não tiver níveis

/** `cenas()` devolve as cenas prontas (a de fora e as salas). */
export function createGraphics(ctx, cenas) {
  let nivel = 'auto', teto = Infinity, quadro = 0, cenaAntes = null, medida = '';
  const auto = () => (ctx.device.tipo === 'computador' ? { ...NIVEIS.alto, razao: 1.5, sombra: 1024 } : NIVEIS.medio);
  const atual = () => NIVEIS[nivel] ?? auto();

  function sizes() {
    const { renderer, device } = ctx;
    const razao = Math.min(window.devicePixelRatio || 1, atual().razao, teto), nova = `${razao} ${device.w} ${device.h}`;
    if (nova === medida) return; // refazer o quadro à toa faz a tela piscar
    medida = nova;
    renderer.setPixelRatio(razao);
    renderer.setSize(device.w, device.h);
  }
  /** Troca o nível; vale na hora. */
  function set(novo) {
    nivel = novo;
    teto = Infinity;
    const g = atual();
    sizes();
    for (const cena of cenas()) {
      cena.traverse((l) => {
        if (!l.isLight || !l.castShadow || l.shadow.mapSize.x === g.sombra) return;
        l.shadow.mapSize.set(g.sombra, g.sombra);
        l.shadow.map?.dispose();
        l.shadow.map = null; // o Three refaz no próximo quadro
      });
    }
    ctx.renderer.shadowMap.autoUpdate = !g.alterna;
    if (ctx.grass?.setLevel) ctx.grass.setLevel(g.grama);
    else if (ctx.grass) ctx.grass.quality = GRAMA[g.grama];
  }

  /** Aparelho lento (só no Automático): rareia o gramado aos poucos, depois baixa a resolução. */
  let lento = 0;
  function ease(real) {
    if (nivel !== 'auto' || real > 0.25) return; // engasgo isolado ou aba que voltou
    lento = Math.max(0, lento + (real > 1 / 28 ? real : -real * 0.5));
    if (lento < 3) return;
    lento = 0;
    if (ctx.grass.quality > 0.3) ctx.grass.quality -= 0.25;
    else if (ctx.renderer.getPixelRatio() > 1) { teto = 1; sizes(); } // continua baixo ao girar a tela
  }

  return {
    set, ease, sizes,
    render(cena) {
      const s = ctx.renderer.shadowMap;
      if (!s.autoUpdate) s.needsUpdate = quadro++ % 2 === 0 || cena !== cenaAntes;
      cenaAntes = cena;
      ctx.renderer.render(cena, ctx.camera);
    },
  };
}
