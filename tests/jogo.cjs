// Teste de ponta a ponta no navegador: node tests/jogo.cjs [pasta-das-fotos] [filtro]
// Abre dist/index.html?teste, joga pelos botões e teclas de verdade e avança o tempo com __passo.
// Rode antes: node tools/build.mjs. Termina com código 1 se algum cenário falhar.
// Em paralelo, cada parte num processo (até ~100 s): "node tests/jogo.cjs lista" mostra as partes; depois "node tests/jogo.cjs fotos parte=1", "parte=2"...
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const ARQUIVO = process.env.JOGO || path.join(ROOT, 'dist/index.html'); // JOGO=outro.html testa outra versão
const URL_JOGO = `${pathToFileURL(ARQUIVO)}?teste`;
const [PASTA, FILTRO = ''] = process.argv.slice(2); // filtro: nomes com vírgulas, parte=2 ou lista
const KEY1 = 'ilha-prototipo-v1', KEY2 = 'ilha-prototipo-v3';
// Teto por vista, contando a sombra: no zoom normal e com a câmera toda afastada.
const LIMITE = { calls: 205, tri: 580000 }, LONGE = { calls: 270, tri: 740000 }, GIRADA = { calls: 270, tri: 780000 }; // GIRADA: afastada e olhando de 90, 180 ou 270 graus
const NPCS = ['coelho', 'raposa', 'capivara', 'gato', 'coruja', 'ovelha', 'porco', 'urso', 'cachorra', 'esquilo', 'tartaruga', 'pinguim'];
/** Segundos que cada cenário leva com três navegadores ao mesmo tempo (abrir o jogo já são uns 10 s). Só serve para repartir o trabalho: ver partes(). */
const TEMPO = {
  carregar: 30, mochila: 24, pa: 35, rede: 20, bichos: 21, pescar: 52, lojas: 63, prefeitura: 16,
  andar: 37, conversas: 88, casa: 44, guardaroupa: 90, visual: 100, migracao: 28, desempenho: 92, desempenho_longe: 85, desempenho_90: 85,
  desempenho_180: 85, desempenho_270: 94, celular: 32, celular_deitado: 32, computador: 34, tablet: 35, celular_pequeno: 27, combate: 23,
  portal: 34, menu: 56, janela: 27, frutas: 19, camera: 35, camera_toque: 16, ferramentas: 23, testes: 61,
  enxada: 31, edicao: 85, loja_virada: 45, fazenda: 88, vendedores: 90, sair_da_loja: 35, moradores: 87,
};
const TETO_PARTE = 100; // s
const BICHOS = ['pato', 'borboleta', 'borboleta_azul', 'caranguejo', 'passarinho', 'joaninha', 'libelula', 'besouro', 'vagalume', 'sapo', 'caracol', 'abelha'];

const falha = (msg) => { throw new Error(msg); };
const deve = (cond, msg) => { if (!cond) falha(msg); };

/** O mesmo save da versão 0.2 usado em check.mjs. */
function saveAntigo() {
  const src = fs.readFileSync(path.join(__dirname, 'check.mjs'), 'utf8');
  const rows = src.match(/const OLD_ROWS = \[[\s\S]*?\n\];/)?.[0], fn = src.match(/function oldSave\(\) \{[\s\S]*?\n\}/)?.[0];
  deve(rows && fn, 'não achei OLD_ROWS e oldSave em check.mjs');
  return new Function(`${rows}\n${fn}\nreturn oldSave();`)();
}

// ---------- ajudantes que rodam dentro da página ----------
function ajudantes() {
  const N = 64, X = (c) => c - N / 2 + 0.5, cel = (v) => Math.floor(v + N / 2);
  const T = (window.T = {
    X, cel,
    sons: [],
    preparar() {
      const c = window.__jogo, tocar = c.audio.play;
      c.audio.play = (nome, ...r) => { T.sons.push(nome); return tocar.call(c.audio, nome, ...r); };
    },
    ir(cx, cz, rot = 0) {
      const c = window.__jogo;
      c.player.teleport(X(cx), X(cz), rot);
      c.cam.snap();
    },
    /** Célula livre e plana longe dos vizinhos, com chão editável à frente (sul). */
    lugar(teste = () => true) {
      const { world: w, npcs } = window.__jogo;
      const livre = (x, z) => w.canPlace(x, z) && w.h(x, z) === 1 && w.canEdit('raise', x, z).ok && w.canEdit('lower', x, z).ok;
      for (let z = 2; z < N - 3; z++) for (let x = 2; x < N - 2; x++) {
        if (!livre(x, z) || !livre(x, z + 1) || !livre(x, z - 1) || !livre(x + 1, z) || !livre(x - 1, z) || !teste(x, z)) continue;
        if (npcs.list.some((n) => Math.hypot(n.pos.x - X(x), n.pos.z - X(z)) < 7)) continue;
        return [x, z];
      }
      return null;
    },
    /** Célula de terra alcançável com água (lago ou mar) a 1 célula; devolve [x, z, giro]. */
    margem(lago) {
      const { world: w } = window.__jogo;
      const mar = new Set(['0,0']), fila = [[0, 0]];
      const DIRS = [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]];
      while (fila.length) {
        const [x, z] = fila.pop();
        for (const [dx, dz] of DIRS) {
          const a = x + dx, b = z + dz, k = `${a},${b}`;
          if (a < 0 || b < 0 || a >= N || b >= N || w.h(a, b) > 0 || mar.has(k)) continue;
          mar.add(k);
          fila.push([a, b]);
        }
      }
      for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
        if (w.h(x, z) !== 1 || w.objectAt(x, z) || !w.path(w.spawn.cx, w.spawn.cz, x, z)) continue;
        for (const [dx, dz, rot] of DIRS) {
          const agua = (k) => w.h(x + dx * k, z + dz * k) === 0 && mar.has(`${x + dx * k},${z + dz * k}`) !== lago;
          if (agua(1) && (lago || (agua(2) && agua(3)))) return [x, z, rot];
        }
      }
      return null;
    },
    /** Giro de quem está na porta olhando para a fachada (a construção pode estar virada). */
    fachada: (tipo) => (window.__jogo.world.building(tipo).obj.rot ?? 0) * Math.PI / 2 + Math.PI,
    /** Onde um ponto do mundo cai na tela, em px. */
    naTela(p) {
      const { camera: c } = window.__jogo;
      c.updateMatrixWorld();
      const v = c.position.clone().set(p.x, p.y + 0.4, p.z).project(c), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
      return { x, y, dentro: Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9 };
    },
    /** Modo edição: chega perto e põe a célula no meio da vista (a câmera leva ~1 s para assentar). */
    async mostra(cx, cz) {
      const { cam } = window.__jogo;
      cam.zoomEdicao(0.01);
      cam.zoomEdicao(1.9);
      for (let i = 0; i < 3; i++) { // na beira da ilha a vista para antes
        const s = cam.solta, dx = X(cx) - s.x, dz = X(cz) - s.z, a = cam.yaw;
        cam.panEdicao(dx * Math.cos(a) - dz * Math.sin(a), dz * Math.cos(a) + dx * Math.sin(a));
        await window.__passo(0.7);
      }
    },
    /** Modo edição: ponto da tela que cai nessa célula, ou null. */
    celTela(cx, cz) {
      const { cam, world } = window.__jogo;
      for (const [a, b] of [[0, 0], [0, 0.35], [0, -0.35], [0.35, 0], [-0.35, 0]]) { // o meio pode estar atrás de um degrau
        const { x, y } = T.naTela({ x: X(cx) + a, y: world.topY(cx, cz) - 0.4, z: X(cz) + b }), c = cam.celula(x, y);
        if (c?.cx === cx && c?.cz === cz && document.elementFromPoint(x, y)?.classList.contains('ed-mapa')) return [x, y];
      }
      return null;
    },
    visivel(sel) {
      const e = document.querySelector(sel);
      if (!e || e.closest('[hidden]')) return false;
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05 && r.width > 0 && r.height > 0;
    },
    /** Controles que se sobrepõem, saem da tela ou ficam tapados. */
    conferirTela(lista, folga = 2) {
      const ruim = [], caixas = [];
      for (const sel of lista) {
        if (!T.visivel(sel)) continue;
        const r = document.querySelector(sel).getBoundingClientRect();
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) ruim.push(`${sel} fora da tela (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
        caixas.push([sel, r]);
      }
      caixas.forEach(([a, p], i) => caixas.slice(i + 1).forEach(([b, q]) => {
        if (document.querySelector(a).contains(document.querySelector(b))) return;
        const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (w > folga && h > folga) ruim.push(`${a} sobre ${b} (${Math.round(w)}x${Math.round(h)} px)`);
      }));
      for (const [sel, r] of caixas) {
        const e = document.querySelector(sel);
        const alvo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (e.tagName === 'BUTTON' && alvo && !e.contains(alvo) && !alvo.contains(e)) ruim.push(`${sel} tapado por ${alvo.id || alvo.className || alvo.tagName}`);
      }
      return ruim;
    },
  });
}

let browser, erros = []; // erros: console do cenário em curso
/** Abre o jogo num contexto limpo. `antes`: conteúdo inicial do localStorage. */
async function abrir({ antes = {}, vivo = false, url = '', ...opcoes } = {}) {
  const contexto = await browser.newContext({ viewport: { width: 1024, height: 640 }, ...opcoes });
  const page = await contexto.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(45000); // o arquivo tem 18 MB e a máquina pode estar cheia
  erros = [];
  page.on('pageerror', (e) => erros.push(`exceção: ${e.message}`));
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|swiftshader|software|GL Driver/i.test(t))) erros.push(`${m.type()}: ${t.slice(0, 200)}`);
  });
  await page.addInitScript(([dados, parado]) => {
    if (!sessionStorage.getItem('pronto')) {
      sessionStorage.setItem('pronto', '1');
      for (const k in dados) localStorage.setItem(k, dados[k]);
    }
    if (parado) window.requestAnimationFrame = () => 0; // o tempo só anda com __passo: repetível e leve
  }, [antes, !vivo]);
  const j = {
    page, contexto,
    js: (fn, arg) => page.evaluate(fn, arg),
    passo: (s) => page.evaluate((v) => window.__passo(v), s),
    async carregar() {
      await page.goto(URL_JOGO + url).catch(() => page.goto(URL_JOGO + url)); // com a máquina cheia, o navegador às vezes empaca na primeira
      await page.waitForFunction(() => !document.getElementById('erro').hidden || (window.__jogo?.ui && document.getElementById('carregando').hidden), null, { timeout: 60000, polling: 100 });
      const erro = await page.evaluate(() => (document.getElementById('erro').hidden ? '' : document.getElementById('erroTexto').textContent));
      deve(!erro, `o jogo não abriu: ${erro}`);
      await page.evaluate(ajudantes);
      await page.evaluate(() => T.preparar());
    },
    async recarregar() {
      await page.evaluate(() => window.__jogo.save.saveNow());
      await j.carregar();
    },
    vis: (sel) => page.evaluate((s) => T.visivel(s), sel),
    /** Avança em passos curtos até a condição valer; devolve os segundos de jogo, ou -1. */
    ate: (cond, max = 10, dt = 0.1) => page.evaluate(async ([src, limite, d]) => {
      const f = new Function(`return (${src})`)();
      for (let t = 0; t <= limite; t += d) {
        if (f(window.__jogo)) return t;
        await window.__passo(d);
      }
      return -1;
    }, [String(cond), max, dt]),
    /** Texto do que Agir faria e aperta E. */
    async agir() {
      await j.passo(0.15);
      const dica = await page.evaluate(() => (!document.getElementById('dica').hidden ? document.getElementById('dicaTexto').textContent : ''));
      await page.keyboard.press('KeyE');
      await j.passo(0.2);
      return dica;
    },
    titulo: () => page.evaluate(() => (!document.getElementById('fundo').hidden ? document.getElementById('titulo').textContent : '')),
    /** Entra no prédio pela porta e para diante do balcão. */
    async entrar(tipo) {
      await page.evaluate((t) => { const { door } = __jogo.world.building(t); T.ir(door.cx, door.cz, T.fachada(t)); }, tipo);
      await j.passo(0.3);
      await page.evaluate((t) => { // um vizinho passeando na porta não atrapalha o teste
        const c = __jogo;
        if (!document.getElementById('dicaTexto').textContent.toLowerCase().includes('entrar')) t === 'house' ? c.enterHouse() : c.enterRoom(t); else c.interact.act();
      }, tipo);
      deve(await j.ate((c) => c.mode === 'dentro' && !c.switching && !c.ui.isOpen, 4) >= 0, `não entrou em ${tipo}`);
      deve(await page.evaluate(() => (__jogo.interior === __jogo.home ? 'house' : __jogo.interior.id)) === tipo, `entrou em outro lugar, não em ${tipo}`);
      await page.evaluate(() => { __jogo.player.teleport(0, -0.12, Math.PI); });
      await j.passo(0.3);
    },
    async sair() {
      await page.evaluate(() => { const { exit } = __jogo.interior; __jogo.player.teleport(exit.x, exit.z, 0); });
      const dica = await j.agir();
      deve(await j.ate((c) => c.mode === 'fora' && !c.switching && !c.ui.isOpen, 4) >= 0, `não saiu (dica: "${dica}")`);
    },
    /** Clica num botão visível pelo texto exato ou começo dele. */
    async botao(texto, dentro = '#janela') {
      await page.locator(`${dentro} button:visible`).filter({ hasText: new RegExp(`^\\s*${texto}`) }).first().click();
      await j.passo(0.1);
    },
    async foto(nome) {
      if (!PASTA) return;
      await page.waitForTimeout(250); // as janelas aparecem com uma animação do CSS
      await page.screenshot({ path: path.join(PASTA, `${nome}.png`) });
    },
    /** Jogador solto e capaz de andar. */
    async livre(onde) {
      await j.passo(0.3);
      const s = await page.evaluate(() => { const { player: p, ui } = window.__jogo; return { busy: p.busy, locked: p.locked, aberto: ui.isOpen, x: p.pos.x, z: p.pos.z }; });
      deve(!s.busy && !s.locked && !s.aberto, `jogador preso ${onde}: ${JSON.stringify(s)}`);
      let andou = 0;
      for (const tecla of ['KeyW', 'KeyD', 'KeyS', 'KeyA']) {
        await page.keyboard.down(tecla);
        await j.passo(0.3);
        await page.keyboard.up(tecla);
        andou = Math.max(andou, await page.evaluate((a) => Math.hypot(window.__jogo.player.pos.x - a.x, window.__jogo.player.pos.z - a.z), s));
      }
      deve(andou > 0.2, `jogador não anda ${onde}`);
    },
    async conversar(escolha) { // passa as falas; escolhe `escolha` quando houver, senão a primeira opção
      for (let i = 0; i < 25; i++) {
        await j.passo(0.1);
        if (!(await j.vis('#conversa'))) return;
        const opcoes = page.locator('#escolhas button');
        if (await opcoes.count()) {
          const certa = opcoes.filter({ hasText: escolha });
          await ((await certa.count()) ? certa.first() : opcoes.first()).click();
        } else await page.locator('#fala').click();
      }
      falha('a conversa não termina');
    },
  };
  await j.carregar();
  return j;
}

/** A tela do personagem (criador.js) tem laço próprio: com os quadros parados, é o teste que a move. */
const criador = (j) => ({
  passo: (s) => j.js(async (v) => { for (let t = 0; t < v; t += 0.05) { __jogo.criador.passo(0.05); await new Promise((ok) => setTimeout(ok)); } }, s),
  aba: (id) => j.page.click(`#criador .cr-abas [data-aba=${id}]`),
});

// ---------- cenários ----------
const HUD = ['#relogio', '#dica', '#btUsar', '#btAgir', '#btModo', '#btEditar', '#editor', '#btFerramentas', '#btTestes', '#btCamEsq', '#btCamDir', '#btVirar']; // #direcional é só uma área: fica atrás de tudo
const ABAS = ['Mochila', 'Colecao', 'Mapa', 'Objetivos', 'Opcoes'];
const CENARIOS = {
  async carregar() {
    const j = await abrir({ vivo: true });
    await j.page.waitForTimeout(2500); // laço de verdade
    const s = await j.js(() => ({ calls: __jogo.renderer.info.render.calls, min: __jogo.state.minutes, npcs: __jogo.npcs.list.length, bichos: __jogo.critters.list.length }));
    deve(s.calls > 0 && s.min > 480, `o laço não está rodando: ${JSON.stringify(s)}`);
    deve(s.npcs === 12 && s.bichos >= 10 && s.bichos <= 18, `${s.npcs} vizinhos e ${s.bichos} criaturas`);
    // Tela limpa: de fixo, só o relógio
    deve(await j.vis('#relogio') && await j.vis('#astro') && /^\d\d:\d\d$/.test(await j.page.textContent('#hora')), 'falta a hora ou o sol e a lua');
    for (const id of ['#btUsar', '#btAgir', '#btModo', '#btEditar', '#editor', '#fundo']) deve(!(await j.vis(id)), `${id} aparece sem precisar`);
    await j.foto('01-inicio');
    return j;
  },

  async mochila() {
    const j = await abrir();
    await j.js(() => { __jogo.state.inv = { fruit: 3, shell: 2, seed_red: 1, fence: 1 }; const [x, z] = T.lugar(); T.ir(x, z); });
    await j.passo(0.3);
    await j.page.click('#relogio');
    await j.passo(0.1);
    deve(await j.titulo() === 'Mochila', 'o relógio não abriu a mochila');
    const s = await j.js(() => ({ blocos: document.querySelectorAll('#corpo .bloco').length, cheios: document.querySelectorAll('#corpo [data-item]').length }));
    deve(s.blocos >= 24 && s.cheios === 4, `grade com ${s.blocos} blocos, ${s.cheios} com item`);
    await j.foto('02-mochila');
    await j.page.click('#corpo [data-item=fruit]');
    await j.passo(0.1);
    await j.botao('Comer');
    deve(await j.js(() => __jogo.state.inv.fruit) === 2, 'comer não gastou 1 maçã');
    deve(await j.js(() => __jogo.systems.buff('correr')), 'maçã não deu o efeito de correr');
    await j.passo(2.5);
    await j.livre('depois de comer');
    await j.page.keyboard.press('KeyI');
    await j.passo(0.1);
    await j.page.dblclick('#corpo [data-item=fruit]');
    deve(await j.js(() => __jogo.state.inv.fruit) === 1, 'duplo clique não usou a maçã');
    await j.passo(2.5);
    // semente: vai para a mão e é plantada
    await j.page.keyboard.press('KeyI');
    await j.passo(0.1);
    await j.page.click('#corpo [data-item=seed_red]');
    await j.passo(0.1);
    await j.botao('Segurar');
    deve(await j.js(() => __jogo.state.hold) === 'seed_red', 'a semente não foi para a mão');
    await j.js(() => { const [x, z] = T.lugar((a, b) => __jogo.world.kind(a, b + 1) === 0); T.ir(x, z, 0); });
    await j.passo(0.2);
    await j.foto('02-semente-na-mao');
    await j.page.keyboard.press('Space');
    await j.passo(1.5);
    deve(await j.js(() => !__jogo.state.inv.seed_red && __jogo.world.objects.some((o) => o.type === 'flower_red' && o.stage === 0)), 'a semente não foi plantada');
    deve(!(await j.js(() => __jogo.state.hold)), 'a mão devia ficar vazia quando a semente acaba');
    for (const fechar of [() => j.page.click('#fechar'), () => j.page.keyboard.press('Escape')]) {
      await j.page.keyboard.press('KeyI');
      deve(await j.titulo() === 'Mochila', 'a mochila não abriu');
      await fechar();
      await j.passo(0.1);
      deve(!(await j.titulo()), 'a mochila não fechou');
    }
    await j.livre('depois da mochila');
    return j;
  },

  async pa() {
    const j = await abrir();
    // pá e rede: as duas palmas ficam no cabo, parado, andando, correndo e em cada ação
    const maos = await j.js(async () => {
      const { player: p, state } = __jogo, { rig } = p, ruins = [];
      p.locked = true;
      for (const [tool, acoes] of [['shovel', ['dig', 'build']], ['net', ['net']]]) {
        state.tool = tool;
        rig.stop();
        await __passo(0.5);
        const cabo = rig.parts.body.children.find((o) => o.visible && o.children[0]?.name === tool);
        if (!cabo) { ruins.push(`${tool} fora das mãos`); continue; }
        const mede = (onde) => {
          p.group.updateMatrixWorld(true);
          for (const l of ['L', 'R']) {
            const v = cabo.worldToLocal(rig.parts['hand' + l].getWorldPosition(p.pos.clone())), d = Math.hypot(v.x, v.z);
            if (d > 0.02 || v.y > 0.02 || v.y < -0.3) ruins.push(`${tool} ${onde}: mão ${l} a ${d.toFixed(3)} m do cabo, altura ${v.y.toFixed(2)}`);
          }
        };
        for (const v of [0, 2.1, 3.9]) for (let i = 0; i < 60; i++) { rig.update(1 / 60, { speed: v, run: v > 3 }); if (i > 20) mede(`a ${v} m/s`); }
        for (const a of acoes) { rig.play(a); for (let i = 0; i < 45; i++) { rig.update(1 / 60, {}); if (i > 14) mede(a); } }
      }
      state.tool = 'hand';
      p.locked = false;
      await __passo(0.3);
      return ruins;
    });
    deve(maos.length === 0, `mãos fora do cabo (${maos.length}): ${maos.slice(0, 4).join('; ')}`);
    const alvo = await j.js(() => { const [x, z] = T.lugar((a, b) => __jogo.world.kind(a, b + 1) === 0); T.ir(x, z, 0); return [x, z + 1]; });
    const celula = () => j.js(([x, z]) => [__jogo.world.h(x, z), __jogo.world.kind(x, z)], alvo);
    const usar = async () => { await j.page.keyboard.press('Escape'); await j.passo(0.2); await j.page.keyboard.press('Space'); await j.passo(1); };
    const abrirPa = async () => { await j.page.keyboard.press('KeyI'); await j.passo(0.1); };
    await abrirPa();
    deve(await j.page.locator('[data-tool]:visible').count() === 6, 'a mochila devia ter 6 ferramentas');
    deve(await j.page.locator('[data-shovel]:visible').count() === 0, 'os modos da pá aparecem sem a pá');
    await j.foto('03-ferramentas');
    await j.page.click('[data-tool=shovel]');
    await j.passo(0.2);
    deve(await j.js(() => __jogo.state.tool) === 'shovel' && await j.page.locator('[data-shovel]:visible').count() === 3, 'a pá devia abrir 3 modos');
    await usar();
    deve((await celula())[0] === 2, `Subir deixou o nível ${(await celula())[0]}`);
    await abrirPa();
    await j.page.click('[data-shovel=lower]');
    await usar();
    deve((await celula())[0] === 1, `Abaixar deixou o nível ${(await celula())[0]}`);
    await abrirPa();
    await j.page.click('[data-shovel=floor]');
    await j.passo(0.2);
    deve(await j.page.locator('[data-floor]').count() === 20, 'deviam aparecer 20 pisos');
    await j.foto('03-pisos');
    for (const [nome, k] of [['Pedra', 7], ['Mosaico', 14], ['Areia rosa', 19], ['Deque de madeira', 9]]) {
      if (!(await j.titulo())) await abrirPa();
      await j.page.click(`[data-floor="${k}"]`);
      await j.passo(0.2);
      await usar();
      deve((await celula())[1] === k, `piso ${nome} deu ${(await celula())[1]}`);
    }
    await j.page.keyboard.press('Digit1');
    await j.passo(0.2);
    deve(await j.js(() => __jogo.state.tool) === 'hand', 'a tecla 1 não esvaziou a mão');
    await j.recarregar();
    deve((await celula())[1] === 9, 'o piso não voltou depois de recarregar');
    return j;
  },

  async rede() {
    const j = await abrir();
    await j.js(() => { __jogo.state.inv = {}; });
    await j.page.keyboard.press('Digit4');
    let pego = null, abriu = false;
    for (let i = 0; i < 12 && !pego; i++) {
      await j.js((n) => {
        const { critters, world: w, state } = __jogo;
        state.buff.calma = 180;
        // criatura com chão livre logo ao norte
        const boas = critters.list.map((c) => ({ c, x: T.cel(c.pos.x), z: T.cel(c.pos.z) - 1 })).filter(({ x, z }) => w.h(x, z) > 0 && !w.blocked(x, z));
        const { c, x, z } = boas[n % boas.length];
        T.ir(x, z, Math.atan2(c.pos.x - T.X(x), c.pos.z - T.X(z)));
      }, i);
      await j.passo(0.4);
      await j.js(() => { // alinha com a criatura, que pode ter andado
        const { critters, player: p } = __jogo;
        const c = [...critters.list].sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z))[0];
        p.rot = Math.atan2(c.pos.x - p.pos.x, c.pos.z - p.pos.z);
      });
      await j.page.keyboard.press('Space');
      for (let k = 0; k < 14; k++) {
        await j.passo(0.1);
        const b = await j.js(() => ({ busy: __jogo.bag.busy, bag: __jogo.bag.busy, id: Object.keys(__jogo.state.inv)[0] }));
        pego = b.id ?? pego;
        if (b.bag && !abriu) { await j.passo(0.3); abriu = await j.js(() => { let f; __jogo.player.group.traverse((o) => { if (o.name === 'flap') f = o; }); return f.rotation.x > 1; }); await j.foto('04-bolsa'); }
      }
      if (!pego) await j.passo(0.6);
    }
    deve(pego, 'não pegou nenhum bicho em 12 golpes');
    deve(pego.startsWith('bicho_'), `pegou ${pego}`);
    deve(await j.js((id) => __jogo.state.album[id] === 1 && __jogo.systems.album().some((a) => a.id === id), pego), `${pego} não entrou no álbum`);
    deve(abriu, 'a animação da bolsa não aconteceu');
    deve(await j.ate((c) => !c.bag.busy && !c.player.busy, 3) >= 0, 'a bolsa não termina');
    await j.livre('depois da bolsa');
    // soltar pela mochila
    await j.page.keyboard.press('Digit1');
    await j.js(() => { const [x, z] = T.lugar(); T.ir(x, z); });
    await j.passo(0.3);
    await j.page.keyboard.press('KeyB');
    await j.botao('Bichos');
    await j.foto('04-colecao');
    await j.page.keyboard.press('Escape');
    await j.passo(0.2);
    return j;
  },

  async bichos() {
    const j = await abrir();
    const r = await j.js(async (modelos) => {
      const c = __jogo, faltam = [], ruins = [];
      for (const hora of [12, 23]) {
        c.state.minutes = hora * 60;
        await __passo(8);
        for (const m of modelos) {
          if (c.state.album[`bicho_${m}`]) continue;
          const acha = () => c.critters.list.find((o) => o.model === m && !o.saindo);
          let alvo = acha();
          if (!alvo) continue;
          let pego = null;
          for (let i = 0; i < 50 && !pego; i++) {
            alvo = acha() ?? alvo; // pode ter ido embora, ou passar alto por cima das árvores: espera descer
            c.player.teleport(alvo.pos.x, alvo.pos.z, 0); // só para o jogo mostrar o bicho
            c.state.buff.calma = 180;
            await __passo(0.6);
            pego = c.critters.catchAt(alvo.pos.x, alvo.pos.z, 0.5);
          }
          if (!pego) { ruins.push(`${m}: catchAt não pegou`); continue; }
          if (!c.systems.addCatch(`bicho_${pego.model}`)) ruins.push(`${pego.model}: addCatch recusou`);
        }
      }
      for (const m of modelos) if (!c.state.album[`bicho_${m}`]) faltam.push(m);
      const [x, z] = T.lugar();
      c.player.teleport(T.X(x), T.X(z), 0);
      for (const m of ['borboleta', 'caracol', 'sapo']) if (!c.critters.release(m, T.X(x), T.X(z + 1))) ruins.push(`${m}: release recusou`);
      await __passo(1);
      return { faltam, ruins, total: c.critters.list.length };
    }, BICHOS);
    deve(!r.faltam.length, `nunca apareceram: ${r.faltam} (${r.ruins})`);
    deve(!r.ruins.length, r.ruins.join('; '));
    return j;
  },

  async pescar() {
    const j = await abrir();
    await j.js(() => { __jogo.state.inv = { isca: 3 }; });
    await j.page.keyboard.press('Digit5');
    for (const lago of [false, true]) {
      const nome = lago ? 'lago' : 'mar';
      const onde = await j.js((l) => { const m = T.margem(l); if (m) T.ir(...m); return m; }, lago);
      deve(onde, `sem margem para pescar no ${nome}`);
      let peixe = null;
      for (let i = 0; i < 5 && !peixe; i++) {
        await j.js(() => { T.sons.length = 0; T.antes = JSON.stringify(__jogo.state.album); });
        await j.passo(0.3);
        await j.page.keyboard.press('Space');
        await j.passo(0.2);
        deve(await j.js(() => __jogo.fishing.active), `não arremessou no ${nome} em ${onde}`);
        const iscas = await j.js(() => __jogo.state.inv.isca ?? 0);
        await j.passo(1.2);
        deve(await j.js(() => __jogo.state.inv.isca ?? 0) === Math.max(0, iscas - 1), 'o arremesso devia gastar 1 isca');
        if (await j.ate(() => T.sons.includes('bite'), 14, 0.1) < 0) continue;
        if (!i) await j.foto(`05-mordida-${nome}`);
        await j.page.keyboard.press(i % 2 ? 'KeyE' : 'Space');
        await j.passo(1.2);
        if (!i) await j.foto(`05-peixe-${nome}`);
        deve(await j.ate((c) => !c.fishing.active && !c.bag.busy && !c.player.busy, 8) >= 0, `a pescaria no ${nome} não termina`);
        peixe = await j.js(() => { const a = JSON.parse(T.antes), b = __jogo.state.album; return Object.keys(__jogo.state.inv).find((k) => k === 'boot' || (k.startsWith('fish_') && b[k] !== a[k])) ?? null; });
        if (peixe === 'boot') { await j.js(() => { delete __jogo.state.inv.boot; }); peixe = null; }
      }
      deve(peixe, `nenhum peixe no ${nome} em 5 tentativas`);
    }
    // andar cancela
    await j.passo(0.5);
    await j.page.keyboard.press('Space');
    await j.passo(1.6);
    await j.livre('pescando (andar devia cancelar)');
    deve(!(await j.js(() => __jogo.fishing.active)), 'andar não cancelou a pescaria');
    return j;
  },

  async lojas() {
    const j = await abrir();
    await j.js(() => { __jogo.state.minutes = 600; });
    const lista = await j.js(() => {
      const w = __jogo.world, caixa = w.objects.find((o) => o.type === 'sellbox');
      return [...w.buildings.filter((b) => b.def.acao === 'loja').map((b) => [b.def.loja, b.door.cx, b.door.cz, __jogo.rooms.has(b.obj.type) && b.obj.type]), ['lojinha', caixa.cx, caixa.cz + 1]];
    });
    deve(lista.length === 6, `${lista.length} lojas no mapa`);
    const ruins = [];
    // prêmio de objetivo também dá moedas: contamos pelos eventos da loja
    await j.js(() => { T.loja = []; for (const e of ['buy', 'sell']) __jogo.events.on(e, (d) => T.loja.push(`${e} ${d.qtd}`)); });
    for (const [id, cx, cz, sala] of lista) {
      try {
        await j.js(([x, z]) => { __jogo.state.coins = 1000; T.loja.length = 0; T.ir(x, z, Math.PI); }, [cx, cz]);
        if (sala) { await j.entrar(sala); await j.foto(`06-sala-${id}`); }
        const dica = await j.agir();
        if (sala) deve(dica.startsWith('Conversar com'), `ninguém atende (dica: "${dica}")`);
        if (await j.vis('#conversa')) await j.conversar(/Ver a loja/);
        await j.passo(0.2);
        deve(await j.titulo(), `E em ${cx},${cz} não abriu nada (dica: "${dica}")`);
        await j.foto(`06-loja-${id}`);
        await j.botao('Comprar', '#corpo .detalhe');
        deve(await j.js(() => T.loja.join()) === 'buy 1', 'a compra não aconteceu');
        await j.botao('Vender', '#corpo .abas');
        await j.botao('Vender 1', '#corpo .detalhe');
        deve(await j.js(() => T.loja.join()) === 'buy 1,sell 1', 'a venda não aconteceu');
      } catch (e) { ruins.push(`${id}: ${e.message.split('\n')[0]}`); }
      await j.page.keyboard.press('Escape');
      await j.passo(0.3);
      if (sala) await j.sair();
    }
    deve(!ruins.length, ruins.join('; '));
    await j.livre('depois das lojas');
    return j;
  },

  async prefeitura() {
    const j = await abrir();
    await j.js(() => {
      const c = __jogo;
      for (const id of ['fish_sardinha', 'fish_tilapia', 'bicho_sapo', 'bicho_pato']) c.systems.addCatch(id);
      c.state.minutes = 600;
    });
    await j.passo(1);
    await j.entrar('townhall');
    const dica = await j.agir();
    deve(dica === 'Conversar com Prefeito Barnabé', `o prefeito não está na mesa (dica: "${dica}")`);
    if (await j.vis('#conversa')) await j.conversar(/coleção/);
    await j.passo(0.2);
    deve(await j.titulo() === 'Coleção', `abriu "${await j.titulo()}"`);
    await j.botao('Prêmios');
    await j.foto('07-premios');
    const moedas = await j.js(() => __jogo.state.coins);
    await j.botao('Receber');
    deve(await j.js((m) => __jogo.state.coins > m && Object.keys(__jogo.state.prizes).length === 1, moedas), 'o prêmio de 3 espécies não veio');
    await j.page.keyboard.press('Escape');
    await j.passo(0.2);
    return j;
  },

  /** Locomoção: velocidade certa, pé no chão sem patinar, anda para onde olha, meia-volta e parada curtas. */
  async andar() {
    const j = await abrir();
    const r = await j.js(async () => {
      const c = __jogo, w = c.world, p = c.player, dt = 1 / 30, V = p.pos.constructor, o = {};
      c.state.minutes = 660;
      c.npcs.update = () => {};
      for (const n of c.npcs.list) n.pos.set(-99, 0, -99);
      let best = [0];
      for (let z = 1; z < 47; z++) for (let x = 1, n = 0; x < 47; x++) {
        const ok = [-1, 0, 1].every((d) => w.h(x, z + d) === w.h(x, z) && w.h(x, z) > 0 && !w.blocked(x, z + d)) && (n === 0 || w.h(x, z) === w.h(x - 1, z));
        n = ok ? n + 1 : 0;
        if (n > best[0]) best = [n, x - n + 1, z];
      }
      const X = T.X(best[1]) + 0.5, Z = T.X(best[2]), v = new V();
      const pe = (nome) => {
        const l = p.rig.parts[nome], g = l.geometry.attributes.position;
        p.group.updateMatrixWorld(true);
        let y = 9, qual = 0;
        const xs = []; // a perna dobra na malha: o deslize é o do ponto da sola que toca o chão
        for (let i = 0; i < g.count; i++) {
          v.fromBufferAttribute(g, i).applyMatrix4(l.matrixWorld);
          xs.push(v.x);
          if (v.y < y) { y = v.y; qual = i; }
        }
        return [y - p.pos.y, xs, qual];
      };
      const passo = async () => { const x = p.pos.x, z = p.pos.z; await __passo(dt); return [(p.pos.x - x) / dt, (p.pos.z - z) / dt]; };
      for (const [nome, fx, ate] of [['anda', 0.91, 50], ['corre', 1, 70]]) {
        p.teleport(X, Z, Math.PI / 2);
        await __passo(0.4);
        let antes = null, soma = 0, n = 0, min = 9, max = -9, vel = 0;
        for (let i = 0; i < ate; i++) {
          c.touch.x = fx;
          vel = (await passo())[0];
          if (i < 15) continue;
          const L = pe('legL'), R = pe('legR'), k = L[0] < R[0] ? 'L' : 'R', [y, xs, qual] = k === 'L' ? L : R;
          min = Math.min(min, y); max = Math.max(max, y);
          if (antes?.[0] === k && y < 0.015) { soma += Math.abs(xs[qual] - antes[1][qual]) / dt; n++; }
          antes = [k, xs];
        }
        o[nome] = { vel, desliza: soma / n / vel, min, max };
        c.touch.x = 0;
        let q = 0;
        while (q < 30 && Math.hypot(...await passo()) > 0.02) q++;
        o[nome].para = q * dt;
      }
      // meia-volta correndo: nunca anda de lado
      p.teleport(X + 1, Z, Math.PI / 2);
      for (let i = 0; i < 25; i++) { c.touch.x = 1; await passo(); }
      let volta = -1, torto = 0;
      for (let i = 0; i < 40; i++) {
        c.touch.x = -1;
        const r0 = p.rot, [vx, vz] = await passo(), s = Math.hypot(vx, vz);
        if (s > 0.4) torto = Math.max(torto, Math.min(...[r0, p.rot, (r0 + p.rot) / 2].map((a) => Math.acos(Math.min(1, (vx * Math.sin(a) + vz * Math.cos(a)) / s)))));
        if (volta < 0 && vx < -3.3) volta = i * dt;
      }
      c.touch.x = 0;
      return { ...o, volta, torto };
    });
    if (process.env.VER) console.log(JSON.stringify(r));
    for (const [nome, vel] of [['anda', 1.91], ['corre', 3.9]]) {
      const m = r[nome];
      deve(Math.abs(m.vel - vel) < 0.15, `${nome} a ${m.vel}`);
      deve(m.desliza < 0.25, `${nome}: o pé de apoio desliza ${Math.round(m.desliza * 100)}%`);
      deve(m.min > -0.03 && m.max < 0.09, `${nome}: sola entre ${m.min} e ${m.max}`);
      deve(m.para < 0.5, `${nome}: leva ${m.para} s para parar`);
    }
    deve(r.volta > 0 && r.volta < 0.9, `meia-volta em ${r.volta} s`);
    deve(r.torto < 0.35, `andou de lado: ${r.torto} rad`);
    return j;
  },

  async conversas() {
    const j = await abrir();
    await j.js(() => { __jogo.state.minutes = 600; });
    const ruins = [];
    for (const id of NPCS) {
      try {
        let perto = await j.js(async (npc) => {
          const c = __jogo, n = c.npcs.list.find((o) => o.id === npc);
          if (!n) return 'não existe';
          if (n.sala) return `sala ${n.sala}`;
          for (let i = 0; i < 12; i++) {
            const cx = T.cel(n.pos.x), cz = T.cel(n.pos.z), w = c.world;
            const v = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]].map(([x, z]) => [cx + x, cz + z]).filter(([x, z]) => w.canStep(cx, cz, x, z) && !w.blocked(x, z)).find((_, k, l) => k === i % l.length);
            if (!v) return `sem célula livre ao lado de ${cx},${cz}`;
            T.ir(v[0], v[1], Math.atan2(n.pos.x - T.X(v[0]), n.pos.z - T.X(v[1])));
            await __passo(0.2);
            if (document.getElementById('dicaTexto').textContent === `Conversar com ${n.data.nome}`) return '';
          }
          return `dica: "${document.getElementById('dicaTexto').textContent}"`;
        }, id);
        const sala = perto.startsWith('sala ') && perto.slice(5);
        if (sala) { await j.entrar(sala); perto = ''; }
        deve(!perto, perto);
        deve(await j.js((n) => __jogo.npcs.list.find((o) => o.id === n).rig.group.visible, id), 'está invisível de perto');
        await j.page.keyboard.press('KeyE');
        await j.passo(0.5);
        deve(await j.vis('#conversa'), 'a conversa não abriu');
        await j.foto(`08-${id}`);
        await j.conversar(/^Conversar$/);
        await j.passo(0.2);
        const s = await j.js((n) => ({ dia: __jogo.state.talkedDay[n], amizade: __jogo.state.friendship[n], preso: __jogo.player.locked }), id);
        deve(s.dia === 1 && s.amizade > 0 && !s.preso, `depois da conversa: ${JSON.stringify(s)}`);
        if (sala) await j.sair();
      } catch (e) {
        ruins.push(`${id}: ${e.message.split('\n')[0]}`);
        await j.conversar(/./).catch(() => {});
        if (await j.titulo()) await j.page.keyboard.press('Escape'); // sem janela aberta, Esc abriria uma
        await j.passo(0.2);
        if (await j.js(() => __jogo.mode === 'dentro')) await j.sair();
      }
    }
    // presente para o último vizinho
    await j.js(() => { __jogo.state.inv.bouquet = 1; });
    const antes = await j.js(() => __jogo.state.friendship.pinguim);
    await j.js(() => __jogo.interact.useItem('bouquet'));
    await j.passo(0.3);
    await j.conversar(/./);
    deve(await j.js((a) => !__jogo.state.inv.bouquet && __jogo.state.friendship.pinguim > a, antes), 'o buquê não virou presente');
    deve(!ruins.length, ruins.join('; '));
    return j;
  },

  async casa() {
    const j = await abrir();
    const entrar = async () => {
      await j.js(() => { const { door } = __jogo.world.house; T.ir(door.cx, door.cz, Math.PI); });
      const dica = await j.agir();
      deve(await j.ate((c) => c.mode === 'dentro' && !c.switching && !c.ui.isOpen, 4) >= 0, `não entrou em casa (dica: "${dica}")`);
      await j.passo(0.5);
    };
    const tela = (id) => j.js((n) => { // ponto da tela no meio do móvel
      const { interior: r, camera: c } = __jogo, it = r.interactables.find((o) => o.id === n);
      const v = c.position.clone().set(it.x, 0.35, it.z);
      return v.project(c), [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
    }, id);
    await entrar();
    deve(await j.vis('#btEditar'), 'dentro de casa: falta "Editar casa"');
    await j.foto('09-casa');
    const inicial = await j.js(() => JSON.stringify(__jogo.interior.colliders));
    await j.page.click('#btEditar');
    await j.passo(0.8);
    deve(await j.vis('#editor') && await j.js(() => __jogo.interior.edit.active && __jogo.ui.isOpen), 'a edição não abriu');
    // cama pelas setas da tela e do teclado
    await j.js(() => __jogo.interior.edit.pick('bed'));
    await j.passo(0.1);
    for (let i = 0; i < 6; i++) await j.page.click('#editor [data-seta="0,-1"]');
    await j.page.keyboard.press('ArrowUp');
    await j.passo(0.2);
    const cama = await j.js(() => __jogo.state.room.bed);
    deve(cama && cama.z < 1.6,
      `a cama não subiu: ${JSON.stringify(cama)}`);
    await j.foto('09-editando');
    // arrastar um móvel com o mouse
    const [ax, ay] = await j.js(() => {
      const c = __jogo.camera, s = __jogo.interior.edit;
      s.pick(null);
      const v = c.position.clone().set(2.68, 0.3, 2.15).project(c); // vaso do canto
      return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
    });
    await j.page.mouse.move(ax, ay);
    await j.page.mouse.down();
    const pegou = await j.js(() => __jogo.interior.edit.selected);
    await j.page.mouse.move(ax - 40, ay, { steps: 4 });
    await j.page.mouse.move(ax - 110, ay, { steps: 6 });
    await j.page.mouse.up();
    await j.passo(0.2);
    deve(pegou, `clicar em ${Math.round(ax)},${Math.round(ay)} não selecionou o vaso`);
    deve(await j.js((id) => !!__jogo.state.room[id], pegou), `arrastar ${pegou} não mudou nada`);
    await j.page.click('#btPronto');
    await j.passo(0.5);
    deve(!(await j.vis('#editor')) && !(await j.js(() => __jogo.interior.edit.active)), 'Pronto não fechou a edição');
    await j.livre('depois de editar');
    const sala = await j.js(() => JSON.stringify(__jogo.interior.colliders));
    // sair, recarregar e conferir
    await j.js(() => { const { exit } = __jogo.interior; __jogo.player.teleport(exit.x, exit.z, 0); });
    await j.agir();
    deve(await j.ate((c) => c.mode === 'fora' && !c.switching && !c.ui.isOpen, 4) >= 0, 'não saiu de casa');
    await j.livre('depois de sair');
    await j.recarregar();
    deve(await j.js(() => JSON.stringify(__jogo.interior.colliders)) === sala && sala !== inicial, 'a arrumação não voltou depois de recarregar');
    await entrar();
    await j.foto('09-recarregada');
    // dormir na cama nova
    await j.js(() => { const p = __jogo.interior.interactables.find((o) => o.id === 'bed'); __jogo.player.teleport(p.x, p.z, 0); });
    await j.passo(0.2);
    await j.page.keyboard.press('KeyE');
    await j.page.waitForTimeout(1100); // a soneca usa o relógio de verdade
    await j.passo(1.5);
    deve(await j.js(() => __jogo.state.day) === 2, 'dormir não virou o dia');
    await j.livre('depois de dormir');
    // restaurar
    await j.page.click('#btEditar');
    await j.passo(0.5);
    await j.page.click('#btRestaurar');
    await j.passo(0.2);
    deve(await j.js(() => JSON.stringify(__jogo.interior.colliders)) === inicial, 'Restaurar não voltou à sala original');
    await j.page.keyboard.press('Escape');
    await j.passo(0.3);
    deve(!(await j.js(() => __jogo.interior.edit.active)), 'Esc não terminou a edição');
    return j;
  },

  /** Os 6 visuais guardados, e cada espécie andando e usando cada ferramenta. */
  async visual() {
    const j = await abrir({ url: '&ilha=historia' }), c = criador(j), ruins = [];
    const abre = async () => { await j.js(() => { __jogo.ui.wardrobe(); }); await j.passo(0.1); deve(await j.vis('#criador'), 'a tela do personagem não abriu'); };
    const bichos = ['cachorro', 'gato', 'coelho', 'raposa', 'urso', 'ovelha'], feitos = [];
    for (let i = 0; i < 6; i++) { // cada volta: veste uma espécie, guarda numa vaga
      await abre();
      await c.aba('especie');
      await j.page.click(`#criador [data-f="/${bichos[i]}"]`);
      await c.aba('guardados');
      deve(await j.page.locator('#criador .cr-vagas > div').count() === 6, 'não são 6 vagas');
      await j.page.click(`#criador [data-f="guarda${i}"]`);
      await j.page.keyboard.press('Escape');
      await j.passo(0.2);
      feitos.push(await j.js(() => JSON.stringify(__jogo.state.look)));
    }
    await j.recarregar();
    for (const i of [0, 3, 5]) {
      await abre();
      await c.aba('guardados');
      await c.passo(0.5);
      if (!i) await j.foto('11-guardados');
      await j.page.click(`#criador [data-f="usa${i}"]`);
      await j.page.keyboard.press('Escape');
      await j.passo(0.2);
      if (await j.js(() => JSON.stringify(__jogo.state.look)) !== feitos[i]) ruins.push(`a vaga ${i + 1} voltou diferente`);
    }
    // lista de visuais estragada não derruba a tela
    await j.js(() => localStorage.setItem('ilha-visuais', '[1,{"hair":"x"},null,"oi"'));
    await abre();
    await c.aba('guardados');
    await j.page.keyboard.press('Escape');
    await j.passo(0.2);
    await j.js(() => { const h = __jogo.historia; for (const f of ['shovel', 'can', 'net', 'rod', 'hoe', 'axe', 'pick']) h.ganha(f); const [x, z] = T.lugar(); T.ir(x, z, 0); });
    await abre();
    await c.aba('especie');
    const especies = await j.js(() => [...document.querySelectorAll('#criador .cr-lista section:first-child .cr-item')].map((b) => b.dataset.f.slice(1)));
    deve(especies.length === 15, `${especies.length} espécies`);
    await j.page.keyboard.press('Escape');
    for (const id of especies) {
      await abre();
      await j.page.click(`#criador [data-f="/${id}"]`);
      await j.page.keyboard.press('Escape');
      const r = await j.js(async () => {
        const { player: p, state } = __jogo, ruim = [], acoes = { hand: 'pickup', shovel: 'dig', can: 'water', net: 'net', hoe: 'hoe', axe: 'axe', pick: 'pick', rod: null };
        for (const [f, acao] of Object.entries(acoes)) {
          state.tool = f; state.hold = null;
          await __passo(0.3);
          if (acao) { p.act(acao); await __passo(0.4); }
          p.group.updateMatrixWorld(true);
          p.group.traverse((o) => { if (!o.matrixWorld.elements.every(Number.isFinite)) ruim.push(`${f}: ${o.name} com posição inválida`); });
          await __passo(1.6);
          if (p.busy) ruim.push(`${f}: a ação não acaba`);
        }
        state.tool = 'axe';
        await __passo(0.3);
        return ruim;
      });
      ruins.push(...r.map((t) => `${id}, ${t}`));
      await j.foto(`11-${id}`);
    }
    deve(!ruins.length, ruins.slice(0, 8).join('; '));
    await j.livre('depois de trocar de espécie');
    return j;
  },

  async guardaroupa() {
    const j = await abrir();
    await j.js(() => { __jogo.enterHouse(); }); // sem esperar: só anda com __passo
    deve(await j.ate((c) => c.mode === 'dentro' && !c.switching && !c.ui.isOpen, 4) >= 0, 'não entrou em casa');
    await j.js(() => { const p = __jogo.interior.interactables.find((o) => o.id === 'wardrobe'); __jogo.player.teleport(p.x, p.z, Math.PI); });
    await j.agir();
    const c = criador(j);
    deve(await j.vis('#criador'), 'o guarda-roupa não abriu');
    const estilos = [['rosto', 'eyes', 8], ['hair', 'hair', 24], ['top', 'top', 20], ['bottom', 'bottom', 15], ['sapato', 'sapato', 8], ['chapeu', 'chapeu', 22], ['oculos', 'oculos', 11], ['costas', 'costas', 7], ['pescoco', 'pescoco', 7]];
    const ruins = [];
    const abas = await j.page.locator('#criador .cr-abas button').allTextContents();
    deve(abas.length === 12, `abas: ${abas}`);
    for (const [aba, slot, n] of estilos) {
      await c.aba(aba);
      const botoes = j.page.locator('#criador .cr-lista section').first().locator('.cr-item');
      if (await botoes.count() < n) ruins.push(`${slot}: ${await botoes.count()} estilos, esperado ${n}`);
      for (let i = 0; i < await botoes.count(); i++) {
        await botoes.nth(i).click();
        if (await botoes.nth(i).getAttribute('aria-pressed') !== 'true') ruins.push(`${slot}: o botão ${i} não escolhe`);
      }
      await botoes.nth(Math.min(3, n - 1)).click();
      await c.passo(0.3);
      if (['rosto', 'hair', 'chapeu'].includes(aba)) await j.foto(`10-${aba}`);
      const cor = j.page.locator('#criador .cr-cores .cr-cor').nth(3);
      if (await cor.count()) await cor.click();
    }
    // desfazer, refazer e Esc
    await c.aba('hair');
    const escolhido = () => j.js(() => document.querySelector('#criador .cr-item.ativo')?.dataset.f);
    await j.page.click('#criador [data-f="/coque"]');
    await j.page.click('#criador [data-f="/longo"]');
    await j.page.keyboard.press('Control+KeyZ');
    deve(await escolhido() === '/coque', `Ctrl+Z deixou ${await escolhido()}`);
    await j.page.keyboard.press('Control+KeyY');
    deve(await escolhido() === '/longo', `Ctrl+Y deixou ${await escolhido()}`);
    deve(!ruins.length, ruins.join('; '));
    await c.passo(0.3);
    await j.foto('10-visual');
    await j.page.keyboard.press('Escape');
    await j.passo(0.3);
    deve(!(await j.vis('#criador')), 'Esc não fechou o guarda-roupa');
    const look = await j.js(() => JSON.stringify(__jogo.state.look));
    deve(await j.js(() => __jogo.state.look.hair) === 'longo', 'o visual escolhido não ficou');
    await j.livre('depois do guarda-roupa');
    await j.recarregar();
    deve(await j.js(() => JSON.stringify(__jogo.state.look)) === look, 'o visual não voltou depois de recarregar');
    return j;
  },

  async migracao() {
    const velho = saveAntigo(), texto = JSON.stringify(velho);
    const j = await abrir({ antes: { [KEY1]: texto } });
    const s = await j.js(() => ({ ...__jogo.state, world: null, chao: __jogo.world.h(...__jogo.player.cell()) }));
    deve(s.coins === velho.coins && s.day === velho.day && s.inv.fruit === 3 && s.friendship.coelho === 40, `não migrou: ${JSON.stringify({ c: s.coins, d: s.day, i: s.inv })}`);
    deve(s.look.hair === 'coque' && s.look.eyes, `visual: ${JSON.stringify(s.look)}`);
    deve(s.chao > 0, 'jogador na água depois de migrar');
    await j.foto('11-migrado');
    await j.livre('depois de migrar');
    await j.recarregar();
    const chaves = await j.js(([a, b]) => [localStorage.getItem(a), !!localStorage.getItem(b)], [KEY1, KEY2]);
    deve(chaves[0] === texto && chaves[1], 'o save antigo mudou ou o novo não foi gravado');
    deve(await j.js(() => __jogo.state.coins) === velho.coins, 'moedas diferentes na segunda carga');
    return j;
  },

  desempenho: () => medir(false),
  desempenho_longe: () => medir(true),
  desempenho_90: () => medir(true, 90),
  desempenho_180: () => medir(true, 180),
  desempenho_270: () => medir(true, 270),

  celular: () => telas({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, '13-celular'),
  celular_deitado: () => telas({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, '14-deitado'),
  computador: () => telas({ viewport: { width: 1280, height: 720 } }, '15-computador'),
  tablet: () => telas({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, '16-tablet'),
  celular_pequeno: () => telas({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, '17-pequeno'),

  /** Regras da luta: o robô joga pelas teclas (tests/robo-deserto.js). */
  async combate() {
    const j = await abrir();
    const r = await j.js((src) => new Function('c', 'passo', `return (async () => {${src}\n})()`)(__jogo, __passo), fs.readFileSync(path.join(__dirname, 'robo-deserto.js'), 'utf8'));
    const ruins = r.split('\n').filter((l) => l.startsWith('FALHA'));
    deve(!ruins.length && r.endsWith('TUDO CERTO'), ruins.join('; ') || r.slice(-200));
    j.nota = `${r.split('\n').length - 1} regras`;
    return j;
  },

  /** Do portal da vila ao presente, e do presente à praça enfeitada, com o jogo recarregado no fim. */
  async portal() {
    const j = await abrir({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    deve(!(await j.vis('#coracoes')) && !(await j.vis('#btDefender')), 'corações ou Defender aparecem na vila');
    await j.js(() => { const { door } = __jogo.world.building('portal'); __jogo.state.minutes = 600; T.ir(door.cx, door.cz, Math.PI); });
    await j.passo(0.5);
    await j.foto('20-portal-vila');
    const dica = await j.js(() => document.getElementById('dicaTexto').textContent);
    await j.page.locator('#btAgir').tap();
    deve(await j.ate((c) => c.mode === 'dentro' && !c.switching, 4) >= 0, `o portal não abriu (dica: "${dica}")`);
    await j.passo(1);
    for (const id of ['#coracoes', '#btUsar', '#btDefender']) deve(await j.vis(id), `${id} não aparece no deserto`);
    const tela = await j.js(() => T.conferirTela(['#relogio', '#coracoes', '#btUsar', '#btAgir', '#btDefender']));
    deve(!tela.length, tela.join('; '));
    await j.foto('21-deserto');
    // presente do Espinhudo
    const antes = await j.js(() => __jogo.state.inv.flor_cacto || 0);
    await j.js(async () => {
      const c = __jogo, m = c.combate.monstros.lista.find((o) => o.tipo === 'mob_cacto' && o.estado !== 'fora'); // a cada visita, até 2 bichinhos ficam de fora
      const sorteio = Math.random;
      Math.random = () => 0.1; // o presente é sorteado: aqui ele vem
      for (let i = 0; i < 40 && m.estado !== 'tchau' && m.estado !== 'fora'; i++) {
        c.player.teleport(m.x, m.z + 0.9, Math.PI); c.combate.atacar(); await __passo(0.2); c.combate.soltar(); await __passo(0.3);
      }
      Math.random = sorteio;
      await __passo(1.5);
      const q = { x: m.x, z: m.z };
      for (let a = 0; a < 6.3; a += 0.5) { c.player.teleport(q.x + Math.sin(a) * 0.7, q.z + Math.cos(a) * 0.7, 0); await __passo(0.25); }
    });
    const flores = await j.js(() => __jogo.state.inv.flor_cacto || 0);
    deve(flores > antes, 'o Espinhudo não deu a flor');
    // volta e entrega ao prefeito
    await j.js(() => { const { exit } = __jogo.interior; __jogo.player.teleport(exit.x, exit.z, 0); });
    await j.agir();
    deve(await j.ate((c) => c.mode === 'fora' && !c.switching, 4) >= 0, 'não voltou à vila');
    deve(!(await j.vis('#coracoes')), 'os corações ficaram na vila');
    await j.js(() => { const c = __jogo; c.state.inv.flor_cacto = 3; c.shop.sellAll?.(); c.state.minutes = 600; });
    deve(await j.js(() => __jogo.state.inv.flor_cacto) === 3, '"vender tudo" levou as flores do prefeito');
    await j.passo(1);
    await j.entrar('townhall');
    await j.agir();
    if (await j.vis('#conversa')) await j.conversar(/Melhorar/);
    await j.passo(0.3);
    deve(await j.titulo() === 'Melhorar a vila', `abriu "${await j.titulo()}"`);
    await j.foto('22-melhorias');
    await j.botao('Entregar');
    await j.passo(0.5);
    deve(await j.js(() => __jogo.state.vila.canteiro && !__jogo.state.inv.flor_cacto), 'a entrega não valeu');
    await j.recarregar();
    deve(await j.js(() => __jogo.world.objects ? [...(__jogo.world.objects.values?.() ?? __jogo.world.objects)].filter((o) => o.type === 'vila_canteiro').length === 2 : __jogo.world.objectAt(38, 25)?.type === 'vila_canteiro'), 'os canteiros sumiram ao recarregar');
    await j.js(() => { T.ir(41, 31, Math.PI); });
    await j.passo(0.5);
    await j.foto('23-praca');
    await j.livre('na praça');
    return j;
  },

  async menu() {
    const j = await abrir({ url: '&menu' });
    const nomes = () => j.page.locator('#inicio button:visible').allTextContents();
    deve(await j.js(() => document.getElementById('ui').hidden), 'a interface do jogo aparece no menu');
    deve(!(await nomes()).some((n) => n.includes('Continuar')), 'Continuar aparece sem jogo salvo');
    const hora = await j.js(() => __jogo.state.minutes);
    await j.passo(5);
    deve(await j.js(() => __jogo.state.minutes) === hora, 'o tempo corre no menu');
    await j.foto('18-menu');
    await j.botao('Novo jogo', '#inicio');
    deve(await j.ate(() => !document.getElementById('ui').hidden, 8) >= 0, 'o jogo não começou');
    await j.js(() => { __jogo.state.coins = 77; __jogo.save.saveNow(); });
    await j.livre('depois do menu');
    await j.carregar();
    deve((await nomes()).some((n) => n.includes('Continuar') && n.includes('77')), `Continuar devia mostrar 77 moedas: ${await nomes()}`);
    await j.foto('18-menu-continuar');
    await j.botao('Continuar', '#inicio');
    deve(await j.ate(() => !document.getElementById('ui').hidden, 8) >= 0, 'Continuar não começou');
    deve(await j.js(() => __jogo.state.coins) === 77, 'Continuar perdeu as moedas');
    await j.livre('depois de continuar');
    return j;
  },

  async janela() {
    const j = await abrir();
    const teclas = { KeyI: 'Mochila', KeyB: 'Coleção', KeyN: 'Mapa', KeyO: 'Objetivos', KeyH: 'Opções' };
    for (const [t, nome] of Object.entries(teclas)) {
      await j.page.keyboard.press(t);
      await j.passo(0.1);
      deve(await j.titulo() === nome, `${t} abriu "${await j.titulo()}"`);
      await j.foto(`19-${nome}`);
      await j.page.keyboard.press('Escape');
      await j.passo(0.1);
      deve(!(await j.titulo()), `Esc não fechou ${nome}`);
    }
    await j.page.keyboard.press('Tab');
    await j.passo(0.1);
    deve(await j.titulo() === 'Opções', 'Tab não lembrou a última aba');
    await j.page.keyboard.press('KeyB');
    await j.page.click('#corpo [data-aba=itens]');
    await j.passo(0.1);
    const itens = await j.js(() => [document.querySelectorAll('#corpo .bloco').length, __jogo.systems.catalog().length]);
    deve(itens[0] >= itens[1], `o catálogo mostra ${itens[0]} de ${itens[1]} itens`);
    await j.foto('19-catalogo');
    await j.page.keyboard.press('Escape');
    await j.livre('depois da janela');
    return j;
  },

  async frutas() {
    const j = await abrir();
    const r = await j.js(async () => {
      const c = __jogo, ruins = [];
      for (const f of ['orange', 'pear', 'cherry', 'peach', 'banana']) {
        const o = c.world.objects.find((a) => a.type === 'tree' && a.fruta === f && a.stage === 2 && a.fruit);
        if (!o) { ruins.push(`sem árvore de ${f}`); continue; }
        const v = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([x, z]) => [o.cx + x, o.cz + z]).find(([x, z]) => c.world.h(x, z) === c.world.h(o.cx, o.cz) && !c.world.blocked(x, z));
        T.ir(v[0], v[1], Math.atan2(o.cx - v[0], o.cz - v[1]));
        const antes = c.state.inv[f] ?? 0;
        await __passo(0.3);
        c.interact.act();
        for (let i = 0; i < 40 && (c.state.inv[f] ?? 0) === antes; i++) await __passo(0.1);
        if (!((c.state.inv[f] ?? 0) > antes)) ruins.push(`sacudir não deu ${f}`);
        await __passo(2);
      }
      const [x, z] = T.lugar((a, b) => c.world.kind(a, b + 1) === 0);
      c.state.inv.seed_cherry = 1;
      T.ir(x, z, 0);
      c.interact.useItem('seed_cherry');
      await __passo(0.3);
      c.interact.useTool();
      await __passo(1.5);
      if (c.world.objectAt(x, z + 1)?.fruta !== 'cherry') ruins.push('a semente de cerejeira não virou cerejeira');
      return ruins;
    });
    deve(!r.length, r.join('; '));
    return j;
  },

  /** Câmera em volta do jogador: teclas, botões, botão direito e dedo; andar é sempre relativo à tela. */
  async camera() {
    const j = await abrir();
    const yaw = () => j.js(() => __jogo.cam.yaw), volta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const campo = await j.js(() => { // clareira em cruz: dá para andar 2 células para cada lado
      const w = __jogo.world;
      for (let z = 6; z < 58; z++) for (let x = 6; x < 58; x++) {
        let ok = true;
        for (let a = -2; a < 3 && ok; a++) for (let b = -2; b < 3 && ok; b++) ok = (Math.abs(a) > 1 && Math.abs(b) > 0) || (Math.abs(b) > 1 && Math.abs(a) > 0) ? ok : w.h(x + a, z + b) === w.h(x, z) && w.h(x, z) > 0 && !w.blocked(x + a, z + b);
        if (ok) return [x, z];
      }
      return null;
    });
    deve(campo, 'sem clareira no mapa');
    await j.js(([x, z]) => { __jogo.state.minutes = 660; __jogo.npcs.update = () => {}; for (const n of __jogo.npcs.list) n.pos.set(-99, 0, -99); T.ir(x, z); }, campo);
    await j.passo(0.3);
    deve(await yaw() === 0 && await j.vis('#btCamEsq') && await j.vis('#btCamDir'), 'a câmera devia começar ao sul, com os botões de girar à vista');
    // teclas: seguram e giram
    for (const [tecla, lado] of [['KeyQ', -1], ['KeyE', 1]]) {
      const a = await yaw();
      await j.page.keyboard.down(tecla);
      await j.passo(0.5);
      await j.page.keyboard.up(tecla);
      await j.passo(0.8);
      const d = volta(await yaw() - a);
      deve(d * lado > 0.6 && d * lado < 1.8, `${tecla} por meio segundo girou ${d.toFixed(2)} rad`);
    }
    // botões: 45 graus cada um
    for (const [bt, lado] of [['#btCamEsq', -1], ['#btCamDir', 1]]) {
      const a = await yaw();
      await j.page.click(bt);
      await j.passo(1.5);
      const d = volta(await yaw() - a);
      deve(Math.abs(d - lado * Math.PI / 4) < 0.02, `${bt} girou ${d.toFixed(2)} rad`);
    }
    // botão direito arrasta
    const a0 = await yaw();
    await j.page.mouse.move(600, 300);
    await j.page.mouse.down({ button: 'right' });
    await j.page.mouse.move(450, 300, { steps: 6 });
    await j.page.mouse.up({ button: 'right' });
    await j.passo(1);
    deve(Math.abs(volta(await yaw() - a0)) > 0.3, 'arrastar com o botão direito não girou a câmera');
    // andar relativo à tela, em 4 ângulos
    const ruins = [];
    for (let k = 0; k < 4; k++) {
      for (const [tecla, tx, ty] of [['KeyW', 0, 1], ['KeyD', 1, 0], ['KeyS', 0, -1], ['KeyA', -1, 0]]) {
        await j.js(([[x, z], q]) => { __jogo.cam.setYaw(q * Math.PI / 2, true); T.ir(x, z); }, [campo, k]);
        await j.passo(0.2);
        const antes = await j.js(() => T.naTela(__jogo.player.pos)), p0 = await j.js(() => [__jogo.player.pos.x, __jogo.player.pos.z]);
        await j.page.keyboard.down(tecla);
        await j.passo(0.5);
        await j.page.keyboard.up(tecla);
        const r = await j.js(([x, z]) => { // direção andada, nos eixos da tela
          const { player: p, cam } = __jogo, dx = p.pos.x - x, dz = p.pos.z - z, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
          return { lado: dx * c - dz * s, frente: -dx * s - dz * c, tela: T.naTela(p.pos) };
        }, p0);
        const anda = r.lado * tx + r.frente * ty, torto = Math.abs(r.lado * ty) + Math.abs(r.frente * tx);
        if (!(anda > 0.6 && torto < 0.15)) ruins.push(`${tecla} a ${k * 90} graus: andou ${anda.toFixed(2)} para onde devia e ${torto.toFixed(2)} de lado`);
        if (!antes.dentro || !r.tela.dentro) ruins.push(`jogador fora da tela a ${k * 90} graus`);
      }
      await j.foto(`30-camera-${k * 90}`);
    }
    deve(!ruins.length, ruins.join('; '));
    // com alguém por perto, E conversa em vez de girar
    await j.js(() => { __jogo.cam.setYaw(0, true); const { door } = __jogo.world.house; T.ir(door.cx, door.cz, Math.PI); });
    await j.passo(0.3);
    await j.page.keyboard.press('KeyE');
    deve(await j.ate((c) => c.mode === 'dentro' && !c.switching, 4) >= 0, 'E na porta devia entrar, não girar');
    await j.passo(0.3);
    deve(await yaw() === 0 && !(await j.vis('#btCamEsq')), 'dentro de casa a câmera devia ficar fixa, sem botões');
    await j.page.keyboard.down('KeyQ');
    await j.passo(0.4);
    await j.page.keyboard.up('KeyQ');
    deve(await yaw() === 0, 'a câmera girou dentro de casa');
    return j;
  },

  /** A câmera pelo dedo: um dedo na tela livre gira; o do direcional anda ao mesmo tempo. */
  async camera_toque() {
    const j = await abrir({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    await j.js(() => { __jogo.state.minutes = 660; const [x, z] = T.lugar(); T.ir(x, z); });
    await j.passo(0.3);
    const cdp = await j.contexto.newCDPSession(j.page), yaw = () => j.js(() => __jogo.cam.yaw);
    const dedos = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) });
    await dedos('touchStart', [600, 130]);
    for (let i = 1; i <= 8; i++) await dedos('touchMove', [600 - i * 15, 130]);
    await dedos('touchEnd');
    await j.passo(1);
    const a = await yaw();
    deve(Math.abs(a) > 0.2, `arrastar o dedo girou só ${a.toFixed(2)} rad`);
    const p0 = await j.js(() => [__jogo.player.pos.x, __jogo.player.pos.z]);
    // um dedo anda, o outro gira
    await dedos('touchStart', [150, 280]);
    await dedos('touchMove', [150, 320]);
    await dedos('touchStart', [150, 320], [600, 130]);
    for (let i = 1; i <= 8; i++) await dedos('touchMove', [150, 320], [600 + i * 15, 130]);
    await j.passo(0.7);
    await dedos('touchEnd');
    const r = await j.js(([x, z]) => Math.hypot(__jogo.player.pos.x - x, __jogo.player.pos.z - z), p0);
    await j.passo(0.8);
    deve(r > 0.3, `andar com o direcional enquanto gira: andou ${r.toFixed(2)} m`);
    deve(Math.abs(await yaw() - a) > 0.2, 'girar com o outro dedo enquanto anda não girou');
    deve(await j.js(() => !__jogo.touch.x && !__jogo.touch.z), 'o direcional ficou preso');
    await j.page.waitForTimeout(2500); // ver telas(): o navegador engole o toque logo depois de um arrasto
    const b = await yaw();
    await j.page.tap('#btCamDir');
    await j.passo(1.5);
    deve(Math.abs(Math.abs(Math.atan2(Math.sin(await yaw() - b), Math.cos(await yaw() - b))) - Math.PI / 4) < 0.02, 'o botão de girar não deu 45 graus no toque');
    await j.foto('30-camera-toque');
    return j;
  },

  /** Gaveta do canto: troca para cada ferramenta, e a pá e a enxada funcionam dali. */
  async ferramentas() {
    const j = await abrir();
    const alvo = await j.js(() => { __jogo.state.minutes = 660; const [x, z] = T.lugar((a, b) => __jogo.world.kind(a, b + 1) === 0); T.ir(x, z); return [x, z + 1]; });
    const celula = () => j.js(([x, z]) => [__jogo.world.h(x, z), __jogo.world.kind(x, z)], alvo);
    await j.passo(0.3);
    const ids = ['hand', 'shovel', 'can', 'net', 'rod', 'hoe'], desenhos = new Set();
    for (const [i, id] of ids.entries()) {
      await j.page.click('#btFerramentas');
      await j.passo(0.1);
      deve(await j.vis('#gaveta'), 'a gaveta não abriu');
      const achou = await j.js(() => [...document.querySelectorAll('[data-gaveta]')].map((b) => b.dataset.gaveta));
      deve(achou.join() === ids.join(), `a gaveta mostra ${achou}`);
      if (!i) {
        const ruim = await j.js(() => T.conferirTela(['#gaveta', '#btTestes', '#btCamEsq', '#btCamDir', '#relogio']));
        deve(!ruim.length, `gaveta: ${ruim.join('; ')}`);
        await j.foto('31-gaveta');
      }
      await j.page.click(`[data-gaveta=${id}]`);
      await j.passo(0.3);
      deve(await j.js(() => __jogo.state.tool) === id, `a gaveta não trocou para ${id}`);
      deve(!(await j.vis('#gaveta')), 'a gaveta devia fechar depois de escolher');
      desenhos.add(await j.js(() => document.getElementById('btFerramentas').innerHTML));
      const naMao = await j.js((n) => { let v = false; __jogo.player.group.traverse((o) => { if (o.name === n && o.visible && o.parent.visible) v = true; }); return v; }, id);
      if (id !== 'hand') deve(naMao, `${id} não aparece na mão do boneco`);
      if (id === 'shovel') { await j.page.keyboard.press('KeyZ'); await j.passo(0.1); await j.page.keyboard.press('Space'); await j.passo(1.2); deve((await celula())[0] === 2, 'a pá não subiu o chão'); await j.page.keyboard.press('KeyX'); await j.passo(0.1); await j.page.keyboard.press('Space'); await j.passo(1.2); deve((await celula())[0] === 1, 'a pá não abaixou o chão'); }
      if (id === 'hoe') { await j.page.keyboard.press('Space'); await j.passo(1.2); deve((await celula())[1] === 20, `a enxada não arou: piso ${(await celula())[1]}`); await j.foto('31-enxada'); }
    }
    deve(desenhos.size === ids.length, `o botão da gaveta só mostrou ${desenhos.size} desenhos`);
    await j.page.keyboard.press('Digit1');
    for (const [i, id] of ids.entries()) { await j.page.keyboard.press(`Digit${i + 1}`); deve(await j.js(() => __jogo.state.tool) === id, `a tecla ${i + 1} não deu ${id}`); }
    // tocar fora fecha; dentro de casa não há ferramentas
    await j.page.click('#btFerramentas');
    await j.page.mouse.click(520, 200);
    await j.passo(0.1);
    deve(!(await j.vis('#gaveta')), 'tocar fora não fechou a gaveta');
    await j.livre('depois da gaveta');
    await j.entrar('house');
    deve(!(await j.vis('#btFerramentas')), 'o botão de ferramentas aparece dentro de casa');
    return j;
  },

  /** Painel de testes: hora, clima e estação mudam na hora, com o painel aberto e o jogo andando, fora e dentro. */
  async testes() {
    const j = await abrir();
    await j.js(() => { T.ir(19, 29); });
    await j.passo(0.5);
    await j.page.click('#btTestes');
    await j.passo(0.2);
    deve(await j.vis('#painelTestes'), 'o painel não abriu');
    const ruim = await j.js(() => T.conferirTela(['#painelTestes', '#relogio', '#btTestes', '#btFerramentas', '#btCamEsq', '#btCamDir']));
    deve(!ruim.length, `painel: ${ruim.join('; ')}`);
    const estado = () => j.js(() => ({ h: __jogo.state.minutes / 60, dia: __jogo.state.day, est: __jogo.tempo.estacao, clima: __jogo.tempo.clima, neve: __jogo.tempo.neve }));
    const luz = () => j.js(() => { // cor média do quadro
      const { renderer: r, scene, camera } = __jogo, g = r.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, d = new Uint8Array(w * h * 4), s = [0, 0, 0];
      r.render(scene, camera);
      g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, d);
      for (let i = 0; i < d.length; i += 4 * 37) for (let k = 0; k < 3; k++) s[k] += d[i + k];
      return s.map((v) => v / (d.length / 148));
    });
    const longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
    // períodos
    const cores = {};
    for (const [i, h, nome] of [[0, 7, 'manha'], [1, 12, 'dia'], [2, 17.5, 'tarde'], [3, 21, 'noite']]) {
      await j.page.click(`[data-periodo="${i}"]`);
      await j.passo(1);
      const e = await estado();
      deve(Math.abs(e.h - h) < 0.1 && e.dia === 1, `período ${nome}: ${JSON.stringify(e)}`);
      cores[nome] = await luz();
      await j.foto(`32-${nome}`);
    }
    deve(longe(cores.dia, cores.noite) > 15 && longe(cores.dia, cores.tarde) > 3, `a luz quase não muda com a hora: ${JSON.stringify(cores)}`);
    // barra da hora
    await j.js(() => { const b = document.getElementById('testeHora'); b.value = 12; b.dispatchEvent(new Event('input', { bubbles: true })); });
    await j.passo(0.3);
    deve(Math.floor((await estado()).h) === 12 && /^12:/.test(await j.page.textContent('#testeHoraTexto')), 'a barra da hora não foi ao meio-dia');
    // o relógio continua andando com o painel aberto
    const h0 = (await estado()).h;
    await j.passo(3);
    deve((await estado()).h > h0, 'o jogo parou com o painel aberto');
    // estações e climas
    const est = {};
    for (const [i, nome] of ['primavera', 'verao', 'outono', 'inverno'].entries()) {
      await j.page.click('[data-clima=sol]');
      await j.page.click(`[data-estacao="${i}"]`);
      await j.passo(3);
      deve((await estado()).est === i, `a estação ${nome} não entrou`);
      est[nome] = await luz();
      await j.foto(`32-${nome}`);
      await j.page.click('[data-clima=chuva]');
      await j.passo(6);
      const e = await estado();
      deve(e.clima === 'chuva' && e.neve === (i === 3), `chuva no ${nome}: ${JSON.stringify(e)}`);
      deve((await j.page.textContent('[data-clima=chuva]')).trim() === (i === 3 ? 'Neve' : 'Chuvoso'), `botão de chuva no ${nome}: ${await j.page.textContent('[data-clima=chuva]')}`);
      deve(await j.vis('#clima'), 'o selo do clima não aparece no relógio');
      if (i !== 1) await j.foto(`32-${nome}-chuva`);
    }
    deve(longe(est.primavera, est.outono) > 3 && longe(est.verao, est.inverno) > 8, `as estações quase não mudam a cor da ilha: ${JSON.stringify(est)}`);
    await j.page.click('[data-clima=auto]');
    await j.passo(0.2);
    deve(await j.js(() => __jogo.state.tempo.clima) === null, 'Automático não soltou o clima');
    // dentro de casa também
    await j.page.click('#fecharTestes');
    await j.passo(0.2);
    deve(!(await j.vis('#painelTestes')), 'o painel não fechou');
    await j.entrar('house');
    deve(await j.vis('#btTestes'), 'o botão de testes some dentro de casa');
    await j.page.click('#btTestes');
    const dentro = {};
    for (const [i, nome] of [[1, 'dia'], [3, 'noite']]) { await j.page.click(`[data-periodo="${i}"]`); await j.passo(1); await j.foto(`32-casa-${nome}`); dentro[nome] = (await estado()).h; }
    deve(dentro.dia < 13 && dentro.noite > 20, `a hora não mudou dentro de casa: ${JSON.stringify(dentro)}`);
    await j.page.click('[data-clima=chuva]');
    await j.page.click('[data-estacao="2"]');
    await j.passo(1);
    deve((await estado()).est === 2 && (await estado()).clima === 'chuva', 'clima ou estação não mudaram dentro de casa');
    await j.page.click('#fecharTestes');
    await j.sair();
    await j.recarregar();
    deve((await estado()).est === 2 && (await estado()).clima === 'chuva', 'a escolha do painel não voltou depois de recarregar');
    return j;
  },

  /** Enxada: arar, plantar uma muda na terra arada, a chuva rega, dormir faz crescer; e desfazer a terra. */
  async enxada() {
    const j = await abrir();
    const [cx, cz] = await j.js(() => { __jogo.state.minutes = 660; __jogo.state.inv = { muda_pine: 1, seed_red: 1 }; const [x, z] = T.lugar((a, b) => __jogo.world.kind(a, b + 1) === 0); T.ir(x, z); return [x, z + 1]; });
    const planta = () => j.js(([x, z]) => { const o = __jogo.world.objectAt(x, z); return o && { type: o.type, stage: o.stage, watered: !!o.watered }; }, [cx, cz]);
    const piso = () => j.js(([x, z]) => __jogo.world.kind(x, z), [cx, cz]);
    await j.page.keyboard.press('Digit6');
    await j.passo(0.3);
    deve(await j.js(() => __jogo.interact.usingLabel) === 'Arar a terra', `rótulo da enxada: "${await j.js(() => __jogo.interact.usingLabel)}"`);
    await j.page.keyboard.press('Space');
    await j.passo(0.35);
    await j.foto('33-arando');
    await j.passo(1);
    deve(await piso() === 20, `não arou: piso ${await piso()}`);
    await j.page.keyboard.press('Space');
    await j.passo(1.3);
    deve(await piso() === 0, 'a enxada de novo devia desfazer a terra');
    await j.page.keyboard.press('Space');
    await j.passo(1.3);
    deve(await piso() === 20, 'não arou pela segunda vez');
    // a muda vai para a mão pela mochila
    await j.page.keyboard.press('KeyI');
    await j.passo(0.1);
    await j.page.click('#corpo [data-item=muda_pine]');
    await j.passo(0.1);
    await j.foto('33-muda-mochila');
    await j.botao('Segurar');
    if (await j.titulo()) await j.page.keyboard.press('Escape');
    await j.passo(0.3);
    await j.page.keyboard.press('Space');
    await j.passo(1.5);
    deve(JSON.stringify(await planta()) === '{"type":"pine","stage":1,"watered":false}', `a muda plantada: ${JSON.stringify(await planta())}`);
    await j.foto('33-muda');
    await j.page.click('#btTestes');
    await j.page.click('[data-clima=chuva]');
    await j.page.click('#fecharTestes');
    await j.passo(8);
    deve((await planta()).watered, 'a chuva não regou a muda');
    deve(!(await j.js(() => __jogo.state.stats.regadas)), 'a chuva contou como rega do jogador');
    await j.foto('33-chuva');
    await j.js(() => { __jogo.systems.sleep(); });
    await j.passo(0.5);
    deve(!(await planta()).stage && (await planta()).type === 'pine', `depois de dormir: ${JSON.stringify(await planta())}`);
    await j.recarregar();
    deve(await piso() === 20 && (await planta())?.type === 'pine', 'terra arada ou pinheiro não voltaram depois de recarregar');
    await j.foto('33-crescido');
    return j;
  },

  /** Modo edição do começo ao fim, com mouse e teclado. */
  async edicao() {
    const j = await abrir({ viewport: { width: 1280, height: 720 } });
    const mundo = () => j.js(() => { const s = __jogo.world.serialize(); s.objects.sort((a, b) => a.id - b.id); return JSON.stringify(s); });
    const recado = () => j.page.textContent('.ed-recado'), acao = (a) => j.page.click(`[data-acao="${a}"]`);
    const bandeja = () => j.js(() => __jogo.state.bandeja.map((o) => o.type));
    const mostra = async (cx, cz) => { await j.js(([x, z]) => T.mostra(x, z), [cx, cz]); await j.passo(0.3); };
    const toca = async (cx, cz) => { // toca no chão da célula; a vista vai até ela antes
      await mostra(cx, cz);
      const p = await j.js(([x, z]) => T.celTela(x, z), [cx, cz]);
      deve(p, `a célula ${cx},${cz} não aparece na vista de edição: ${await j.js(([x, z]) => { const { cam, world } = __jogo, q = T.naTela({ x: T.X(x), y: world.topY(x, z) - 0.4, z: T.X(z) }); return JSON.stringify([q, cam.celula(q.x, q.y), document.elementFromPoint(q.x, q.y)?.className]); }, [cx, cz])}`);
      await j.page.mouse.click(...p);
      await j.passo(0.1);
    };
    const pega = async (type, n = 0) => {
      const c = await j.js(([t, k]) => { const { obj, def } = __jogo.world.building(t, k); return [obj.cx + (obj.rot % 2 ? def.d : def.w) / 2, obj.cz + (obj.rot % 2 ? def.w : def.d) / 2, def.nome]; }, [type, n]);
      await mostra(Math.floor(c[0]), Math.floor(c[1]));
      const p = await j.js(([x, z]) => { const { x: a, y } = T.naTela({ x: x - 32, y: 1.6, z: z - 32 }); return [a, y]; }, c);
      await j.page.mouse.click(...p);
      await j.passo(0.2);
      const nome = await j.page.textContent('.ed-quem b');
      deve(await j.vis('.ed-peca') && nome === c[2], `tocar em ${type} pegou "${nome}"`);
    };
    const leva = async (type, vaga) => { // toca onde o meio da peça deve ficar
      const { w, d } = await j.js(([t, r]) => { const b = __jogo.world.building(t).def; return r % 2 ? { w: b.d, d: b.w } : { w: b.w, d: b.d }; }, [type, vaga[2]]);
      await toca(vaga[0] + Math.floor((w - 1) / 2), vaga[1] + Math.floor((d - 1) / 2));
    };

    await j.js(() => { __jogo.state.minutes = 660; T.ir(20, 29, Math.PI); });
    const dica = await j.agir();
    deve(dica === 'Editar a ilha', `dica da plaquinha: "${dica}"`);
    deve(await j.ate((c) => c.editor.ativo && !c.switching && c.cam.emEdicao === 1, 6) >= 0, 'a edição não abriu');
    deve(await j.vis('.ed-pergunta'), 'faltou a explicação da primeira vez');
    await j.foto('34-boas-vindas');
    await j.page.click('[data-resposta="1"]');
    await j.passo(0.3);
    await j.foto('34-ilha-toda');
    const minutos = await j.js(() => __jogo.state.minutes);

    // casa em cima de uma árvore: quem perde o lugar vai para a bandeja
    const vaga = await j.js(() => {
      const w = __jogo.world, { obj } = w.building('house');
      for (let z = 12; z < 40; z++) for (let x = 8; x < 40; x++) {
        const r = w.fits(obj, x, z, 0);
        if (r.ok && r.saem.length && r.saem.length < 4 && r.saem.some((o) => o.type === 'tree') && Math.abs(x - obj.cx) + Math.abs(z - obj.cz) > 5) return [x, z, 0, r.saem.map((o) => o.type).sort()];
      }
      return null;
    });
    deve(vaga, 'sem lugar com árvore para pôr a casa');
    await pega('house');
    await leva('house', vaga);
    await j.foto('34-casa-na-mao');
    await acao('confirma');
    await j.passo(0.3);
    const casa = await j.js(() => { const { cx, cz, rot } = __jogo.world.house; return [cx, cz, rot]; });
    deve(casa.join() === vaga.slice(0, 3).join(), `a casa foi para ${casa}, esperado ${vaga.slice(0, 3)}`);
    deve((await bandeja()).sort().join() === vaga[3].join(), `bandeja com ${await bandeja()}, esperado ${vaga[3]}`);
    await j.foto('34-bandeja');
    // com a bandeja cheia não se sai
    await acao('pronto');
    await j.passo(0.5);
    deve(await j.js(() => __jogo.editor.ativo) && /Falta achar um lugar/.test(await recado()), `saiu com a bandeja cheia ("${await recado()}")`);
    // repor cada coisa
    for (let i = 0; i < 6 && (await bandeja()).length; i++) {
      const livre = await j.js(() => { const w = __jogo.world, o = __jogo.state.bandeja[0]; for (let z = 20; z < 50; z++) for (let x = 12; x < 50; x++) { const r = w.fits(o, x, z, o.rot ?? 0); if (r.ok && !r.saem.length) return [x, z]; } return null; });
      await j.page.click('[data-bandeja="0"]');
      await j.passo(0.2);
      await toca(...livre);
      await j.page.keyboard.press('Enter');
      await j.passo(0.2);
      deve(await j.js(([x, z]) => !!__jogo.world.objectAt(x, z), livre), `a peça da bandeja não foi para ${livre} ("${await recado()}")`);
    }
    deve(!(await bandeja()).length && !(await j.vis('.ed-bandeja')), `a bandeja não esvaziou: ${await bandeja()}`);

    // loja virada para o lado
    const loja = await j.js(() => {
      const w = __jogo.world, { obj } = w.building('pharmacy'), { spawn } = w;
      for (const rot of [1, 3]) for (let z = 10; z < 50; z++) for (let x = 10; x < 54; x++) { const r = w.fits(obj, x, z, rot); if (r.ok && !r.saem.length && w.path(spawn.cx, spawn.cz, rot === 1 ? x + 3 : x - 1, z)) return [x, z, rot]; }
      return null;
    });
    deve(loja, 'sem lugar para a farmácia virada');
    await pega('pharmacy');
    for (let i = 0; i < loja[2]; i++) await j.page.keyboard.press('KeyR');
    await leva('pharmacy', loja);
    await j.foto('34-loja-virada');
    await j.page.keyboard.press('Enter');
    await j.passo(0.3);
    const farma = () => j.js(() => { const { cx, cz, rot } = __jogo.world.building('pharmacy').obj; return [cx, cz, rot].join(); });
    deve(await farma() === loja.join(), `a farmácia ficou em ${await farma()}, esperado ${loja} ("${await recado()}")`);

    // ponte e praia com o pincel, arrastando
    const agua = await j.js(() => { // três células de mar em linha, encostadas na areia
      const w = __jogo.world, mar = (x, z) => w.h(x, z) === 0;
      for (let z = 30; z < 60; z++) for (let x = 4; x < 58; x++) if (w.h(x - 1, z) === 1 && !w.objectAt(x - 1, z) && [0, 1, 2, 3].every((k) => mar(x + k, z) && mar(x + k, z + 1) && mar(x + k, z - 1))) return [x, z];
      return null;
    });
    deve(agua, 'sem mar livre para a ponte');
    const pinta = async (ferramenta, [cx, cz], n) => {
      await acao(`usa:${ferramenta}`);
      await mostra(cx, cz);
      const [a, b] = await j.js(([x, z, k]) => [T.celTela(x, z), T.celTela(x + k - 1, z)], [cx, cz, n]);
      await j.page.mouse.move(...a);
      await j.page.mouse.down();
      await j.page.mouse.move(...b, { steps: 8 });
      await j.page.mouse.up();
      await j.passo(0.2);
    };
    const metas = () => j.js(() => JSON.stringify([__jogo.state.coins, { ...__jogo.state.stats, edicoes: 0 }])), semPremio = await metas();
    await pinta('ponte', agua, 3);
    const lin = (n) => j.js(([x, z, k]) => Array.from({ length: k }, (_, i) => `${__jogo.world.h(x + i, z)}${__jogo.world.isBridge(x + i, z) ? 'p' : ''}${__jogo.world.kind(x + i, z) === 1 ? 'a' : ''}`).join(), [...agua, n]);
    deve(await lin(4) === '1p,1p,1p,0a', `a ponte ficou ${await lin(4)}`);
    await pinta('praia', [agua[0], agua[1] + 1], 2);
    deve(await j.js(([x, z]) => [0, 1].every((i) => __jogo.world.h(x + i, z + 1) === 1 && __jogo.world.kind(x + i, z + 1) === 1), agua), 'a praia não apareceu');
    await j.foto('34-ponte-praia');
    deve(await metas() === semPremio, `pintar no modo edição contou para as metas: ${semPremio} -> ${await metas()}`);
    // desfazer volta igual, passo a passo
    const antes = await mundo();
    await pinta('subir', [agua[0], agua[1] + 1], 2);
    deve(await mundo() !== antes, 'subir não mudou nada');
    await acao('usa:mover');
    await pega('florist');
    await acao('solta');
    await j.passo(0.2);
    await j.page.keyboard.press('Control+KeyZ');
    await j.passo(0.2);
    deve(await mundo() === antes, 'desfazer não devolveu o mundo igual');
    deve(await j.js(() => __jogo.state.minutes) === minutos, 'o relógio andou durante a edição');
    // sair
    await acao('pronto');
    await j.passo(0.2);
    if (await j.vis('.ed-pergunta')) falha(`pergunta inesperada ao sair: ${await j.page.textContent('.ed-pergunta p')}`);
    deve(await j.ate((c) => !c.editor.ativo && !c.switching && c.cam.emEdicao === 0, 6) >= 0, 'Pronto não saiu da edição');
    deve(await j.js(() => { const o = __jogo.world.objects.find((a) => a.type === 'placa_ilha'), p = __jogo.player.pos; return Math.max(Math.abs(T.cel(p.x) - o.cx), Math.abs(T.cel(p.z) - o.cz)) === 1; }), 'o jogador não voltou para o lado da plaquinha');
    await j.livre('depois da edição');
    await j.foto('34-de-volta');
    const fim = await mundo();
    await j.recarregar();
    deve(await mundo() === fim, 'recarregar não devolveu a ilha editada');
    return j;
  },

  /** Ilha já editada: a loja virada de lado continua servindo e a ponte nova aguenta o jogador. */
  async loja_virada() {
    const j = await abrir();
    const agua = await j.js(() => { // monta a ilha direto nas regras; quem faz isso pelos botões é o cenário edicao
      const w = __jogo.world, { obj } = w.building('pharmacy'), mar = (x, z) => w.h(x, z) === 0;
      let vaga = null, agua = null;
      for (let z = 10; z < 50; z++) for (let x = 10; x < 54; x++) { const r = w.fits(obj, x, z, 1); if (!vaga && r.ok && !r.saem.length && w.path(w.spawn.cx, w.spawn.cz, x + 3, z)) vaga = [x, z]; }
      w.settle(obj, ...vaga, 1);
      for (let z = 30; z < 60; z++) for (let x = 4; x < 58; x++) if (!agua && w.h(x - 1, z) === 1 && !w.objectAt(x - 1, z) && [0, 1, 2, 3].every((k) => mar(x + k, z) && mar(x + k, z + 1) && mar(x + k, z - 1))) agua = [x, z];
      for (let k = 0; k < 3; k++) w.sculpt('bridge', agua[0] + k, agua[1]);
      __jogo.state.minutes = 660;
      return agua;
    });
    await j.recarregar();
    const porta = await j.js(() => { const { door, obj } = __jogo.world.building('pharmacy'); return [door.cx, door.cz, obj.rot]; });
    await j.js(([x, z, r]) => { T.ir(x, z, r * Math.PI / 2 + Math.PI); }, porta);
    await j.passo(0.5);
    await j.foto('34-porta-virada');
    deve(/entrar/i.test(await j.page.textContent('#dicaTexto')), `na porta da loja virada: "${await j.page.textContent('#dicaTexto')}"`);
    await j.entrar('pharmacy');
    deve((await j.agir()).startsWith('Conversar com'), 'ninguém atende na loja virada');
    await j.conversar(/Tchau|Nada|Até/);
    if (await j.titulo()) await j.page.keyboard.press('Escape');
    await j.passo(0.3);
    await j.sair();
    deve(await j.js(([x, z]) => Math.hypot(__jogo.player.pos.x - T.X(x), __jogo.player.pos.z - T.X(z)) < 1.6, porta), 'saiu da loja virada em outro lugar');
    await j.livre('na porta da loja virada');
    // andar na ponte nova
    await j.js(([x, z]) => { T.ir(x + 1, z, 0); }, agua);
    await j.passo(0.5);
    await j.foto('34-na-ponte');
    deve(await j.js(([x, z]) => Math.hypot(__jogo.player.pos.x - T.X(x + 1), __jogo.player.pos.z - T.X(z)) < 0.6, agua), 'o jogador caiu da ponte');
    await j.livre('na ponte');
    return j;
  },

  /** Fazendinha: os bichos ficam no cercado o dia todo, dormem à noite e gostam de carinho. */
  async fazenda() {
    const j = await abrir();
    await j.js(() => { T.ir(38, 53); }); // do lado de fora: quem está a menos de 2 m deles faz os bichos pararem para olhar
    await j.passo(0.5);
    const quem = await j.js(() => __jogo.fazenda.list.map((b) => b.tipo).sort().join());
    deve(quem === 'boi,galinha,galinha,galinha,porquinho,porquinho,vaca', `bichos: ${quem}`);
    const r = await j.js(async () => {
      const c = __jogo, ruins = new Set(), andou = {};
      const dentro = new Set(c.fazenda.celulas.map(String));
      if (dentro.size < 15) ruins.add(`cercado com ${dentro.size} células`);
      const ini = c.fazenda.list.map((b) => [b.pos.x, b.pos.z]);
      for (const h of [6.5, 9, 12, 15, 18, 19.5]) {
        c.tempo.setHora(h);
        for (let i = 0; i < 24; i++) {
          await __passo(0.5);
          for (const b of c.fazenda.list) {
            const k = `${T.cel(b.pos.x)},${T.cel(b.pos.z)}`;
            if (!dentro.has(k)) ruins.add(`${b.id} fora do cercado em ${k} às ${h}h`);
            if (b.semLugar || !b.group.visible) ruins.add(`${b.id} sumiu às ${h}h`);
            if (Math.abs(b.pos.y - c.world.topY(T.cel(b.pos.x), T.cel(b.pos.z))) > 0.4) ruins.add(`${b.id} fora do chão às ${h}h`);
          }
          const L = c.fazenda.list;
          L.forEach((a, p) => L.slice(p + 1).forEach((b) => { if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < Math.min(a.raio, b.raio) * 1.2) ruins.add(`${a.id} dentro de ${b.id} às ${h}h`); }));
          L.forEach((b, p) => { andou[b.id] = Math.max(andou[b.id] ?? 0, Math.hypot(b.pos.x - ini[p][0], b.pos.z - ini[p][1])); });
        }
      }
      const quietos = Object.keys(andou).filter((id) => andou[id] < 0.5); // são calmos: em 72 s, um ou outro pode só pastar e deitar
      if (quietos.length > 3) ruins.add(`não saíram do lugar o dia todo: ${quietos}`);
      return [...ruins];
    });
    deve(!r.length, r.slice(0, 6).join('; '));
    await j.js(() => { __jogo.tempo.setHora(10); });
    await j.passo(1);
    await j.foto('35-fazenda-dia');
    // carinho, pela tecla
    for (const tipo of ['galinha', 'vaca', 'porquinho']) {
      let dica = '';
      for (let i = 0; i < 12 && dica !== 'Fazer carinho'; i++) {
        await j.js(([t, k]) => {
          const c = __jogo, b = c.fazenda.list.find((o) => o.tipo === t), a = k * 1.1, d = b.raio + b.meio + 0.45, x = b.pos.x + Math.sin(a) * d, z = b.pos.z + Math.cos(a) * d;
          c.player.teleport(x, z, Math.atan2(b.pos.x - x, b.pos.z - z));
        }, [tipo, i]);
        await j.passo(0.2);
        dica = await j.js(() => (document.getElementById('dica').hidden ? '' : document.getElementById('dicaTexto').textContent));
      }
      deve(dica === 'Fazer carinho', `perto de ${tipo} a dica é "${dica}"`);
      await j.js(() => { T.mimos = []; __jogo.events.on('carinho', (d) => T.mimos.push(d.tipo)); });
      await j.page.keyboard.press('KeyE');
      await j.passo(0.7);
      if (tipo === 'vaca') await j.foto('35-carinho');
      deve(await j.js(() => T.mimos.length) > 0, `o carinho em ${tipo} não aconteceu`);
      await j.passo(2);
    }
    await j.livre('dentro do cercado');
    // noite: dormem deitados
    await j.js(() => { __jogo.tempo.setHora(23); T.ir(38, 55); });
    await j.ate((c) => c.fazenda.list.every((b) => b.modo === 'dorme'), 25, 0.5); // quem estava andando termina o passeio antes de deitar
    const acordado = await j.js(() => __jogo.fazenda.list.filter((b) => b.modo !== 'dorme').map((b) => `${b.id} ${b.modo}`));
    deve(!acordado.length, `às 23h: ${acordado}`);
    await j.foto('35-fazenda-noite');
    return j;
  },

  /** Quem atende está sempre no posto; quem não atende passeia pela ilha. */
  async vendedores() {
    const j = await abrir();
    const postos = { capivara: 'townhall', coruja: 'pharmacy', ovelha: 'florist', porco: 'grocer', gato: 'stall_fish', urso: 'stall_food' }, ruins = [];
    for (const h of [3, 10, 23]) {
      await j.js((v) => { __jogo.tempo.setHora(v); }, h);
      await j.passo(1);
      for (const [id, tipo] of Object.entries(postos)) {
        try {
          const s = await j.js(([i, t]) => {
            const c = __jogo, n = c.npcs.list.find((o) => o.id === i), { obj, def, door } = c.world.building(t);
            return { posto: n.posto, sala: n.sala, tem: c.npcs.atendente(t)?.id, dist: Math.hypot(n.pos.x - (obj.cx + def.w / 2 - 32), n.pos.z - (obj.cz + def.d / 2 - 32)), door };
          }, [id, tipo]);
          deve(s.posto === tipo && s.tem === id, `atendente de ${tipo}: ${s.tem}`);
          if (h !== 10 && !['pharmacy', 'stall_food'].includes(tipo)) continue; // de noite, uma sala e uma barraca bastam
          if (s.sala) await j.entrar(tipo);
          else { deve(s.dist < 1.6, `a ${s.dist.toFixed(1)} m da barraca`); await j.js(({ cx, cz }) => { T.ir(cx, cz, Math.PI); }, s.door); }
          const dica = await j.agir();
          await j.foto(`36-${tipo}-${h}h`);
          deve(dica.startsWith('Conversar com'), `dica "${dica}"`);
          deve(await j.vis('#conversa'), 'a conversa não abriu');
          await j.conversar(/Ver a loja|coleção/);
          await j.passo(0.2);
          deve(await j.titulo(), 'a loja não abriu');
          await j.page.keyboard.press('Escape');
          await j.passo(0.3);
          if (s.sala) await j.sair();
        } catch (e) {
          ruins.push(`${id} às ${h}h: ${e.message.split('\n')[0]}`);
          await j.conversar(/./).catch(() => {});
          if (await j.titulo()) await j.page.keyboard.press('Escape');
          await j.passo(0.3);
          if (await j.js(() => __jogo.mode === 'dentro')) await j.sair();
        }
      }
    }
    deve(!ruins.length, ruins.join('; '));
    return j;
  },

  /** "Voltar para casa" e recarregar funcionam de dentro de uma loja. */
  async sair_da_loja() {
    const j = await abrir();
    await j.entrar('townhall');
    await j.js(() => { __jogo.goHome(); });
    deve(await j.ate((c) => c.mode === 'fora' && !c.switching && !c.ui.isOpen, 4) >= 0, 'Voltar para casa falhou na prefeitura');
    await j.entrar('grocer');
    await j.recarregar();
    deve(await j.js(() => { const { door } = __jogo.world.building('grocer'), p = __jogo.player.pos; return __jogo.mode === 'fora' && Math.hypot(p.x - T.X(door.cx), p.z - T.X(door.cz)) < 1; }), 'recarregar na loja não voltou à porta dela');
    await j.livre('depois de recarregar');
    return j;
  },

  /** Os três moradores novos (e os outros três que passeiam) andam pela ilha, sempre em chão firme. */
  async moradores() {
    const j = await abrir();
    const r = await j.js(async () => {
      const c = __jogo, ruins = new Set(), onde = {}, livres = c.npcs.list.filter((n) => !n.posto);
      if (livres.map((n) => n.id).sort().join() !== 'cachorra,coelho,esquilo,pinguim,raposa,tartaruga') ruins.add(`passeiam: ${livres.map((n) => n.id)}`);
      for (const h of [7, 9, 11, 13, 15, 17, 19, 22]) {
        c.tempo.setHora(h);
        for (let i = 0; i < 16; i++) {
          await __passo(0.5);
          for (const n of livres) {
            const cx = T.cel(n.pos.x), cz = T.cel(n.pos.z), o = c.world.objectAt(cx, cz);
            if (n.sala) ruins.add(`${n.id} numa sala às ${h}h`);
            else if (c.world.h(cx, cz) === 0) ruins.add(`${n.id} na água em ${cx},${cz} às ${h}h`);
            else if (o && c.world.blocked(cx, cz) && o.type !== 'bench') ruins.add(`${n.id} dentro de ${o.type} em ${cx},${cz} às ${h}h`);
          }
        }
        for (const n of livres) (onde[n.id] ??= []).push([n.pos.x, n.pos.z]);
      }
      for (const id in onde) { const l = onde[id], d = Math.max(...l.map((p) => Math.hypot(p[0] - l[0][0], p[1] - l[0][1]))); if (d < 4) ruins.add(`${id} ficou a ${d.toFixed(1)} m do mesmo lugar o dia todo`); }
      return [...ruins];
    });
    deve(!r.length, r.slice(0, 6).join('; '));
    for (const id of ['esquilo', 'tartaruga', 'pinguim']) {
      await j.js((i) => { const c = __jogo; c.tempo.setHora(13); const n = c.npcs.list.find((o) => o.id === i); c.player.teleport(n.pos.x + 0.9, n.pos.z + 0.9, -Math.PI * 0.75); c.cam.snap(); }, id);
      await j.passo(0.8);
      await j.foto(`36-${id}`);
    }
    return j;
  },
};

/** Calls e triângulos em cada lugar da ilha, de dia e de noite, no zoom normal ou com a câmera toda afastada, de frente ou girada. */
async function medir(longe, graus = 0) {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  const linhas = await j.js(async ([longe, graus]) => {
    const c = __jogo, w = c.world, out = [];
    const pontos = { inicio: w.spawn, ...w.points };
    if (longe) for (let i = 0; i < 20; i++) c.cam.zoom(1);
    c.cam.setYaw(graus * Math.PI / 180, true);
    for (const hora of [11, 21]) {
      c.state.minutes = hora * 60;
      await __passo(1);
      for (const [nome, p] of Object.entries(pontos)) {
        T.ir(p.cx, p.cz, 0);
        await __passo(0.4);
        c.cam.snap();
        await __passo(0.1);
        const { calls, triangles } = c.renderer.info.render;
        out.push({ nome: `${nome} ${hora}h`, calls, tri: triangles });
      }
    }
    return out;
  }, [longe, graus]);
  const maior = (k) => [...linhas].sort((a, b) => b[k] - a[k]).slice(0, 3).map((l) => `${l.nome} ${l[k]}`).join(', ');
  j.nota = `mais calls: ${maior('calls')} | mais tri: ${maior('tri')}`;
  await j.js(() => { const p = __jogo.world.points.vila; __jogo.state.minutes = 660; T.ir(p.cx, p.cz, 0); });
  await j.passo(2);
  await j.foto(`12-vila-${longe ? `longe-${graus}` : 'perto'}`);
  const teto = !longe ? LIMITE : graus ? GIRADA : LONGE, cheios = linhas.filter((l) => l.calls > teto.calls || l.tri > teto.tri).sort((a, z) => z.tri - a.tri);
  deve(!cheios.length, `${cheios.length} de ${linhas.length} vistas acima de ${teto.calls} calls / ${teto.tri} tri: ${cheios.map((l) => `${l.nome} ${l.calls}/${l.tri}`).join(', ')}`);
  return j;
}

/** Passa pelas telas principais procurando controles sobrepostos, fora da tela ou tapados. */
async function telas(opcoes, nome) {
  const j = await abrir(opcoes);
  const toque = !!opcoes.hasTouch, ruins = [];
  const tocar = (sel) => (toque ? j.page.tap(sel) : j.page.click(sel));
  const conferir = async (tela, lista = HUD) => {
    await j.passo(0.3);
    for (const r of await j.js((l) => T.conferirTela(l), lista)) ruins.push(`${tela}: ${r}`);
    const largo = await j.js(() => document.documentElement.scrollWidth - innerWidth);
    if (largo > 1) ruins.push(`${tela}: a página rola ${largo} px para o lado`);
    await j.foto(`${nome}-${tela.replaceAll(' ', '-')}`);
  };
  await j.js(() => { __jogo.state.inv = { fruit: 9, seed_tree: 12, bouquet: 1, med_cha: 1 }; const { door } = __jogo.world.house; T.ir(door.cx, door.cz, Math.PI); });
  await conferir('andando');
  for (const id of ['#btAgir', '#direcional']) if (await j.vis(id) !== toque) ruins.push(`${id} ${toque ? 'não aparece' : 'aparece sem toque'}`);
  if (await j.vis('#btUsar')) ruins.push('#btUsar aparece com a mão vazia');
  await tocar('#relogio');
  for (const aba of ABAS) {
    await tocar(`#aba${aba}`);
    const abas = ABAS.map((a) => `#aba${a}`);
    if (aba === 'Mapa') { // o mapa ocupa a janela toda e o X fica por cima do mar, de propósito
      for (const r of await j.js((l) => T.conferirTela(l), ['#corpo canvas', '#marcadores', ...abas])) ruins.push(`aba Mapa: ${r}`);
      await conferir('aba Mapa', ['#fechar', '#marcadores', ...abas]);
    } else await conferir(`aba ${aba}`, ['#fechar', '#marcadores', '#corpo', ...abas]);
    const cabe = await j.js(() => { const c = document.getElementById('corpo'); return c.scrollWidth - c.clientWidth; });
    if (cabe > 1) ruins.push(`aba ${aba}: o conteúdo passa ${cabe} px para o lado`);
  }
  await tocar('#abaMochila');
  await tocar('[data-tool=shovel]');
  await conferir('pa', ['#fechar', '[data-tool=hand]', '[data-tool=rod]', '[data-shovel=raise]', '[data-shovel=floor]']);
  await tocar('[data-shovel=floor]');
  await conferir('pisos', ['#fechar', '[data-floor="0"]', '[data-floor="1"]']);
  await tocar('#fechar');
  await conferir('com a pa');
  if (toque) for (const id of ['#btUsar', '#btModo']) if (!(await j.vis(id))) ruins.push(`${id} não aparece com a pá`);
  if (toque) { // andar com o direcional
    const a = await j.js(() => { T.ir(...T.lugar(), 0); const r = document.getElementById('direcional').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.6, pz: __jogo.player.pos.z }; });
    const cdp = await j.contexto.newCDPSession(j.page);
    const dedo = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: a.x, y }] });
    await dedo('touchStart', a.y);
    await dedo('touchMove', a.y + 35);
    await j.passo(0.6);
    await dedo('touchEnd');
    if (!(await j.js((z) => __jogo.player.pos.z - z > 0.4, a.pz))) ruins.push('o direcional não anda');
    await j.passo(0.5);
    if (await j.js(() => __jogo.touch.x || __jogo.touch.z)) ruins.push('o direcional ficou preso');
    await j.page.waitForTimeout(2500); // com os quadros parados (só no teste), o navegador engole o toque logo depois de um arrasto
  }
  await j.js(() => { __jogo.state.tool = 'hand'; __jogo.state.hold = 'seed_tree'; });
  await conferir('item na mao');
  await tocar('#relogio');
  await tocar('#abaMochila');
  await conferir('mochila', ['#fechar', '#corpo .rola', '#corpo .detalhe', '#corpo .detalhe button']);
  await tocar('#fechar');
  await j.js(() => __jogo.shop.open('floricultura'));
  await conferir('loja', ['#fechar', '#corpo .abas', '#corpo .rola', '#corpo .detalhe', '#corpo .detalhe button']);
  await tocar('#fechar');
  await j.js(() => { __jogo.ui.say({ name: 'Prefeito Barnabé', lines: ['Uma fala bem comprida para ver se ela cabe inteira na caixa de conversa sem passar da borda da tela, certo?'], choices: [{ texto: 'Ver coleção' }, { texto: 'Conversar' }] }); });
  await tocar('#fala');
  await conferir('conversa', ['#conversa', '#relogio']);
  await tocar('#escolhas button');
  await j.js(() => { __jogo.enterHouse(); }); // sem esperar: só anda com __passo
  deve(await j.ate((c) => c.mode === 'dentro' && !c.switching && !c.ui.isOpen, 4) >= 0, 'não entrou em casa');
  await conferir('dentro de casa');
  await tocar('#btEditar');
  await j.js(() => __jogo.interior.edit.pick('sofa'));
  await conferir('editor');
  if (toque) for (const id of ['#btPronto', '#btRestaurar', '#btGirar']) {
    const h = await j.js((s) => { const r = document.querySelector(s).getBoundingClientRect(); return Math.min(r.width, r.height); }, id);
    if (h < 36) ruins.push(`${id} pequeno demais para o dedo (${Math.round(h)} px)`);
  }
  await tocar('#btPronto');
  await j.passo(0.3);
  await j.js(() => __jogo.ui.wardrobe());
  await criador(j).passo(0.3);
  await conferir('guarda-roupa', ['#criador .cr-abas', '#criador .cr-lista', '#criador .cr-pronto', '#criador .cr-tela']);
  await tocar('#criador .cr-pronto');
  if (await j.vis('#criador')) ruins.push('Pronto não fecha o guarda-roupa');
  await j.passo(0.2);
  deve(!ruins.length, [...new Set(ruins)].join('; '));
  return j;
}

// ---------- execução ----------
/** Reparte os cenários em grupos de até TETO_PARTE segundos: do mais demorado ao mais curto, cada um vai para o grupo em que ainda cabe. */
function partes() {
  const grupos = [];
  for (const n of Object.keys(CENARIOS).sort((a, b) => (TEMPO[b] ?? 60) - (TEMPO[a] ?? 60))) {
    const t = TEMPO[n] ?? 60;
    let g = grupos.find((o) => o.t + t <= TETO_PARTE);
    if (!g) grupos.push(g = { t: 0, nomes: [] });
    g.t += t;
    g.nomes.push(n);
  }
  return grupos;
}
/** Filtro da linha de comando: nada = todos; "camera,edicao"; "parte=3"; "lista" só mostra as partes. */
function escolhe() {
  const grupos = partes(), n = /^parte=(\d+)$/.exec(FILTRO)?.[1];
  if (n) { deve(grupos[n - 1], `parte ${n} não existe: são ${grupos.length}`); return grupos[n - 1].nomes; }
  if (!FILTRO) return Object.keys(CENARIOS);
  const nomes = FILTRO.split(','), errado = nomes.filter((k) => !CENARIOS[k]);
  deve(!errado.length, `cenário desconhecido: ${errado}. Há: ${Object.keys(CENARIOS).join(', ')}`);
  return nomes;
}

(async () => {
  if (FILTRO === 'lista' || PASTA === 'lista') {
    partes().forEach((g, i) => console.log(`parte=${i + 1}  ~${g.t} s  ${g.nomes.join(', ')}`));
    return;
  }
  const escolhidos = escolhe();
  deve(fs.existsSync(ARQUIVO), 'falta dist/index.html: rode node tools/build.mjs');
  if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
  browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const nomes = escolhidos;
  let falhas = 0;
  for (const nome of nomes) {
    const t0 = Date.now();
    const abertos = browser.contexts().length;
    let msg = '', j = null;
    erros = [];
    const relogio = new Promise((_, nao) => setTimeout(() => nao(new Error('passou de 4 minutos')), 240000).unref());
    try {
      j = await Promise.race([CENARIOS[nome](), relogio]);
    } catch (e) {
      msg = e.message.split('\n').slice(0, 3).join(' ');
      const page = browser.contexts().at(-1)?.pages()[0];
      if (PASTA && page && browser.contexts().length > abertos) await page.screenshot({ path: path.join(PASTA, `falha-${nome}.png`), timeout: 20000 }).catch(() => {});
    }
    if (erros.length) msg += `${msg ? ' + ' : ''}erros no console: ${[...new Set(erros)].slice(0, 4).join(' | ')}`;
    for (const c of browser.contexts()) await c.close().catch(() => {});
    if (msg) falhas++;
    console.log(`${msg ? 'FALHOU' : 'PASSOU'} ${nome} (${((Date.now() - t0) / 1000).toFixed(0)} s)${msg ? `: ${msg}` : ''}${!msg && j?.nota ? ` - ${j.nota}` : ''}`);
  }
  await browser.close();
  console.log(`\n${nomes.length - falhas} de ${nomes.length} cenários passaram`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
