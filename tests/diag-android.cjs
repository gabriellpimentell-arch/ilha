// TEMPORÁRIO: mede a memória do emulador e do aplicativo enquanto o jogo fica aberto.
const path = require('node:path');
const { execSync } = require('node:child_process');
const { _android } = require('playwright');
const { criaGithub } = require('./github-falso.cjs');
const PKG = 'ilha.jogo.teste', dorme = (ms) => new Promise((ok) => setTimeout(ok, ms));
const host = (c) => { try { return execSync(c, { encoding: 'utf8' }).trim().replace(/\s+/g, ' '); } catch { return '?'; } };
const prazo = (p, ms) => Promise.race([p.catch((e) => 'erro ' + e.message.slice(0, 60)), dorme(ms).then(() => 'sem resposta')]);
(async () => {
  const g = await criaGithub(8123); g.publicaDeVerdade();
  const [d] = await _android.devices(); d.setDefaultTimeout(90000);
  const sh = async (c) => (await d.shell(c)).toString().trim();
  await sh('wm size 540x1200; wm density 210; settings put secure immersive_mode_confirmations confirmed');
  await d.installApk(path.join(__dirname, '../app/android/app/build/outputs/apk/debug/app-debug.apk'));
  await sh(`am start -n ${PKG}/ilha.jogo.Jogo`);
  const p = await (await d.webView({ pkg: PKG })).page();
  const t0 = Date.now(); let pronto = false;
  p.locator('.inicio-botao').first().waitFor({ timeout: 240000 }).then(async () => {
    pronto = true; console.log('MENU em', Math.round((Date.now() - t0) / 1000), 's');
    if (process.env.OPCOES) await p.evaluate(() => [...document.querySelectorAll('.inicio-botao')].find((b) => b.textContent.startsWith('Op')).click());
  }).catch((e) => console.log('menu:', e.message.slice(0, 80)));
  while (Date.now() - t0 < 290000) {
    const s = Math.round((Date.now() - t0) / 1000);
    const emu = host("ps -eo rss,comm --sort=-rss | grep -i qemu | head -1"), livre = host("free -m | awk '/Mem/{print $7}'");
    const app = await prazo(sh(`dumpsys -t 5 meminfo ${PKG} | grep -E "GL mtrack|EGL mtrack|TOTAL PSS"`), 8000);
    const guest = await prazo(sh('grep MemAvailable /proc/meminfo'), 4000);
    console.log(`${s}s host qemu=${emu} livreMB=${livre} | app ${String(app).replace(/\s+/g, ' ').slice(0, 160)} | ${String(guest).replace(/\s+/g, ' ')}`);
    if (/^\?|^$/.test(emu)) { console.log('O EMULADOR MORREU em', s, 's; menu pronto:', pronto); console.log(host('sudo dmesg | tail -15')); process.exit(1); }
    await dorme(5000);
  }
  console.log('SOBREVIVEU'); process.exit(0);
})().catch((e) => { console.error('ERRO', e.message); console.log(host('sudo dmesg | tail -15')); process.exit(1); });
