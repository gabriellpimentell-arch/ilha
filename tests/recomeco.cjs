// Joga a Ilha do Recomeço no navegador, com teclas e botões de verdade: node tests/recomeco.cjs [pasta-fotos] [até a etapa] [inteira]
// Rode antes: node tools/build.mjs. JOGO=outro.html testa outra versão. Um erro não para o roteiro: ele é anotado e o passo é forçado, para ver o resto.
// "inteira": sem atalho nenhum. Corta, quebra, cata, faz, planta e entrega tudo pelas teclas (use com a etapa `casa`).
// "toque:390x844": celular desse tamanho, só com o direcional e os botões da tela (use com a etapa `prefeitura`).
// O que se repete (derrubar 20 árvores) é dado pela mochila depois de feito uma vez à mão.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const ARQUIVO = process.env.JOGO || path.join(__dirname, '../dist/index.html');
const [PASTA, ATE, MODO] = process.argv.slice(2), INTEIRA = MODO === 'inteira', TOQUE = /^toque:(\d+)x(\d+)$/.exec(MODO ?? '')?.slice(1).map(Number);
const erros = [];
const erra = (msg) => { erros.push(msg); console.log(`ERRO ${msg}`); };

function naPagina() {
  const N = 64, X = (c) => c - N / 2 + 0.5, cel = (v) => Math.floor(v + N / 2);
  const tecla = (tipo, code) => window.dispatchEvent(new KeyboardEvent(tipo, { code, key: code, bubbles: true }));
  const T = (window.T = {
    X, cel, desceu: new Set(),
    /** Dedo de verdade não segura com os quadros parados: manda o evento de toque no meio do botão, conferindo que nada o tapa. */
    dedo(e, tipo, dx = 0, dy = 0) {
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * (e.id === 'direcional' ? 0.6 : 0.5), em = document.elementFromPoint(x, y);
      if (tipo === 'pointerdown' && em && !e.contains(em)) console.error(`#${e.id} tapado por ${em.id || em.className}`);
      e.dispatchEvent(new PointerEvent(tipo, { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x + dx, clientY: y + dy, bubbles: true }));
    },
    pau: false,
    segura(quer) {
      if (window.TOQUE) {
        const z = document.getElementById('direcional'), x = quer.has('KeyD') - quer.has('KeyA'), y = quer.has('KeyS') - quer.has('KeyW');
        if (!x && !y) { if (T.pau) T.dedo(z, 'pointerup'); T.pau = false; return; }
        if (!T.pau) T.dedo(z, 'pointerdown');
        T.pau = true;
        T.dedo(z, 'pointermove', x * 60, y * 60);
        return;
      }
      for (const k of T.desceu) if (!quer.has(k)) { tecla('keyup', k); T.desceu.delete(k); }
      for (const k of quer) if (!T.desceu.has(k)) { tecla('keydown', k); T.desceu.add(k); }
    },
    /** Teclas que levam o corpo nessa direção do mundo, com a câmera como estiver. */
    rumo(dx, dz) {
      const a = __jogo.cam.yaw ?? 0, x = dx * Math.cos(a) - dz * Math.sin(a), z = dz * Math.cos(a) + dx * Math.sin(a), m = Math.hypot(x, z) || 1, s = new Set();
      if (x / m > 0.38) s.add('KeyD'); if (x / m < -0.38) s.add('KeyA');
      if (z / m > 0.38) s.add('KeyS'); if (z / m < -0.38) s.add('KeyW');
      return s;
    },
    /** Anda pelo teclado até a célula; devolve '' ou o motivo de não chegar. */
    async anda(cx, cz, folga = 0.3) {
      const c = __jogo, p = c.player;
      for (let vez = 0; vez < 4; vez++) {
        const rota = c.world.path(...p.cell(), cx, cz);
        if (!rota) { T.segura(new Set()); return `sem caminho de ${p.cell()} até ${cx},${cz}`; }
        let preso = 0;
        for (const [i, [x, z]] of rota.entries()) {
          const tol = i === rota.length - 1 ? folga : 0.45;
          for (let n = 0; n < 60 && preso < 25; n++) {
            const dx = X(x) - p.pos.x, dz = X(z) - p.pos.z;
            if (Math.hypot(dx, dz) < tol) break;
            const x0 = p.pos.x, z0 = p.pos.z;
            const r = T.rumo(dx, dz);
            if (rota.length - i > 6) r.add('ShiftLeft');
            T.segura(r);
            await __passo(0.07);
            if (Math.hypot(p.pos.x - x0, p.pos.z - z0) < 0.01) preso++; else preso = 0;
          }
          if (preso >= 25) break;
        }
        T.segura(new Set());
        await __passo(0.3);
        if (Math.hypot(X(cx) - p.pos.x, X(cz) - p.pos.z) < 0.75) return '';
      }
      return `parou em ${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)} indo para ${cx},${cz} ${JSON.stringify({ travado: p.locked, ocupado: p.busy, janela: c.ui.isOpen, faz: p.rig.playing, troca: !!c.switching, foco: document.activeElement?.id || document.activeElement?.tagName })}`;
    },
    async vira(dx, dz) {
      const p = __jogo.player, quer = Math.atan2(dx, dz);
      for (let i = 0; i < 12; i++) {
        const d = Math.atan2(Math.sin(quer - p.rot), Math.cos(quer - p.rot));
        if (Math.abs(d) < 0.35) break;
        T.segura(T.rumo(dx, dz));
        await __passo(0.034);
      }
      T.segura(new Set());
      await __passo(0.25);
    },
    /** Fica ao lado do objeto (do lado mais perto) e olha para ele. */
    async junto(cx, cz) {
      const c = __jogo, w = c.world;
      const lados = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([a, b]) => [a, b, w.canStep && w.path(...c.player.cell(), cx + a, cz + b)]).filter(([, , r]) => r).sort((a, b) => a[2].length - b[2].length);
      if (!lados.length) return `nada livre ao lado de ${cx},${cz}`;
      const [a, b] = lados[0], r = await T.anda(cx + a, cz + b, 0.25);
      if (r) return r;
      await T.vira(-a, -b);
      return '';
    },
    perto(teste) {
      const c = __jogo, p = c.player.pos;
      return c.world.objects.filter(teste).map((o) => [Math.hypot(X(o.cx) - p.x, X(o.cz) - p.z), o]).sort((a, b) => a[0] - b[0]).map(([, o]) => o)
        .find((o) => [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([a, b]) => c.world.path(...c.player.cell(), o.cx + a, o.cz + b)));
    },
  });
}

(async () => {
  if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext(TOQUE ? { viewport: { width: TOQUE[0], height: TOQUE[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1024, height: 640 } })).newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => erra(`exceção: ${e.stack?.split('\n').slice(0, 3).join(' | ')}`));
  page.on('console', (m) => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|software|GL Driver/i.test(t)) erra(`console: ${t.slice(0, 260)}`); });
  await page.addInitScript((t) => {
    window.requestAnimationFrame = () => 0;
    window.TOQUE = t;
    if (t) Element.prototype.setPointerCapture = () => {}; // o dedo de mentira não se prende
  }, !!TOQUE);
  const toca = (alvo) => (TOQUE ? alvo.tap() : alvo.click());
  const ve = (id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.closest('[hidden]') && e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none'; }, id);
  const dedo = (tipo) => page.evaluate((t) => T.dedo(document.getElementById('btUsar'), t), tipo);
  /** O teclado; no celular, o botão da tela que faz o mesmo. */
  const kb = !TOQUE ? page.keyboard : {
    async down(k) { if (k !== 'Space') return; if (await ve('btUsar')) await dedo('pointerdown'); else erra('no toque, Usar não está na tela'); },
    async up(k) { if (k === 'Space' && await ve('btUsar')) await dedo('pointerup'); },
    async press(k) {
      if (k === 'KeyE') { if (await ve('conversa')) await page.locator('#fala').tap(); else if (await ve('btAgir')) await page.locator('#btAgir').tap(); else erra('no toque, Agir não está na tela'); } else if (k === 'Space') { await kb.down(k); await kb.up(k); } else if (k === 'KeyI') { await page.locator('#relogio').tap(); await page.evaluate(() => __passo(0.1)); await page.locator('#abaMochila').tap(); } else if (k === 'Escape') { if (await ve('fechar')) await page.locator('#fechar').tap(); } else if (/^Digit/.test(k)) { await page.locator('#btFerramentas').tap(); await page.evaluate(() => __passo(0.1)); await page.locator(`[data-tool=${['hand', 'shovel', 'can', 'net', 'rod', 'hoe', 'axe', 'pick'][k.at(-1) - 1]}]`).first().tap(); } else erra(`toque: ${k}?`);
    },
  };
  const js = (f, a) => page.evaluate(f, a), passo = (s) => js((v) => __passo(v), s), tecla = async (k, s = 0.2) => { await kb.press(k); await passo(s); };
  let n = 0;
  const foto = async (nome) => { if (!PASTA) return; await js(async () => { window.VE = true; await __passo(0.034); window.VE = false; }); await page.waitForTimeout(300); await page.screenshot({ path: path.join(PASTA, `${String(++n).padStart(2, '0')}-${nome}.png`) }); };
  const abre = async (url) => {
    await page.goto(`${pathToFileURL(ARQUIVO)}?teste&ilha=historia${url}`, { timeout: 60000 });
    await page.waitForFunction(() => !document.getElementById('erro').hidden || (window.__jogo?.ui && document.getElementById('carregando').hidden), null, { timeout: 90000, polling: 100 });
    if (await js(() => !document.getElementById('erro').hidden)) throw new Error(await js(() => document.getElementById('erroTexto').textContent));
    await js(naPagina);
    await js(() => { const r = __jogo.renderer, d = r.render; r.render = (...a) => { if (window.VE) d.apply(r, a); }; }); // só desenha para as fotos: sem placa de vídeo, desenhar é 9/10 do tempo
    await js(() => { // guarda os avisos, que somem sozinhos
      window.AVISOS = [];
      new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((a) => a.textContent && AVISOS.push(a.textContent)))).observe(document.getElementById('avisos'), { childList: true, subtree: true });
    });
  };
  const avisos = () => js(() => AVISOS.splice(0).join(' / '));
  const hud = () => js(() => {
    const v = (id) => { const e = document.getElementById(id); return e && !e.hidden && getComputedStyle(e).display !== 'none' ? e.textContent.trim() : ''; };
    return { dica: v('dica') || v('btAgir'), usar: v('btUsar'), unica: v('dicaUnica'), pensa: v('pensamento'), cartao: v('cartao'), janela: v('fundo') && document.getElementById('titulo').textContent };
  });
  const missoes = () => js(() => __jogo.historia.missoes().map((m) => `${m.id}${m.nova ? ' (nova)' : ''}: ${m.metas.map((x) => `${x.texto} ${x.tem}/${x.precisa}`).join('; ')}`).join(' || '));
  const feita = (id) => js((i) => __jogo.historia.feita(i), id), aberta = (id) => js((i) => __jogo.historia.aberta(i), id);
  const inv = (id) => js((i) => __jogo.state.inv[i] ?? 0, id);
  const daDeGraca = (o) => js((l) => { for (const k in l) { const f = l[k] - (__jogo.state.inv[k] ?? 0); if (f > 0) __jogo.systems.addItem(k, f); } }, o);
  /** Passa as falas com a tecla; escolhe pelo texto. Devolve o que foi dito. */
  const conversa = async (...quer) => {
    const dito = [];
    for (let i = 0; i < 40; i++) {
      await passo(0.15);
      const c = await js(() => { const e = document.getElementById('conversa'); return e.hidden ? null : { fala: document.getElementById('fala').textContent, ops: [...document.querySelectorAll('#escolhas button')].map((b) => b.textContent.trim()) }; });
      if (!c) return dito;
      if (dito.at(-1) !== c.fala) dito.push(c.fala);
      if (c.ops.length) {
        const k = Math.max(0, c.ops.findIndex((t) => quer.some((q) => t.includes(q))));
        dito.push(`[${c.ops.join(' | ')}] > ${c.ops[k]}`);
        await toca(page.locator('#escolhas button').nth(k));
      } else await kb.press('KeyE');
    }
    erra('a conversa não termina');
    return dito;
  };
  const anda = async (x, z) => { const r = await js(([a, b]) => T.anda(a, b), [x, z]); if (r) erra(`andando: ${r}`); return !r; };
  const junto = async (o) => { const r = await js(([a, b]) => T.junto(a, b), [o.cx, o.cz]); if (r) erra(`andando até ${o.type}: ${r}`); return !r; };
  const perto = (src) => js((s) => { const o = T.perto(new Function('o', `return ${s}`)); return o && JSON.parse(JSON.stringify(o)); }, src);
  /** Segura Usar até a condição valer; devolve s de jogo ou -1. */
  const usa = async (cond, max = 6) => {
    await kb.down('Space');
    const t = await js(async ([c, m]) => { const f = new Function(`return ${c}`); for (let s = 0; s <= m; s += 0.1) { if (f()) return s; await __passo(0.1); } return -1; }, [cond, max]);
    await kb.up('Space');
    await passo(0.6);
    return t;
  };
  const janela = () => js(() => (document.getElementById('fundo').hidden ? '' : document.getElementById('titulo').textContent));
  const fecha = async () => { for (let i = 0; i < 3 && await janela(); i++) await tecla('Escape', 0.3); };
  const prefeito = async (...quer) => {
    const d = await js(() => { const { door } = __jogo.world.building('townhall'); return door; });
    if (await js(() => __jogo.mode) === 'fora') {
      if (!await anda(d.cx, d.cz)) return [];
      await js(() => T.vira(0, -1));
      const dica = (await hud()).dica;
      if (!/entrar/i.test(dica)) erra(`na porta da prefeitura, Agir diz "${dica}"`);
      await tecla('KeyE');
      for (let i = 0; i < 30 && await js(() => __jogo.mode !== 'dentro' || __jogo.switching); i++) { await passo(0.2); await page.waitForTimeout(60); }
      if (await js(() => __jogo.mode) !== 'dentro') { erra('não entrou na prefeitura'); await js(() => __jogo.enterRoom('townhall')); for (let i = 0; i < 20; i++) { await passo(0.2); await page.waitForTimeout(60); } }
    }
    await passo(0.4);
    // dentro: anda para o norte pelo teclado até a conversa aparecer
    await js(async () => { for (let i = 0; i < 60 && !/Conversar/.test(document.getElementById('dicaTexto').textContent); i++) { const n = __jogo.npcs.list.find((v) => v.id === 'capivara'), p = __jogo.player.pos; T.segura(T.rumo(n.pos.x - p.x, n.pos.z - p.z)); await __passo(0.1); } T.segura(new Set()); await __passo(0.3); });
    const h = await hud();
    if (!/Conversar/.test(h.dica)) erra(`dentro da prefeitura, sem "Conversar": ${JSON.stringify(h)}`);
    await foto('sala-da-prefeitura');
    await kb.press('KeyE');
    await passo(0.6);
    await foto('conversa');
    return conversa(...quer);
  };
  const sai = async () => {
    await fecha();
    if (await js(() => __jogo.mode) !== 'dentro') return;
    await js(async () => { const { exit } = __jogo.interior; for (let i = 0; i < 60 && !/Sair|sair/.test(document.getElementById('dicaTexto').textContent); i++) { const p = __jogo.player.pos; T.segura(T.rumo(exit.x - p.x, exit.z - p.z)); await __passo(0.1); } T.segura(new Set()); await __passo(0.2); });
    await tecla('KeyE');
    for (let i = 0; i < 30 && await js(() => __jogo.mode !== 'fora' || __jogo.switching); i++) { await passo(0.2); await page.waitForTimeout(60); }
    if (await js(() => __jogo.mode) !== 'fora') { erra('não saiu da prefeitura'); await js(() => __jogo.leaveHouse()); await passo(3); await page.waitForTimeout(500); await passo(1); }
  };
  const obraDe = async (tipo, dono) => { // vai até a obra e abre a plaquinha
    const p = await js(([t, d]) => {
      const c = __jogo, b = c.world.buildingOf(t, d); if (!b) return null;
      const cand = [];
      for (let z = b.obj.cz - 1; z < b.obj.cz + 8; z++) for (let x = b.obj.cx - 1; x < b.obj.cx + 9; x++) {
        for (const [a, e] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) if (c.world.objectAt(x + a, z + e) === b.obj && !c.world.blocked(x, z) && !(x === b.door.cx && z === b.door.cz)) { const r = c.world.path(...c.player.cell(), x, z); if (r) cand.push([r.length + (Math.abs(x - b.door.cx) < 2 ? 6 : 0), x, z, a, e]); }
      }
      return cand.sort((m, q) => m[0] - q[0])[0]?.slice(1);
    }, [tipo, dono]);
    if (!p) { erra(`${tipo}: obra não existe ou não se alcança`); return false; }
    await anda(p[0], p[1]);
    await js(([a, b]) => T.vira(a, b), p.slice(2));
    // uma flor ou galho ali do lado pode passar na frente: a pessoa colhe e aperta de novo
    for (let i = 0; i < 3 && !/obra/i.test((await hud()).dica); i++) { console.log(`   (ao lado da obra ${tipo}, Agir foi "${(await hud()).dica}")`); await tecla('KeyE', 1.4); }
    const h2 = (await hud()).dica;
    if (!/obra/i.test(h2)) erra(`ao lado da obra ${tipo}, Agir diz "${h2}"`);
    await tecla('KeyE', 0.4);
    if (!await janela()) { erra(`a plaquinha de ${tipo} não abriu`); return false; }
    return true;
  };
  const material = (tipo, dono) => js(([t, d]) => Object.fromEntries(__jogo.obra.falta(__jogo.world.buildingOf(t, d).obj).map((m) => [m.id, m.precisa - m.tem])), [tipo, dono]);
  const constroi = async (tipo, dono) => {
    await da(await material(tipo, dono));
    if (!await obraDe(tipo, dono)) return;
    await foto(`obra-${tipo}`);
    await toca(page.locator('[data-obra=entregar]'));
    await passo(0.6);
    await foto(`pronta-${tipo}`);
    if (await js(([t, d]) => !!__jogo.world.buildingOf(t, d).obj.obra, [tipo, dono])) erra(`${tipo}: entregou tudo e não ficou pronta`);
    await fecha();
    await passo(3);
    await foto(`festa-${tipo}`);
    const d = await conversa(); if (d.length) console.log('festa:', d.join(' / '));
    await passo(1.5);
  };
  /** O terreno na mão: acha um lugar e finca com Usar, virado para ele. */
  const finca = async (lote) => {
    const na = await js((l) => __jogo.state.hold === l && __jogo.state.tool === 'hand', lote);
    if (!na) { erra(`${lote} não veio para a mão`); await js((l) => { __jogo.state.tool = 'hand'; __jogo.state.hold = l; }, lote); }
    // procura, por perto, uma célula e um lado em que o plano dá certo
    const s = await js((l) => __jogo.obra.sugere(l), lote);
    if (!s) { erra(`${lote}: sem lugar`); return; }
    const onde = await js(async ([l, at]) => {
      const c = __jogo, t = (await c.obra) && at, livre = [];
      for (let r = 0; r < 14; r++) for (let z = t.cz - r; z <= t.cz + r; z++) for (let x = t.cx - r; x <= t.cx + r; x++) if (Math.max(Math.abs(x - t.cx), Math.abs(z - t.cz)) === r && c.world.h(x, z) === 1 && !c.world.blocked(x, z) && c.world.path(...c.player.cell(), x, z)) livre.push([x, z]);
      return livre;
    }, [lote, s]);
    if (lote === 'lote_porto') { // de frente para o mar e na distância certa: a mesma conta de lotAhead (buildings.js)
      const certo = await js(() => {
        const c = __jogo, w = c.world, l = [];
        for (let z = 1; z < 63; z++) for (let x = 1; x < 63; x++) if (w.h(x, z) && !w.blocked(x, z)) for (const [dx, dz, rot] of [[0, 1, 2], [1, 0, 3], [0, -1, 0], [-1, 0, 1]]) {
          const a = x + dx, b = z + dz, at = dx ? { cx: dx > 0 ? a + 1 : a - 2, cz: b - 1 } : { cx: a - 1, cz: dz > 0 ? b + 1 : b - 2 };
          if (!c.obra.canPor('lote_porto', at, rot).ok) continue;
          const r = w.path(...c.player.cell(), x, z);
          if (r) l.push([r.length, x, z, dx, dz]);
        }
        return l.sort((p, q) => p[0] - q[0])[0];
      });
      if (certo) { await anda(certo[1], certo[2]); await js(([a, b]) => T.vira(a, b), certo.slice(3)); await foto('terreno-lote_porto'); await usa("!__jogo.state.inv.lote_porto", 1.6); if (!await inv(lote)) return; }
    }
    for (const [x, z] of onde.slice(0, 12)) {
      if (await js(([a, b]) => T.anda(a, b), [x, z])) continue;
      for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        await js(([p, q]) => T.vira(p, q), [a, b]);
        await foto(`terreno-${lote}`);
        await usa(`!__jogo.state.inv['${lote}']`, 1.6);
        if (!await inv(lote)) return;
      }
    }
    erra(`${lote}: em ${Math.min(12, onde.length)} lugares sugeridos não deu para fincar com Usar (${await avisos()})`);
    await js(([l, at]) => __jogo.obra.por(l, at, at.rot), [lote, s]);
  };
  const faz = async (id, uma = false) => {
    if (await janela() !== 'Fazer') return;
    const b = page.locator(`[data-receita=${id}]`);
    if (!await b.count()) { erra(`a receita ${id} não aparece em Fazer`); return; }
    await toca(b); await passo(0.1);
    await toca(uma ? page.locator('[data-fazer]').first() : page.locator('[data-fazer]').last()); await passo(0.3);
  };
  const bancada = async () => { const b = await perto("o.type === 'bancada'"); if (!b) { erra('cadê a bancada?'); return false; } await junto(b); const h = await hud(); if (!/bancada/i.test(h.dica)) erra(`ao lado da bancada, Agir diz "${h.dica}"`); await tecla('KeyE', 0.4); return await janela() === 'Fazer' || (erra('Fazer não abriu'), false); };

  let canteiro = null;
  // ---------- modo inteira: tudo pelas próprias mãos ----------
  const VIRA = { tabua: ['tronco', 1, 2], tijolo: ['pedra', 2, 1], prego: ['ferro', 1, 4], tinta: ['beterraba', 2, 1], corda: ['fibra', 2, 1] };
  const empunha = async (id, n) => { if (await js(() => __jogo.state.tool) !== id) await tecla(`Digit${n}`); if (await js(() => __jogo.state.tool) !== id) erra(`a tecla ${n} não pega ${id}`); };
  const pular = []; // o que Agir não alcança porque outra coisa ao lado passa na frente
  const pega = async (teste) => {
    const o = await perto(`(${teste}) && ![${pular}].includes(o.id)`);
    if (!o || !await junto(o)) return false;
    const { dica } = await hud();
    await tecla('KeyE', 1.3);
    if (await janela()) { console.log(`   (de frente para ${o.type} em ${o.cx},${o.cz}, Agir foi "${dica}")`); pular.push(o.id); await fecha(); }
    return true;
  };
  const bate = async (o, id, n) => { // derruba e tira o resto
    await empunha(id, n);
    if (!await junto(o)) return false;
    const t = await usa(`__jogo.world.find(${o.id})?.corte !== undefined`, 9);
    if (t < 0) { erra(`${o.type} não caiu com ${id}`); return false; }
    await usa(`!__jogo.world.find(${o.id})`, 5);
    return true;
  };
  async function junta(id, n) {
    for (let voltas = 0; await inv(id) < n && voltas < 60; voltas++) {
      if (VIRA[id]) {
        const [de, pede, rende] = VIRA[id], vezes = Math.ceil((n - await inv(id)) / rende);
        if ((id === 'tijolo' || id === 'prego') && !await js(() => __jogo.historia.temFerramenta('pick'))) await picareta();
        if (!await junta(de, vezes * pede) || !await bancada()) return false;
        for (let k = 0; k < vezes; k++) { await faz(id, true); }
        await fecha();
        continue;
      }
      let ok = false;
      if (id === 'tronco') { const o = await perto("['tree','pine','palm'].includes(o.type) && o.corte === undefined && (o.stage ?? 2) === 2"); ok = !!o && await bate(o, 'axe', 7); } else if (id === 'galho') ok = await pega("o.type === 'galho' || o.type === 'banco_quebrado'");
      else if (id === 'pedra') { ok = await pega("o.type.startsWith('entulho_') || o.type === 'pedrinha' || o.type === 'coluna_caida'"); if (!ok) { if (!await js(() => __jogo.historia.temFerramenta('pick'))) await picareta(); const o = await perto("o.type === 'rock' && o.corte === undefined"); ok = !!o && await bate(o, 'pick', 8); } } else if (id === 'ferro') { if (!await js(() => __jogo.historia.temFerramenta('pick'))) await picareta(); const o = await perto("o.type === 'rock' && o.corte === undefined"); ok = !!o && await bate(o, 'pick', 8); } else if (id === 'vidro') ok = await pega("o.type === 'vidrinho'");
      else if (id === 'fibra') ok = await pega("o.type === 'bush' && o.sacudida !== __jogo.state.day && o.stage === undefined");
      else if (id === 'shell') ok = await pega("o.type === 'shell'");
      if (!ok) { erra(`sem atalho: não achei de onde tirar ${id} (${await inv(id)} de ${n}, dia ${await js(() => __jogo.state.day)})`); return false; }
    }
    return await inv(id) >= n;
  }
  async function picareta() { await junta('galho', 2); await junta('pedra', 3); if (await bancada()) { await faz('pick'); await fecha(); } }
  const da = async (o) => { if (!INTEIRA) return daDeGraca(o); for (const id of Object.keys(o).sort((a, b) => !!VIRA[b] - !!VIRA[a])) await junta(id, o[id]); };
  const quando = () => js(() => `dia ${__jogo.state.day}, ${__jogo.systems.clock()}`);
  const OFF = INTEIRA ? [-3, -2, -1, 0, 1, 2, 3, 4] : [-1, 0, 1];

  const ETAPAS = {
    async abertura() {
      await abre('&abertura');
      for (const t of [0.5, 2.2, 1.2, 1.5, 1.5, 2.5, 2.5]) { await passo(t); await foto('abertura'); }
      await passo(6);
      const s = await js(() => ({ locked: __jogo.player.locked, abriu: __jogo.state.historia.abriu, veu: !!document.getElementById('palpebras') }));
      if (s.locked || !s.abriu || s.veu) erra(`a abertura não soltou o jogador: ${JSON.stringify(s)}`);
      console.log('hud', JSON.stringify(await hud()));
      await foto('solto');
    },
    async prefeito() {
      const p = await perto("o.type === 'palm'");
      if (p && await junto(p)) { if (!TOQUE) await tecla('Space', 0.5); // no toque não há botão sem ferramenta
        console.log('sem machado:', await avisos(), JSON.stringify(await hud())); }
      const d = await js(() => __jogo.world.building('townhall').door);
      await anda(d.cx, d.cz + 3);
      await foto('prefeitura-em-ruinas');
      console.log((await prefeito()).join('\n   '));
      if (!await aberta('bancada')) erra('a conversa não abriu a missão da bancada');
      await passo(1); await foto('machadinho'); await passo(2);
      console.log('hud', JSON.stringify(await hud()), await js(() => __jogo.state.tool), await avisos());
      await sai();
      await foto('fora-com-machadinho');
    },
    async arvore() {
      const antes = await inv('tronco');
      const a = await perto("['tree','pine'].includes(o.type) && o.corte === undefined");
      await junto(a);
      console.log('hud', JSON.stringify(await hud()));
      await kb.down('Space'); await passo(0.35); await foto('machadada'); await kb.up('Space');
      const t = await usa(`__jogo.world.find(${a.id})?.corte !== undefined`, 8);
      if (t < 0) erra('a árvore não caiu em 8 s de Usar segurado');
      if (await inv('tronco') !== antes + 4) erra(`a árvore deu ${await inv('tronco') - antes} troncos, não 4`);
      await foto('arvore-caiu');
      console.log('avisos', await avisos(), JSON.stringify(await hud()));
    },
    async bancada() {
      await tecla('KeyI', 0.4); await page.waitForTimeout(400); await foto('mochila');
      if (!await page.locator('#corpo button:visible').filter({ hasText: /bancada/i }).count()) { erra('com 4 troncos, a mochila abre sem mostrar "Montar bancada" (só depois de tocar num tronco)'); await toca(page.locator('#corpo [data-item=tronco]')); await passo(0.2); }
      const b = page.locator('#corpo button:visible').filter({ hasText: /bancada/i });
      if (!await b.count()) { erra('a mochila não mostra "Montar bancada"'); await fecha(); await js(() => __jogo.oficina.fazer('bancada', 1)); } else { await toca(b.first()); await passo(0.4); await foto('montar-bancada'); if (await page.locator('[data-fazer]:visible').count()) { await toca(page.locator('[data-fazer]:visible').first()); await passo(0.3); } }
      await fecha();
      if (await js(() => __jogo.state.hold) !== 'bancada') { erra(`a bancada não foi para a mão (${await js(() => JSON.stringify([__jogo.state.hold, __jogo.state.inv]))})`); await js(() => { __jogo.state.tool = 'hand'; __jogo.state.hold = 'bancada'; }); }
      for (const v of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { await js(([a, c]) => T.vira(a, c), v); await usa("__jogo.world.objects.some((o) => o.type === 'bancada')", 1.5); if (await js(() => __jogo.world.objects.some((o) => o.type === 'bancada'))) break; }
      await foto('bancada-no-chao');
      await passo(2);
      if (!await feita('bancada')) erra(`a missão da bancada não fechou: ${await missoes()}`);
      console.log('avisos', await avisos(), JSON.stringify(await hud()));
    },
    async tabuas() {
      await da({ tronco: 3 });
      if (!await bancada()) return;
      await foto('fazer');
      await faz('tabua');
      if (!await inv('tabua')) erra('fazer tábua não deu tábua');
      await foto('tabuas');
      await fecha();
      console.log('avisos', await avisos());
    },
    async entulho() {
      console.log((await prefeito('')).join('\n   '));
      if (!await aberta('prefeitura')) erra('não abriu a missão da prefeitura');
      await sai();
      for (let i = 0; i < 8; i++) {
        const e = await perto("o.type.startsWith('entulho_')");
        if (!e || !await junto(e)) break;
        if (i === 0) { await foto('entulho'); console.log('hud', JSON.stringify(await hud())); }
        await tecla('KeyE', 1.4);
        if (await js((id) => !!__jogo.world.find(id), e.id)) erra(`Agir não recolheu ${e.type} em ${e.cx},${e.cz} (${(await hud()).dica})`);
      }
      await passo(1.2);
      console.log('avisos', await avisos(), await missoes());
    },
    async prefeitura() {
      if (await obraDe('townhall')) { await foto('plaquinha-vazia'); await toca(page.locator('[data-obra=entregar]')); await passo(0.5); await foto('entrega-parcial'); await fecha(); }
      await constroi('townhall');
      await passo(2);
      if (!await feita('prefeitura')) erra(`a missão da prefeitura não fechou: ${await missoes()}`);
      console.log('avisos', await avisos(), JSON.stringify(await hud()));
    },
    async terreno() {
      console.log((await prefeito('')).join('\n   '));
      if (!await aberta('terreno')) erra('não abriu a missão do terreno');
      await sai(); await finca('lote_casa');
      await passo(2); console.log('festa:', (await conversa()).join(' / ')); await passo(1.5); await foto('terreno-fincado');
      if (!await feita('terreno') || !await aberta('casa')) erra(`terreno fincado e a casa não abriu: ${await missoes()}`);
      if (await obraDe('house')) { const t = await janela(); if (t !== 'Construa sua casa') erra(`a plaquinha diz "${t}"`); await foto('construa-sua-casa'); await fecha(); }
      console.log('avisos', await avisos(), JSON.stringify(await hud()));
    },
    async enxada() {
      await da(INTEIRA ? { ferro: 2, galho: 3, pedra: 2 } : { galho: 6, pedra: 6, ferro: 3 });
      if (await bancada()) { await faz('hoe'); await foto('enxada-feita'); await faz('can'); await fecha(); }
      const h = await js(() => __jogo.historia.ferramentas());
      for (const f of ['hoe', 'can']) if (!h.includes(f)) { erra(`não fez ${f}`); await js((x) => __jogo.historia.ganha(x), f); }
      const l = await js((off) => { const c = __jogo, w = c.world, p = c.player.cell(); let m = null; for (let z = 3; z < 60; z++) for (let x = 3; x < 60; x++) if (off.every((i) => x + i < 63 && w.canEdit('till', x + i, z).ok && w.canPlace(x + i, z)) && off.every((i) => w.canPlace(x + i, z + 1) && w.h(x + i, z + 1) === w.h(x + i, z)) && w.path(...p, x, z + 1)) { const d = Math.hypot(x - p[0], z - p[1]); if (!m || d < m[0]) m = [d, x, z]; } return m?.slice(1); }, OFF);
      canteiro = l;
      await tecla('Digit6'); if (await js(() => __jogo.state.tool) !== 'hoe') erra('a tecla 6 não pega a enxada');
      for (const i of OFF) { await anda(l[0] + i, l[1] + 1); await js(() => T.vira(0, -1)); await kb.press('Space'); await passo(0.35); if (!i) await foto('arando'); await passo(1); }
      const n2 = await js(([[x, z], off]) => off.filter((i) => !__jogo.world.canEdit('till', x + i, z).ok).length, [l, OFF]);
      if (n2 !== OFF.length) erra(`arou ${n2} de ${OFF.length} blocos (${await avisos()})`);
      await foto('terra-arada');
    },
    async plantar() {
      const l = canteiro; if (!INTEIRA) await da({ semente_beterraba: 8 });
      await tecla('KeyI', 0.4); await page.waitForTimeout(400); await toca(page.locator('#corpo [data-item=semente_beterraba]')); await passo(0.2); await foto('semente-na-mochila');
      await toca(page.locator('#janela button:visible').filter({ hasText: /Segurar|Plantar/ }).first()).catch(() => erra('a semente não tem botão de segurar')); await passo(0.3); await fecha();
      if (await js(() => __jogo.state.hold) !== 'semente_beterraba') erra('a semente não foi para a mão');
      for (const i of OFF) { await anda(l[0] + i, l[1] + 1); await js(() => T.vira(0, -1)); await kb.press('Space'); await passo(1.4); }
      const k = await js(() => __jogo.world.objects.filter((o) => o.type === 'horta').length);
      if (k !== OFF.length) erra(`plantou ${k} de ${OFF.length} (${await avisos()})`);
      await foto('plantado');
    },
    async regar() {
      const l = canteiro; await tecla('Digit3'); if (await js(() => __jogo.state.tool) !== 'can') erra('a tecla 3 não pega o regador');
      await anda(l[0], l[1] + 1); await js(() => T.vira(0, -1)); await tecla('Space', 0.6); console.log('vazio:', await avisos());
      const m = await js(() => { const c = __jogo, w = c.world, p = c.player.cell(); let b = null; for (let z = 1; z < 63; z++) for (let x = 1; x < 63; x++) if (w.h(x, z) === 1 && !w.blocked(x, z)) for (const [i, j] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (w.h(x + i, z + j) === 0) { const r = w.path(...p, x, z); if (r && (!b || r.length < b[0])) b = [r.length, x, z, i, j]; } return b; });
      await anda(m[1], m[2]); await js(([a, b]) => T.vira(a, b), m.slice(3)); console.log('na água:', JSON.stringify(await hud()), 'passos até a água:', m[0]);
      await foto('encher'); await kb.press('Space'); await passo(1.6);
      if (await js(() => __jogo.horta.agua) !== 12) erra(`o regador ficou com ${await js(() => __jogo.horta.agua)} gotas`);
      for (const i of OFF) { await anda(l[0] + i, l[1] + 1); await js(() => T.vira(0, -1)); await kb.press('Space'); await passo(0.7); if (!i) await foto('regando'); await passo(1.3); }
      const k = await js(() => __jogo.world.objects.filter((o) => o.type === 'horta' && o.watered).length);
      if (k !== OFF.length) erra(`regou ${k} de ${OFF.length} (${await avisos()})`);
      await foto('regado');
    },
    async dormir() {
      await da({ galho: 2, fibra: 4 });
      if (await bancada()) { await faz('cama_folhas'); await fecha(); }
      await js(() => { __jogo.state.tool = 'hand'; }); await tecla('KeyI', 0.4); await page.waitForTimeout(400); await toca(page.locator('#corpo [data-item=cama_folhas]')).catch(() => erra('sem cama de folhas na mochila')); await passo(0.2);
      await toca(page.locator('#janela button:visible').filter({ hasText: /Segurar/ }).first()).catch(() => erra('a cama não se segura')); await passo(0.3); await fecha();
      if (await js(() => __jogo.state.hold) === 'cama_folhas') for (const v of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { await js(([a, c]) => T.vira(a, c), v); await usa("__jogo.world.objects.some((o) => o.type === 'cama_folhas')", 1.5); if (await perto("o.type === 'cama_folhas'")) break; }
      const c = await perto("o.type === 'cama_folhas'"); if (!c) { erra(`a cama não foi para o chão (${await avisos()})`); await js(() => __jogo.systems.sleep()); return; }
      const dia = await js(() => __jogo.state.day); await junto(c); const h = await hud(); if (!/Dormir/.test(h.dica)) erra(`ao lado da cama, Agir diz "${h.dica}"`);
      await kb.press('KeyE'); await passo(0.5); await foto('dormindo');
      for (let i = 0; i < 30 && await js((d) => __jogo.state.day === d || __jogo.player.locked, dia); i++) { await page.waitForTimeout(150); await passo(0.2); }
      if (await js(() => __jogo.state.day) !== dia + 1) erra('dormir não virou o dia'); await foto('acordou'); console.log('avisos', await avisos());
    },
    async colher() {
      await js(() => { __jogo.state.tool = 'hand'; __jogo.state.hold = null; }); const antes = await inv('beterraba');
      for (let i = 0; i < OFF.length; i++) { const o = await perto("o.type === 'horta'"); if (!o) break; await junto(o); if (!i) { await foto('madura'); console.log('hud', JSON.stringify(await hud())); } await tecla('KeyE', 1.4); }
      const k = await inv('beterraba') - antes; if (k !== OFF.length) erra(`colheu ${k} beterrabas, não ${OFF.length} (${await avisos()})`); await foto('colheu');
    },
    async casa() {
      if (!INTEIRA) await js(() => { const h = __jogo.state.historia; for (let i = h.metas.casa?.[1] ?? 0; i < 8; i++) __jogo.events.emit('colheita', { obj: { id: -1, type: 'horta', planta: 'beterraba', cx: 5, cz: 5 }, planta: 'beterraba', item: 'beterraba', qtd: 1 }); });
      await constroi('house'); await passo(2);
      if (!await feita('casa')) erra(`a missão da casa não fechou: ${await missoes()}`);
      const d = await js(() => __jogo.world.building('house').door); await anda(d.cx, d.cz); await js(() => T.vira(...(() => { const { obj } = __jogo.world.building('house'); return [[0, -1], [-1, 0], [0, 1], [1, 0]][obj.rot]; })()));
      const h = await hud(); if (!/Entrar/.test(h.dica)) erra(`na porta de casa, Agir diz "${h.dica}"`); await tecla('KeyE');
      for (let i = 0; i < 30 && await js(() => __jogo.mode !== 'dentro' || __jogo.switching); i++) { await passo(0.2); await page.waitForTimeout(60); } await foto('dentro-de-casa'); await sai();
    },
    async porto() {
      await js(() => { __jogo.state.historia.metas.praca ??= [0, 0, 0, 0]; });
      console.log((await prefeito('')).join('\n   ')); await sai();
      if (!await aberta('chafariz')) { erra('o prefeito não pediu o chafariz'); await js(() => __jogo.historia.abrir('chafariz')); }
      await constroi('fountain'); await passo(1.5);
      for (let i = 0; i < 3 && !await aberta('porto'); i++) { console.log((await prefeito('Sobre', 'Pode', 'Conversar')).join('\n   ')); await sai(); }
      await sai();
      if (!await aberta('porto')) { erra(`o prefeito não pediu o porto: ${await missoes()}`); await js(() => __jogo.historia.abrir('porto')); }
      await finca('lote_porto'); await passo(1); await conversa(); await passo(1); await foto('porto-fincado'); await constroi('porto');
      await da({ galho: 2, pedra: 2 }); if (!await js(() => __jogo.historia.temFerramenta('shovel')) && await bancada()) { await faz('shovel'); await fecha(); }
      await tecla('Digit2'); await foto('pa'); console.log('pá', JSON.stringify(await hud()));
      // o canal: a mesma procura do robô, mas cavado com a pá
      const l = await js(() => {
        const c = __jogo, w = c.world, mar = w.mar(), o = w.building('porto'), g = [];
        const vale = (x, z) => w.h(x, z) === 1 && !!w.path(...c.player.cell(), x, z) && w.eraTerra(x, z) && w.canEdit('lower', x, z).ok, D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
        const dist = (x, z) => Math.max(Math.max(o.obj.cx - x, x - o.obj.cx - 2, 0), Math.max(o.obj.cz - z, z - o.obj.cz - 2, 0));
        // em linha reta, do mar para dentro: cava à frente e dá um passo para trás
        for (let z = 1; z < 63; z++) for (let x = 1; x < 63; x++) for (const [a, b] of D) {
          const r = Array.from({ length: 7 }, (_, i) => [x + a * i, z + b * i]);
          if (mar[(z - b) * 64 + x - a] && r.slice(0, 6).every((q) => vale(...q)) && !w.blocked(...r[6]) && w.path(...c.player.cell(), ...r[6]) && r.slice(0, 6).some((q) => dist(...q) <= 3)) g.push({ r, a, b, d: w.path(...c.player.cell(), ...r[6]).length });
        }
        g.sort((p, q) => p.d - q.d);
        return g[0] ?? null;
      });
      if (!l) { erra('sem lugar para o canal'); return; }
      await js(() => { __jogo.state.shovel = 'lower'; });
      for (let i = 0; i < 6; i++) { if (!await anda(...l.r[i + 1])) break; await js(([a, b]) => T.vira(-a, -b), [l.a, l.b]); await kb.press('Space'); await passo(1); if (i === 2) await foto('cavando'); }
      await passo(2.5); await foto('canal'); console.log('festa:', (await conversa()).join(' / ')); await passo(1.5);
      if (!await feita('porto')) { erra(`o porto não fechou: ${await missoes()} (${await avisos()})`); }
    },
    async barquinho() {
      const d = await js(() => __jogo.world.building('porto').door); await anda(d.cx, d.cz);
      const t = await js(async () => { for (let s = 0; s < 90; s += 0.5) { if (__jogo.historia.viagem) return s; await __passo(0.5); } return -1; }); console.log('barco sai depois de', t, 's');
      if (t < 0) { erra('o barquinho não veio em 90 s'); return; }
      await passo(3); await foto('barco-a-caminho'); await passo(5); await foto('barco');
      const c = await js(async () => { for (let s = 0; s < 60; s += 0.5) { if (__jogo.historia.naIlha('ovelha')) return s; await __passo(0.5); } return -1; });
      if (c < 0) { erra('a Flora não desembarcou em 60 s'); const v = await js(() => __jogo.historia.viagem); await js((x) => __jogo.historia.desembarca(x), v); } await passo(2); await foto('flora-chegou'); await conversa(); console.log('chegou em', c, 'avisos', await avisos(), JSON.stringify(await hud()));
    },
    async floricultura() {
      const f = await js(async () => { for (let i = 0; i < 8; i++) { const n = __jogo.npcs.list.find((v) => v.id === 'ovelha'); if (!n) return 'a Flora não está na lista de vizinhos'; const w = __jogo.world, x = T.cel(n.pos.x), z = T.cel(n.pos.z), l = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([a, b]) => [x + a, z + b]).find((q) => w.path(...__jogo.player.cell(), ...q)); if (!l) { await __passo(1); continue; } await T.anda(...l); await T.vira(n.pos.x - __jogo.player.pos.x, n.pos.z - __jogo.player.pos.z); if (!document.getElementById('dica').hidden && /Conversar com Flora/.test(document.getElementById('dicaTexto').textContent)) return ''; } return 'não alcancei a Flora'; });
      if (f) erra(f); await kb.press('KeyE'); await passo(0.6); await foto('conversa-flora'); console.log((await conversa()).join('\n   '));
      if (!await aberta('flora')) { erra('a Flora não pediu a floricultura'); await js(() => __jogo.historia.abrir('flora')); }
      await finca('lote_floricultura'); await passo(1); await conversa(); await passo(1); await foto('floricultura-fincada'); await constroi('florist'); console.log(await missoes(), await avisos());
      const d = await js(() => __jogo.world.building('florist').door); await anda(d.cx, d.cz); await foto('floricultura-pronta');
    },
    async guardado() {
      const a = await js(() => { __jogo.save.saveNow(); return JSON.stringify([__jogo.state.historia, __jogo.state.inv, __jogo.world.objects.length]); });
      await abre(''); const b = await js(() => JSON.stringify([__jogo.state.historia, __jogo.state.inv, __jogo.world.objects.length]));
      const ord = (t) => JSON.stringify(JSON.parse(t), (_, o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort()) : o)); if (ord(a) !== ord(b)) erra(`recarregar mudou a ilha: ${a.slice(0, 300)} -> ${b.slice(0, 300)}`); await foto('recarregado');
    },
    /** Missões de 9 a 20: pedido e entrega pela conversa, terreno e obra pelas teclas; pisos, cercas e escavações, pelo robô. */
    async vizinhos() {
      const robo = fs.readFileSync(path.join(__dirname, 'robo-historia.js'), 'utf8');
      const dados = require('esbuild').buildSync({ write: false, bundle: true, format: 'iife', globalName: 'DADOS', stdin: { resolveDir: path.join(__dirname, '../src'), contents: `
        export { KINDS } from './core.js'; export * from './data/receitas.js'; export { PLANTAS, naEstacao } from './data/horta.js'; export { ITEMS, SHOPS } from './data/items.js';
        export { MISSOES } from './data/historia.js'; export { CONFERE } from './pedidos.js'; export { lotOf, cellAt } from './data/buildings.js';` } }).outputFiles[0].text;
      await page.addScriptTag({ content: dados });
      const pedeAoRobo = (op) => js(async ([src, o]) => new Function('c', 'passo', 'op', `return (async () => {${src}\n})()`)(__jogo, __passo, { ...DADOS, dados: DADOS, ...o }), [robo, op]);
      const MIS = await js(() => DADOS.MISSOES.map((m) => ({ id: m.id, npc: m.npc, chega: !!m.chega, obra: m.metas[0].constroi, dono: m.metas[0].dono, da: Object.keys(m.da ?? {}), leva: m.metas.find((t) => t.leva)?.leva })));
      const fala = async (npc, ...quer) => {
        if (npc === 'capivara') { const d = await prefeito(...quer); await sai(); return d; }
        const f = await js(async (id) => {
          let n;
          for (let i = 0; i < 14; i++) {
            n = __jogo.npcs.list.find((v) => v.id === id);
            if (!n) return 'não está na lista de vizinhos';
            if (n.sala) return `sala:${n.posto}`;
            const w = __jogo.world, x = T.cel(n.pos.x), z = T.cel(n.pos.z), l = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([a, b]) => [x + a, z + b]).filter((q) => w.path(...__jogo.player.cell(), ...q)).sort((a, b) => w.path(...__jogo.player.cell(), ...a).length - w.path(...__jogo.player.cell(), ...b).length)[0];
            if (!l) { await __passo(1.5); continue; }
            await T.anda(...l); await T.vira(n.pos.x - __jogo.player.pos.x, n.pos.z - __jogo.player.pos.z);
            if (!document.getElementById('dica').hidden && document.getElementById('dicaTexto').textContent === `Conversar com ${n.data.nome}`) return '';
          }
          return `não alcancei: dica "${document.getElementById('dicaTexto').textContent}", ele em ${T.cel(n.pos.x)},${T.cel(n.pos.z)}`;
        }, npc);
        if (f.startsWith('sala:')) { await js((t) => { __jogo.enterRoom(t); }, f.slice(5)); for (let i = 0; i < 30 && await js(() => __jogo.mode !== 'dentro' || __jogo.switching); i++) { await passo(0.2); await page.waitForTimeout(60); } await js(async () => { for (let i = 0; i < 60 && !/Conversar/.test(document.getElementById('dicaTexto').textContent); i++) { const p = __jogo.player.pos; T.segura(T.rumo(0 - p.x, -2 - p.z)); await __passo(0.1); } T.segura(new Set()); await __passo(0.2); }); } else if (f) { erra(`${npc}: ${f}`); return []; }
        await kb.press('KeyE'); await passo(0.6);
        const d = await conversa(...quer);
        if (!quer.includes('Ver a loja') && await js(() => __jogo.mode) === 'dentro') await sai();
        return d;
      };
      for (const m of MIS.slice(MIS.findIndex((v) => v.id === 'praca')).filter((v) => v.id !== 'porto')) {
        const t = Date.now();
        if (await feita(m.id)) continue;
        if (await js(() => __jogo.systems.hour() >= 18 || __jogo.systems.hour() < 7)) { await js(() => __jogo.systems.sleep()); await passo(1); }
        if (m.chega) { const s = await js(async (id) => { for (let i = 0; i < 260; i++) { if (__jogo.historia.naIlha(id)) return i; await __passo(1); } return -1; }, m.npc); if (s < 0) { erra(`${m.id}: ${m.npc} não chegou em 260 s`); continue; } await passo(1); }
        if (!await aberta(m.id)) {
          for (let i = 0; i < 3 && !await aberta(m.id); i++) await fala(m.npc, 'Sobre', 'Pode', 'Conversar');
          if (!await aberta(m.id)) { erra(`${m.id}: a conversa não abriu a missão`); await js((i) => __jogo.historia.abrir(i), m.id); }
        }
        const lote = m.da.find((i) => i.startsWith('lote_'));
        if (lote && await inv(lote)) {
          if (m.id === 'celeiro') { const r = await pedeAoRobo({ finca: lote }); if (!r.ok) erra(`celeiro: ${r.falhas}`); } else await finca(lote);
          await passo(1); await conversa();
        }
        if (m.obra && await js(([a, b]) => !!__jogo.world.buildingOf(a, b)?.obj.obra, [m.obra, m.dono])) {
          await da(await material(m.obra, m.dono));
          if (await obraDe(m.obra, m.dono)) { await toca(page.locator('[data-obra=entregar]')); await passo(0.5); await fecha(); }
          if (await js(([a, b]) => !!__jogo.world.buildingOf(a, b).obj.obra, [m.obra, m.dono])) erra(`${m.id}: entregou tudo e a obra não ficou pronta`);
          await passo(3); await conversa(); await foto(`${m.id}-pronta`);
        }
        const r = await pedeAoRobo({ brinca: m.id });
        if (!r.ok) erra(`${m.id}: a brincadeira não fecha ${JSON.stringify(r)}`);
        if (m.leva) {
          await da({ zeca: {}, olivia: { bicho_borboleta: 1, bicho_joaninha: 1, bicho_caracol: 1 }, nino: { fish_sardinha: 1, fish_baiacu: 1, fish_polvo: 1 }, pipoca: { cenoura: 3 }, chico: { fruit: 5, orange: 5 } }[m.id] ?? {});
          for (let i = 0; i < 2 && !await feita(m.id); i++) await fala(m.npc, 'Entregar');
        }
        await passo(3);
        const fim = await conversa(); // na última, é a festa da cidade completa
        if (fim.length) console.log(`   festa: ${fim.join(' / ')}`);
        await foto(`${m.id}-feita`);
        if (!await feita(m.id)) { erra(`${m.id}: não fechou: ${await missoes()}`); continue; }
        const s = m.npc && await js((id) => ({ fase: __jogo.historia.fase(id), loja: (() => { const n = __jogo.npcs.list.find((v) => v.id === id); return n?.data.loja && n.data.posto; })(), sala: __jogo.npcs.list.find((v) => v.id === id)?.posto }), m.npc);
        if (m.chega && s.fase !== 'mora') erra(`${m.id}: ${m.npc} ficou em "${s.fase}"`);
        if (m.chega && s.loja) { const d = await fala(m.npc, 'Ver a loja'); await passo(0.4); const j = await janela(); if (!j) erra(`${m.id}: a loja não abriu (${d.join(' / ')})`); await foto(`${m.id}-loja`); await fecha(); await sai(); }
        console.log(`   ${m.id}: feita, ${m.npc} ${s?.fase}${s?.loja ? ', loja abre' : ''} | ${await quando()} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
      }
      const n = await js(() => DADOS.MISSOES.filter((m) => __jogo.historia.feita(m.id)).length);
      if (n !== 20) erra(`${n} de 20 missões`);
      if (!await js(() => __jogo.historia.abriu('placa'))) erra('a plaquinha não destrancou');
    },
    async festa() {
      for (let i = 0; i < 20 && !await js(() => !document.getElementById('conversa').hidden || __jogo.state.historia.abre.viu_completa); i++) await passo(0.5);
      await foto('cidade-completa');
      await conversa();
      if (!await js(() => __jogo.state.historia.abre.viu_completa)) erra('a festa da cidade completa não aconteceu');
      await passo(2); await fecha(); await tecla('KeyN', 0.4); await foto('mapa-final'); await fecha();
      if (await js(() => __jogo.player.locked || __jogo.ui.isOpen)) erra('o jogador ficou preso depois da festa');
    },
    async recarregada() { await ETAPAS.guardado(); },
  };
  for (const nome in ETAPAS) {
    const t = Date.now(); console.log(`== ${nome}`);
    try { await ETAPAS[nome](); } catch (e) { erra(`${nome}: ${e.message.split('\n').slice(0, 3).join(' | ')}`); await foto(`falhou-${nome}`).catch(() => {}); await kb.up('Space').catch(() => {}); await fecha().catch(() => {}); await conversa().catch(() => {}); }
    console.log(`-- ${nome} | ${await quando().catch(() => '')} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
    if (nome === ATE) break;
  }
  console.log(`${erros.length} erro(s)`);
  await browser.close();
  process.exitCode = erros.length ? 1 : 0;
})();
