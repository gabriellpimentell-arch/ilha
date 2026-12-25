// Testa o aplicativo de Android num emulador ligado, com um "GitHub" de mentira: node tests/app-android.cjs [pasta-das-fotos]
// Antes: node tools/build.mjs, node tools/publica.mjs e "gradlew assembleDebug" em app/android (a versão de teste busca em 10.0.2.2:8123).
const fs = require('node:fs');
const path = require('node:path');
const { _android } = require('playwright');
const { criaGithub, jogoFalso } = require('./github-falso.cjs');

const APK = path.join(__dirname, '../app/android/app/build/outputs/apk/debug/app-debug.apk');
const PKG = 'ilha.jogo.teste';
const [fotos] = process.argv.slice(2);
const deve = (cond, msg) => { if (!cond) throw new Error(msg); console.log('  ok:', msg); };
const dorme = (ms) => new Promise((ok) => setTimeout(ok, ms));

(async () => {
  const github = await criaGithub(8123);
  const [d] = await _android.devices();
  deve(d, 'emulador ligado');
  d.setDefaultTimeout(60000);
  const sh = async (c) => (await d.shell(c)).toString().trim();
  await d.installApk(APK);
  await sh(`pm clear ${PKG}`);
  if (fotos) fs.mkdirSync(fotos, { recursive: true });
  const foto = (nome) => fotos && d.screenshot({ path: path.join(fotos, `android-${nome}.png`) });
  const abre = async () => {
    await sh(`am force-stop ${PKG}`);
    await dorme(1500);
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
  await p.evaluate(() => localStorage.setItem('ilha-teste', 'minha ilha'));
  await dorme(6000); // o Android leva uns segundos para gravar no disco

  console.log('Nada mudou no GitHub');
  p = await abre();
  deve(await numero(p) === '1' && !github.baixou(), 'abre sem baixar de novo');

  console.log('Versão nova no GitHub');
  github.publica(jogoFalso(2));
  p = await abre();
  deve(await numero(p) === '2', 'abre a versão nova');
  deve(await p.evaluate(() => localStorage.getItem('ilha-teste')) === 'minha ilha', 'a ilha salva continua lá');

  console.log('Download estragado e sem internet');
  github.publica(jogoFalso(3), true);
  p = await abre();
  deve(await numero(p) === '2', 'download estragado: abre a que já tinha');
  github.fecha();
  p = await abre();
  deve(await numero(p) === '2', 'sem internet: abre a que já tinha');

  console.log('O jogo de verdade');
  github.publicaDeVerdade();
  p = await abre();
  await p.locator('.inicio-botao').first().waitFor({ timeout: 240000 });
  await dorme(3000);
  await foto('2-menu');
  deve(!(await p.locator('#erro').isVisible()), 'abre no menu sem erro');
  console.log('  tela:', await p.evaluate(() => `${innerWidth}x${innerHeight}, ${document.body.className}`));
  const aba = () => p.evaluate(() => document.getElementById('inicio').dataset.vista);
  await p.evaluate(() => [...document.querySelectorAll('.inicio-botao')].find((b) => b.textContent.startsWith('Opções')).click());
  deve(await aba() === 'opcoes', 'as opções abrem');
  await sh('input keyevent KEYCODE_BACK');
  await dorme(3000);
  deve(await aba() === 'casa' && await frente(), 'o botão voltar fecha as opções');
  deve(await p.evaluate(() => document.body.classList.contains('toque')), 'os controles de toque continuam');
  await sh('input keyevent KEYCODE_BACK');
  await dorme(3000);
  deve(!(await frente()), 'no menu inicial, o botão voltar sai do jogo');

  await d.close();
  console.log('PASSOU');
  process.exit(0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
