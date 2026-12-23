// Conversas dos vizinhos. Para adicionar: copie uma entrada e mude o id.
// Campos: id, tipo, lines, choices?, e as condições abaixo (todas opcionais).
//   tipo: 'primeira' | 'hora' | 'amizade' | 'ja' (já conversou hoje) | 'stat' | 'meta'
//   hora: 'manha' | 'tarde' | 'noite'    nivel: 0 (0-24), 1 (25-59), 2 (60+)
//   stat + min: só aparece quando stats[stat] >= min    dia: dia mínimo
// Nas falas, {n} vira o valor do stat. Em 'meta', a dica do objetivo entra depois das falas.
// Regras: até 110 caracteres por fala, até 3 falas, linguagem neutra ao falar com o jogador.

const MAX = 110;
const op = (texto, amizade, ...resposta) => ({ texto, amizade, resposta });

// Pipoca: emenda frases, exagera números, batiza plantas.
const PIPOCA = [
  { id: 'p-oi1', tipo: 'primeira', lines: [
    'Gente nova! Gente nova na ilha! Eu sou a Pipoca, cuido do jardim, oi, oi, oi!',
    'Dica urgentíssima: planta regada cresce de um dia pro outro. Sem água, ela fica emburrada!',
  ] },
  { id: 'p-oi2', tipo: 'primeira', lines: [
    'Espera, espera, deixa eu largar a terra! Pronto. Pipoca, jardineira, muito prazer, adorei você!',
    'Sacode as árvores com fruta! Elas reclamam um pouquinho, mas é charme.',
  ] },

  { id: 'p-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia, bom dia! Já falei com dezessete flores e só uma me ignorou!',
    'Foi a Gertrudes. Ela não funciona antes das dez.',
  ] },
  { id: 'p-manha2', tipo: 'hora', hora: 'manha', lines: [
    'Acordei tão cedo que o sol ainda estava escolhendo a roupa!',
  ] },
  { id: 'p-manha3', tipo: 'hora', hora: 'manha', lines: [
    'Rápido, me ajuda! Tenho energia pra um plano só e são dois planos!',
  ], choices: [
    op('Regar tudo!', 3, 'ISSO! Cada gota conta! Vou contar todas! Uma... duas... ai, me perdi.'),
    op('Um café da manhã.', 2, 'Fruta fresca! Gênio! Como eu não pensei nisso? Eu penso em fruta o dia inteiro!'),
  ] },
  { id: 'p-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Que calorzão! Minhas orelhas viraram dois leques! Olha, abana, abana!',
  ] },
  { id: 'p-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Uma borboleta pousou no meu nariz e eu fiquei parada por um ANO!',
    'Tá, foram quatro segundos. Mas pra mim foi um ano!',
  ] },
  { id: 'p-tarde3', tipo: 'hora', hora: 'tarde', lines: [
    'Votação do jardim, é seríssimo! O próximo canteiro vai ser de que cor?',
  ], choices: [
    op('Vermelho!', 3, 'Vermelho-tomate-com-vergonha! Dá pra ver da lua! Aprovado!'),
    op('Azul!', 3, 'Azul! Aí o mar fica com ciúme e o Tobias fica sem saber pra que lado olhar!'),
  ] },
  { id: 'p-noite1', tipo: 'hora', hora: 'noite', lines: [
    'Shhh! As flores estão dormindo. Eu estou cochichando. ISTO É UM COCHICHO!',
  ] },
  { id: 'p-noite2', tipo: 'hora', hora: 'noite', lines: [
    'De noite eu planejo o jardim de amanhã. Já tenho nove mil ideias e meio sono!',
  ] },
  { id: 'p-noite3', tipo: 'hora', hora: 'noite', lines: [
    'Eu não tenho medo do escuro, tá? Só gosto de ficar pertinho da luz. Muito pertinho. Grudada.',
  ] },

  { id: 'p-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Ainda estou decorando seu jeito de andar! Faz tum-tum-tum. O meu faz tumtumtumtum!',
  ] },
  { id: 'p-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Pergunta rápida, rapidíssima, valendo nada: flor ou fruta?',
  ], choices: [
    op('Flor!', 4, 'Sabia! Você tem cara de quem conversa com pétala! Elas contam cada fofoca!'),
    op('Fruta!', 3, 'Justo! Fruta é uma flor que terminou a lição de casa!'),
  ] },
  { id: 'p-a0-3', tipo: 'amizade', nivel: 0, lines: [
    'Cada planta daqui tem nome! Aquela é a Gertrudes, aquela é o Seu Broto, aquela é... outra Gertrudes!',
  ] },
  { id: 'p-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'Você chegou! Eu estava guardando três novidades e já esqueci duas!',
    'A que sobrou: o Seu Broto esticou um tiquinho! Um tiquinho INTEIRO!',
  ] },
  { id: 'p-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'O Tobias diz que eu falo rápido. Ele levou a tarde toda pra dizer isso!',
  ] },
  { id: 'p-a1-3', tipo: 'amizade', nivel: 1, lines: [
    'Inventei uma dança pra semente nascer mais depressa! Quer ver? Diz que quer!',
  ], choices: [
    op('Quero, e vou dançar junto!', 5, 'Pula, gira, planta o pé! A terra tremeu! Certeza que tremeu!'),
    op('Funciona mesmo?', 2, 'Ainda não! Mas a semente ri, e semente de bom humor é meio caminho andado!'),
  ] },
  { id: 'p-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Dei o seu nome pra uma flor! É a que mais balança quando alguém chega!',
  ] },
  { id: 'p-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Posso falar devagar uma vez? Só uma.',
    'Eu... gosto... muito... da sua companhia. Ufa! Quase explodi!',
  ], choices: [
    op('Eu também gosto da sua!', 5, 'AAAH! Vou contar pro jardim inteiro! Gertrudes! GERTRUDES!'),
    op('Você conseguiu ir devagar!', 3, 'Consegui! Seis segundos! Recorde da ilha! Nunca mais faço isso!'),
  ] },
  { id: 'p-a2-3', tipo: 'amizade', nivel: 2, lines: [
    'Antes eu contava tudo só pras plantas. Elas ouvem bem, mas nunca perguntam "e depois?".',
    'Você pergunta! Quer dizer, seu rosto pergunta! Então: e depois eu tropecei no regador!',
  ] },

  { id: 'p-ja1', tipo: 'ja', lines: ['Você de novo! Que sorte a minha, duas vezes a mesma sorte!'] },
  { id: 'p-ja2', tipo: 'ja', lines: ['Desde a última vez aconteceu TANTA coisa! Uma folha caiu. Foi emocionante!'] },
  { id: 'p-ja3', tipo: 'ja', lines: ['Não posso parar, não posso parar! Tá, parei. Oi! Agora voltei a não poder!'] },
  { id: 'p-ja4', tipo: 'ja', lines: ['Já gastei minhas mil palavras de hoje! Mentira, tenho mais umas oitocentas!'] },
  { id: 'p-ja5', tipo: 'ja', lines: ['Cuidado onde pisa, tem broto novo! Ou é uma pedrinha verde. Cuidado do mesmo jeito!'] },

  { id: 'p-frutas', tipo: 'stat', stat: 'frutas', min: 3, lines: [
    'Você já juntou {n} frutas! Dá pra fazer uma torta do tamanho da praça!',
    'Uma torta baixinha. Mas do tamanho da praça!',
  ] },
  { id: 'p-conchas', tipo: 'stat', stat: 'conchas', min: 3, lines: [
    'Conchas! Eu ponho na beirada do canteiro e as flores acham que moram na praia!',
  ] },
  { id: 'p-plantadas1', tipo: 'stat', stat: 'plantadas', min: 1, lines: [
    'Você plantou! Eu senti daqui! Minha orelha esquerda treme quando nasce raiz!',
  ] },
  { id: 'p-plantadas2', tipo: 'stat', stat: 'plantadas', min: 5, lines: [
    'Já são {n} mudas suas! {n}! Isso aqui vai virar floresta e eu vou morar no meio!',
  ] },
  { id: 'p-regadas', tipo: 'stat', stat: 'regadas', min: 5, lines: [
    'Regou {n} vezes! As plantas só falam de você! Estou com um ciuminho deste tamanhinho!',
  ] },
  { id: 'p-terraUp', tipo: 'stat', stat: 'terraUp', min: 5, lines: [
    'Você fez chão novo! Sabe o que eu vejo quando vejo chão? Canteiro! Canteiro! CANTEIRO!',
  ] },
  { id: 'p-terraDown', tipo: 'stat', stat: 'terraDown', min: 5, lines: [
    'Você anda cavando bastante, hein? Nada contra buraco! Buraco é um vaso sem parede!',
    'Só deixa um chãozinho pras minhas flores, tá? Elas nadam muito mal!',
  ] },
  { id: 'p-conversas', tipo: 'stat', stat: 'conversas', min: 10, lines: [
    'Você conversa tanto por aqui que devia ganhar uma medalha! Vou fazer uma de pétala!',
  ] },

  { id: 'p-vila1', tipo: 'hora', hora: 'tarde', lines: [
    'Fui na vila e a Flora espirrou TRÊS vezes em cima dos cravos! Eles acharam que era chuva!',
    'Ela vende semente rosa, branca e roxa! Eu queria morar naquela prateleira!',
  ] },
  { id: 'p-vila2', tipo: 'hora', hora: 'manha', lines: [
    'A Mel já passou correndo por mim onze vezes! E eu estou parada! Ela diz que está ganhando!',
  ] },
  { id: 'p-vila3', tipo: 'amizade', nivel: 1, lines: [
    'Segredinho: a Dra. Olívia vende adubo! A planta cresce na hora! Na HORA! Eu chorei!',
  ] },
  { id: 'p-vila4', tipo: 'amizade', nivel: 2, lines: [
    'Eu pedi ao prefeito um feriado das minhocas! Ele disse que vai estudar. Estudar minhoca! Que chique!',
  ] },
  { id: 'p-bichos', tipo: 'stat', stat: 'bichos', min: 3, lines: [
    'Você já pegou {n} bichinhos com a rede! Cuidado com as abelhas, elas são minhas colegas de trabalho!',
  ] },
  { id: 'p-presentes', tipo: 'stat', stat: 'presentes', min: 2, lines: [
    'Você anda dando presentes! Presente é igual regador: molha um e o dia inteiro floresce!',
  ] },

  { id: 'p-meta1', tipo: 'meta', lines: ['Ó, ó, ó, uma dica quentinha, acabou de brotar!'] },
  { id: 'p-meta2', tipo: 'meta', lines: ['Está procurando o que fazer? Eu SEMPRE sei o que fazer! Escuta:'] },
  { id: 'p-meta3', tipo: 'meta', lines: ['A Gertrudes me pediu pra te dar um recado! Ela disse assim:'] },
];

// Tobias: frases curtas, sem pressa, humor seco, tudo volta pro mar ou pro cochilo.
const TOBIAS = [
  { id: 't-oi1', tipo: 'primeira', lines: [
    'Ah. Alguém novo. Sou o Tobias. Não levanto pra cumprimentar, mas a intenção existe.',
    'Um conselho: com a pá, dá pra erguer areia de dentro da água. A ilha cresce. O mar não se ofende.',
  ] },
  { id: 't-oi2', tipo: 'primeira', lines: [
    'Tobias. Moro por aqui. Meu trabalho é vigiar o mar. Até agora, ele não fugiu.',
    'Passe na praia de vez em quando. Sempre aparece uma concha. Eu não pego. Teria que me abaixar.',
  ] },

  { id: 't-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia. Dizem. Ainda estou conferindo.',
  ] },
  { id: 't-manha2', tipo: 'hora', hora: 'manha', lines: [
    'A Pipoca já me deu bom-dia quatro vezes. Respondi à primeira. Vou chegando nas outras.',
  ] },
  { id: 't-manha3', tipo: 'hora', hora: 'manha', lines: [
    'Acordei, olhei o mar, pensei em voltar a dormir. Foi uma manhã cheia.',
  ] },
  { id: 't-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Esta é a hora do meu cochilo. A anterior também era.',
  ] },
  { id: 't-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Um caranguejo passou por mim. De lado. Achei educado, não quis interromper.',
  ] },
  { id: 't-tarde3', tipo: 'hora', hora: 'tarde', lines: [
    'Tenho dois planos pra tarde. Me ajude a escolher.',
    'Olhar o mar deitado. Ou olhar o mar sentado.',
  ], choices: [
    op('Deitado.', 3, 'Boa cabeça, a sua. Se eu fechar os olhos, é pra ouvir melhor.'),
    op('Sentado.', 2, 'Ambicioso. Vou precisar descansar depois.'),
  ] },
  { id: 't-noite1', tipo: 'hora', hora: 'noite', lines: [
    'De noite o mar fala mais baixo. Aprecio isso em alguém.',
  ] },
  { id: 't-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Dormi tanto de dia que perdi o sono. Uma tragédia. Vou tratar com um cochilo.',
  ] },
  { id: 't-noite3', tipo: 'hora', hora: 'noite', lines: [
    'Escute. Onda. Pausa. Onda. É a única conversa que nunca me cansa.',
  ], choices: [
    op('Ficar em silêncio e ouvir.', 5, '...', 'Você entende das coisas.'),
    op('O que ela diz?', 3, '"Chuá". Na maioria das vezes. Às vezes ela repete, pra dar ênfase.'),
  ] },

  { id: 't-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Você anda bastante. Fico com sono só de ver. Não é crítica. Ajuda muito.',
  ] },
  { id: 't-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Uma pergunta séria. Você gosta do mar?',
  ], choices: [
    op('Muito.', 4, 'Então vamos nos dar bem. Pode se sentar. O mar é grande, dá pra dividir.'),
    op('Prefiro terra firme.', 2, 'Respeito. Alguém tem que ficar segurando a ilha.'),
  ] },
  { id: 't-a0-3', tipo: 'amizade', nivel: 0, lines: [
    'Se eu não responder, não é nada pessoal. É sono. Se eu roncar, é um sim.',
  ] },
  { id: 't-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'Reconheci seus passos. Continuei de olhos fechados. Isso é confiança.',
  ] },
  { id: 't-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Já pensei em construir um barco. Aí teria que remar. O barco segue como ideia.',
  ], choices: [
    op('Eu remo.', 5, 'Então eu entro com o peso. Toda embarcação precisa de equilíbrio.'),
    op('Ideia não afunda.', 4, 'Exato. É o barco mais seguro que eu já tive.'),
  ] },
  { id: 't-a1-3', tipo: 'amizade', nivel: 1, lines: [
    'A Pipoca deu nome a uma planta em minha homenagem. É um arbusto. Não se mexe. Fiquei comovido.',
  ] },
  { id: 't-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Guardei o melhor lugar da areia pra você. Fica ao lado do segundo melhor, que é o meu.',
  ] },
  { id: 't-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Sonhei que a ilha saía navegando. Você cuidava do leme. Eu dormia. Muito realista.',
  ], choices: [
    op('Pra onde a gente ia?', 5, 'Pra lugar nenhum. Dava a volta e parava aqui. Achei o destino certo.'),
    op('Eu levava jeito?', 4, 'Não batemos em nada. Pra mim, isso já é talento.'),
  ] },
  { id: 't-a2-3', tipo: 'amizade', nivel: 2, lines: [
    'Não sou de dizer essas coisas. Então vou dizer olhando pra água.',
    'A ilha ficou melhor com você nela. Pronto. Bonita, a maré.',
  ] },
  { id: 't-dia', tipo: 'amizade', dia: 5, lines: [
    'Já é o dia {d}, sabia? Eu teria dito três. Dormi em alguns.',
  ] },

  { id: 't-ja1', tipo: 'ja', lines: ['De novo. Que bom. Não vou me levantar, mas que bom.'] },
  { id: 't-ja2', tipo: 'ja', lines: ['Novidades desde a última vez: veio uma onda. Depois foi.'] },
  { id: 't-ja3', tipo: 'ja', lines: ['Hm? Não estava dormindo. Estava olhando pra dentro das pálpebras.'] },
  { id: 't-ja4', tipo: 'ja', lines: ['Já usei meu assunto de hoje. Posso oferecer silêncio. É de boa qualidade.'] },
  { id: 't-ja5', tipo: 'ja', lines: ['Continue. Você faz as coisas, eu supervisiono. Formamos uma equipe.'] },

  { id: 't-frutas', tipo: 'stat', stat: 'frutas', min: 3, lines: [
    'Vi você sacudindo as árvores. {n} frutas até agora. Eu espero caírem. Já são zero.',
  ] },
  { id: 't-conchas1', tipo: 'stat', stat: 'conchas', min: 1, lines: [
    'Achou concha, então. Encoste no ouvido. Se ouvir um ronco, sou eu aqui do lado.',
  ] },
  { id: 't-conchas2', tipo: 'stat', stat: 'conchas', min: 8, lines: [
    '{n} conchas. O mar está te dando presentes. Pra mim ele só manda alga.',
  ] },
  { id: 't-plantadas', tipo: 'stat', stat: 'plantadas', min: 3, lines: [
    'Bom trabalho com as mudas. Toda árvore é uma sombra que ainda não sabe.',
  ] },
  { id: 't-regadas', tipo: 'stat', stat: 'regadas', min: 5, lines: [
    'Você rega as plantas todas, uma por uma. O mar faz isso com a praia. Mas ele não para pra ver.',
  ] },
  { id: 't-terraUp', tipo: 'stat', stat: 'terraUp', min: 5, lines: [
    'A ilha cresceu. Agora o mar fica uns passos mais longe. Vou precisar de um cochilo no caminho.',
  ] },
  { id: 't-terraDown', tipo: 'stat', stat: 'terraDown', min: 5, lines: [
    'Você tirou terra e veio mar. Finalmente alguém com bom gosto pra decoração.',
    'Só deixe um pedaço seco. Durmo mal boiando.',
  ] },
  { id: 't-conversas', tipo: 'stat', stat: 'conversas', min: 10, lines: [
    'Você puxa bastante conversa nesta ilha. Com a Pipoca, imagino que baste dizer "oi".',
  ] },

  { id: 't-vila1', tipo: 'hora', hora: 'manha', lines: [
    'O Nino pesca desde cedo. Eu olho a água, ele olha a água. Só um de nós fede a sardinha.',
  ] },
  { id: 't-vila2', tipo: 'hora', hora: 'tarde', lines: [
    'Fui à vila hoje. Tem bancos. Recomendo os bancos.',
  ] },
  { id: 't-vila3', tipo: 'hora', hora: 'noite', lines: [
    'O peixe-lua só aparece depois que escurece. É dos meus. Leve a vara e pouca pressa.',
  ] },
  { id: 't-vila4', tipo: 'amizade', nivel: 1, lines: [
    'A Mel me chamou pra correr. Aceitei torcer. Torci deitado. Ela disse que ajudou.',
  ] },
  { id: 't-vila5', tipo: 'amizade', nivel: 2, lines: [
    'O prefeito quis me dar um cargo. Fiscal do horizonte. Aceitei. Já era o que eu fazia.',
  ] },
  { id: 't-peixes', tipo: 'stat', stat: 'peixes', min: 3, lines: [
    '{n} peixes. O mar está mais silencioso. Eles também não falavam muito, mas a gente nota.',
  ] },
  { id: 't-bichos', tipo: 'stat', stat: 'bichos', min: 5, lines: [
    'Você corre atrás de borboleta. Eu espero que pousem. Placar: {n} a zero.',
  ] },

  { id: 't-meta1', tipo: 'meta', lines: ['Você está com cara de quem procura tarefa. Não me olhe assim. Tome, uma dica.'] },
  { id: 't-meta2', tipo: 'meta', lines: ['Pensei numa coisa útil. Acontece. Aproveite.'] },
  { id: 't-meta3', tipo: 'meta', lines: ['O mar trouxe um conselho. Eu só repasso.'] },
];

// Prefeito Barnabé: tudo vira discurso, decreto ou inauguração; perde os papéis e tem bom coração.
const BARNABE = [
  { id: 'b-oi1', tipo: 'primeira', lines: [
    'Cidadania nova! Que honra! Prefeito Barnabé, eleito por três votos, um deles meu.',
    'Na prefeitura fica o álbum da ilha: cada peixe e cada bicho que você pegar ganha um lugar nele.',
    'E quem enche o álbum recebe prêmio. Está no decreto. Que eu perdi. Mas está.',
  ] },
  { id: 'b-oi2', tipo: 'primeira', lines: [
    'Em nome da vila, do chafariz e deste humilde chapéu: boas-vindas! Sou o Prefeito Barnabé.',
    'Traga bichos e peixes para o álbum da prefeitura. Dou prêmios e, se deixarem, um discurso.',
  ] },
  { id: 'b-ja1', tipo: 'ja', lines: ['Segunda audiência do dia! Isso já conta como reunião. Alguém traga o suco!'] },
  { id: 'b-ja2', tipo: 'ja', lines: ['Declaro reaberta a nossa conversa! E declaro que esqueci o assunto.'] },
  { id: 'b-ja3', tipo: 'ja', lines: ['Você viu um papel dobrado? Era a lista das coisas que eu perdi.'] },
  { id: 'b-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia! Acabo de inaugurar a manhã. Cortei a fita e tudo. A fita era meu cadarço.',
  ] },
  { id: 'b-manha2', tipo: 'hora', hora: 'manha', lines: [
    'As lojas abrem às oito em ponto. Eu mesmo confiro, andando devagar e acenando muito.',
  ] },
  { id: 'b-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Estou fiscalizando o chafariz. Continua molhado. Excelente gestão da água.',
  ] },
  { id: 'b-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Preciso batizar a próxima obra da vila. Aconselhe seu prefeito!',
  ], choices: [
    op('Praça do Cochilo.', 4, 'O Tobias vai chorar de emoção! Se acordar para a cerimônia.'),
    op('Rua do Sanduíche.', 3, 'O Tião merece! E eu mereço o sanduíche da inauguração. Aprovado!'),
  ] },
  { id: 'b-noite1', tipo: 'hora', hora: 'noite', lines: [
    'Os postes acenderam! Todo dia eu bato palmas. Alguém tem que prestigiar o serviço público.',
  ] },
  { id: 'b-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Os vagalumes só trabalham à noite. Pedi que viessem ao gabinete. Leve a rede, convença um deles!',
  ] },
  { id: 'b-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Meu lema é: ouvir a todos! Principalmente quem elogia o chapéu. O que achou do chapéu?',
  ], choices: [
    op('Um chapéu de respeito!', 4, 'Três votos e um elogio! Este é o melhor mandato da história!'),
    op('Um pouco grande.', 2, 'É para caber as ideias. Por enquanto guarda um biscoito.'),
  ] },
  { id: 'b-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Escolha a rede na aba de ferramentas, chegue de mansinho e use. Bicho nenhum gosta de correria.',
    'Exceto a Mel. Mas a Mel não entra no álbum. Ela pediu. Eu neguei.',
  ] },
  { id: 'b-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'Confidência de gabinete: metade dos meus papéis importantes são receitas de bolinho.',
  ] },
  { id: 'b-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Escrevi um discurso sobre você! Tem quarenta páginas. Quer o resumo?',
  ], choices: [
    op('Quero o resumo.', 4, '"Gente boa." Pronto. As outras páginas são vírgulas.'),
    op('Quero inteiro!', 5, 'Que coragem! Sente-se, traga um travesseiro. Página um: "Gente..."'),
  ] },
  { id: 'b-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Vou contar uma coisa sem microfone. Antes de você, eu discursava para o chafariz.',
    'Ele é bom ouvinte. Mas você aplaude melhor.',
  ] },
  { id: 'b-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Fica decretado: hoje é o Dia da Nossa Amizade! Feriado! Ninguém trabalha! Ah, já é o quinto este mês.',
  ] },
  { id: 'b-bichos', tipo: 'stat', stat: 'bichos', min: 3, lines: [
    '{n} bichos coletados! Vou criar o Ministério da Rede e nomear você, com direito a crachá de papel!',
  ] },
  { id: 'b-peixes', tipo: 'stat', stat: 'peixes', min: 3, lines: [
    '{n} peixes! Passe na prefeitura e confira o álbum, pode ter prêmio esperando por você.',
  ] },
  { id: 'b-meta1', tipo: 'meta', lines: ['Ordem do dia, item único, lido com voz solene:'] },
  { id: 'b-meta2', tipo: 'meta', lines: ['Achei um papel no chapéu! Não é o que eu perdi, mas serve para você:'] },
];

// Nino: história de pescador, os peixes crescem a cada frase; cochicha para não espantar a pesca.
const NINO = [
  { id: 'n-oi1', tipo: 'primeira', lines: [
    'Psiu, fala baixo! Tem um peixe do tamanho da prefeitura ali. Nino, o maior pescador daqui.',
    'Pegue a vara na aba de ferramentas, vire pra água e use. Aí espere a boia AFUNDAR.',
    'Tremidinha não vale! Tremidinha é peixe fofocando. Afundou, puxou!',
  ] },
  { id: 'n-oi2', tipo: 'primeira', lines: [
    'Opa! Nino, pescador. Já peguei um peixe tão grande que a foto dele pesava dois quilos.',
    'Quer aprender? Vara na mão, de frente pra água. Só puxe quando a boia sumir. Paciência e bigode!',
  ] },
  { id: 'n-ja1', tipo: 'ja', lines: ['Voltou! Enquanto isso peguei um deste tamanho. Não, maior. Abre mais os braços.'] },
  { id: 'n-ja2', tipo: 'ja', lines: ['Você perdeu! Uma baleia veio pedir autógrafo. Agorinha. Ninguém viu, que pena.'] },
  { id: 'n-ja3', tipo: 'ja', lines: ['Shhh... Estou negociando com um polvo. Ele tem oito contrapropostas.'] },
  { id: 'n-manha1', tipo: 'hora', hora: 'manha', lines: [
    'De manhãzinha o peixe-palhaço aparece no mar. Ele me contou uma piada. Fiquei boiando.',
  ] },
  { id: 'n-manha2', tipo: 'hora', hora: 'manha', lines: [
    'Acordo antes do sol. Uma vez acordei tão cedo que ainda era ontem.',
  ] },
  { id: 'n-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Enquanto tem sol, o dourado anda pelo lago. Brilha tanto que eu pesco de olho fechado.',
  ] },
  { id: 'n-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Vi um peixe hoje. Adivinha o tamanho. Vai, pode exagerar, eu aguento.',
  ], choices: [
    op('Do tamanho de um barco!', 4, 'Finalmente alguém que entende! Mas o barco era filhote perto dele.'),
    op('De um dedinho?', 2, 'De um dedinho... de GIGANTE. Quase, você quase acertou.'),
  ] },
  { id: 'n-noite1', tipo: 'hora', hora: 'noite', lines: [
    'De noite é que presta! Peixe-lua no mar ou no lago, polvo e até tubarãozinho no mar.',
    'O tubarãozinho é raro. Eu já peguei nove. Tá, um. Tá, ele me soltou.',
  ] },
  { id: 'n-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Escuta... ouviu? Foi um peixe-lua bocejando. Ouvido treinado é outra coisa.',
  ] },
  { id: 'n-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Isca ajuda muito: o peixe morde mais rápido e vem coisa melhor. Vendo ali na barraca.',
    'Não é propaganda. Tá, é propaganda. Mas é verdade!',
  ] },
  { id: 'n-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Teste de pescador: se fisgar uma bota velha, o que você faz?',
  ], choices: [
    op('Procuro o outro pé.', 4, 'Boa! Eu tenho onze botas e nenhum par. A busca continua!'),
    op('Devolvo com respeito.', 3, 'Nobre. Vai que é a casa de alguém lá embaixo.'),
  ] },
  { id: 'n-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'Vou abrir um segredo: o meu recorde de verdade é uma sardinha média. Média pra pequena.',
    'Mas ela LUTOU como um tubarão. Isso eu juro pelo bigode.',
  ] },
  { id: 'n-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'A Dra. Olívia faz um tônico da sorte. Peixe morde rapidinho. Ela diz que é ciência. Eu digo que é magia.',
  ] },
  { id: 'n-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Com você eu nem preciso aumentar a história. Pescar em boa companhia já é grande que chega.',
    'Mas o peixe tinha três metros, isso tinha.',
  ] },
  { id: 'n-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Dei seu nome ao meu melhor anzol. É o único que nunca me deixou na mão.',
  ], choices: [
    op('Que honra!', 4, 'Honra é do anzol! Ele ficou até mais curvado, de tanta reverência.'),
    op('Agora ele pega tubarão?', 5, 'Pega DOIS! Um em cada ponta! Você conta essa história melhor do que eu!'),
  ] },
  { id: 'n-peixes1', tipo: 'stat', stat: 'peixes', min: 1, lines: [
    'Fiquei sabendo que você pescou! Já aumentei a história em dois metros. De nada.',
  ] },
  { id: 'n-peixes2', tipo: 'stat', stat: 'peixes', min: 10, lines: [
    '{n} peixes! Eu tenho mil. Quer dizer, uns trinta. Tá, você está quase me passando, para!',
  ] },
  { id: 'n-conchas', tipo: 'stat', stat: 'conchas', min: 6, lines: [
    '{n} conchas? Eu pesquei uma tão grande que tinha campainha.',
  ] },
  { id: 'n-meta1', tipo: 'meta', lines: ['Chega mais, que essa dica eu pesquei agorinha, está fresca:'] },
  { id: 'n-meta2', tipo: 'meta', lines: ['Um peixe me contou uma coisa sobre você. Um peixe ENORME. Disse assim:'] },
];

// Dra. Olívia: exata, conta tudo em números, receita soluções para qualquer coisa; ganha vida à noite.
const OLIVIA = [
  { id: 'o-oi1', tipo: 'primeira', lines: [
    'Chegou paciente? Não? Que pena. Digo, que ótimo! Dra. Olívia, da farmacinha.',
    'Resumo: vitamina faz correr, chá acalma os bichos, tônico atrai peixe, adubo cresce planta.',
    'Dose certa: uma por vez. Dose de abraço: à vontade.',
  ] },
  { id: 'o-oi2', tipo: 'primeira', lines: [
    'Pulso ótimo, bochechas ótimas, curiosidade elevada. Diagnóstico: recém-chegança. Sou a Dra. Olívia.',
    'Se os bichos fogem de você, tome o chá calmante. Quem toma é você. Eles é que relaxam.',
  ] },
  { id: 'o-ja1', tipo: 'ja', lines: ['Consulta de retorno! Evolução do quadro: continua uma simpatia. Sem cura conhecida.'] },
  { id: 'o-ja2', tipo: 'ja', lines: ['Já nos falamos hoje. Repetir conversa não tem contraindicação. Prossiga.'] },
  { id: 'o-ja3', tipo: 'ja', lines: ['Eu estava contando comprimidos. Trezentos e... e... Vou recomeçar. Não é culpa sua. É 98% sua.'] },
  { id: 'o-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia. Corujas não deveriam abrir às oito. Escrevi uma carta de reclamação. Para mim mesma.',
  ] },
  { id: 'o-manha2', tipo: 'hora', hora: 'manha', lines: [
    'Estou com um olho aberto e outro em horário de almoço. Fale com o da esquerda, por favor.',
  ] },
  { id: 'o-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'O Barnabé veio com dor de discurso. Receitei silêncio de oito em oito horas. Não tomou nenhuma dose.',
  ] },
  { id: 'o-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Pesquisa científica, responda com franqueza: qual o melhor remédio para um dia ruim?',
  ], choices: [
    op('Uma boa soneca.', 3, 'Eficácia de 91%. O Tobias é meu voluntário mais dedicado.'),
    op('Conversar com alguém.', 5, 'Eficácia de 100%. E sem gosto de xarope. Anotado e sublinhado.'),
  ] },
  { id: 'o-noite1', tipo: 'hora', hora: 'noite', lines: [
    'Boa noite! Agora sim, meu cérebro abriu as persianas. Pergunte-me qualquer coisa! Rápido!',
  ] },
  { id: 'o-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Vagalumes só aparecem à noite. Pegue a rede e siga as luzinhas. É o meu exame de vista preferido.',
  ] },
  { id: 'o-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'O adubo funciona na hora: fique de frente para a planta e use. Não funciona em vizinhos. O Tião tentou.',
  ] },
  { id: 'o-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Preciso de alguém para provar o xarope novo. Sabor: berinjela com esperança.',
  ], choices: [
    op('Eu provo!', 4, 'Bravura registrada! Efeito colateral: careta. Passa em sete segundos.'),
    op('Hoje, não.', 2, 'Resposta sensata. Prova de que a sua cabeça vai muito bem.'),
  ] },
  { id: 'o-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'Estudei seus hábitos. Conclusão: você deveria comer mais frutas. O Chico me pagou zero para dizer isso.',
  ] },
  { id: 'o-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Sabe girar a cabeça para trás? Não? Pena. É ótimo para ver quem vem buscar xarope sem pagar.',
  ] },
  { id: 'o-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Medi minha alegria quando você chega. O aparelho quebrou. Vou cobrar da prefeitura.',
  ] },
  { id: 'o-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Tenho uma receita só para você. Leia com atenção, minha letra é péssima.',
    '"Uma visita por dia, por tempo indeterminado." Assinado: sua amiga Olívia.',
  ], choices: [
    op('Vou seguir à risca!', 5, 'Ótimo. Já me sinto melhor. Digo, você vai se sentir melhor.'),
    op('Tem genérico?', 4, 'Rá! Não. Esta amizade é só original.'),
  ] },
  { id: 'o-bichos', tipo: 'stat', stat: 'bichos', min: 4, lines: [
    '{n} bichos! Se algum fugir muito, tome o chá calmante antes. Dura três horas. Cronometrei.',
  ] },
  { id: 'o-regadas', tipo: 'stat', stat: 'regadas', min: 8, lines: [
    'Você regou {n} vezes. Seus pacientes de folha apresentam excelente hidratação.',
  ] },
  { id: 'o-meta1', tipo: 'meta', lines: ['Diagnóstico: falta do que fazer. Tratamento imediato:'] },
  { id: 'o-meta2', tipo: 'meta', lines: ['Prescrevo o seguinte, uma vez, sem mastigar:'] },
];

// Flora: florista sonhadora que tem alergia a pólen; fala por imagens e espirra no meio do romance.
const FLORA = [
  { id: 'f-oi1', tipo: 'primeira', lines: [
    'Oh... você chegou como a primeira pétala da prima... prima... ATCHIM! ...vera. Sou a Flora.',
    'Tenho a floricultura e tenho alergia a flor. O amor é assim, faz os olhos lacrimejarem.',
  ] },
  { id: 'f-oi2', tipo: 'primeira', lines: [
    'Uma nuvem me contou que viria alguém. Ou era eu no espelho. Sou a Flora, encantada!',
    'Leve um buquê e entregue a um vizinho. A amizade floresce na hora. Atchim! Assim, ó.',
  ] },
  { id: 'f-ja1', tipo: 'ja', lines: ['Outra vez você, como a onda que volta à... à... ATCHIM! À praia. Quase saiu bonito.'] },
  { id: 'f-ja2', tipo: 'ja', lines: ['Eu estava escrevendo um poema. Só falta uma rima para "crisântemo". Falta há seis anos.'] },
  { id: 'f-ja3', tipo: 'ja', lines: ['Fique mais um pouquinho. As margaridas também pediram, só que mais baixo.'] },
  { id: 'f-manha1', tipo: 'hora', hora: 'manha', lines: [
    'O orvalho é a noite se despedindo de cada folha. E molhando minha meia. Duas coisas verdadeiras.',
  ] },
  { id: 'f-manha2', tipo: 'hora', hora: 'manha', lines: [
    'De manhã, as abelhas visitam as flores. Fique por perto com a rede e pise macio.',
  ] },
  { id: 'f-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'A borboleta azul é rara. Quando passa, eu prendo a respiração. Por poesia e pelo pó... pó... ATCHIM!',
  ] },
  { id: 'f-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Estou montando um buquê para o dia de hoje. Que flor combina com ele?',
  ], choices: [
    op('Uma flor branca.', 3, 'Branca, como a página antes da carta. O seu coração também sonha acordado!'),
    op('Todas juntas!', 4, 'Um tumulto de cores! Um abraço com caule! Vou precisar de um lenço maior.'),
  ] },
  { id: 'f-noite1', tipo: 'hora', hora: 'noite', lines: [
    'As estrelas são flores que ninguém consegue podar. E não dão alergia! São perfeitas.',
  ] },
  { id: 'f-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Meu nariz descansa à noite. É quando eu cheiro as flores que não pude cheirar de dia. Rapidinho.',
  ] },
  { id: 'f-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Plantar é escrever uma carta para amanhã. Mas tem que regar, senão a carta não... ATCHIM! ...chega.',
  ] },
  { id: 'f-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Você conversa com as flores ou só olha com carinho?',
  ], choices: [
    op('Converso, claro.', 4, 'Eu sabia! A Pipoca grita com elas. Você deve ser do tipo que sussurra.'),
    op('Só olho.', 3, 'Olhar também é regar um pouquinho. Só que não molha. Regue também, por favor.'),
  ] },
  { id: 'f-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'A Dra. Olívia quis curar minha alergia. Eu disse não. E se eu parasse de me emocionar junto?',
  ] },
  { id: 'f-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Experimente pôr vasos na entrada de casa. Uma porta com flor já diz "pode entrar" sozinha.',
  ] },
  { id: 'f-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Terminei o poema! É sobre você. Desisti do crisântemo. Rimei você com... com... ATCHIM!',
    'Bem, agora rima com isso.',
  ] },
  { id: 'f-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Se a nossa amizade fosse uma flor, qual seria?',
  ], choices: [
    op('Uma que dura o ano todo.', 5, 'Então vou plantar bem no meio da vila, onde bate sol e passa gente querida.'),
    op('Uma que faz espirrar!', 4, 'Hihihi! A mais verdadeira de todas! Atchim! Viu? É ela!'),
  ] },
  { id: 'f-plantadas', tipo: 'stat', stat: 'plantadas', min: 3, lines: [
    '{n} plantas nasceram das suas mãos. A ilha está de vestido novo e a culpa é sua.',
  ] },
  { id: 'f-presentes', tipo: 'stat', stat: 'presentes', min: 1, lines: [
    'Soube que você deu presente a alguém! Meu coração desabrochou. Meu nariz também. Atchim!',
  ] },
  { id: 'f-meta1', tipo: 'meta', lines: ['O vento soprou um segredo com o seu nome. Eu anotei numa pétala:'] },
  { id: 'f-meta2', tipo: 'meta', lines: ['Todo jardim começa com um passinho. O seu pode ser este:'] },
];

// Chico: feirante de pregão, rima quando pode, trocadilho de fruta quando não deve.
const CHICO = [
  { id: 'c-oi1', tipo: 'primeira', lines: [
    'Olha a melancia, olha a alegria! Freguesia nova, que maravilha! Chico, do hortifruti, às ordens!',
    'Coma uma fruta e saia correndo: dá um gás danado! Testado por mim. Corri até a esquina. Uma vez.',
  ] },
  { id: 'c-oi2', tipo: 'primeira', lines: [
    'Chega mais, não se acanhe! Eu sou o Chico, vendo fruta e dou risada de graça!',
    'Fruta boa também é presente: dê uma para um vizinho e veja o sorriso amadurecer.',
  ] },
  { id: 'c-ja1', tipo: 'ja', lines: ['Voltou pra pechinchar? Olha que eu deixo tudo pela metade... da conversa!'] },
  { id: 'c-ja2', tipo: 'ja', lines: ['Freguesia que volta vale por duas! Cuidado, que assim eu cobro meia-entrada no abraço!'] },
  { id: 'c-ja3', tipo: 'ja', lines: ['Contei uma piada pra banana. Ela rachou o bico. Digo, a casca.'] },
  { id: 'c-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia, bom dia! Quem madruga pega a pera mais macia!',
  ] },
  { id: 'c-manha2', tipo: 'hora', hora: 'manha', lines: [
    'Arrumei as laranjas em pirâmide. A Mel passou correndo. Agora são laranjas em liberdade.',
  ] },
  { id: 'c-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Olha a banana, a semana inteira bacana! Tá, essa rima estava verde. Volta amanhã, que ela amadurece.',
  ] },
  { id: 'c-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Me ajuda com um pregão novo! Qual vende mais?',
  ], choices: [
    op('"Uva que é uma luva!"', 4, 'Uma luva! Não faz sentido nenhum e eu já quero comprar! Genial!'),
    op('"Fruta boa, sem garoa!"', 3, 'Boa! E quando garoar, eu vendo guarda-chuva de melancia!'),
  ] },
  { id: 'c-noite1', tipo: 'hora', hora: 'noite', lines: [
    'Fechei a banca e a garganta. Agora só falo baixinho: olha o melão... olha o colchão...',
  ] },
  { id: 'c-noite2', tipo: 'hora', hora: 'noite', lines: [
    'De noite eu conto frutinhas pra dormir. Chego em doze e levanto pra comer. É um ciclo.',
  ] },
  { id: 'c-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Dica de graça, que hoje é promoção: sacuda as árvores todo dia! Eu finjo que não é concorrência.',
  ] },
  { id: 'c-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Pergunta que separa famílias: melancia com ou sem semente?',
  ], choices: [
    op('Com semente!', 4, 'Isso! Senão ninguém disputa quem cospe mais longe! O recorde é da Dra. Olívia, acredita?'),
    op('Sem semente.', 3, 'Gente prática! Menos semente, mais dente! Opa, rimou!'),
  ] },
  { id: 'c-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'O Tião compra minhas frutas pro suco dele. A gente briga pelo preço e almoça junto depois.',
  ] },
  { id: 'c-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Me chamaram de barulhento. EU? Só porque o eco da ilha pediu demissão?',
  ] },
  { id: 'c-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Guardei o morango mais bonito pra você. Aí vi que ele estava muito bonito. Aí... desculpa. Estava ótimo.',
  ] },
  { id: 'c-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Falando sério, sem rima: você é da família da banca. Pode até arrumar a pirâmide.',
  ], choices: [
    op('A de laranja?', 5, 'A de laranja! A sagrada! Se cair, a gente culpa a Mel. Combinado?'),
    op('Você, sem rima?', 4, 'Não aguentei nem um minuto! Sua amizade é um docinho, melhor que pudinzinho!'),
  ] },
  { id: 'c-frutas', tipo: 'stat', stat: 'frutas', min: 5, lines: [
    '{n} frutas colhidas! Desse jeito você abre uma banca do lado da minha. Do lado não! Mais pra lá!',
  ] },
  { id: 'c-presentes', tipo: 'stat', stat: 'presentes', min: 3, lines: [
    'Já deu {n} presentes! Coração desse tamanho nem cabe na minha balança!',
  ] },
  { id: 'c-meta1', tipo: 'meta', lines: ['Olha a dica, fresquinha, colhida de manhãzinha!'] },
  { id: 'c-meta2', tipo: 'meta', lines: ['Leve um conselho e pague zero! Só hoje, porque eu quero!'] },
];

// Tião: urso enorme e tímido, fala manso, demonstra carinho com comida, pede desculpa a tudo.
const TIAO = [
  { id: 'u-oi1', tipo: 'primeira', lines: [
    'Ah... oi. Desculpa o tamanho. Eu sou o Tião. Faço lanche. Você... já comeu hoje?',
    'Comer dá ânimo pra correr mais. E, se for junto com alguém, dá ânimo no resto também.',
  ] },
  { id: 'u-oi2', tipo: 'primeira', lines: [
    'Oi. Eu ensaiei essa parte. "Boas-vindas, pessoa nova." Pronto. Sou o Tião, da barraca de lanches.',
    'Se um vizinho estiver tristinho, leve um lanche de presente. Comigo sempre funciona.',
  ] },
  { id: 'u-ja1', tipo: 'ja', lines: ['Você voltou... Que bom. Eu cortei o pão em formato de coração. Sem querer. Quase sem querer.'] },
  { id: 'u-ja2', tipo: 'ja', lines: ['Oi de novo. Eu não sabia se dava tchau antes, então fiquei acenando até agora.'] },
  { id: 'u-ja3', tipo: 'ja', lines: ['Desculpa, estava conversando com a massa. Ela cresce melhor com elogio.'] },
  { id: 'u-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia... O cheiro de pão me acordou. Fui eu que fiz o pão. Então eu me acordei.',
  ] },
  { id: 'u-manha2', tipo: 'hora', hora: 'manha', lines: [
    'O Nino já pediu o de sempre: sanduíche de peixe, sem o peixe. Diz que é por respeito aos colegas.',
  ] },
  { id: 'u-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Uma joaninha pousou no meu avental. Parei de trabalhar duas horas pra não incomodar.',
  ] },
  { id: 'u-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Inventei um sorvete. Só tenho vergonha de mostrar. Quer adivinhar o sabor?',
  ], choices: [
    op('Morango com nuvem?', 5, 'Eu... ia dizer só morango. Mas agora vai ser com nuvem. Obrigado.'),
    op('Me conta!', 3, 'É de... silêncio com baunilha. Falei. Nossa, que alívio.'),
  ] },
  { id: 'u-noite1', tipo: 'hora', hora: 'noite', lines: [
    'Os sapos cantam no lago à noite. Eu canto junto, bem baixinho. Um deles desafina. Acho que sou eu.',
  ] },
  { id: 'u-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Não gosto muito do escuro. Mas o escuro parece gostar de mim. Então eu tento ser gentil.',
  ] },
  { id: 'u-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Muita gente acha que eu sou bravo. É a sobrancelha. Por dentro eu sou recheio.',
  ] },
  { id: 'u-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Posso perguntar? É importante. Pão com casca ou sem casca?',
  ], choices: [
    op('Com casca.', 3, 'Quanta coragem. Eu também gosto. A casca só quer proteger o miolo.'),
    op('Sem casca.', 3, 'Entendi. Eu guardo as casquinhas pros passarinhos. Todo mundo sai ganhando.'),
  ] },
  { id: 'u-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'Adoro ver o que mudam dentro de casa. Lá na sua tem um botão de editar, né? Ponha a mesa perto da luz.',
  ] },
  { id: 'u-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'O caracol do bosque anda no meu ritmo. Passeamos juntos ontem. Três passos. Foi lindo.',
  ] },
  { id: 'u-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Coloquei você no cardápio. Quer dizer, seu nome! Num lanche! Ai, que susto que eu me dei.',
  ] },
  { id: 'u-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Eu queria dizer uma coisa, mas fico com vergonha. Posso dizer em sanduíche?',
  ], choices: [
    op('Pode, claro.', 5, 'Então toma. Pão, queijo e "gosto muito de você". O último ingrediente é segredo.'),
    op('Eu também gosto de você.', 5, 'Oh. Oh, não. Vou chorar na maionese. De felicidade. Só um minutinho.'),
  ] },
  { id: 'u-presentes', tipo: 'stat', stat: 'presentes', min: 2, lines: [
    'Você já deu {n} presentes... Eu fiz um bolinho só de pensar nisso. Depois fiz mais seis.',
  ] },
  { id: 'u-conversas', tipo: 'stat', stat: 'conversas', min: 12, lines: [
    'Você conversou {n} vezes com o pessoal. Eu contaria nos dedos, mas comecei a suar.',
  ] },
  { id: 'u-meta1', tipo: 'meta', lines: ['Ahn... posso dar uma ideia? Se não gostar, a gente finge que eu tossi.'] },
  { id: 'u-meta2', tipo: 'meta', lines: ['Escrevi uma dica num guardanapo. Tem um pouco de mostarda, mas dá pra ler:'] },
];

// Mel: fala correndo, conta voltas, se distrai com qualquer coisa que se mexa.
const MEL = [
  { id: 'm-oi1', tipo: 'primeira', lines: [
    'OI! Eu sou a Mel! Você corre? Eu corro! Vamos correr? Espera, primeiro oi! Já falei oi? OI!',
    'Se cansar, coma uma fruta! Ou tome vitamina! Aí você corre quase igual a mim! QUASE!',
  ] },
  { id: 'm-oi2', tipo: 'primeira', lines: [
    'Cheiro novo! Cheiro novo! É você! Sou a Mel, dou cem voltas no chafariz por dia!',
    'Conheço todo bicho da ilha! Pra pegar um, use a rede e vá devagarinho. Eu não sei ir devagarinho!',
  ] },
  { id: 'm-ja1', tipo: 'ja', lines: ['Você! Você de novo! Dei nove voltas só esperando esta hora!'] },
  { id: 'm-ja2', tipo: 'ja', lines: ['O que eu ia dizer mesmo? Ah, é! Eu... OLHA, UM PASSARINHO!'] },
  { id: 'm-ja3', tipo: 'ja', lines: ['Aposta corrida até ali? Já fui e já voltei! Ganhei! Você foi muito bem também!'] },
  { id: 'm-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Já corri a praia, a vila, o bosque e a praia de novo porque esqueci que tinha corrido a praia!',
  ] },
  { id: 'm-manha2', tipo: 'hora', hora: 'manha', lines: [
    'Volta um: chafariz! Volta dois: chafariz! Volta três: caí no chafariz! Melhor volta!',
  ] },
  { id: 'm-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'O caranguejo da areia corre de lado! DE LADO! Passei a tarde treinando e só bati em árvore!',
  ] },
  { id: 'm-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Brincadeira! Eu escondo um graveto e você adivinha onde está! Pronto! Onde?',
  ], choices: [
    op('Atrás de você.', 4, 'COMO VOCÊ SABE? Ah, é o meu rabo segurando! Traidor abanador!'),
    op('Na sua boca.', 5, 'Mãmãm! Quer dizer: não! Ops, caiu. Que cabeça genial!'),
  ] },
  { id: 'm-noite1', tipo: 'hora', hora: 'noite', lines: [
    'À noite eu corro na ponta da pata pra não acordar ninguém! O Tobias acordou. Foi mal, Tobias!',
  ] },
  { id: 'm-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Vagalume! Vagalume! Ele acende, eu pulo! Ele apaga, eu caio! Com a rede deve ser mais fácil!',
  ] },
  { id: 'm-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'O sapo e a libélula moram no lago! Pule comigo! Tá, sem pular, que a libélula é medrosa!',
  ] },
  { id: 'm-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Você joga bolinha ou busca bolinha? Só existem dois tipos de gente!',
  ], choices: [
    op('Eu jogo!', 4, 'E EU BUSCO! A gente é uma dupla perfeita! Isto é o destino! Joga! JOGA!'),
    op('Eu busco!', 4, 'Então quem joga? O Tião joga! Uma vez ele jogou tão longe que caiu ontem!'),
  ] },
  { id: 'm-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'O prefeito me deu multa por excesso de velocidade! Eu corri pra pagar e levei outra!',
  ] },
  { id: 'm-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Enterrei um tesouro pra você! Só não lembro onde! Cave por aí com a pá! Uma hora acha! Ou não!',
  ] },
  { id: 'm-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Sabe quando eu fico parada? Nunca! Mas do seu lado eu fico um pouquinho. Olha. Um... dois... DEU!',
  ] },
  { id: 'm-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Você é a minha pessoa preferida de duas pernas! E a Pipoca! E o Nino! Mas VOCÊ!',
  ], choices: [
    op('Você também, Mel!', 5, 'AAAH! Volta da vitória! Já volto! VOLTEI! Foi a melhor volta de todas!'),
    op('E de quatro pernas?', 4, 'De quatro é a mesa do Tião! Ela nunca se mexe e sempre tem comida!'),
  ] },
  { id: 'm-bichos', tipo: 'stat', stat: 'bichos', min: 3, lines: [
    'Você pegou {n} bichos! Eu peguei zero! Mas assustei uns duzentos! Somos uma equipe!',
  ] },
  { id: 'm-terraUp', tipo: 'stat', stat: 'terraUp', min: 4, lines: [
    'Você fez mais chão! MAIS CHÃO! Sabe o que é isso? PISTA! Obrigada, obrigada, obrigada!',
  ] },
  { id: 'm-meta1', tipo: 'meta', lines: ['Farejei uma missão! Tem cheirinho de aventura! E um pouco de queijo!'] },
  { id: 'm-meta2', tipo: 'meta', lines: ['Rápido, rápido, uma ideia, antes que eu veja um passarinho!'] },
];

// Exportado para os testes conferirem tamanho, ids e quantidade.
export const CONVERSAS = {
  coelho: PIPOCA, raposa: TOBIAS, capivara: BARNABE, gato: NINO, coruja: OLIVIA,
  ovelha: FLORA, porco: CHICO, urso: TIAO, cachorra: MEL,
};

const PESO = { hora: 2, amizade: 2, stat: 2, meta: 2, ja: 3, primeira: 1 };
const MEMORIA = 4; // quantas conversas recentes evitar
const recentes = {}; // npcId -> últimos ids (só nesta sessão)

const num = (v, padrao = 0) => (Number.isFinite(v) ? v : padrao);

function periodo(hour, night) {
  if (!Number.isFinite(hour)) return night === true || night > 0.5 ? 'noite' : 'tarde';
  const h = ((hour % 24) + 24) % 24;
  return h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite';
}

// Quebra um texto longo em falas de até MAX caracteres, sem cortar palavras.
function quebrar(texto) {
  const falas = [];
  let atual = '';
  for (const p of texto.trim().split(/\s+/)) {
    if (atual && atual.length + 1 + p.length > MAX) { falas.push(atual); atual = p; }
    else atual = atual ? `${atual} ${p}` : p;
  }
  if (atual) falas.push(atual);
  return falas;
}

function serve(e, c) {
  if (c.firstEver) return e.tipo === 'primeira';
  if (e.tipo === 'primeira') return false;
  if (e.tipo === 'meta') return !!c.dica;
  if (e.tipo === 'stat') return num(c.stats[e.stat]) >= e.min;
  if (c.talkedToday) return e.tipo === 'ja';
  if (e.tipo === 'ja') return false;
  if (e.hora && e.hora !== c.periodo) return false;
  if (e.nivel !== undefined && e.nivel !== c.nivel) return false;
  return !e.dia || c.day >= e.dia;
}

function sortear(lista) {
  let r = Math.random() * lista.reduce((s, e) => s + PESO[e.tipo], 0);
  for (const e of lista) { r -= PESO[e.tipo]; if (r < 0) return e; }
  return lista[lista.length - 1];
}

export function getDialogue(npcId, info) {
  const falas = Object.hasOwn(CONVERSAS, npcId) ? CONVERSAS[npcId] : null;
  if (!falas) return { lines: ['...'] };

  const i = info || {};
  const amizade = num(i.friendship);
  const dica = i.goal?.dica;
  const c = {
    firstEver: !!i.firstEver,
    talkedToday: !!i.talkedToday,
    day: num(i.day, 1),
    stats: i.stats || {},
    dica: typeof dica === 'string' ? dica.trim() : '',
    periodo: periodo(i.hour, i.night),
    nivel: amizade >= 60 ? 2 : amizade >= 25 ? 1 : 0,
  };

  // Sempre sobra opção: cada grupo tem mais de uma conversa.
  const vistos = recentes[npcId] || (recentes[npcId] = []);
  const possiveis = falas.filter((e) => serve(e, c));
  let novas = possiveis.filter((e) => !vistos.includes(e.id));
  if (!novas.length) novas = possiveis.filter((e) => e.id !== vistos[vistos.length - 1]);
  const e = sortear(novas);
  vistos.push(e.id);
  if (vistos.length > MEMORIA) vistos.shift();

  const n = e.stat ? Math.floor(num(c.stats[e.stat])) : 0;
  const lines = e.lines.map((t) => t.replaceAll('{n}', n).replaceAll('{d}', c.day));
  if (e.tipo === 'meta') lines.push(...quebrar(c.dica).slice(0, 3 - lines.length));

  // Cópia, para ninguém alterar os dados originais.
  const out = { lines };
  if (e.choices) out.choices = e.choices.map((o) => ({ ...o, resposta: [...o.resposta] }));
  return out;
}
