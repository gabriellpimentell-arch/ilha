// Falas do modo história (a Ilha do Recomeço). Só texto: a lógica fica em historia.js, interact.js e ui.js.
// Regras: até 110 letras e 2 frases por fala, linguagem neutra para quem joga, nenhuma cobrança.
// Todo mundo é gente nova: ninguém diz que morava aqui antes. Só a Dona Lentilha sabe histórias da ilha.
// Aqui não há `cita`: as falas só podem falar do Barnabé, da prefeitura, da praça, do chafariz e do porto.
// Os números ditos (cinco flores, três peixes...) repetem as brincadeiras do 08, seção 5: mudou lá, mude aqui.

const SIM = 'Pode deixar!';
const NAO = 'Agora não';

/**
 * Por missão. pedir: falas do pedido; sim e outra: [botão, resposta]; lembrar: uma por vez, enquanto não acaba;
 * fim: uma fala só, de quem pediu, que também serve de texto no cartão.
 * sobre: de que meta (número, na ordem de data/historia.js) cada lembrete fala; null = serve sempre. Cumprida a meta, ele cala.
 * Todo lembrete de uma missão com `leva` deixa em primeiro lugar o do que falta levar.
 * `acordar` é a conversa com o prefeito nas ruínas: `outra` responde e volta à última fala de `pedir`.
 * `bancada` vem logo em seguida, na mesma conversa: é quando ele entrega o machadinho.
 * `casa` é a plaquinha do terreno quem diz.
 */
export const FALAS = {
  acordar: {
    pedir: [
      'Ai, que susto! Uma pessoa! De pé! E seca!',
      'Eu sou o Barnabé, prefeito desta cidade. Quer dizer... da cidade que tinha aqui.',
      'A água veio e inundou tudo. Perdemos todos os nossos cidadãos!',
      'Foram embora de barquinho, sãos e salvos, e ninguém voltou.',
      'Sobrou eu, este banquinho e um telhado com vista para o céu.',
      'Precisamos reconstruir a cidade! Você me ajuda, começando pela prefeitura?',
    ],
    sim: ['Vamos lá!', 'Isso! Já gostei de você.'],
    outra: ['Mas... como eu vim parar aqui?', 'Acho que a maré trouxe você. Ela sempre teve bom gosto.'],
    lembrar: [
      'Aquela fumacinha continua lá em cima. Deve ter alguém embaixo dela.',
      'Fumaça, chaleira, chá... Vou seguir o cheirinho.',
    ],
    fim: 'Então era de um prefeito, a fumacinha. E ele estava precisando de companhia.',
  },
  bancada: {
    pedir: [
      'Tome este machadinho, era do meu avô. É pequenininho, mas é valente!',
      'Comece por uma árvore. Os troncos dela viram uma bancada, e com bancada a gente faz de tudo!',
    ],
    sim: [SIM, 'Que ânimo! Eu fico aqui, presidindo o banquinho.'],
    outra: [NAO, 'Sem pressa. A árvore não vai a lugar nenhum, e eu também não.'],
    lembrar: [
      'Já achou uma árvore de que gostou? Com os troncos na mochila, é só montar a bancada.',
      'Não fique com pena da árvore: em duas noites ela volta. Aqui até o toco é otimista.',
    ],
    fim: 'Uma bancada! Se eu achar a fita, inauguro ainda hoje.',
  },
  prefeitura: {
    pedir: [
      'Que bancada bonita! Agora olhe para ela, e depois olhe para a minha prefeitura.',
      'Ela precisa de tábuas, pedras e pregos. O entulho está cheio de pedra e prego, é só limpar.',
      'Entregue lá fora, aos pouquinhos, que aqui dentro só cabe a bagunça. Combinado?',
    ],
    sim: [SIM, 'Decreto assinado! Quer dizer, vai ser, quando eu achar a caneta.'],
    outra: [NAO, 'Claro, claro. A prefeitura já caiu, mais do que isso ela não cai.'],
    lembrar: [
      'As tábuas saem dos troncos, na bancada. Pedra e prego, do entulho ou de uma picareta animada.',
      'Ontem caiu uma telha no meu chá. Eu agradeci, estava faltando biscoito.',
      'Ainda tem entulho lá fora. Se achar o meu regulamento no meio, finja que não achou.',
    ],
    sobre: [0, 0, 1],
    fim: 'De pé e sem goteira! E a minha cartola voltou ao trabalho: ela compra e vende de tudo.',
  },
  terreno: {
    pedir: [
      'Escrevi um discurso de agradecimento, mas ele voou pela janela. Pela janela nova, que orgulho!',
      'Então vai um presente: este terreno é seu. Escolha o cantinho da ilha de que mais gostar!',
    ],
    sim: [SIM, 'Escolha com calma. O melhor lugar é aquele em que dá vontade de se sentar.'],
    outra: [NAO, 'Eu guardo o terreno para você. É dobrável, cabe na cartola.'],
    lembrar: [
      'Segure o terreno, ande por aí e finque as estacas. Perto do mar ou longe dele, você decide!',
      'Se tiver árvore ou pedra no caminho, abra espaço primeiro. Só não me peça para segurar a pedra.',
    ],
    fim: 'Que lugar bem escolhido! Leve estas sementes de beterraba: elas viram tinta de parede.',
  },
  casa: {
    pedir: ['Construa sua casa. É só trazer o material até aqui, aos pouquinhos.'],
    sim: [SIM, 'A plaquinha balançou com o vento. Pareceu animada.'],
    outra: [NAO, 'A plaquinha não tem pressa. Ela é de madeira.'],
    lembrar: [
      'A tinta vem da beterraba. Plantar, regar, dormir, colher: a parede nasce na horta.',
      'Falta pouco para ter teto. O céu é bonito, mas pinga.',
    ],
    fim: 'Uma casa só sua! Tem cama, guarda-roupa e uma porta que fecha de verdade.',
  },
  chafariz: {
    pedir: [
      'Cidade que se preze tem chafariz. E, desta vez, a água fica só onde a gente mandar!',
      'Preciso de pedras, tijolos e umas conchas. As conchas são para a água não sentir saudade do mar.',
      'Pode ser no lugar do antigo ou em outro, do seu gosto. Vamos?',
    ],
    sim: [SIM, 'Esplêndido! Vou avisar a água com jeitinho, que da última vez ela se empolgou.'],
    outra: [NAO, 'Está bem. O chafariz antigo já está seco, ele aguenta.'],
    lembrar: [
      'Pedra grande se quebra com a picareta, e as conchas dormem na praia. O tijolo sai da bancada.',
      'Ensaiei o discurso do chafariz. É curto, para a água não ter ideias.',
    ],
    fim: 'Água na praça, só na praça! E ele ainda enche o regador inteirinho.',
  },
  praca: {
    pedir: [
      'Agora vem a parte boa: a cidade do seu jeito! Piso, banco, poste, vaso, o que der vontade.',
      'Calce uns caminhos e ponha uns enfeites, um bocadinho de cada tipo. Tudo sai da bancada.',
      'E não existe lugar errado. Eu ia conferir no regulamento, mas ele ainda está secando no varal.',
    ],
    sim: [SIM, 'Que emoção! Vou fechar os olhos para não atrapalhar... pronto, bati na mesa.'],
    outra: [NAO, 'Tudo bem. Bom gosto não tem hora marcada.'],
    lembrar: [
      'Misture os pisos, misture os enfeites! Cidade combinando demais parece pijama.',
      'Um banco virado para o mar, outro para a praça... Ou os dois virados para mim, por respeito ao cargo!',
    ],
    fim: 'Que bom gosto! Eu teria posto tudo torto.',
  },
  porto: {
    pedir: [
      'Uma prefeitura, uma praça, uma casa... e só a gente. Está faltando cidadão nesta cidade!',
      'Vamos fazer um cantinho para os barcos? O cais fica de costas para o mar, com um píer comprido.',
      'E, do lado, cave um canalzinho com a pá. Água convidada é outra coisa!',
    ],
    sim: [SIM, 'Viva! Já vou treinar o aceno de boas-vindas, com as duas mãos, para dar volume.'],
    outra: [NAO, 'Quando quiser. O mar está sempre ali, já conferi pela janela.'],
    lembrar: [
      'O canalzinho começa no mar e termina pertinho do cais. Se a água entrar rindo, deu certo.',
      'Escrevi "aqui tem lugar" num papel e pus numa garrafa. Agora é só esperar a garrafa chegar em alguém.',
      'O cais pede tábuas, pregos e cordas. As cordas saem das fibras dos arbustos, na bancada.',
    ],
    sobre: [1, null, 0],
    fim: 'O porto está pronto! Vou desamassar a cartola, que logo chega alguém.',
  },
  flora: {
    pedir: [
      'Oi... que ilha cheirosa! Eu sou a Flora, e trabalho com flo... flo... ATCHIM! ...res.',
      'Ouvi dizer que aqui tem uma ilha recomeçando. Você construiria uma floricultura para eu trabalhar aqui?',
      'E plantaria cinco flores, onde quiser? Trouxe as sementes no bolso, do lado do lencinho.',
    ],
    sim: [SIM, 'Oh... você disse sim como quem abre uma janela. Tome as sementes!'],
    outra: [NAO, 'Eu espero sonhando. Sou muito boa nisso, já esperei uma tulipa o inverno inteiro.'],
    lembrar: [
      'Já escolhi o lugar do regador, das rosas e do lencinho. Principalmente do lencinho.',
      'As flores podem nascer longe da loja. O perfume conhece o ca... ca... ATCHIM, ...minho.',
    ],
    sobre: [0, 1],
    fim: 'A minha floricultura! Se eu chorar, é de alegria... ou é de pó... pó... ATCHIM!',
  },
  zeca: {
    pedir: [
      'Zeca, carteiro! Me contaram de uma ilha sem carteiro nenhum, e eu vim na primeira maré!',
      'Você faz uma casa para eu morar aqui? Carteiro sem endereço não recebe nem bom-dia!',
      'E um caminho sem falha, do porto à prefeitura! Pelo mato, a carta chega com formiga!',
    ],
    sim: [SIM, 'Carimbado! Já ponho o seu nome no meu cartão de Natal!'],
    outra: [NAO, 'Sem problema! Fico esperando com pressa, que é o meu jeito de esperar com calma!'],
    lembrar: [
      'Terra batida já serve de caminho, viu? A carta não repara, só a formiga!',
      'Estou dormindo em cima do saco de cartas. É macio, mas as cartas de amor suspiram a noite toda!',
    ],
    sobre: [1, 0],
    fim: 'Endereço novo, e o endereço é MEU! Vou me mandar uma carta agorinha!',
  },
  olivia: {
    pedir: [
      'Boa noite ou bom dia, para mim dá no mesmo. Sou a Dra. Olívia, farmacêutica.',
      'Soube de uma ilha recomeçando com zero farmácias. Você construiria uma para eu trabalhar aqui?',
      'E traga três bichinhos diferentes para um exame de língua. Devolvo todos, com atestado.',
    ],
    sim: [SIM, 'Excelente. Seu quadro é de generosidade aguda, e eu não vou tratar.'],
    outra: [NAO, 'Compreendo. Prescrevo descanso, sem limite de dose.'],
    lembrar: [
      'Para o exame, comece pelos fáceis: caranguejo, borboleta, passarinho. Com a rede e sem correria.',
      'A farmacinha pede tábuas, tijolos e vidrinhos. Recontei quatro vezes, por prazer.',
    ],
    sobre: [1, 0],
    fim: 'Farmacinha aberta, com 100% das paredes no lugar. Sinto uma alegria de grau leve a moderado.',
  },
  nino: {
    pedir: [
      'Chegou Nino, o maior pescador dos sete mares! Bom... de um mar e meio.',
      'Me falaram desta ilha e vim montado numa baleia. Faz uma barraca de pesca para eu trabalhar aqui?',
      'E me mostre três peixes diferentes! Eu devolvo, só quero ver se são menores que os meus.',
    ],
    sim: [SIM, 'Isso, pelo bigode! Vou contar que você topou na hora, montando um golfinho.'],
    outra: [NAO, 'Eu espero! Já esperei um peixe por trinta anos... tá, trinta minutos.'],
    lembrar: [
      'Três peixes, um de cada tipo! Um peixe repetido é só o mesmo peixe com sorte.',
      'Sem barraca, os peixes riem de mim. Eu ouvi, foi uma gargalhada deste tamanho!',
    ],
    sobre: [1, 0],
    fim: 'Que barraca! Do tamanho de um navio, vou dizer, e ninguém vai medir.',
  },
  pipoca: {
    pedir: [
      'Oiê, eu sou a Pipoca! Vim no barco pulando o caminho todo, o barqueiro até enjoou!',
      'Quero morar aqui, quero, quero! Faz uma casinha pra mim que aguente nove mil pulos por dia?',
      'E me traz seis colheitas da horta? Cenoura vale por duas, porque cenoura é CENOURA!',
    ],
    sim: [SIM, 'EBA! Vou dar um pulo de alegria pra cada tábua, um, dois, sete, quarenta!'],
    outra: [NAO, 'Tá bom, eu espero paradinha! Olha eu paradinha, olha, olha... quase!'],
    lembrar: [
      'Colheita, colheita! Pode ser uma por vez, que eu como... digo, eu CONTO uma por uma!',
      'Já sei o nome da minha primeira planta, é Gertrudes! A segunda também!',
      'Mal posso esperar pela casinha! Pulei tanto que fiz um buraco na areia, e batizei o buraco!',
    ],
    sobre: [1, null, 0],
    fim: 'MINHA CASA! Já testei com doze pulos e ela pulou junto!',
  },
  celeiro: {
    pedir: [
      'Chegou uma carta com cheiro de feno! Uns bichinhos de fazenda estão procurando onde morar.',
      'Vamos fazer um celeiro? E, em volta da porta, um cercado de grama bem folgado, com porteira.',
      'Eu entro com a porteira, umas cercas e muito entusiasmo. O entusiasmo é o mais pesado.',
    ],
    sim: [SIM, 'Magnífico, vou responder à carta! Alguém sabe escrever "mu" com letra bonita?'],
    outra: [NAO, 'Os bichinhos entendem. A resposta deles foi "oinc", e eu achei muito razoável.'],
    lembrar: [
      'Dê uma voltinha no cercado antes de terminar. Buraco de cerca, para galinha, é convite.',
      'Já ensaiei a cerimônia com a porteira. Ela abriu, fechou e foi muito aplaudida... por mim.',
      'O celeiro pede tábuas, troncos e pregos. O cheiro de feno vem de graça, com os bichinhos.',
    ],
    sobre: [1, null, 0],
    fim: 'Galinhas, vaca, boi e porquinhos! Nunca tive uma plateia tão atenta, nem tão mastigante.',
  },
  tobias: {
    pedir: [
      'Boa tarde. Sou o Tobias.',
      'Falaram de uma ilha com mar em volta. Vim conferir, e é verdade.',
      'Se couber uma casa, eu fico. Com um guarda-sol na areia, na beirinha, e o resto o mar faz.',
    ],
    sim: [SIM, 'Obrigado. Vou ajudar não atrapalhando.'],
    outra: [NAO, 'Tudo bem. Esperar é a minha especialidade.'],
    lembrar: [
      'Sem pressa. O mar também não tem.',
      'O guarda-sol fica na areia, perto da água. Mais perto do que eu quero andar.',
    ],
    sobre: [null, 1],
    fim: 'Boa casa. Tome um banco, para você se sentar do meu lado, sem conversar.',
  },
  chico: {
    pedir: [
      'Sou o Chico, feirante de primeira! Trouxe um barco de fruta, mas a viagem deu uma fome...',
      'Olha a ilha nova, quem prova aprova! Você constrói um hortifruti para eu trabalhar aqui?',
      'E enche a cesta da estreia? Dez frutas de árvore, de dois tipos, que fruta sozinha não faz salada!',
    ],
    sim: [SIM, 'Negócio fechado, abraço dobrado! Já vou afinar o gogó!'],
    outra: [NAO, 'Sem pressa, sem conversa... Essa rima estava verde. Eu espero ela madurar!'],
    lembrar: [
      'Duas cores na cesta, freguesia! Maçã com laranja já dá samba, falta só o pandeiro!',
      'Estou treinando o pregão com as gaivotas. Elas gritam mais alto, mas não sabem dar troco!',
    ],
    sobre: [1, null],
    fim: 'Olha o hortifruti, que beleza, abriu com certeza! Chega mais, freguesia, a primeira risada é grátis!',
  },
  mel: {
    pedir: [
      'Oi oi oi, eu sou a Mel! Já dei três voltas na ilha e só me perdi em duas!',
      'Posso morar aqui, posso? Faz uma casa para eu correr em volta?',
      'E um morrinho de dois andares! Eu subo, eu desço, eu subo, que de um andar só eu já pulei!',
    ],
    sim: [SIM, 'VOLTA DA ALEGRIA! Já fui, já voltei, o que era mesmo... ah, a CASA!'],
    outra: [NAO, 'Tudo bem, eu espero correndo! Passo aqui de novo em quatro segundos!'],
    lembrar: [
      'O morrinho! Um degrau, dois degraus, e lá em cima dá para ver... OLHA, UMA BORBOLETA!',
      'Já corri em volta de onde a casa ainda não está! Ela é ótima!',
    ],
    sobre: [1, 0],
    fim: 'MINHA CASA! Dei vinte voltas nela e agora já sei onde é a porta!',
  },
  tiao: {
    pedir: [
      'O-oi. Eu sou o Tião, e eu... cozinho.',
      'Disseram que aqui cabia mais gente. Eu ocupo bastante, desculpa... você faria uma barraca de lanches?',
      'Com dois bancos e um poste por perto. Eu não gosto muito do escuro, se não for incômodo.',
    ],
    sim: [SIM, 'Verdade? Obrigado... eu tinha ensaiado só a parte em que você dizia não.'],
    outra: [NAO, 'Imagina, desculpa eu. Fico ali, bem encolhidinho, sem atrapalhar a vista.'],
    lembrar: [
      'Não precisa correr. Eu espero, já estou até de avental.',
      'Os bancos são para o pessoal comer junto. Lanche sozinho fica um pouco triste, eu perguntei a ele.',
      'O poste é por causa do escuro. Eu sei que ele não morde... mas ele também não avisa.',
    ],
    sobre: [null, 1, 2],
    fim: 'Ficou linda... O primeiro lanche é seu, eu ensaiei essa parte.',
  },
  lentilha: {
    pedir: [
      'Ufa... cheguei, e olhe que saí de casa na primavera passada. Sou a Dona Lentilha.',
      'Sei histórias desta ilha, de antes da enchente. Com uma casinha para morar, eu conto todas.',
      'E leve um presente a três vizinhos por mim? Até eu bater na porta deles, já é outono.',
    ],
    sim: [SIM, 'Que bom. Vou contar isso um dia, e você vai sair muito bem na história.'],
    outra: [NAO, 'Não faz mal. Eu também digo "agora não" e, quando vejo, já se passou um verão.'],
    lembrar: [
      'Presente bom não precisa ser grande. Uma fruta entregue com calma já é um capítulo.',
      'Devagar se constrói longe. Eu é que não vou apressar ninguém, veja o meu passo.',
    ],
    sobre: [1, 0],
    fim: 'Uma casa que eu não preciso carregar... Venha me visitar, que eu conto como tudo começou.',
  },
  picole: {
    pedir: [
      'Aqui é o polo sul? Puxa, virei à esquerda onde não devia, e eu sou o... Picolé!',
      'Mas é tão bonito que acho que vou ficar. Você faz uma casa para mim, das mais fresquinhas?',
      'E uma piscininha perto dela, longe do mar! No mar eu nado em frente e esqueço de virar.',
    ],
    sim: [SIM, 'Oba, adorei! O que foi que eu pedi mesmo?'],
    outra: [NAO, 'Sem problema! Daqui a pouco eu esqueço que pedi, e aí peço de novo com alegria!'],
    lembrar: [
      'Eu ia dizer uma coisa... ah, a casa! Ou era a casa? Era a casa!',
      'A piscininha não pode encostar no mar. Senão ela vira mar, e eu viro à esquerda de novo.',
    ],
    sobre: [0, 1],
    fim: 'Uma casa só minha! É tão boa que eu entrei, saí e achei de novo na primeira tentativa!',
  },
};

/**
 * Momentos especiais (historia.js): a câmera mostra o que ficou pronto e alguém fala, ali mesmo, antes do cartão com o prêmio.
 * quem: vizinho que fala; null = quem joga, pensando alto. ve: construção que a câmera mostra.
 */
export const MOMENTOS = {
  prefeitura: { quem: 'capivara', ve: 'townhall', falas: [
    'Ping, ping... parou! Escute que silêncio lindo: é um telhado inteiro!',
    'Eu presidi goteiras, papéis molhados e um balde. Hoje eu presido uma PREFEITURA!',
    'Foi você quem fez. Entre, entre, que eu tenho um presente e um discurso, e prometo só o presente.',
  ] },
  terreno: { quem: 'capivara', ve: 'house', falas: [
    'Viva, viva! Eu vi as estacas daqui da janela, e aplaudi com a cartola!',
    'Então é aí! Deste pedacinho para dentro, quem manda é você. Decreto número um da cidade nova.',
  ] },
  casa: { quem: null, ve: 'house', falas: [
    'Eu acordei na areia, sem saber onde estava...',
    '...e agora eu sei. Estou em casa.',
  ] },
  completa: { quem: 'capivara', ve: 'fountain', falas: [
    'Atenção, cidade! Eu contei os cidadãos hoje, em voz alta, e não sobrou nenhuma casa vazia.',
    'Quando você chegou, isto aqui era eu, um banquinho e um telhado com vista para o céu.',
    'A cidade está completa, e foi você quem fez. O discurso acaba aqui, porque a cartola está chorando.',
  ] },
};

/** Pensamentos de quem joga. As chaves com nome de missão são o lembrete dos 3 minutos, uma vez cada. */
export const PENSA = {
  acordou: 'Hã...? Onde é que eu estou?',
  fumaca: 'Tem uma fumacinha ali em cima. Será que tem alguém?',
  praca: 'Aqui já foi uma praça. O chafariz até parece que está cochilando.',
  ruina: 'Papéis no varal e uma chaleira apitando. Alguém mora aqui!',
  sem_machado: 'Se eu tivesse um machadinho...',
  primeira_arvore: 'Crec... tum! Desculpa, árvore, volte logo.',
  acordar: 'Onde tem fumaça, tem chaleira. Onde tem chaleira, tem alguém.',
  bancada: 'O prefeito falou em árvores... e eu tenho um machadinho.',
  prefeitura: 'O entulho da praça tem pedra e prego. E tábua, eu faço na bancada.',
};

/**
 * Papo de quem chegou e ainda não tem casa ou loja, e do prefeito enquanto a prefeitura está em ruínas.
 * Cada item é uma conversa curta (1 ou 2 falas).
 */
export const ESPERA = {
  capivara: [
    ['Sente-se, sente-se! Ah, só tem um banquinho... então fique à vontade, em pé.'],
    ['Está vendo aquele balde? É o meu secretário, anota todas as goteiras e nunca falta.'],
    ['Pus os papéis no varal, para secar. O decreto número doze encolheu, agora é o seis.'],
    ['Buraco no telhado tem o seu lado bom. De noite, eu presido as estrelas.',
      'Elas nunca pediram a palavra. São cidadãs exemplares.'],
  ],
  ovelha: [
    ['Dormi ao relento e acordei com orvalho no nariz. Foi o espirro mais bonito da minha vida.'],
    ['O mar cheira a sal e não me faz espirrar. Fico até desconfi... desconfi... ATCHIM!'],
    ['Ando conversando com um dente-de-leão. Ele quer viajar, eu quero ficar, e a gente se entende.'],
    ['Trouxe três coisas na mala: sementes, lencinhos e um poema sem fim. Os lencinhos já acabaram.'],
  ],
  esquilo: [
    ['Meu endereço, por enquanto, é "Zeca, em algum lugar, correndo". O pior é que a carta chega!'],
    ['Entreguei uma carta ao mar e ele devolveu na mesma hora! Isso é que é serviço!'],
    ['Escondi nozes pela ilha toda para não esquecer onde moro. Esqueci onde estão as nozes!'],
    ['O prefeito recebeu dez cartas hoje! Todas dele mesmo, para ele mesmo, com muita estima!'],
  ],
  coruja: [
    ['Atendo aqui mesmo, ao ar livre. Diagnóstico do dia: brisa, com 80% de chance de brisa.'],
    ['Medi o seu entusiasmo de longe. Está acima da média, e a média já era você.'],
    ['Um caranguejo passou em consulta. Anda de lado, come de lado, vive de lado: perfeitamente saudável.'],
    ['Não durmo à noite, então contei as estrelas. São muitas, com margem de erro de duas.'],
  ],
  gato: [
    ['Sabe por que estou sem barraca? A última foi engolida por um peixe, e agora ele vende isca.'],
    ['Psiu, tem um peixe me olhando ali do porto! Não olhe agora, ele é famoso.'],
    ['Vim num barquinho, mas pode contar que era um navio. Com três andares e uma orquestra de sardinhas.'],
    ['Dormi com a vara na mão e pesquei um sonho deste tamanho! Tive que soltar.'],
  ],
  coelho: [
    ['Contei os passos do porto até aqui e deu quatro mil! Ou quatro, que eu fui pulando!'],
    ['Já fiz amizade com uma pedra, dois arbustos e uma nuvem! A nuvem foi embora, mas ficou de escrever!'],
    ['Casa é um vaso de gente, sabia? Você planta a pessoa, rega com visita e ela CRESCE!'],
    ['Estou guardando energia pra mudança! Olha como eu guardo, pula, pula, pula, guardei!'],
  ],
  raposa: [
    ['Ainda não tenho casa. Mas já tenho a vista, que é a parte difícil.'],
    ['Cheguei de barco. Dormi na ida, então, para mim, foi rápido.'],
    ['Cochilei em seis lugares da ilha, todos aprovados. Vou repetir, por rigor.'],
    ['O mar daqui é igual ao de lá. Mais educado, talvez.'],
  ],
  porco: [
    ['Sem banca, sem balança, só na esperança! Fiz essa agora, está quentinha!'],
    ['Por enquanto eu vendo vento! É baratinho, é fresquinho, e a freguesia leva sem sacolinha!'],
    ['Sabe o que a laranja disse para o barco? Nada, estava enjoada e virou suco no caminho!'],
    ['Acordei cedo para abrir a loja, e cadê a loja? Abri um sorriso, que serve!'],
  ],
  cachorra: [
    ['Moro em toda parte, ali, ali e ALI! Só falta uma parte com telhado!'],
    ['Enterrei uma coisa muito importante! Agora só preciso lembrar o quê, e onde, e por quê!'],
    ['O prefeito jogou um papel fora e eu devolvi! Ele jogou de novo, e a gente brincou um tempão!'],
    ['Corri até o porto para ver quem chegou, e era eu, ontem! Fiquei tão feliz de me ver!'],
  ],
  urso: [
    ['Desculpa, estou no caminho? Eu estou sempre um pouquinho no caminho.'],
    ['Trouxe só a frigideira. Ela é boa companhia, não fala, mas esquenta.'],
    ['Um passarinho dormiu no meu ombro. Já faz três horas que eu não respiro direito, de alegria.'],
    ['Ensaiei um "bom dia" para falar com você. Se já for de tarde, eu ensaio outro.'],
  ],
  tartaruga: [
    ['Dizem que, na enchente, a cidade saiu de barquinho, cantando. A água achou bonito e foi atrás.'],
    ['Não se preocupe comigo. Já tenho um telhado, só me falta a porta.'],
    ['Conheci esta ilha em uma história, muito antes de pisar nela. A história não falava de você, que falha.'],
    ['Comecei a dar a volta na ilha hoje cedo. Já estou quase saindo do lugar.'],
  ],
  pinguim: [
    ['Eu moro... Onde é que eu moro? Ah, é, ainda não moro, que alívio, achei que tinha perdido!'],
    ['Conheci um caranguejo e contei a ele um segredo. Se encontrar com ele, pergunte qual era.'],
    ['Fiquei com calor e entrei no chafariz. O prefeito perguntou se eu era a estátua, e eu disse que sim.'],
    ['Trouxe gelo na mala, de lembrança. A mala chegou, a lembrança virou uma poça muito querida.'],
  ],
};

/**
 * Avisos curtos: ajuda, "não pode" e notícias (08, seção 7, e contrato, seção 8). {x} = o que o jogo preenche.
 * falta: '6 tábuas' · deOnde: frase inteira · estacao: 'do verão', 'da primavera' · n e total: números · nome: vizinho.
 */
export const AVISOS = {
  // como se joga
  andar: 'W A S D ou setas para andar',
  andar_toque: 'Arraste deste lado para andar',
  correr: 'Segure Shift para correr',
  // árvore, pedra e coisas do chão
  toco_broto: 'Está brotando! Volte outro dia.',
  arvore_mao: 'Essa já criou raiz de gente grande. Só com o machadinho.',
  pedra_sem_picareta: 'Dura demais para a mão. Uma picareta resolve.',
  arbusto_hoje: 'Este arbusto já deu as fibras de hoje. Amanhã tem mais!',
  // pôr o terreno
  terreno_arvore: 'Tem uma árvore no caminho. O machadinho resolve!',
  terreno_pedra: 'Tem uma pedra no caminho. A picareta resolve!',
  terreno_dono: 'Aqui já tem dono.',
  terreno_porta: 'A frente da porta fica livre.',
  terreno_gente: 'Tem alguém aí.',
  terreno_agua: 'Falta chão. Encha com a pá, em Terra.',
  terreno_degrau: 'O chão está em degraus. Deixe tudo da mesma altura.',
  terreno_borda: 'Aqui já é o fim do mapa.',
  terreno_comecou: 'A obra já começou. Agora, só com a plaquinha de edição.',
  terreno_voltou: 'O terreno voltou para a sua mochila.',
  porto_costas: 'O porto fica de costas para o mar.',
  canal_sem_mar: 'O canalzinho ainda não chegou ao mar.',
  // entregar na obra
  falta: 'Ainda falta: {falta}. {deOnde}',
  obra_fora: 'As entregas são do lado de fora, na plaquinha.',
  em_obra: 'Ainda em obra. Já dá para imaginar!',
  // bancada e pisos
  bancada_uma: 'Você já tem uma bancada. Ela é ciumenta.',
  sem_ferramenta: 'Você ainda não tem essa ferramenta. A bancada faz!',
  piso_acabou: 'Acabaram os blocos deste piso. Faça mais na bancada.',
  // água e horta
  regador_vazio: 'O regador está sequinho. Encha na água!',
  regador_cheio: 'O regador já está cheio até a tampa.',
  chafariz_seco: 'O chafariz está seco. Por enquanto, só enche a imaginação.',
  semente_estacao: 'Essa gosta {estacao}. Guarde para depois!',
  semente_chao: 'Are a terra com a enxada primeiro.',
  horta_ferramenta: 'Tem uma plantinha aqui. Tire com a mão primeiro.',
  horta_esperando: 'Está com sede, mas não está brava. Regue e ela continua.',
  horta_dormindo: 'Esta dormiu até a estação dela voltar.',
  sementes_hoje: 'O prefeito tirou umas sementes da cartola. São suas!',
  sementes_amanha: 'A cartola já deu sementes hoje. Amanhã tem mais.',
  // brincadeiras dos pedidos
  cercado_aberto: 'O cercado está aberto. Procure o buraquinho!',
  cercado_porteira: 'O cercado precisa de uma porteira.',
  piscina_mar: 'Esse aí é mar disfarçado! Feche a beirada.',
  caminho_falha: 'O caminho ainda tem uma falha entre o porto e a prefeitura.',
  // plaquinha de edição
  placa_trancada: 'Trancada. O prefeito perdeu a chave... ou guardou bem demais.',
  placa_conta: 'Trancada. O prefeito procura a chave: {n} de {total} construções.',
  placa_abriu: 'A chave estava na cartola do prefeito! A plaquinha destrancou.',
  placa_move: 'Esta plaquinha só move e gira. Para o chão, use a pá.',
  // itens que não saem da mochila
  nao_vende: 'Isto não se vende: alguma obra vai precisar.',
  nao_presenteia: 'Melhor guardar. Alguma obra vai precisar disto.',
  // chegadas
  barco: 'Tem um barquinho a caminho do porto!',
  chegada: 'Tem gente nova na ilha: {nome}!',
  completa: 'A cidade está completa! Foi você quem fez.',
};
