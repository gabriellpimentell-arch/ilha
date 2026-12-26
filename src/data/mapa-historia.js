// Mapa da Ilha do Recomeço (contrato 1.0, seção 4; quantidades em docs/prompt/08-ilha-nova.md). Letras de data/map.js. Dono: level.
//
//   mata = lago = pomar | pedreira     É a ilha da vila sem a cidade, com um pouco mais de terra. O jogador acorda na praia
//   de pinheiros        | (anfiteatro)  do sul e sobe pela trilha de lajotas quebradas: dunas, bosquezinho, campo, praça
//   --------------------+-----------    destruída, prefeitura. Em volta da praça, terra plana para a cidade nova; nas beiradas,
//   campo   | PREFEITURA| dunas         um lugar com cara própria de cada lado. Tudo se alcança a pé.
//   florido | praça     | douradas
//   praia   | campo     | praia leste
//   rosa    | bosquezinho
//   ilhota  | dunas e praia do sul (começo)
import { MAP } from './map.js';

const rows = [
  '................................................................', // 0
  '................................................................', // 1
  '............................................aaa.................', // 2
  '....................................aaaaaaaagggaaaa.............', // 3
  '..................................aaaagaaaaagggggga.............', // 4
  '................................aagkgggggggggggGGGGaa...........', // 5
  '...............................aggkkgggggggggGGHHHHGGaaa........', // 6
  '...............................aggkkkgggggggGHHHHHHHHGgga.......', // 7
  '...............................agkkkkkggggggPPHHHHHPPPkkka......', // 8
  '...................aaaaaa...aaaggkkkkkkaaaaGPxPPHPPxPPGkka......', // 9
  '.............a..aaammammmaaaaamggaaakka....GPxxPPPxxxPGkkka.....', // 10
  '...........aaeaammmmmmmmmmmammmaa...aa......PxxoxxxoxPkkkka.....', // 11
  '...........aeeemmmmmmmmeemmmmma..............xoxxxxxxkkkkka.....', // 12
  '..........ammeMNMMmmmmmeemmmma...............xxxoxxoxkkkkaa.....', // 13
  '..........ammmNNNMMmmmmeemmmma..............agxxxxxxkkkkkaa.....', // 14
  '..........aemmMMMMMmmmmmmeeeeea......agg...ggggxgxxkkkkkaa......', // 15
  '..........aemmMMMMemmmmmmeceecca...aafgggcggggggcxkkkkkkaa......', // 16
  '..........ammmmmmmmmrmmmmmmeeemccgggggggggcgcggcckkkkggggga.....', // 17
  '...........amemmmmmmmmmmffmmeemggggggggcgcggckcckkkggggggga.....', // 18
  '..........ammemmmmmccmmmmmmmmegggccgggcgggcggccxkgggggggggga....', // 19
  '..........aaggggmmeceeGGGGmmmmggggfcggccggcggxckkggggggggaaa....', // 20
  '..........aaggggeeeceeGHHGGggmgggffcggggcggggkkkkgggfgggfaaa....', // 21
  '.........aaggffffgcgggGHHGGfgggggffggppgcpcpcpkggskkkkkkkkaa....', // 22
  '.........aagffffffcgggGGfGGfgggffffggttgttmmttgggkkkkkkkkkaa....', // 23
  '.........aagffffffgcgggGfGffgggffffgggglmlllgfgggkkkkkkkkkaa....', // 24
  '.........aagffffffgggggfffffgggggggggglzzzzzgggggkkkkkkskkaa....', // 25
  '.........aafffffffggcgggffffggggggggffgrfzzzrtgggkkkkkkskaa.....', // 26
  '.........aaffffffffgcgccfffggcggcgggfflgzzzzmtccgkkkkkkkkaa.....', // 27
  '........aaffffffffffffccggccrcccggffftfzzzzzftggkkscsskkaaa.....', // 28
  '........aafffffffffffffkgggggkkkgfffftgmzzzgltggkkkkkscskaaa....', // 29
  '.........aaffffffffffffkgggggkkkggggftllflllmrggkkkkkkkkkaaa....', // 30
  '.........afffffffffffffkkggggkkkggggfttfttgmtmggkkkkkkkkkaaa....', // 31
  '.........akfffffffffffffgggggggggggggggggcggggggkssskkkkkaaa....', // 32
  '.........bbbbbbbfffffffffffgggggggggggggklggggggssssskkkkaaa....', // 33
  '.........bbbbbbbfffffaaaaffagggggggggggkkckkkkksssssskkkkaa.....', // 34
  '........bbbbbbbbaakkaaa..aaaaggggggggggkklkkkkssssssskkkkaa.....', // 35
  '.......bbbbbbbb...aka.......aagfgggggggkkckkkkssssssskkkkaa.....', // 36
  '........bbbbbb.....aa.......aagggggggggglicgggssssssskkkkaa.....', // 37
  '........bbbbbb.....aa.......aaggggggggggpcgggggssssskkkkaa......', // 38
  '.........bbbbb....aaa.......aaggggfgggggcgggfggkkkkkkaaaaa......', // 39
  '..........bbb.....aaa.......aaggggggggglcgggggkkgkkkkaaaa.......', // 40
  '.................aaa........aagggggggggclgggggkkggkaaa..........', // 41
  '.................aa.........aagggggggggigggggkkkggkaaa..........', // 42
  '................aaa.........aagggkkkkccikgggggkgggkaa...........', // 43
  '................aaaaaa......aaagkkkkkickkkggggggkaaa............', // 44
  '...............aaaaaaaa.....aaagkkkklkkkkkggggggkaaa............', // 45
  '...............aaaakggaa....aaagsssscsssssggggggkaaa............', // 46
  '................aaaaaaa.....aaakkssscpskkgggggggkaaa............', // 47
  '.................aaaaa......aaaagkkkicgkkggggggaaaa.............', // 48
  '...........................aaaaggkkkpcgggggggssaaaa.............', // 49
  '..........................aaaaggggkglpiggggggsssaaaa............', // 50
  '..........................aaaggggggggilkkkkggggsaaaa............', // 51
  '..........................aaagggggggggpckkkgggkkaaaa............', // 52
  '..........................aaaggggsssggclpkkggggggaaaa...........', // 53
  '..........................aaasssssssssgckggggggggaaaa...........', // 54
  '...........................aaaasssssssgikgggggkkaaaaa...........', // 55
  '............................aaaaaaaaasclcaaagaaaaaaaaa..........', // 56
  '............................aaaaaaaaaaicaaaaaaaaaaaaa...........', // 57
  '.............................aaaaaaaaaccaaaaaaaaaaaa............', // 58
  '...............................aaaaaaaclaaaaaaaa................', // 59
  '.................................aaaaaaaaaaaaaa.................', // 60
  '..................................aaaaaaaaaaa...................', // 61
  '................................................................', // 62
  '................................................................', // 63
];

/** Vários objetos do mesmo tipo: cells = [[cx, cz, rot?], ...] */
const many = (type, cells, extra) => cells.map(([cx, cz, rot = 0]) => ({ type, cx, cz, rot, ...extra }));
const ADULTA = { stage: 2, fruit: 3 }, ABERTA = { stage: 1 };

const objects = [
  // A cidade que sobrou: prefeitura e chafariz já são obras à espera de material
  { type: 'townhall', cx: 38, cz: 17, rot: 0, obra: {} },
  { type: 'fountain', cx: 40, cz: 26, rot: 0, obra: {} },
  { type: 'placa_ilha', cx: 44, cz: 24, rot: 0 }, // com cadeado até a história abrir
  // Entulho que dá pedra e prego: 6 na praça, 4 em volta da prefeitura
  ...many('entulho_a', [[38, 24], [44, 29, 1], [46, 21, 2]]),
  ...many('entulho_b', [[37, 28, 1], [43, 31], [36, 20], [45, 18, 3]]),
  ...many('entulho_c', [[45, 26], [39, 30, 2], [37, 21, 1]]),
  // Quebrados, só enfeite e um agrado: na praça e à beira da trilha
  ...many('banco_quebrado', [[38, 29, 1]]),
  ...many('poste_torto', [[45, 23], [37, 31], [35, 46], [38, 53, 1]]),
  ...many('vaso_quebrado', [[43, 23], [39, 23, 1], [42, 38]]),
  ...many('coluna_caida', [[43, 25, 1], [42, 34], [34, 50], [41, 57, 1]]),
  // O que a água levou para longe: um vestígio em cada canto da ilha, para quem passeia
  ...many('banco_quebrado', [[23, 21], [37, 9, 1], [16, 46]]),
  ...many('coluna_caida', [[12, 37], [53, 20, 1]]),
  ...many('vaso_quebrado', [[20, 29], [9, 34, 1], [26, 14]]),
  ...many('poste_torto', [[56, 36, 1]]),

  // Praia do sul: coqueiros em volta de onde se acorda, e o que o mar deixou
  ...many('palm', [[34, 59], [44, 59, 1], [31, 56, 2], [49, 57, 3], [45, 56, 1]]),
  ...many('palm', [[28, 51, 1], [49, 51, 2], [18, 46, 1], [21, 45, 3], [10, 38, 1], [12, 35], [58, 32, 1], [59, 25, 2], [53, 40]]),
  ...many('shell', [[36, 60, 1], [45, 60], [31, 59, 2], [19, 48, 3], [9, 36], [57, 30, 1]]),
  ...many('vidrinho', [[40, 61], [45, 58, 1], [28, 57, 2], [51, 56], [28, 54, 1], [57, 36, 2]]),
  ...many('galho', [[36, 61, 1], [48, 58], [30, 58, 3], [33, 59, 2], [47, 59], [30, 57, 1], [27, 51], [50, 53, 2]]),
  ...many('pedrinha', [[42, 60], [37, 61, 1], [46, 60, 2], [29, 55, 3]]),

  // Bosquezinho no meio da trilha, e o resto da mata a noroeste
  ...many('pine', [[34, 43], [33, 45, 1], [32, 47, 2], [39, 44, 3], [41, 46], [39, 48, 1]]),
  ...many('pine', [[12, 13, 1], [15, 12, 2], [19, 11], [23, 12, 3], [26, 13], [21, 14, 1], [18, 16, 2], [13, 18], [24, 17, 1], [28, 18, 2], [20, 19, 3]]),
  ...many('pine', [[37, 16, 1]]),
  // Pomar antigo ao norte; duas macieiras perto da praça
  ...many('tree', [[36, 6], [40, 5, 1], [38, 8, 2], [33, 28, 1], [46, 35, 2]], ADULTA),
  ...many('tree', [[42, 7], [40, 9, 1], [35, 9, 3]], { ...ADULTA, fruta: 'orange' }),
  // Pedreira: 8 no anfiteatro e 4 já perto da prefeitura
  ...many('rock', [[46, 11], [49, 10, 1], [51, 12, 2], [47, 13, 3], [50, 14], [44, 9, 1], [53, 9, 2], [45, 12]]),
  ...many('rock', [[47, 19], [35, 21, 1], [47, 23, 2], [34, 18, 3]]),

  ...many('bush', [[14, 14], [17, 18, 1], [22, 17], [27, 15, 2], [25, 19, 1], [12, 20], [36, 18], [44, 16, 1], [33, 10, 2], [43, 5]]),
  ...many('bush', [[36, 25, 1], [46, 30], [42, 33, 2], [36, 40], [42, 43, 1], [34, 48], [43, 50, 2], [52, 33], [51, 24, 1], [24, 31]]),
  // Flores: um tapete no campo do oeste, algumas nas frestas da praça e pelo caminho
  ...many('flower_white', [[13, 24], [15, 27, 1], [19, 31], [44, 27, 2], [40, 36]], ABERTA),
  ...many('flower_pink', [[12, 29, 1], [17, 24], [21, 28, 2], [38, 5]], ABERTA),
  ...many('flower_yellow', [[16, 30], [22, 32, 1], [39, 31, 2], [43, 41], [52, 28]], ABERTA),
  ...many('flower_purple', [[25, 24, 1], [14, 32], [30, 17], [29, 14, 2]], ABERTA),
  ...many('flower_red', [[35, 32], [37, 42, 1]], ABERTA),
];

/** Ponto → construção a cuja porta ele acompanha. Nomes trocados em npcs.js: esquilo casaCoruja, tartaruga casaCapivara, pinguim casaUrso. */
const moradas = {
  chegada: { type: 'porto' }, // quem espera um lugar fica por perto do porto
  prefeitura: { type: 'townhall' }, farmacia: { type: 'pharmacy' }, floricultura: { type: 'florist' }, hortifruti: { type: 'grocer' },
  pesca: { type: 'stall_fish' }, lanches: { type: 'stall_food' },
  casaCoelho: { type: 'cottage_a', dono: 'coelho' }, casaCoruja: { type: 'cottage_a', dono: 'esquilo' },
  casaRaposa: { type: 'cottage_b', dono: 'raposa' }, casaCapivara: { type: 'cottage_b', dono: 'tartaruga' },
  casaCachorra: { type: 'cottage_c', dono: 'cachorra' }, casaUrso: { type: 'cottage_c', dono: 'pinguim' },
};

export const MAPA_HISTORIA = {
  versao: 1,
  raiz: 'townhall', // a construção que este mundo exige (no MAP, a casa)
  rows,
  objects,
  obras: [],
  spawn: { cx: 38, cz: 60 },
  points: {
    ...MAP.points, // o que faltar abaixo; nomes de hoje, para a agenda dos vizinhos servir nas duas ilhas
    praia: { cx: 39, cz: 58 }, chegada: { cx: 30, cz: 40 }, pedreira: { cx: 48, cz: 13 },
    // passeios
    jardim: { cx: 17, cz: 28 }, praca: { cx: 41, cz: 30 }, mirante: { cx: 24, cz: 21 }, vila: { cx: 39, cz: 25 },
    bosque: { cx: 21, cz: 16 }, lago: { cx: 36, cz: 16 }, pomar: { cx: 38, cz: 7 }, pier: { cx: 18, cz: 40 },
    praiaLeste: { cx: 56, cz: 34 }, pierLeste: { cx: 57, cz: 28 }, praiaRosa: { cx: 10, cz: 36 },
    fazenda: { cx: 36, cz: 52 }, praiaFazenda: { cx: 41, cz: 59 }, ponteLonga: { cx: 31, cz: 46 }, portal: { cx: 35, cz: 26 },
    // moradores que ainda não têm casa na história
    casaGato: { cx: 28, cz: 37 }, casaOvelha: { cx: 48, cz: 30 }, casaPorco: { cx: 34, cz: 35 },
  },
  moradas,
};
