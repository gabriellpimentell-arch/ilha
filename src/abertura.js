// Abertura da história: acordar na praia (contrato 1.0; docs/prompt/08-ilha-nova.md, seção 1). Dono: movimento.
// main.js chama prepara() antes de a tela clarear (vindo do menu) e toca() quando o jogo começa. Um toque ou tecla pula.
// `state.historia.abriu` só vira verdadeiro no fim: quem fechar no meio vê a cena de novo.
import { cellX, cellZ, clamp, damp } from './core.js';
import { createSparks } from './bag.js';
import { AVISOS, PENSA } from './data/falas-historia.js';

const RAD = Math.PI / 180;
// Segundos da cena. Pálpebras: [instante, quanto estão abertas]; some = passou de 1, não tapam mais nada.
const PALPEBRAS = [[0, 0], [1.6, 0], [2.0, 0.24], [2.4, 0.2], [2.6, 0], [2.9, 0], [3.3, 0.46], [3.65, 0.42], [3.8, 0.08], [3.95, 0.08], [4.9, 1.25]];
const OLHOS = 1.6, ACORDA = 4.1, SUSTO = ACORDA + 1.15, AREIA = ACORDA + 2.42, EM_PE = ACORDA + 4.5, ILHA = EM_PE + 0.15, SOLTA = ILHA + 3;
const JEITO = -52 * RAD; // giro do corpo em relação à câmera: deitado de lado para ela e, sentado, quase de frente
// Planos da câmera. atras: m do quadril para a cabeça; alto: altura olhada; gira: em relação ao lado da ilha.
const PERTO = { dist: 4.1, pitch: 27 * RAD, atras: 0.3, alto: 0.3, gira: 0 };
const CHEGA = { dist: 3.6, pitch: 22 * RAD, atras: 0.15, alto: 0.45, gira: 0.12 }; // aproxima bem devagar
const LONGE = { dist: 8.2, pitch: 13 * RAD, plano: 0.85, atras: 0, alto: 1.7, gira: 0 }; // de pé, com a ilha ao fundo
const DICA = { anda: 2, corre: 12, ficaCorre: 6, fumaca: 10 }; // m andados para a dica sumir, m para a de correr, s dela na tela, s até a da fumaça

const suave = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
function trilha(k, t) {
  let i = 1;
  while (i < k.length - 1 && t > k[i][0]) i++;
  const [t0, a] = k[i - 1], [t1, b] = k[i];
  return a + (b - a) * suave((t - t0) / (t1 - t0));
}

/** As pálpebras: um olho que se abre no escuro, por cima de tudo, só enquanto a cena dura. */
function criaVeu() {
  if (typeof document === 'undefined') return { abre() {}, dica() {}, tira() {} };
  const veu = document.createElement('div'), olho = document.createElement('div'), pula = document.createElement('div'), cor = '#1d1310';
  veu.id = 'palpebras';
  veu.style.cssText = 'position:fixed;inset:0;z-index:60;overflow:hidden;touch-action:none;cursor:pointer';
  olho.style.cssText = `position:absolute;left:-60%;width:220%;border-radius:50%;box-shadow:0 0 0 200vmax ${cor},inset 0 0 38px 16px ${cor}`;
  pula.textContent = 'Toque para pular';
  pula.style.cssText = 'position:absolute;right:max(18px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));color:#fff7e6;font-weight:700;font-size:15px;'
    + 'opacity:0;transition:opacity .5s;text-shadow:0 1px 4px rgba(40,24,16,.8);pointer-events:none';
  veu.append(olho, pula);
  document.body.append(veu);
  return {
    /** 0 = fechado; perto de 1, a tela quase toda; acima de 1,2 não tapa mais nada. */
    abre(k) {
      const alt = Math.max(0, k) * 170; // % da altura da tela
      olho.style.height = `${alt}%`;
      olho.style.top = `${50 - alt / 2}%`;
      olho.style.visibility = k >= 1.2 ? 'hidden' : 'visible';
      veu.style.background = k < 0.02 ? cor : 'none';
    },
    dica(on) { pula.style.opacity = on ? 0.8 : 0; },
    tira() { veu.remove(); },
  };
}

export function createAbertura(ctx) {
  const h = ctx.state.historia ?? null;
  let veu = null, tocando = false, t = 0, ok = null, pronto = false;
  let olhos = false, sentou = false, areia = false, ilha = false; // o que já aconteceu nesta cena
  let siri = null, graos = null;
  let yaw = 0;
  let dicas = null; // { andou, t, x, z, ... } depois da cena

  /** A câmera fica do lado oposto da prefeitura: ao fundo aparecem a ilha e a fumaça da chaleira. */
  function rumo() {
    const { x, z } = ctx.player.pos, b = ctx.world.building('townhall')?.door ?? ctx.world.house.door;
    return clamp(Math.atan2(x - cellX(b.cx), z - cellZ(b.cz)), -0.9, 0.9);
  }

  /** Põe o jogador deitado na areia e fecha os olhos da tela. */
  function prepara() {
    if (pronto || !h || h.abriu) return;
    pronto = true;
    const { player, world } = ctx, { spawn } = world;
    veu = criaVeu();
    veu.abre(0);
    yaw = rumo();
    player.teleport(cellX(spawn.cx), cellZ(spawn.cz), yaw + JEITO);
    yaw = rumo();
    player.locked = true;
    player.rig.play('deitado');
    fazSiri();
  }

  // ---------- o caranguejo que encara ----------
  function fazSiri() {
    if (!ctx.assets.has('caranguejo')) return;
    const g = ctx.assets.make('caranguejo'), { pos, rot } = ctx.player;
    const cx = pos.x - Math.sin(rot) * 0.62, cz = pos.z - Math.cos(rot) * 0.62; // onde está a cabeça
    const lado = yaw + 58 * RAD; // na frente dela, um pouco para a direita da tela
    g.position.set(cx + Math.sin(lado) * 0.72, 0, cz + Math.cos(lado) * 0.72);
    g.rotation.y = Math.atan2(cx - g.position.x, cz - g.position.z);
    ctx.scene.add(g);
    siri = { g, parts: g.userData.parts ?? {}, x: g.position.x, z: g.position.z, rot: g.rotation.y, foge: 0, vx: 0, vz: 0 };
  }
  function anda(o, eixo, v) { if (o) { o.userData.base ??= o.rotation[eixo]; o.rotation[eixo] = o.userData.base + v; } }
  function updateSiri(dt) {
    if (!siri) return;
    const { g, parts } = siri, medo = t > SUSTO;
    let pe = 0, garra, pulo = 0;
    if (!medo) {
      // olha para um lado, para o outro, e estala as garras
      garra = 0.25 + 0.35 * Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 1.3) > -0.2 ? 1 : 0);
      g.rotation.y = siri.rot + 0.16 * Math.sin(t * 1.7);
      const chega = suave((t - 2.9) / 0.5) * 0.12; // dá um passinho para ver melhor
      siri.px = siri.x + Math.sin(siri.rot) * chega;
      siri.pz = siri.z + Math.cos(siri.rot) * chega;
      pe = t > 2.9 && t < 3.4 ? Math.sin(t * 26) : 0;
    } else {
      const s = t - SUSTO;
      garra = 0.85;
      pulo = s < 0.3 ? 0.16 * Math.sin((s / 0.3) * Math.PI) : 0;
      if (s > 0.36) { // corre de lado, para longe
        if (!siri.foge) {
          siri.foge = 1;
          const a = yaw + 98 * RAD;
          siri.vx = Math.sin(a) * 2.9;
          siri.vz = Math.cos(a) * 2.9;
          siri.vira = a - Math.PI / 2;
        }
        g.rotation.y = damp(g.rotation.y, siri.vira, 14, dt);
        siri.px += siri.vx * dt;
        siri.pz += siri.vz * dt;
        pe = Math.sin(t * 34);
      }
      if (s > 2.4) { tiraSiri(); return; }
    }
    g.position.set(siri.px, Math.max(0.24, ctx.world.groundY(siri.px, siri.pz)) + pulo, siri.pz);
    anda(parts.clawL, 'x', -garra); anda(parts.clawR, 'x', -garra);
    anda(parts.legL, 'z', pe * 0.35); anda(parts.legR, 'z', pe * 0.35);
  }
  function tiraSiri() { siri?.g.removeFromParent(); siri = null; }

  // ---------- a cena ----------
  /** Plano da câmera em volta do jogador: PERTO olha para o meio do corpo deitado. */
  function cena(p, s) {
    const { pos, rot } = ctx.player, { atras, alto, gira, ...o } = p;
    o.dist *= ctx.device?.quadro.longe ?? 1; // tela em pé: afasta
    return ctx.cam.cena({ ...o, x: pos.x - Math.sin(rot) * atras, z: pos.z - Math.cos(rot) * atras, y: pos.y + alto, yaw: yaw + gira }, { s });
  }
  function toca() {
    if (!h || h.abriu) return Promise.resolve();
    if (tocando) return new Promise((r) => { const antes = ok; ok = () => { antes?.(); r(); }; });
    prepara();
    tocando = true;
    t = 0;
    ctx.ui.hide?.();
    ctx.audio.play('ondas');
    cena(PERTO, 0);
    cena(CHEGA, 7);
    window.addEventListener('pointerdown', toque, true);
    window.addEventListener('keydown', toque, true);
    return new Promise((r) => { ok = r; });
  }
  function toque(e) {
    if (e.type === 'keydown' && (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Shift')) return;
    e.stopImmediatePropagation(); // nada do jogo responde durante a cena
    if (e.cancelable) e.preventDefault();
    ctx.audio.unlock();
    if (t > 0.8) pula(); // o toque que começou o jogo não conta
  }

  /** Fim da cena, por bem ou por pressa: o jogador está de pé e manda. */
  function acaba(volta) {
    if (!tocando) return;
    tocando = false;
    window.removeEventListener('pointerdown', toque, true);
    window.removeEventListener('keydown', toque, true);
    const { player } = ctx, { rig } = player;
    if (['deitado', 'acordar'].includes(rig.playing)) rig.stop();
    rig.mood(null);
    player.locked = false;
    tiraSiri();
    ctx.cam.cena(null, { s: volta });
    ctx.ui.show();
    if (!ilha) ctx.ui.pensa?.(PENSA.acordou);
    veu?.tira();
    veu = null;
    h.abriu = true;
    ctx.events.emit('acordou', {});
    dicas = { t: 0, andou: 0, x: player.pos.x, z: player.pos.z, fase: 0, correu: 0, fumaca: false };
    ctx.ui.dica?.('andar', ctx.device?.toque ? AVISOS.andar_toque : AVISOS.andar);
    ok?.();
    ok = null;
  }
  function pula() { acaba(0.5); }

  function updateCena(dt) {
    const { player } = ctx;
    t += dt;
    veu.abre(trilha(PALPEBRAS, t));
    veu.dica(t > 2 && t < ILHA);
    if (!olhos && t >= OLHOS) { olhos = true; ctx.audio.play('olhos'); }
    if (!sentou && t >= ACORDA) { sentou = true; player.rig.play('acordar'); }
    if (!areia && t >= AREIA) { areia = true; voaAreia(); }
    if (!ilha && t >= ILHA) { // de pé: vira-se para a ilha e a câmera recua para mostrar a fumaça ao longe
      ilha = true;
      const b = ctx.world.building('townhall')?.door ?? ctx.world.house.door;
      player.lookAt(cellX(b.cx), cellZ(b.cz));
      ctx.ui.show();
      ctx.ui.pensa?.(PENSA.acordou);
      cena(LONGE, 1.7);
    }
    if (areia && t < AREIA + 0.55 && Math.floor(t / 0.13) !== Math.floor((t - dt) / 0.13)) voaAreia();
    updateSiri(dt);
    if (t >= SOLTA) acaba(1.6);
  }
  function voaAreia() {
    if (!graos) { graos = createSparks(36); ctx.scene.add(graos.mesh); }
    const { pos } = ctx.player;
    graos.burst(pos.x, pos.y + 0.78, pos.z, 9, '#f0d592', 0.95);
  }

  // ---------- as primeiras dicas ----------
  function updateDicas(dt) {
    const d = dicas, { pos } = ctx.player;
    d.t += dt;
    const passo = Math.hypot(pos.x - d.x, pos.z - d.z);
    if (passo < 1) d.andou += passo; // teleporte não conta
    d.x = pos.x;
    d.z = pos.z;
    if (d.fase === 0 && d.andou > DICA.anda) { d.fase = 1; ctx.ui.dica?.('andar', null); }
    if (d.fase === 1 && d.andou > DICA.corre) {
      d.fase = ctx.device?.toque || d.correu > 1 ? 3 : 2; // no toque, é só levar o dedo mais longe
      d.t2 = d.t;
      if (d.fase === 2) ctx.ui.dica?.('correr', AVISOS.correr);
    }
    if (ctx.input.run && passo > 0) d.correu += dt;
    if (d.fase === 2 && (d.correu > 1 || d.t - d.t2 > DICA.ficaCorre)) { d.fase = 3; ctx.ui.dica?.('correr', null); }
    if (!d.fumaca && d.t > DICA.fumaca) {
      d.fumaca = true;
      if (ctx.mode === 'fora' && ctx.historia.parado) ctx.ui.pensa?.(PENSA.fumaca);
    }
    if (d.fase === 3 && d.fumaca) dicas = null;
  }

  return {
    get deve() { return !!h && !h.abriu; },
    /** A cena está na tela agora? */
    get tocando() { return tocando; },
    prepara, toca, pula,
    update(dt) {
      if (tocando) updateCena(dt);
      else if (dicas) updateDicas(dt);
      if (graos) {
        graos.update(dt);
        if (!graos.mesh.visible && !tocando) { graos.mesh.removeFromParent(); graos.mesh.geometry.dispose(); graos.mesh.material.dispose(); graos = null; }
      }
    },
  };
}
