// Vizinhos: quem são e o que fazem em cada hora. Só dados.

/**
 * Atividades. `anim`: ação do rig; `loop`: fica nela até ser interrompida;
 * `dur`: [mín, máx] em segundos; `alvo`: para onde olha/vai
 * (planta, mar, gente = câmera, vizinho); `item`: modelo na mão; `fala`: mexe a boca.
 */
export const ATIVIDADES = {
  passear: { dur: [0, 0] },
  correr: { dur: [0, 0] },
  entregar: { dur: [0, 0] }, // vai até o lado de uma porta e acena
  pular: { anim: 'happy', dur: [1.2, 1.6] },
  regar: { anim: 'water', dur: [1.8, 2.2], alvo: 'planta', item: 'can' },
  cheirar: { anim: 'happy', dur: [1.6, 2], alvo: 'planta' },
  olharMar: { dur: [5, 9], alvo: 'mar' },
  acenar: { anim: 'wave', dur: [1.6, 1.8], alvo: 'gente' },
  atender: { dur: [6, 12], alvo: 'gente' },
  conversar: { dur: [3, 5], alvo: 'vizinho', fala: true },
  sentar: { anim: 'sit', loop: true, dur: [6, 12], alvo: 'mar' },
  dormir: { anim: 'sleep', loop: true, dur: [1, 1] },
};

/**
 * Lugar de quem atende nas barracas, em metros a partir do centro da construção com rot 0:
 * x = para a direita de quem está de frente para ela, z = para a frente (o balcão), y = altura do chão de dentro.
 * Gira junto com a barraca. Nas salas, o lugar é `keeper`, em data/rooms.js.
 */
export const BARRACAS = {
  stall_fish: { x: 0, y: 0, z: 0.13 },
  stall_food: { x: 0, y: 0, z: 0.13 },
};

/**
 * Ilha do Recomeço: rotina de quem já chegou e ainda não tem casa nem loja. Fica por perto do cais; se o terreno dele
 * já foi posto (ponto `obra`), passa o dia ao lado, para conversar e receber o que pediu. À noite dorme junto da prefeitura.
 */
export const AGENDA_ESPERA = [
  { h: 6, ponto: 'chegada', fazer: ['olharMar', 'acenar', 'passear', 'sentar'] },
  { h: 8.5, ponto: 'obra', fazer: ['acenar', 'passear', 'conversar', 'cheirar'] },
  { h: 18, ponto: 'chegada', fazer: ['sentar', 'conversar', 'olharMar', 'passear'] },
  { h: 21.5, ponto: 'prefeitura', fazer: ['dormir'] },
];

const BALCAO = ['atender', 'atender', 'atender', 'acenar'];

/**
 * agenda: vale a partir da hora `h` até o próximo item (em ordem crescente; o último atravessa
 * a madrugada). `fazer`: lista de atividades sorteadas. `ou`: variação usada em alguns dias.
 * `posto`: tipo da construção onde atende dia e noite, sem nunca sair (a sala dela, ou BARRACAS).
 * `sono`: [das, às] horas em que cochila em pé, se não houver ninguém no balcão. `loja`: id em SHOPS.
 * `corre`: anda sempre correndo. `ritmo`: multiplica a velocidade. `distraido`: para no meio do caminho.
 * `neve`: pula de alegria no inverno. `sempre`: atende até com a construção em obra (na história, o prefeito na ruína).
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
      { h: 11, ponto: 'jardim', fazer: ['regar', 'cheirar', 'passear'], ou: { ponto: 'fazenda', fazer: ['regar', 'cheirar', 'passear'] } },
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
      { h: 17, ponto: 'praia', fazer: ['olharMar', 'sentar', 'passear'], ou: { ponto: 'praiaFazenda', fazer: ['olharMar', 'sentar', 'passear'] } },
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
    casa: 'prefeitura',
    posto: 'townhall',
    sempre: true,
    sono: [22, 6],
    surpresas: ['acenar', 'cheirar', 'sentar'],
    agenda: [{ h: 0, ponto: 'prefeitura', sala: 'townhall', fazer: ['atender'] }],
  },
  {
    id: 'gato',
    model: 'gato',
    nome: 'Nino',
    voz: 1.05,
    personalidade: 'exagerado',
    ocupacao: 'pescador',
    casa: 'pesca',
    loja: 'pesca',
    posto: 'stall_fish',
    sono: [22, 5],
    surpresas: ['acenar', 'olharMar', 'sentar'],
    agenda: [{ h: 0, ponto: 'pesca', fazer: BALCAO }],
  },
  {
    id: 'coruja',
    model: 'coruja',
    nome: 'Dra. Olívia',
    voz: 1.2,
    personalidade: 'precisa',
    ocupacao: 'farmacêutica',
    casa: 'farmacia',
    loja: 'farmacia',
    posto: 'pharmacy',
    sono: [8, 15], // coruja cochila de dia
    surpresas: ['cheirar', 'olharMar', 'acenar'],
    agenda: [{ h: 0, ponto: 'farmacia', sala: 'pharmacy', fazer: BALCAO }],
  },
  {
    id: 'ovelha',
    model: 'ovelha',
    nome: 'Flora',
    voz: 1.3,
    personalidade: 'sonhadora',
    ocupacao: 'florista',
    casa: 'floricultura',
    loja: 'floricultura',
    posto: 'florist',
    sono: [21.5, 6],
    surpresas: ['acenar', 'sentar', 'cheirar'],
    agenda: [{ h: 0, ponto: 'floricultura', sala: 'florist', fazer: BALCAO }],
  },
  {
    id: 'porco',
    model: 'porco',
    nome: 'Chico',
    voz: 0.95,
    personalidade: 'brincalhão',
    ocupacao: 'feirante',
    casa: 'hortifruti',
    loja: 'hortifruti',
    posto: 'grocer',
    sono: [21, 5.5],
    surpresas: ['acenar', 'cheirar', 'sentar'],
    agenda: [{ h: 0, ponto: 'hortifruti', sala: 'grocer', fazer: BALCAO }],
  },
  {
    id: 'urso',
    model: 'urso',
    nome: 'Tião',
    voz: 0.55,
    personalidade: 'tímido e carinhoso',
    ocupacao: 'cozinheiro',
    casa: 'lanches',
    loja: 'lanches',
    posto: 'stall_food',
    sono: [22, 6],
    surpresas: ['cheirar', 'acenar', 'sentar'],
    agenda: [{ h: 0, ponto: 'lanches', fazer: BALCAO }],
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
      { h: 14, ponto: 'fazenda', fazer: ['correr', 'correr', 'conversar', 'cheirar'], ou: { ponto: 'vila', fazer: ['correr', 'correr', 'conversar', 'cheirar'] } },
      { h: 16, ponto: 'praiaLeste', fazer: ['correr', 'correr', 'olharMar', 'acenar'] },
      { h: 17.5, ponto: 'praca', fazer: ['correr', 'conversar', 'acenar'], ou: { ponto: 'lago', fazer: ['correr', 'olharMar'] } },
      { h: 19, ponto: 'vila', fazer: ['correr', 'conversar', 'sentar'] },
      { h: 20.5, ponto: 'casaCachorra', fazer: ['dormir'] },
    ],
  },
  {
    id: 'esquilo',
    model: 'esquilo',
    nome: 'Zeca',
    voz: 1.7,
    personalidade: 'apressado e prestativo',
    ocupacao: 'carteiro',
    casa: 'casaCoruja',
    corre: true,
    surpresas: ['acenar', 'cheirar', 'olharMar'],
    agenda: [
      { h: 6, ponto: 'vila', fazer: ['entregar', 'entregar', 'correr', 'acenar'] },
      { h: 8.5, ponto: 'fazenda', fazer: ['correr', 'acenar', 'cheirar', 'conversar'] },
      { h: 10, ponto: 'praca', fazer: ['entregar', 'correr', 'acenar'], ou: { ponto: 'praiaRosa', fazer: ['correr', 'olharMar', 'acenar'] } },
      { h: 12, ponto: 'pomar', fazer: ['cheirar', 'correr', 'sentar'] }, // almoço
      { h: 14, ponto: 'vila', fazer: ['entregar', 'entregar', 'conversar', 'correr'] },
      { h: 16, ponto: 'pierLeste', fazer: ['correr', 'olharMar', 'acenar'], ou: { ponto: 'pier', fazer: ['correr', 'olharMar', 'conversar'] } },
      { h: 17.5, ponto: 'ponteLonga', fazer: ['correr', 'olharMar', 'acenar'] },
      { h: 19, ponto: 'bosque', fazer: ['correr', 'cheirar', 'sentar'] },
      { h: 21, ponto: 'casaCoruja', fazer: ['dormir'] },
    ],
  },
  {
    id: 'tartaruga',
    model: 'tartaruga',
    nome: 'Dona Lentilha',
    voz: 0.62,
    personalidade: 'vagarosa e sabida',
    ocupacao: 'contadora de histórias',
    casa: 'casaCapivara',
    ritmo: 0.5,
    surpresas: ['acenar', 'cheirar', 'sentar'],
    agenda: [
      { h: 6.5, ponto: 'casaCapivara', fazer: ['cheirar', 'passear', 'acenar'] },
      { h: 8, ponto: 'vila', fazer: ['conversar', 'conversar', 'sentar', 'acenar'] },
      { h: 10.5, ponto: 'lago', fazer: ['olharMar', 'sentar', 'passear'], ou: { ponto: 'pomar', fazer: ['cheirar', 'sentar', 'passear'] } },
      { h: 14, ponto: 'vila', fazer: ['conversar', 'sentar', 'passear'], ou: { ponto: 'praca', fazer: ['conversar', 'sentar', 'passear'] } },
      { h: 16.5, ponto: 'fazenda', fazer: ['conversar', 'sentar', 'cheirar', 'passear'] },
      { h: 19, ponto: 'praiaFazenda', fazer: ['olharMar', 'sentar', 'passear'] },
      { h: 20.5, ponto: 'casaCapivara', fazer: ['sentar', 'passear'] },
      { h: 22, ponto: 'casaCapivara', fazer: ['dormir'] },
    ],
  },
  {
    id: 'pinguim',
    model: 'pinguim',
    nome: 'Picolé',
    voz: 1.35,
    personalidade: 'distraído',
    ocupacao: 'especialista em sorvete',
    casa: 'casaUrso',
    ritmo: 0.85,
    distraido: true,
    neve: true,
    surpresas: ['acenar', 'cheirar', 'olharMar'],
    agenda: [
      { h: 7, ponto: 'praiaLeste', fazer: ['olharMar', 'passear', 'acenar'] },
      { h: 9.5, ponto: 'pierLeste', fazer: ['olharMar', 'olharMar', 'sentar', 'passear'] },
      { h: 11.5, ponto: 'lago', fazer: ['olharMar', 'passear', 'sentar'] }, // foge do calor
      { h: 14, ponto: 'vila', fazer: ['conversar', 'acenar', 'passear'], ou: { ponto: 'praca', fazer: ['conversar', 'acenar', 'passear'] } },
      { h: 16, ponto: 'pier', fazer: ['olharMar', 'sentar', 'passear'], ou: { ponto: 'praiaRosa', fazer: ['olharMar', 'sentar', 'passear'] } },
      { h: 18, ponto: 'praiaFazenda', fazer: ['olharMar', 'sentar', 'passear'], ou: { ponto: 'fazenda', fazer: ['conversar', 'cheirar', 'passear'] } },
      { h: 20.5, ponto: 'casaUrso', fazer: ['sentar', 'passear', 'acenar'] },
      { h: 22, ponto: 'casaUrso', fazer: ['dormir'] },
    ],
  },
];
