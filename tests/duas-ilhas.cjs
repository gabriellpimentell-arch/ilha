// A vila salva por uma versão antiga abre igual na nova, e trocar de ilha não mistura os saves.
// node tests/duas-ilhas.cjs <index.html antigo> [pasta-fotos]    (o antigo: git show origin/main:dist/index.html > antigo.html). JOGO=outro.html testa outra versão nova.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const [ANTIGO, PASTA] = process.argv.slice(2), NOVO = process.env.JOGO || path.join(__dirname, '../dist/index.html');
const erros = [], deve = (ok, msg) => { if (!ok) { erros.push(msg); console.log(`ERRO ${msg}`); } return ok; };
const VILA = 'ilha-prototipo-v3', HIST = 'ilha-historia-v1';
const ordena = (v) => JSON.stringify(v, (_, o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))) : o));

(async () => {
  if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const contexto = await browser.newContext({ viewport: { width: 900, height: 560 } });
  let arquivo = ANTIGO;
  await contexto.route('http://ilha.teste/**', (r) => (new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync(arquivo) }) : r.fulfill({ status: 404, body: '' })));
  const page = await contexto.newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => deve(false, `exceção: ${e.message}`));
  const foto = async (n) => { if (PASTA) await page.screenshot({ path: path.join(PASTA, `${n}.png`) }); };
  const salvo = (k) => page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), k);
  const teste = async (url) => { await page.goto(`http://ilha.teste/?teste${url}`); await page.waitForFunction(() => window.__jogo?.ui && document.getElementById('carregando').hidden, null, { polling: 200 }); };

  // 1. a pessoa joga na versão antiga
  await teste('');
  await page.evaluate(async () => {
    const { world: w, systems: s, state, player, save } = __jogo;
    s.addItem('shell', 7); s.addItem('orange', 3); s.addCoins(321); s.addFriend('coelho', 40);
    state.day = 12; state.minutes = 700; state.look = { ...state.look, hair: 'coque', hairColor: '#f29ab6', top: 'moletom' };
    let n = 0;
    for (let z = 4; z < 60 && n < 12; z++) for (let x = 4; x < 60 && n < 12; x++) if (w.canPlace(x, z) && w.canEdit('raise', x, z).ok && (x + z) % 7 === 0) { if (n % 3 === 0) w.edit('raise', x, z); else if (n % 3 === 1) w.edit('floor', x, z, [], 6); else w.add({ type: n % 2 ? 'fence' : 'bench', cx: x, cz: z, rot: 1 }); n++; }
    const c = [...Array(4000).keys()].map((i) => [i % 63, i / 63 | 0]).find(([x, z]) => x > 20 && z > 20 && w.canPlace(x, z));
    player.teleport(c[0] - 31.5, c[1] - 31.5, 0);
    save.saveNow();
  });
  const A = await salvo(VILA);
  await page.goto('about:blank');
  // 2. a nova abre a mesma ilha
  arquivo = NOVO;
  await teste('');
  await page.evaluate(() => __jogo.save.saveNow());
  const B = await salvo(VILA);
  // watered fica de fora: se chove, a muda se molha ao abrir
  const mundo = (w) => ordena([w.heights, w.kinds, w.objects.map((o) => { const { id, watered, ...r } = o; return ordena(r); }).sort()]);
  if (!deve(mundo(A.world) === mundo(B.world), 'o mundo da vila antiga mudou ao abrir na versão nova')) {
    const l = (w) => w.objects.map((o) => { const { id, watered, ...r } = o; return ordena(r); }), a = l(A.world), b = l(B.world), dif = (p, q) => [...p].filter((c, i) => c !== q[i]).length;
    console.log(`   altura: ${dif(A.world.heights, B.world.heights)} blocos, piso: ${dif(A.world.kinds, B.world.kinds)}; saíram: ${a.filter((o) => !b.includes(o)).slice(0, 8)}; entraram: ${b.filter((o) => !a.includes(o)).slice(0, 8)}`);
  }
  for (const k in A) if (!['world', 'look', 'pos', 'minutes', 'visto'].includes(k)) deve(ordena(A[k]) === ordena(B[k]), `o campo ${k} da vila antiga mudou: ${ordena(A[k])?.slice(0, 150)} -> ${ordena(B[k])?.slice(0, 150)}`);
  for (const k in A.look) deve(A.look[k] === B.look[k], `o visual antigo mudou em ${k}`);
  for (const k in A.visto) deve(B.visto[k], `item já visto sumiu: ${k}`);
  deve(Math.hypot(A.pos.x - B.pos.x, A.pos.z - B.pos.z) < 0.6, `acordou longe de onde estava: ${ordena(A.pos)} -> ${ordena(B.pos)}`);
  deve(!B.historia, 'a vila ganhou história');
  await foto('1-vila-antiga-na-nova');
  if (process.env.SO_ABRIR) { console.log('abriu'); await browser.close(); return; }
  // 3. sem modo de teste: menu de verdade, três idas e voltas
  const menu = async () => { await page.goto('about:blank'); await page.goto('http://ilha.teste/'); await page.waitForSelector('.inicio-lista', { state: 'visible' }).catch(async (e) => { await foto('falhou-menu'); throw e; }); };
  const cartao = (nome) => page.locator('.inicio-lista > *').filter({ hasText: nome }).locator('button').first();
  const jogando = async () => { await page.waitForFunction(() => !document.getElementById('ui').hidden && document.getElementById('carregando').hidden, null, { polling: 300 }); };
  for (let volta = 1; volta <= 3; volta++) {
    for (const [nome, chave, outra] of [['Ilha do Recomeço', HIST, VILA], ['A vila pronta', VILA, HIST]]) {
      await menu();
      const antes = await page.evaluate((k) => localStorage.getItem(k), outra); // depois de a página de antes fechar: ela ainda salva ao sair
      if (volta === 1) await foto(`2-menu-${chave}`);
      await cartao(nome).click();
      if (volta === 1 && chave === HIST) { await page.locator('#criador .cr-pronto').click(); await page.waitForTimeout(1500); await page.mouse.click(400, 300); }
      await jogando();
      await page.waitForTimeout(6000);
      await page.keyboard.down('KeyD'); await page.waitForTimeout(1500); await page.keyboard.up('KeyD');
      await page.waitForTimeout(6500); // salva até 5 s depois
      const s = await salvo(chave);
      deve(s && !!s.historia === (chave === HIST), `volta ${volta}: ${nome} não foi salva na chave dela`);
      deve(await page.evaluate((k) => localStorage.getItem(k), outra) === antes, `volta ${volta}: jogar ${nome} mexeu na outra ilha`);
      if (chave === VILA) { deve(mundo(s.world).length > 1000 && s.world.heights === A.world.heights && s.coins >= A.coins && s.inv.shell >= 7 && s.day >= 12, `volta ${volta}: a vila perdeu algo`); }
      await foto(`3-volta${volta}-${chave}`);
      console.log(`volta ${volta}: ${nome} dia ${s?.day}, ${s && Math.round(s.minutes)} min, ${s?.world.objects.length} objetos`);
    }
  }
  console.log(`chaves: ${await page.evaluate(() => Object.keys(localStorage).join(', '))}`);
  console.log(`${erros.length} erro(s)`);
  await browser.close();
  process.exitCode = erros.length ? 1 : 0;
})();
