// Teste de ponta a ponta no navegador: node tests/jogo.cjs [pasta-das-fotos] [filtro]
// Abre dist/index.html?teste, joga pelos botões e teclas de verdade e avança o tempo com __passo.
// Rode antes: node tools/build.mjs. Termina com código 1 se algum cenário falhar.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const ARQUIVO = process.env.JOGO || path.join(ROOT, 'dist/index.html'); // JOGO=outro.html testa outra versão
const URL_JOGO = `${pathToFileURL(ARQUIVO)}?teste`;
const [PASTA, FILTRO] = process.argv.slice(2);
const KEY1 = 'ilha-prototipo-v1', KEY2 = 'ilha-prototipo-v3';
// Teto por vista, contando a sombra: no zoom normal e com a câmera toda afastada.
const LIMITE = { calls: 205, tri: 580000 }, LONGE = { calls: 270, tri: 740000 };
const NPCS = ['coelho', 'raposa', 'capivara', 'gato', 'coruja', 'ovelha', 'porco', 'urso', 'cachorra'];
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
      await page.goto(URL_JOGO + url);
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
      await page.evaluate((t) => { const { door } = __jogo.world.building(t); T.ir(door.cx, door.cz, Math.PI); }, tipo);
      await j.passo(0.3);
      await page.evaluate((t) => { // um vizinho passeando na porta não atrapalha o teste
        const c = __jogo;
        if (!document.getElementById('dicaTexto').textContent.includes('entrar')) c.enterRoom(t); else c.interact.act();
      }, tipo);
      deve(await j.ate((c) => c.mode === 'dentro' && !c.switching && !c.ui.isOpen, 4) >= 0, `não entrou em ${tipo}`);
      deve(await page.evaluate(() => __jogo.interior.id) === tipo, `entrou em outro lugar, não em ${tipo}`);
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

// ---------- cenários ----------
const HUD = ['#relogio', '#dica', '#btUsar', '#btAgir', '#btModo', '#btEditar', '#editor']; // #direcional é só uma área: fica atrás de tudo
const ABAS = ['Mochila', 'Colecao', 'Mapa', 'Objetivos', 'Opcoes'];
const CENARIOS = {
  async carregar() {
    const j = await abrir({ vivo: true });
    await j.page.waitForTimeout(2500); // laço de verdade
    const s = await j.js(() => ({ calls: __jogo.renderer.info.render.calls, min: __jogo.state.minutes, npcs: __jogo.npcs.list.length, bichos: __jogo.critters.list.length }));
    deve(s.calls > 0 && s.min > 480, `o laço não está rodando: ${JSON.stringify(s)}`);
    deve(s.npcs === 9 && s.bichos >= 10 && s.bichos <= 18, `${s.npcs} vizinhos e ${s.bichos} criaturas`);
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
    deve(await j.page.locator('[data-tool]:visible').count() === 5, 'a mochila devia ter 5 ferramentas');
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

  /** Expediente: o dono chega e vai embora pela porta, e fora do horário o balcão continua servindo. */
  async expediente() {
    const j = await abrir();
    const dono = () => j.js(() => { const n = __jogo.npcs.list.find((o) => o.id === 'coruja'); return { sala: n.sala, x: n.pos.x, z: n.pos.z, staff: __jogo.interior.staff?.id }; });
    await j.js(() => { __jogo.state.minutes = 17 * 60 + 50; });
    await j.passo(1);
    await j.entrar('pharmacy');
    deve((await dono()).staff === 'coruja', 'a farmacêutica não está no balcão às 17h50');
    await j.js(() => { __jogo.player.teleport(-1.2, 1.3, 0); __jogo.state.minutes = 18 * 60; });
    await j.passo(1);
    const saindo = await dono();
    deve(saindo.sala === 'pharmacy' && !saindo.staff && saindo.x > 0.3, `não saiu andando: ${JSON.stringify(saindo)}`);
    await j.foto('16-saindo');
    deve(await j.ate((c) => !c.npcs.list.find((o) => o.id === 'coruja').sala, 8) >= 0, 'não chegou à porta');
    deve(await j.js(() => { const c = __jogo, n = c.npcs.list.find((o) => o.id === 'coruja'); return n.group.parent === c.scene && c.world.h(T.cel(n.pos.x), T.cel(n.pos.z)) > 0; }), 'não voltou para o mapa');
    // sem ninguém: o cliente se serve
    await j.js(() => { __jogo.player.teleport(0, -0.12, Math.PI); });
    const dica = await j.agir();
    deve(await j.titulo() === 'Farmacinha', `balcão vazio não abriu a loja (dica: "${dica}")`);
    await j.page.keyboard.press('Escape');
    await j.passo(0.3);
    // com o jogador dentro, a dona chega andando de manhã
    await j.js(() => { __jogo.player.teleport(-1.2, 1.3, 0); __jogo.state.minutes = 1440 + 7 * 60 + 25; });
    let chegou = -1, viu = false;
    for (let t = 0; t < 60 && chegou < 0; t++) {
      await j.passo(1);
      const d = await dono();
      if (d.sala && !d.staff) viu = true;
      if (d.staff) chegou = t;
    }
    deve(chegou >= 0, 'a dona não voltou ao balcão em 60 s');
    deve(viu, 'a dona apareceu no balcão sem entrar pela porta');
    await j.sair();
    await j.livre('depois da farmácia');
    deve(await j.js(() => { const { door } = __jogo.world.building('pharmacy'), p = __jogo.player.pos; return Math.hypot(p.x - T.X(door.cx), p.z - T.X(door.cz)) < 2.5; }), 'saiu em outra porta');
    // "Voltar para casa" funciona de dentro de uma loja; e recarregar lá dentro também
    await j.entrar('townhall');
    await j.js(() => { __jogo.goHome(); });
    deve(await j.ate((c) => c.mode === 'fora' && !c.switching && !c.ui.isOpen, 4) >= 0, 'Voltar para casa falhou na prefeitura');
    await j.entrar('grocer');
    await j.recarregar();
    deve(await j.js(() => { const { door } = __jogo.world.building('grocer'), p = __jogo.player.pos; return __jogo.mode === 'fora' && Math.hypot(p.x - T.X(door.cx), p.z - T.X(door.cz)) < 1; }), 'recarregar na loja não voltou à porta dela');
    await j.livre('depois de recarregar');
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
        await j.page.keyboard.press('Escape');
        await j.passo(0.2);
      }
    }
    deve(!ruins.length, ruins.join('; '));
    // presente para o último vizinho
    await j.js(() => { __jogo.state.inv.bouquet = 1; });
    const antes = await j.js(() => __jogo.state.friendship.cachorra);
    await j.js(() => __jogo.interact.useItem('bouquet'));
    await j.passo(0.3);
    await j.conversar(/./);
    deve(await j.js((a) => !__jogo.state.inv.bouquet && __jogo.state.friendship.cachorra > a, antes), 'o buquê não virou presente');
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

  async guardaroupa() {
    const j = await abrir();
    await j.js(() => { __jogo.enterHouse(); }); // sem esperar: só anda com __passo
    deve(await j.ate((c) => c.mode === 'dentro' && !c.switching && !c.ui.isOpen, 4) >= 0, 'não entrou em casa');
    await j.js(() => { const p = __jogo.interior.interactables.find((o) => o.id === 'wardrobe'); __jogo.player.teleport(p.x, p.z, Math.PI); });
    await j.agir();
    deve(await j.titulo() === 'Guarda-roupa', `abriu "${await j.titulo()}"`);
    const estilos = [['Olhos', 'eyes', 8], ['Cabelo', 'hair', 11], ['Blusa', 'top', 8], ['Calça', 'bottom', 6]];
    const ruins = [];
    const abas = await j.page.locator('#corpo .abas button').allTextContents();
    deve(abas.length === 4, `abas: ${abas}`);
    for (let a = 0; a < 4; a++) {
      const [, slot, n] = estilos[a];
      await j.page.locator('#corpo .abas button').nth(a).click();
      await j.passo(0.1);
      const botoes = j.page.locator('#corpo .estilos button');
      if (await botoes.count() !== n) ruins.push(`${slot}: ${await botoes.count()} estilos, esperado ${n}`);
      const vistos = new Set();
      for (let i = 0; i < await botoes.count(); i++) {
        await botoes.nth(i).click();
        await j.passo(0.3);
        vistos.add(await j.js((s) => __jogo.state.look[s], slot));
        if (slot === 'eyes' || slot === 'hair') await j.foto(`10-${slot}-${i}`);
      }
      if (vistos.size !== await botoes.count()) ruins.push(`${slot}: só ${vistos.size} estilos aplicados`);
      await j.page.locator('#corpo .cores button').nth(3).click();
      await j.passo(0.2);
    }
    deve(!ruins.length, ruins.join('; '));
    await j.foto('10-visual');
    const look = await j.js(() => JSON.stringify(__jogo.state.look));
    await j.page.keyboard.press('Escape');
    await j.passo(0.3);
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

  async desempenho() {
    const j = await abrir({ viewport: { width: 1280, height: 720 } });
    const linhas = await j.js(async () => {
      const c = __jogo, w = c.world, out = [];
      const pontos = { inicio: w.spawn, ...w.points };
      for (const longe of [false, true]) { // zoom normal primeiro; depois a câmera fica no mais longe
        if (longe) for (let i = 0; i < 20; i++) c.cam.zoom(1);
        for (const hora of [11, 21]) {
          c.state.minutes = hora * 60;
          await __passo(1);
          for (const [nome, p] of Object.entries(pontos)) {
            T.ir(p.cx, p.cz, 0);
            await __passo(0.4);
            c.cam.snap();
            await __passo(0.1);
            const { calls, triangles } = c.renderer.info.render;
            out.push({ nome: `${nome} ${hora}h${longe ? ' longe' : ''}`, calls, tri: triangles });
          }
        }
      }
      return out;
    });
    const maior = (k) => [...linhas].sort((a, b) => b[k] - a[k]).slice(0, 3).map((l) => `${l.nome} ${l[k]}`).join(', ');
    j.nota = `mais calls: ${maior('calls')} | mais tri: ${maior('tri')}`;
    await j.js(() => { const p = __jogo.world.points.vila; __jogo.state.minutes = 660; T.ir(p.cx, p.cz, 0); });
    await j.passo(2);
    await j.foto('12-vila');
    const cheios = linhas.filter((l) => { const t = l.nome.endsWith('longe') ? LONGE : LIMITE; return l.calls > t.calls || l.tri > t.tri; });
    deve(!cheios.length, `${cheios.length} de ${linhas.length} vistas (${cheios.filter((l) => !l.nome.endsWith('longe')).length} no zoom normal) (${cheios.slice(0, 3).map((l) => `${l.nome} ${l.calls}/${l.tri}`).join(", ")}) acima de ${LIMITE.calls} calls / ${LIMITE.tri} tri; ${j.nota}`);
    return j;
  },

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
      const c = __jogo, m = c.combate.monstros.lista.find((o) => o.tipo === 'mob_cacto');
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
};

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
    await conferir(`aba ${aba}`, ['#fechar', '#marcadores', aba === 'Mapa' ? '#corpo canvas' : '#corpo', ...ABAS.map((a) => `#aba${a}`)]);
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
  await conferir('guarda-roupa', ['#fechar', '#corpo .abas', '#corpo .rola']);
  await tocar('#fechar');
  await j.passo(0.2);
  deve(!ruins.length, [...new Set(ruins)].join('; '));
  return j;
}

// ---------- execução ----------
(async () => {
  deve(fs.existsSync(ARQUIVO), 'falta dist/index.html: rode node tools/build.mjs');
  if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
  browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const nomes = Object.keys(CENARIOS).filter((n) => !FILTRO || FILTRO.split(',').includes(n));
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
