// Vizinhos: quem são e o que fazem em cada hora. Só dados.

/**
 * Atividades. `anim`: ação do rig; `loop`: fica nela até ser interrompida;
 * `dur`: [mín, máx] em segundos; `alvo`: para onde olha/vai
 * (planta, mar, agua = vai até a beira, gente = câmera, vizinho); `item`: modelo na mão;
 * `fala`: mexe a boca; `emenda`: ação que às vezes vem logo depois.
 */
export const ATIVIDADES = {
  passear: { dur: [0, 0] },
  correr: { dur: [0, 0] },
  regar: { anim: 'water', dur: [1.8, 2.2], alvo: 'planta', item: 'can' },
  cheirar: { anim: 'happy', dur: [1.6, 2], alvo: 'planta' },
  olharMar: { dur: [5, 9], alvo: 'mar' },
  acenar: { anim: 'wave', dur: [1.6, 1.8], alvo: 'gente' },
  atender: { dur: [6, 12], alvo: 'gente' },
  conversar: { dur: [3, 5], alvo: 'vizinho', fala: true },
  sentar: { anim: 'sit', loop: true, dur: [6, 12], alvo: 'mar' },
  pescar: { anim: 'fishing', loop: true, dur: [12, 24], alvo: 'agua', item: 'rod', emenda: 'fisgar' },
  fisgar: { anim: 'reel', dur: [0.9, 1], alvo: 'mar', item: 'rod' },
  dormir: { anim: 'sleep', loop: true, dur: [1, 1] },
};

const BALCAO = ['atender', 'atender', 'atender', 'acenar'];

/**
 * agenda: vale a partir da hora `h` até o próximo item (em ordem crescente; o último atravessa
 * a madrugada). `fazer`: lista de atividades sorteadas. `ou`: variação usada em alguns dias.
 * `posto`: fica parado no ponto (lojistas; saem 7h30 para abrir às 8h). `pontual`: sem atraso sorteado.
 * `sala`: entra no prédio (data/rooms.js) e atende lá dentro.
 * `naMao`: modelo que carrega o tempo todo nesse item.
 * `corre`: anda sempre correndo. `loja`: id em SHOPS.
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
      { h: 9, ponto: 'praca', fazer: ['conversar', 'acenar', 'passear'], ou: { ponto: 'pomar', fazer: ['cheirar', 'passear', 'acenar'] } },
      { h: 11, ponto: 'jardim', fazer: ['regar', 'cheirar', 'passear'] },
      { h: 13, ponto: 'praia', fazer: ['passear', 'olharMar', 'acenar'], ou: { ponto: 'mirante', fazer: ['olharMar', 'sentar'] } },
      { h: 15, ponto: 'vila', fazer: ['conversar', 'conversar', 'acenar', 'passear'], ou: { ponto: 'praca', fazer: ['conversar', 'acenar', 'passear'] } },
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
      { h: 11, ponto: 'praia', fazer: ['olharMar', 'olharMar', 'sentar', 'passear'], ou: { ponto: 'praiaRosa', fazer: ['olharMar', 'sentar', 'passear'] } },
      { h: 14, ponto: 'casaRaposa', fazer: ['dormir'] }, // soneca da tarde
      { h: 15, ponto: 'praca', fazer: ['conversar', 'sentar', 'passear'], ou: { ponto: 'vila', fazer: ['conversar', 'sentar'] } },
      { h: 17, ponto: 'praia', fazer: ['olharMar', 'sentar', 'passear'], ou: { ponto: 'pier', fazer: ['olharMar', 'sentar', 'conversar'] } },
      { h: 19, ponto: 'mirante', fazer: ['olharMar', 'sentar'] },
      { h: 20, ponto: 'casaRaposa', fazer: ['dormir'] },
    ],
  },
  {
    id: 'capivara',
    model: 'capivara',
    nome: 'Prefeito Barnabé',
    voz: 0.7,
    personalidade: 'pomposo e gentil',
    ocupacao: 'prefeito',
    casa: 'casaCapivara',
    surpresas: ['acenar', 'cheirar', 'sentar'],
    agenda: [
      { h: 7, ponto: 'prefeitura', sala: 'townhall', pontual: true, fazer: ['atender'] },
      { h: 19, ponto: 'vila', fazer: ['conversar', 'conversar', 'acenar', 'passear'] },
      { h: 20, ponto: 'casaCapivara', fazer: ['sentar', 'acenar', 'passear'] },
      { h: 22, ponto: 'casaCapivara', fazer: ['dormir'] },
    ],
  },
  {
    id: 'gato',
    model: 'gato',
    nome: 'Nino',
    voz: 1.05,
    personalidade: 'exagerado',
    ocupacao: 'pescador',
    casa: 'casaGato',
    loja: 'pesca',
    surpresas: ['acenar', 'olharMar', 'sentar'],
    agenda: [
      { h: 5, ponto: 'pier', naMao: 'rod', fazer: ['pescar', 'pescar', 'pescar', 'olharMar'] },
      { h: 7.5, ponto: 'pesca', posto: true, naMao: 'rod', fazer: ['pescar', 'pescar', 'atender', 'acenar'] }, // pesca se o posto fica na beira
      { h: 18, ponto: 'pier', pontual: true, naMao: 'rod', fazer: ['pescar', 'pescar', 'pescar', 'olharMar'], ou: { ponto: 'pierLeste', naMao: 'rod', fazer: ['pescar', 'pescar', 'pescar', 'olharMar'] } },
      { h: 21.5, ponto: 'casaGato', fazer: ['dormir'] },
    ],
  },
  {
    id: 'coruja',
    model: 'coruja',
    nome: 'Dra. Olívia',
    voz: 1.2,
    personalidade: 'precisa',
    ocupacao: 'farmacêutica',
    casa: 'casaCoruja',
    loja: 'farmacia',
    surpresas: ['cheirar', 'olharMar', 'acenar'],
    agenda: [
      { h: 7.5, ponto: 'farmacia', sala: 'pharmacy', posto: true, fazer: BALCAO },
      { h: 18, ponto: 'bosque', pontual: true, fazer: ['passear', 'cheirar', 'passear'], ou: { ponto: 'lago', fazer: ['olharMar', 'passear'] } },
      { h: 20.5, ponto: 'casaCoruja', fazer: ['passear', 'sentar', 'acenar'] }, // fica acordada até tarde
      { h: 23.5, ponto: 'casaCoruja', fazer: ['dormir'] },
    ],
  },
  {
    id: 'ovelha',
    model: 'ovelha',
    nome: 'Flora',
    voz: 1.3,
    personalidade: 'sonhadora',
    ocupacao: 'florista',
    casa: 'casaOvelha',
    loja: 'floricultura',
    surpresas: ['acenar', 'sentar', 'cheirar'],
    agenda: [
      { h: 6, ponto: 'casaOvelha', fazer: ['regar', 'cheirar', 'passear'] },
      { h: 7.5, ponto: 'floricultura', sala: 'florist', posto: true, fazer: BALCAO },
      { h: 18, ponto: 'lago', pontual: true, fazer: ['cheirar', 'regar', 'passear', 'olharMar'], ou: { ponto: 'jardim', fazer: ['cheirar', 'regar', 'passear'] } },
      { h: 20, ponto: 'casaOvelha', fazer: ['cheirar', 'sentar', 'passear'] },
      { h: 21.5, ponto: 'casaOvelha', fazer: ['dormir'] },
    ],
  },
  {
    id: 'porco',
    model: 'porco',
    nome: 'Chico',
    voz: 0.95,
    personalidade: 'brincalhão',
    ocupacao: 'feirante',
    casa: 'casaPorco',
    loja: 'hortifruti',
    surpresas: ['acenar', 'cheirar', 'sentar'],
    agenda: [
      { h: 5.5, ponto: 'casaPorco', fazer: ['passear', 'acenar', 'regar'] },
      { h: 7.5, ponto: 'hortifruti', sala: 'grocer', posto: true, fazer: ['atender', 'atender', 'acenar'] },
      { h: 18, ponto: 'vila', pontual: true, fazer: ['conversar', 'conversar', 'sentar', 'passear'], ou: { ponto: 'pomar', fazer: ['cheirar', 'passear', 'sentar'] } },
      { h: 20, ponto: 'casaPorco', fazer: ['sentar', 'passear'] },
      { h: 21, ponto: 'casaPorco', fazer: ['dormir'] },
    ],
  },
  {
    id: 'urso',
    model: 'urso',
    nome: 'Tião',
    voz: 0.55,
    personalidade: 'tímido e carinhoso',
    ocupacao: 'cozinheiro',
    casa: 'casaUrso',
    loja: 'lanches',
    surpresas: ['cheirar', 'acenar', 'sentar'],
    agenda: [
      { h: 6, ponto: 'casaUrso', fazer: ['passear', 'cheirar'] },
      { h: 7.5, ponto: 'lanches', posto: true, fazer: BALCAO },
      { h: 18, ponto: 'lago', pontual: true, fazer: ['sentar', 'olharMar', 'passear'], ou: { ponto: 'vila', fazer: ['conversar', 'sentar'] } },
      { h: 20, ponto: 'casaUrso', fazer: ['sentar', 'passear'] },
      { h: 22, ponto: 'casaUrso', fazer: ['dormir'] },
    ],
  },
  {
    id: 'cachorra',
    model: 'cachorra',
    nome: 'Mel',
    voz: 1.6,
    personalidade: 'elétrica',
    ocupacao: 'corredora da vila',
    casa: 'casaCachorra',
    corre: true,
    surpresas: ['acenar', 'cheirar', 'sentar'],
    agenda: [
      { h: 6, ponto: 'vila', fazer: ['correr', 'correr', 'correr', 'acenar'] },
      { h: 9, ponto: 'praia', fazer: ['correr', 'correr', 'olharMar', 'acenar'], ou: { ponto: 'bosque', fazer: ['correr', 'cheirar'] } },
      { h: 11, ponto: 'vila', fazer: ['correr', 'correr', 'conversar', 'acenar'] },
      { h: 13, ponto: 'casaCachorra', fazer: ['dormir'] }, // apaga depois do almoço
      { h: 14, ponto: 'vila', fazer: ['correr', 'correr', 'conversar', 'cheirar'] },
      { h: 16, ponto: 'praiaLeste', fazer: ['correr', 'correr', 'olharMar', 'acenar'] },
      { h: 17.5, ponto: 'praca', fazer: ['correr', 'conversar', 'acenar'], ou: { ponto: 'lago', fazer: ['correr', 'olharMar'] } },
      { h: 19, ponto: 'vila', fazer: ['correr', 'conversar', 'sentar'] },
      { h: 20.5, ponto: 'casaCachorra', fazer: ['dormir'] },
    ],
  },
];
