// Foto do jogo num ponto: node tools/foto.cjs saida.png '{"cx":32,"cz":20,"dist":7,"hora":10}' [mais pares saida json]
// Campos (todos opcionais): cx cz (célula onde o jogador fica), dist (distância da câmera), alvo:[cx,y,cz] (para onde olhar),
// hora (0..24), passo (s a simular), w h (tela), toque (true = celular), menu (true = abre no menu), esconde (some a interface),
// js (código rodado com `c` = ctx antes da foto). Usa dist/index.html da pasta em que o arquivo está. Só 3 navegadores por vez na máquina.
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const VAGAS = require('path').join(require('os').tmpdir(), 'ilha-vagas');
async function vaga() {
  fs.mkdirSync(VAGAS, { recursive: true });
  for (;;) {
    for (let i = 0; i < 3; i++) {
      const d = path.join(VAGAS, String(i));
      try { fs.mkdirSync(d); return () => fs.rmSync(d, { recursive: true, force: true }); } catch {
        try { if (Date.now() - fs.statSync(d).mtimeMs > 150000) fs.rmSync(d, { recursive: true, force: true }); } catch { /* outro liberou */ }
      }
    }
    await new Promise((ok) => setTimeout(ok, 700));
  }
}
(async () => {
  const args = process.argv.slice(2), solta = await vaga();
  let browser;
  try {
    browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    for (let i = 0; i < args.length; i += 2) {
      const o = JSON.parse(args[i + 1] || '{}');
      const ctx = await browser.newContext({ viewport: { width: o.w || 1024, height: o.h || 640 }, hasTouch: !!o.toque, isMobile: !!o.toque });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => console.log('EXCEÇÃO', e.message));
      page.on('console', (m) => { if (m.type() === 'error') console.log('ERRO', m.text().slice(0, 600)); });
      await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
      await page.goto(`${pathToFileURL(path.join(__dirname, '../dist/index.html'))}?teste${o.menu ? '&menu' : ''}`);
      await page.waitForFunction(() => !document.getElementById('erro').hidden || document.getElementById('carregando').hidden, null, { timeout: 90000, polling: 100 });
      const info = await page.evaluate(async (o) => {
        const c = window.__jogo, { N } = { N: Math.sqrt(c.world.heights.length) }, X = (v) => v - N / 2 + 0.5;
        if (o.hora !== undefined) c.state.minutes = o.hora * 60;
        if (o.cx !== undefined) c.player.teleport(X(o.cx), X(o.cz), o.rot || 0);
        const foco = () => { if (o.dist || o.alvo) { const a = o.alvo || [o.cx, 0.8, o.cz]; c.cam.focus(X(a[0]), a[1], X(a[2]), { dist: o.dist || 8 }); } };
        foco(); c.cam.snap();
        if (o.js) await new Function('c', 'X', `return (async () => { ${o.js} })()`)(c, X);
        foco();
        await window.__passo(o.passo || 1.5);
        if (o.esconde) document.getElementById('ui').style.opacity = 0;
        const r = c.renderer.info.render;
        return `${r.triangles} tri, ${r.calls} calls`;
      }, o);
      await page.waitForTimeout(250);
      await page.screenshot({ path: args[i] });
      console.log(args[i], info);
      await ctx.close();
    }
  } finally { await browser?.close(); solta(); }
})().catch((e) => { console.error(e); process.exit(1); });
