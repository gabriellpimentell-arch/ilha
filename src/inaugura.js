// Obra pronta: a câmera vai à fachada por uns 3 s e volta ao jogador, que pode ter entregado o material pelos fundos. Dono: movimento.
// Quem chama é props.js. A prefeitura e a casa não passam por aqui: têm cena com fala em historia.js (celebra).
import { cellX, cellZ, clamp } from './core.js';
import { doorOf, footprint, frontOf, lotOf } from './data/buildings.js';
import { MOMENTOS } from './data/falas-historia.js';

const COM_FALA = new Set(Object.values(MOMENTOS).map((m) => m.ve)); // construções com cena própria
const ESPERA = 0.12, LIVRE = 2;            // s até começar; s que ela ainda espera a tela ficar livre
const VAI = 0.7, FICA = 2.9, VOLTA = 0.8;  // s de viagem, s até ir embora (com a ida), s da volta
const PITCH = 0.42;                        // mais baixa que a de sempre: mostra a frente, não o telhado

export function createInaugura(ctx) {
  let fila = null, cena = null, t = 0;

  function solta(s = VOLTA) {
    if (!cena) return;
    cena = null;
    window.removeEventListener('pointerdown', toque, true);
    window.removeEventListener('keydown', toque, true);
    ctx.player.locked = false;
    ctx.cam.cena(null, { s });
  }
  /** Um toque ou tecla pula. A tecla de andar também vale para andar. */
  function toque(e) {
    if (e.type === 'keydown' && (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Shift')) return;
    if (t < 0.25) return; // o toque que entregou o material não conta
    if (e.type !== 'keydown' || !/^(Key[WASD]|Arrow)/.test(e.code)) {
      e.stopImmediatePropagation();
      if (e.cancelable) e.preventDefault();
    }
    solta(0.4);
  }
  const ocupado = () => ctx.mode !== 'fora' || ctx.switching || ctx.ui?.isOpen || ctx.player.locked || ctx.editor?.ativo || ctx.cam.emCena;

  function comeca({ obj, topo }) {
    const lote = lotOf(obj), media = (i) => lote.reduce((s, c) => s + c[i], 0) / lote.length;
    const [fx, fz] = frontOf(obj), { w, d } = footprint(obj), { cx, cz } = doorOf(obj), frente = Math.max(fx ? d : w, 2);
    const x = cellX(media(0)), z = cellZ(media(1)), chao = ctx.world.topY(cx, cz);
    cena = { x: cellX(cx) + fx * 0.6, y: chao, z: cellZ(cz) + fz * 0.6 };
    t = 0;
    ctx.player.locked = true;
    ctx.player.lookAt(x, z);
    window.addEventListener('pointerdown', toque, true);
    window.addEventListener('keydown', toque, true);
    const dist = clamp(4.5 + frente * 1.15 + topo * 0.9, 8, 14) * (ctx.device?.quadro?.longe ?? 1);
    ctx.cam.cena({ x, z, y: chao + clamp(topo * 0.36, 0.5, 1.3), dist, pitch: PITCH, yaw: Math.atan2(fx, fz) }, { s: VAI });
  }

  return {
    /** topo: altura da construção, em m. */
    mostra(obj, topo) { if (ctx.cam?.cena && !COM_FALA.has(obj.type)) fila = { obj, topo, t: 0 }; },
    /** Ponto da fachada que tem de aparecer enquanto a cena dura (props.js abre um furo no que estiver na frente dele); senão, null. */
    get ponto() { return cena; },
    update(dt) {
      if (cena) {
        t += dt;
        if (t >= FICA) solta();
        else if (ctx.mode !== 'fora' || ctx.editor?.ativo || !ctx.cam.emCena) solta(0);
        return;
      }
      if (!fila) return;
      fila.t += dt;
      if (fila.t < ESPERA) return;
      if (!ocupado()) { const f = fila; fila = null; if (ctx.world.find(f.obj.id)) comeca(f); } else if (fila.t > LIVRE) fila = null;
    },
  };
}
