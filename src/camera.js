// Câmera: segue o jogador de longe; dentro de casa enquadra a sala inteira.
import { clamp, damp } from './core.js';
import { focusUniform } from './material.js';

const FOV = 35;
const PITCH = (42 * Math.PI) / 180;
const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
const ZOOM_MIN = 7, ZOOM_MAX = 16;
const ROOM = { x0: -3, x1: 3, z0: -2.5, z1: 2.5 }; // sala 6x5 até as paredes (bounds do interior já desconta o raio)
const ROOM_TOP = 2.1; // altura da sala que precisa aparecer
const LOOK_Y = 0.6;

export function createCam(ctx) {
  const cam = ctx.camera;
  cam.fov = FOV;
  cam.updateProjectionMatrix();

  let wanted = 11;              // zoom escolhido
  let x = 0, y = 0, z = 0;      // ponto olhado
  let dist = 11;
  let aheadX = 0, aheadZ = 0;   // adianto na direção do movimento
  let lastX = 0, lastZ = 0;
  let mode = null;
  let focusOn = null;

  /** Distância mínima para os 8 cantos da sala caberem na tela. */
  function roomDistance() {
    const tv = Math.tan((FOV * Math.PI) / 360), th = tv * cam.aspect;
    let d = 0;
    for (let i = 0; i < 8; i++) {
      const px = i & 1 ? ROOM.x1 + 0.15 : ROOM.x0 - 0.15;
      const py = (i & 2 ? ROOM_TOP : 0) - LOOK_Y;
      const pz = i & 4 ? ROOM.z1 : ROOM.z0 - 0.15;
      const depth = -py * SIN - pz * COS; // positivo = mais longe da câmera
      const up = py * COS - pz * SIN;
      d = Math.max(d, Math.abs(px) / th - depth, Math.abs(up) / tv - depth);
    }
    return d * 1.04;
  }

  const target = { x: 0, y: 0, z: 0, dist: 11 };
  function aim() {
    const p = ctx.player.pos;
    if (mode === 'dentro') {
      target.x = 0;
      target.y = LOOK_Y;
      target.z = 0;
      target.dist = Math.max(9.5, roomDistance());
    } else {
      target.x = p.x + aheadX;
      target.y = p.y + LOOK_Y;
      target.z = p.z + aheadZ;
      // tela em pé: afasta para não ficar estreito demais
      target.dist = wanted * clamp(Math.sqrt(1.2 / cam.aspect), 1, 1.6);
    }
    if (focusOn) {
      target.x = focusOn.x;
      target.y = focusOn.y - 0.3; // deixa espaço para a caixa de conversa embaixo
      target.z = focusOn.z;
      target.dist = focusOn.dist ?? Math.max(6.5, target.dist * 0.65);
    }
  }

  function place() {
    cam.position.set(x, y + SIN * dist, z + COS * dist);
    cam.lookAt(x, y, z);
    focusUniform.value = Math.max(4, dist - 2); // a curva do mundo começa 2 m antes do ponto olhado, em qualquer zoom
  }

  function snap() {
    mode = ctx.mode;
    aheadX = aheadZ = 0;
    lastX = ctx.player.pos.x;
    lastZ = ctx.player.pos.z;
    aim();
    ({ x, y, z, dist } = target);
    place();
  }

  return {
    snap,
    /** Positivo afasta. Aceita passos (1) ou o deltaY da roda (100). */
    zoom(delta) {
      if (!delta) return;
      wanted = clamp(wanted + (Math.abs(delta) > 10 ? delta / 100 : delta), ZOOM_MIN, ZOOM_MAX);
    },
    /** Ponto central da conversa (altura do peito ou da cabeça); null volta ao jogador. opts.dist fixa a distância. */
    focus(fx, fy, fz, opts = {}) {
      focusOn = fx === null || fx === undefined ? null : { x: fx, y: fy ?? ctx.player.pos.y + 0.7, z: fz, dist: opts.dist };
    },
    update(dt) {
      const p = ctx.player.pos;
      if (mode !== ctx.mode) { snap(); return; }
      if (dt <= 0) return;
      const dx = p.x - lastX, dz = p.z - lastZ;
      if (mode === 'fora' && Math.hypot(dx, dz) > 3) { snap(); return; } // teleporte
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
