// Monta dist/vitrine.html (página de conferência dos modelos; não vai para o jogo).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = await build({
  entryPoints: [path.join(root, 'tools/vitrine.js')], bundle: true, format: 'esm', target: 'es2022',
  write: false, loader: { '.glb': 'binary' }, logLevel: 'warning',
});
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
fs.writeFileSync(path.join(root, 'dist/vitrine.html'), `<!doctype html><meta charset="utf-8"><title>Vitrine</title><script type="module">${js}</script>`);
console.log('dist/vitrine.html');
