// O barquinho que traz os moradores (contrato 1.0). Dono: movimento.
// ESQUELETO (onda 0): não desenha nada.
import { Group } from 'three';

export function createBarco(ctx) {
  const group = new Group();
  group.name = 'barco';
  if (ctx.historia.ativa) ctx.scene.add(group);
  return { group, ocupado: false, update() {} };
}
