// Conversas dos vizinhos. Para adicionar: copie uma entrada e mude o id.
// Campos: id, tipo, lines, choices?, e as condições abaixo (todas opcionais).
//   tipo: 'primeira' | 'hora' | 'amizade' | 'ja' (já conversou hoje) | 'stat' | 'meta' | 'tempo' | 'nova' (novidades da ilha)
//   hora: 'manha' | 'tarde' | 'noite'    nivel: 0 (0-24), 1 (25-59), 2 (60+)
//   stat + min: só aparece quando stats[stat] >= min    dia: dia mínimo
//   cita: vizinhos (id) e construções (tipo) de que a conversa fala. Na ilha com história, ela espera todos existirem.
//     'fountain' vale também para a praça; 'vila' = coisa que só existe na vila pronta. Citou alguém? Ponha aqui.
//   historia: true = só na ilha com história; a vila não sorteia
//   'tempo': estacao ('primavera' | 'verao' | 'outono' | 'inverno') e/ou cai ('chuva' | 'neve', enquanto está caindo)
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
  { id: 'p-tarde3', tipo: 'hora', hora: 'tarde', cita: ['raposa'], lines: [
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
  { id: 'p-a1-2', tipo: 'amizade', nivel: 1, cita: ['raposa'], lines: [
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

  { id: 'p-frutas', tipo: 'stat', stat: 'frutas', min: 3, cita: ['fountain'], lines: [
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

  { id: 'p-vila1', tipo: 'hora', hora: 'tarde', cita: ['ovelha', 'florist', 'vila'], lines: [
    'Fui na vila e a Flora espirrou TRÊS vezes em cima dos cravos! Eles acharam que era chuva!',
    'Ela vende semente rosa, branca e roxa! Eu queria morar naquela prateleira!',
  ] },
  { id: 'p-vila2', tipo: 'hora', hora: 'manha', cita: ['cachorra'], lines: [
    'A Mel já passou correndo por mim onze vezes! E eu estou parada! Ela diz que está ganhando!',
  ] },
  { id: 'p-vila3', tipo: 'amizade', nivel: 1, cita: ['coruja', 'pharmacy'], lines: [
    'Segredinho: a Dra. Olívia vende adubo! A planta cresce na hora! Na HORA! Eu chorei!',
  ] },
  { id: 'p-vila4', tipo: 'amizade', nivel: 2, cita: ['capivara'], lines: [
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

  { id: 'p-primavera1', tipo: 'tempo', estacao: 'primavera', lines: ['É PRIMAVERA! As flores acordaram todas juntas e nenhuma quer esperar a vez de falar!'] },
  { id: 'p-primavera2', tipo: 'tempo', estacao: 'primavera', lines: ['Hoje nasceram trezentos brotos! Batizei todos de Gertrudes! Assim, quando eu chamo, vem todo mundo!'] },
  { id: 'p-verao1', tipo: 'tempo', estacao: 'verao', lines: ['No verão a terra bebe água fazendo glub! Encosta a orelha! Escutou? GLUB!'] },
  { id: 'p-verao2', tipo: 'tempo', estacao: 'verao', lines: ['Está tão quente que o regador suou! Ah, não, era água mesmo! Regador é assim!'] },
  { id: 'p-outono1', tipo: 'tempo', estacao: 'outono', lines: ['As folhas estão caindo! Já salvei quarenta! Elas não queriam ser salvas, queriam é brincar!'] },
  { id: 'p-outono2', tipo: 'tempo', estacao: 'outono', lines: ['Fiz um monte de folhas e pulei dentro! Fiz outro e pulei de novo! É o dia mais produtivo do ano!'] },
  { id: 'p-inverno1', tipo: 'tempo', estacao: 'inverno', lines: ['As plantas estão de cobertor branco! Eu dou boa-noite pra cada uma. Leva o dia inteirinho!'] },
  { id: 'p-inverno2', tipo: 'tempo', estacao: 'inverno', lines: ['Meu nariz ficou da cor de um tomate! Se alguém tentar me colher, você me defende?'] },
  { id: 'p-chuva', tipo: 'tempo', cai: 'chuva', lines: ['CHUVA! Ela rega tudo sozinha! Hoje o regador está de folga e eu estou de pulinho em poça!'] },
  { id: 'p-neve', tipo: 'tempo', cai: 'neve', lines: ['Peguei um floco de neve! Era lindo! Sumiu! Peguei outro! Sumiu! Eles são muito tímidos!'] },
  { id: 'p-nova1', tipo: 'nova', lines: ['Você viu a enxada? Terra arada é colchão de semente! A planta deita, sonha e acorda enorme!'] },
  { id: 'p-nova2', tipo: 'nova', lines: ['Sacudi uma árvore e caiu uma mudinha! Uma árvore BEBÊ! Chorei, reguei, chorei em cima e serviu de rega!'] },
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
  { id: 't-manha2', tipo: 'hora', hora: 'manha', cita: ['coelho'], lines: [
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
  { id: 't-a1-3', tipo: 'amizade', nivel: 1, cita: ['coelho'], lines: [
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
  { id: 't-conversas', tipo: 'stat', stat: 'conversas', min: 10, cita: ['coelho'], lines: [
    'Você puxa bastante conversa nesta ilha. Com a Pipoca, imagino que baste dizer "oi".',
  ] },

  { id: 't-vila1', tipo: 'hora', hora: 'manha', cita: ['gato', 'stall_fish'], lines: [
    'O Nino passa o dia contando do mar, lá na barraca. Eu passo o dia olhando. Só um de nós fede a sardinha.',
  ] },
  { id: 't-vila2', tipo: 'hora', hora: 'tarde', cita: ['vila'], lines: [
    'Fui à vila hoje. Tem bancos. Recomendo os bancos.',
  ] },
  { id: 't-vila3', tipo: 'hora', hora: 'noite', lines: [
    'O peixe-lua só aparece depois que escurece. É dos meus. Leve a vara e pouca pressa.',
  ] },
  { id: 't-vila4', tipo: 'amizade', nivel: 1, cita: ['cachorra'], lines: [
    'A Mel me chamou pra correr. Aceitei torcer. Torci deitado. Ela disse que ajudou.',
  ] },
  { id: 't-vila5', tipo: 'amizade', nivel: 2, cita: ['capivara'], lines: [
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

  { id: 't-primavera1', tipo: 'tempo', estacao: 'primavera', lines: ['Primavera. Tudo nasce, tudo cresce, tudo conversa. Vou esperar passar, deitado na grama.'] },
  { id: 't-primavera2', tipo: 'tempo', estacao: 'primavera', lines: ['Uma flor nasceu do lado do meu rosto enquanto eu dormia. Deixei. Ela chegou com educação.'] },
  { id: 't-verao1', tipo: 'tempo', estacao: 'verao', lines: ['No verão o mar fica da temperatura certa para alguém entrar. Alguém. Eu olho.'] },
  { id: 't-verao2', tipo: 'tempo', estacao: 'verao', lines: ['Calor. O melhor jeito de enfrentar é não enfrentar.'] },
  { id: 't-outono1', tipo: 'tempo', estacao: 'outono', lines: ['As folhas caem sem pressa nenhuma. Finalmente, árvores que me entendem.'] },
  { id: 't-outono2', tipo: 'tempo', estacao: 'outono', lines: ['Uma folha pousou em mim. Depois outra. Se você não me achar amanhã, estou embaixo.'] },
  { id: 't-inverno1', tipo: 'tempo', estacao: 'inverno', lines: ['No inverno todo mundo se enrola num cobertor. Eu já nasci com o meu rabo. Planejamento.'] },
  { id: 't-inverno2', tipo: 'tempo', estacao: 'inverno', lines: ['O mar não congela. Tentei fazer o mesmo. Congelei um pouco.'] },
  { id: 't-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Chuva. É o mar vindo me visitar para eu não ter que me levantar. Atencioso.'] },
  { id: 't-neve', tipo: 'tempo', cai: 'neve', lines: ['A neve cai e não faz barulho. É a visita mais bem-educada que já recebi.'] },
  { id: 't-nova1', tipo: 'nova', cita: ['celeiro', 'vila'], lines: ['Fui até a fazendinha. A ponte é comprida. Parei no meio para descansar. Recomendo o meio.'] },
  { id: 't-nova2', tipo: 'nova', cita: ['vila'], lines: ['Soube que dá para mudar a ilha inteira por aquela plaquinha. Se mexer no mar, me avise. Eu mudo de lado.'] },
];

// Prefeito Barnabé: tudo vira discurso, decreto ou inauguração; perde os papéis e tem bom coração.
const BARNABE = [
  { id: 'b-oi1', tipo: 'primeira', cita: ['townhall'], lines: [
    'Cidadania nova! Que honra! Prefeito Barnabé, eleito por três votos, um deles meu.',
    'Na prefeitura fica o álbum da ilha: cada peixe e cada bicho que você pegar ganha um lugar nele.',
    'E quem enche o álbum recebe prêmio. Está no decreto. Que eu perdi. Mas está.',
  ] },
  { id: 'b-oi2', tipo: 'primeira', cita: ['townhall', 'fountain', 'vila'], lines: [
    'Em nome da vila, do chafariz e deste humilde chapéu: boas-vindas! Sou o Prefeito Barnabé.',
    'Traga bichos e peixes para o álbum da prefeitura. Dou prêmios e, se deixarem, um discurso.',
  ] },
  { id: 'b-ja1', tipo: 'ja', lines: ['Segunda audiência do dia! Isso já conta como reunião. Alguém traga o suco!'] },
  { id: 'b-ja2', tipo: 'ja', lines: ['Declaro reaberta a nossa conversa! E declaro que esqueci o assunto.'] },
  { id: 'b-ja3', tipo: 'ja', lines: ['Você viu um papel dobrado? Era a lista das coisas que eu perdi.'] },
  { id: 'b-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia! Acabo de inaugurar a manhã. Cortei a fita e tudo. A fita era meu cadarço.',
  ] },
  { id: 'b-manha2', tipo: 'hora', hora: 'manha', cita: ['vila'], lines: [
    'As lojas daqui não fecham nunca! Decreto meu. Quer dizer, eu perdi o papel que dizia a hora de fechar.',
  ] },
  { id: 'b-tarde1', tipo: 'hora', hora: 'tarde', cita: ['fountain'], lines: [
    'Fiscalizei o chafariz pela janela. Continua molhado. Excelente gestão da água.',
  ] },
  { id: 'b-tarde2', tipo: 'hora', hora: 'tarde', cita: ['raposa', 'urso', 'fountain', 'vila'], lines: [
    'Preciso batizar a próxima obra da vila. Aconselhe seu prefeito!',
  ], choices: [
    op('Praça do Cochilo.', 4, 'O Tobias vai chorar de emoção! Se acordar para a cerimônia.'),
    op('Rua do Sanduíche.', 3, 'O Tião merece! E eu mereço o sanduíche da inauguração. Aprovado!'),
  ] },
  { id: 'b-noite1', tipo: 'hora', hora: 'noite', cita: ['vila'], lines: [
    'Os postes acenderam! Daqui da mesa eu bato palmas. Alguém tem que prestigiar o serviço público.',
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
  { id: 'b-a0-2', tipo: 'amizade', nivel: 0, cita: ['cachorra'], lines: [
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
  { id: 'b-a2-1', tipo: 'amizade', nivel: 2, cita: ['fountain'], lines: [
    'Vou contar uma coisa sem microfone. Antes de você, eu discursava para o chafariz.',
    'Ele é bom ouvinte. Mas você aplaude melhor.',
  ] },
  { id: 'b-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Fica decretado: hoje é o Dia da Nossa Amizade! Feriado! Ninguém trabalha! Ah, já é o quinto este mês.',
  ] },
  { id: 'b-bichos', tipo: 'stat', stat: 'bichos', min: 3, lines: [
    '{n} bichos coletados! Vou criar o Ministério da Rede e nomear você, com direito a crachá de papel!',
  ] },
  { id: 'b-peixes', tipo: 'stat', stat: 'peixes', min: 3, cita: ['townhall'], lines: [
    '{n} peixes! Passe na prefeitura e confira o álbum, pode ter prêmio esperando por você.',
  ] },
  { id: 'b-meta1', tipo: 'meta', lines: ['Ordem do dia, item único, lido com voz solene:'] },
  { id: 'b-meta2', tipo: 'meta', lines: ['Achei um papel no chapéu! Não é o que eu perdi, mas serve para você:'] },

  { id: 'b-primavera', tipo: 'tempo', estacao: 'primavera', lines: ['Declaro inaugurada a primavera! As flores vieram sem convite. Aprovei assim mesmo.'] },
  { id: 'b-verao', tipo: 'tempo', estacao: 'verao', lines: ['Decretei que o sol pare às três. Ele não assinou. Vamos ter que negociar com sombra e suco.'] },
  { id: 'b-outono', tipo: 'tempo', estacao: 'outono', lines: ['As folhas do outono e as da minha mesa se misturaram. Assinei três folhas de árvore. Têm validade.'] },
  { id: 'b-inverno', tipo: 'tempo', estacao: 'inverno', cita: ['fountain', 'vila'], lines: ['Mandei tricotar um cachecol para o chafariz. Ele merece. Serve à vila de peito aberto.'] },
  { id: 'b-chuva', tipo: 'tempo', cai: 'chuva', lines: ['A chuva rega a ilha inteira de graça! Vou dar a ela uma medalha. Só preciso saber onde pendurar.'] },
  { id: 'b-neve', tipo: 'tempo', cai: 'neve', lines: ['Um boneco de neve pediu para falar comigo. Conversa curta, ideias frescas. Teria o meu voto!'] },
  { id: 'b-nova1', tipo: 'nova', cita: ['house', 'vila'], lines: ['A placa ao lado da sua casa muda a ilha inteira de lugar! Casas, pontes, tudo! Menos o meu chapéu.'] },
  { id: 'b-nova2', tipo: 'nova', cita: ['celeiro'], lines: ['Temos uma fazendinha! Visitei a vaca em caráter oficial. Ela disse "mu". Foi o melhor discurso do dia.'] },
  { id: 'b-ilha1', tipo: 'nova', historia: true, lines: ['Recomeçar dá trabalho, mas tem uma vantagem: ninguém pode dizer que sempre foi assim!'] },
  { id: 'b-ilha2', tipo: 'nova', historia: true, lines: ['Criei o Ministério das Coisas que Boiaram. Até agora, duas botas e uma sopeira. Excelente equipe.'] },
  { id: 'b-ilha3', tipo: 'nova', historia: true, lines: ['Ontem conferi a lista de cidadãos. Lida em voz alta, com pausa dramática, ela já dura quase um minuto!'] },
  { id: 'b-ilha4', tipo: 'nova', historia: true, lines: ['Meu avô dizia: cidade boa é aquela em que dá para pedir açúcar. Hoje eu pedi. A mim mesmo. Neguei.'] },
];

// Nino: história de pescador, os peixes crescem a cada frase; cochicha para não espantar a pesca.
const NINO = [
  { id: 'n-oi1', tipo: 'primeira', cita: ['townhall'], lines: [
    'Psiu, fala baixo! Tem um peixe do tamanho da prefeitura no mar. Nino, o maior pescador daqui.',
    'Pegue a vara na aba de ferramentas, vire pra água e use. Aí espere a boia AFUNDAR.',
    'Tremidinha não vale! Tremidinha é peixe fofocando. Afundou, puxou!',
  ] },
  { id: 'n-oi2', tipo: 'primeira', lines: [
    'Opa! Nino, pescador. Já peguei um peixe tão grande que a foto dele pesava dois quilos.',
    'Quer aprender? Vara na mão, de frente pra água. Só puxe quando a boia sumir. Paciência e bigode!',
  ] },
  { id: 'n-ja1', tipo: 'ja', lines: ['Voltou! Eu estava lembrando de um peixe deste tamanho. Não, maior. Abre mais os braços.'] },
  { id: 'n-ja2', tipo: 'ja', lines: ['Você perdeu! Uma baleia veio pedir autógrafo. Agorinha. Ninguém viu, que pena.'] },
  { id: 'n-ja3', tipo: 'ja', lines: ['Shhh... Estou negociando com um polvo. Ele tem oito contrapropostas.'] },
  { id: 'n-manha1', tipo: 'hora', hora: 'manha', lines: [
    'De manhãzinha o peixe-palhaço aparece no mar. Ele me contou uma piada. Fiquei boiando.',
  ] },
  { id: 'n-manha2', tipo: 'hora', hora: 'manha', cita: ['stall_fish'], lines: [
    'A barraca não fecha, então eu cochilo em pé. Uma vez acordei tão cedo que ainda era ontem.',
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
  { id: 'n-a0-1', tipo: 'amizade', nivel: 0, cita: ['stall_fish'], lines: [
    'Isca ajuda muito: o peixe morde mais rápido e vem coisa melhor. Vendo aqui na barraca.',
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
  { id: 'n-a1-2', tipo: 'amizade', nivel: 1, cita: ['coruja', 'pharmacy'], lines: [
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

  { id: 'n-primavera', tipo: 'tempo', estacao: 'primavera', lines: ['Na primavera os peixes ficam bobos de amor. Vi dois trocando bolhinhas. Eram do tamanho de um sofá!'] },
  { id: 'n-verao', tipo: 'tempo', estacao: 'verao', lines: ['Num verão fez tanto calor que o mar ferveu e eu pesquei a sopa pronta. Já com colher!'] },
  { id: 'n-outono', tipo: 'tempo', estacao: 'outono', lines: ['No outono o vento leva as histórias embora. Por isso eu conto as minhas maiores, que é pra pesar.'] },
  { id: 'n-inverno', tipo: 'tempo', estacao: 'inverno', lines: ['Está frio, mas peixe não liga. Peixe já nasce molhado. Pense nisso. Eu pensei a manhã toda.'] },
  { id: 'n-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Com chuva, o mar fica maior. Logo, os peixes também. É matemática de pescador!'] },
  { id: 'n-neve', tipo: 'tempo', cai: 'neve', cita: ['pinguim'], lines: ['Uma vez nevou tanto que eu pesquei um pinguim. Era o Picolé. Ele só queria saber as horas.'] },
  { id: 'n-nova1', tipo: 'nova', cita: ['vila'], lines: ['Aquela ponte comprida? Fui eu que pedi. Pra caber o meu peixe deitado. Quase coube.'] },
  { id: 'n-nova2', tipo: 'nova', cita: ['celeiro'], lines: ['O boi da fazendinha é forte, viu? Mas peixe puxa mais. Um me puxou até a semana passada!'] },
  { id: 'n-ilha1', tipo: 'nova', historia: true, lines: ['Quando eu cheguei, a ilha era deste tamaninho. Fui eu que puxei o resto com o anzol. Pode perguntar!'] },
  { id: 'n-ilha2', tipo: 'nova', historia: true, lines: ['Uma onda me deu bom-dia e molhou meu sapato. Peixe grande manda recado assim mesmo.'] },
  { id: 'n-ilha3', tipo: 'nova', historia: true, lines: ['Minha rede tem um buraco só. É por ele que saem os peixes que eu conto.'] },
];

// Dra. Olívia: exata, conta tudo em números, receita soluções para qualquer coisa; ganha vida à noite.
const OLIVIA = [
  { id: 'o-oi1', tipo: 'primeira', cita: ['pharmacy'], lines: [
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
  { id: 'o-manha1', tipo: 'hora', hora: 'manha', cita: ['pharmacy'], lines: [
    'Bom dia. Corujas dormem de dia. Eu atendo de dia. A conta não fecha, mas a farmacinha também não.',
  ] },
  { id: 'o-manha2', tipo: 'hora', hora: 'manha', lines: [
    'Estou com um olho aberto e outro em horário de almoço. Fale com o da esquerda, por favor.',
  ] },
  { id: 'o-tarde1', tipo: 'hora', hora: 'tarde', cita: ['capivara'], lines: [
    'O Barnabé veio com dor de discurso. Receitei silêncio de oito em oito horas. Não tomou nenhuma dose.',
  ] },
  { id: 'o-tarde2', tipo: 'hora', hora: 'tarde', cita: ['raposa'], lines: [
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
  { id: 'o-a0-1', tipo: 'amizade', nivel: 0, cita: ['urso'], lines: [
    'O adubo funciona na hora: fique de frente para a planta e use. Não funciona em vizinhos. O Tião tentou.',
  ] },
  { id: 'o-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Preciso de alguém para provar o xarope novo. Sabor: berinjela com esperança.',
  ], choices: [
    op('Eu provo!', 4, 'Bravura registrada! Efeito colateral: careta. Passa em sete segundos.'),
    op('Hoje, não.', 2, 'Resposta sensata. Prova de que a sua cabeça vai muito bem.'),
  ] },
  { id: 'o-a1-1', tipo: 'amizade', nivel: 1, cita: ['porco'], lines: [
    'Estudei seus hábitos. Conclusão: você deveria comer mais frutas. O Chico me pagou zero para dizer isso.',
  ] },
  { id: 'o-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Sabe girar a cabeça para trás? Não? Pena. É ótimo para ver quem vem buscar xarope sem pagar.',
  ] },
  { id: 'o-a2-1', tipo: 'amizade', nivel: 2, cita: ['townhall'], lines: [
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

  { id: 'o-primavera', tipo: 'tempo', estacao: 'primavera', cita: ['ovelha'], lines: ['Primavera: 43 espirros por hora, quase todos da Flora. Reforcei o estoque de lencinhos.'] },
  { id: 'o-verao', tipo: 'tempo', estacao: 'verao', lines: ['Receita de verão: sombra, água e chapéu. Repetir até o pôr do sol. Não precisa engolir o chapéu.'] },
  { id: 'o-outono', tipo: 'tempo', estacao: 'outono', lines: ['Contei as folhas que caíram hoje. 2.311. Uma voltou com o vento. Recontei. Continuo calma.'] },
  { id: 'o-inverno', tipo: 'tempo', estacao: 'inverno', lines: ['Temperatura baixa. Prescrevo sopa, meia grossa e um abraço de doze segundos. Nem onze, nem treze.'] },
  { id: 'o-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Está chovendo. Diagnóstico das plantas: nenhuma precisa do regador hoje. Alta geral.'] },
  { id: 'o-neve', tipo: 'tempo', cai: 'neve', lines: ['Examinei um floco de neve: seis pontas, pulso fraco, derreteu na consulta. Não foi culpa minha.'] },
  { id: 'o-nova1', tipo: 'nova', lines: ['Observação clínica: na terra arada a planta cresce mais depressa. Use a enxada e a ciência agradece.'] },
  { id: 'o-nova2', tipo: 'nova', cita: ['celeiro'], lines: ['Fiz check-up nas galinhas da fazendinha. Três galinhas, três opiniões. Todas saudáveis e contrariadas.'] },
  { id: 'o-ilha1', tipo: 'nova', historia: true, lines: ['Examinei a ilha: cresce a olhos vistos, respira bem e tem ótima cor. Alta prevista para nunca.'] },
  { id: 'o-ilha2', tipo: 'nova', historia: true, lines: ['Efeito colateral de morar numa ilha pequena: 100% das pessoas sabem o que eu almocei.'] },
  { id: 'o-ilha3', tipo: 'nova', historia: true, lines: ['Martelo faz bem à saúde. Três batidas ao dia, longe do dedo. Longe do dedo é a parte importante.'] },
];

// Flora: florista sonhadora que tem alergia a pólen; fala por imagens e espirra no meio do romance.
const FLORA = [
  { id: 'f-oi1', tipo: 'primeira', cita: ['florist'], lines: [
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
  { id: 'f-a0-2', tipo: 'amizade', nivel: 0, cita: ['coelho'], lines: [
    'Você conversa com as flores ou só olha com carinho?',
  ], choices: [
    op('Converso, claro.', 4, 'Eu sabia! A Pipoca grita com elas. Você deve ser do tipo que sussurra.'),
    op('Só olho.', 3, 'Olhar também é regar um pouquinho. Só que não molha. Regue também, por favor.'),
  ] },
  { id: 'f-a1-1', tipo: 'amizade', nivel: 1, cita: ['coruja'], lines: [
    'A Dra. Olívia quis curar minha alergia. Eu disse não. E se eu parasse de me emocionar junto?',
  ] },
  { id: 'f-a1-2', tipo: 'amizade', nivel: 1, cita: ['house'], lines: [
    'Experimente pôr vasos na entrada de casa. Uma porta com flor já diz "pode entrar" sozinha.',
  ] },
  { id: 'f-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Terminei o poema! É sobre você. Desisti do crisântemo. Rimei você com... com... ATCHIM!',
    'Bem, agora rima com isso.',
  ] },
  { id: 'f-a2-2', tipo: 'amizade', nivel: 2, cita: ['vila'], lines: [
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

  { id: 'f-primavera', tipo: 'tempo', estacao: 'primavera', lines: ['A primavera abriu a janela e entrou cantando. Eu cantei junto. Em lá, em si, em... ATCHIM! ...menor.'] },
  { id: 'f-verao', tipo: 'tempo', estacao: 'verao', lines: ['No verão até as sombras têm cor. Guardei uma, azulzinha, para usar em agosto.'] },
  { id: 'f-outono', tipo: 'tempo', estacao: 'outono', lines: ['As árvores estão tirando as folhas para dançar melhor com o vento. Ninguém dança mal no outono.'] },
  { id: 'f-inverno', tipo: 'tempo', estacao: 'inverno', lines: ['No inverno não há pólen no ar. Fico tão bem que sinto falta de espirrar. Que coisa... que cois... não veio.'] },
  { id: 'f-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Cada pingo é uma cartinha para uma raiz. Hoje o céu escreveu muito. Que letra bonita a dele.'] },
  { id: 'f-neve', tipo: 'tempo', cai: 'neve', lines: ['A neve é uma flor que cai já sem perfume, para não me fazer mal. Tão gentil...'] },
  { id: 'f-nova1', tipo: 'nova', lines: ['Sacudi de leve uma flor aberta e ela me deu a sementinha dela. Como quem conta um segredo.'] },
  { id: 'f-nova2', tipo: 'nova', cita: ['celeiro'], lines: ['Os porquinhos da fazendinha rolam na lama e saem felizes. A felicidade tem cor de lama. Anotei.'] },
  { id: 'f-ilha1', tipo: 'nova', historia: true, lines: ['Toda ilha é uma semente que o mar... que o mar... ATCHIM! Que o mar rega, era isso.'] },
  { id: 'f-ilha2', tipo: 'nova', historia: true, lines: ['Nasceu uma florzinha no meio do mato, sem ninguém pedir. Acho que ela ouviu falar da gente.'] },
];

// Chico: feirante de pregão, rima quando pode, trocadilho de fruta quando não deve.
const CHICO = [
  { id: 'c-oi1', tipo: 'primeira', cita: ['grocer'], lines: [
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
  { id: 'c-manha2', tipo: 'hora', hora: 'manha', cita: ['cachorra', 'grocer'], lines: [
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
  { id: 'c-noite1', tipo: 'hora', hora: 'noite', cita: ['grocer'], lines: [
    'De noite a banca segue aberta, a garganta é que fecha. Só falo baixinho: olha o melão... olha o colchão...',
  ] },
  { id: 'c-noite2', tipo: 'hora', hora: 'noite', lines: [
    'De noite eu conto frutinhas pra dormir. Chego em doze e levanto pra comer. É um ciclo.',
  ] },
  { id: 'c-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Dica de graça, que hoje é promoção: sacuda as árvores todo dia! Eu finjo que não é concorrência.',
  ] },
  { id: 'c-a0-2', tipo: 'amizade', nivel: 0, cita: ['coruja'], lines: [
    'Pergunta que separa famílias: melancia com ou sem semente?',
  ], choices: [
    op('Com semente!', 4, 'Isso! Senão ninguém disputa quem cospe mais longe! O recorde é da Dra. Olívia, acredita?'),
    op('Sem semente.', 3, 'Gente prática! Menos semente, mais dente! Opa, rimou!'),
  ] },
  { id: 'c-a1-1', tipo: 'amizade', nivel: 1, cita: ['urso'], lines: [
    'O Tião compra minhas frutas pro suco dele. A gente briga pelo preço e almoça junto depois.',
  ] },
  { id: 'c-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Me chamaram de barulhento. EU? Só porque o eco da ilha pediu demissão?',
  ] },
  { id: 'c-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Guardei o morango mais bonito pra você. Aí vi que ele estava muito bonito. Aí... desculpa. Estava ótimo.',
  ] },
  { id: 'c-a2-2', tipo: 'amizade', nivel: 2, cita: ['cachorra', 'grocer'], lines: [
    'Falando sério, sem rima: você é da família da banca. Pode até arrumar a pirâmide.',
  ], choices: [
    op('A de laranja?', 5, 'A de laranja! A sagrada! Se cair, a gente culpa a Mel. Combinado?'),
    op('Você, sem rima?', 4, 'Não aguentei nem um minuto! Sua amizade é um docinho, melhor que pudinzinho!'),
  ] },
  { id: 'c-frutas', tipo: 'stat', stat: 'frutas', min: 5, cita: ['grocer'], lines: [
    '{n} frutas colhidas! Desse jeito você abre uma banca do lado da minha. Do lado não! Mais pra lá!',
  ] },
  { id: 'c-presentes', tipo: 'stat', stat: 'presentes', min: 3, lines: [
    'Já deu {n} presentes! Coração desse tamanho nem cabe na minha balança!',
  ] },
  { id: 'c-meta1', tipo: 'meta', lines: ['Olha a dica, fresquinha, colhida de manhãzinha!'] },
  { id: 'c-meta2', tipo: 'meta', lines: ['Leve um conselho e pague zero! Só hoje, porque eu quero!'] },

  { id: 'c-primavera', tipo: 'tempo', estacao: 'primavera', lines: ['Olha a primavera, quem me dera! Tudo em flor, tudo em cor, e fruta logo, sim senhor!'] },
  { id: 'c-verao', tipo: 'tempo', estacao: 'verao', lines: ['Calorão, melancião! Fruta gelada é ventilador de barriga, freguesia!'] },
  { id: 'c-outono', tipo: 'tempo', estacao: 'outono', lines: ['No outono a folha cai, a pera fica e o Chico estica! O pregão, digo. Estica o pregão!'] },
  { id: 'c-inverno', tipo: 'tempo', estacao: 'inverno', lines: ['Que friozinho, meu docinho! Digo, freguesia! Fruta no inverno já vem na geladeira!'] },
  { id: 'c-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Choveu, encheu, a horta agradeceu! Eu vendo guarda-chuva. Tá, é uma folha de bananeira.'] },
  { id: 'c-neve', tipo: 'tempo', cai: 'neve', lines: ['Neve! Pus groselha em cima e já inventei a raspadinha da ilha! Rapidinha e baratinha!'] },
  { id: 'c-nova1', tipo: 'nova', lines: ['Sacudiu a árvore e caiu mudinha? Planta, minha gente! Muda na mão, pomar no coração!'] },
  { id: 'c-nova2', tipo: 'nova', cita: ['celeiro'], lines: ['Vieram me dizer que tem dois porquinhos na fazendinha. Meus priminhos! São a minha cara, só que sem avental.'] },
  { id: 'c-ilha1', tipo: 'nova', historia: true, lines: ['Ilha crescendo, freguesia aparecendo! E eu aqui, cabendo! Quer dizer... quase cabendo!'] },
  { id: 'c-ilha2', tipo: 'nova', historia: true, lines: ['Troquei uma piada por um conselho e um conselho por uma soneca. Foi o melhor negócio da semana!'] },
];

// Tião: urso enorme e tímido, fala manso, demonstra carinho com comida, pede desculpa a tudo.
const TIAO = [
  { id: 'u-oi1', tipo: 'primeira', lines: [
    'Ah... oi. Desculpa o tamanho. Eu sou o Tião. Faço lanche. Você... já comeu hoje?',
    'Comer dá ânimo pra correr mais. E, se for junto com alguém, dá ânimo no resto também.',
  ] },
  { id: 'u-oi2', tipo: 'primeira', cita: ['stall_food'], lines: [
    'Oi. Eu ensaiei essa parte. "Boas-vindas, pessoa nova." Pronto. Sou o Tião, da barraca de lanches.',
    'Se um vizinho estiver tristinho, leve um lanche de presente. Comigo sempre funciona.',
  ] },
  { id: 'u-ja1', tipo: 'ja', lines: ['Você voltou... Que bom. Eu cortei o pão em formato de coração. Sem querer. Quase sem querer.'] },
  { id: 'u-ja2', tipo: 'ja', lines: ['Oi de novo. Eu não sabia se dava tchau antes, então fiquei acenando até agora.'] },
  { id: 'u-ja3', tipo: 'ja', lines: ['Desculpa, estava conversando com a massa. Ela cresce melhor com elogio.'] },
  { id: 'u-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia... Cochilei em pé e o cheiro de pão me acordou. Fui eu que fiz o pão. Então eu me acordei.',
  ] },
  { id: 'u-manha2', tipo: 'hora', hora: 'manha', cita: ['gato'], lines: [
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
  { id: 'u-a1-1', tipo: 'amizade', nivel: 1, cita: ['house'], lines: [
    'Adoro ver o que mudam dentro de casa. Lá na sua tem um botão de editar, né? Ponha a mesa perto da luz.',
  ] },
  { id: 'u-a1-2', tipo: 'amizade', nivel: 1, cita: ['stall_food'], lines: [
    'Um caracol veio comprar um lanche. Levou o dia todo pra chegar ao balcão. Eu esperei. Foi lindo.',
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

  { id: 'u-primavera', tipo: 'tempo', estacao: 'primavera', lines: ['As abelhas voltaram... Uma me deu bom-dia. Acho que era bom-dia. Eu dei um golinho de mel.'] },
  { id: 'u-verao', tipo: 'tempo', estacao: 'verao', lines: ['Está calor, né? Fiz suco. Pus três pedrinhas de gelo pra você. Quatro. Fiquei preocupado.'] },
  { id: 'u-outono', tipo: 'tempo', estacao: 'outono', lines: ['No outono dá vontade de sopa. E de cochilar. Urso é assim, desculpa. Quer a sopa?'] },
  { id: 'u-inverno', tipo: 'tempo', estacao: 'inverno', lines: ['Urso devia dormir o inverno todo. Mas aí quem faria o chocolate quente de vocês?'] },
  { id: 'u-chuva', tipo: 'tempo', cai: 'chuva', cita: ['stall_food'], lines: ['Quando chove, eu deixo caber mais gente debaixo do toldo. Pode ficar. Eu encolho.'] },
  { id: 'u-neve', tipo: 'tempo', cai: 'neve', lines: ['Caiu neve no pão e ele ficou de chapeuzinho. Não tive coragem de vender.'] },
  { id: 'u-nova1', tipo: 'nova', cita: ['celeiro'], lines: ['A vaca da fazendinha gosta de carinho atrás da orelha. Perguntei antes. Ela deixou. Quase chorei.'] },
  { id: 'u-nova2', tipo: 'nova', cita: ['stall_food', 'vila'], lines: ['Dizem que uma plaquinha muda tudo de lugar na ilha. Se mudar a barraca, eu vou junto, tá? Eu moro nela.'] },
  { id: 'u-ilha1', tipo: 'nova', historia: true, lines: ['Quando chega gente nova eu fico nervoso. Aí lembro que eu também cheguei, e me dou um bolinho.'] },
  { id: 'u-ilha2', tipo: 'nova', historia: true, lines: ['Ouvi as marteladas... Fiz o pão no mesmo ritmo. Ficou meio quadrado, mas animado.'] },
  { id: 'u-ilha3', tipo: 'nova', historia: true, lines: ['Aprendi a acenar para todo mundo. Primeiro foi difícil. Hoje eu acenei até para uma cerca.'] },
];

// Mel: fala correndo, conta voltas, se distrai com qualquer coisa que se mexa.
const MEL = [
  { id: 'm-oi1', tipo: 'primeira', lines: [
    'OI! Eu sou a Mel! Você corre? Eu corro! Vamos correr? Espera, primeiro oi! Já falei oi? OI!',
    'Se cansar, coma uma fruta! Ou tome vitamina! Aí você corre quase igual a mim! QUASE!',
  ] },
  { id: 'm-oi2', tipo: 'primeira', cita: ['fountain'], lines: [
    'Cheiro novo! Cheiro novo! É você! Sou a Mel, dou cem voltas no chafariz por dia!',
    'Conheço todo bicho da ilha! Pra pegar um, use a rede e vá devagarinho. Eu não sei ir devagarinho!',
  ] },
  { id: 'm-ja1', tipo: 'ja', lines: ['Você! Você de novo! Dei nove voltas só esperando esta hora!'] },
  { id: 'm-ja2', tipo: 'ja', lines: ['O que eu ia dizer mesmo? Ah, é! Eu... OLHA, UM PASSARINHO!'] },
  { id: 'm-ja3', tipo: 'ja', lines: ['Aposta corrida até ali? Já fui e já voltei! Ganhei! Você foi muito bem também!'] },
  { id: 'm-manha1', tipo: 'hora', hora: 'manha', cita: ['vila'], lines: [
    'Já corri a praia, a vila, o bosque e a praia de novo porque esqueci que tinha corrido a praia!',
  ] },
  { id: 'm-manha2', tipo: 'hora', hora: 'manha', cita: ['fountain'], lines: [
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
  { id: 'm-noite1', tipo: 'hora', hora: 'noite', cita: ['raposa'], lines: [
    'À noite eu corro na ponta da pata pra não acordar ninguém! O Tobias acordou. Foi mal, Tobias!',
  ] },
  { id: 'm-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Vagalume! Vagalume! Ele acende, eu pulo! Ele apaga, eu caio! Com a rede deve ser mais fácil!',
  ] },
  { id: 'm-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'O sapo e a libélula moram no lago! Pule comigo! Tá, sem pular, que a libélula é medrosa!',
  ] },
  { id: 'm-a0-2', tipo: 'amizade', nivel: 0, cita: ['urso'], lines: [
    'Você joga bolinha ou busca bolinha? Só existem dois tipos de gente!',
  ], choices: [
    op('Eu jogo!', 4, 'E EU BUSCO! A gente é uma dupla perfeita! Isto é o destino! Joga! JOGA!'),
    op('Eu busco!', 4, 'Então quem joga? O Tião joga! Uma vez ele jogou tão longe que caiu ontem!'),
  ] },
  { id: 'm-a1-1', tipo: 'amizade', nivel: 1, cita: ['capivara'], lines: [
    'O prefeito me deu multa por excesso de velocidade! Eu corri pra pagar e levei outra!',
  ] },
  { id: 'm-a1-2', tipo: 'amizade', nivel: 1, lines: [
    'Enterrei um tesouro pra você! Só não lembro onde! Cave por aí com a pá! Uma hora acha! Ou não!',
  ] },
  { id: 'm-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Sabe quando eu fico parada? Nunca! Mas do seu lado eu fico um pouquinho. Olha. Um... dois... DEU!',
  ] },
  { id: 'm-a2-2', tipo: 'amizade', nivel: 2, cita: ['coelho', 'gato', 'urso'], lines: [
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

  { id: 'm-primavera1', tipo: 'tempo', estacao: 'primavera', lines: ['PRIMAVERA! Tem borboleta aqui! E ALI! E ali também! Eu não tenho pescoço pra tudo isso!'] },
  { id: 'm-primavera2', tipo: 'tempo', estacao: 'primavera', lines: ['Corri no meio das flores e agora eu sou perfumada! Cheira! Cheira! Tá, tem um pouco de cachorra junto!'] },
  { id: 'm-verao1', tipo: 'tempo', estacao: 'verao', lines: ['Está calor! Solução: correr pro mar! Entrei! Saí! Me sacudi! Você se molhou? DE NADA!'] },
  { id: 'm-verao2', tipo: 'tempo', estacao: 'verao', cita: ['fountain'], lines: ['No verão o dia dura mais! Isso dá umas dezoito voltas a mais no chafariz! Fiz a conta com as patas!'] },
  { id: 'm-outono1', tipo: 'tempo', estacao: 'outono', lines: ['MONTE DE FOLHAS! Pulei! Onde tem outro? Sou eu que faço os montes? Ninguém me contou!'] },
  { id: 'm-outono2', tipo: 'tempo', estacao: 'outono', lines: ['As folhas correm com o vento e eu corro com as folhas! Elas roubam na curva!'] },
  { id: 'm-inverno1', tipo: 'tempo', estacao: 'inverno', lines: ['Meu focinho solta fumacinha! Eu sou um trem! Piuí! Sai da frente que o trem não tem freio!'] },
  { id: 'm-inverno2', tipo: 'tempo', estacao: 'inverno', lines: ['No frio eu corro pra esquentar! Aí esquenta e eu corro pra esfriar! Não tem erro!'] },
  { id: 'm-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Poça! Poça! POÇA! Essa era funda! Vem, que molhar uma vez é igual a molhar dez!'] },
  { id: 'm-neve', tipo: 'tempo', cai: 'neve', lines: ['Corri atrás de mim mesma na neve! As pegadas eram minhas! Quase me peguei!'] },
  { id: 'm-nova1', tipo: 'nova', cita: ['celeiro'], lines: ['Na fazendinha tem galinha! Eu disse oi e elas correram! Finalmente alguém que brinca direito!'] },
  { id: 'm-nova2', tipo: 'nova', cita: ['esquilo'], lines: ['O Zeca carteiro corre QUASE igual a mim! A gente empatou! Duzentas vezes! Ele leva carta, eu levo graveto!'] },
  { id: 'm-ilha1', tipo: 'nova', historia: true, lines: ['A ilha tem cheiro de madeira nova! E de terra! E de VOCÊ! É o melhor cheiro de todos!'] },
  { id: 'm-ilha2', tipo: 'nova', historia: true, lines: ['Contei quantas pessoas moram aqui! Contei correndo, então algumas eu contei umas nove vezes!'] },
  { id: 'm-ilha3', tipo: 'nova', historia: true, lines: ['Tem um graveto ali! E outro! E OUTRO! Que lugar rico! Por que ninguém me avisou que a gente era rico?'] },
  { id: 'm-ilha4', tipo: 'nova', historia: true, lines: ['Corri de uma ponta à outra e a ilha acabou! Aí virei e ela começou de novo! Que ideia BOA!'] },
];

// Zeca: esquilo carteiro, fala em entregas e carimbos, sempre com pressa e sempre com tempo para mais uma ajuda.
const ZECA = [
  { id: 'z-oi1', tipo: 'primeira', lines: [
    'Entrega expressa: um bom-dia! Assina aqui. Brincadeira! Zeca, carteiro da ilha, sempre a caminho!',
    'Se quiser ir rápido, segure para correr. Se quiser ir mais rápido, coma uma fruta antes. Eu como nozes!',
  ] },
  { id: 'z-oi2', tipo: 'primeira', cita: ['vila'], lines: [
    'Endereço novo! Adoro endereço novo! Eu sou o Zeca. Levo carta, pacote e recado de boca.',
    'Bati na porta de todo mundo hoje. Quem tem loja atende sempre, de dia e de noite. Que gente boa!',
  ] },
  { id: 'z-ja1', tipo: 'ja', lines: ['Segunda entrega do dia para você: outro oi! Esse veio sem envelope!'] },
  { id: 'z-ja2', tipo: 'ja', lines: ['Não posso parar! Só um minutinho. Dois. Tá, três, mas eu falo pulando!'] },
  { id: 'z-ja3', tipo: 'ja', lines: ['Você viu uma carta com um selo de bolota? Está na minha cabeça? Está na minha cabeça. Obrigado!'] },
  { id: 'z-manha1', tipo: 'hora', hora: 'manha', cita: ['urso'], lines: [
    'Bom dia! Já entreguei nove cartas, duas revistas e um pão que o Tião mandou para mim mesmo!',
  ] },
  { id: 'z-manha2', tipo: 'hora', hora: 'manha', lines: [
    'De manhã eu separo as cartas por ordem de saudade. As mais urgentes vão primeiro.',
  ] },
  { id: 'z-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Depois do almoço eu entrego mais devagar. Ou seja: na velocidade normal dos outros.',
  ] },
  { id: 'z-tarde2', tipo: 'hora', hora: 'tarde', cita: ['fountain'], lines: [
    'Chegou uma carta sem nome! Só diz "para alguém muito legal". Entrego para quem?',
  ], choices: [
    op('Lê para todo mundo!', 5, 'Reunião na praça! Todo mundo vai se achar o alguém, e todo mundo vai ter razão!'),
    op('Acho que é para você.', 4, 'Para mim? Mas eu nunca recebo, eu só... Snif. Vou assinar o recibo tremendo.'),
  ] },
  { id: 'z-noite1', tipo: 'hora', hora: 'noite', lines: [
    'À noite eu entrego na ponta das patas e ponho as cartas debaixo da porta. Shhh, correio invisível!',
  ] },
  { id: 'z-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Os vagalumes me emprestam a luz para ler os endereços. Em troca, eu levo os recados deles. Só dizem "pisca".',
  ] },
  { id: 'z-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Ainda estou decorando onde você gosta de ficar. Carteiro bom entrega para a pessoa, não para a parede!',
  ] },
  { id: 'z-a0-2', tipo: 'amizade', nivel: 0, cita: ['vila'], lines: [
    'Teste de carteiro: a ponte está cheia e a carta é urgente. O que você faz?',
  ], choices: [
    op('Vou correndo pela beirada!', 4, 'Resposta de profissional! Rabo encolhido, passo miúdo e carta no dente!'),
    op('Espero com calma.', 3, 'Calma? Que ideia nova! Vou testar. Pronto, testei. Quase meio segundo!'),
  ] },
  { id: 'z-a1-1', tipo: 'amizade', nivel: 1, lines: [
    'Confesso: às vezes eu escondo uma noz na bolsa de um vizinho. Entrega surpresa. Eu esqueço de qual.',
  ] },
  { id: 'z-a1-2', tipo: 'amizade', nivel: 1, cita: ['tartaruga'], lines: [
    'A Dona Lentilha escreve cartas de dezoito páginas. Eu entrego em um minuto e ela conta em uma semana.',
  ] },
  { id: 'z-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Mudei a minha rota só para passar aqui. Dá mais volta. Digo para todo mundo que é por causa do vento.',
  ] },
  { id: 'z-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Escrevi uma carta para você! É a primeira vez que eu escrevo em vez de levar.',
  ], choices: [
    op('Lê para mim?', 5, '"Oi. Gosto de você. Tenho que correr. Volto já." Assinado: eu! Ficou longa?'),
    op('Vou guardar para sempre.', 5, 'Para sempre? Então o carimbo tem que ser o mais bonito. Vou usar o de estrelinha!'),
  ] },
  { id: 'z-conversas', tipo: 'stat', stat: 'conversas', min: 8, lines: [
    'Você já conversou {n} vezes por aí! Desse jeito os recados chegam antes de mim. Assim eu perco o emprego!',
  ] },
  { id: 'z-presentes', tipo: 'stat', stat: 'presentes', min: 2, lines: [
    'Você entregou {n} presentes com as próprias mãos! O correio aprova, carimba e bate palmas!',
  ] },
  { id: 'z-plantadas', tipo: 'stat', stat: 'plantadas', min: 4, lines: [
    '{n} plantas novas! Enterrar coisa e ela virar árvore... Então era ISSO que eu fazia com as nozes!',
  ] },
  { id: 'z-meta1', tipo: 'meta', lines: ['Recado urgente para você! Sem remetente, mas com carimbo:'] },
  { id: 'z-meta2', tipo: 'meta', lines: ['Telegrama! Leio eu mesmo, que é mais rápido:'] },
  { id: 'z-primavera1', tipo: 'tempo', estacao: 'primavera', lines: ['Na primavera todo mundo escreve cartinha! A minha bolsa está cheirando a flor. Espirrei em três selos!'] },
  { id: 'z-primavera2', tipo: 'tempo', estacao: 'primavera', lines: ['As abelhas também fazem entregas! Hoje cruzei com uma e a gente se cumprimentou, de carteiro para carteira.'] },
  { id: 'z-verao1', tipo: 'tempo', estacao: 'verao', lines: ['No verão eu entrego pela sombra: pulo de árvore em árvore. A carta chega fresquinha!'] },
  { id: 'z-verao2', tipo: 'tempo', estacao: 'verao', lines: ['Calor! Até os envelopes estão colando sozinhos! Economizei a língua a semana inteira!'] },
  { id: 'z-outono1', tipo: 'tempo', estacao: 'outono', lines: ['Outono é a minha estação! Folha voando, noz caindo, e eu sem saber qual das duas é o correio!'] },
  { id: 'z-outono2', tipo: 'tempo', estacao: 'outono', lines: ['Entreguei uma folha seca por engano. A pessoa adorou. Disse que a letra era linda!'] },
  { id: 'z-inverno1', tipo: 'tempo', estacao: 'inverno', lines: ['No inverno eu ponho o rabo por cima da cabeça. Gorro, cachecol e guarda-neve, tudo num rabo só!'] },
  { id: 'z-inverno2', tipo: 'tempo', estacao: 'inverno', lines: ['Escondi nozes para o inverno em doze lugares! Achei uma. Era do inverno passado. Continua ótima!'] },
  { id: 'z-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Chuva! As cartas vão debaixo do rabo, eu vou debaixo da chuva! O correio não para, só espirra!'] },
  { id: 'z-neve', tipo: 'tempo', cai: 'neve', lines: ['Com neve dá para ver por onde eu passei. Foi por todo lado! Eu ando muito, hein?'] },
  { id: 'z-nova1', tipo: 'nova', cita: ['celeiro'], lines: ['Já entreguei carta na fazendinha! A galinha bicou o selo, o boi leu e a vaca ficou com o envelope!'] },
  { id: 'z-nova2', tipo: 'nova', cita: ['house', 'vila'], lines: ['Leia a plaquinha perto da sua casa: ela muda a ilha de lugar! Só me avisa, que eu refaço os endereços!'] },
  { id: 'z-ilha1', tipo: 'nova', historia: true, lines: ['Quando a ilha cresce, a rota cresce, e a rota crescendo eu corro mais! Todo mundo sai ganhando!'] },
  { id: 'z-ilha2', tipo: 'nova', historia: true, lines: ['Mandei um cartão-postal para o outro lado do mar! Escrevi "venham"! O selo foi uma folha!'] },
  { id: 'z-ilha3', tipo: 'nova', historia: true, lines: ['Entregar carta aqui é ótimo! Se a pessoa não está em casa, está logo ali, acenando!'] },
];

// Dona Lentilha: tartaruga contadora de histórias; tudo lembra um "era uma vez", que ela nunca apressa.
const LENTILHA = [
  { id: 'l-oi1', tipo: 'primeira', lines: [
    'Era uma vez... alguém que chegou a uma ilha. Ah, é você. Muito prazer. Sou a Dona Lentilha.',
    'Conto histórias. Se me vir andando, pode falar comigo. Há tempo de sobra até eu passar.',
  ] },
  { id: 'l-oi2', tipo: 'primeira', lines: [
    'Espere só... eu chegar... mais perto. Pronto. Dona Lentilha, contadora de histórias desta ilha.',
    'Quem anda devagar vê as conchas da praia primeiro. Os outros só ouvem o barulhinho delas.',
  ] },
  { id: 'l-ja1', tipo: 'ja', lines: ['Voltou para o segundo capítulo? Que bom. É igual ao primeiro, só que com você.'] },
  { id: 'l-ja2', tipo: 'ja', lines: ['Onde nós paramos? Ah, sim. Paramos aqui mesmo. Eu ainda não saí do lugar.'] },
  { id: 'l-ja3', tipo: 'ja', lines: ['Toda história boa merece ser ouvida de novo. Toda visita também.'] },
  { id: 'l-manha1', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia. Saí ontem para chegar aqui hoje. Cheguei cedinho, veja só que pontualidade.',
  ] },
  { id: 'l-manha2', tipo: 'hora', hora: 'manha', lines: [
    'O sol e eu temos o mesmo passo. Ele também não corre e ninguém reclama que ele chega tarde.',
  ] },
  { id: 'l-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Era uma vez uma borboleta que pousou no meu casco e dormiu. Dei um passeio inteiro sem ela perceber.',
  ] },
  { id: 'l-tarde2', tipo: 'hora', hora: 'tarde', lines: [
    'Estou no meio de uma história e me falta uma personagem. Quem deve chegar agora?',
  ], choices: [
    op('Uma nuvem perdida.', 4, 'Uma nuvem perdida... que pediu informação a um rio. Ah, essa vai render até o inverno.'),
    op('Alguém como eu.', 5, 'Alguém que ouve até o fim. Então a história já pode acabar bem. Obrigada, querida pessoa.'),
  ] },
  { id: 'l-noite1', tipo: 'hora', hora: 'noite', lines: [
    'Histórias da noite se contam baixinho. As estrelas chegam perto para ouvir. Repare: já estão mais perto.',
  ] },
  { id: 'l-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Eu levo a minha casa nas costas. Mesmo assim, é bom quando alguém acende uma luz e diz "entre".',
  ] },
  { id: 'l-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Sabe por que me chamam de Lentilha? Também não sei. A história é tão comprida que esqueci o começo.',
  ] },
  { id: 'l-a0-2', tipo: 'amizade', nivel: 0, lines: [
    'Escolha: uma história curta ou uma comprida?',
  ], choices: [
    op('Uma curta.', 3, 'Era uma vez um pingo. Caiu. Virou mar. Fim. É a mais curta que tenho, e cabe o mar inteiro.'),
    op('Uma comprida!', 4, 'Que coragem! Sente-se. Era uma vez... Volte amanhã, que eu digo a segunda palavra.'),
  ] },
  { id: 'l-a1-1', tipo: 'amizade', nivel: 1, cita: ['cachorra'], lines: [
    'A Mel me perguntou como é andar devagar. Quando terminei de responder, ela já tinha dado três voltas.',
  ] },
  { id: 'l-a1-2', tipo: 'amizade', nivel: 1, cita: ['raposa'], lines: [
    'O Tobias diz que descansa. Eu digo que ando. Quem olha de longe não vê diferença nenhuma.',
  ] },
  { id: 'l-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Pus você numa história nova. Não se preocupe: nela você também esquece onde deixou a pá.',
  ] },
  { id: 'l-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Vivi muitos anos e guardei poucas palavras de verdade. Quer ouvir uma delas?',
  ], choices: [
    op('Quero, sim.', 5, '"Fique." É pequena, mas eu só digo para quem mora aqui dentro do casco comigo.'),
    op('Eu conto uma para a senhora.', 5, 'Para mim? Ninguém nunca... Espere, deixe eu me sentar. Já estou sentada? Então comece.'),
  ] },
  { id: 'l-conchas', tipo: 'stat', stat: 'conchas', min: 4, lines: [
    'Você achou {n} conchas. Cada uma foi a casa de alguém. Encoste no ouvido: ainda tem gente contando causo.',
  ] },
  { id: 'l-regadas', tipo: 'stat', stat: 'regadas', min: 6, lines: [
    'Você regou {n} vezes, sem cobrar pressa de nenhum broto. É assim que se conta uma história também.',
  ] },
  { id: 'l-terraUp', tipo: 'stat', stat: 'terraUp', min: 5, lines: [
    'A ilha cresceu por sua causa. Que bom. Eu estava mesmo precisando de um caminho mais comprido.',
  ] },
  { id: 'l-meta1', tipo: 'meta', lines: ['Isto me lembra uma história. O começo dela é você quem faz:'] },
  { id: 'l-meta2', tipo: 'meta', lines: ['Um conselho antigo, que veio andando comigo até aqui:'] },
  { id: 'l-primavera1', tipo: 'tempo', estacao: 'primavera', lines: ['Já vi muitas primaveras. Nenhuma repetiu flor. São ótimas contadoras de histórias, as primaveras.'] },
  { id: 'l-primavera2', tipo: 'tempo', estacao: 'primavera', lines: ['Era uma vez um botão que tinha medo de abrir. Abriu hoje cedo, ali adiante. Eu esperei com ele.'] },
  { id: 'l-verao1', tipo: 'tempo', estacao: 'verao', lines: ['No verão o meu casco esquenta e os passarinhos fazem fila para tomar sol em mim. Cobro uma canção.'] },
  { id: 'l-verao2', tipo: 'tempo', estacao: 'verao', cita: ['pinguim'], lines: ['Tarde quente pede história de gelo. Era uma vez um pinguim... Ah, o Picolé já lhe contou? Contou errado.'] },
  { id: 'l-outono1', tipo: 'tempo', estacao: 'outono', lines: ['No outono as árvores contam o fim da história primeiro. Depois passam o inverno pensando no começo.'] },
  { id: 'l-outono2', tipo: 'tempo', estacao: 'outono', cita: ['fountain'], lines: ['Uma folha caiu quando eu saí de casa. Chegamos juntas ao chão da praça. Foi uma boa corrida.'] },
  { id: 'l-inverno1', tipo: 'tempo', estacao: 'inverno', lines: ['Inverno é a estação das histórias. Todo mundo fica quietinho e pertinho. Eu nem preciso levantar a voz.'] },
  { id: 'l-inverno2', tipo: 'tempo', estacao: 'inverno', lines: ['No frio eu me recolho no casco e deixo só um olho de fora. É o olho das boas-vindas.'] },
  { id: 'l-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Está chovendo... Vou apertar o passo. Pronto, apertei. Não deu para notar? Eu notei.'] },
  { id: 'l-neve', tipo: 'tempo', cai: 'neve', lines: ['Olhe para trás: a neve guardou os meus passos direitinho. É a primeira vez que alguém escreve o que eu conto.'] },
  { id: 'l-nova1', tipo: 'nova', cita: ['vila'], lines: ['Atravessei a ponte comprida. Saí numa estação e cheguei em outra, dizem. Exagero. Foi só uma tarde.'] },
  { id: 'l-nova2', tipo: 'nova', cita: ['celeiro'], lines: ['Na fazendinha, a vaca ouviu uma história minha inteira, mastigando devagar. É o público dos meus sonhos.'] },
  // A ilha de antes da enchente: só ela sabe, e conta aos pedaços.
  { id: 'l-antes1', tipo: 'nova', historia: true, cita: ['fountain'], lines: [
    'Antes de ser chafariz, aquilo era um poço. E no poço morava um sapo muito importante.',
    'Todo mundo pedia conselho a ele. O sapo dizia "croc", e as pessoas iam embora com tudo resolvido.',
  ] },
  { id: 'l-antes2', tipo: 'nova', historia: true, lines: [
    'Antes da enchente, no fim da tarde, alguém punha uma cadeira na porta. Depois vinha outra, e mais outra.',
    'Ninguém combinava nada. Quando viam, já era festa, e faltava cadeira.',
  ] },
  { id: 'l-antes3', tipo: 'nova', historia: true, lines: [
    'No dia em que a água veio, ela veio sem correr. Deu tempo de juntar a louça, os netos e o bolo.',
    'Foram todos de barquinho, remando e dividindo. Chegaram do outro lado muito bem, e sem bolo nenhum.',
  ] },
  { id: 'l-antes4', tipo: 'nova', historia: true, cita: ['capivara'], lines: [
    'O avô do prefeito andava sempre com um machadinho na cintura. Nunca derrubou nem um galho.',
    'Usava para coçar as costas. Dizia que era a melhor ferramenta da ilha.',
  ] },
  { id: 'l-antes5', tipo: 'nova', historia: true, lines: [
    'Sabe como uma ilha recomeça? Alguém acorda na areia, sem entender nada, e resolve ajudar.',
    'Essa história é nova, ainda estou aprendendo a contar. Mas já é a minha preferida.',
  ] },
];

// Picolé: pinguim distraído; perde o fio da frase, acha tudo quente e sonha com neve.
const PICOLE = [
  { id: 'k-oi1', tipo: 'primeira', lines: [
    'Oi! Eu sou o... espera, eu sei essa. Picolé! Pinguim. Você também acha que está quente? Está quente, né?',
    'Se um dia nevar, venha me ver! Eu fico muito mais esperto no frio. Uns quinze por cento.',
  ] },
  { id: 'k-oi2', tipo: 'primeira', lines: [
    'Ah! Você é novidade ou sou eu que não tinha reparado? Picolé, prazer. Moro perto da praia fresquinha.',
    'Uma dica: na chuva as plantas se regam sozinhas. Eu também. É por isso que eu cresci tanto.',
  ] },
  { id: 'k-ja1', tipo: 'ja', lines: ['Oi! A gente já se falou hoje? Que bom! Então eu já sou seu amigo há horas!'] },
  { id: 'k-ja2', tipo: 'ja', lines: ['Eu vim até aqui fazer uma coisa importante. Era... olha, uma nuvem em forma de peixe!'] },
  { id: 'k-ja3', tipo: 'ja', lines: ['Estava procurando o meu cachecol. Aí lembrei que não uso cachecol. Aí esqueci de novo.'] },
  { id: 'k-manha1', tipo: 'hora', hora: 'manha', lines: [
    'De manhã a areia ainda está geladinha. Eu deito de barriga e finjo que é gelo. Escorrego um palmo!',
  ] },
  { id: 'k-manha2', tipo: 'hora', hora: 'manha', lines: [
    'Bom dia! Ou boa noite? Tem sol. Bom dia, então. Quem foi que ligou o sol tão cedo?',
  ] },
  { id: 'k-tarde1', tipo: 'hora', hora: 'tarde', lines: [
    'Que calor! Estou derretendo! Olha, já pingou! Ah, é a água do lago. Eu acabei de sair do lago.',
  ] },
  { id: 'k-tarde2', tipo: 'hora', hora: 'tarde', cita: ['urso'], lines: [
    'Me ajuda a decidir um sorvete novo para o Tião fazer?',
  ], choices: [
    op('Sabor neve!', 5, 'Neve! Não tem gosto de nada e é o meu favorito! Como você entrou na minha cabeça?'),
    op('Sabor peixe!', 4, 'Peixe com calda! Todo mundo faz careta quando eu peço. Você não fez. Você é gente fina!'),
  ] },
  { id: 'k-noite1', tipo: 'hora', hora: 'noite', lines: [
    'De noite refresca! Eu fico até mais bonito. Dizem que é o escuro. Eu digo que é o frio.',
  ] },
  { id: 'k-noite2', tipo: 'hora', hora: 'noite', lines: [
    'Tentei contar as estrelas. Cheguei em seis e vi uma piscando. Pisquei de volta. Aí... eram quantas mesmo?',
  ] },
  { id: 'k-a0-1', tipo: 'amizade', nivel: 0, lines: [
    'Se eu passar sem dar oi, é que eu estava pensando em gelo. Pode gritar "gelo!", que eu volto.',
  ] },
  { id: 'k-a0-2', tipo: 'amizade', nivel: 0, cita: ['urso'], lines: [
    'Pergunta séria: por que o mar é salgado? Alguém deixou cair?',
  ], choices: [
    op('Foi o Tião, cozinhando.', 4, 'Eu SABIA! Coitado, deve estar com uma vergonha! Não vou contar para ninguém. Para quem eu não ia contar?'),
    op('São os peixes temperados.', 4, 'Faz sentido! É por isso que eles já vêm prontos! Que natureza organizada!'),
  ] },
  { id: 'k-a1-1', tipo: 'amizade', nivel: 1, cita: ['gato'], lines: [
    'O Nino diz que me pescou uma vez. Eu só fui perguntar as horas e a linha me achou simpático.',
  ] },
  { id: 'k-a1-2', tipo: 'amizade', nivel: 1, cita: ['townhall'], lines: [
    'Fui à prefeitura me refrescar e saí com um cargo. Sou o Ministro do Gelo. Ou era do Grilo?',
  ] },
  { id: 'k-a2-1', tipo: 'amizade', nivel: 2, lines: [
    'Eu esqueço o caminho, o chapéu e o almoço. Mas o seu nome, nunca. Está anotado na nadadeira. Olha!',
  ] },
  { id: 'k-a2-2', tipo: 'amizade', nivel: 2, lines: [
    'Guardei um floco de neve para você. Está aqui no meu... ah. Está mais para gotinha.',
  ], choices: [
    op('É a gotinha mais bonita.', 5, 'É, né? Ela ainda se lembra de quando era floco. Obrigado por ver isso.'),
    op('No inverno a gente pega outro!', 5, 'Juntos? Promete? Vou anotar na outra nadadeira, que essa já está cheia!'),
  ] },
  { id: 'k-peixes', tipo: 'stat', stat: 'peixes', min: 3, lines: [
    'Você pescou {n} peixes? Eu também entrei no mar atrás de um! Fizemos amizade. Voltei com fome.',
  ] },
  { id: 'k-frutas', tipo: 'stat', stat: 'frutas', min: 4, lines: [
    '{n} frutas! Congela uma para ver! Vira sorvete com casca! Alguém devia inventar isso. Fui eu? Fui eu!',
  ] },
  { id: 'k-terraDown', tipo: 'stat', stat: 'terraDown', min: 4, lines: [
    'Você cavou e virou aguinha fresca! Isso é uma piscina! Você faz piscinas! Eu vou me mudar para o seu lado!',
  ] },
  { id: 'k-meta1', tipo: 'meta', lines: ['Me pediram para te lembrar de uma coisa e, por milagre, eu lembrei:'] },
  { id: 'k-meta2', tipo: 'meta', lines: ['Ah! Eu tinha anotado isto na barriga. Está meio borrado, mas dá para ler:'] },
  { id: 'k-primavera1', tipo: 'tempo', estacao: 'primavera', lines: ['A primavera é bonita, mas é o começo do calor. Eu sorrio para ela com um olho só, desconfiado.'] },
  { id: 'k-primavera2', tipo: 'tempo', estacao: 'primavera', lines: ['Uma flor nasceu no lugar onde eu esqueci o meu balde. Agora o balde é dela. Era um balde? Era uma bota?'] },
  { id: 'k-verao1', tipo: 'tempo', estacao: 'verao', lines: ['VERÃO! Socorro! Alguém me põe numa prateleira gelada do lado do sorvete! Eu fico quietinho!'] },
  { id: 'k-verao2', tipo: 'tempo', estacao: 'verao', lines: ['Se você achar uma poça triste no chão, seja gentil. Posso ser eu, depois do meio-dia.'] },
  { id: 'k-outono1', tipo: 'tempo', estacao: 'outono', lines: ['O outono é o inverno tomando coragem. Vai, inverno! Você consegue! Eu acredito em você!'] },
  { id: 'k-outono2', tipo: 'tempo', estacao: 'outono', lines: ['As folhas ficam laranja de vergonha, porque vão cair na frente de todo mundo. Eu caio e nem ligo!'] },
  { id: 'k-inverno1', tipo: 'tempo', estacao: 'inverno', lines: ['INVERNO! Agora sim! Estou tão feliz que lembrei de tudo! Até do seu aniversário! Quando é mesmo?'] },
  { id: 'k-inverno2', tipo: 'tempo', estacao: 'inverno', lines: ['Hoje eu acordei e o ar estava crocante. CROCANTE! Dei bom-dia para o ar e saiu fumacinha!'] },
  { id: 'k-chuva', tipo: 'tempo', cai: 'chuva', lines: ['Chuva é uma neve que ficou com pressa. Eu perdoo. Refresca igual. Vem, abre os braços!'] },
  { id: 'k-neve', tipo: 'tempo', cai: 'neve', lines: ['NEVE! NEVE! Vem escorregar de barriga! Primeiro a barriga, depois o resto! Eu sempre esqueço o resto!'] },
  { id: 'k-nova1', tipo: 'nova', cita: ['celeiro'], lines: ['Fui à fazendinha ver o boi. Ele não tem ideia do que eu sou. Ficamos os dois olhando. Fiz um amigo!'] },
  { id: 'k-nova2', tipo: 'nova', cita: ['vila'], lines: ['Você tem uma plaquinha que muda a ilha! Dá para puxar a ilha mais para o lado frio? Só um tiquinho?'] },
  { id: 'k-ilha1', tipo: 'nova', historia: true, lines: ['Eu cheguei aqui por engano, sabia? É o melhor engano que eu já fiz. Tenho uma lista. Perdi a lista.'] },
  { id: 'k-ilha2', tipo: 'nova', historia: true, lines: ['Gosto de ver gente martelando. Faz toc, toc, toc... e aí eu acho que é a porta e digo "entre!".'] },
  { id: 'k-ilha3', tipo: 'nova', historia: true, lines: ['Hoje dei a volta na ilha para ver onde ela acaba. Acaba onde começa. Quase me perdi num círculo.'] },
];

// Exportado para os testes conferirem tamanho, ids e quantidade.
export const CONVERSAS = {
  coelho: PIPOCA, raposa: TOBIAS, capivara: BARNABE, gato: NINO, coruja: OLIVIA,
  ovelha: FLORA, porco: CHICO, urso: TIAO, cachorra: MEL,
  esquilo: ZECA, tartaruga: LENTILHA, pinguim: PICOLE,
};

const PESO = { hora: 2, amizade: 2, stat: 2, meta: 2, ja: 3, primeira: 1, nova: 1.5, tempo: 3 };
const MEMORIA = 4; // quantas conversas recentes evitar
const recentes = {}; // npcId -> últimos ids (só nesta sessão)

let ceu = null; // ctx.tempo: { id da estação, clima, neve }
/** npc.js entrega aqui o ctx.tempo, para as falas de estação e de clima. */
export function usaTempo(tempo) { ceu = tempo; }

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
  if (c.vale ? e.cita?.some((id) => !c.vale(id)) : e.historia) return false;
  if (c.firstEver) return e.tipo === 'primeira';
  if (e.tipo === 'primeira') return false;
  if (e.tipo === 'meta') return !!c.dica;
  if (e.tipo === 'stat') return num(c.stats[e.stat]) >= e.min;
  if (e.tipo === 'nova') return true;
  if (e.tipo === 'tempo') return !!c.ceu && (!e.estacao || e.estacao === c.ceu.id) && (!e.cai || (c.ceu.clima === 'chuva' && e.cai === (c.ceu.neve ? 'neve' : 'chuva')));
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

/** info.vale(id) só vem na ilha com história: diz se já existe o vizinho ou a construção que a conversa cita. */
export function getDialogue(npcId, info) {
  const falas = Object.hasOwn(CONVERSAS, npcId) ? CONVERSAS[npcId] : null;
  if (!falas) return { lines: ['...'] };

  const i = info || {};
  const amizade = num(i.friendship);
  const dica = i.goal?.dica;
  const vale = typeof i.vale === 'function' ? i.vale : null;
  const c = {
    vale,
    firstEver: !!i.firstEver && !vale, // na história, cada um já se apresentou em falas-historia.js
    talkedToday: !!i.talkedToday,
    day: num(i.day, 1),
    stats: i.stats || {},
    dica: typeof dica === 'string' ? dica.trim() : '',
    periodo: periodo(i.hour, i.night),
    nivel: amizade >= 60 ? 2 : amizade >= 25 ? 1 : 0,
    ceu: i.tempo ?? ceu,
  };

  // Sempre sobra opção: cada grupo tem mais de uma conversa.
  const vistos = recentes[npcId] || (recentes[npcId] = []);
  const possiveis = falas.filter((e) => serve(e, c));
  let novas = possiveis.filter((e) => !vistos.includes(e.id));
  if (!novas.length) novas = possiveis.filter((e) => e.id !== vistos[vistos.length - 1]);
  if (!novas.length) novas = possiveis; // na história, enquanto há pouca gente, pode sobrar uma só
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
