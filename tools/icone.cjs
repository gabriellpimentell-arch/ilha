// app/icone.svg -> PNG dos aplicativos (precisa do Playwright com Chromium): node tools/icone.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const app = path.join(__dirname, '../app');
const svg = fs.readFileSync(path.join(app, 'icone.svg'), 'utf8');
(async () => {
  const b = await chromium.launch();
  const tira = async (lado, css, arquivo) => {
    const p = await b.newPage({ viewport: { width: lado, height: lado } });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${lado}px;height:${lado}px;${css}}</style>${svg}`);
    await p.screenshot({ path: path.join(app, arquivo), omitBackground: true });
  };
  await tira(512, 'border-radius:22%', 'pc/icone.png');
  await tira(432, '', 'android/app/src/main/res/drawable-nodpi/icone.png'); // 108 dp: o Android recorta a forma
  await b.close();
})();
