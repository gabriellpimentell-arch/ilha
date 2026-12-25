// Testa o aplicativo de PC de ponta a ponta com um "GitHub" de mentira: node tests/app-pc.cjs [pasta-das-fotos] [Ilha.exe instalado]
// Antes: node tools/build.mjs, node tools/publica.mjs e npm install em app/pc. Sem o segundo argumento, usa o Electron de app/pc.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright');
const { criaGithub, jogoFalso } = require('./github-falso.cjs');

const ROOT = path.join(__dirname, '..');
const [fotos, instalado] = process.argv.slice(2);
const deve = (cond, msg) => { if (!cond) throw new Error(msg); console.log('  ok:', msg); };

(async () => {
  const github = await criaGithub();
  const dados = fs.mkdtempSync(path.join(os.tmpdir(), 'ilha-app-'));
  const env = { ...process.env, ILHA_FONTE: `http://127.0.0.1:${github.porta}/` };
  const abre = async () => {
    const args = [`--user-data-dir=${dados}`];
    if (process.platform === 'linux') args.unshift('--no-sandbox', '--enable-unsafe-swiftshader');
    if (!instalado) args.push(path.join(ROOT, 'app/pc'));
    const app = await _electron.launch({ executablePath: instalado || require(path.join(ROOT, 'app/pc/node_modules/electron')), args, env });
    github.pedidos = [];
    return { app, p: await app.firstWindow() };
  };
  const numero = (p) => p.locator('#n').textContent({ timeout: 15000 });
  if (fotos) fs.mkdirSync(fotos, { recursive: true });
  const foto = (p, nome) => fotos && p.screenshot({ path: path.join(fotos, `pc-${nome}.png`) });

  console.log('Primeira vez, sem internet');
  let { app, p } = await abre();
  await p.locator('#denovo').waitFor({ timeout: 15000 });
  await foto(p, '1-sem-internet');
  deve(!(await p.locator('#pular').isVisible()), 'avisa e oferece tentar de novo');

  console.log('A internet volta: baixa e abre o jogo');
  github.publica(jogoFalso(1));
  await p.locator('#denovo').click();
  deve(await numero(p) === '1', 'o botão baixa e abre o jogo');
  await p.evaluate(() => addEventListener('pagehide', () => localStorage.setItem('ilha-teste', 'minha ilha'))); // o jogo também salva ao fechar
  const fim = app.waitForEvent('close');
  await app.evaluate(({ BrowserWindow: B }) => { setTimeout(() => B.getAllWindows()[0].close(), 50); }); // como quem clica no X
  await fim;

  console.log('Nada mudou no GitHub');
  ({ app, p } = await abre());
  deve(await numero(p) === '1' && !github.baixou(), 'abre sem baixar de novo');
  await app.close();

  console.log('Versão nova no GitHub');
  github.publica(jogoFalso(2));
  ({ app, p } = await abre());
  deve(await numero(p) === '2', 'abre a versão nova');
  deve(await p.evaluate(() => localStorage.getItem('ilha-teste')) === 'minha ilha', 'a ilha salva continua lá');
  await p.evaluate(() => { location.href = 'https://example.com/'; });
  await p.waitForTimeout(500);
  deve(p.url() === 'ilha://jogo/jogo.html', 'o jogo não sai para outros sites');
  await app.close();

  console.log('Download estragado e sem internet');
  github.publica(jogoFalso(3), true);
  ({ app, p } = await abre());
  deve(await numero(p) === '2', 'download estragado: abre a que já tinha');
  await app.close();
  github.fecha();
  ({ app, p } = await abre());
  deve(await numero(p) === '2', 'sem internet: abre a que já tinha');
  await app.close();

  console.log('Internet lenta');
  github.publica(jogoFalso(4));
  github.devagar = 4000;
  ({ app, p } = await abre());
  await p.locator('#pular').waitFor({ timeout: 15000 });
  await foto(p, '2-baixando');
  await p.locator('#pular').click();
  deve(await numero(p) === '2', '"Jogar sem esperar" abre a que já tinha');
  await p.waitForTimeout(github.devagar + 500);
  deve(await numero(p) === '2', 'o download terminar não atrapalha quem está jogando');
  await app.close();
  github.devagar = 0;
  ({ app, p } = await abre());
  deve(await numero(p) === '4' && !github.baixou(), 'na vez seguinte já abre a nova');
  await app.close();

  console.log('A página do jogo cai');
  ({ app, p } = await abre());
  await numero(p);
  const cai = () => app.evaluate(({ BrowserWindow: B }) => B.getAllWindows()[0].webContents.forcefullyCrashRenderer());
  const tela = () => app.evaluate(({ BrowserWindow: B }) => { const w = B.getAllWindows()[0].webContents; return w.executeJavaScript("location.pathname + (document.getElementById('denovo')?.hidden === false ? ' aviso' : '')").catch(() => ''); });
  const ate = async (alvo) => { for (let i = 0; i < 50; i++) { if (await tela() === alvo) return true; await new Promise((ok) => setTimeout(ok, 200)); } return false; };
  await cai();
  deve(await ate('/jogo.html'), 'na primeira vez, abre de novo sozinho');
  await cai();
  deve(await ate('/abertura.html aviso'), 'na segunda seguida, para e avisa em vez de insistir');
  await app.close();

  console.log('O jogo de verdade');
  github.publicaDeVerdade();
  ({ app, p } = await abre());
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.locator('.inicio-botao').first().waitFor({ timeout: 90000 });
  await p.waitForTimeout(1500);
  await foto(p, '3-menu');
  deve(!erros.length && !(await p.locator('#erro').isVisible()), `abre no menu sem erro ${erros}`);
  await app.evaluate(({ BrowserWindow: B }) => B.getAllWindows()[0].webContents.sendInputEvent({ type: 'keyDown', keyCode: 'F11' })); // a tecla do Playwright não passa pela janela
  await p.waitForTimeout(1500);
  deve(await app.evaluate(({ BrowserWindow: B }) => B.getAllWindows()[0].isFullScreen()), 'F11 liga a tela cheia');
  await app.close();
  deve(fs.readdirSync(path.join(dados, 'jogo')).length === 2, 'só a última versão fica guardada');

  fs.rmSync(dados, { recursive: true, force: true, maxRetries: 5 });
  console.log('PASSOU');
  process.exit(0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
