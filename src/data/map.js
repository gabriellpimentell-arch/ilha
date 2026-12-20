// Mapa inicial: ilha de 16x16 no centro de 24x24 (linha = cz, coluna = cx).
// Norte: casa no centro; mirante (nível 3) a nordeste, subindo pela trilha da coluna 16.
// Centro: a porta desce até a pracinha, que liga jardim (oeste), mirante (leste) e praia (sul).
// Sudeste: laguinho 2x2 do pato. Atrás da casa: uma flor azul escondida.
// Letras: . água | a areia | g grama | c caminho | G grama n2 | C caminho n2 | H grama n3

const rows = [
  '........................', // 0
  '........................', // 1
  '........................', // 2
  '........................', // 3
  '.......gggggggGGGG......', // 4
  '......ggggggggGHHGG.....', // 5  casa: cx 8-12, cz 5-8
  '.....gggggggggGHHGG.....', // 6
  '....agggggggggGGCGGg....', // 7
  '....aggggggggggGCGga....', // 8
  '....agggggcgggggcgga....', // 9  porta em cx 10
  '....agggggcgggggcgga....', // 10
  '....agggggcccccccgga....', // 11
  '....aggggccccgggggga....', // 12 pracinha: cx 9-12, cz 12-14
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

const objects = [
  // Casa e arredores
  { type: 'house', cx: 8, cz: 5, rot: 0 },
  { type: 'mailbox', cx: 8, cz: 9, rot: 0 },
  { type: 'sellbox', cx: 13, cz: 9, rot: 0 },

  // Árvores
  { type: 'tree', cx: 6, cz: 5, rot: 0, stage: 2, fruit: 3 },
  { type: 'tree', cx: 18, cz: 6, rot: 1, stage: 2, fruit: 3 },
  { type: 'tree', cx: 18, cz: 9, rot: 2, stage: 2, fruit: 3 },
  { type: 'tree', cx: 6, cz: 15, rot: 3, stage: 2, fruit: 3 },
  { type: 'tree', cx: 17, cz: 15, rot: 0, stage: 2, fruit: 3 },
  { type: 'tree', cx: 14, cz: 16, rot: 1, stage: 2, fruit: 3 },
  { type: 'tree', cx: 8, cz: 15, rot: 0, stage: 1, fruit: 0 },

  // Jardim
  { type: 'fence', cx: 5, cz: 10, rot: 0 },
  { type: 'fence', cx: 6, cz: 10, rot: 0 },
  { type: 'fence', cx: 7, cz: 10, rot: 0 },
  { type: 'flower_red', cx: 5, cz: 11, rot: 0, stage: 1 },
  { type: 'flower_yellow', cx: 6, cz: 11, rot: 1, stage: 1 },
  { type: 'flower_blue', cx: 7, cz: 11, rot: 2, stage: 1 },
  { type: 'flower_blue', cx: 5, cz: 13, rot: 3, stage: 1 },
  { type: 'flower_red', cx: 6, cz: 13, rot: 0, stage: 1 },
  { type: 'flower_yellow', cx: 7, cz: 13, rot: 1, stage: 1 },

  // Flores soltas
  { type: 'flower_yellow', cx: 7, cz: 8, rot: 0, stage: 1 },
  { type: 'flower_blue', cx: 9, cz: 4, rot: 1, stage: 1 },
  { type: 'flower_yellow', cx: 14, cz: 6, rot: 2, stage: 1 },
  { type: 'flower_blue', cx: 17, cz: 7, rot: 3, stage: 1 },
  { type: 'flower_red', cx: 14, cz: 10, rot: 0, stage: 1 },
  { type: 'flower_blue', cx: 14, cz: 13, rot: 1, stage: 1 },
  { type: 'flower_red', cx: 17, cz: 13, rot: 2, stage: 1 },

  // Arbustos e pedras
  { type: 'bush', cx: 5, cz: 6, rot: 0 },
  { type: 'bush', cx: 15, cz: 9, rot: 1 },
  { type: 'rock', cx: 8, cz: 16, rot: 0 },
  { type: 'rock', cx: 19, cz: 13, rot: 1 },

  // Pracinha e caminho (banco olha para a praia)
  { type: 'bench', cx: 9, cz: 12, rot: 0 },
  { type: 'lamp', cx: 14, cz: 12, rot: 0 },
  { type: 'lamp', cx: 12, cz: 16, rot: 0 },

  // Praia
  { type: 'shell', cx: 5, cz: 17, rot: 0 },
  { type: 'shell', cx: 8, cz: 19, rot: 1 },
  { type: 'shell', cx: 13, cz: 18, rot: 2 },
  { type: 'shell', cx: 16, cz: 17, rot: 3 },
];

export const MAP = {
  rows,
  objects,
  spawn: { cx: 10, cz: 10 },
  points: {
    praia: { cx: 10, cz: 18 },
    jardim: { cx: 7, cz: 12 },
    praca: { cx: 11, cz: 13 },
    mirante: { cx: 16, cz: 6 },
    casaCoelho: { cx: 6, cz: 8 },
    casaRaposa: { cx: 18, cz: 11 },
  },
};
