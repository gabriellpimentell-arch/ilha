// Ícones do jogo: SVG desenhados por código, todos pintados com os mesmos pincéis (icones/pincel.js).
// Os desenhos moram em src/icones/*.js; aqui ficam só a montagem do SVG e o que o resto do jogo usa.
import { KINDS } from './core.js';
import { DESENHOS, G, O, R, V, bri, nuvem, par, pinta } from './icones/pincel.js';
import './icones/frutas.js';
import './icones/comidas.js';
import './icones/flores.js';
import './icones/achados.js';
import './icones/bichos.js';
import './icones/ferramentas.js';
import './icones/interface.js';
import './icones/horta.js';
import './icones/historia.js';
import './icones/obras.js';
import { PISOS } from './icones/pisos.js';

/** Sombra no chão: raio. Sem o id = 21; 0 = símbolo, sem chão (os bloquinhos já trazem a deles). */
const CHAO = {
  ui_heart: 0, ui_heart_half: 0, ui_heart_empty: 0, ui_empty: 0, ui_new: 0, ui_girar_esq: 0, ui_girar_dir: 0, areia_estelar: 24, parasol: 0,
  strawberry: 13, sorvete: 9, bouquet: 13, banana: 17, ambar: 16, shell: 17, fish_lua: 17, tool_shovel: 14, tool_net: 15, tool_rod: 15, tool_hoe: 14, hoe: 14, ui_sword: 14,
  bicho_borboleta: 11, bicho_borboleta_azul: 11, bicho_abelha: 14, bicho_libelula: 12, bicho_vagalume: 13, fish_sardinha: 16, fish_dourado: 15, fish_palhaco: 16, fish_tilapia: 16, fish_baiacu: 16,
  ui_edit: 12, ui_check: 15, ui_music: 18, ui_play: 15, ui_leaf: 14, ui_sun: 0, ui_sol: 0, ui_moon: 0, ui_ameno: 0, ui_chuva: 0, ui_neve: 0, ui_primavera: 14, ui_outono: 10, ui_verao: 0, ui_inverno: 0, ed_mover: 12, ed_desfazer: 16,
  ui_raise: 0, ui_lower: 0, ui_floor: 0, ed_terra: 0, ed_praia: 0, ed_agua: 0, ed_subir: 0, ed_descer: 0, ed_piso: 0, ed_ponte: 0, ed_sem_ponte: 0,
  galho: 17, cenoura: 15, milho: 16, prego: 13, fibra: 16, tool_axe: 14, axe: 14, tool_pick: 14, pick: 14, shovel: 14, rod: 15, net: 15, ui_fazer: 17, ui_martelo: 14, ui_gota: 0, ui_gota_vazia: 0, ui_ilha_vila: 0, ui_ilha_historia: 0,
  pa_land: 0, pa_lower: 0, pa_floor: 0, pa_beach: 0, pa_raise: 0, piso_pedra: 0, piso_madeira: 0, piso_fino: 0, ui_barco: 0, ponte: 0,
};
/** O desenho num SVG solto. Cada ícone vai para a página como imagem, então os ids (`§`) nunca se encontram. */
const solto = (corpo, px) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(.8 .8) scale(.725)">${corpo.replaceAll('§', 'i0_')}</g></svg>`;
const endereco = (svg) => `data:image/svg+xml;charset=utf-8,${svg.replaceAll('"', "'").replace(/[%#<>&]/g, encodeURIComponent)}`;
const corpos = new Map();
function corpo(chave, desenha, r = 21) {
  if (!corpos.has(chave)) {
    const [defs, s] = pinta(() => (r ? nuvem(33, 58.6, r * 1.3, '#4a2440', 5, 0.42) + nuvem(33, 58.8, r * 0.8, '#4a2440', 3, 0.4) : '') + desenha());
    corpos.set(chave, `<defs>${defs}</defs>${s}`);
  }
  return corpos.get(chave);
}
const tem = (id) => Object.hasOwn(DESENHOS, id);
/** Reserva para ids sem desenho: um pacotinho de presente. */
const PACOTE = () => R(9, 27, 46, 32, 5, '#e3a964') + R(6, 18, 52, 13, 4, '#f3c380') + V('M27 18h10v41H27z', '#f0503f', { b: 0.6 }) + par(32, () => V('M32 18C28 5 13 4 14 12.5c1 6.5 12 6.5 18 5.5z', '#f0503f', { b: 0.6 })) + O(32, 17.5, 3.5, '#f0503f', 3.5, { b: 0.4 }) + bri('M14 36v13');

const vetores = new Map(), fotos = new Map();
/** Endereço (data URL) do desenho: a foto, se já foi tirada, ou o próprio SVG. */
function figura(chave, desenha, r) {
  if (fotos.has(chave)) return fotos.get(chave);
  if (!vetores.has(chave)) {
    vetores.set(chave, endereco(solto(corpo(chave, desenha, r), 256)));
    if (tardios.delete(chave)) fotografa([chave]);
  }
  return vetores.get(chave);
}
/** SVG de fora com uma imagem só: a mochila tem 60 ícones de ~150 traços, e assim a página não carrega 10 mil elementos. */
const envelope = (url, px) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 48 48" aria-hidden="true"><image width="48" height="48" decoding="sync" href="${url}"/></svg>`;

/** Ícone como texto SVG, para pôr dentro da página. */
export const icon = (id, px = 40) => envelope(tem(id) ? figura(id, DESENHOS[id], CHAO[id]) : figura('?', PACOTE), px);

const urls = new Map();
/** Ícone como data URL de 128 px (serve para <img> e para textura). */
export function iconURL(id) {
  if (!urls.has(id)) urls.set(id, endereco(solto(tem(id) ? corpo(id, DESENHOS[id], CHAO[id]) : corpo('?', PACOTE), 128)));
  return urls.get(id);
}

/** Ids com desenho próprio (para testes). */
export const ICON_IDS = Object.keys(DESENHOS);

/** Amostra do piso k (índice em KINDS). */
export function kindIcon(k, px = 40) {
  const d = KINDS[k];
  if (!d) return icon('ui_empty', px);
  const desenho = PISOS[d.id] ?? (d.grama ? PISOS.grama : PISOS.caminho);
  return envelope(figura(`kind:${d.id}`, () => G('translate(0 4)', desenho(d.cor)), 0), px);
}

const fila = [];
let tirando = false;
/** Os desenhos da Ilha do Recomeço (de `beterraba` em diante) só entram na fila quando alguém os pede: na vila não custam nada. */
const tardios = new Set();
/**
 * Tira a foto dos ícones aos poucos, só nas folgas do navegador: a primeira abertura da mochila não engasga.
 * Sem folga (ou sem suporte), nada muda: o SVG serve do mesmo jeito.
 */
function fotografa(ids) {
  fila.push(...ids);
  if (tirando || typeof document === 'undefined' || typeof requestIdleCallback !== 'function') return;
  tirando = true;
  const proxima = () => (fila.length ? requestIdleCallback(async (folga) => {
    if (folga.timeRemaining() < 6) return void setTimeout(proxima, 250);
    const id = fila.shift();
    try {
      const img = new Image();
      img.src = figura(id, DESENHOS[id], CHAO[id]);
      await img.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      c.getContext('2d').drawImage(img, 0, 0, 256, 256);
      const foto = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.93));
      const leitor = new FileReader();
      leitor.onload = () => { fotos.set(id, leitor.result); vetores.delete(id); };
      leitor.readAsDataURL(foto);
    } catch { /* fica com o SVG */ }
    setTimeout(proxima, 40);
  }) : void (tirando = false));
  proxima();
}
const daHistoria = ICON_IDS.indexOf('beterraba');
ICON_IDS.slice(daHistoria).forEach((id) => tardios.add(id));
fotografa(ICON_IDS.slice(0, daHistoria).filter((id) => !/^ed_/.test(id)));
