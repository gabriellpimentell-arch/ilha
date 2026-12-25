// Prepara o que os aplicativos baixam: dist/publicar/jogo-<conferência>.html.gz e versao.json (a ficha da versão).
// Rode depois de tools/build.mjs. Mesmo jogo = mesmo arquivo: mudar só documentos não faz ninguém baixar de novo.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const saida = path.join(root, 'dist/publicar');
const gz = gzipSync(fs.readFileSync(path.join(root, 'dist/index.html')), { level: 9 });
const sha256 = createHash('sha256').update(gz).digest('hex');
const ficha = {
  versao: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version,
  data: new Date().toISOString(),
  commit: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  arquivo: `jogo-${sha256.slice(0, 12)}.html.gz`,
  sha256,
  tamanho: gz.length,
};
fs.rmSync(saida, { recursive: true, force: true });
fs.mkdirSync(saida, { recursive: true });
fs.writeFileSync(path.join(saida, ficha.arquivo), gz);
fs.writeFileSync(path.join(saida, 'versao.json'), `${JSON.stringify(ficha, null, 1)}\n`);
console.log(ficha.arquivo, `${(gz.length / 1048576).toFixed(1)} MB`);
