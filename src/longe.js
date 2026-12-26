// Menos chamadas de desenho para vizinhos e bichinhos: peças miúdas (orelhas, rabo, pernas, asas) entram na malha da peça maior
// enquanto estão paradas ou longe demais para se notar o movimento. As cores e o material são os mesmos. Dono: vizinhos.
import { Matrix4, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { curveUniform, focusUniform } from './material.js';

const FOLGA = 1.4; // m: a mesma de main.js, por causa do mundo curvo
const prontas = new WeakMap(); // geometria da peça maior -> { nomes: geometria junta }: cada modelo junta uma vez só

/**
 * grupo: o que assets.make devolveu, ainda em repouso. maior: nome da peça que recebe. Devolve junta(nomes): nomes = 'legL,legR' (as
 * que entram agora; '' = nenhuma), sempre uma das `opcoes`. Peça que falta no modelo é ignorada.
 */
export function criaJunta(grupo, maior, opcoes) {
  const partes = grupo.userData.parts ?? {}, base = partes[maior];
  if (!base?.isMesh) return () => {};
  const crua = base.geometry;
  let feitas = prontas.get(crua);
  if (!feitas) prontas.set(crua, feitas = {});
  const serve = (k) => partes[k]?.isMesh && partes[k].material === base.material;
  grupo.updateMatrixWorld(true);
  const inv = new Matrix4().copy(base.matrixWorld).invert();
  for (const nomes of opcoes) {
    if (feitas[nomes]) continue;
    const geos = nomes.split(',').filter(serve).map((k) => partes[k].geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(inv, partes[k].matrixWorld)));
    const g = geos.length ? mergeGeometries([crua, ...geos]) : crua;
    if (!g) continue;
    if (g !== crua) {
      g.computeBoundingSphere();
      g.boundingSphere.radius += FOLGA;
    }
    feitas[nomes] = g;
  }
  const todas = [...new Set(opcoes.flatMap((n) => n.split(',')))].filter(serve);
  let agora = '';
  return (nomes) => {
    if (nomes === agora || (nomes && !feitas[nomes])) return;
    agora = nomes;
    base.geometry = nomes ? feitas[nomes] : crua;
    const dentro = nomes.split(',');
    for (const k of todas) partes[k].visible = !dentro.includes(k);
  };
}

const v = new Vector3();
/** O ponto está fora da tela, com sobra para o corpo e a sombra? Conta a curva do mundo. */
export function foraDaTela(camera, pos) {
  v.copy(pos).applyMatrix4(camera.matrixWorldInverse);
  const longe = Math.max(0, -v.z - focusUniform.value);
  v.y -= curveUniform.value * longe * longe;
  if (v.z > -1) return true;
  const f = camera.projectionMatrix.elements, r = 3; // m de sobra
  return Math.abs(v.x) * f[0] > -v.z + r * f[0] || Math.abs(v.y) * f[5] > -v.z + r * f[5];
}
