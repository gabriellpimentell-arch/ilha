// Itens, lojas e início do jogo. Só dados (os desenhos ficam em icons.js).
// tipo: fruta | lanche | remedio | achado | semente | enfeite | isca | peixe | bicho.
// venda/compra: moedas (compra null = nenhuma loja vende). planta: tipo do objeto que nasce. coloca: vai para o chão.
// nasce: nome do que a semente vira. fruta: o que a árvore dá (sem o campo = maçã, item `fruit`).
// muda: true = nasce no estágio 1. areia: true = também pega na areia.
// efeito: [tipo do buff, minutos de jogo] (2 minutos de jogo = 1 s real). amizade: quanto vale como presente.
// peixe: onde 'mar' | 'lago' | 'tudo'; horas [início, fim) ou null (pode virar a noite); raro 0 (comum) a 1 (raríssimo).
//
// Economia: revenda é sempre menos da metade da compra, então comprar e revender dá prejuízo.
// Catar rende 8 a 12 (maçã, flor, concha); peixe e bicho rendem de 14 (comum) a 160 (tubarão), conforme a raridade.
// Semente de árvore custa de 4 a 5 dias de colheita (3 frutas por dia), fora os 2 de rega: quem dá fruta mais cara custa mais.
// Um dia de jogo dura 12 min. Remédio e lanche custam 1 ou 2 peixes comuns: dá para usar sem dó.
// Muda não se compra: cai de 1 em cada 4 plantas sacudidas, uma tentativa por planta por dia. Vale o mesmo que a semente da
// mesma árvore (guardar e replantar nunca rende) e soma uns 10% ao que a árvore já dá em fruta. As sem fruta valem menos que uma maçã.
// Adubo (25) numa flor (10) não se paga: é para quem tem pressa ou quer uma árvore logo.
// Isca (4): morde mais rápido e melhora o sorteio; rende mais à noite. Semente de flor só compensa replantando.
const fruta = (nome, venda, compra, desc) => ({ nome, tipo: 'fruta', venda, compra, desc, efeito: ['correr', 60], amizade: 4 });
const lanche = (nome, venda, compra, minutos, desc) => ({ nome, tipo: 'lanche', venda, compra, desc, efeito: ['correr', minutos], amizade: 6 });
const flor = (cor, nome, desc) => ({ nome: `Semente de flor ${nome}`, tipo: 'semente', venda: 4, compra: 40, planta: `flower_${cor}`, nasce: `flor ${nome}`, desc });
const semente = (fruta, nome, venda, compra, desc) => ({ nome: `Semente de ${nome}`, tipo: 'semente', venda, compra, planta: 'tree', nasce: nome, fruta, desc });
const muda = (planta, nome, venda, desc, mais) => ({ nome: `Muda de ${nome}`, tipo: 'semente', venda, compra: null, planta, muda: true, nasce: nome, ...mais, desc });
const enfeite = (nome, venda, compra, desc) => ({ nome, tipo: 'enfeite', venda, compra, coloca: true, desc });
const peixe = (nome, venda, onde, horas, raro, desc) => ({ nome, tipo: 'peixe', venda, compra: null, onde, horas, raro, desc });
const bicho = (modelo, nome, venda, desc) => ({ nome, tipo: 'bicho', venda, compra: null, modelo, desc });

/** Ordem dos tipos no catálogo. */
export const TIPOS = ['fruta', 'lanche', 'remedio', 'achado', 'semente', 'enfeite', 'isca', 'peixe', 'bicho'];

export const ITEMS = {
  // Frutas: maçã, laranja, pera, banana, cereja e pêssego dão em árvore; as outras, só no hortifruti.
  fruit: fruta('Maçã', 8, 18, 'Vermelhinha e crocante. Dá um gás na corrida.'),
  orange: fruta('Laranja', 8, 20, 'Docinha e cheia de suco.'),
  pear: fruta('Pera', 8, 20, 'Macia e perfumada.'),
  grape: fruta('Uva', 9, 22, 'Um cacho inteirinho só para você.'),
  banana: fruta('Banana', 7, 18, 'Energia que já vem embalada.'),
  watermelon: fruta('Melancia', 12, 30, 'Refrescante e enorme. Cuidado com as sementes!'),
  strawberry: fruta('Morango', 10, 24, 'Pequeno, vermelho e muito querido.'),
  cherry: fruta('Cereja', 11, 26, 'Sempre vem em dupla, como boas amigas.'),
  peach: fruta('Pêssego', 11, 26, 'Aveludado e cheiroso. Cuidado com o caroço!'),

  // Lanches
  suco: lanche('Suco', 9, 22, 90, 'Geladinho, feito na hora. Dá pique para correr.'),
  sanduiche: lanche('Sanduíche', 12, 30, 150, 'Caprichado! Sustenta uma boa caminhada.'),
  sorvete: lanche('Sorvete', 10, 26, 120, 'Tome logo, antes que derreta.'),

  // Remédios
  med_vitamina: { nome: 'Vitamina', tipo: 'remedio', venda: 10, compra: 32, efeito: ['correr', 180], desc: 'Você corre mais rápido por 3 horas.' },
  med_cha: { nome: 'Chá calmante', tipo: 'remedio', venda: 10, compra: 32, efeito: ['calma', 180], desc: 'Os bichinhos não fogem de você por 3 horas.' },
  med_tonico: { nome: 'Tônico da sorte', tipo: 'remedio', venda: 10, compra: 32, efeito: ['sorte', 180], desc: 'Os peixes mordem logo por 3 horas.' },
  med_adubo: { nome: 'Adubo', tipo: 'remedio', venda: 8, compra: 25, desc: 'A planta à sua frente cresce na hora.' },

  // Achados e presentes
  shell: { nome: 'Concha', tipo: 'achado', venda: 12, compra: null, desc: 'Encoste no ouvido: dá para escutar o mar.' },
  flower: { nome: 'Flor', tipo: 'achado', venda: 10, compra: 24, desc: 'Colhida com carinho.' },
  boot: { nome: 'Bota velha', tipo: 'achado', venda: 2, compra: null, desc: 'Só tem uma. Cadê o outro pé?' },
  bouquet: { nome: 'Buquê', tipo: 'achado', venda: 20, compra: 60, amizade: 12, desc: 'Um presente que todo vizinho adora.' },

  // Achados do deserto: o prefeito troca por melhorias na vila (data/vila.js), por isso `cidade`: "Vender achados" não leva.
  flor_cacto: { nome: 'Flor de cacto', tipo: 'achado', venda: 18, compra: null, cidade: true, desc: 'Presente do Espinhudo. O prefeito adora!' },
  casca_dourada: { nome: 'Casca dourada', tipo: 'achado', venda: 24, compra: null, cidade: true, desc: 'O Cascudo trocou de casca. Brilha que só!' },
  areia_estelar: { nome: 'Areia estelar', tipo: 'achado', venda: 30, compra: null, cidade: true, desc: 'Um punhado de céu que o Sopro guardou.' },
  ambar: { nome: 'Âmbar', tipo: 'achado', venda: 90, compra: null, cidade: true, desc: 'Uma folhinha de muito tempo atrás dorme aí dentro.' },

  // Sementes
  seed_tree: { nome: 'Semente de macieira', tipo: 'semente', venda: 10, compra: 100, planta: 'tree', nasce: 'macieira', desc: 'Regue por 2 dias e ela dá maçãs para sempre.' },
  seed_orange: semente('orange', 'laranjeira', 12, 120, 'Regue por 2 dias e colha laranjas todo dia.'),
  seed_pear: semente('pear', 'pereira', 12, 120, 'Regue por 2 dias e colha peras todo dia.'),
  seed_cherry: semente('cherry', 'cerejeira', 15, 150, 'Copa cor-de-rosa e cerejas todo dia.'),
  seed_peach: semente('peach', 'pessegueiro', 15, 150, 'Regue por 2 dias e colha pêssegos todo dia.'),
  seed_banana: semente('banana', 'bananeira', 11, 110, 'Folhas enormes e bananas todo dia.'),
  seed_red: flor('red', 'vermelha', 'Um pontinho de cor para o jardim.'),
  seed_yellow: flor('yellow', 'amarela', 'Alegre como um dia de sol.'),
  seed_blue: flor('blue', 'azul', 'Da cor do céu de manhã.'),
  seed_pink: flor('pink', 'rosa', 'Delicada e cheia de charme.'),
  seed_white: flor('white', 'branca', 'Clarinha como nuvem.'),
  seed_purple: flor('purple', 'roxa', 'Misteriosa e elegante.'),

  // Mudas: caem ao sacudir a planta adulta e já nascem no estágio 1.
  muda_tree: muda('tree', 'macieira', 10, 'Caiu de uma macieira. Plante e regue: logo ela dá maçãs.'),
  muda_orange: muda('tree', 'laranjeira', 12, 'Já tem cheirinho de laranja. Falta só um pouco de água.', { fruta: 'orange' }),
  muda_pear: muda('tree', 'pereira', 12, 'Pequenina, mas cheia de vontade de crescer.', { fruta: 'pear' }),
  muda_cherry: muda('tree', 'cerejeira', 15, 'Um raminho que sonha em ficar cor-de-rosa.', { fruta: 'cherry' }),
  muda_peach: muda('tree', 'pessegueiro', 15, 'Folhinhas macias. Os pêssegos vêm depois.', { fruta: 'peach' }),
  muda_banana: muda('tree', 'bananeira', 11, 'Logo as folhas ficam maiores que você!', { fruta: 'banana' }),
  muda_pine: muda('pine', 'pinheiro', 5, 'Um pinheirinho de bolso. Espeta só um pouquinho.'),
  muda_palm: muda('palm', 'coqueiro', 6, 'Gosta de grama e também da areia da praia.', { areia: true }),
  muda_bush: muda('bush', 'arbusto', 4, 'Uma bolinha verde para deixar o jardim fofinho.'),

  // Enfeites
  fence: enfeite('Cerca', 6, 24, 'Separa o jardim com estilo.'),
  fence_white: enfeite('Cerca branca', 7, 28, 'Pintadinha, para um jardim caprichado.'),
  lamp: enfeite('Poste de luz', 40, 160, 'Acende sozinho quando anoitece.'),
  bench: enfeite('Banco', 30, 120, 'Sente e veja a vida passar.'),
  flowerpot: enfeite('Vaso de flores', 15, 60, 'Flores que não precisam de rega.'),
  parasol: enfeite('Guarda-sol', 35, 140, 'Sombra fresquinha para a praia.'),

  isca: { nome: 'Isca', tipo: 'isca', venda: 1, compra: 4, desc: 'Vai sozinha no anzol e atrai peixes melhores.' },

  // Peixes: sempre tem algum no mar e no lago, a qualquer hora.
  fish_sardinha: peixe('Sardinha', 15, 'mar', null, 0.05, 'Pequena, prateada e muito simpática.'),
  fish_tilapia: peixe('Tilápia', 16, 'lago', null, 0.05, 'A moradora mais tranquila do lago.'),
  fish_palhaco: peixe('Peixe-palhaço', 32, 'mar', [6, 18], 0.4, 'Listrado e brincalhão.'),
  fish_baiacu: peixe('Baiacu', 28, 'mar', null, 0.35, 'Ficou todo inchadinho de susto.'),
  fish_dourado: peixe('Dourado', 60, 'lago', [5, 19], 0.65, 'Brilha como uma moeda no sol.'),
  fish_polvo: peixe('Polvo', 48, 'mar', [16, 6], 0.55, 'Oito braços e muita vergonha.'),
  fish_lua: peixe('Peixe-lua', 90, 'tudo', [19, 5], 0.75, 'Redondo e calmo. Só sai quando escurece.'),
  fish_tubarao: peixe('Tubarãozinho', 160, 'mar', [17, 9], 0.92, 'Parece bravo, mas só queria um abraço.'),

  // Bichos: usar um deles solta o bichinho de volta.
  bicho_pato: bicho('pato', 'Pato', 30, 'Quá! Adora um laguinho.'),
  bicho_borboleta: bicho('borboleta', 'Borboleta', 14, 'Vive passeando de flor em flor.'),
  bicho_borboleta_azul: bicho('borboleta_azul', 'Borboleta azul', 40, 'Rara e brilhante como o céu.'),
  bicho_caranguejo: bicho('caranguejo', 'Caranguejo', 20, 'Só anda de lado. Cuidado com o dedo!'),
  bicho_passarinho: bicho('passarinho', 'Passarinho', 34, 'Canta logo cedo, sem despertador.'),
  bicho_joaninha: bicho('joaninha', 'Joaninha', 16, 'Dizem que dá sorte. Conte as pintinhas!'),
  bicho_libelula: bicho('libelula', 'Libélula', 26, 'Um helicóptero de brinquedo.'),
  bicho_besouro: bicho('besouro', 'Besouro', 36, 'Casca lustrosa e muita pose.'),
  bicho_vagalume: bicho('vagalume', 'Vagalume', 30, 'Uma lanterninha que só acende à noite.'),
  bicho_sapo: bicho('sapo', 'Sapo', 24, 'O cantor oficial do lago.'),
  bicho_caracol: bicho('caracol', 'Caracol', 14, 'Sem pressa nenhuma, e com a casa nas costas.'),
  bicho_abelha: bicho('abelha', 'Abelha', 22, 'Trabalhadora e fofinha. Zum!'),
};

/** Objetos com frente e costas: dá para girar antes de pôr e depois de postos. */
export const GIRAM = new Set(['fence', 'fence_white', 'bench', 'parasol', 'sign', 'placa_ilha', 'porteira', 'cocho', 'feno', 'crate', 'mailbox', 'sellbox']);

/** Lojas, com os itens na ordem em que aparecem. Em qualquer uma dá para vender. */
export const SHOPS = {
  lojinha: { nome: 'Lojinha', itens: ['seed_red', 'seed_yellow', 'seed_blue', 'seed_tree', 'fence', 'fence_white', 'bench', 'parasol', 'lamp'] },
  farmacia: { nome: 'Farmacinha', itens: ['med_vitamina', 'med_cha', 'med_tonico', 'med_adubo'] },
  floricultura: { nome: 'Floricultura', itens: ['bouquet', 'flower', 'flowerpot', 'seed_pink', 'seed_white', 'seed_purple', 'seed_red', 'seed_yellow', 'seed_blue', 'seed_tree'] },
  hortifruti: { nome: 'Hortifruti', itens: ['fruit', 'orange', 'pear', 'grape', 'banana', 'watermelon', 'strawberry', 'cherry', 'peach', 'seed_tree', 'seed_orange', 'seed_pear', 'seed_cherry', 'seed_peach', 'seed_banana'] },
  pesca: { nome: 'Barraca de pesca', itens: ['isca'] },
  lanches: { nome: 'Barraca de lanches', itens: ['suco', 'sanduiche', 'sorvete'] },
};

/** Prêmios do prefeito por espécies diferentes no álbum (peixes e bichos: 20 no total). */
export const PRIZES = [
  { marco: 3, coins: 80, inv: { isca: 5 } },
  { marco: 6, coins: 150, inv: { med_cha: 1, med_tonico: 1 } },
  { marco: 10, coins: 250, inv: { parasol: 1, flowerpot: 2 } },
  { marco: 15, coins: 400, inv: { lamp: 2, bouquet: 2 } },
  { marco: 20, coins: 1000, inv: { seed_tree: 3, bench: 2, fence_white: 8 } },
];

/** Estado inicial. Quem usa deve COPIAR `inv` ({ ...START.inv }), não guardar a referência. */
export const START = {
  coins: 30,
  inv: { seed_red: 2, seed_yellow: 1, seed_tree: 1, isca: 3 },
};
