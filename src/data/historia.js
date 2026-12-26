// Missões da Ilha do Recomeço (contrato 1.0, seção 4; números em docs/prompt/08-ilha-nova.md, seção 5). Só dados. Dono: progressão.
// Os ids ficam nos saves: não mude nem reaproveite, nem troque a ordem das metas de uma missão. Falas: falas-historia.js. Material: OBRAS (receitas.js).
//
// npc: quem pede (null = ninguém). depois: missões que precisam estar feitas; prontas: quantos `pedido` já feitos.
// pedido: conta como pedido pronto. chega: a pessoa vem de barquinho. auto: abre sozinha, sem conversa.
// da, daFerramentas: ao abrir. premio, poe (objetos ao lado da porta da construção), abre (chaves): ao terminar.
// de: como a obra se chama nas contas ('Tábuas da prefeitura').
// ajuda: de manhã, com a meta aberta e sem nenhum dos itens `sem`, ganha `da` (para nunca travar).
// metas: todas, em qualquer ordem; cumprida uma vez, vale para sempre.
//   { constroi, dono? } | { fala: npc } | { tem: tipo, n? } | { poe: lote }
//   { conta: evento, filtro?, distinto?, alvo, sempre? }   sempre: conta mesmo antes de a missão abrir
//   { leva: { itens?, tipo?, n, distintos?, vale? }, devolve? }
//   { confere: nome, alvo, ... }   nomes e parâmetros: pedidos.js
//   texto e arte (id de icons.js): a linha da meta na aba Missões.
const ARVORES = ['tree', 'pine', 'palm'];
const FLORES = ['flower_red', 'flower_yellow', 'flower_blue', 'flower_pink', 'flower_white', 'flower_purple'];
const FRUTAS = ['fruit', 'orange', 'pear', 'cherry', 'peach', 'banana'];

export const MISSOES = [
  {
    id: 'acordar', npc: null, auto: true, depois: [], titulo: 'Onde é que eu estou?',
    dica: 'Tem uma fumacinha acima das árvores. Siga até ela e veja quem está lá.',
    metas: [{ fala: 'capivara', texto: 'Achar quem fez a fumaça', arte: 'ui_map' }],
  },
  {
    id: 'bancada', npc: 'capivara', depois: ['acordar'], titulo: 'Monte uma bancada', de: 'da bancada',
    dica: 'Derrube uma árvore com o machadinho. Com 4 troncos, a mochila mostra Montar bancada.',
    daFerramentas: ['axe'],
    metas: [
      { conta: 'corte', filtro: { 'obj.type': ARVORES, resto: false }, alvo: 1, texto: 'Derrubar uma árvore', arte: 'tool_axe' },
      { tem: 'bancada', texto: 'Pôr a bancada no chão', arte: 'bancada' },
    ],
  },
  {
    id: 'prefeitura', npc: 'capivara', depois: ['bancada'], titulo: 'Reconstrua a prefeitura', de: 'da prefeitura',
    dica: 'Tábuas saem dos troncos, na bancada. O entulho dá pedras e pregos. Entregue na plaquinha, do lado de fora.',
    metas: [
      { constroi: 'townhall' },
      { confere: 'entulho', alvo: 8, texto: 'Limpar o entulho', arte: 'entulho_a' }, // 8 montinhos já dão os 8 pregos: não obriga a caçar o último
    ],
    premio: { coins: 50 }, abre: ['cartola', 'colecao'],
  },
  {
    id: 'terreno', npc: 'capivara', depois: ['prefeitura'], titulo: 'Escolha o seu cantinho',
    dica: 'Segure o terreno pela mochila, ande até o lugar de que mais gostar e finque as estacas.',
    da: { lote_casa: 1 },
    metas: [{ poe: 'lote_casa', texto: 'Fincar o terreno da casa', arte: 'lote_casa' }],
    premio: { inv: { semente_beterraba: 8 } },
  },
  {
    id: 'casa', npc: null, auto: true, depois: ['terreno'], titulo: 'Construa sua casa', de: 'da sua casa',
    dica: 'Are a terra, plante as beterrabas, regue e durma: elas viram a tinta. O resto sai da bancada.',
    metas: [
      { constroi: 'house' },
      { conta: 'colheita', filtro: { planta: 'beterraba' }, alvo: 8, sempre: true, texto: 'Colher beterrabas', arte: 'beterraba' },
    ],
    premio: { coins: 30, inv: { flowerpot: 1 } }, poe: ['mailbox', 'sellbox'],
  },
  {
    id: 'chafariz', npc: 'capivara', depois: ['terreno'], titulo: 'Água na praça, só na praça', de: 'do chafariz',
    dica: 'O chafariz antigo já vale como terreno. Para mudar de lugar, recolha na plaquinha antes de entregar algo.',
    metas: [{ constroi: 'fountain' }],
  },
  {
    id: 'praca', npc: 'capivara', depois: ['chafariz'], titulo: 'A cidade do seu jeito',
    dica: 'Pisos e enfeites saem da bancada. Ponha onde quiser: não existe lugar errado.',
    metas: [
      { confere: 'pisos', alvo: 24, texto: 'Blocos de piso calçado', arte: 'piso_pedra' },
      { confere: 'pisos', tipos: true, alvo: 3, texto: 'Desenhos de piso diferentes', arte: 'piso_fino' },
      { confere: 'enfeites', alvo: 4, texto: 'Enfeites', arte: 'bench' },
      { confere: 'enfeites', tipos: true, alvo: 3, texto: 'Tipos de enfeite diferentes', arte: 'flowerpot' },
    ],
    premio: { coins: 60, inv: { fence_white: 4 } },
  },
  {
    id: 'porto', npc: 'capivara', depois: ['casa', 'chafariz'], titulo: 'Um cantinho para os barcos', de: 'do porto',
    dica: 'O porto fica de costas para o mar. Perto dele, cave com a pá, em Abaixar, até a água do mar entrar.',
    da: { lote_porto: 1 },
    metas: [
      { constroi: 'porto' },
      { confere: 'canal', alvo: 6, perto: 3, texto: 'Cavar o canalzinho', arte: 'tool_shovel' },
    ],
  },
  {
    id: 'flora', npc: 'ovelha', chega: true, depois: ['porto'], titulo: 'Uma floricultura cheirosa', de: 'da floricultura',
    dica: 'Escolha onde a loja vai ficar. As flores podem nascer em qualquer grama ou terra arada.',
    da: { lote_floricultura: 1, seed_red: 2, seed_yellow: 2, seed_blue: 1 },
    metas: [
      { constroi: 'florist' },
      { conta: 'plant', filtro: { 'obj.type': FLORES }, alvo: 5, texto: 'Plantar flores', arte: 'seed_red' },
    ],
    ajuda: { meta: 1, sem: FLORES.map((f) => f.replace('flower', 'seed')), da: { seed_red: 1 }, texto: 'A Flora achou mais uma sementinha no bolso. É sua!' },
    premio: { inv: { bouquet: 1, seed_pink: 1, seed_white: 1, seed_purple: 1 } },
  },
  {
    id: 'zeca', npc: 'esquilo', chega: true, pedido: true, depois: ['flora'], titulo: 'Endereço novo', de: 'da casa do Zeca',
    dica: 'O caminho vai do porto à prefeitura, sem falha. Terra batida serve, e sai de graça com a pá, em Piso.',
    da: { lote_zeca: 1 },
    metas: [
      { constroi: 'cottage_a', dono: 'esquilo' },
      { confere: 'caminho', alvo: 1, texto: 'Caminho do porto à prefeitura', arte: 'ui_floor' },
    ],
    premio: { inv: { lamp: 1 } },
  },
  {
    id: 'olivia', npc: 'coruja', chega: true, pedido: true, depois: ['flora'], titulo: 'A farmacinha', de: 'da farmacinha',
    dica: 'Pegue bichinhos com a rede e mostre à Dra. Olívia, um por vez ou todos juntos. Ela devolve.',
    da: { lote_farmacinha: 1 },
    metas: [
      { constroi: 'pharmacy' },
      { leva: { tipo: 'bicho', n: 3, distintos: 3 }, devolve: true, texto: 'Mostrar bichinhos diferentes', arte: 'bicho_borboleta' },
    ],
    premio: { inv: { med_vitamina: 1, med_cha: 1, med_tonico: 1, med_adubo: 1 } },
  },
  {
    id: 'nino', npc: 'gato', chega: true, pedido: true, depois: ['flora'], prontas: 1, titulo: 'A barraca de pesca', de: 'da barraca de pesca',
    dica: 'Pesque com a vara e mostre os peixes ao Nino, um por vez ou todos juntos. Ele devolve.',
    da: { lote_pesca: 1 },
    metas: [
      { constroi: 'stall_fish' },
      { leva: { tipo: 'peixe', n: 3, distintos: 3 }, devolve: true, texto: 'Mostrar peixes diferentes', arte: 'fish_sardinha' },
    ],
    premio: { inv: { isca: 10 } },
  },
  {
    id: 'pipoca', npc: 'coelho', chega: true, pedido: true, depois: ['flora'], prontas: 2, titulo: 'Uma casinha pulante', de: 'da casa da Pipoca',
    dica: 'Leve colheitas da sua horta à Pipoca, aos poucos se quiser. Cada cenoura vale por duas.',
    da: { lote_pipoca: 1 },
    metas: [
      { constroi: 'cottage_a', dono: 'coelho' },
      { leva: { tipo: 'horta', itens: ['strawberry', 'watermelon'], n: 6, vale: { cenoura: 2 } }, texto: 'Colheitas para a Pipoca', arte: 'cenoura' },
    ],
    premio: { inv: { med_adubo: 2 } },
  },
  {
    id: 'celeiro', npc: 'capivara', pedido: true, depois: ['flora'], prontas: 3, titulo: 'Bichinhos sem casa', de: 'do celeiro',
    dica: 'Cerque a grama em volta da porta do celeiro, sem buraco e com a porteira. Faltou cerca? A bancada faz.',
    da: { lote_celeiro: 1, porteira: 1, fence: 12 },
    metas: [
      { constroi: 'celeiro' },
      { confere: 'cercado', alvo: 20, texto: 'Blocos de grama no cercado', arte: 'porteira' },
    ],
    poe: ['cocho', 'feno'],
  },
  {
    id: 'tobias', npc: 'raposa', chega: true, pedido: true, depois: ['flora'], prontas: 4, titulo: 'De frente para o mar', de: 'da casa do Tobias',
    dica: 'O guarda-sol sai da bancada. Ponha na areia, a até 3 blocos do mar.',
    da: { lote_tobias: 1 },
    metas: [
      { constroi: 'cottage_b', dono: 'raposa' },
      { confere: 'perto', tipo: 'parasol', de: 'mar', ate: 3, piso: ['areia', 'areia_rosa'], alvo: 1, texto: 'Guarda-sol na areia', arte: 'parasol' },
    ],
    premio: { inv: { bench: 1 } },
  },
  {
    id: 'chico', npc: 'porco', chega: true, pedido: true, depois: ['flora'], prontas: 5, titulo: 'O hortifruti', de: 'do hortifruti',
    dica: 'Leve frutas de árvore ao Chico, de 2 tipos. Pode ser aos poucos.',
    da: { lote_hortifruti: 1 },
    metas: [
      { constroi: 'grocer' },
      { leva: { itens: FRUTAS, n: 10, distintos: 2 }, texto: 'Frutas para o Chico, de 2 tipos', arte: 'orange' },
    ],
    premio: { inv: { seed_cherry: 1, seed_peach: 1 } },
  },
  {
    id: 'mel', npc: 'cachorra', chega: true, pedido: true, depois: ['flora'], prontas: 6, titulo: 'Uma casa para correr em volta', de: 'da casa da Mel',
    dica: 'Com a pá, em Morro, erga 4 blocos juntos ao segundo degrau e mais 1 ao terceiro, encostado neles.',
    da: { lote_mel: 1 },
    metas: [
      { constroi: 'cottage_c', dono: 'cachorra' },
      { confere: 'morro', alvo: 5, texto: 'Blocos do morrinho', arte: 'ui_raise' },
    ],
    premio: { inv: { med_vitamina: 2 } },
  },
  {
    id: 'tiao', npc: 'urso', chega: true, pedido: true, depois: ['flora'], prontas: 7, titulo: 'A barraca de lanches', de: 'da barraca de lanches',
    dica: 'Ponha 2 bancos e 1 poste a até 4 blocos da barraca. Eles saem da bancada.',
    da: { lote_lanches: 1 },
    metas: [
      { constroi: 'stall_food' },
      { confere: 'perto', tipo: 'bench', de: 'stall_food', ate: 4, alvo: 2, texto: 'Bancos perto da barraca', arte: 'bench' },
      { confere: 'perto', tipo: 'lamp', de: 'stall_food', ate: 4, alvo: 1, texto: 'Poste perto da barraca', arte: 'lamp' },
    ],
    premio: { inv: { sanduiche: 3 } },
  },
  {
    id: 'lentilha', npc: 'tartaruga', chega: true, pedido: true, depois: ['flora'], prontas: 8, titulo: 'Devagar se chega em casa', de: 'da casa da Dona Lentilha',
    dica: 'Perto de um vizinho, abra a mochila e dê uma fruta, uma colheita, um lanche ou um buquê.',
    da: { lote_lentilha: 1 },
    metas: [
      { constroi: 'cottage_b', dono: 'tartaruga' },
      {
        conta: 'gift', distinto: 'npc.id', alvo: 3, texto: 'Presentes a vizinhos diferentes', arte: 'bouquet',
        filtro: { 'npc.id': ['capivara', 'ovelha', 'esquilo', 'coruja', 'gato', 'coelho', 'raposa', 'porco', 'cachorra', 'urso', 'pinguim'] },
      },
    ],
    premio: { inv: { parasol: 1, bouquet: 1 } },
  },
  {
    id: 'picole', npc: 'pinguim', chega: true, pedido: true, depois: ['flora'], prontas: 9, titulo: 'Um pinguim no lugar errado', de: 'da casa do Picolé',
    dica: 'Cave 6 blocos juntos perto da casa dele, com a pá, em Abaixar. A água não pode encostar no mar.',
    da: { lote_picole: 1 },
    metas: [
      { constroi: 'cottage_c', dono: 'pinguim' },
      { confere: 'piscina', alvo: 6, perto: 6, texto: 'Blocos da piscininha', arte: 'ed_agua' },
    ],
    premio: { inv: { sorvete: 3 } },
  },
];

/** Barquinho, em minutos de jogo (2 = 1 s). primeiro: depois do porto; depoisDaObra: depois de um pedido pronto; entre: de um barco ao outro; juntos: visitantes com pedido aberto ao mesmo tempo. */
export const BARCO = { primeiro: 60, depoisDaObra: 180, entre: 60, juntos: 2 };
/** Construções prontas depois do porto para destrancar a plaquinha. */
export const PLACA = { construcoes: 5 };
/** Começo: 8h do dia 1, sem nada; o relógio só anda com o machadinho (08, seção 1). */
export const START_HISTORIA = { minutes: 480, coins: 0, inv: {}, tem: [] };
