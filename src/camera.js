// Câmera: segue o jogador de longe; dentro de casa enquadra a sala inteira (menos na sala aberta, o deserto); no menu, passeia pela ilha.
// Campo de visão e afastamento por formato de tela vêm de ctx.device.quadro.
import * as THREE from 'three';
import { cellX, cellZ, clamp, damp, lerp } from './core.js';
import { focusUniform } from './material.js';

const FOV = 35; // o de telas deitadas; em pé abre mais
const RAD = Math.PI / 180;
const PITCH = 42 * RAD, PITCH_LUTA = 50 * RAD; // no deserto olha mais de cima: a cabeça do jogador não esconde o monstrinho
const ZOOM_MIN = 7, ZOOM_MAX = 18;
const ROOM_TOP = 2.1; // altura da sala que precisa aparecer
const LOOK_Y = 0.6;
const EM_PE = 0.68; // sala em tela em pé: fração da distância que mostraria a largura toda

/** Passeio do menu: mais baixa que no jogo, para o céu aparecer. Lugares por nome em world.points (os que não existem são pulados). */
const PASSEIO = {
  lugares: ['vila', 'lago', 'pomar', 'bosque', 'jardim', 'praia', 'praiaLeste'], comeco: 'vila',
  vel: 0.9, pitch: 31 * RAD, dist: 12.5, vai: 1.2, // m/s; inclinação; distância e quanto ela vai e volta
  norte: 2, // olha um pouco ao norte de cada lugar, onde ficam as fachadas
  dentro: 0.82, // encolhe a volta para o meio da ilha: menos mar vazio (o começo, na praça, fica onde está)
  telhado: { pitch: 37 * RAD, perto: 0.78 }, // com um prédio na frente: olha mais de cima e passa rente a ele
  lado: 0.22, // telas deitadas: a cena vai para a direita do menu (fração da distância)
};
const suave = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export function createCam(ctx) {
  const cam = ctx.camera;

  let pitch = PITCH;
  let wanted = 11;              // zoom escolhido
  let x = 0, y = 0, z = 0;      // ponto olhado
  let dist = 11;
  let aheadX = 0, aheadZ = 0;   // adianto na direção do movimento
  let lastX = 0, lastZ = 0;
  let mode = null;
  let focusOn = null;
  let abalo = 0, abaloT = 0;    // tremida: m e s
  const solto = () => mode !== 'dentro' || !!ctx.interior?.aberto; // segue o jogador (na ilha e no deserto)

  const inclina = () => (mode === 'dentro' && ctx.interior?.aberto ? PITCH_LUTA : PITCH);

  /** Distância mínima para os 8 cantos da sala caberem na tela. Em pé, chega mais perto e corta os lados: a câmera acompanha o jogador. */
  function roomDistance() {
    const { x: rx, z: rz } = ctx.interior.size; // até as paredes
    const tv = Math.tan((cam.fov * RAD) / 2), th = tv * cam.aspect;
    const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
    const corte = cam.aspect < 0.8 ? EM_PE : 1;
    let d = 0;
    for (let i = 0; i < 8; i++) {
      const px = (rx + 0.15) * (i & 1 ? 1 : -1);
      const py = (i & 2 ? ROOM_TOP : 0) - LOOK_Y;
      const pz = i & 4 ? rz : -rz - 0.15;
      const depth = -py * SIN - pz * COS; // positivo = mais longe da câmera
      const up = py * COS - pz * SIN;
      d = Math.max(d, (Math.abs(px) / th - depth) * corte, Math.abs(up) / tv - depth);
    }
    return d * 1.04;
  }

  const target = { x: 0, y: 0, z: 0, dist: 11 };
  function aim() {
    const p = ctx.player.pos;
    if (!solto()) {
      target.dist = Math.max(cam.aspect < 0.8 ? 7 : 9.5, roomDistance());
      const vista = Math.tan((cam.fov * RAD) / 2) * cam.aspect * target.dist; // metade da largura que aparece no meio da sala
      const sobra = Math.max(0, ctx.interior.size.x + 0.15 - vista);
      target.x = clamp(p.x, -sobra, sobra);
      target.y = LOOK_Y;
      target.z = 0;
    } else {
      target.x = p.x + aheadX;
      target.y = p.y + LOOK_Y;
      target.z = p.z + aheadZ;
      target.dist = wanted * (ctx.device?.quadro.longe ?? 1); // tela em pé: afasta para não ficar estreito demais
      if (mode === 'dentro') { // na beirada do deserto a câmera para antes e mostra menos duna
        const { x: rx, z: rz } = ctx.interior.size;
        target.x = clamp(target.x, 5 - rx, rx - 5);
        target.z = clamp(target.z, 3 - rz, rz - 6); // na chegada, mostra o caminho e não a duna de trás
      }
    }
    if (focusOn) {
      target.x = focusOn.x;
      target.y = focusOn.y - 0.3; // deixa espaço para a caixa de conversa embaixo
      target.z = focusOn.z;
      target.dist = focusOn.dist ?? Math.max(6.5, target.dist * 0.65);
    }
  }

  function place() {
    const f = abalo * abaloT / 0.22, tx = Math.sin(abaloT * 95) * f, ty = Math.sin(abaloT * 71 + 1) * f * 0.7;
    cam.position.set(x + tx, y + ty + Math.sin(pitch) * dist, z + Math.cos(pitch) * dist);
    cam.lookAt(x + tx, y + ty, z);
    focusUniform.value = Math.max(4, dist - 2); // a curva do mundo começa 2 m antes do ponto olhado, em qualquer zoom
  }

  /** Campo de visão do formato da tela atual. */
  function lens() {
    cam.fov = ctx.device?.quadro.fov ?? FOV;
    cam.updateProjectionMatrix();
  }
  lens();

  function snap() {
    mode = ctx.mode;
    pitch = inclina();
    aheadX = aheadZ = 0;
    lastX = ctx.player.pos.x;
    lastZ = ctx.player.pos.z;
    aim();
    ({ x, y, z, dist } = target);
    place();
  }

  // ---------- passeio do menu e chegada ao jogador ----------
  let voo = null; // { rota, len, u, t } passeando; { de, t, dur, ok } chegando
  const lugar = new THREE.Vector3();

  /** Volta fechada pelos lugares bonitos, na ordem em que ficam em volta do centro (o caminho não se cruza). */
  function fazRota() {
    const { points, spawn, building } = ctx.world, chafariz = building('fountain')?.obj;
    const p = PASSEIO.lugares.filter((n) => points[n]).map((n) => ({ n, x: cellX(points[n].cx), z: cellZ(points[n].cz) - PASSEIO.norte }));
    const praca = p.find((q) => q.n === PASSEIO.comeco);
    if (praca && chafariz) praca.x = cellX(chafariz.cx + 1); // começa com o chafariz no meio da vista
    if (p.length < 3) for (const [a, b] of [[0, 0], [7, 0], [3, -5]]) p.push({ x: cellX(spawn.cx + a), z: cellZ(spawn.cz + b) });
    const mx = p.reduce((s, q) => s + q.x, 0) / p.length, mz = p.reduce((s, q) => s + q.z, 0) / p.length;
    for (const q of p) if (q.n !== PASSEIO.comeco) { q.x = lerp(mx, q.x, PASSEIO.dentro); q.z = lerp(mz, q.z, PASSEIO.dentro); }
    p.sort((a, b) => Math.atan2(a.z - mz, a.x - mx) - Math.atan2(b.z - mz, b.x - mx));
    const i = Math.max(0, p.findIndex((q) => q.n === PASSEIO.comeco));
    const rota = new THREE.CatmullRomCurve3([...p.slice(i), ...p.slice(0, i)].map((q) => new THREE.Vector3(q.x, 0, q.z)), true, 'centripetal');
    rota.arcLengthDivisions = 400;
    return rota;
  }

  /** Um telhado entre a câmera e o ponto olhado taparia a vista. */
  function tapado() {
    const meia = 3 + 3 * clamp(cam.aspect, 0.4, 1.6), camX = lugar.x - 2 * clamp(cam.aspect - 1, 0, 1);
    return ctx.world.buildings.some(({ def, obj }) => {
      const dx = cellX(obj.cx) + def.w / 2 - 0.5 - camX, norte = cellZ(obj.cz) - 0.5 - lugar.z;
      return def.acao && Math.abs(dx) < meia + def.w / 2 && norte > 1.5 && norte < 11;
    }) ? 1 : 0;
  }

  function passeia(dt, ja = false) {
    voo.u = (voo.u + (dt * PASSEIO.vel) / voo.len) % 1;
    voo.t += dt;
    voo.rota.getPointAt(voo.u, lugar);
    if (!ja) { // arredonda as esquinas do caminho
      lugar.x = damp(voo.x, lugar.x, 0.7, dt);
      lugar.z = damp(voo.z, lugar.z, 0.7, dt);
    }
    voo.x = lugar.x;
    voo.z = lugar.z;
    voo.alvo = damp(voo.alvo, tapado(), 0.9, dt); // duas suavizações seguidas: começa e termina sem tranco
    voo.alto = ja ? voo.alvo = tapado() : damp(voo.alto, voo.alvo, 0.9, dt);
    dist = (PASSEIO.dist + Math.sin(voo.t * 0.13) * PASSEIO.vai) * lerp(1, ctx.device?.quadro.longe ?? 1, 0.7)
      * lerp(1, PASSEIO.telhado.perto, voo.alto);
    x = lugar.x - dist * PASSEIO.lado * clamp(cam.aspect - 1, 0, 1);
    z = lugar.z;
    const chao = Math.max(0.4, ctx.world.groundY(lugar.x, lugar.z)) + 1;
    voo.chao = ja ? chao : damp(voo.chao, chao, 1, dt);
    y = ja ? chao : damp(y, voo.chao, 1, dt); // degraus viram rampa
    pitch = lerp(PASSEIO.pitch, PASSEIO.telhado.pitch, voo.alto);
    place();
  }

  function chega(dt) {
    voo.t = Math.min(1, voo.t + dt / voo.dur);
    const { de, alto } = voo, k = suave(voo.t);
    aim();
    x = lerp(de.x, target.x, k);
    y = lerp(de.y, target.y, k);
    z = lerp(de.z, target.z, k);
    dist = lerp(de.dist, target.dist, k) + Math.sin(Math.PI * k) * alto; // sobe no meio do caminho e desce
    pitch = lerp(de.pitch, inclina(), k);
    place();
    if (voo.t < 1) return;
    const { ok } = voo;
    voo = null;
    lastX = ctx.player.pos.x;
    lastZ = ctx.player.pos.z;
    ok();
  }

  // ---------- o que props.js usa para esconder o que está fora da tela ----------
  // Ele supõe a inclinação e o campo normais; com outra lente, entregamos uma câmera equivalente que cobre a mesma área.
  const corte = Object.create(cam, {
    position: { value: new THREE.Vector3() }, aspect: { value: 1, writable: true },
  });
  function lente() {
    if (cam.fov === FOV && pitch === PITCH) return cam;
    const meio = (cam.fov * RAD) / 2, h = Math.max(2, cam.position.y - 0.5);
    const perto = (h / Math.tan(pitch + meio)) * 0.95;
    const longe = Math.min(38, pitch - meio > 0.15 ? (h / Math.tan(pitch - meio)) * 1.15 : 38);
    const alt = Math.max(2, (longe - perto) / 1.92), recuo = perto - alt * 0.58;
    const falta = (f) => (cam.aspect * Math.tan(meio) * (f * Math.cos(pitch) + h * Math.sin(pitch)))
      / (0.316 * ((f - recuo) * 0.743 + alt * 0.67));
    corte.position.set(cam.position.x, alt + 0.5, cam.position.z - recuo);
    corte.aspect = Math.max(falta(perto), falta(longe));
    return corte;
  }

  return {
    snap, lens, lente,
    /** Começa a passear pela ilha (menu). */
    tour() {
      const rota = fazRota();
      voo = { rota, len: rota.getLength(), u: 0, t: 0, alvo: 0, alto: 0, chao: 0, x: 0, z: 0 };
      mode = ctx.mode;
      aheadX = aheadZ = 0;
      passeia(0, true);
    },
    /** Sai do passeio e desce até o jogador. Resolve ao chegar. */
    land() {
      if (!voo) return Promise.resolve();
      const longe = Math.hypot(ctx.player.pos.x - x, ctx.player.pos.z - z);
      return new Promise((ok) => {
        voo = { de: { x, y, z, dist, pitch }, t: 0, dur: clamp(1.7 + longe * 0.04, 1.9, 3.2), alto: Math.min(7, longe * 0.18), ok };
      });
    },
    /** Ponto olhado enquanto a câmera está solta do jogador; senão, null. */
    get solta() { return voo ? lugar.set(x, y - LOOK_Y, z) : null; },
    /** Positivo afasta. Aceita passos (1) ou o deltaY da roda (100). */
    zoom(delta) {
      if (!delta) return;
      wanted = clamp(wanted + (Math.abs(delta) > 10 ? delta / 100 : delta), ZOOM_MIN, ZOOM_MAX);
    },
    /** Ponto central da conversa (altura do peito ou da cabeça); null volta ao jogador. opts.dist fixa a distância. */
    focus(fx, fy, fz, opts = {}) {
      focusOn = fx === null || fx === undefined ? null : { x: fx, y: fy ?? ctx.player.pos.y + 0.7, z: fz, dist: opts.dist };
    },
    /** Tremidinha de impacto; `forca` em metros. A mais forte vence. */
    shake(forca) {
      if (forca < (abalo * abaloT) / 0.22) return;
      abalo = forca;
      abaloT = 0.22;
    },
    update(dt) {
      abaloT = Math.max(0, abaloT - dt);
      if (voo) { if (voo.rota) passeia(dt); else chega(dt); return; }
      const p = ctx.player.pos;
      if (mode !== ctx.mode) { snap(); return; }
      if (dt <= 0) return;
      const dx = p.x - lastX, dz = p.z - lastZ;
      if (solto() && Math.hypot(dx, dz) > 3) { snap(); return; } // teleporte
      lastX = p.x;
      lastZ = p.z;
      aheadX = damp(aheadX, clamp(dx / dt, -4, 4) * 0.35, 2.5, dt);
      aheadZ = damp(aheadZ, clamp(dz / dt, -4, 4) * 0.35, 2.5, dt);
      aim();
      x = damp(x, target.x, 5, dt);
      z = damp(z, target.z, 5, dt);
      y = damp(y, target.y, 3.5, dt); // mais lento: o pulinho não sacode a tela
      dist = damp(dist, target.dist, 6, dt);
      place();
    },
  };
}
