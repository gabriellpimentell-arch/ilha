// Guardar a ilha em arquivo e trazer de volta (contrato 1.0, seção 2). Tudo é conferido antes de tocar na ilha do jogador.
// Só `entrega` e `escolhe` usam o navegador; o resto roda em Node.
import { GOALS } from './data/goals.js';
import { MISSOES } from './data/historia.js';
import { HISTORIA_V } from './historia.js';
import { SAVE_VERSION, VAGAS, chavesDe, loadState, migrateV1, migrateV2, storage, validState } from './save.js';

const FORMATO = 1, MAIOR = 3e6; // caracteres
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v, def) => (Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : def);

function resume(vaga, s) {
  const historia = vaga === 'historia';
  const feitas = historia ? Object.values(s.historia?.m ?? {}).filter((v) => v === 2).length : Object.values(s.goals ?? {}).filter((g) => g?.ok === true).length;
  return { vaga, dia: int(s.day, 1), moedas: int(s.coins, 0), feitas, total: (historia ? MISSOES : GOALS).length };
}
/** O texto salvo da vaga, já lido (sem conferir), ou null. */
function cru(vaga, store) {
  for (const chave of chavesDe(vaga)) {
    try {
      const s = JSON.parse(store?.getItem(chave) ?? 'null');
      if (isObj(s)) return s;
    } catch { /* ilegível: tenta a próxima */ }
  }
  return null;
}

/** Leitura barata para o menu: null se a vaga está vazia. */
export function resumo(vaga, store = storage()) {
  const s = cru(vaga, store);
  return s ? resume(vaga, s) : null;
}

/** O arquivo da ilha: { nome, texto }, ou null se não há o que guardar. */
export function empacota(vaga, store = storage()) {
  let state = cru(vaga, store);
  if (state && state.v !== SAVE_VERSION) state = loadState(store, vaga); // ilha antiga ainda não convertida
  if (!state) return null;
  const dia = int(state.day, 1);
  return { nome: `minha-ilha-dia-${dia}.json`, texto: JSON.stringify({ jogo: 'ilha', formato: FORMATO, versao: '1.0', vaga, salvoEm: new Date().toISOString(), dia, state }) };
}

/** Lê e confere um arquivo, sem mudar nada: { ok:true, vaga, state, resumo } ou { ok:false, motivo:'estragado'|'novo' }. */
export function confere(texto) {
  const nao = (motivo) => ({ ok: false, motivo });
  if (typeof texto !== 'string' || texto.length > MAIOR) return nao('estragado');
  try {
    const p = JSON.parse(texto), s = p?.state;
    if (!isObj(p) || p.jogo !== 'ilha') return nao('estragado');
    if (p.formato > FORMATO) return nao('novo');
    if (!isObj(s)) return nao('estragado');
    const vaga = p.vaga ?? 'vila';
    if (!Object.hasOwn(VAGAS, vaga) || (vaga === 'vila' && isObj(s.historia))) return nao('estragado'); // a história nunca entra no lugar da vila
    if (s.v > SAVE_VERSION || s.historia?.v > HISTORIA_V) return nao('novo');
    const state = vaga === 'vila' && s.v === 1 ? migrateV1(s) : vaga === 'vila' && s.v === 2 ? migrateV2(s) : validState(s, vaga);
    return state ? { ok: true, vaga, state, resumo: resume(vaga, state) } : nao('estragado');
  } catch {
    return nao('estragado');
  }
}

/** Grava na vaga e lê de volta; se não couber, a ilha de antes continua lá. */
export function grava(vaga, state, store = storage()) {
  if (!store) return { ok: false, motivo: 'bloqueado' };
  const { chave } = VAGAS[vaga], texto = JSON.stringify(state);
  let antes = null;
  try {
    antes = store.getItem(chave);
    store.setItem(chave, texto);
    if (store.getItem(chave) === texto) return { ok: true };
  } catch (e) { console.warn('Não deu para gravar a ilha:', e); }
  try {
    if (antes === null) store.removeItem(chave);
    else if (store.getItem(chave) !== antes) store.setItem(chave, antes);
  } catch (e) { console.warn('Não deu para repor a ilha:', e); }
  return { ok: false, motivo: 'espaco' };
}

/** Entrega o arquivo à pessoa: 'guardou' | 'fechou' (desistiu, no aplicativo) | 'erro'. */
export function entrega(nome, texto) {
  const { Casca } = window;
  if (Casca?.guarda) {
    return new Promise((ok) => {
      window.addEventListener('casca:guardou', (e) => ok(e.detail ? 'guardou' : 'fechou'), { once: true });
      try { Casca.guarda(nome, texto); } catch { ok('erro'); }
    });
  }
  try {
    const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: nome, hidden: true });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return Promise.resolve('guardou');
  } catch {
    return Promise.resolve('erro');
  }
}

/** Abre a janela de escolher arquivo; devolve o texto, '' se não deu para ler, ou null se a pessoa desistiu. */
export function escolhe() {
  return new Promise((ok) => {
    const campo = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
    const fim = (v) => { campo.remove(); ok(v); };
    campo.onchange = async () => {
      const f = campo.files?.[0];
      if (!f) { fim(null); return; }
      try { fim(f.size > MAIOR * 2 ? '' : await f.text()); } catch { fim(''); }
    };
    campo.addEventListener('cancel', () => fim(null));
    document.body.append(campo);
    campo.click();
  });
}
