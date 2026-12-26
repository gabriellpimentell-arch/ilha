// Objetivos suaves, na ordem em que aparecem. Só dados: a lógica fica em progress.js.
// filtro: { caminho: valor } ou { caminho: [valores aceitos] }; o caminho pode ter ponto ('obj.type').
// distinto (opcional): caminho do campo que não pode repetir (ex.: vizinhos diferentes).
// dica: cita o botão da tela e a tecla entre parênteses, para servir no celular e no computador.
// Dados dos eventos: 'plant' traz `item` (o que saiu da mochila); 'visit' com ponto 'placa' = abriu a edição da ilha; 'shake' traz `fruta` (o item que caiu); 'terrain' ganha `piso` (id em KINDS) no progress.js.
// historia: true = existe também na Ilha do Recomeço; o que muda lá está em NA_HISTORIA, no fim.
// Os ids ficam nos saves: não mude nem reaproveite.
const PLANTAS = ['tree', 'flower_red', 'flower_yellow', 'flower_blue', 'flower_pink', 'flower_white', 'flower_purple'];
const MUDAS = ['muda_tree', 'muda_orange', 'muda_pear', 'muda_cherry', 'muda_peach', 'muda_banana', 'muda_pine', 'muda_palm', 'muda_bush'];
const FRUTAS_NOVAS = ['orange', 'pear', 'cherry', 'peach', 'banana'];
const PISOS_NOVOS = ['cascalho', 'seixos', 'mosaico', 'rodelas', 'parquet', 'pisantes', 'folhas', 'areia_rosa'];
const LOJAS_VILA = ['farmacia', 'floricultura', 'hortifruti', 'pesca', 'lanches'];

export const GOALS = [
  {
    id: 'oi_vizinho', historia: true,
    titulo: 'Diga oi a um vizinho',
    dica: 'Chegue pertinho de alguém e toque em Agir (E).',
    evento: 'talk', alvo: 1,
    premio: { coins: 50 },
  },
  {
    id: 'sacudir_arvore', historia: true,
    titulo: 'Sacuda uma árvore',
    dica: 'Pare de frente para uma árvore e toque em Agir (E).',
    evento: 'shake', filtro: { 'obj.type': ['tree', 'pine', 'palm'] }, alvo: 1,
    premio: { inv: { shell: 1 } }, // garante algo para vender em seguida
  },
  {
    id: 'usar_item', historia: true,
    titulo: 'Coma alguma coisa',
    dica: 'Abra a mochila (I), escolha uma maçã e toque em Comer. Dá pique para correr!',
    evento: 'eat', alvo: 1,
    premio: { inv: { orange: 1, med_vitamina: 1 } },
  },
  {
    id: 'primeira_venda', historia: true,
    titulo: 'Venda um achado',
    dica: 'Leve uma fruta ou concha à caixa de vendas perto de casa e toque em Agir (E).',
    evento: 'sell', alvo: 1,
    premio: { coins: 50 },
  },
  {
    id: 'pegar_bicho', historia: true,
    titulo: 'Pegue um bichinho',
    dica: 'Escolha a rede (4), chegue perto de um bichinho e toque em Usar (Espaço).',
    evento: 'catch', filtro: { tipo: 'bicho' }, alvo: 1,
    premio: { inv: { med_cha: 1 } },
  },
  {
    id: 'criar_terreno', historia: true,
    titulo: 'Faça a ilha crescer',
    dica: 'Pegue a pá (2), escolha Subir (Z), vire para a água e toque em Usar (Espaço).',
    evento: 'terrain', filtro: { op: 'raise' }, alvo: 3,
    premio: { coins: 80 },
  },
  {
    id: 'remover_terreno', historia: true,
    titulo: 'Cave um pouquinho',
    dica: 'Com a pá (2), escolha Abaixar (X) e toque em Usar (Espaço).',
    evento: 'terrain', filtro: { op: 'lower' }, alvo: 2,
    premio: { inv: { seed_red: 1, seed_yellow: 1 } }, // sementes para o próximo objetivo
  },
  {
    id: 'trocar_piso', historia: true,
    titulo: 'Decore o chão',
    dica: 'Com a pá (2), escolha Piso (C) e um dos modelos. Depois toque em Usar (Espaço).',
    evento: 'terrain', filtro: { op: 'floor' }, alvo: 3,
    premio: { inv: { fence_white: 4 } },
  },
  {
    id: 'plantar', historia: true,
    titulo: 'Plante uma sementinha',
    dica: 'Na mochila (I), segure uma semente. Vire para a grama livre e toque em Usar (Espaço).',
    evento: 'plant', filtro: { 'obj.type': PLANTAS }, alvo: 1,
    premio: { inv: { seed_tree: 1 } },
  },
  {
    id: 'regar', historia: true,
    titulo: 'Dê água a uma plantinha',
    dica: 'Pegue o regador (3), olhe para a planta e toque em Usar (Espaço). Ela cresce até amanhã!',
    evento: 'water', alvo: 1,
    premio: { inv: { seed_blue: 1 } },
  },
  {
    id: 'arar_terra', historia: true,
    titulo: 'Prepare a terra',
    dica: 'Pegue a enxada, vire para a grama e toque em Usar (Espaço). Na terra arada tudo cresce mais rápido!',
    evento: 'terrain', filtro: { op: 'till' }, alvo: 3,
    premio: { inv: { muda_pine: 1 } }, // muda para o próximo objetivo
  },
  {
    id: 'plantar_muda', historia: true,
    titulo: 'Plante uma muda',
    dica: 'Às vezes cai uma muda ao sacudir uma planta. Segure a muda pela mochila (I) e toque em Usar (Espaço).',
    evento: 'plant', filtro: { item: MUDAS }, alvo: 1,
    premio: { coins: 60 },
  },
  {
    id: 'visitar_vila',
    titulo: 'Conheça a vila',
    dica: 'Siga os caminhos até a praça do chafariz, ao lado da sua ilha.',
    evento: 'visit', filtro: { ponto: 'vila' }, alvo: 1,
    premio: { coins: 60 },
  },
  {
    id: 'falar_prefeito',
    titulo: 'Conheça o prefeito',
    dica: 'O Prefeito Barnabé atende dentro da prefeitura, ao norte da praça, dia e noite. Entre e toque em Agir (E).',
    evento: 'talk', filtro: { 'npc.id': 'capivara' }, alvo: 1,
    premio: { inv: { isca: 5 } },
  },
  {
    id: 'comprar_vila',
    titulo: 'Faça compras na vila',
    dica: 'Entre numa loja da vila, ou vá a uma barraquinha, e toque em Agir (E) no balcão.',
    evento: 'buy', filtro: { loja: LOJAS_VILA }, alvo: 1,
    premio: { coins: 40 },
  },
  {
    id: 'pescar_peixe', historia: true,
    titulo: 'Pesque um peixe',
    dica: 'Pegue a vara (5), vire para a água e toque em Usar (Espaço). Quando a boia afundar, puxe!',
    evento: 'catch', filtro: { tipo: 'peixe' }, alvo: 1,
    premio: { inv: { isca: 5, med_tonico: 1 } },
  },
  {
    id: 'entrar_em_casa', historia: true,
    titulo: 'Conheça sua casinha',
    dica: 'Vá até a porta da sua casa e toque em Agir (E).',
    evento: 'enter', filtro: { onde: 'house' }, alvo: 1,
    premio: { inv: { lamp: 1 } },
  },
  {
    id: 'mover_movel', historia: true,
    titulo: 'Arrume a casa do seu jeito',
    dica: 'Dentro de casa, toque em Editar casa, arraste um móvel e toque em Pronto.',
    evento: 'room', alvo: 1,
    premio: { inv: { flowerpot: 1 } },
  },
  {
    id: 'editar_ilha',
    titulo: 'Veja a ilha do alto',
    dica: 'A plaquinha perto da sua casa abre a edição da ilha. Pare na frente dela e toque em Agir (E).',
    evento: 'visit', filtro: { ponto: 'placa' }, alvo: 1,
    premio: { inv: { fence_white: 4 } },
  },
  {
    id: 'trocar_visual', historia: true,
    titulo: 'Mude o visual',
    dica: 'No guarda-roupa da sua casa, toque em Agir (E) e troque os olhos, o cabelo ou a roupa.',
    evento: 'look', alvo: 1,
    premio: { coins: 60 },
  },
  {
    id: 'dormir', historia: true,
    titulo: 'Tire uma boa soneca',
    dica: 'Dentro de casa, chegue perto da cama e toque em Agir (E).',
    evento: 'sleep', alvo: 1,
    premio: { coins: 100 },
  },
  {
    id: 'dois_vizinhos', historia: true, // id antigo; hoje são quatro
    titulo: 'Converse com 4 vizinhos diferentes',
    dica: 'Os lojistas estão sempre na vila, de dia e de noite. Chegue perto e toque em Agir (E).',
    evento: 'talk', distinto: 'npc.id', alvo: 4,
    premio: { coins: 100, inv: { bench: 1 } },
  },
  {
    id: 'cinco_especies', historia: true,
    titulo: 'Colecione 5 espécies diferentes',
    dica: 'Valem peixes e bichinhos. Veja a coleção (B) e busque os prêmios na prefeitura.',
    evento: 'catch', filtro: { tipo: ['peixe', 'bicho'] }, distinto: 'id', alvo: 5,
    premio: { coins: 150, inv: { bouquet: 1 } },
  },
  {
    id: 'tres_frutas', historia: true,
    titulo: 'Colha 3 tipos de fruta',
    dica: 'Passeie pelo pomar. De frente para árvores diferentes, toque em Agir (E).',
    evento: 'shake', distinto: 'fruta', alvo: 3,
    premio: { inv: { seed_cherry: 1 } }, // semente para o próximo objetivo
  },
  {
    id: 'plantar_pomar', historia: true,
    titulo: 'Comece o seu pomar',
    dica: 'Plante uma cerejeira, laranjeira ou outra fruta nova na grama. O hortifruti vende as sementes.',
    evento: 'plant', filtro: { 'obj.type': 'tree', 'obj.fruta': FRUTAS_NOVAS }, alvo: 1,
    premio: { coins: 80, inv: { med_adubo: 2 } },
  },
  {
    id: 'piso_novo', historia: true,
    titulo: 'Faça um caminho caprichado',
    dica: 'Com a pá (2), escolha Piso (C) e use Seixos, Mosaico ou Rodelas de tronco em 4 lugares.',
    evento: 'terrain', filtro: { op: 'floor', piso: PISOS_NOVOS }, alvo: 4,
    premio: { coins: 120, inv: { flowerpot: 2 } },
  },
  {
    id: 'atravessar_portal',
    titulo: 'Atravesse o portal',
    dica: 'O arco de pedra fica ao lado da praça da vila. Pare na frente dele e toque em Agir (E).',
    evento: 'enter', filtro: { onde: 'portal' }, alvo: 1,
    premio: { inv: { suco: 2 } }, // fruta e lanche devolvem corações
  },
  {
    id: 'amigos_deserto',
    titulo: 'Faça 3 amigos no deserto',
    dica: 'Toque em Bater (Espaço) perto de um monstrinho. Ele fica tontinho, dá um presente e vira amigo!',
    evento: 'mob', alvo: 3,
    premio: { coins: 120, inv: { sanduiche: 1 } },
  },
  {
    id: 'melhorar_vila',
    titulo: 'Deixe a vila mais bonita',
    dica: 'Leve os achados do deserto ao Prefeito Barnabé e escolha Melhorar a vila.',
    evento: 'vila', alvo: 1,
    premio: { coins: 200, inv: { bouquet: 1 } },
  },
];

/**
 * Na Ilha do Recomeço (progress.js): quando = desde quando aparece e conta, no formato de `depois` das receitas
 * ({ missao, fase: 1 aberta | 2 feita } ou { ferramenta }). O resto troca o campo do objetivo. Antes da prefeitura, nenhum: moeda ainda não serve para nada.
 */
const feita = (missao) => ({ missao, fase: 2 }), com = (ferramenta) => ({ ferramenta });
export const NA_HISTORIA = {
  oi_vizinho: { quando: feita('porto') },
  sacudir_arvore: { quando: feita('prefeitura') },
  usar_item: { quando: feita('prefeitura') },
  primeira_venda: { quando: feita('prefeitura'), dica: 'Leve uma fruta ou concha ao prefeito e escolha Ver a cartola. Ela compra de tudo!' },
  pegar_bicho: { quando: com('net') },
  criar_terreno: { quando: com('shovel'), filtro: { op: ['land', 'beach'] }, dica: 'Pegue a pá (2), escolha Terra, vire para a água e toque em Usar (Espaço).' },
  remover_terreno: { quando: com('shovel'), dica: 'Com a pá (2), escolha Abaixar e toque em Usar (Espaço).' },
  trocar_piso: { quando: com('shovel'), dica: 'Com a pá (2), escolha Piso. Terra batida e gramas são de graça; os calçados saem da bancada.' },
  plantar: { quando: feita('prefeitura'), dica: 'Sacuda ou colha flores para achar sementes. Segure uma pela mochila (I) e toque em Usar (Espaço) na grama.' },
  regar: { quando: com('can'), dica: 'Encha o regador (3) na água, olhe para a planta e toque em Usar (Espaço).' },
  arar_terra: { quando: com('hoe'), dica: 'Pegue a enxada (6), vire para a grama e toque em Usar (Espaço). É na terra arada que a horta cresce.' },
  plantar_muda: { quando: feita('prefeitura'), dica: 'Tire o toco de uma árvore: ele deixa a muda. Segure pela mochila (I) e toque em Usar (Espaço).' },
  pescar_peixe: { quando: com('rod') },
  entrar_em_casa: { quando: feita('casa') },
  mover_movel: { quando: feita('casa') },
  trocar_visual: { quando: feita('casa') },
  dormir: { quando: feita('prefeitura'), dica: 'Vale a cama de folhas ou a da sua casa. Chegue perto e toque em Agir (E).' },
  dois_vizinhos: { quando: feita('flora'), dica: 'Gente nova chega de barquinho. Chegue perto e toque em Agir (E).' },
  cinco_especies: { quando: com('rod') },
  tres_frutas: { quando: feita('chico'), dica: 'O hortifruti vende sementes de árvores novas. Plante, regue e sacuda (E).' },
  plantar_pomar: { quando: feita('chico') },
  piso_novo: { quando: feita('chafariz'), dica: 'Faça pisos na bancada. Com a pá (2), em Piso, use Seixos, Mosaico ou Rodelas de tronco em 4 lugares.' },
};
