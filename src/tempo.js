// Estação do ano e clima. A conta é lógica pura (roda em Node); quem desenha é sky.js, terrain.js, grass.js, props.js e clima.js.
// state.tempo = { desvio, clima }: desvio soma estações (painel de testes); clima fixo ou null (null = o do dia).
import { damp, hash } from './core.js';

export const DIAS = 5; // dias de cada estação
export const ESTACOES = [
  { id: 'primavera', nome: 'Primavera' },
  { id: 'verao', nome: 'Verão' },
  { id: 'outono', nome: 'Outono' },
  { id: 'inverno', nome: 'Inverno' },
];
/** ameno = nublado e fresco. No inverno a chuva cai como neve. */
export const CLIMAS = ['sol', 'ameno', 'chuva'];
const CHANCE = [[0.24, 0.26], [0.14, 0.14], [0.24, 0.36], [0.34, 0.36]]; // por estação: [chuva, ameno]
const TURNO = 6 * 60; // min: o clima pode mudar a cada 6 h

export const novoTempo = () => ({ desvio: 0, clima: null });
/** Confere o que veio do save. */
export function validTempo(raw) {
  const t = novoTempo();
  if (Number.isInteger(raw?.desvio)) t.desvio = ((raw.desvio % 4) + 4) % 4;
  if (CLIMAS.includes(raw?.clima)) t.clima = raw.clima;
  return t;
}

const crua = (day) => Math.floor((day - 1) / DIAS) % 4;
/** 0..3, índice em ESTACOES. */
export const estacaoDe = (state) => (crua(state.day) + (state.tempo?.desvio ?? 0)) % 4;
/** Dia dentro da estação, 1..DIAS. */
export const diaDaEstacao = (state) => ((state.day - 1) % DIAS) + 1;
/** 'sol' | 'ameno' | 'chuva' */
export function climaDe(state) {
  if (state.tempo?.clima) return state.tempo.clima;
  if (state.day <= 1) return 'sol'; // o primeiro dia é sempre bonito
  const r = hash(state.day, Math.floor(state.minutes / TURNO), 901), [chuva, ameno] = CHANCE[estacaoDe(state)];
  return r < chuva ? 'chuva' : r < chuva + ameno ? 'ameno' : 'sol';
}

/** ctx.tempo. Eventos: 'estacao' { estacao } e 'clima' { clima, neve }. */
export function createTempo(ctx) {
  const { state, events } = ctx;
  state.tempo = validTempo(state.tempo);
  let estacao = estacaoDe(state), clima = climaDe(state);
  const tempo = {
    /** 0..3 e o id dela. */
    get estacao() { return estacao; },
    get id() { return ESTACOES[estacao].id; },
    get clima() { return clima; },
    get neve() { return estacao === 3; },
    /** Suaves, 0..1: quanto o céu está fechado e quanto cai (chuva ou neve). */
    nuvens: clima === 'sol' ? 0 : clima === 'ameno' ? 0.55 : 1,
    cai: clima === 'chuva' ? 1 : 0,
    /** Painel de testes. */
    setEstacao(i) { state.tempo.desvio = (((i - crua(state.day)) % 4) + 4) % 4; confere(); },
    setClima(c) { state.tempo.clima = CLIMAS.includes(c) ? c : null; confere(); },
    setHora(h) {
      state.minutes = (((h % 24) + 24) % 24) * 60;
      events.emit('hour', { hour: Math.floor(h), pulo: true });
      confere();
    },
    update(dt) {
      confere();
      tempo.nuvens = damp(tempo.nuvens, clima === 'sol' ? 0 : clima === 'ameno' ? 0.55 : 1, 1.6, dt);
      tempo.cai = damp(tempo.cai, clima === 'chuva' ? 1 : 0, 1.6, dt);
      if (tempo.cai < 0.004 && clima !== 'chuva') tempo.cai = 0;
    },
  };
  function confere() {
    const e = estacaoDe(state), c = climaDe(state), virou = e !== estacao;
    if (virou) { estacao = e; events.emit('estacao', { estacao }); }
    if (c !== clima || virou) { clima = c; events.emit('clima', { clima, neve: estacao === 3 }); }
  }
  return tempo;
}
