// Procura, baixa e guarda a versão mais nova do jogo. Sem nada do Electron: `busca` é o fetch, para poder testar no Node.
// A mesma lógica existe em app/android (Atualiza.java): mudou aqui, mude lá.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ESPERA = 8000;          // ms para o GitHub responder; depois disso, joga a versão guardada
const PARADO = 20000;         // ms sem chegar nada no meio do download
const TETO = 300 * 1024 * 1024;

/** A ficha publicada pelo GitHub (tools/publica.mjs), ou erro se vier algo estranho. */
function confere(f) {
  const ok = f && /^jogo-[0-9a-f]{12}\.html\.gz$/.test(f.arquivo) && /^[0-9a-f]{64}$/.test(f.sha256)
    && Number.isInteger(f.tamanho) && f.tamanho > 0 && f.tamanho < TETO;
  if (!ok) throw new Error('ficha de versão inválida');
  return { versao: String(f.versao ?? ''), data: String(f.data ?? ''), arquivo: f.arquivo, sha256: f.sha256, tamanho: f.tamanho };
}

const local = (ficha) => ficha.arquivo.replace(/\.gz$/, '');

/** O jogo guardado neste aparelho: a ficha com `caminho`, ou null. */
function guardado(pasta) {
  try {
    const ficha = confere(JSON.parse(fs.readFileSync(path.join(pasta, 'atual.json'), 'utf8')));
    const caminho = path.join(pasta, local(ficha));
    const { bytes } = JSON.parse(fs.readFileSync(path.join(pasta, 'atual.json'), 'utf8'));
    const { size } = fs.statSync(caminho);
    return size > 0 && (bytes ?? size) === size ? { ...ficha, caminho } : null; // cortado no meio: baixa de novo
  } catch { return null; }
}

/** Pergunta ao GitHub qual é a versão de agora. */
async function publicada(busca, fonte) {
  const r = await busca(`${fonte}versao.json`, { cache: 'no-store', signal: AbortSignal.timeout(ESPERA) });
  if (!r.ok) throw new Error(`versao.json: ${r.status}`);
  return confere(await r.json());
}

/** Baixa, confere e só então troca o jogo guardado: se algo falhar no meio, o antigo continua valendo. */
async function baixa(busca, fonte, ficha, pasta, progresso = () => {}) {
  const corta = new AbortController();
  let vigia = setTimeout(() => corta.abort(), PARADO);
  const partes = [];
  let veio = 0;
  try {
    const r = await busca(fonte + ficha.arquivo, { cache: 'no-store', signal: corta.signal });
    if (!r.ok) throw new Error(`${ficha.arquivo}: ${r.status}`);
    for await (const p of r.body) {
      clearTimeout(vigia);
      vigia = setTimeout(() => corta.abort(), PARADO);
      veio += p.length;
      if (veio > ficha.tamanho) throw new Error('download maior que o esperado');
      partes.push(p);
      progresso(veio / ficha.tamanho);
    }
  } finally { clearTimeout(vigia); }
  const gz = Buffer.concat(partes);
  if (crypto.createHash('sha256').update(gz).digest('hex') !== ficha.sha256) throw new Error('download estragado');

  fs.mkdirSync(pasta, { recursive: true });
  const jogo = zlib.gunzipSync(gz, { maxOutputLength: TETO });
  grava(path.join(pasta, local(ficha)), jogo);
  grava(path.join(pasta, 'atual.json'), JSON.stringify({ ...ficha, bytes: jogo.length }));
  for (const f of fs.readdirSync(pasta)) { // versões velhas
    if (/^jogo-.*\.html/.test(f) && f !== local(ficha)) fs.rmSync(path.join(pasta, f), { force: true });
  }
}

/** Troca de uma vez só: nunca deixa um arquivo pela metade com o nome certo. */
function grava(caminho, dados) {
  const novo = `${caminho}.novo`;
  fs.writeFileSync(novo, dados, { flush: true }); // no disco de verdade antes de valer
  fs.renameSync(novo, caminho);
}

module.exports = { guardado, publicada, baixa };
