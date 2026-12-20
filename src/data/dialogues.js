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

  { id: 't-meta1', tipo: 'meta', lines: ['Você está com cara de quem procura tarefa. Não me olhe assim. Tome, uma dica.'] },
  { id: 't-meta2', tipo: 'meta', lines: ['Pensei numa coisa útil. Acontece. Aproveite.'] },
  { id: 't-meta3', tipo: 'meta', lines: ['O mar trouxe um conselho. Eu só repasso.'] },
];

// Exportado para os testes conferirem tamanho, ids e quantidade.
export const CONVERSAS = { coelho: PIPOCA, raposa: TOBIAS };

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
