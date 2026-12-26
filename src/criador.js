// Tela de criar o personagem: ele grande e girando, abas por parte, cor livre, sortear, desfazer e visuais guardados.
// createCriador(ctx) → { abre(ondeAbriu) → Promise(visual), aberto, passo(dt) }. ondeAbriu: 'comeco' (ilha nova), 'guarda-roupa' ou 'opcoes'.
// Tem câmera e desenho próprios: abre em qualquer lugar do jogo, sem mexer na cena. Teclas: setas andam pelas escolhas,
// Page Up e Page Down trocam de aba, Q e E giram, Ctrl+Z desfaz, Esc termina.
import { AmbientLight, CylinderGeometry, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PCFSoftShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { createRig } from './anim.js';
import { createFace } from './face.js';
import { CORES, DEFAULT_LOOK, ESPECIES, GUARDA, LOOK, MEDIDAS, PARTES, PELES, SUGESTAO, createOutfit, usaCor, usaGuarda, validLook } from './outfit.js';

const VAGAS = 6, CHAVE = 'ilha-visuais', DESFAZ = 60;
// Aba: o que mostra. Itens: 'especies', 'guardados', '@parte', '#cor', '=medida' ou a vaga do guarda-roupa.
const ABAS = [
  ['especie', 'Quem é', ['especies', '#pelo', '#pelo2', '#pelo3', '@focinho', '@orelha', '@cauda', '@mancha', '@meias']],
  ['corpo', 'Corpo', ['#pele', '=altura', '=corpo', '=cabeca']],
  ['rosto', 'Rosto', ['eyes', '@boca', '@bochecha', '#bochechaColor']],
  ['hair', 'Cabelo', ['hair']], ['top', 'Blusa', ['top']], ['bottom', 'Calça', ['bottom']], ['sapato', 'Calçado', ['sapato']],
  ['chapeu', 'Chapéu', ['chapeu']], ['oculos', 'Óculos', ['oculos']], ['costas', 'Costas', ['costas']], ['pescoco', 'Pescoço', ['pescoco']],
  ['guardados', 'Guardados', ['guardados']],
];
// De onde olhar cada coisa: [altura do olhar, distância, giro]
const VISTA = { corpo: [0.64, 3.35, 0.35], cabeca: [0.98, 2.35, 0.4], rosto: [0.92, 1.75, 0.12], tronco: [0.55, 1.7, 0.4], pernas: [0.24, 1.6, 0.5], pes: [0.1, 1.0, 0.75], costas: [0.62, 2.3, 2.6], cauda: [0.55, 2.5, 2.45], perfil: [0.92, 1.9, 0.85] };
const DE_ONDE = { especies: 'corpo', guardados: 'corpo', eyes: 'rosto', boca: 'rosto', bochecha: 'rosto', focinho: 'perfil', orelha: 'cabeca', cauda: 'cauda', mancha: 'cabeca', meias: 'corpo', hair: 'cabeca', chapeu: 'cabeca', oculos: 'rosto', top: 'tronco', bottom: 'pernas', sapato: 'pes', costas: 'costas', pescoco: 'tronco' };
const CEU = '#cfe9e4';

const el = (tag, props = {}, ...filhos) => {
  const { style, ...p } = props, n = Object.assign(document.createElement(tag), p);
  if (style) n.style.cssText = style;
  n.append(...filhos.filter((f) => f || f === 0));
  return n;
};
const sorteia = (l) => l[Math.floor(Math.random() * l.length)];

// ---------- cor: matiz, força e luz ----------
function paraHsv(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, v ? d / v : 0, v];
}
function deHsv(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(5)}${f(3)}${f(1)}`;
}
/** Cor escura: a marca de "escolhida" fica clara em cima dela. */
const escura = (hex) => paraHsv(hex)[2] < 0.55;

export function createCriador(ctx) {
  usaGuarda(ctx.assets); // o jogador, que já existe, se veste de novo com tudo
  const api = { aberto: false, abre, passo() {} };
  let sessao = null;

  function guardados() {
    try { const l = JSON.parse(localStorage.getItem(CHAVE)); return Array.from({ length: VAGAS }, (_, i) => (l?.[i] ? validLook(l[i]) : null)); } catch { return Array(VAGAS).fill(null); }
  }
  function guarda(lista) {
    try { localStorage.setItem(CHAVE, JSON.stringify(lista)); return true; } catch { return false; }
  }

  function abre(onde = 'guarda-roupa') {
    if (sessao) return sessao.promessa;
    api.aberto = true;
    let fim;
    const promessa = new Promise((ok) => { fim = ok; });
    try { sessao = monta(onde, (look) => {
      sessao = null;
      api.aberto = false;
      api.passo = () => {};
      fim(look);
    }); } catch (e) { document.getElementById('criador')?.remove(); api.aberto = false; sessao = null; throw e; }
    sessao.promessa = promessa;
    api.passo = sessao.passo;
    return promessa;
  }

  function monta(onde, pronto) {
    const comeco = onde === 'comeco';
    const som = (n) => ctx.audio?.play?.(n);
    let look = validLook(ctx.state.look), aba = 'especie';
    const antes = [], depois = [];
    let livre = null;             // campo de cor com os controles abertos
    let gravando = null;          // arrastando um controle: um passo só de desfazer

    // ---------- página ----------
    const tela = el('canvas', { className: 'cr-tela', tabIndex: -1 });
    tela.setAttribute('aria-hidden', 'true');
    const abas = el('div', { className: 'cr-abas', role: 'tablist' }), lista = el('div', { className: 'cr-lista', role: 'tabpanel' });
    const aviso = el('div', { className: 'cr-aviso', role: 'status' });
    const botao = (texto, fn, classe = '', titulo) => el('button', { type: 'button', textContent: texto, className: classe, title: titulo ?? '', onclick: fn });
    const bDesfaz = botao('Desfazer', desfaz, 'suave', 'Ctrl+Z'), bRefaz = botao('Refazer', refaz, 'suave', 'Ctrl+Y');
    const bAnda = botao('Andar', () => { andando = !andando; bAnda.setAttribute('aria-pressed', String(andando)); bAnda.classList.toggle('ativo', andando); som('ui_select'); }, 'suave');
    const giraPor = (r) => () => { giroPara += r; som('ui_select'); };
    const raiz = el('div', { id: 'criador', role: 'dialog', ariaModal: 'true', ariaLabel: comeco ? 'Quem é você?' : 'Seu visual' },
      el('div', { className: 'cr-palco' }, tela, el('h2', { textContent: comeco ? 'Quem é você?' : 'Seu visual' }),
        el('div', { className: 'cr-gira' }, el('button', { type: 'button', ariaLabel: 'Girar para a esquerda', textContent: '‹', onclick: giraPor(-Math.PI / 4) }), bAnda, el('button', { type: 'button', ariaLabel: 'Girar para a direita', textContent: '›', onclick: giraPor(Math.PI / 4) })), aviso),
      el('div', { className: 'cr-painel' }, abas, lista,
        el('div', { className: 'cr-pe' }, botao('Sortear', sorteio, 'suave'), bDesfaz, bRefaz, botao(comeco ? 'Começar' : 'Pronto', fecha, 'forte cr-pronto'))));
    const focoAntes = document.activeElement;
    document.body.append(raiz);
    raiz.style.setProperty('--k', getComputedStyle(document.body).getPropertyValue('--k') || 1);

    // ---------- palco ----------
    const renderer = new WebGLRenderer({ canvas: tela, antialias: true, alpha: false });
    renderer.setClearColor(CEU);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    const cena = new Scene(), camera = new PerspectiveCamera(26, 1, 0.1, 30);
    cena.add(new HemisphereLight('#fff7e8', '#a9b98a', 1.7), new AmbientLight('#ffffff', 0.25));
    const sol = new DirectionalLight('#fff3dc', 2.1);
    sol.position.set(1.6, 3.4, 2.6);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -1.2, right: 1.2, top: 1.6, bottom: -1.2, near: 0.5, far: 8 });
    sol.shadow.normalBias = 0.02;
    cena.add(sol);
    const chao = new Mesh(new CylinderGeometry(0.72, 0.78, 0.08, 48), new MeshLambertMaterial({ color: '#e9c793' }));
    chao.position.y = -0.04;
    chao.receiveShadow = true;
    cena.add(chao);
    const boneco = ctx.assets.make('player'), roupa = createOutfit(boneco), rig = createRig(boneco);
    cena.add(boneco);
    // manequim das miniaturas: uma cena à parte, sem sombra
    const estudio = new Scene();
    estudio.add(new HemisphereLight('#fff7e8', '#b9b9a0', 1.9), new AmbientLight('#ffffff', 0.2));
    const luz = new DirectionalLight('#fff3dc', 2);
    luz.position.set(1.4, 2.6, 2.8);
    estudio.add(luz);
    const manequim = ctx.assets.make('player'), roupaM = createOutfit(manequim), rostoM = createFace(manequim.userData.parts.face, 'player');
    estudio.add(manequim);
    const camM = new PerspectiveCamera(24, 1, 0.1, 20);

    let giro = 0.3, giroPara = 0.3, zoom = 1, andando = false, t = 0;
    const olhar = new Vector3(0, 0.62, 0);
    let dist = 4.2;
    const veste = () => { roupa.apply(look); rig.face.setStyle(look.eyes, look.eyesColor); };
    veste();

    let w = 0, h = 0;
    function mede() {
      const b = tela.getBoundingClientRect(), nw = Math.max(1, Math.round(b.width)), nh = Math.max(1, Math.round(b.height));
      if (nw === w && nh === h) return;
      w = nw; h = nh;
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const ALVO = { especie: [0.62, 1], corpo: [0.62, 1], guardados: [0.62, 1], rosto: [0.9, 0.52], hair: [0.95, 0.66], chapeu: [1.0, 0.72], oculos: [0.9, 0.55], top: [0.62, 0.62], bottom: [0.4, 0.6], sapato: [0.2, 0.5], costas: [0.62, 0.8], pescoco: [0.72, 0.6] };
    function quadro(dt) {
      t += dt;
      mede();
      const k = 1 - Math.exp(-9 * dt), [y, perto] = ALVO[aba];
      giro += (giroPara - giro) * k;
      olhar.y += (y * look.altura - olhar.y) * k;
      // cabe inteiro na altura e na largura do palco
      const cheio = Math.max(3.95, 2.5 / Math.min(1, camera.aspect)) * look.altura;
      dist += (cheio * perto * zoom - dist) * k;
      boneco.rotation.y = giro;
      camera.position.set(0, olhar.y + dist * 0.12, dist);
      camera.lookAt(olhar);
      rig.update(dt, { speed: andando ? 1.6 : 0 });
      miniaturas();
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, w, h);
      renderer.shadowMap.autoUpdate = true;
      renderer.render(cena, camera);
    }

    // ---------- miniaturas: umas poucas por quadro, no mesmo desenho ----------
    let fila = [];
    const LADO = 88;
    function miniaturas() {
      const lim = performance.now() + 7;
      while (fila.length && performance.now() < lim) {
        const { alvo, look: l, vista } = fila.shift();
        if (!alvo.isConnected) continue;
        const px = Math.min(LADO, w, h), dpr = renderer.getPixelRatio(), v = validLook(l), [y, d, g] = VISTA[vista];
        roupaM.apply(v);
        rostoM.setStyle(v.eyes, v.eyesColor);
        manequim.rotation.y = g;
        camM.position.set(0, y * v.altura + d * 0.12, d);
        camM.lookAt(0, y * v.altura, 0);
        renderer.shadowMap.autoUpdate = false;
        renderer.setScissorTest(true);
        renderer.setScissor(0, 0, px, px);
        renderer.setViewport(0, 0, px, px);
        renderer.render(estudio, camM);
        const p = Math.floor(px * dpr);
        alvo.width = alvo.height = p;
        alvo.getContext('2d').drawImage(tela, 0, tela.height - p, p, p, 0, 0, p, p);
      }
    }

    // ---------- mudar ----------
    function muda(mudanca, { junta = null, redesenha = true } = {}) {
      const novo = validLook({ ...look, ...mudanca });
      if (JSON.stringify(novo) === JSON.stringify(look)) return;
      if (!junta || gravando !== junta) { antes.push(look); if (antes.length > DESFAZ) antes.shift(); depois.length = 0; }
      gravando = junta;
      look = novo;
      veste();
      if (redesenha) desenha();
      else botoes();
    }
    function vai(de, para) {
      if (!de.length) return;
      para.push(look);
      look = de.pop();
      gravando = null;
      veste();
      desenha();
      som('ui_select');
    }
    function desfaz() { vai(antes, depois); }
    function refaz() { vai(depois, antes); }
    const festa = (e = 'feliz') => rig.mood({ eyes: e, mouth: 'risada', cheeks: 'forte' }, 0.8);

    function sorteio() {
      const novo = {}, chance = (p) => Math.random() < p;
      const especie = chance(0.45) ? 'pessoa' : sorteia(Object.keys(ESPECIES).slice(1)), gente = especie === 'pessoa';
      Object.assign(novo, DEFAULT_LOOK, ESPECIES[especie].look);
      novo.pele = sorteia(PELES.slice(0, chance(0.9) ? 10 : PELES.length))[0];
      if (!gente && chance(0.5)) { novo.pelo = sorteia(CORES.pelo[1])[0]; novo.pelo2 = sorteia([['#fff0da'], ['#fffaf0'], ['#fbe3bd']])[0]; novo.pelo3 = deHsv(...paraHsv(novo.pelo).map((v, i) => (i === 2 ? (v > 0.5 ? v * 0.55 : v + 0.4) : v))); }
      if (!gente && chance(0.35)) novo.mancha = sorteia(PARTES.mancha.estilos)[0];
      // três cores que combinam: uma base, uma vizinha e uma clara ou escura
      const base = Math.random() * 360, tons = [deHsv(base, 0.5 + Math.random() * 0.2, 0.92), deHsv((base + sorteia([30, 150, 180, 210, 330])) % 360, 0.45, 0.82), chance(0.5) ? '#f4efe6' : deHsv(base, 0.4, 0.42)];
      const par = () => { const a = sorteia(tons); return [a, sorteia(tons.filter((c) => c !== a))]; };
      const poe = (s, estilos) => { novo[s] = sorteia(estilos)[0]; [novo[GUARDA[s].cor], novo[GUARDA[s].cor2]] = par(); };
      const semPelo = (s) => GUARDA[s].estilos.filter(([id]) => id !== 'pelagem');
      poe('top', semPelo('top'));
      poe('bottom', semPelo('bottom'));
      if (gente || chance(0.3)) { poe('hair', GUARDA.hair.estilos.slice(1)); novo.hairColor = sorteia(GUARDA.hair.cores)[0]; }
      if (gente || chance(0.4)) poe('sapato', GUARDA.sapato.estilos.slice(0, -1));
      for (const [s, p] of [['chapeu', 0.45], ['oculos', 0.3], ['costas', 0.25], ['pescoco', 0.35]]) if (chance(p)) poe(s, GUARDA[s].estilos.slice(1));
      novo.eyes = sorteia(LOOK.eyes.estilos)[0];
      novo.eyesColor = sorteia(LOOK.eyes.cores)[0];
      novo.bochecha = chance(0.6) ? 'rosada' : sorteia(PARTES.bochecha.estilos)[0];
      if (novo.bochecha === 'sardas') novo.bochechaColor = '#b8704a';
      if (gente && chance(0.2)) { novo.orelha = sorteia(PARTES.orelha.estilos.slice(1))[0]; novo.cauda = sorteia(PARTES.cauda.estilos)[0]; novo.pelo = novo.hairColor; }
      novo.altura = 0.9 + Math.random() * 0.18;
      novo.corpo = Math.random() * 1.6 - 0.8;
      muda(novo);
      som('pickup');
      festa();
    }

    // ---------- pedaços do painel ----------
    /** Botões de um grupo, com miniatura. itens = [[id, nome, mudança]]. */
    function grade(titulo, itens, escolhido, vista) {
      return el('section', {}, titulo && el('h3', { textContent: titulo }), el('div', { className: 'cr-grade', role: 'group', ariaLabel: titulo || 'Estilo' }, ...itens.map(([id, nome, mud]) => {
        const foto = el('canvas', { width: 2, height: 2 }), sim = id === escolhido;
        fila.push({ alvo: foto, look: { ...look, ...mud }, vista });
        const b = el('button', { type: 'button', className: sim ? 'cr-item ativo' : 'cr-item', ariaPressed: String(sim), onclick: () => { som('ui_select'); muda(mud); festa(); } }, foto, el('span', { textContent: nome }));
        b.dataset.f = `${titulo}/${id}`;
        return b;
      })));
    }
    /** Cores prontas e a cor livre (matiz, força e luz). */
    function cores(campo, titulo, prontas) {
      const atual = look[campo], fora = !prontas.some(([c]) => c === atual);
      const bola = (hex, nome, sim, fn, classe = '') => {
        const b = el('button', { type: 'button', className: `cr-cor ${classe}${sim ? ' ativo' : ''}${escura(hex) ? ' escura' : ''}`, title: nome, ariaLabel: `${titulo}: ${nome}`, ariaPressed: String(sim), style: `--c:${hex}`, onclick: fn });
        b.dataset.f = `${campo}/${nome}`;
        return b;
      };
      const abre_ = bola(atual, 'Escolher outra cor', fora, () => { livre = livre === campo ? null : campo; som('ui_select'); desenha(); }, 'cr-livre');
      abre_.setAttribute('aria-expanded', String(livre === campo));
      const sec = el('section', {}, el('h3', { textContent: titulo }), el('div', { className: 'cr-cores', role: 'group', ariaLabel: titulo },
        ...prontas.map(([c, nome]) => bola(c, nome, c === atual, () => { som('ui_select'); muda({ [campo]: c }); })), abre_));
      if (livre === campo) {
        let hsv = paraHsv(atual);
        const caixa = el('div', { className: 'cr-hsv' }), pinta = () => { caixa.style.setProperty('--h', hsv[0]); caixa.style.setProperty('--puro', deHsv(hsv[0], 1, 1)); caixa.style.setProperty('--cheia', deHsv(hsv[0], hsv[1], 1)); caixa.style.setProperty('--clara', deHsv(hsv[0], 0, hsv[2])); abre_.style.setProperty('--c', deHsv(...hsv)); };
        [['Cor', 'matiz', 0, 359, 1], ['Força', 'forca', 0, 100, 100], ['Luz', 'luz', 16, 100, 100]].forEach(([nome, classe, min, max, div], i) => {
          const r = el('input', { type: 'range', min, max, step: 1, value: Math.round(hsv[i] * div), className: classe, ariaLabel: `${titulo}: ${nome}` });
          r.dataset.f = `${campo}/${classe}`;
          r.oninput = () => { hsv[i] = r.value / div; pinta(); muda({ [campo]: deHsv(...hsv) }, { junta: campo, redesenha: false }); };
          r.onchange = () => { gravando = null; atualizaFotos(); };
          caixa.append(el('label', {}, el('span', { textContent: nome }), r));
        });
        pinta();
        sec.append(caixa);
      }
      return sec;
    }
    function medida(id) {
      const [nome, min, max] = MEDIDAS[id], pontas = { altura: ['Baixinho', 'Alto'], corpo: ['Fino', 'Fofo'], cabeca: ['Menor', 'Maior'] }[id];
      const r = el('input', { type: 'range', min, max, step: (max - min) / 20, value: look[id], ariaLabel: nome });
      r.dataset.f = id;
      r.oninput = () => muda({ [id]: +r.value }, { junta: id, redesenha: false });
      r.onchange = () => { gravando = null; };
      return el('section', {}, el('h3', { textContent: nome }), el('label', { className: 'cr-medida' }, el('span', { textContent: pontas[0] }), r, el('span', { textContent: pontas[1] })));
    }
    function meusVisuais() {
      const l = guardados();
      return el('section', {}, el('p', { textContent: 'Guarde até 6 visuais e troque quando quiser. Eles valem nas duas ilhas.' }), el('div', { className: 'cr-grade cr-vagas' }, ...l.map((v, i) => {
        const foto = el('canvas', { width: 2, height: 2 });
        if (v) fila.push({ alvo: foto, look: v, vista: 'corpo' });
        const poe = el('button', { type: 'button', textContent: v ? 'Trocar por este' : 'Guardar aqui', className: 'suave', ariaLabel: `${v ? 'Trocar pelo visual de agora' : 'Guardar o visual de agora'}, vaga ${i + 1}`, onclick: () => { const n = guardados(); n[i] = look; diz(guarda(n) ? 'Visual guardado.' : 'Este aparelho não deixou guardar.'); som('coin'); desenha(); } });
        const usa = el('button', { type: 'button', className: 'cr-item', disabled: !v, ariaLabel: v ? `Vestir o visual ${i + 1}` : `Vaga ${i + 1}, vazia`, onclick: () => { muda(v); som('pickup'); festa(); } }, foto, el('span', { textContent: v ? `Visual ${i + 1}` : 'Vazio' }));
        poe.dataset.f = `guarda${i}`;
        usa.dataset.f = `usa${i}`;
        return el('div', {}, usa, poe);
      })));
    }
    const especieDe = () => Object.keys(ESPECIES).find((id) => { const e = ESPECIES[id].look; return ['focinho', 'orelha', 'cauda', 'mancha'].every((k) => e[k] === look[k]); });
    /** O que muda ao virar esta espécie. */
    function virar(id) {
      const novo = { ...ESPECIES[id].look };
      if (id === 'pessoa') {
        // volta a ser gente: cabelo e tênis de quem estava sem
        if (look.hair === 'nenhum' || look.hair === 'la') { novo.hair = DEFAULT_LOOK.hair; novo.hairColor = DEFAULT_LOOK.hairColor; }
        if (look.sapato === 'descalco') novo.sapato = 'tenis';
        if (look.costas === 'casco') novo.costas = 'nenhum';
      } else if (look.costas === 'casco' && !novo.costas) novo.costas = 'nenhum';
      return novo;
    }
    /** Trocar de peça: se as cores ainda eram as sugeridas para a anterior, entram as da nova. */
    function troca(item, id) {
      const G = GUARDA[item], S = SUGESTAO[item], era = S?.[look[item]] ?? G?.padrao.slice(1);
      if (!S?.[id] || look[G.cor] !== era[0] || look[G.cor2] !== era[1]) return { [item]: id };
      return { [item]: id, [G.cor]: S[id][0], [G.cor2]: S[id][1] };
    }
    const gente = () => look.focinho === 'pessoa';
    function bloco(item) {
      if (item === 'especies') return grade('', Object.entries(ESPECIES).map(([id, e]) => [id, e.nome, virar(id)]), especieDe(), 'corpo');
      if (item === 'guardados') return meusVisuais();
      if (item[0] === '=') return medida(item.slice(1));
      if (item[0] === '#') {
        const c = item.slice(1);
        if (c === 'pele' && !gente()) return el('p', { textContent: 'Bicho tem pelo no lugar da pele: escolha a cor dele em "Quem é".' });
        if (c.startsWith('pelo') && gente() && (look.orelha === 'pessoa' || look.orelha === 'elfo' || look.orelha === 'nenhuma') && look.cauda === 'nenhuma' && look.mancha === 'nenhuma') return null;
        if (c === 'bochechaColor' && look.bochecha === 'nada') return null;
        return cores(c, CORES[c][0], CORES[c][1]);
      }
      if (item[0] === '@') {
        const p = item.slice(1), P = PARTES[p];
        if (p === 'meias' && gente()) return null;
        return grade(P.nome, P.estilos.map(([id, nome]) => [id, nome, { [p]: id }]), look[p], DE_ONDE[p]);
      }
      const G = GUARDA[item] ?? LOOK[item], estilos = G.estilos.filter(([id]) => id !== 'pelagem' || !gente()), vazio = look[item] === 'nenhum' || look[item] === 'descalco' || look[item] === 'pelagem';
      const antigas = (n) => roupa.pecas(n);
      const f = document.createDocumentFragment();
      if (!vazio) {
        const uma = item === 'eyes' || look[item] === 'tenis' || usaCor(item, look[item], 1, antigas);
        if (uma) f.append(cores(G.cor, item === 'eyes' ? 'Cor dos olhos' : 'Cor', G.cores));
        if (G.cor2 && usaCor(item, look[item], 2, antigas)) f.append(cores(G.cor2, 'Segunda cor', G.cores));
      }
      f.prepend(grade('', estilos.map(([id, nome]) => [id, nome, troca(item, id)]), look[item], DE_ONDE[item]));
      return f;
    }

    function botoes() { bDesfaz.disabled = !antes.length; bRefaz.disabled = !depois.length; }
    function atualizaFotos() { const y = lista.scrollTop; desenha(); lista.scrollTop = y; }
    let abaDesenhada = null;
    function desenha() {
      const foco = raiz.contains(document.activeElement) ? document.activeElement.dataset.f : null, y = lista.scrollTop, grades = [...lista.querySelectorAll('canvas')].map((c) => c);
      fila = [];
      lista.replaceChildren(...ABAS.find(([id]) => id === aba)[2].map(bloco).filter(Boolean));
      // até a miniatura nova ficar pronta, fica a de antes: nada pisca
      if (abaDesenhada === aba) {
        const novas = [...lista.querySelectorAll('canvas')];
        if (novas.length === grades.length) novas.forEach((c, i) => { if (grades[i].width > 2) { c.width = grades[i].width; c.height = grades[i].height; c.getContext('2d').drawImage(grades[i], 0, 0); } });
      }
      lista.scrollTop = abaDesenhada === aba ? y : 0;
      abaDesenhada = aba;
      if (foco) lista.querySelector(`[data-f="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
      for (const b of abas.children) { const sim = b.dataset.aba === aba; b.classList.toggle('ativo', sim); b.setAttribute('aria-selected', String(sim)); b.tabIndex = sim ? 0 : -1; }
      botoes();
    }
    function vaiAba(id, foca) {
      aba = id;
      livre = null;
      gravando = null;
      giroPara = id === 'costas' ? Math.PI + 0.45 : Math.abs(((giroPara % 6.283) + 6.283) % 6.283 - Math.PI) < 1.2 ? 0.3 : giroPara;
      som('ui_select');
      desenha();
      const b = [...abas.children].find((x) => x.dataset.aba === id);
      b.scrollIntoView({ block: 'nearest', inline: 'center' });
      if (foca) b.focus();
    }
    for (const [id, nome] of ABAS) { const b = el('button', { type: 'button', role: 'tab', textContent: nome, onclick: () => vaiAba(id) }); b.dataset.aba = id; abas.append(b); }
    let avisoT = 0;
    function diz(texto) { aviso.textContent = texto; clearTimeout(avisoT); avisoT = setTimeout(() => { aviso.textContent = ''; }, 2200); }

    // ---------- girar com o dedo ou o mouse; roda aproxima ----------
    const dedos = new Map();
    let pinca = 0;
    tela.addEventListener('pointerdown', (e) => { dedos.set(e.pointerId, e); try { tela.setPointerCapture(e.pointerId); } catch { /* ponteiro de teste */ } });
    tela.addEventListener('pointermove', (e) => {
      const a = dedos.get(e.pointerId);
      if (!a) return;
      dedos.set(e.pointerId, e);
      if (dedos.size === 1) { giroPara += (e.clientX - a.clientX) * 0.012; return; }
      const [p, q] = [...dedos.values()], d = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
      if (pinca) zoom = Math.min(1.25, Math.max(0.5, zoom * pinca / d));
      pinca = d;
    });
    const solta = (e) => { dedos.delete(e.pointerId); pinca = 0; };
    tela.addEventListener('pointerup', solta);
    tela.addEventListener('pointercancel', solta);
    tela.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.min(1.25, Math.max(0.5, zoom * Math.exp(e.deltaY * 0.0012))); }, { passive: false });

    // ---------- teclado: nada passa para o jogo enquanto a tela está aberta ----------
    const focaveis = () => [...raiz.querySelectorAll('button:not(:disabled), input')].filter((n) => n.tabIndex >= 0 && n.offsetParent);
    /** Seta: vai ao botão mais perto naquele rumo. */
    function anda(dx, dy) {
      const de = document.activeElement, l = focaveis();
      if (!raiz.contains(de) || !l.includes(de)) { (lista.querySelector('.ativo') ?? l[0])?.focus(); return; }
      const c = (n) => { const b = n.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, [x, y] = c(de);
      let melhor = null, nota = Infinity;
      for (const n of [...l, ...abas.children]) {
        if (n === de) continue;
        const [a, b] = c(n), f = (a - x) * dx + (b - y) * dy, lado = Math.abs((a - x) * dy) + Math.abs((b - y) * dx);
        if (f > 4 && f + lado * 2.5 < nota) { nota = f + lado * 2.5; melhor = n; }
      }
      if (melhor) { melhor.focus(); melhor.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
    function tecla(e) {
      e.stopImmediatePropagation();
      const range = e.target?.type === 'range', faz = (fn) => { e.preventDefault(); fn(); };
      if (e.ctrlKey || e.metaKey) {
        if (e.code === 'KeyZ') faz(e.shiftKey ? refaz : desfaz);
        else if (e.code === 'KeyY') faz(refaz);
        return;
      }
      const i = ABAS.findIndex(([id]) => id === aba);
      if (e.code === 'Escape') { if (!e.repeat) faz(fecha); } else if (e.code === 'PageDown') faz(() => vaiAba(ABAS[(i + 1) % ABAS.length][0], true));
      else if (e.code === 'PageUp') faz(() => vaiAba(ABAS[(i + ABAS.length - 1) % ABAS.length][0], true));
      else if (e.code === 'KeyQ') faz(() => { giroPara -= 0.25; });
      else if (e.code === 'KeyE') faz(() => { giroPara += 0.25; });
      else if (e.code === 'ArrowUp') faz(() => anda(0, -1));
      else if (e.code === 'ArrowDown') faz(() => anda(0, 1));
      else if (e.code === 'ArrowLeft' && !range) faz(() => anda(-1, 0));
      else if (e.code === 'ArrowRight' && !range) faz(() => anda(1, 0));
      else if (e.code === 'Tab') { const l = focaveis(), a = e.shiftKey ? l[0] : l.at(-1); if (!raiz.contains(document.activeElement) || document.activeElement === a) faz(() => (e.shiftKey ? l.at(-1) : l[0]).focus()); } else if (e.key.length === 1 && e.code !== 'Space') e.preventDefault();
    }
    window.addEventListener('keydown', tecla, true);

    // ---------- laço próprio ----------
    let vivo = true, pedido = 0, ult = performance.now();
    function laco(agora) {
      if (!vivo) return;
      pedido = requestAnimationFrame(laco);
      const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000));
      ult = agora;
      quadro(dt);
    }
    pedido = requestAnimationFrame(laco);

    function fecha() {
      if (!vivo) return;
      vivo = false;
      cancelAnimationFrame(pedido);
      clearTimeout(avisoT);
      window.removeEventListener('keydown', tecla, true);
      if (ctx.player) ctx.player.setLook(look); // guarda e avisa (evento look)
      else ctx.state.look = look;
      for (const r of [rig.face, rostoM]) r.dispose?.();
      roupa.dispose();
      roupaM.dispose();
      chao.geometry.dispose();
      chao.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      raiz.remove();
      focoAntes?.focus?.({ preventScroll: true });
      som(comeco ? 'goal' : 'ui_close');
      pronto(look);
    }

    desenha();
    mede();
    (lista.querySelector('.ativo') ?? abas.firstChild).focus({ preventScroll: true });
    som('ui_open');
    return { passo: quadro };
  }

  return api;
}
