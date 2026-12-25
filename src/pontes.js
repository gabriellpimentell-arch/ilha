// Desenho das pontes: tábuas, corrimão e pilares sobre as células de piso `ponte` (world.isBridge). Só aparência:
// quem decide onde dá para andar é o world. Três desenhos no total, um InstancedMesh por peça, refeitos no evento `terrain`.
import * as THREE from 'three';
import { LEVEL_H, N, cellX, cellZ, inMap } from './core.js';
import { curve, estacoes } from './material.js';

const RECUO = 0.06; // m: corrimão e pilares ficam um tico para dentro da beirada
const LONGE = 50;   // m da câmera: além disso está na névoa e nada é desenhado (menos na edição)
const FUNDO = { ponte_tabua: 0.17, ponte_corrimao: 0.125, ponte_pilar: 1 }; // m: quanto cada peça desce abaixo do topo das tábuas
const LADOS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/**
 * O que desenhar, só a conta (sem tela). `ehPonte(cx, cz)` e `ehAgua(cx, cz)` valem para qualquer célula, dentro ou fora do mapa.
 * tabuas: { cx, cz, eixo: 0 (caminho em X) | 1 (em Z) }; corrimaos: { x, z, eixo }; pilares: { x, z }. Posições em metros.
 */
export function planejaPontes(cells, ehPonte, ehAgua) {
  const tabuas = [], corrimaos = [], pontas = new Map();
  const corrida = (cx, cz, dx, dz) => { // quantas células de ponte seguidas nesse eixo, e em quantas pontas há terra
    let n = 1, terra = 0;
    for (const s of [1, -1]) {
      let x = cx + dx * s, z = cz + dz * s;
      for (; ehPonte(x, z); x += dx * s, z += dz * s) n++;
      if (!ehAgua(x, z)) terra++;
    }
    return n + terra * 1.5; // ligar terra com terra pesa mais que a largura da ponte
  };
  const ponta = (vx, vz, nx, nz) => {
    const k = `${vx},${vz}`;
    if (!pontas.has(k)) pontas.set(k, { vx, vz, normais: new Set(), trechos: 0 });
    const p = pontas.get(k);
    p.normais.add(`${nx},${nz}`);
    p.trechos++;
  };
  for (const [cx, cz] of cells) {
    tabuas.push({ cx, cz, eixo: corrida(cx, cz, 1, 0) >= corrida(cx, cz, 0, 1) ? 0 : 1 });
    for (const [dx, dz] of LADOS) {
      if (ehPonte(cx + dx, cz + dz) || !ehAgua(cx + dx, cz + dz)) continue; // emenda com ponte ou entrada em terra: passagem livre
      const k = 0.5 - RECUO;
      corrimaos.push({ x: cellX(cx) + dx * k, z: cellZ(cz) + dz * k, eixo: dx ? 1 : 0 });
      // as duas quinas da célula nesse lado (a quina (i, j) é o canto noroeste da célula (i, j))
      const vx = cx + (dx > 0 ? 1 : 0), vz = cz + (dz > 0 ? 1 : 0);
      ponta(vx, vz, dx, dz);
      ponta(vx + (dx ? 0 : 1), vz + (dx ? 1 : 0), dx, dz);
    }
  }
  const pilares = [];
  for (const { vx, vz, normais, trechos } of pontas.values()) {
    // no meio de uma reta basta um pilar a cada dois metros; canto e ponta sempre têm
    if (trechos === 2 && normais.size === 1 && ([...normais][0].startsWith('0,') ? vx : vz) % 2) continue; // os dois lados casam
    let x = cellX(vx) - 0.5, z = cellZ(vz) - 0.5;
    for (const n of normais) {
      const [nx, nz] = n.split(',').map(Number);
      x -= nx * RECUO;
      z -= nz * RECUO;
    }
    pilares.push({ x, z });
  }
  return { tabuas, corrimaos, pilares };
}

export function createPontes(ctx) {
  const { world, assets, scene, events } = ctx;
  const group = new THREE.Group();
  group.name = 'pontes';
  scene.add(group);

  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), um = new THREE.Vector3(1, 1, 1);
  const cima = new THREE.Vector3(0, 1, 0);
  const madeira = estacoes(curve(new THREE.MeshLambertMaterial({ vertexColors: true }))); // no inverno a neve pega nas tábuas
  const pecas = {}; // nome → InstancedMesh
  let cells = [], sujo = true, espera = 0;

  function reserva(nome, n) {
    const old = pecas[nome];
    if (old && old.instanceMatrix.count >= n) return old;
    let cap = 16;
    while (cap < n) cap *= 2;
    const mesh = new THREE.InstancedMesh(assets.geo(nome), madeira, cap);
    mesh.name = nome;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false; // a curvatura do mundo engana o recorte do motor
    if (old) {
      group.remove(old);
      old.dispose();
    }
    group.add(mesh);
    return (pecas[nome] = mesh);
  }
  function enche(nome, lista) {
    const mesh = reserva(nome, lista.length);
    lista.forEach(({ x, z, giro }, i) => mesh.setMatrixAt(i, m4.compose(pos.set(x, LEVEL_H - FUNDO[nome], z), quat.setFromAxisAngle(cima, giro), um)));
    mesh.count = lista.length;
    mesh.visible = lista.length > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }

  function refaz() {
    sujo = false;
    cells = [];
    for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) if (world.isBridge(cx, cz)) cells.push([cx, cz]);
    const plano = planejaPontes(cells, (x, z) => inMap(x, z) && world.isBridge(x, z), (x, z) => !inMap(x, z) || world.h(x, z) === 0);
    // meia-volta alternada: os veios e os pregos não se repetem de uma célula para a outra
    enche('ponte_tabua', plano.tabuas.map(({ cx, cz, eixo }) => ({ x: cellX(cx), z: cellZ(cz), giro: (eixo ? Math.PI / 2 : 0) + ((cx + cz) % 2 ? Math.PI : 0) })));
    enche('ponte_corrimao', plano.corrimaos.map(({ x, z, eixo }) => ({ x, z, giro: eixo ? Math.PI / 2 : 0 })));
    enche('ponte_pilar', plano.pilares.map(({ x, z }, i) => ({ x, z, giro: i * 1.7 })));
  }

  events.on('terrain', () => { sujo = true; }); // célula ou lote: refaz uma vez só, no próximo quadro
  refaz();

  return {
    group,
    update(dt) {
      if (sujo) {
        refaz();
        espera = 0;
      }
      if ((espera -= dt) > 0) return;
      espera = 0.3;
      const { x, z } = ctx.camera.position;
      group.visible = !!ctx.editor?.ativo || cells.some(([cx, cz]) => Math.hypot(cellX(cx) - x, cellZ(cz) - z) < LONGE);
    },
  };
}
