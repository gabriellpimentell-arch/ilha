// Vizinhos: quem são e o que fazem em cada hora. Só dados.

/**
 * Atividades. `anim`: ação do rig; `loop`: fica nela até ser interrompida;
 * `dur`: [mín, máx] em segundos; `alvo`: para onde olha/vai
 * (planta, mar, gente, vizinho); `item`: modelo na mão; `fala`: mexe a boca.
 */
export const ATIVIDADES = {
  passear: { dur: [0, 0] },
  regar: { anim: 'water', dur: [1.8, 2.2], alvo: 'planta', item: 'can' },
  cheirar: { anim: 'happy', dur: [1.6, 2], alvo: 'planta' },
  olharMar: { dur: [5, 9], alvo: 'mar' },
  acenar: { anim: 'wave', dur: [1.6, 1.8], alvo: 'gente' },
  conversar: { dur: [3, 5], alvo: 'vizinho', fala: true },
  sentar: { anim: 'sit', loop: true, dur: [6, 12], alvo: 'mar' },
  dormir: { anim: 'sleep', loop: true, dur: [1, 1] },
};

/**
 * agenda: vale a partir da hora `h` até o próximo item (em ordem crescente; o último atravessa
 * a madrugada). `fazer`: lista de atividades sorteadas. `ou`: variação usada em alguns dias.
 */
export const NPCS = [
  {
    id: 'coelho',
    model: 'coelho',
    nome: 'Pipoca',
    voz: 1.45,
    personalidade: 'animada',
    ocupacao: 'jardineira',
    casa: 'casaCoelho',
    surpresas: ['acenar', 'sentar', 'cheirar'],
    agenda: [
      { h: 6, ponto: 'jardim', fazer: ['regar', 'regar', 'cheirar', 'passear'] },
      { h: 9, ponto: 'praca', fazer: ['conversar', 'acenar', 'passear'], ou: { ponto: 'jardim', fazer: ['regar', 'cheirar'] } },
      { h: 11, ponto: 'jardim', fazer: ['regar', 'cheirar', 'passear'] },
      { h: 13, ponto: 'praia', fazer: ['passear', 'olharMar', 'acenar'], ou: { ponto: 'mirante', fazer: ['olharMar', 'sentar'] } },
      { h: 15, ponto: 'praca', fazer: ['conversar', 'conversar', 'acenar', 'passear'] },
      { h: 17, ponto: 'jardim', fazer: ['regar', 'regar', 'passear'] },
      { h: 19, ponto: 'casaCoelho', fazer: ['sentar', 'passear', 'acenar'] },
      { h: 21, ponto: 'casaCoelho', fazer: ['dormir'] },
    ],
  },
  {
    id: 'raposa',
    model: 'raposa',
    nome: 'Tobias',
    voz: 0.75,
    personalidade: 'calmo',
    ocupacao: 'observador do mar',
    casa: 'casaRaposa',
    surpresas: ['sentar', 'cheirar', 'acenar'],
    agenda: [
      { h: 9, ponto: 'mirante', fazer: ['olharMar', 'sentar', 'passear'], ou: { ponto: 'praia', fazer: ['olharMar', 'sentar'] } },
      { h: 11, ponto: 'praia', fazer: ['olharMar', 'olharMar', 'sentar', 'passear'] },
      { h: 14, ponto: 'casaRaposa', fazer: ['dormir'] }, // soneca da tarde
      { h: 15, ponto: 'praca', fazer: ['conversar', 'sentar', 'passear'] },
      { h: 17, ponto: 'praia', fazer: ['olharMar', 'sentar', 'passear'], ou: { ponto: 'jardim', fazer: ['cheirar', 'sentar'] } },
      { h: 19, ponto: 'mirante', fazer: ['olharMar', 'sentar'] },
      { h: 20, ponto: 'casaRaposa', fazer: ['dormir'] },
    ],
  },
];
