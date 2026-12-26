// Empacota tudo num único arquivo: dist/index.html (abre com dois cliques, sem servidor).
// Os modelos vão comprimidos (tools/comprime.mjs). "node tools/build.mjs inteiros" põe os originais, para comparar.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { modelo } from './comprime.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pesos = {}; // KB de cada modelo dentro do jogo
const modelos = {
  name: 'modelos',
  setup: (b) => b.onLoad({ filter: /\.glb$/ }, ({ path: arquivo }) => {
    const contents = process.argv.includes('inteiros') ? fs.readFileSync(arquivo) : modelo(arquivo);
    pesos[path.basename(arquivo, '.glb')] = Math.round(contents.length / 1024);
    return { contents, loader: 'binary' };
  }),
};
const r = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, minify: true, format: 'iife', target: 'es2022', write: false,
  plugins: [modelos], logLevel: 'warning', charset: 'utf8',
});
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = ['style.css', 'menu.css', 'mapa.css', 'editor.css', 'criador.css'].map((f) => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
// index.html deve ter os marcadores <!--CSS--> e <!--JS-->
const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8')
  .replace('<!--CSS-->', () => `<style>${css}</style>`)
  .replace('<!--JS-->', () => `<script>${js}</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), html);
console.log('modelos (KB):', Object.keys(pesos).sort().map((n) => `${n} ${pesos[n]}`).join(', '));
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
