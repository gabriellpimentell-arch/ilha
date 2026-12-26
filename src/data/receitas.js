// Bancada, obras e coleta da Ilha do Recomeço. Só dados; a regra fica em oficina.js e obra.js.
// Números: docs/prompt/08-ilha-nova.md, seções 2, 3 e 5. Os ids são os de items.js e os das ferramentas.
//
// Conta da ilha: 1 árvore = 5 troncos (com o toco) = 10 tábuas. As obras da história inteira pedem 216 tábuas, 12 troncos,
// 46 pedras, 40 tijolos, 44 pregos, 17 cordas, 18 vidrinhos e 9 tintas: umas 31 árvores. A ilha dá uns 80 troncos por dia.

export const GRUPOS = { materiais: 'Materiais', ferramentas: 'Ferramentas', cantinho: 'Cantinho', pisos: 'Pisos e pontes', enfeites: 'Enfeites' };

const COM_PICARETA = { ferramenta: 'pick' };
const pediu = (missao) => ({ missao, fase: 1 }), fez = (missao) => ({ missao, fase: 2 });

/**
 * id: item que sai, ou a própria ferramenta (com `ferramenta`, não vai para a mochila; `nome` e `desc` vêm daqui).
 * da: quantos saem (sem o campo, 1). mao: faz pela mochila, sem bancada. nivel: sobe o nível de uma ferramenta que já se tem.
 * depois: quando aparece: { missao, fase } (1 aberta, 2 feita) ou { ferramenta } (já ter); sem o campo, desde a bancada.
 */
export const RECEITAS = [
  { id: 'bancada', pede: { tronco: 4 }, mao: true, grupo: 'cantinho' },
  { id: 'tabua', pede: { tronco: 1 }, da: 2, grupo: 'materiais' },
  { id: 'corda', pede: { fibra: 2 }, grupo: 'materiais' },
  { id: 'cama_folhas', pede: { galho: 2, fibra: 4 }, grupo: 'cantinho' },
  { id: 'pick', ferramenta: 'pick', nome: 'Picareta', desc: 'Toc, toc! Quebra as pedras grandes e acha ferro.', pede: { galho: 2, pedra: 3 }, grupo: 'ferramentas' },
  { id: 'prego', pede: { ferro: 1 }, da: 4, depois: COM_PICARETA, grupo: 'materiais' },
  { id: 'tijolo', pede: { pedra: 2 }, depois: COM_PICARETA, grupo: 'materiais' },
  { id: 'shovel', ferramenta: 'shovel', nome: 'Pá', desc: 'Cava, enche de terra e troca o piso.', pede: { galho: 2, pedra: 2 }, depois: fez('prefeitura'), grupo: 'ferramentas' },
  { id: 'hoe', ferramenta: 'hoe', nome: 'Enxada', desc: 'Prepara a terra para a horta.', pede: { galho: 2, pedra: 2 }, depois: fez('prefeitura'), grupo: 'ferramentas' },
  { id: 'can', ferramenta: 'can', nome: 'Regador', desc: 'Leva 12 gotas. Encha no mar, no lago ou no chafariz.', pede: { ferro: 2, galho: 1 }, depois: fez('prefeitura'), grupo: 'ferramentas' },
  { id: 'rod', ferramenta: 'rod', nome: 'Vara de pesca', desc: 'Para o mar, para o lago e para pensar na vida.', pede: { galho: 2, corda: 2 }, depois: fez('prefeitura'), grupo: 'ferramentas' },
  { id: 'tinta', pede: { beterraba: 2 }, depois: fez('terreno'), grupo: 'materiais' },
  { id: 'piso_pedra', pede: { pedra: 1 }, da: 4, depois: pediu('chafariz'), grupo: 'pisos' },
  { id: 'piso_madeira', pede: { tabua: 1 }, da: 4, depois: pediu('chafariz'), grupo: 'pisos' },
  { id: 'piso_fino', pede: { tijolo: 1 }, da: 4, depois: pediu('chafariz'), grupo: 'pisos' },
  { id: 'bench', pede: { tabua: 4, prego: 2 }, depois: pediu('chafariz'), grupo: 'enfeites' },
  { id: 'lamp', pede: { tabua: 2, ferro: 1, vidro: 1 }, depois: pediu('chafariz'), grupo: 'enfeites' },
  { id: 'flowerpot', pede: { tijolo: 1, flower: 1 }, depois: pediu('chafariz'), grupo: 'enfeites' },
  { id: 'fence', pede: { galho: 1 }, depois: pediu('chafariz'), grupo: 'enfeites' },
  { id: 'net', ferramenta: 'net', nome: 'Rede', desc: 'Para fazer amizade com os bichinhos, de pertinho.', pede: { galho: 2, corda: 3 }, depois: fez('casa'), grupo: 'ferramentas' },
  { id: 'fence_white', pede: { tabua: 1 }, da: 2, depois: fez('casa'), grupo: 'enfeites' },
  { id: 'porteira', pede: { tabua: 3, prego: 2 }, depois: fez('casa'), grupo: 'enfeites' },
  { id: 'parasol', pede: { galho: 2, corda: 2, tinta: 1 }, depois: fez('porto'), grupo: 'enfeites' },
  { id: 'ponte', pede: { tabua: 2, corda: 1 }, da: 2, depois: fez('porto'), grupo: 'pisos' },
  { id: 'regadorzao', ferramenta: 'can', nivel: 2, nome: 'Regadorzão', desc: 'Leva 30 gotas e rega 3 blocos de uma vez.', pede: { ferro: 4, corda: 2 }, depois: fez('flora'), grupo: 'ferramentas' },
];

/** De onde vem o que receitas e obras pedem: aviso de "falta material", janela da obra e aba Missões. */
export const DE_ONDE = {
  tronco: 'Derrube uma árvore com o machadinho.',
  galho: 'Procure na praia. Árvore derrubada também dá um.',
  pedra: 'Tire o entulho ou quebre uma pedra grande.',
  ferro: 'Quebre uma pedra grande com a picareta.',
  fibra: 'Sacuda um arbusto.',
  vidro: 'Procure na areia, perto do mar.',
  tabua: 'Sai dos troncos, na bancada.',
  corda: 'Sai das fibras, na bancada.',
  tijolo: 'Sai das pedras, na bancada.',
  prego: 'Sai do ferro, na bancada. No entulho também tem.',
  tinta: 'Sai das beterrabas da horta, na bancada.',
  beterraba: 'Plante e regue. Fica pronta em uma noite.',
  shell: 'Procure na praia de manhã.',
  flower: 'Colha uma flor aberta.',
};

/** Terrenos: item (fixo, ver items.js) que se põe no chão e vira a obra de `type`. dono: id do vizinho. aviso: o que diz a plaquinha. */
export const LOTES = {
  lote_casa: { type: 'house', nome: 'Terreno da sua casa', aviso: 'Construa sua casa' },
  lote_chafariz: { type: 'fountain', nome: 'Terreno do chafariz', aviso: 'Construa o chafariz' },
  lote_porto: { type: 'porto', nome: 'Terreno do porto', aviso: 'Construa o porto' },
  lote_floricultura: { type: 'florist', nome: 'Terreno da floricultura', aviso: 'Construa a floricultura' },
  lote_zeca: { type: 'cottage_a', dono: 'esquilo', nome: 'Terreno do Zeca', aviso: 'Construa a casa do Zeca' },
  lote_farmacinha: { type: 'pharmacy', nome: 'Terreno da farmacinha', aviso: 'Construa a farmacinha' },
  lote_pesca: { type: 'stall_fish', nome: 'Terreno da barraca de pesca', aviso: 'Construa a barraca de pesca' },
  lote_pipoca: { type: 'cottage_a', dono: 'coelho', nome: 'Terreno da Pipoca', aviso: 'Construa a casa da Pipoca' },
  lote_celeiro: { type: 'celeiro', nome: 'Terreno do celeiro', aviso: 'Construa o celeiro' },
  lote_tobias: { type: 'cottage_b', dono: 'raposa', nome: 'Terreno do Tobias', aviso: 'Construa a casa do Tobias' },
  lote_hortifruti: { type: 'grocer', nome: 'Terreno do hortifruti', aviso: 'Construa o hortifruti' },
  lote_mel: { type: 'cottage_c', dono: 'cachorra', nome: 'Terreno da Mel', aviso: 'Construa a casa da Mel' },
  lote_lanches: { type: 'stall_food', nome: 'Terreno da barraca de lanches', aviso: 'Construa a barraca de lanches' },
  lote_lentilha: { type: 'cottage_b', dono: 'tartaruga', nome: 'Terreno da Dona Lentilha', aviso: 'Construa a casa da Dona Lentilha' },
  lote_picole: { type: 'cottage_c', dono: 'pinguim', nome: 'Terreno do Picolé', aviso: 'Construa a casa do Picolé' },
};

/** Material de cada obra. `tipo:dono` vence `tipo`. */
export const OBRAS = {
  townhall: { tabua: 30, pedra: 14, prego: 8 },
  house: { tabua: 24, tijolo: 8, prego: 12, vidro: 4, tinta: 4 },
  fountain: { pedra: 10, tijolo: 4, shell: 3 },
  porto: { tabua: 20, prego: 8, corda: 4 },
  florist: { tabua: 16, vidro: 4, tinta: 2 },
  'cottage_a:esquilo': { tabua: 12, prego: 8, corda: 2 },
  pharmacy: { tabua: 10, tijolo: 8, vidro: 4 },
  stall_fish: { tabua: 10, corda: 4, ferro: 2 },
  'cottage_a:coelho': { tabua: 12, tijolo: 6, tinta: 2 },
  celeiro: { tabua: 16, tronco: 6, prego: 8 },
  'cottage_b:raposa': { tabua: 12, pedra: 10, vidro: 2 },
  grocer: { tabua: 14, tijolo: 4, corda: 4 },
  'cottage_c:cachorra': { tabua: 8, tronco: 6, galho: 8 },
  stall_food: { tabua: 10, tijolo: 6, tinta: 1 },
  'cottage_b:tartaruga': { tabua: 10, pedra: 12, corda: 3 },
  'cottage_c:pinguim': { tabua: 12, tijolo: 4, vidro: 4 },
};
/** Material desta construção, ou null se ela não se constrói. */
export const obraDe = (type, dono) => OBRAS[`${type}:${dono}`] ?? OBRAS[type] ?? null;

// volta: noites até ficar inteira de novo. sobra: o que fica no lugar; brota: desenho da última noite.
// resto: tirar a sobra libera o bloco. repoe: de manhã nascem outras até o total.
const ARVORE = {
  ferramenta: 'axe', golpes: 4, da: { tronco: 4, galho: 1 }, volta: 2, sobra: 'toco', brota: 'toco_broto',
  resto: { golpes: 2, da: { tronco: 1 }, muda: true },
};
export const CORTE = {
  tree: ARVORE, pine: ARVORE, palm: ARVORE,
  rock: {
    ferramenta: 'pick', golpes: 3, da: { pedra: 3, ferro: 1 }, volta: 1, sobra: 'rocha_lascas',
    resto: { golpes: 1, da: { pedra: 1 } }, repoe: { total: 12, ponto: 'pedreira' },
  },
};

const ENTULHO = { da: { pedra: 2, prego: 1 } };
/** Pega com Agir. manha: quantos o mar traz por dia, até `max` no chão. Sem `manha`, não volta. */
export const CATA = {
  galho: { da: { galho: 1 }, manha: 6, max: 12, piso: 'areia' },
  pedrinha: { da: { pedra: 1 }, manha: 4, max: 8, piso: 'areia' },
  vidrinho: { da: { vidro: 1 }, manha: 3, max: 9, piso: 'areia' },
  tronco: { da: { tronco: 1 }, manha: 2, max: 4, piso: 'areia' },
  // Os 10 montinhos do começo são estes três: 20 pedras e 10 pregos, o que a prefeitura e a picareta pedem.
  entulho_a: ENTULHO, entulho_b: ENTULHO, entulho_c: ENTULHO,
  // Quebrados da praça: um agrado a mais, fora da conta.
  banco_quebrado: { da: { galho: 2 } },
  poste_torto: { da: { galho: 1 } },
  vaso_quebrado: { da: { pedra: 1 } },
  coluna_caida: { da: { pedra: 2 } },
};

/** Sacudir com Agir: uma vez por dia por arbusto. */
export const SACODE = { bush: { fibra: 2 } };

/** Piso calçado gasta 1 bloco do item; os outros são de graça com a pá. Ids de KINDS (core.js). */
export const PISOS_ITEM = {
  piso_pedra: ['pedra', 'cascalho', 'seixos', 'pisantes'],
  piso_madeira: ['madeira', 'parquet', 'rodelas'],
  piso_fino: ['tijolo', 'lajota', 'mosaico'],
};
