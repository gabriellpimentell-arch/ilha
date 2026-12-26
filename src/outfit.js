// Visual do jogador: espécie, corpo, rosto, cabelo, roupas e enfeites, com cor livre em cada peça.
// As peças antigas vêm dentro do modelo do jogador ("hair_<estilo>", "top_<estilo>", "bottom_<estilo>"); as novas, do modelo
// "guarda_roupa" (blender/guarda_roupa.py), um nó por peça: "<vaga>_<estilo>-<dono>". A pintura delas é um código de cores
// (ver CHAVES). Aqui as escolhidas são recoloridas e juntadas numa malha só por parte do corpo: nenhum desenho a mais por
// quadro, fora orelhas e cauda de bicho, que balançam sozinhas.
import { BufferAttribute, BufferGeometry, Color, Mesh } from 'three';
import { toon } from './material.js';

/** O guarda-roupa de sempre. As peças novas e as outras vagas estão em GUARDA. */
export const LOOK = {
  eyes: {
    nome: 'Olhos', cor: 'eyesColor',
    estilos: [['redondo', 'Redondos'], ['brilhante', 'Brilhantes'], ['gatinho', 'Gatinho'], ['sonolento', 'Sonolentos'],
      ['pontinho', 'Pontinhos'], ['estrela', 'Estrelas'], ['cilios', 'Cílios'], ['sereno', 'Serenos']],
    cores: [['#6b4030', 'Castanho'], ['#a9742f', 'Mel'], ['#3f8f5b', 'Verde'], ['#3f7fc4', 'Azul'],
      ['#7f62c4', 'Violeta'], ['#d0598a', 'Rosa'], ['#7d8794', 'Cinza'], ['#c4503c', 'Rubi']],
  },
  hair: {
    nome: 'Cabelo', cor: 'hairColor',
    estilos: [['topete', 'Topete'], ['curto', 'Curtinho'], ['rabo', 'Rabo de cavalo'], ['coque', 'Coque'], ['chiquinhas', 'Chiquinhas'],
      ['cacheado', 'Cacheado'], ['longo', 'Longo'], ['franjinha', 'Franjinha'], ['tranca', 'Trança'], ['espetado', 'Espetado'], ['moicano', 'Moicano']],
    cores: [['#a9683f', 'Castanho'], ['#4a3a3c', 'Preto'], ['#f0c75e', 'Loiro'], ['#e0773d', 'Ruivo'],
      ['#f29ab6', 'Rosa'], ['#6e9bd8', 'Azul'], ['#7fd1b0', 'Menta'], ['#dcd6cf', 'Grisalho'],
      ['#a583d8', 'Lilás'], ['#7a4632', 'Chocolate']],
  },
  top: {
    nome: 'Blusa', cor: 'topColor',
    estilos: [['listrada', 'Listrada'], ['manga', 'Manga longa'], ['regata', 'Regata'], ['moletom', 'Moletom'],
      ['jardineira', 'Jardineira'], ['colete', 'Colete'], ['social', 'Social'], ['vestido', 'Vestido']],
    cores: [['#ffcf5a', 'Amarelo'], ['#f08a76', 'Coral'], ['#5b8fd8', 'Azul'], ['#7cc65a', 'Verde'],
      ['#a58fd6', 'Lilás'], ['#f5a6c0', 'Rosa'], ['#f4efe6', 'Branco'], ['#5a5560', 'Grafite'],
      ['#5fc0b8', 'Turquesa'], ['#d9574f', 'Vermelho']],
  },
  bottom: {
    nome: 'Calça', cor: 'bottomColor',
    estilos: [['bermuda', 'Bermuda'], ['calca', 'Calça'], ['saia', 'Saia'], ['shortinho', 'Shortinho'],
      ['saia_longa', 'Saia longa'], ['jogger', 'Jogger']],
    cores: [['#4f7fb5', 'Jeans'], ['#3d4f78', 'Marinho'], ['#d8b48a', 'Bege'], ['#6f5140', 'Marrom'],
      ['#7cc65a', 'Verde'], ['#f08a76', 'Coral'], ['#a58fd6', 'Lilás'], ['#4a4548', 'Preto'],
      ['#f4efe6', 'Branco'], ['#d9574f', 'Vermelho']],
  },
};
export const LOOK_SLOTS = Object.keys(LOOK);

// ---------- tudo o que dá para escolher ----------
const TINTAS = LOOK.top.cores;
const PELOS = [['#c9824a', 'Caramelo'], ['#fbe3bd', 'Creme'], ['#8a5a3c', 'Chocolate'], ['#ee8c42', 'Laranja'], ['#93a7bd', 'Azulado'], ['#8d8a8f', 'Cinza'],
  ['#4b444c', 'Preto'], ['#fffaf0', 'Branco'], ['#8fcfae', 'Verde-água'], ['#f5a6c0', 'Rosa'], ['#a58fd6', 'Lilás'], ['#3f5876', 'Azul-noite']];
export const PELES = [['#fde6d2', 'Porcelana'], ['#f9d3b1', 'Pêssego'], ['#f3c39a', 'Areia'], ['#e6ab7c', 'Mel'], ['#d0915f', 'Dourada'], ['#b87748', 'Canela'],
  ['#9a5f3a', 'Avelã'], ['#7c4a2e', 'Castanha'], ['#5f3825', 'Cacau'], ['#452a20', 'Ébano'], ['#b9dca0', 'Verde'], ['#a9cdf0', 'Azul'], ['#d3bdf0', 'Lilás'], ['#f6b9cf', 'Rosa']];
const ENFEITES = [['#ffcf5a', 'Amarelo'], ['#e2705a', 'Telha'], ['#d9574f', 'Vermelho'], ['#f5a6c0', 'Rosa'], ['#a58fd6', 'Lilás'], ['#5b8fd8', 'Azul'],
  ['#5fc0b8', 'Turquesa'], ['#7cc65a', 'Verde'], ['#f4efe6', 'Branco'], ['#9a6a43', 'Couro'], ['#4a4548', 'Preto']];
/** Vaga: nome, estilos [[id, nome]], cor e cor2 (campos do visual), cores prontas e padrao [estilo, cor, cor2]. */
const vaga = (id, nome, cores, padrao, estilos) => [id, { nome, cor: `${id}Color`, cor2: `${id}Color2`, cores, padrao, estilos }];
export const GUARDA = Object.fromEntries([
  vaga('hair', 'Cabelo', [...LOOK.hair.cores, ['#f4efe6', 'Branco'], ['#d9574f', 'Vermelho']], ['topete', '#a9683f', '#e2705a'], [['nenhum', 'Sem cabelo'], ...LOOK.hair.estilos,
    ['ondulado', 'Ondulado'], ['black', 'Black power'], ['dreads', 'Dreads'], ['samurai', 'Samurai'], ['mullet', 'Mullet'], ['duas_trancas', 'Duas tranças'], ['coquinhos', 'Dois coques'],
    ['undercut', 'Lado raspado'], ['bagunca', 'Bagunçado'], ['rabo_baixo', 'Rabo de lado'], ['repicado', 'Repicado'], ['juba', 'Juba'], ['la', 'Lã de ovelha']]),
  vaga('top', 'Blusa', TINTAS, ['listrada', '#ffcf5a', '#e2705a'], [...LOOK.top.estilos, ['bolinhas', 'De bolinhas'], ['xadrez', 'Xadrez'], ['florida', 'Florida'], ['marinheiro', 'Marinheiro'],
    ['tricot', 'Tricô'], ['jaqueta', 'Jaqueta'], ['quimono', 'Quimono'], ['esportiva', 'Esportiva'], ['capa_chuva', 'Capa de chuva'], ['vestido_flor', 'Vestido florido'], ['pijama', 'Pijama'], ['heroi', 'Herói'], ['pelagem', 'Só o pelo']]),
  vaga('bottom', 'Calça', LOOK.bottom.cores, ['bermuda', '#4f7fb5', '#ffcf5a'], [...LOOK.bottom.estilos, ['xadrez', 'Xadrez'], ['pantalona', 'Pantalona'], ['legging', 'Legging listrada'], ['cargo', 'Cargo'],
    ['plissada', 'Saia de pregas'], ['tule', 'Saia de tule'], ['saia_bolinhas', 'Saia de bolinhas'], ['hakama', 'Hakama'], ['macaquinho', 'Bufante'], ['pelagem', 'Só o pelo']]),
  vaga('sapato', 'Calçado', [['#cf4038', 'Vermelho'], ...ENFEITES.filter(([h]) => h !== '#d9574f')], ['tenis', '#cf4038', '#ffcf5a'], [['tenis', 'Tênis'], ['bota', 'Bota'], ['galocha', 'Galocha'], ['sandalia', 'Sandália'],
    ['sapatilha', 'Sapatilha'], ['pantufa', 'Pantufa'], ['bota_pelo', 'Bota de neve'], ['descalco', 'Descalço']]),
  vaga('chapeu', 'Chapéu', ENFEITES, ['nenhum', '#ffcf5a', '#e2705a'], [['nenhum', 'Nenhum'], ['palha', 'De palha'], ['bone', 'Boné'], ['gorro', 'Gorro'], ['boina', 'Boina'], ['cartola', 'Cartola'], ['bandana', 'Bandana'],
    ['coroa', 'Coroa'], ['bruxo', 'De bruxo'], ['cogumelo', 'Cogumelo'], ['chef', 'De chef'], ['viking', 'Viking'], ['capuz_urso', 'Capuz de urso'], ['capuz_sapo', 'Capuz de sapo'], ['tiara_gato', 'Tiara de gato'],
    ['tiara_coelho', 'Tiara de coelho'], ['flores', 'Tiara de flores'], ['laco', 'Laço'], ['fone', 'Fone'], ['unicornio', 'Unicórnio'], ['antenas', 'Anteninhas'], ['aureola', 'Auréola']]),
  vaga('oculos', 'Óculos', ENFEITES, ['nenhum', '#4a4548', '#5b8fd8'], [['nenhum', 'Nada'], ['redondo', 'Redondos'], ['quadrado', 'Quadrados'], ['sol', 'De sol'], ['coracao', 'Coração'], ['estrela', 'Estrela'],
    ['monoculo', 'Monóculo'], ['tapa_olho', 'Tapa-olho'], ['mascara', 'Máscara'], ['testa', 'De aviador'], ['bigode', 'Bigode']]),
  vaga('costas', 'Costas', ENFEITES, ['nenhum', '#d9574f', '#ffcf5a'], [['nenhum', 'Só a bolsa'], ['capa', 'Capa'], ['mochila', 'Mochila'], ['asas', 'Asas de anjo'], ['asas_fada', 'Asas de fada'], ['violao', 'Violão'], ['casco', 'Casco']]),
  vaga('pescoco', 'Pescoço', ENFEITES, ['nenhum', '#d9574f', '#f4efe6'], [['nenhum', 'Nada'], ['cachecol', 'Cachecol'], ['lenco', 'Lenço'], ['gravatinha', 'Gravatinha'], ['gravata', 'Gravata'], ['colar_flores', 'Colar de flores'], ['coleira', 'Coleira com guizo']]),
]);
/** Cores com que a peça fica bonita de cara: entram ao escolher a peça, se a pessoa ainda não mexeu nas cores dela. */
export const SUGESTAO = {
  chapeu: { palha: ['#f0cf7c', '#d9574f'], bone: ['#5b8fd8', '#d9574f'], gorro: ['#5fc0b8', '#f4efe6'], boina: ['#d9574f', '#ffcf5a'], cartola: ['#4a4548', '#d9574f'], bandana: ['#d9574f', '#f4efe6'], coroa: ['#ffcf5a', '#d9574f'],
    bruxo: ['#7a62b8', '#ffcf5a'], cogumelo: ['#d9574f', '#fff6e8'], chef: ['#fffaf0', '#d9574f'], viking: ['#a3acb8', '#c98f1e'], capuz_urso: ['#a8734e', '#edcda3'], capuz_sapo: ['#7cc65a', '#f4efe6'], tiara_gato: ['#4a4548', '#f5a6c0'],
    tiara_coelho: ['#fffaf0', '#f5a6c0'], flores: ['#f5a6c0', '#fff6e8'], laco: ['#f5a6c0', '#f4efe6'], fone: ['#4a4548', '#f08a76'], unicornio: ['#fff0c8', '#e58ad0'], antenas: ['#ffcf5a', '#e2705a'], aureola: ['#ffd95e', '#f4efe6'] },
  oculos: { redondo: ['#4a4548', '#5b8fd8'], sol: ['#4a4548', '#4f6f9a'], coracao: ['#d9574f', '#f5a6c0'], estrela: ['#ffcf5a', '#f08a76'], monoculo: ['#c9953a', '#5b8fd8'], testa: ['#c9953a', '#8fc7d8'], bigode: ['#7a4632', '#5b8fd8'] },
  costas: { capa: ['#d9574f', '#ffcf5a'], mochila: ['#5b8fd8', '#ffcf5a'], asas: ['#fffaf0', '#f4efe6'], asas_fada: ['#a9cdf0', '#f6b9cf'], violao: ['#d08a4a', '#d9574f'], casco: ['#8a6242', '#c79a62'] },
  pescoco: { cachecol: ['#d9574f', '#f4efe6'], lenco: ['#5b8fd8', '#f4efe6'], gravatinha: ['#d9574f', '#f4efe6'], gravata: ['#3d4f78', '#ffcf5a'], colar_flores: ['#f5a6c0', '#ffcf5a'], coleira: ['#d9574f', '#ffcf5a'] },
};
/** Partes do rosto e do corpo: só o estilo (a cor vem de pele, pelo, pelo2 e pelo3). */
export const PARTES = {
  focinho: { nome: 'Focinho', estilos: [['pessoa', 'Pessoa'], ['cachorro', 'Cachorro'], ['gato', 'Gato'], ['coelho', 'Coelho'], ['raposa', 'Raposa'], ['urso', 'Urso'], ['panda', 'Curtinho'], ['ovelha', 'Ovelha'],
    ['capivara', 'Capivara'], ['esquilo', 'Esquilo'], ['porco', 'Porquinho'], ['coruja', 'Coruja'], ['pinguim', 'Pinguim'], ['tartaruga', 'Tartaruga']] },
  orelha: { nome: 'Orelhas', estilos: [['pessoa', 'Pessoa'], ['elfo', 'Elfo'], ['nenhuma', 'Sem orelhas'], ['cachorro_caida', 'Caídas'], ['cachorro_pe', 'Meio dobradas'], ['gato', 'Gato'], ['coelho', 'Coelho'],
    ['coelho_caida', 'Coelho caídas'], ['raposa', 'Raposa'], ['urso', 'Urso'], ['panda', 'Panda'], ['ovelha', 'Ovelha'], ['capivara', 'Capivara'], ['esquilo', 'Esquilo'], ['porco', 'Porquinho'], ['coruja', 'Tufos'], ['dragao', 'Chifrinhos']] },
  cauda: { nome: 'Cauda', estilos: [['nenhuma', 'Sem cauda'], ['cachorro', 'Cachorro'], ['gato', 'Gato'], ['coelho', 'Pompom'], ['raposa', 'Raposa'], ['guaxinim', 'Listrada'], ['esquilo', 'Esquilo'], ['porco', 'Enroladinha'],
    ['curta', 'Curtinha'], ['dragao', 'Dragão']] },
  mancha: { nome: 'Manchas', estilos: [['nenhuma', 'Lisa'], ['olho', 'Um olho'], ['panda', 'Dois olhos'], ['mascara', 'Máscara'], ['listras', 'Listras'], ['pintas', 'Pintas'], ['testa', 'Faixa na testa'], ['siames', 'Siamês'], ['gorrinho', 'Topo']] },
  meias: { nome: 'Patas', estilos: [['nao', 'Iguais ao corpo'], ['sim', 'De outra cor']] },
  boca: { nome: 'Boca', estilos: [['normal', 'Sorriso'], ['dentinho', 'Dentinho'], ['presinha', 'Presinha'], ['gatinho', 'Gatinho'], ['linguinha', 'Linguinha']] },
  bochecha: { nome: 'Bochecha', estilos: [['rosada', 'Rosada'], ['sardas', 'Sardas'], ['risquinhos', 'Risquinhos'], ['coracao', 'Coração'], ['estrela', 'Estrela'], ['bolinha', 'Bolinha'], ['nada', 'Nada']] },
};
/** Cores que não são de uma peça: campo → [nome, cores prontas, padrão]. */
export const CORES = {
  pele: ['Pele', PELES, '#f9d3b1'], pelo: ['Pelo', PELOS, '#c9824a'], pelo2: ['Focinho e barriga', PELOS, '#fff0da'], pelo3: ['Manchas e pontas', PELOS, '#7a4632'],
  bochechaColor: ['Bochecha', ENFEITES, '#f58a80'],
};
/** Medidas do corpo: [nome, mínimo, máximo, padrão]. Os limites cabem nas portas e nas ferramentas. */
export const MEDIDAS = { altura: ['Altura', 0.88, 1.1, 1], corpo: ['Corpo', -1, 1, 0], cabeca: ['Cabeça', 0.94, 1.06, 1] };

const bicho = (nome, focinho, orelha, cauda, mancha, pelo, pelo2, pelo3, mais) => ({ nome, look: { focinho, orelha, cauda, mancha, pelo, pelo2, pelo3, meias: 'nao', hair: 'nenhum', sapato: 'descalco', boca: 'normal', ...mais } });
/** Ponto de partida de cada bicho; depois cada parte pode ser trocada. Pessoa volta ao corpo de gente. */
export const ESPECIES = {
  pessoa: { nome: 'Pessoa', look: { focinho: 'pessoa', orelha: 'pessoa', cauda: 'nenhuma', mancha: 'nenhuma', meias: 'nao', boca: 'normal' } },
  cachorro: bicho('Cachorro', 'cachorro', 'cachorro_caida', 'cachorro', 'olho', '#fbe3bd', '#fff6e8', '#c4824f'),
  gato: bicho('Gato', 'gato', 'gato', 'gato', 'listras', '#93a7bd', '#fff3e2', '#66798f', { boca: 'gatinho' }),
  coelho: bicho('Coelho', 'coelho', 'coelho', 'coelho', 'nenhuma', '#f8ecd9', '#fffaf0', '#e0c8b0', { boca: 'dentinho' }),
  raposa: bicho('Raposa', 'raposa', 'raposa', 'raposa', 'nenhuma', '#ee8c42', '#fff0da', '#5f4034', { meias: 'sim' }),
  urso: bicho('Urso', 'urso', 'urso', 'curta', 'nenhuma', '#a8734e', '#edcda3', '#7a4632'),
  ovelha: bicho('Ovelha', 'ovelha', 'ovelha', 'coelho', 'nenhuma', '#fff4e0', '#f3cfae', '#e6cfa8', { hair: 'la', hairColor: '#fff4e0' }),
  capivara: bicho('Capivara', 'capivara', 'capivara', 'nenhuma', 'nenhuma', '#b98257', '#cb9668', '#8a5a3c'),
  esquilo: bicho('Esquilo', 'esquilo', 'esquilo', 'esquilo', 'nenhuma', '#c9753f', '#fff0d9', '#8a4a2a', { boca: 'dentinho' }),
  porco: bicho('Porquinho', 'porco', 'porco', 'porco', 'nenhuma', '#f6b7b4', '#ef9a9a', '#d97f82'),
  coruja: bicho('Coruja', 'coruja', 'coruja', 'curta', 'nenhuma', '#a87a5c', '#fbe9cf', '#f2a04a'),
  tartaruga: bicho('Tartaruga', 'tartaruga', 'nenhuma', 'curta', 'nenhuma', '#8fcfae', '#e2f3cf', '#5f9c80', { costas: 'casco', costasColor: '#8a6242', costasColor2: '#c79a62' }),
  pinguim: bicho('Pinguim', 'pinguim', 'nenhuma', 'curta', 'nenhuma', '#3f5876', '#fff8ec', '#f5a63c', { meias: 'sim' }),
  panda: bicho('Panda', 'panda', 'panda', 'curta', 'panda', '#fffaf0', '#fff4e4', '#4b444c', { meias: 'sim' }),
  guaxinim: bicho('Guaxinim', 'raposa', 'raposa', 'guaxinim', 'mascara', '#a9a4a6', '#f6efe6', '#544d55', { meias: 'sim' }),
};

export const DEFAULT_LOOK = {
  eyes: 'redondo', eyesColor: '#6b4030',
  hair: 'topete', hairColor: '#a9683f', top: 'listrada', topColor: '#ffcf5a', bottom: 'bermuda', bottomColor: '#4f7fb5',
};
for (const [id, G] of Object.entries(GUARDA)) { DEFAULT_LOOK[id] ??= G.padrao[0]; DEFAULT_LOOK[G.cor] ??= G.padrao[1]; DEFAULT_LOOK[G.cor2] ??= G.padrao[2]; }
for (const [id, P] of Object.entries(PARTES)) DEFAULT_LOOK[id] = P.estilos[0][0];
for (const [id, C] of Object.entries(CORES)) DEFAULT_LOOK[id] = C[2];
for (const [id, M] of Object.entries(MEDIDAS)) DEFAULT_LOOK[id] = M[3];

const ESTILOS = { eyes: LOOK.eyes, ...GUARDA, ...PARTES };
/** Cor livre: qualquer uma, menos quase preto, que apaga todo o sombreado da peça. */
export const corValida = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) && Math.max(...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))) >= 0x20;

/** Visual válido a partir de qualquer coisa: save velho ganha o que falta e o estragado volta ao padrão, campo a campo. */
export function validLook(raw) {
  const out = { ...DEFAULT_LOOK };
  if (!raw || typeof raw !== 'object') return out;
  for (const k in DEFAULT_LOOK) {
    const v = raw[k];
    if (v === undefined) continue;
    if (Object.hasOwn(ESTILOS, k)) { if (ESTILOS[k].estilos.some(([id]) => id === v)) out[k] = v; }
    else if (Object.hasOwn(MEDIDAS, k)) { if (Number.isFinite(v)) out[k] = Math.round(Math.min(MEDIDAS[k][2], Math.max(MEDIDAS[k][1], v)) * 100) / 100; }
    else if (corValida(v)) out[k] = v.toLowerCase();
  }
  return out;
}

// ---------- pintura ----------
const srgb = (hex) => { const c = new Color(hex).convertLinearToSRGB(); return [c.r, c.g, c.b]; };
/** Códigos da pintura: a proporção entre os canais diz de quem é a cor; o quanto escurece fica guardado. */
const CINZA = 1, COR2 = 2, COR3 = 3, PELE = 4, TENIS = 5;
const CHAVES = [[COR2, srgb('#e2705a')], [COR3, srgb('#3fa9c9')], [PELE, srgb('#f9d3b1')], [TENIS, srgb('#cf4038')]];
const marcas = new WeakMap(); // geometria de origem -> { tipo, k (3 por ponto), usa }

/** Lê a pintura de uma peça, uma vez só. solta = aceita o corado da orelha e do nariz como pele. */
function marca(geo, solta) {
  let m = marcas.get(geo);
  if (m) return m;
  const col = geo.attributes.color, n = geo.attributes.position.count;
  m = { tipo: new Uint8Array(n), k: new Float32Array(n * 3), usa: new Set() };
  const c = new Color();
  for (let i = 0; i < n; i++) {
    c.setRGB(col.getX(i), col.getY(i), col.getZ(i));
    const lin = [c.r, c.g, c.b];
    c.convertLinearToSRGB(); // conta feita em sRGB, como na pintura
    const q = [c.r, c.g, c.b], alto = Math.max(...q);
    let tipo = 0, k = lin;
    if (Math.abs(q[0] - q[1]) < 0.02 && Math.abs(q[1] - q[2]) < 0.02) { tipo = CINZA; k = [q[1], 0, 0]; } else {
      for (const [t, cor] of CHAVES) {
        const r = cor.map((v, j) => q[j] / v), folga = t === PELE && solta ? 0.16 : 0.035;
        if (Math.max(...r) - Math.min(...r) < folga * Math.max(...r) && alto > 0.05) { tipo = t; k = r; break; }
      }
    }
    m.tipo[i] = tipo;
    m.usa.add(tipo);
    m.k.set(k, i * 3);
  }
  marcas.set(geo, m);
  return m;
}
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/**
 * Junta peças numa malha só, já pintadas. itens = [{ geo, cores: [,cor1,cor2,cor3,pele,tenis] em sRGB, solta?, espelho?, molda?(p, tipos, i) }].
 */
function monta(itens) {
  let nv = 0, ni = 0;
  for (const { geo } of itens) { nv += geo.attributes.position.count; ni += geo.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Uint16Array(nv * 4), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let v = 0, w = 0;
  const p = { x: 0, y: 0, z: 0, tipo: 0, some: false }, some = new Uint8Array(nv); // some: ponto escondido (cabelo sob o chapéu)
  for (const { geo, cores, solta, espelho, molda } of itens) {
    const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, m = marca(geo, solta), n = P.count, s = espelho ? -1 : 1;
    for (let i = 0; i < n; i++) {
      p.x = P.getX(i) * s; p.y = P.getY(i); p.z = P.getZ(i); p.tipo = m.tipo[i]; p.some = false;
      molda?.(p);
      if (p.some) some[v + i] = 1;
      const a = (v + i) * 3, b = (v + i) * 4, c = cores[p.tipo], q = i * 3;
      pos[a] = p.x; pos[a + 1] = p.y; pos[a + 2] = p.z;
      nor[a] = N.getX(i) * s; nor[a + 1] = N.getY(i); nor[a + 2] = N.getZ(i);
      for (let j = 0; j < 3; j++) {
        let r;
        if (!c) r = m.k[q + j];
        else {
          // 0,8 de cinza (ou a própria cor do código) = a cor; abaixo escurece; acima vai até o branco
          const k = p.tipo === CINZA ? m.k[q] / 0.8 : m.k[q + j];
          r = linear(k <= 1 ? c[j] * k : c[j] + (1 - c[j]) * Math.min(1, (k - 1) / (p.tipo === CINZA ? 0.25 : 0.6)));
        }
        col[b + j] = Math.round(Math.min(1, r) * 65535);
      }
      col[b + 3] = 65535;
    }
    for (let i = 0; i < I.count; i += 3) {
      const a = I.getX(i) + v, b = I.getX(i + (s < 0 ? 2 : 1)) + v, c = I.getX(i + (s < 0 ? 1 : 2)) + v;
      if (some[a] && some[b] && some[c]) continue;
      idx[w] = a; idx[w + 1] = b; idx[w + 2] = c;
      w += 3;
    }
    v += n;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(col, 4, true));
  g.setIndex(new BufferAttribute(w < ni ? idx.slice(0, w) : idx, 1));
  return g;
}

// ---------- ajustes para tudo servir em todos ----------
const sobe = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** O que cada chapéu faz com o cabelo: cobre (amassa o que fica por baixo), capuz (amassa tudo), arco (abre caminho para a tiara) ou aro. */
const CHAPEU = { palha: 'cobre', bone: 'cobre', gorro: 'cobre', boina: 'cobre', bandana: 'cobre', cartola: 'topo', coroa: 'topo', bruxo: 'cobre', cogumelo: 'cobre', chef: 'cobre', viking: 'cobre',
  capuz_urso: 'capuz', capuz_sapo: 'capuz', tiara_gato: 'arco', tiara_coelho: 'arco', fone: 'arco', flores: 'aro', unicornio: 'topo', aureola: null, antenas: null, laco: null };
/** Cabelo que cabe num capuz: os compridos e volumosos dão lugar ao curtinho. */
const CURTOS = new Set(['nenhum', 'topete', 'curto', 'franjinha', 'espetado', 'undercut', 'bagunca']);
// Cabeça vista do pescoço: centro e raios do osso (cabeca_jogador em personagens.py).
const CY = 0.276, RX = 0.276, RY = 0.254, RZ = 0.252, ZC = -0.004;
function amassa(modo) {
  return (p) => {
    const x = p.x, y = p.y - CY, z = p.z - ZC, d = Math.hypot(x, y, z);
    const osso = 1 / Math.hypot(x / d / RX, y / d / RY, z / d / RZ);
    let t, folga = 0.012;
    const borda = p.y - (0.388 + 0.16 * p.z); // mesma borda de blender/guarda_roupa.py
    if (modo === 'cobre') { t = sobe(-0.012, 0.03, borda); p.some = borda > 0.04; }
    else if (modo === 'topo') { t = sobe(0.17, 0.12, Math.hypot(p.x, p.z)) * sobe(0.36, 0.44, p.y); folga = 0.02; } else if (modo === 'capuz') { t = 1; folga = 0.03; } else if (modo === 'arco') { t = sobe(0.075, 0.03, Math.abs(p.z)) * sobe(0.2, 0.3, p.y); folga = 0.026; } else { t = sobe(0.075, 0.03, Math.abs(borda - 0.01)); folga = 0.036; }
    const alvo = osso + folga;
    if (t <= 0 || d <= alvo) return;
    const k = (d + (alvo - d) * t) / d;
    p.x = x * k; p.y = y * k + CY; p.z = z * k + ZC;
  };
}
/** Corpo mais fino ou mais fofo: muda a barriga e as pernas, nunca ombros, mãos e pés (é onde as ferramentas encostam). */
const engorda = (c) => (p) => { const k = 1 + c * (c > 0 ? 0.17 : 0.13) * sobe(0.27, 0.1, p.y); p.x *= k; p.z *= k; };
const engrossa = (c) => (p) => { const k = 1 + c * (c > 0 ? 0.13 : 0.12) * sobe(-0.27, -0.14, p.y); p.x *= k; p.z *= k; };
const cresce = (e, ox = 0, oy = 0, oz = 0) => (p) => { p.x = p.x * e + (e - 1) * ox; p.y = p.y * e + (e - 1) * oy; p.z = p.z * e + (e - 1) * oz; };
/** Luvas e meias de pelo: a pele depois do punho (ou do tornozelo) vira a terceira cor. */
const calca = (dx, dy, corte) => (p) => { if (p.tipo === PELE && p.x * dx + p.y * dy > corte) p.tipo = COR3; };
const junto = (...fs) => { const l = fs.filter(Boolean); return l.length ? (p) => { for (const f of l) f(p); } : undefined; };

const SAIAO = new Set(['vestido', 'vestido_flor', 'quimono', 'capa_chuva']); // já têm saia: outra, ou um short, atravessaria
const SOB_SAIA = new Set(['bermuda', 'shortinho', 'macaquinho', 'saia', 'saia_longa', 'plissada', 'tule', 'saia_bolinhas', 'hakama']);
const ORELHA = [0.165, 0.423, -0.01], CAUDA = [0, 0.063, -0.095]; // pivôs, a partir da cabeça e do corpo
const VARIANT = /^(hair|top|bottom)_([a-z_]+)$/;
const DONO = { head: 'cabeca', body: 'corpo', armL: 'braco', armR: 'braco', legL: 'perna', legR: 'perna' };

// ---------- as peças novas ----------
let guarda = null; // "<vaga>_<estilo>-<dono>" -> geometria
const vestidos = new Set(); // quem se vestiu antes de as peças chegarem
/** Entrega os modelos já carregados. Quem se vestiu antes se veste de novo. Chamar de novo não custa nada. */
export function usaGuarda(assets) {
  if (guarda || !assets?.has?.('guarda_roupa')) return !!guarda;
  guarda = new Map();
  for (const [nome, o] of Object.entries(assets.make('guarda_roupa').userData.parts)) if (o.isMesh) guarda.set(nome, o.geometry);
  for (const refaz of vestidos) refaz();
  vestidos.clear();
  return true;
}
/** Esta peça usa a segunda cor? (para a tela mostrar só as cores que mudam alguma coisa) */
export function usaCor(slot, estilo, qual = 2, antigas = null) {
  const usa = (g) => marca(g).usa.has(qual);
  for (const d of ['cabeca', 'corpo', 'braco', 'perna']) { const g = guarda?.get(`${slot}_${estilo}-${d}`); if (g && usa(g)) return true; }
  return !!antigas?.(`${slot}_${estilo}`)?.some(usa);
}

/**
 * Prepara um modelo feito por assets.make() com peças trocáveis. Chame ANTES de createRig: as orelhas e a cauda entram no rig.
 * Devolve { apply(look) → look válido, pecas(nome) → geometrias antigas, triangulos } (ou null se o modelo não tiver peças).
 */
export function createOutfit(group, assets = null) {
  if (assets) usaGuarda(assets);
  const owners = new Map(); // parte do rig -> { base, pieces: { 'top_listrada': geo }, chave }
  const found = [];
  group.traverse((o) => { if (o.isMesh && VARIANT.test(o.name) && o.parent?.isMesh) found.push(o); });
  if (!found.length) return null;
  for (const o of found) {
    const owner = o.parent;
    if (!owners.has(owner)) owners.set(owner, { base: owner.geometry, pieces: {}, chave: '' });
    o.updateMatrix();
    const g = o.position.lengthSq() + o.quaternion.x ** 2 + o.quaternion.y ** 2 + o.quaternion.z ** 2 < 1e-12 ? o.geometry : o.geometry.clone().applyMatrix4(o.matrix); // no espaço da parte
    owners.get(owner).pieces[o.name] = g;
    owner.remove(o);
  }
  const parts = group.userData.parts ?? {};
  if (parts.face) parts.face.userData.guarda = { original: parts.face.geometry, feitas: new Map() }; // createFace troca a malha
  const solto = {}; // orelhas e cauda de bicho
  for (const [nome, pai, [x, y, z]] of [['earL', parts.head, ORELHA], ['earR', parts.head, [-ORELHA[0], ORELHA[1], ORELHA[2]]], ['tail', parts.body, CAUDA]]) {
    if (!pai || parts[nome]) continue;
    const m = new Mesh(new BufferGeometry(), toon);
    m.name = nome;
    m.position.set(x, y, z);
    m.visible = false;
    m.castShadow = nome === 'tail';
    m.receiveShadow = true;
    pai.add(m);
    parts[nome] = solto[nome] = m;
  }

  const feitas = new Set(); // geometrias montadas aqui (as outras são do modelo)
  function troca(mesh, chave, guardaChave, itens) {
    if (guardaChave.chave === chave) return;
    guardaChave.chave = chave;
    if (feitas.delete(guardaChave.geo)) guardaChave.geo.dispose();
    const lista = itens.filter((i) => i.geo);
    mesh.visible = lista.length > 0;
    if (!lista.length) return;
    guardaChave.geo = mesh.geometry = monta(lista);
    feitas.add(guardaChave.geo);
  }

  let ultimo = null;
  function apply(look) {
    const L = validLook(look), g = (n) => guarda?.get(n);
    ultimo = L;
    if (!guarda) vestidos.add(refaz);
    const animal = L.focinho !== 'pessoa' && !!guarda;
    // o que não serve para este corpo cede a vez, sem mudar a escolha guardada
    const V = { ...L };
    if (!animal && V.top === 'pelagem') V.top = 'listrada';
    if (!animal && V.bottom === 'pelagem') V.bottom = 'bermuda';
    const modo = CHAPEU[V.chapeu] ?? null;
    if (modo === 'capuz' && !CURTOS.has(V.hair)) V.hair = 'curto';
    if (SAIAO.has(V.top) && SOB_SAIA.has(V.bottom)) V.bottom = '';

    const cor = {};
    const C = (hex) => (cor[hex] ??= srgb(hex));
    const pele = C(animal ? L.pelo : L.pele), corpo = [, C(L.pelo), C(L.pelo2), C(L.pelo3), pele, C(L.sapatoColor)];
    const de = (slot) => (V[slot] === 'pelagem' ? corpo : [, C(L[GUARDA[slot].cor]), C(L[GUARDA[slot].cor2]), C(L.pelo3), pele, C(L.sapatoColor)]);
    const peles = `${animal ? L.pelo : L.pele}${L.pelo}${L.pelo2}${L.pelo3}`;
    const chaveDe = (slot) => `${V[slot]}${L[GUARDA[slot].cor]}${L[GUARDA[slot].cor2]}`;
    const meia = L.meias === 'sim';

    for (const [owner, o] of owners) {
      const dono = DONO[owner.name], itens = [], dir = owner.name.endsWith('R');
      const nova = (nome, cores, mais) => itens.push({ geo: g(`${nome}-${dono}`), cores, espelho: dir, ...mais });
      const veste = (slot, mais) => {
        const nome = `${slot}_${V[slot]}`;
        if (o.pieces[nome]) itens.push({ geo: o.pieces[nome], cores: de(slot), ...mais }); else nova(nome, de(slot), mais);
      };
      let chave = peles;
      if (dono === 'cabeca') {
        chave += [L.focinho, L.orelha, L.mancha, L.cabeca, chaveDe('hair'), chaveDe('chapeu'), chaveDe('oculos')];
        const tam = L.cabeca === 1 ? null : cresce(L.cabeca), t = { molda: junto(tam) };
        const inteira = !!guarda && (animal || V.hair === 'nenhum' || L.orelha !== 'pessoa' || L.mancha !== 'nenhuma');
        if (inteira) {
          nova('cabeca_lisa', corpo, t);
          if (!animal) nova('nariz', corpo, { solta: true, ...t });
          if (L.orelha === 'pessoa' || L.orelha === 'elfo') nova(`orelha_${L.orelha}`, corpo, { solta: true, ...t });
          nova(`focinho_${L.focinho}`, corpo, t);
          nova(`mancha_${L.mancha}`, corpo, t);
        } else itens.push({ geo: o.base, cores: corpo, solta: true, ...t });
        veste('hair', { molda: junto(modo && amassa(modo), tam) });
        veste('chapeu', t);
        veste('oculos', t);
      } else if (dono === 'corpo') {
        chave += [L.corpo, chaveDe('top'), chaveDe('bottom'), chaveDe('costas'), chaveDe('pescoco')];
        const t = { molda: L.corpo ? engorda(L.corpo) : undefined };
        itens.push({ geo: o.base, cores: corpo, ...t });
        for (const s of ['top', 'bottom', 'costas', 'pescoco']) veste(s, t);
      } else if (dono === 'braco') {
        chave += [chaveDe('top'), meia];
        itens.push({ geo: o.base, cores: corpo, molda: meia ? calca(0.407 * (dir ? -1 : 1), -0.914, 0.2) : undefined });
        veste('top');
      } else {
        chave += [L.corpo, chaveDe('bottom'), chaveDe('sapato'), meia];
        const nua = V.sapato !== 'tenis' && !!g('perna_nua-perna');
        const pinta = meia ? calca(0, -1, 0.2) : null;
        if (!nua) itens.push({ geo: o.base, cores: corpo, molda: junto(pinta) });
        else if (V.sapato !== 'descalco') { nova('perna_nua', corpo, { molda: junto(pinta) }); nova(`sapato_${V.sapato}`, de('sapato')); } else if (animal) nova('sapato_pata', corpo, { molda: junto(pinta) });
        else { nova('perna_nua', corpo); nova('sapato_pe', corpo); }
        veste('bottom', { molda: junto(meia && V.bottom === 'pelagem' && calca(0, -1, 0.2), L.corpo && engrossa(L.corpo)) });
      }
      troca(owner, chave, o, itens);
    }
    // orelhas e cauda balançam sozinhas: cada uma é um nó do rig
    for (const nome of ['earL', 'earR']) {
      const m = solto[nome];
      if (m) troca(m, peles + L.orelha + L.cabeca, (m.userData.troca ??= {}), [{ geo: g(`orelha_${L.orelha}-orelha`), cores: corpo, espelho: nome === 'earR', molda: L.cabeca === 1 ? undefined : cresce(L.cabeca, m.userData.x ??= m.position.x, ORELHA[1], ORELHA[2]) }]);
    }
    if (solto.tail) troca(solto.tail, peles + L.cauda, (solto.tail.userData.troca ??= {}), [{ geo: g(`cauda_${L.cauda}-cauda`), cores: corpo }]);

    // rosto: cada focinho tem os seus adesivos
    const face = parts.face;
    if (face) {
      const u = face.userData.guarda;
      let geo = L.focinho === 'pessoa' && L.mancha === 'nenhuma' ? u.original : g(`rosto_${L.focinho}-rosto`) ?? u.original;
      if (L.cabeca !== 1) {
        const k = L.focinho + (geo === u.original) + L.cabeca;
        if (!u.feitas.has(k)) {
          if (u.feitas.size > 12) { for (const q of u.feitas.values()) q.dispose(); u.feitas.clear(); }
          u.feitas.set(k, geo.clone().scale(L.cabeca, L.cabeca, L.cabeca));
        }
        geo = u.feitas.get(k);
      }
      const simples = L.boca === 'normal' && L.bochecha === 'rosada' && L.bochechaColor === DEFAULT_LOOK.bochechaColor;
      face.userData.rosto = [geo, simples ? null : { boca: L.boca, bochecha: L.bochecha, cor: L.bochechaColor }];
      face.userData.veste?.(...face.userData.rosto);
    }
    group.scale.setScalar(L.altura);
    return L;
  }
  const refaz = () => { if (ultimo) apply(ultimo); };
  return {
    apply,
    pecas: (nome) => [...owners.values()].map((o) => o.pieces[nome]).filter(Boolean),
    get triangulos() { let n = 0; group.traverse((o) => { if (o.isMesh && o.visible) n += (o.geometry.index?.count ?? 0) / 3; }); return n; },
    dispose() { for (const q of feitas) q.dispose(); feitas.clear(); vestidos.delete(refaz); },
  };
}
