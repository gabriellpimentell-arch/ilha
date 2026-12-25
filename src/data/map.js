// Mapa inicial 64x64 (linha = cz, coluna = cx; o sul, embaixo, é o lado da câmera).
//
//   bosque =ponte=  pomar             A ilha da 0.6 (48x48) está inteira em OFFSET_V2, com as mesmas construções
//   -------+ lago +----------+        e caminhos; a da 0.2, em OLD_OFFSET. Em volta, a terra da 0.7: o pomar ao
//   jardim | vila (prefeitura, | orla norte (alameda de cascalho), a orla leste (trilha de seixos, praia e píer),
//   e casa | lojas e praça)    | leste a praia do sul mais larga e o jardim do oeste, que desce pelos pisantes
//   -------+-------------------+      até a praia rosa. Dá para dar a volta: vila, pomar, ponte, bosque e casa.
//   praia  | bairro e
//   rosa   | praia do sul
//
// Letras (nível 1 minúscula, 2 maiúscula): . água | a areia | g/G grama | c/C terra batida | k/K grama clara
// m/M grama da mata | f/F florida | s dourada | p/P pedra | t tijolinho | d deque | l lajota | r terra fofa
// x cascalho | o seixos | z mosaico | w rodelas de tronco | y taco | i pisantes | e folhas secas | b areia rosa
// nível 3: H grama, N grama da mata

import { MELHORIAS } from './vila.js';

const ROWS_08 = [
  '................................................................', // 0
  '................................................................', // 1
  '............................................aaa.................', // 2
  '....................................aaaaaaaaaaaaaaa.............', // 3
  '..................................aaagggggggggggkkg.............', // 4
  '.................................aaagfffggggggggggggg...........', // 5
  '.................................aggfffffgggggggggggga..........', // 6
  '.................................agggffxxxxxxxxxxxxxxg..........', // 7
  '................................aggxxxxxxxxxxxxxxxxxxx..........', // 8
  '...................aaaaaa...addddxxxxxxxxgggfxxffffxxoo.........', // 9
  '.............a..aaaammmeaaaawddddxxxxgggggggfxxffffgxooa........', // 10
  '...........aamaaaaaammeeeemmww....ggmmmmmmmmmxxffffkkoooa.......', // 11
  '...........ammaeeeeemmmeemmmww....mm.........xxkfffkkkooa.......', // 12
  '..........aaeeMNMMmmmmmmmmmmww...mdddd.......xxfFFFFkkooaa......', // 13
  '..........aeeeNNNMMmeemmmmmmww..mkkkk.......kxxfFFFFfkoofa......', // 14
  '..........aeeeMMMMMmeeemmmmmwwcccccccckkkkkkkxxffFFFfkoofa......', // 15
  '..........aeeeMMMMmmffmmmmmmwwcccccccckkkkkkkccfffffkkoofa......', // 16
  '..........aeeammmmmfffcccmccccckkkkkppkkkkkkkppfffffkoooaa......', // 17
  '...........aaaammmmfffccccccccckkkkkppkkkkkkkppkffkkkooo........', // 18
  '..............ammmmmmmmmccckkcckkkkkppkkkkkkkppkkkkkkooa........', // 19
  '..........aaaaagggggggGGGGkkkcckkkkkppkkkkkkkppkkkkkkooa........', // 20
  '..........agggggggggggGHHGGkkcckkkkkppkkkkkkkppkkkkkoooa........', // 21
  '.........aafffggggggggGHHGGgpppppppptttllllltttppppppooaa.......', // 22
  '.........affffggggggggGGCGGgppppppppplllllllllpppppppoaaa.......', // 23
  '.........agfffgggggggggGCGggcckkkkkktllllllllltkkkkkooaaaa......', // 24
  '.........aggggggggcgggggcgggcckpppkktllzzzzzlltkkkkkooaaaa..dd..', // 25
  '.........aggggggggcgggggcccccckpppkktllzzzzzlltkkkkkooaaaa..dd..', // 26
  '.........aggggggggccccccccccccpzzzpptllzzzzzlltppppppppaaddddd..', // 27
  '........agggiiiiiccccgggggggccpppppptllzzzzzlltppppppppaaddddd..', // 28
  '........aagigggggccccgggggggcckkkkkktllzzzzzlltkkkkkkkaaaaa.dd..', // 29
  '.........aiiiggggccccgg..gggcckkkkkktttttttttttkkkkkkkaaaaa.dd..', // 30
  '.........aiiggggggccggg..gggcckkkkkkrrrrppppgkkkkkkkkkyyyaa.....', // 31
  '.........aiiggagggccgggggggacckkkkkkssssppppgggppppkkkyyya......', // 32
  '.........aiiaaaaaaccaaaaaaa.cckkkkkkrrrrppppgggppppkkkyyya......', // 33
  '.........biibaaaaaaaaaaaaa..pppppppppppppppppppppppppkkaaa......', // 34
  '........bbbbbbbaaaaaaaa.....pppppppppppppppppppppppppkkkaa......', // 35
  '.......bbbbbbbb...dd........ccggggggffffgccgggssssggkkkkaaa.....', // 36
  '........bbbbbb....dd........ccggggggfffffccggssssssgkkkkaaa.....', // 37
  '........bbbbbb....dd........ccggggggffffgccggssssssskaaaaa......', // 38
  '.........bbbbb..dddddd......ccggggggffffgccggssssssskaaaaa......', // 39
  '..........bbb...dddddd......ccggccgggcccgccggsssssskkaaaa.......', // 40
  '..................dd........cccccccccccccccccccccakkka..........', // 41
  '..................dd........aaaccccccccccccccccccakkaa..........', // 42
  '..................dd...........aaaaagggaaccaaaaaaakga...........', // 43
  '................aaddaa..........aaaaKKKKaccaassaaaaa............', // 44
  '...............aaaaaaaa.........aaaaKKKKaaaaassaa...............', // 45
  '...............aaaaaaaaa.........aaaaaaaaaaaaaaaa...............', // 46
  '................aaaaaaa..........aaaaaaaaaaaaaaaa...............', // 47
  '.................aaaaa.............aaaaaaaaaaaaa................', // 48
  '.....................................aaaaaaaaa..................', // 49
  '.......................................aaaa.....................', // 50
  '................................................................', // 51
  '................................................................', // 52
  '................................................................', // 53
  '................................................................', // 54
  '................................................................', // 55
  '................................................................', // 56
  '................................................................', // 57
  '................................................................', // 58
  '................................................................', // 59
  '................................................................', // 60
  '................................................................', // 61
  '................................................................', // 62
  '................................................................', // 63
];

/**
 * O que a 0.9 somou ao terreno: [linha, coluna inicial, letras] (espaço = não mexe).
 * A Fazendinha, ao sul da vila; a ponte comprida da prainha do píer até ela; e a pontezinha do lago.
 */
const TERRA_V5 = [
  [12, 40, 'B'], [13, 40, 'B'], [14, 40, 'B'],
  [45, 23, 'BBBBBBBBB'], [45, 41, 'cc'],
  [46, 32, 'a'], [46, 40, 'cc'],
  [47, 30, 'aaa'], [47, 39, 'cc'],
  [48, 28, 'aaaaaaa'], [48, 39, 'cc'], [48, 48, 'a'],
  [49, 27, 'aaagggggggggccggggggaa'],
  [50, 26, 'aaagggggggggccggggggaaa'],
  [51, 26, 'aagggggggggfccgggggggaa'],
  [52, 26, 'aaggggggggggccgggggggaa'],
  [53, 26, 'aagggggggggcccccccccgaa'],
  [54, 27, 'aggggggggggccgggggggaa'],
  [55, 27, 'aafggggggggccgRRRRfgaa'],
  [56, 28, 'aafgggggggccgRRRRffaa'],
  [57, 29, 'aaggggggggccgggffaaa'],
  [58, 30, 'aaaagggggaaaaggaaa'],
  [59, 33, 'aaaaaaaaaaaaa'],
  [60, 37, 'aaaaaa'],
];
const rows = ROWS_08.map((row, cz) => TERRA_V5.filter(([z]) => z === cz)
  .reduce((r, [, cx, text]) => r.slice(0, cx) + [...text].map((c, i) => (c === ' ' ? r[cx + i] : c)).join('') + r.slice(cx + text.length), row));
/** Células que mudaram na 0.9: { cx, cz, antes, agora } (letras). Um save de antes recebe as que o jogador não tinha mexido. */
export const MUDOU_V5 = rows.flatMap((row, cz) => [...row].map((agora, cx) => ({ cx, cz, antes: ROWS_08[cz][cx], agora })).filter((c) => c.antes !== c.agora));


/** Onde a ilha da 0.6 (48x48) caiu na grade nova. */
export const OFFSET_V2 = { x: 8, z: 8 };
/** Onde a grade 24x24 (versão 0.2) caiu na nova: ela estava em {0, 8} dentro da 0.6. */
export const OLD_OFFSET = { x: 8, z: 16 };

/** Terreno original da versão 0.6: a migração do save compara com ele para achar o que o jogador mudou. */
export const V2_ROWS = [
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

/** O mesmo para a versão 0.2. */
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

/** Objetos da ilha da 0.2, nas coordenadas dela (24x24). */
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

/** O que a versão 0.3 somou, nas coordenadas da 0.6 (48x48). */
export const V2_OBJECTS = [
  // Vila: prefeitura ao norte, chafariz no centro, lojas em volta, todas de frente para o sul
  ...many('townhall', [[30, 9]]),
  ...many('fountain', [[32, 18]]),
  ...many('pharmacy', [[23, 10]]),
  ...many('florist', [[39, 10]]),
  ...many('grocer', [[22, 22]]),
  ...many('stall_food', [[40, 17]]),
  ...many('stall_fish', [[40, 22]]),
  ...many('lamp', [[28, 16], [38, 16], [28, 22], [38, 22], [22, 17], [32, 24], [35, 24], [27, 9], [32, 29], [35, 32], [22, 28]]),
  ...many('bench', [[30, 19, 1], [36, 19, 3], [26, 17]]),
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
  ...many('palm', [[24, 35], [40, 36, 1], [28, 38, 2], [8, 38, 1], [14, 39, 3], [36, 36, 2]]),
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

/** O que a versão 0.7 somou, nas coordenadas atuais. */
export const V3_OBJECTS = [
  // Pomar: a alameda de cascalho passa no meio; banco entre as árvores, de frente para o cruzamento
  ...many('tree', [[35, 6, 1], [37, 4, 2]], { ...GROWN, fruta: 'banana' }),
  ...many('tree', [[39, 6], [41, 4, 3]], { ...GROWN, fruta: 'orange' }),
  ...many('tree', [[43, 5, 1]], GROWN),
  ...many('tree', [[47, 4, 2], [48, 10, 1], [51, 10]], { ...GROWN, fruta: 'cherry' }),
  ...many('tree', [[49, 5], [51, 5, 3]], { ...GROWN, fruta: 'pear' }),
  ...many('tree', [[39, 10, 2], [42, 10]], { ...GROWN, fruta: 'peach' }),
  ...many('fence_white', [[36, 11], [38, 11], [43, 11], [44, 11]]),
  ...many('bench', [[45, 6]]),
  ...many('lamp', [[33, 7], [44, 9], [53, 6]]),
  ...many('crate', [[46, 6], [37, 10]]),
  ...many('barrel', [[47, 6]]),
  ...many('sign', [[47, 12]]),
  ...many('flower_white', [[37, 6, 1], [49, 12, 2]], OPEN),
  ...many('flower_yellow', [[45, 4], [41, 6, 3]], OPEN),
  ...many('flower_pink', [[52, 13]], OPEN),

  // Orla leste: trilha de seixos, praia, mesinha de taco e píer
  ...many('palm', [[56, 11, 1], [55, 22, 2], [57, 31], [55, 36, 3], [53, 41, 1]]),
  ...many('parasol', [[56, 25], [55, 32], [55, 39]]),
  ...many('bench', [[56, 15, 1], [54, 31], [60, 30, 1]]),
  ...many('lamp', [[52, 17], [54, 26], [60, 25], [53, 33]]),
  ...many('rock', [[55, 19, 1], [56, 36, 2]]),
  ...many('barrel', [[61, 25]]),
  ...many('crate', [[56, 33]]),
  ...many('bush', [[52, 29], [51, 37]]),
  ...many('flower_white', [[52, 32, 1], [53, 37]], OPEN),
  ...many('flower_red', [[52, 15, 1], [51, 30, 2]], OPEN),
  ...many('flower_pink', [[53, 31, 2], [51, 42]], OPEN),

  // Praia do sul: mais larga
  ...many('palm', [[35, 48, 2], [46, 47]]),
  ...many('parasol', [[42, 47]]),
  ...many('barrel', [[38, 47]]),
  ...many('rock', [[41, 49]]),

  // Jardim do oeste e praia rosa
  ...many('tree', [[12, 25, 1]], { ...GROWN, fruta: 'cherry' }),
  ...many('bench', [[10, 26, 3], [13, 35]]),
  ...many('lamp', [[9, 30]]),
  ...many('bush', [[12, 21, 1]]),
  ...many('rock', [[9, 38, 1]]),
  ...many('palm', [[8, 36, 1], [13, 38, 2]]),
  ...many('parasol', [[11, 38]]),
  ...many('flower_pink', [[11, 23], [12, 32, 2]], OPEN),
  ...many('flower_white', [[10, 24, 1], [13, 23]], OPEN),

  // Bosque: a clareira de folhas secas e a ponte para o pomar
  ...many('pine', [[13, 12, 1], [21, 10, 2], [12, 17]]),
  ...many('bench', [[12, 15, 3]]),
  ...many('lamp', [[27, 10], [34, 11]]),
  ...many('bush', [[27, 13, 1]]),
  ...many('flower_red', [[18, 13], [17, 16, 1]], OPEN),
];

const shift = (list, by) => list.map((o) => ({ ...o, cx: o.cx + by.x, cz: o.cz + by.z }));

/** O que a 0.8 somou: a pracinha do portal, entre a farmacinha e o hortifruti, à vista do chafariz. */
export const V4_OBJECTS = [
  ...many('portal', [[31, 25]]),
  ...many('lamp', [[34, 25]]), // faz par com o poste que já ficava em 30,25
  ...many('bush', [[30, 26, 1], [34, 26]]),
  ...many('flower_purple', [[31, 24], [33, 24, 2]], OPEN),
  ...many('flower_white', [[32, 24, 1]], OPEN),
];
/** O que havia ali na 0.7 e saiu: tipo e célula. */
export const V4_SAIU = [['bush', 31, 25], ['tree', 32, 25], ['bench', 34, 25]];
const fica = (o) => !V4_SAIU.some(([type, cx, cz]) => o.type === type && o.cx === cx && o.cz === cz);
/** Os objetos da 0.3 nas células atuais, sem os que deram lugar ao portal. */
export const V2_AGORA = shift(V2_OBJECTS, OFFSET_V2).filter(fica);

/** A plaquinha que abre o modo edição da ilha, ao lado da casa do jogador. Sempre existe uma: save.js põe se faltar. */
export const PLACA = { type: 'placa_ilha', cx: 20, cz: 28, rot: 0 };
/** Cercado da Fazendinha, contando a cerca: os bichos ficam do lado de dentro (critters.js). A porteira fica a leste. */
export const CERCADO = { x0: 29, z0: 50, x1: 36, z1: 56, porteira: { cx: 36, cz: 53 } };
const cerca = [];
for (let x = CERCADO.x0; x <= CERCADO.x1; x++) cerca.push([x, CERCADO.z0, 0], [x, CERCADO.z1, 0]);
for (let z = CERCADO.z0 + 1; z < CERCADO.z1; z++) cerca.push([CERCADO.x0, z, 1], ...(z === CERCADO.porteira.cz ? [] : [[CERCADO.x1, z, 1]]));
/** O que a 0.9 somou: a placa e a Fazendinha. */
export const V5_OBJECTS = [
  PLACA,
  ...many('celeiro', [[41, 50]]),
  ...many('fence', cerca),
  ...many('porteira', [[CERCADO.porteira.cx, CERCADO.porteira.cz, 1]]),
  ...many('cocho', [[31, 51]]),
  ...many('feno', [[34, 51], [45, 51, 1], [45, 52]]),
  ...many('sign', [[40, 48]]),
  ...many('lamp', [[37, 51], [46, 54]]),
  ...many('tree', [[37, 57, 1]], GROWN), // fora da frente do cercado e da horta
  ...many('tree', [[44, 58, 2]], { ...GROWN, fruta: 'orange' }),
  ...many('palm', [[27, 52, 1], [47, 57, 2], [31, 47]]),
  ...many('bush', [[38, 49], [39, 57, 1]]),
  ...many('bench', [[37, 55, 1]]),
  ...many('barrel', [[40, 52]]),
  ...many('flower_yellow', [[37, 54], [46, 56, 1], [32, 57, 2]], OPEN),
  ...many('flower_white', [[34, 57], [45, 57, 1]], OPEN),
  ...many('flower_red', [[37, 52, 1]], OPEN),
];

export const MAP = {
  versao: 5, // state.mapa: até que versão do mapa este save já recebeu
  rows,
  objects: [...shift(OLD_OBJECTS, OLD_OFFSET), ...V2_AGORA, ...V3_OBJECTS, ...V4_OBJECTS, ...V5_OBJECTS],
  obras: MELHORIAS.flatMap((m) => m.obras), // lugares guardados para as melhorias da vila
  spawn: { cx: 18, cz: 26 },
  points: {
    // Ilha antiga
    praia: { cx: 18, cz: 34 },
    jardim: { cx: 15, cz: 28 },
    praca: { cx: 19, cz: 29 },
    mirante: { cx: 24, cz: 22 },
    casaCoelho: { cx: 14, cz: 24 },
    casaRaposa: { cx: 26, cz: 26 },
    // Vila (nas lojas: ao lado da célula de uso, para não tapar)
    vila: { cx: 39, cz: 29 },
    prefeitura: { cx: 42, cz: 22 },
    farmacia: { cx: 34, cz: 22 },
    floricultura: { cx: 50, cz: 22 },
    hortifruti: { cx: 33, cz: 34 },
    pesca: { cx: 50, cz: 32 },
    lanches: { cx: 50, cz: 27 },
    // Passeios
    pier: { cx: 20, cz: 40 },
    bosque: { cx: 20, cz: 16 },
    lago: { cx: 36, cz: 13 },
    // Cantinho de cada vizinho
    casaCapivara: { cx: 40, cz: 41 },
    casaGato: { cx: 20, cz: 34 },
    casaCoruja: { cx: 25, cz: 17 },
    casaOvelha: { cx: 47, cz: 16 },
    casaPorco: { cx: 37, cz: 32 },
    casaUrso: { cx: 47, cz: 42 },
    casaCachorra: { cx: 34, cz: 42 },
    // Terra da 0.7
    pomar: { cx: 45, cz: 8 },
    praiaLeste: { cx: 55, cz: 34 },
    pierLeste: { cx: 59, cz: 28 },
    praiaRosa: { cx: 11, cz: 36 },
    // Ao lado do portal do deserto (0.8), sem tapar a frente
    portal: { cx: 34, cz: 27 },
    // 0.9
    fazenda: { cx: 39, cz: 54 },
    praiaFazenda: { cx: 38, cz: 59 },
    ponteLonga: { cx: 31, cz: 45 },
  },
};
