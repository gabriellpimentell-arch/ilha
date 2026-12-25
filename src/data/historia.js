// A história da ilha (1.0): receitas da bancada, materiais das obras, pedidos do prefeito e quem chega de barquinho. Só dados.
// A lógica fica em historia.js. Os ids ficam nos saves: não mude nem reaproveite.

/**
 * O que se faz. pede: { item: quantos }. mao: monta sem bancada. ferramenta: entra no cinto em vez da mochila.
 * depois: missão que libera a receita (sem o campo, já vem com a bancada). da: quantos saem (padrão 1).
 */
export const RECEITAS = [
  { id: 'bancada', pede: { galho: 6 }, mao: true },
  { id: 'madeira', pede: { galho: 4 } }, // ninguém fica preso sem árvore
  { id: 'axe', ferramenta: true, pede: { galho: 3, pedra: 2 } },
  { id: 'shovel', ferramenta: true, pede: { galho: 2, pedra: 3 } },
  { id: 'pick', ferramenta: true, pede: { madeira: 2, pedra: 3 } },
  { id: 'can', ferramenta: true, pede: { madeira: 3, pedra: 2 }, depois: 'prefeitura' },
  { id: 'hoe', ferramenta: true, pede: { madeira: 3, pedra: 3 }, depois: 'casa' },
  { id: 'net', ferramenta: true, pede: { galho: 6, madeira: 1 }, depois: 'casa' },
  { id: 'rod', ferramenta: true, pede: { galho: 4, madeira: 2 }, depois: 'porto' },
  { id: 'fence', pede: { galho: 2 }, da: 2, depois: 'casa' },
  { id: 'fence_white', pede: { madeira: 1 }, da: 2, depois: 'casa' },
  { id: 'bench', pede: { madeira: 5 }, depois: 'prefeitura' },
  { id: 'flowerpot', pede: { pedra: 2, flower: 1 }, depois: 'flora' },
  { id: 'lamp', pede: { madeira: 3, pedra: 4 }, depois: 'porto' },
  { id: 'parasol', pede: { madeira: 4, flower: 2 }, depois: 'porto' },
];

/** Terrenos: o item que se põe no chão e vira obra. dono: vizinho que vai morar ali. */
export const LOTES = {
  lote_casa: { type: 'house', nome: 'Terreno da sua casa' },
  lote_porto: { type: 'porto', nome: 'Terreno do porto' },
  lote_floricultura: { type: 'florist', nome: 'Terreno da floricultura' },
  lote_farmacia: { type: 'pharmacy', nome: 'Terreno da farmacinha' },
  lote_hortifruti: { type: 'grocer', nome: 'Terreno do hortifruti' },
  lote_pesca: { type: 'stall_fish', nome: 'Terreno da barraca de pesca' },
  lote_lanches: { type: 'stall_food', nome: 'Terreno da barraca de lanches' },
  lote_celeiro: { type: 'celeiro', nome: 'Terreno do celeiro' },
  lote_chafariz: { type: 'fountain', nome: 'Terreno do chafariz' },
  lote_coelho: { type: 'cottage_a', dono: 'coelho', nome: 'Terreno da Pipoca' },
  lote_esquilo: { type: 'cottage_a', dono: 'esquilo', nome: 'Terreno do Zeca' },
  lote_raposa: { type: 'cottage_b', dono: 'raposa', nome: 'Terreno do Tobias' },
  lote_tartaruga: { type: 'cottage_b', dono: 'tartaruga', nome: 'Terreno da Dona Lentilha' },
  lote_cachorra: { type: 'cottage_c', dono: 'cachorra', nome: 'Terreno da Mel' },
  lote_pinguim: { type: 'cottage_c', dono: 'pinguim', nome: 'Terreno do Picolé' },
};

/** Material de cada obra, por tipo de construção. */
export const OBRAS = {
  townhall: { madeira: 16, pedra: 10 },
  house: { madeira: 14, pedra: 6 },
  porto: { madeira: 18, pedra: 8 },
  florist: { madeira: 16, pedra: 6, flower: 5 },
  stall_fish: { madeira: 12, galho: 6, shell: 3 },
  pharmacy: { madeira: 16, pedra: 12, flower: 3 },
  grocer: { madeira: 18, pedra: 6, fruit: 6 },
  stall_food: { madeira: 14, pedra: 6, orange: 3 },
  cottage_a: { madeira: 14, pedra: 6 },
  cottage_b: { madeira: 12, pedra: 8 },
  cottage_c: { madeira: 14, pedra: 6 },
  celeiro: { madeira: 20, pedra: 8, galho: 10 },
  fountain: { pedra: 20, shell: 3 },
};

/**
 * Missões, na ordem em que podem aparecer. npc: quem pede. chega: vem de barquinho para pedir.
 * depois: missões que precisam estar feitas. da: itens entregues ao aceitar.
 * meta: { junta: { item: n } } | { tem: tipo no chão } | { ferramentas: [ids] } | { constroi: tipo, dono? }.
 * pedir: falas de quando pede (na primeira vez). lembrar: enquanto não acaba. fim: aviso curto de missão feita.
 */
export const MISSOES = [
  {
    id: 'bancada', npc: 'capivara', titulo: 'Monte uma bancada', depois: [], meta: { tem: 'bancada' },
    dica: 'Junte 6 galhos do chão. Na mochila, toque nos galhos e em Montar bancada. Depois, ponha a bancada no chão.',
    pedir: ['Ah, alguém! Que alívio! Eu sou o Prefeito Barnabé... prefeito de uma cidade que a enchente levou.',
      'A água veio, e lá se foi tudo. Só sobrou este pedacinho de terra e o que restou da minha prefeitura.',
      'Vamos recomeçar? Junte 6 galhos do chão e monte uma bancada. Com ela, a gente faz qualquer coisa!'],
    lembrar: ['Junte 6 galhos e monte a bancada. Estão espalhados pelo chão, a enchente trouxe um monte!'],
    fim: 'A bancada está pronta!',
  },
  {
    id: 'ferramentas', npc: 'capivara', titulo: 'Faça um machadinho e uma pá', depois: ['bancada'], meta: { ferramentas: ['axe', 'shovel'] },
    dica: 'Toque na bancada para fazer ferramentas. As pedrinhas estão no chão.',
    pedir: ['Que bancada bonita! Agora, as ferramentas.', 'Faça um machadinho, para conseguir madeira das árvores, e uma pá, para mexer na terra.',
      'E guarde este segredo: com a pá, dá para subir terra de dentro da água. A ilha fica do tamanho que você quiser!'],
    lembrar: ['Falta o machadinho e a pá. Use a bancada: precisa de galhos e pedrinhas.'],
    fim: 'Ferramentas prontas!',
  },
  {
    id: 'prefeitura', npc: 'capivara', titulo: 'Reconstrua a prefeitura', depois: ['ferramentas'], meta: { constroi: 'townhall' },
    dica: 'Leve madeira e pedra até a prefeitura. Pode levar aos poucos. O machadinho não derruba a árvore: ela descansa e dá mais.',
    pedir: ['Olhe só para ela. Eu tomava café naquela janela toda manhã...', 'Você me ajuda a reerguer a prefeitura? Precisamos de madeira e de pedra.',
      'Pode trazer aos pouquinhos. Sem pressa: a prefeitura já esperou a água baixar, ela espera mais um tiquinho.'],
    lembrar: ['Leve madeira e pedra até a prefeitura. Pode ser aos poucos!'],
    fim: 'A prefeitura está de pé!',
  },
  {
    id: 'casa', npc: 'capivara', titulo: 'Construa a sua casinha', depois: ['prefeitura'], da: { lote_casa: 1 }, meta: { constroi: 'house' },
    dica: 'Segure o terreno, escolha o lugar e toque em Usar. Se faltar espaço, aumente a ilha com a pá.',
    pedir: ['Minha prefeitura! Deu até vontade de fazer um discurso. Mas primeiro, um presente.', 'Este terreninho é seu. Ponha onde quiser e construa a sua casa!',
      'Se não couber, não tem problema: suba mais terra com a pá.'],
    lembrar: ['E a sua casinha? Ponha o terreno no chão e leve o material até ele.'],
    fim: 'Você tem uma casa! Tem até caixa de correio.',
  },
  {
    id: 'porto', npc: 'capivara', titulo: 'Construa o porto', depois: ['casa'], da: { lote_porto: 1 }, meta: { constroi: 'porto' },
    dica: 'O porto fica de costas para o mar. Fique na praia, olhe para a água e ponha o terreno.',
    pedir: ['Uma casa, uma prefeitura... e só nós dois. Está faltando gente nesta cidade!', 'Vamos construir um porto. Com ele, os barquinhos conseguem parar aqui.',
      'Tem muita gente procurando um lugar tranquilo para recomeçar.'],
    lembrar: ['O porto precisa ficar na beirinha, de costas para o mar.'],
    fim: 'O porto está pronto! Logo chega alguém.',
  },
  {
    id: 'flora', npc: 'ovelha', chega: true, titulo: 'Uma floricultura para a Flora', depois: ['porto'], da: { lote_floricultura: 1 }, meta: { constroi: 'florist' },
    pedir: ['Oi... que ilha cheirosa! Eu sou a Flora, e trabalho com flores.', 'A minha lojinha ficou debaixo da água, mas as sementes vieram todas no bolso.',
      'Você construiria uma floricultura para mim? Escolha o lugar, eu gosto de surpresa!'],
    lembrar: ['Estou sonhando com a floricultura. Já escolhi até o lugar do regador.'],
    fim: 'A floricultura da Flora abriu!',
  },
  {
    id: 'nino', npc: 'gato', chega: true, titulo: 'Uma barraca para o Nino', depois: ['flora'], da: { lote_pesca: 1 }, meta: { constroi: 'stall_fish' },
    pedir: ['Chegou o maior pescador dos sete mares! Bom... de um mar e meio. Nino, prazer!', 'Preciso de uma barraca de pesca. Eu entro com as histórias, você entra com a madeira.',
      'Com ela pronta, tem isca fresquinha todo dia!'],
    lembrar: ['Sem barraca, os peixes riem de mim. Eu ouvi, juro!'],
    fim: 'A barraca de pesca do Nino abriu!',
  },
  {
    id: 'pipoca', npc: 'coelho', chega: true, titulo: 'Uma casa para a Pipoca', depois: ['flora'], da: { lote_coelho: 1 }, meta: { constroi: 'cottage_a', dono: 'coelho' },
    pedir: ['Oiê! Eu sou a Pipoca! Vim no barco pulando o caminho todo, o barqueiro até enjoou!', 'Quero morar aqui! Você faz uma casinha para mim?',
      'Eu ajudo a cuidar do jardim. De todos os jardins!'],
    lembrar: ['Mal posso esperar pela casinha! Pulei tanto que fiz um buraco na areia.'],
    fim: 'A Pipoca ganhou uma casa!',
  },
  {
    id: 'olivia', npc: 'coruja', chega: true, titulo: 'Uma farmacinha para a Dra. Olívia', depois: ['nino'], da: { lote_farmacia: 1 }, meta: { constroi: 'pharmacy' },
    pedir: ['Boa noite. Ou bom dia? Para mim, dá no mesmo. Sou a Dra. Olívia, farmacêutica.', 'Uma cidade precisa de uma farmácia. Posso contar com você para construir a minha?',
      'Em troca, faço vitaminas, chás e um adubo que é uma beleza.'],
    lembrar: ['A farmacinha: madeira, pedra e algumas flores. Anotei tudo com precisão.'],
    fim: 'A farmacinha da Dra. Olívia abriu!',
  },
  {
    id: 'zeca', npc: 'esquilo', chega: true, titulo: 'Uma casa para o Zeca', depois: ['pipoca'], da: { lote_esquilo: 1 }, meta: { constroi: 'cottage_a', dono: 'esquilo' },
    pedir: ['Zeca, carteiro! Rapidinho: tem carta para esta ilha faz um tempão, e ninguém para entregar!', 'Se você me fizer uma casa, eu fico. Combinado? Combinado!'],
    lembrar: ['Estou dormindo em cima do saco de cartas. É macio, mas faz barulho.'],
    fim: 'O Zeca ganhou uma casa!',
  },
  {
    id: 'chico', npc: 'porco', chega: true, titulo: 'Um hortifruti para o Chico', depois: ['olivia'], da: { lote_hortifruti: 1 }, meta: { constroi: 'grocer' },
    pedir: ['E aí! Sou o Chico, feirante. Sabe qual é a fruta que anda de barco? Eu também não, mas eu trouxe todas!', 'Bora montar um hortifruti? Você constrói, eu encho de fruta.'],
    lembrar: ['As melancias estão perguntando da loja. Falei que é para já!'],
    fim: 'O hortifruti do Chico abriu!',
  },
  {
    id: 'chafariz', npc: 'capivara', titulo: 'Um chafariz para a praça', depois: ['olivia'], da: { lote_chafariz: 1 }, meta: { constroi: 'fountain' },
    pedir: ['Já reparou? Isto aqui está virando uma cidade de novo!', 'E cidade que se preze tem praça com chafariz. Dessa vez, a água fica só onde a gente mandar!'],
    lembrar: ['O chafariz pede bastante pedra. A picareta ajuda.'],
    fim: 'O chafariz já está jorrando!',
  },
  {
    id: 'tiao', npc: 'urso', chega: true, titulo: 'Uma barraca para o Tião', depois: ['chico'], da: { lote_lanches: 1 }, meta: { constroi: 'stall_food' },
    pedir: ['O-oi. Eu sou o Tião. Eu... cozinho.', 'Se tivesse uma barraquinha, eu faria um lanche para todo mundo. E o primeiro seria seu.'],
    lembrar: ['Não precisa correr. Eu espero. Já estou até com o avental.'],
    fim: 'A barraca de lanches do Tião abriu!',
  },
  {
    id: 'mel', npc: 'cachorra', chega: true, titulo: 'Uma casa para a Mel', depois: ['zeca'], da: { lote_cachorra: 1 }, meta: { constroi: 'cottage_c', dono: 'cachorra' },
    pedir: ['Oi oi oi! Sou a Mel! Que ilha! Dá para dar a volta correndo! Já dei três!', 'Posso morar aqui? Posso? Só preciso de uma casinha para dormir entre uma corrida e outra!'],
    lembrar: ['A casa! A casa! Desculpa, me empolguei. Leve o tempo que precisar!'],
    fim: 'A Mel ganhou uma casa!',
  },
  {
    id: 'celeiro', npc: 'capivara', titulo: 'Um celeiro para os bichos', depois: ['tiao'], da: { lote_celeiro: 1 }, meta: { constroi: 'celeiro' },
    pedir: ['Recebi uma carta: uns bichinhos de fazenda também ficaram sem casa.', 'Vamos fazer um celeiro? Deixe um bom espaço de grama em volta, eles adoram passear.'],
    lembrar: ['O celeiro precisa de bastante madeira. E de grama em volta!'],
    fim: 'Os bichinhos da fazenda chegaram!',
  },
  {
    id: 'tobias', npc: 'raposa', chega: true, titulo: 'Uma casa para o Tobias', depois: ['mel'], da: { lote_raposa: 1 }, meta: { constroi: 'cottage_b', dono: 'raposa' },
    pedir: ['Boa tarde. Sou o Tobias. Vim olhar o mar... e gostei do que vi.', 'Se couber mais uma casinha por aqui, eu fico. De preferência, com vista.'],
    lembrar: ['Sem pressa. O mar também não tem.'],
    fim: 'O Tobias ganhou uma casa!',
  },
  {
    id: 'lentilha', npc: 'tartaruga', chega: true, titulo: 'Uma casa para a Dona Lentilha', depois: ['tobias'], da: { lote_tartaruga: 1 }, meta: { constroi: 'cottage_b', dono: 'tartaruga' },
    pedir: ['Ufa... cheguei. Saí de casa na primavera passada. Sou a Dona Lentilha, meu bem.', 'Eu guardo as histórias desta ilha, de antes da enchente. Se você me fizer uma casa, eu conto todas.'],
    lembrar: ['Devagar se constrói longe, meu bem.'],
    fim: 'A Dona Lentilha ganhou uma casa!',
  },
  {
    id: 'picole', npc: 'pinguim', chega: true, titulo: 'Uma casa para o Picolé', depois: ['lentilha'], da: { lote_pinguim: 1 }, meta: { constroi: 'cottage_c', dono: 'pinguim' },
    pedir: ['Aqui é o polo sul? Não? Puxa, eu virei à esquerda onde não devia. Sou o Picolé.', 'Mas aqui é tão bonito que acho que vou ficar. Tem uma casa fresquinha?'],
    lembrar: ['Eu ia pedir uma coisa... Ah, sim! A casa!'],
    fim: 'O Picolé ganhou uma casa! A cidade está completa!',
  },
];

/** Barquinho: minutos de jogo (2 = 1 segundo) até o próximo visitante. */
export const BARCO = { primeiro: 60, depoisDaObra: 180, espera: 1440, juntos: 2 };
