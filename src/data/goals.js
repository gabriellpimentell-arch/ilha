// Objetivos suaves, na ordem em que aparecem. Só dados: a lógica fica em progress.js.
// filtro: { caminho: valor } ou { caminho: [valores aceitos] }; o caminho pode ter ponto ('obj.type').
// distinto (opcional): caminho do campo que não pode repetir (ex.: vizinhos diferentes).
const PLANTAS = ['tree', 'flower_red', 'flower_yellow', 'flower_blue'];

export const GOALS = [
  {
    id: 'oi_vizinho',
    titulo: 'Diga oi a um vizinho',
    dica: 'Ande com WASD, chegue pertinho e aperte E.',
    evento: 'talk', alvo: 1,
    premio: { coins: 50 },
  },
  {
    id: 'sacudir_arvore',
    titulo: 'Sacuda uma árvore',
    dica: 'Pare de frente para uma árvore e aperte E.',
    evento: 'shake', alvo: 1,
    premio: { inv: { shell: 1 } }, // garante algo para vender em seguida
  },
  {
    id: 'primeira_venda',
    titulo: 'Venda um achado',
    dica: 'Leve uma fruta ou concha até a caixa de vendas e aperte E.',
    evento: 'sell', alvo: 1,
    premio: { coins: 50 },
  },
  {
    id: 'criar_terreno',
    titulo: 'Faça a ilha crescer',
    dica: 'Aperte 2, vire para a água e use Espaço para criar chão.',
    evento: 'terrain', filtro: { op: 'raise' }, alvo: 3,
    premio: { coins: 80 },
  },
  {
    id: 'remover_terreno',
    titulo: 'Cave um pouquinho',
    dica: 'Aperte 3 e use Espaço para baixar o chão à sua frente.',
    evento: 'terrain', filtro: { op: 'lower' }, alvo: 2,
    premio: { inv: { seed_red: 1, seed_yellow: 1 } }, // sementes para o próximo objetivo
  },
  {
    id: 'plantar',
    titulo: 'Plante uma sementinha',
    dica: 'Aperte 6, escolha uma semente e use Espaço num chão livre.',
    evento: 'plant', filtro: { 'obj.type': PLANTAS }, alvo: 1,
    premio: { inv: { seed_tree: 1 } },
  },
  {
    id: 'regar',
    titulo: 'Dê água a uma plantinha',
    dica: 'Aperte 5, olhe para a planta e use Espaço. Ela cresce até amanhã!',
    evento: 'water', alvo: 1,
    premio: { inv: { seed_blue: 1 } },
  },
  {
    id: 'entrar_em_casa',
    titulo: 'Conheça sua casinha',
    dica: 'Vá até a porta da casa e aperte E para entrar.',
    evento: 'enter', alvo: 1,
    premio: { inv: { lamp: 1 } },
  },
  {
    id: 'dormir',
    titulo: 'Tire uma boa soneca',
    dica: 'Dentro de casa, chegue perto da cama e aperte E.',
    evento: 'sleep', alvo: 1,
    premio: { coins: 100 },
  },
  {
    id: 'dois_vizinhos',
    titulo: 'Converse com os dois vizinhos',
    dica: 'O coelho e a raposa adoram visita. Chegue perto e aperte E.',
    evento: 'talk', distinto: 'npc.id', alvo: 2,
    premio: { coins: 100, inv: { bench: 1 } },
  },
];
