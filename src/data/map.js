// Mapa inicial 48x48 (linha = cz, coluna = cx; o sul, embaixo, é o lado da câmera).
//
//   bosque | lago | campo florido     A ilha antiga (oeste) está inteira em OLD_OFFSET. Da pracinha sai a
//   -------+------+--------------     estrada que passa pela norte-sul (cx 20-21) e entra na praça da vila,
//   sua    |  vila (prefeitura,       bem na linha do chafariz. Os becos dos lados da prefeitura levam ao
//   casa   |  lojas e praça)          lago e ao campo florido; a avenida (cx 33-34) desce até a praia do sul.
//   -------+---------------------     O píer sai da praia de casa e chega a uma ilhota.
//   píer   |  bairro e praia
//
// Letras (nível 1 minúscula, 2 maiúscula): . água | a areia | g/G grama | c/C terra batida | k/K grama clara
// m/M grama da mata | f/F florida | s dourada | p/P pedra | t tijolinho | d deque | l lajota | r terra fofa
// nível 3: H grama, N grama da mata

const rows = [
  '................................................', // 0
  '................................................', // 1
  '................................................', // 2
  '.......aaaaaaa..............aaaaaaaaaaa.........', // 3
  '......ammmmmmmaaaaa.......aa.........kkafff.....', // 4
  '.....aMNMMmmmmmmmmmaa....adddd.......kkfFFFFa...', // 5
  '.....aNNNMMmmmmmmmmma...akkkk.......kkkfFFFFf...', // 6
  '....amMMMMMmmmmmmmmma.cccccccckkkkkkkccffFFFf...', // 7
  '....amMMMMmmffmmmmmmmacccccccckkkkkkkccfffffa...', // 8
  '.....ammmmmfffcccmccccckkkkkppkkkkkkkppfffffa...', // 9
  '......ammmmfffccccccccckkkkkppkkkkkkkppkffkka...', // 10
  '......ammmmmmmmmccckkcckkkkkppkkkkkkkppkkkkka...', // 11
  '.......gggggggGGGGkkkcckkkkkppkkkkkkkppkkkka....', // 12
  '......ggggggggGHHGGkkcckkkkkppkkkkkkkppkkkkk....', // 13
  '.....gggggggggGHHGGgpppppppptttllllltttppppa....', // 14
  '....agggggggggGGCGGgppppppppplllllllllppppp.....', // 15
  '....aggggggggggGCGggcckkkkkktllllllllltkkka.....', // 16
  '....agggggcgggggcgggcckkkkkktllllllllltkkkka....', // 17
  '....agggggcgggggcccccckkkkkktllllllllltkkkka....', // 18
  '....agggggccccccccccccpppppptllllllllltppppa....', // 19
  '....aggggccccgggggggccpppppptllllllllltppppa....', // 20
  '...aaggggccccgggggggcckkkkkktllllllllltkkkkka...', // 21
  '...aaggggccccgg..gggcckkkkkktttttttttttkkkkka...', // 22
  '...aaaggggccggg..gggcckkkkkkrrrrppppgkkkkkkaa...', // 23
  '....aaagggccgggggggacckkkkkkssssppppgggpppp.....', // 24
  '....aaaaaaccaaaaaaa.cckkkkkkrrrrppppgggpppp.....', // 25
  '.....aaaaaaaaaaaaa..pppppppppppppppppppppppa....', // 26
  '.......aaaaaaaa.....pppppppppppppppppppppppa....', // 27
  '..........dd........ccggggggffffgccgggssssgga...', // 28
  '..........dd........ccggggggfffffccggssssssga...', // 29
  '..........dd........ccggggggffffgccggsssssssa...', // 30
  '........dddddd......ccggggggffffgccggsssssssa...', // 31
  '........dddddd......ccggccgggcccgccggssssssa....', // 32
  '..........dd........cccccccccccccccccccccaa.....', // 33
  '..........dd........aaaccccccccccccccccccaa.....', // 34
  '..........dd...........aaaaagggaaccaaaaaaa......', // 35
  '........aaddaa..........aaaaKKKKaccaassaa.......', // 36
  '.......aaaaaaaa..........aaaKKKKaaaaass.........', // 37
  '.......aaaaaaaaa............aaa.................', // 38
  '........aaaaaaa.................................', // 39
  '.........aaaaa..................................', // 40
  '................................................', // 41
  '................................................', // 42
  '................................................', // 43
  '................................................', // 44
  '................................................', // 45
  '................................................', // 46
  '................................................', // 47
];

/** Onde a grade antiga 24x24 (versão 0.2) caiu na nova. */
export const OLD_OFFSET = { x: 0, z: 8 };

/** Terreno original da versão 0.2: a migração do save compara com ele para achar o que o jogador mudou. */
export const OLD_ROWS = [
  '........................', // 0
  '........................', // 1
  '........................', // 2
  '........................', // 3
  '.......gggggggGGGG......', // 4
  '......ggggggggGHHGG.....', // 5
  '.....gggggggggGHHGG.....', // 6
  '....agggggggggGGCGGg....', // 7
  '....aggggggggggGCGga....', // 8
  '....agggggcgggggcgga....', // 9
  '....agggggcgggggcgga....', // 10
  '....agggggcccccccgga....', // 11
  '....aggggccccgggggga....', // 12
  '...aaggggccccggggggaa...', // 13
  '...aaggggccccgg..ggaa...', // 14
  '...aaaggggccggg..gaa....', // 15
  '....aaagggccgggggaa.....', // 16
  '....aaaaaaccaaaaaaa.....', // 17
  '.....aaaaaaaaaaaaa......', // 18
  '.......aaaaaaaa.........', // 19
  '........................', // 20
  '........................', // 21
  '........................', // 22
  '........................', // 23
];

/** Vários objetos do mesmo tipo: cells = [[cx, cz, rot?], ...] */
const many = (type, cells, extra) => cells.map(([cx, cz, rot = 0]) => ({ type, cx, cz, rot, ...extra }));
const GROWN = { stage: 2, fruit: 3 }, OPEN = { stage: 1 };

/** Objetos da ilha antiga, nas coordenadas ANTIGAS. */
export const OLD_OBJECTS = [
  ...many('house', [[8, 5]]),
  ...many('mailbox', [[8, 9]]),
  ...many('sellbox', [[13, 9]]),
  ...many('tree', [[6, 5], [18, 6, 1], [18, 9, 2], [6, 15, 3], [17, 15], [14, 16, 1]], GROWN),
  ...many('tree', [[8, 15]], { stage: 1, fruit: 0 }),
  // Jardim
  ...many('fence', [[5, 10], [6, 10], [7, 10]]),
  ...many('flower_red', [[5, 11], [6, 13], [14, 10], [17, 13, 2]], OPEN),
  ...many('flower_yellow', [[6, 11, 1], [7, 13, 1], [7, 8], [14, 6, 2]], OPEN),
  ...many('flower_blue', [[7, 11, 2], [5, 13, 3], [9, 4, 1], [17, 7, 3], [14, 13, 1]], OPEN),
  // Arbustos, pedras, pracinha e conchas
  ...many('bush', [[5, 6], [15, 9, 1]]),
  ...many('rock', [[8, 16], [19, 13, 1]]),
  ...many('bench', [[9, 12]]),
  ...many('lamp', [[14, 12], [12, 16]]),
  ...many('shell', [[5, 17], [8, 19, 1], [13, 18, 2], [16, 17, 3]]),
];

/** Objetos das áreas novas. */
export const NEW_OBJECTS = [
  // Vila: prefeitura ao norte, chafariz no centro, lojas em volta, todas de frente para o sul
  ...many('townhall', [[30, 9]]),
  ...many('fountain', [[32, 18]]),
  ...many('pharmacy', [[23, 10]]),
  ...many('florist', [[39, 10]]),
  ...many('grocer', [[22, 22]]),
  ...many('stall_food', [[40, 17]]),
  ...many('stall_fish', [[40, 22]]),
  ...many('lamp', [[28, 16], [38, 16], [28, 22], [38, 22], [22, 17], [32, 24], [35, 24], [27, 9], [32, 29], [35, 32], [22, 28]]),
  ...many('bench', [[30, 19, 1], [36, 19, 3], [25, 17]]),
  ...many('flowerpot', [[31, 16], [35, 16], [31, 22], [35, 22], [39, 16], [42, 16], [22, 16], [27, 16], [26, 33]]),
  ...many('sign', [[19, 17], [19, 12], [36, 28], [12, 27]]),
  ...many('barrel', [[39, 23], [43, 17]]),
  ...many('crate', [[39, 22], [27, 25], [27, 24]]),
  ...many('bush', [[28, 23], [30, 23], [29, 25], [31, 25], [23, 17], [27, 17], [36, 25], [37, 23], [42, 28]]),
  ...many('tree', [[37, 24, 1], [24, 17, 2], [42, 32, 1], [23, 28, 3]], GROWN),

  // Bairro
  ...many('cottage_a', [[23, 29]]),
  ...many('cottage_b', [[28, 28]]),
  ...many('cottage_c', [[37, 29]]),
  ...many('fence_white', [[27, 29, 1], [27, 30, 1], [27, 31, 1], [36, 30, 1], [36, 31, 1], [36, 32, 1]]),
  ...many('flower_pink', [[32, 28], [32, 30, 2], [22, 29]], OPEN),
  ...many('flower_white', [[32, 31, 1], [35, 29, 1], [41, 29]], OPEN),
  ...many('flower_purple', [[41, 31, 3], [35, 30]], OPEN),

  // Praia do sul e ilhota
  ...many('palm', [[24, 35], [40, 36, 1], [28, 37, 2], [8, 38, 1], [14, 39, 3], [36, 36, 2]]),
  ...many('parasol', [[27, 36], [38, 37], [10, 39]]),
  ...many('bench', [[30, 37]]),
  ...many('rock', [[32, 37, 1], [12, 40, 2]]),
  ...many('shell', [[26, 37], [35, 37, 1], [12, 39, 2], [9, 38, 3]]),

  // Bosque
  ...many('cottage_a', [[14, 5]]),
  ...many('pine', [[7, 4], [11, 3, 1], [14, 4, 2], [18, 6, 3], [19, 8], [10, 7, 1], [6, 9, 2], [15, 11, 3]]),
  ...many('tree', [[9, 10, 1]], GROWN),
  ...many('rock', [[9, 5], [12, 6, 2], [11, 11, 1]]),
  ...many('bush', [[8, 11], [12, 4, 1], [18, 8, 2]]),
  ...many('flower_purple', [[11, 8], [13, 8, 1], [11, 10, 2]], OPEN),
  ...many('flower_white', [[7, 6], [12, 10, 3]], OPEN),

  // Lago e campo florido
  ...many('bench', [[25, 7], [42, 5]]),
  ...many('rock', [[27, 4], [36, 6, 1]]),
  ...many('barrel', [[25, 5]]),
  ...many('flower_pink', [[40, 4], [43, 6, 1], [40, 9, 2], [41, 8]], OPEN),
  ...many('flower_white', [[41, 6, 1], [43, 8], [39, 5, 2]], OPEN),
  ...many('flower_purple', [[42, 4, 2], [42, 7, 1], [41, 9]], OPEN),
  ...many('flower_yellow', [[39, 9, 1], [34, 8]], OPEN),
  ...many('flower_red', [[43, 9, 3], [31, 8, 1]], OPEN),
];

export const MAP = {
  rows,
  objects: [
    ...OLD_OBJECTS.map((o) => ({ ...o, cx: o.cx + OLD_OFFSET.x, cz: o.cz + OLD_OFFSET.z })),
    ...NEW_OBJECTS,
  ],
  spawn: { cx: 10, cz: 18 },
  points: {
    // Ilha antiga
    praia: { cx: 10, cz: 26 },
    jardim: { cx: 7, cz: 20 },
    praca: { cx: 11, cz: 21 },
    mirante: { cx: 16, cz: 14 },
    casaCoelho: { cx: 6, cz: 16 },
    casaRaposa: { cx: 18, cz: 18 },
    // Vila (nas lojas: ao lado da célula de uso, para não tapar)
    vila: { cx: 31, cz: 21 },
    prefeitura: { cx: 34, cz: 14 },
    farmacia: { cx: 26, cz: 14 },
    floricultura: { cx: 42, cz: 14 },
    hortifruti: { cx: 25, cz: 26 },
    pesca: { cx: 42, cz: 24 },
    lanches: { cx: 42, cz: 19 },
    // Passeios
    pier: { cx: 12, cz: 32 },
    bosque: { cx: 12, cz: 8 },
    lago: { cx: 28, cz: 5 },
    // Cantinho de cada vizinho
    casaCapivara: { cx: 32, cz: 33 },
    casaGato: { cx: 13, cz: 26 },
    casaCoruja: { cx: 17, cz: 9 },
    casaOvelha: { cx: 39, cz: 8 },
    casaPorco: { cx: 29, cz: 24 },
    casaUrso: { cx: 39, cz: 34 },
    casaCachorra: { cx: 26, cz: 34 },
  },
};
