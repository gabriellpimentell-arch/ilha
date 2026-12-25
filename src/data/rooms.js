// Salas das lojas e da prefeitura: só dados. A chave é o tipo do prédio (data/buildings.js).
// look: piso ('tabuas' ou 'ladrilho' com size, xadrez, flor), papel de parede (paper: motif, colors, stripe, wide, force),
// meia-parede (wainscot: 'lambri' | 'almofadas' | 'azulejo') e lamps (arandelas: [parede, posição, altura]); ver interior.js.
// size: metade da largura (x) e da profundidade (z), em metros; a porta fica no meio do lado sul (+z).
// keeper: onde o dono atende, atrás do balcão, dia e noite. trail: caminho livre da porta até lá.
// service: lugar do cliente no balcão (o jogo fala com o dono; estes dois servem para os testes conferirem a sala).
// props: [modelo, x, z, quartos de volta, w, d] com w x d = pegada JÁ GIRADA que bloqueia (sem ela, não bloqueia).
// walls: [modelo, parede ('n' | 'o' | 'l'), posição ao longo dela, altura].
// spots: pontos de curiosidade; coleta: true abre a coleção.
export const QUARTER = Math.PI / 2;

export const ROOMS = {
  pharmacy: {
    size: { x: 3, z: 2.5 },
    look: {
      floor: 'ladrilho', size: 0.5, xadrez: true, floorColors: ['#fbf6e8', '#c2e3d5'], base: '#7fae9f',
      wall: '#f7fbf0', panel: '#9ed6c3', trim: '#ffffff', skirt: '#3f9482', wainscot: 'azulejo',
      paper: { motif: 'cruzinha', colors: ['#7cc4ab', '#f0a58c'], stripe: '#e4f3e6', wide: 0.5 },
      lamps: [['n', -2.55, 1.85], ['n', 2.55, 1.85]],
    },
    keeper: { x: 0, z: -1.45, rot: 0 }, trail: [[1.45, 1.2], [1.45, -1.4], [0, -1.45]],
    service: { x: 0, z: -0.1, label: 'Farmacinha: ver a loja' },
    props: [
      ['sala_balcao_farmacia', 0, -0.72, 0, 2.02, 0.6],
      ['sala_estante_farmacia', -1.51, -2.28, 0, 1.45, 0.4], ['sala_estante_farmacia_b', 0, -2.28, 0, 1.45, 0.4],
      ['sala_estante_farmacia', 1.51, -2.28, 0, 1.45, 0.4],
      ['sala_balanca', -2.62, -0.3, 1, 0.5, 0.5],
      ['chair', -2.68, 0.75, 1, 0.46, 0.46], ['chair', -2.68, 1.35, 1, 0.46, 0.46],
      ['plantpot', -2.68, 2.1, 0, 0.46, 0.46], ['plantpot', 2.68, 2.1, 0, 0.46, 0.46],
      ['shelf', 2.77, 0.5, 3, 0.36, 1.0], ['doormat', 0, 2.17, 0],
    ],
    walls: [
      ['window', 'l', -1.0, 1.6], ['sala_bando_menta', 'l', -1.0, 1.6], ['window', 'o', 1.05, 1.6], ['sala_bando_menta', 'o', 1.05, 1.6],
      ['sala_cartaz_farmacia', 'o', -0.95, 1.5], ['sala_relogio', 'n', 0, 2.12], ['sala_ervas', 'n', -1.35, 2.13], ['sala_ervas', 'n', 1.35, 2.13],
    ],
    spots: [
      { x: -2.05, z: -0.3, label: 'Subir na balança', say: ['A balança marcou: exatamente uma pessoa.', 'A balança piscou e disse que você está ótimo.', 'Deu o peso de sete melancias. Melhor não contar ao Chico.'] },
      { x: 2.2, z: 0.5, label: 'Olhar a estante', say: ['"Chás para tudo, menos para pressa."', 'Um manual de curativos com desenhos de patinhas.', 'Tudo em ordem alfabética. Até os clipes.'] },
    ],
  },

  florist: {
    size: { x: 3, z: 2.5 },
    look: {
      floor: 'tabuas', floorColors: ['#ecd2ab', '#e4c698', '#f1dab8', '#dfbf90'], base: '#a07a55',
      wall: '#fff2ec', panel: '#b7d8a2', trim: '#fffaf2', skirt: '#a087c8', wainscot: 'lambri',
      paper: { motif: 'flores', colors: ['#f59db5', '#c3a6ea', '#ffc27a', '#8fc07a'], step: 0.32, force: 0.75 },
      lamps: [['n', -2.0, 1.95], ['n', 2.0, 1.95]],
    },
    keeper: { x: 0, z: -1.45, rot: 0 }, trail: [[1.45, 1.2], [1.45, -1.4], [0, -1.45]],
    service: { x: 0, z: -0.1, label: 'Floricultura: ver a loja' },
    props: [
      ['sala_balcao_flor', 0, -0.72, 0, 2.02, 0.6],
      ['sala_trelica', -0.82, -2.28, 0, 1.55, 0.4], ['sala_trelica_b', 0.82, -2.28, 0, 1.55, 0.4],
      ['sala_expositor_flor', -2.52, 0.15, 1, 0.86, 1.4], ['sala_expositor_flor', 2.52, 0.55, 3, 0.86, 1.4],
      ['flowerpot', -2.6, -1.95, 0, 0.6, 0.6], ['flowerpot', 2.6, -1.95, 0, 0.6, 0.6],
      ['flowerpot', -2.6, 2.02, 0, 0.6, 0.6], ['plantpot', 2.68, 2.1, 0, 0.46, 0.46],
      ['rug', 0, 1.0, 0], ['doormat', 0, 2.17, 0],
    ],
    walls: [
      ['window', 'o', -0.95, 1.6], ['sala_bando_rosa', 'o', -0.95, 1.6], ['window', 'l', -0.75, 1.6], ['sala_bando_rosa', 'l', -0.75, 1.6],
      ['sala_cartaz_flor', 'o', 1.25, 1.5], ['sala_ervas', 'n', 0, 2.13],
    ],
    spots: [
      { x: -1.78, z: 0.15, label: 'Cheirar as flores', say: ['Cheirinho de manhã de domingo.', 'Uma abelha saiu daqui muito satisfeita.', 'Atchim! Valeu a pena.'] },
      { x: 1.78, z: 0.55, label: 'Cheirar as flores', say: ['Esta tem cheiro de chuva. Boa chuva.', 'A plaquinha diz: "fale baixo, estão desabrochando".', 'Você elogiou uma flor. Ela ficou mais rosa.'] },
    ],
  },

  grocer: {
    size: { x: 3, z: 2.5 },
    look: {
      floor: 'ladrilho', size: 0.6, flor: true, floorColors: ['#dd9a72', '#d48d64', '#e3a680', '#d99369'], base: '#96603f',
      wall: '#fff5d8', panel: '#a5cf7e', trim: '#fff3d8', skirt: '#5c9a45', wainscot: 'lambri',
      paper: { motif: 'citros', colors: ['#f7a94a', '#f4d04e', '#8cc063'], step: 0.34, force: 0.8 },
      lamps: [['n', -2.0, 1.95], ['n', 2.0, 1.95]],
    },
    keeper: { x: 0, z: -1.45, rot: 0 }, trail: [[1.45, 1.2], [1.45, -1.4], [0, -1.45]],
    service: { x: 0, z: -0.1, label: 'Hortifruti: ver a loja' },
    props: [
      ['sala_balcao_fruta', 0, -0.72, 0, 2.02, 0.6],
      ['sala_estante_fruta', -0.82, -2.27, 0, 1.5, 0.42], ['sala_estante_fruta_b', 0.82, -2.27, 0, 1.5, 0.42],
      ['sala_banca_a', -2.6, 0.2, 1, 0.7, 1.45], ['sala_banca_b', 2.6, 0.6, 3, 0.7, 1.45],
      ['crate', -2.55, -1.95, 0, 0.85, 0.85], ['barrel', 2.55, -1.95, 0, 0.8, 0.8],
      ['barrel', -2.55, 1.95, 0, 0.8, 0.8], ['doormat', 0, 2.17, 0],
    ],
    walls: [
      ['window', 'o', -0.75, 1.6], ['sala_bando_coral', 'o', -0.75, 1.6], ['window', 'l', -0.7, 1.6], ['sala_bando_coral', 'l', -0.7, 1.6],
      ['sala_cartaz_fruta', 'o', 1.05, 1.5], ['sala_lousa', 'n', 0, 2.06],
    ],
    spots: [
      { x: -1.95, z: 0.2, label: 'Olhar as frutas', say: ['As maçãs foram lustradas uma por uma.', 'Tem um bilhete: "aperte com carinho".', 'As uvas estão mais bem penteadas que você.'] },
      { x: 1.95, z: 0.6, label: 'Olhar as frutas', say: ['Cheiro de laranja recém-descascada.', 'Uma pera com formato de lâmpada. Ou o contrário.', 'As bananas estão em reunião. Melhor não interromper.'] },
    ],
  },

  townhall: {
    size: { x: 3.6, z: 2.8 },
    look: {
      floor: 'tabuas', floorColors: ['#b57b50', '#ad7348', '#bd8459', '#a66c43'], base: '#5f3d29',
      wall: '#fbf0d8', panel: '#86a5cc', trim: '#f6dfa6', skirt: '#4d6f9f', wainscot: 'almofadas',
      paper: { motif: 'real', colors: ['#f1dcb0', '#e3b658'], stripe: '#f6e6c4', wide: 0.5 },
      lamps: [['n', -2.95, 2.0], ['n', 2.95, 2.0]],
    },
    keeper: { x: 0, z: -1.5, rot: 0 }, trail: [[1.55, 1.3], [1.55, -1.5], [0, -1.5]],
    service: { x: 0, z: -0.12, label: 'Ver o livro da coleção', coleta: true },
    props: [
      ['sala_mesa_prefeito', 0, -0.76, 0, 2.02, 0.64], ['sala_cadeira_prefeito', 0, -2.25, 0, 0.72, 0.6],
      ['sala_bandeira_ilha', -1.05, -2.5, 0, 1.0, 0.36], ['sala_bandeira_vila', 0.85, -2.5, 0, 1.0, 0.36],
      ['shelf', -2.95, -2.58, 0, 1.0, 0.36], ['shelf', 2.95, -2.58, 0, 1.0, 0.36],
      ['sala_vitrine', -3.28, -0.35, 1, 0.52, 1.22], ['sala_vitrine', 3.28, -0.35, 3, 0.52, 1.22],
      ['chair', -3.28, 1.1, 1, 0.46, 0.46], ['chair', -3.28, 1.7, 1, 0.46, 0.46], ['chair', 3.28, 1.1, 3, 0.46, 0.46], ['chair', 3.28, 1.7, 3, 0.46, 0.46],
      ['plantpot', -3.28, 2.4, 0, 0.46, 0.46], ['plantpot', 3.28, 2.4, 0, 0.46, 0.46],
      ['sala_tapete', 0, 1.12, 0],
    ],
    walls: [
      ['sala_brasao', 'n', 0, 1.98], ['window', 'n', -1.85, 1.65], ['window', 'n', 1.85, 1.65], ['window', 'o', 0.6, 1.65], ['window', 'l', 0.6, 1.65],
      ['sala_bando_azul', 'n', -1.85, 1.65], ['sala_bando_azul', 'n', 1.85, 1.65], ['sala_bando_azul', 'o', 0.6, 1.65], ['sala_bando_azul', 'l', 0.6, 1.65],
      ['picture', 'o', 2.0, 1.6], ['picture', 'l', 2.0, 1.6], ['sala_relogio', 'o', -1.5, 1.75],
    ],
    spots: [
      { x: -2.68, z: -0.35, label: 'Ver a coleção', coleta: true }, { x: 2.68, z: -0.35, label: 'Ver a coleção', coleta: true },
      { x: -2.95, z: -2.02, label: 'Olhar os livros', say: ['"Atas da ilha, volume 1: discussão sobre o lanche."', '"Atas da ilha, volume 2: ainda o lanche."', 'Um mapa antigo, com um X e a palavra "bolinhos".'] },
      { x: 2.95, z: -2.02, label: 'Olhar os livros', say: ['"Mil e um discursos curtos". Tem oitocentas páginas.', '"Etiqueta para capivaras". Muito grifado.', 'Um álbum com fotos de todos os vizinhos sorrindo.'] },
    ],
  },
};
