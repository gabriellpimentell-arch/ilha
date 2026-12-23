// Provisório (o agente icones faz o de verdade): mapa simples visto de cima.
import { N, KINDS } from './core.js';
export function createMapView(ctx) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N * 8;
  return {
    canvas,
    draw() {
      const g = canvas.getContext('2d'), w = ctx.world;
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
        g.fillStyle = w.h(x, z) ? KINDS[w.kind(x, z)].cor[0] : '#59c9d6';
        g.fillRect(x * 8, z * 8, 8, 8);
      }
    },
  };
}
