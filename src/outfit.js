// Visual do jogador (guarda-roupa): olhos, penteado, blusa e calça com cor.
// Os olhos são desenho (face.js): apply() devolve o look e quem chamou passa a rig.face.setStyle.
// As peças vêm do GLB como filhos das partes do rig ("hair_<estilo>", "top_<estilo>", "bottom_<estilo>"),
// pintadas em cinza. Aqui a peça escolhida é recolorida e juntada à malha da parte: o número de
// desenhos por quadro não muda.
import { Color } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
export const DEFAULT_LOOK = {
  eyes: 'redondo', eyesColor: '#6b4030',
  hair: 'topete', hairColor: '#a9683f', top: 'listrada', topColor: '#ffcf5a', bottom: 'bermuda', bottomColor: '#4f7fb5',
};

/** Visual válido a partir de qualquer coisa (save velho ou estragado volta ao padrão, campo a campo). */
export function validLook(raw) {
  const out = { ...DEFAULT_LOOK };
  if (!raw || typeof raw !== 'object') return out;
  for (const slot of LOOK_SLOTS) {
    const L = LOOK[slot];
    if (L.estilos.some(([id]) => id === raw[slot])) out[slot] = raw[slot];
    if (L.cores.some(([hex]) => hex === raw[L.cor])) out[L.cor] = raw[L.cor];
  }
  return out;
}

const VARIANT = /^(hair|top|bottom)_([a-z_]+)$/;
// O vestido já tem saia: por cima de outra saia, as duas se atravessariam.
const HIDDEN = (L) => L.top === 'vestido' && L.bottom.startsWith('saia');
const tmp = new Color(), white = new Color(1, 1, 1);

/**
 * Cinza (no espaço sRGB) vira a cor: 0,8 = a própria cor, abaixo escurece, acima vai até o branco.
 * Outras cores (pele, fita, sapato) ficam como estão.
 */
function recolor(geo, hex) {
  const col = geo.attributes.color;
  if (!col) return geo;
  const base = new Color(hex).convertLinearToSRGB(); // conta feita em sRGB, como na pintura
  for (let i = 0; i < col.count; i++) {
    tmp.setRGB(col.getX(i), col.getY(i), col.getZ(i)).convertLinearToSRGB(); // o GLB guarda linear
    if (Math.abs(tmp.r - tmp.g) > 0.02 || Math.abs(tmp.g - tmp.b) > 0.02) continue;
    const v = tmp.g;
    if (v <= 0.8) tmp.copy(base).multiplyScalar(v / 0.8);
    else tmp.copy(base).lerp(white, Math.min(1, (v - 0.8) / 0.2));
    tmp.convertSRGBToLinear();
    col.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  col.needsUpdate = true;
  return geo;
}

/**
 * Prepara um modelo feito por assets.make() com peças trocáveis.
 * Devolve { apply(look) → look válido } (ou null se o modelo não tiver peças).
 */
export function createOutfit(group) {
  const owners = new Map(); // parte do rig -> { base, pieces: { 'top_listrada': geo } }
  const found = [];
  group.traverse((o) => { if (o.isMesh && VARIANT.test(o.name) && o.parent?.isMesh) found.push(o); });
  if (!found.length) return null;
  for (const o of found) {
    const owner = o.parent;
    if (!owners.has(owner)) owners.set(owner, { base: owner.geometry, pieces: {} });
    o.updateMatrix();
    const g = o.geometry.clone().applyMatrix4(o.matrix); // no espaço da parte
    owners.get(owner).pieces[o.name] = g;
    owner.remove(o);
  }

  const cache = new Map(); // parte + peça + cor -> geometria recolorida
  function piece(owner, name, hex, src) {
    const key = owner.uuid + name + hex; // a manga e a blusa têm o mesmo nome em partes diferentes
    if (!cache.has(key)) cache.set(key, recolor(src.clone(), hex));
    return cache.get(key);
  }

  let built = [];
  function apply(look) {
    const L = validLook(look);
    for (const g of built) g.dispose();
    built = [];
    for (const [owner, { base, pieces }] of owners) {
      const list = [base];
      for (const slot of LOOK_SLOTS) {
        if (slot === 'bottom' && HIDDEN(L)) continue;
        const name = `${slot}_${L[slot]}`;
        if (pieces[name]) list.push(piece(owner, name, L[LOOK[slot].cor], pieces[name]));
      }
      const merged = list.length > 1 ? mergeGeometries(list) : base;
      if (!merged) throw new Error('Peças do guarda-roupa incompatíveis');
      if (merged !== base) built.push(merged);
      owner.geometry = merged;
    }
    return L;
  }
  return { apply };
}
