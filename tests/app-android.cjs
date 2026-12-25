// Testa o aplicativo de Android num emulador ligado, com um "GitHub" de mentira: node tests/app-android.cjs [pasta-das-fotos]
// Antes: node tools/build.mjs, node tools/publica.mjs e "gradlew assembleDebug" em app/android (a versão de teste busca em 10.0.2.2:8123).
const fs = require('node:fs');
const path = require('node:path');
const { _android } = require('playwright');
const { criaGithub, jogoFalso } = require('./github-falso.cjs');

const APK = path.join(__dirname, '../app/android/app/build/outputs/apk/debug/app-debug.apk');
const PRONTO = path.join(__dirname, '../app/android/pronto/Ilha-Android.apk');
const PKG = 'ilha.jogo.teste';
const [fotos] = process.argv.slice(2);
const deve = (cond, msg) => { if (!cond) throw new Error(msg); console.log('  ok:', msg); };
/** Espera até 60 s a condição valer: no emulador o jogo anda bem devagar. */
const ate = async (fn) => { for (let i = 0; i < 60; i++) { if (await fn()) return true; await dorme(1000); } return false; };
const dorme = (ms) => new Promise((ok) => setTimeout(ok, ms));

(async () => {
  const github = await criaGithub(8123);
  const [d] = await _android.devices();
  deve(d, 'emulador ligado');
  d.setDefaultTimeout(60000);
  const sh = async (c) => (await d.shell(c)).toString().trim();
  await sh('wm size 540x1200; wm density 210'); // mesmo tamanho em dp, 4 vezes menos pontos: o emulador desenha sem placa de vídeo
  await d.installApk(APK);
  await sh(`pm clear ${PKG}`);
  await sh('settings put secure immersive_mode_confirmations confirmed'); // o aviso de tela cheia do Android (só na 1ª vez) cobriria o jogo
  if (fotos) fs.mkdirSync(fotos, { recursive: true });
  const foto = (nome) => fotos && d.screenshot({ path: path.join(fotos, `android-${nome}.png`) });
  /** Fecha como quem vai aos Recentes: sai da frente e, logo depois, o processo morre. Reabre do zero. */
  const abre = async () => {
    await sh('input keyevent KEYCODE_HOME');
    await dorme(1500);
    await sh(`am force-stop ${PKG}`);
    github.pedidos = [];
    await sh(`am start -n ${PKG}/ilha.jogo.Jogo`);
    return (await d.webView({ pkg: PKG })).page();
  };
  const frente = async () => (await sh('dumpsys activity activities | grep -E "ResumedActivity" | head -2')).includes(PKG);
  const numero = (p) => p.locator('#n').textContent({ timeout: 30000 });

  console.log('Primeira vez, sem internet');
  let p = await abre();
  await p.locator('#denovo').waitFor({ timeout: 60000 });
  await foto('1-sem-internet');
  deve(true, 'avisa e oferece tentar de novo');

  console.log('A internet volta');
  github.publica(jogoFalso(1));
  await p.locator('#denovo').click();
  deve(await numero(p) === '1', 'o botão baixa e abre o jogo');
  await p.evaluate(() => localStorage.setItem('ilha-teste', 'minha ilha')); // fechado logo em seguida: não pode se perder

  console.log('Nada mudou no GitHub');
  p = await abre();
  deve(await numero(p) === '1' && !github.baixou(), 'abre sem baixar de novo');
  deve(await p.evaluate(() => localStorage.getItem('ilha-teste')) === 'minha ilha', 'fechar logo depois de salvar não perde nada');

  console.log('Versão nova no GitHub');
  github.publica(jogoFalso(2));
  p = await abre();
  deve(await numero(p) === '2', 'abre a versão nova');
  deve(await p.evaluate(() => localStorage.getItem('ilha-teste')) === 'minha ilha', 'a ilha salva continua lá');

  console.log('Arquivos');
  const naFrente = () => sh('dumpsys activity activities | grep -E "ResumedActivity" | head -2');
  await p.evaluate(() => { window.r = null; addEventListener('casca:guardou', (e) => { window.r = e.detail; }); window.Casca.guarda('minha-ilha.json', '{"a":"ção"}'); });
  await dorme(5000);
  deve((await naFrente()).includes('documentsui'), 'guardar abre a janela do Android');
  await foto('arquivo');
  await sh('uiautomator dump /sdcard/j.xml');
  const [, x0, y0, x1, y1] = (await sh('cat /sdcard/j.xml')).match(/resource-id="android:id\/button1"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/) || [];
  deve(x0, 'botão de salvar da janela');
  await sh(`input tap ${(+x0 + +x1) / 2 | 0} ${(+y0 + +y1) / 2 | 0}`);
  await p.waitForFunction(() => window.r !== null);
  deve(await p.evaluate(() => window.r) === true && (await sh('cat /sdcard/Download/minha-ilha.json')) === '{"a":"ção"}', 'o arquivo foi guardado inteiro');
  await dorme(2000); // a janela anterior ainda está se fechando e engoliria o toque
  await p.setContent('<input type="file" id="f">');
  const cx = await p.evaluate(() => { const b = document.getElementById('f').getBoundingClientRect(); return [(b.x + 30) * devicePixelRatio, (b.y + 10) * devicePixelRatio]; });
  await sh(`input tap ${cx[0] | 0} ${cx[1] | 0}`);
  await dorme(4000);
  deve((await naFrente()).includes('documentsui'), 'escolher arquivo abre a janela do Android');
  await sh('input keyevent KEYCODE_BACK');

  console.log('Download estragado e sem internet');
  github.publica(jogoFalso(3), true);
  p = await abre();
  deve(await numero(p) === '2', 'download estragado: abre a que já tinha');
  github.fecha();
  p = await abre();
  deve(await numero(p) === '2', 'sem internet: abre a que já tinha');

  console.log('O Android mata a página do jogo (falta de memória)');
  const mata = async () => {
    github.pedidos = [];
    await sh('su 0 kill -9 $(ps -A -o PID,NAME | grep sandboxed_process | awk "{print \\$1}")');
  };
  github.publica(jogoFalso(2));
  p = await abre();
  await numero(p);
  await mata();
  deve(await ate(async () => github.pedidos.length > 0), 'na primeira vez, abre de novo sozinho');
  await dorme(3000);
  await mata();
  await dorme(8000);
  deve(!github.pedidos.length && await sh(`pidof ${PKG}`), 'na segunda seguida, para e avisa em vez de insistir');
  await foto('caiu');

  console.log('O jogo de verdade');
  p = await abre();
  await numero(p);
  github.publicaDeVerdade();
  await p.evaluate(() => localStorage.setItem('ilha-opcoes', '{"graficos":"leve"}'));
  p = await abre();
  await p.locator('.inicio-botao').first().waitFor({ timeout: 240000 });
  await dorme(3000);
  await foto('2-menu');
  deve(!(await p.locator('#erro').isVisible()), 'abre no menu sem erro');
  const tela = await p.evaluate(() => `${innerWidth}x${innerHeight}, ${document.body.className}`);
  deve(/celular/.test(tela) && /toque/.test(tela), `o jogo sabe que está num celular (${tela})`);
  const aba = () => p.evaluate(() => document.getElementById('inicio').dataset.vista);
  await p.evaluate(() => [...document.querySelectorAll('.inicio-botao')].find((b) => b.textContent.startsWith('Opções')).click());
  deve(await aba() === 'opcoes', 'as opções abrem');
  await sh('input keyevent KEYCODE_BACK');
  deve(await ate(async () => await aba() === 'casa') && await frente(), 'o botão voltar fecha as opções');
  deve(await p.evaluate(() => document.body.classList.contains('toque')), 'os controles de toque continuam');
  await sh('input keyevent KEYCODE_BACK');
  deve(await ate(async () => !(await frente())), 'no menu inicial, o botão voltar sai do jogo');

  console.log('O APK assinado, com o GitHub de verdade');
  await sh(`am force-stop ${PKG}`);
  await d.installApk(PRONTO);
  await sh('am start -n ilha.jogo/ilha.jogo.Jogo');
  await dorme(90000);
  await foto('3-assinado'); // conferir no olho: nele não dá para espiar a página
  deve(await sh('pidof ilha.jogo'), 'instala e fica aberto');

  await d.close();
  console.log('PASSOU');
  process.exit(0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
