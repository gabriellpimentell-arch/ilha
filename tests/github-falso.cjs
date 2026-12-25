// O "GitHub" de mentira dos testes dos aplicativos: publica versões do jogo num endereço deste computador.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { gzipSync } = require('node:zlib');

const jogoFalso = (n) => `<!doctype html><title>x</title><body><h1 id="n">${n}</h1></body>`;

async function criaGithub(porta = 0) {
  let arquivos = {};
  const g = {
    pedidos: [],
    devagar: 0, // ms parado no meio do download
    baixou: () => g.pedidos.some((n) => n.endsWith('.gz')),
    publica(html, estraga = false) {
      const gz = gzipSync(html), sha256 = createHash('sha256').update(gz).digest('hex'), arquivo = `jogo-${sha256.slice(0, 12)}.html.gz`;
      const ficha = { versao: 'teste', data: new Date().toISOString(), arquivo, sha256, tamanho: gz.length };
      if (estraga) gz[gz.length >> 1] ^= 255;
      arquivos = { 'versao.json': Buffer.from(JSON.stringify(ficha)), [arquivo]: gz };
    },
    /** O que tools/publica.mjs preparou. */
    publicaDeVerdade() {
      const pub = path.join(__dirname, '../dist/publicar');
      arquivos = Object.fromEntries(fs.readdirSync(pub).map((f) => [f, fs.readFileSync(path.join(pub, f))]));
    },
    fecha() { arquivos = {}; },
  };
  const servidor = http.createServer(async (q, r) => {
    const nome = q.url.slice(1), dados = arquivos[nome];
    g.pedidos.push(nome);
    if (!dados) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-length': dados.length });
    if (g.devagar && nome !== 'versao.json') {
      r.write(dados.subarray(0, 10));
      await new Promise((ok) => setTimeout(ok, g.devagar));
      r.end(dados.subarray(10));
    } else r.end(dados);
  });
  await new Promise((ok) => servidor.listen(porta, '127.0.0.1', ok));
  g.porta = servidor.address().port;
  return g;
}

module.exports = { criaGithub, jogoFalso };
