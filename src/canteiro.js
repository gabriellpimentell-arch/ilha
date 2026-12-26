// Desenho das obras da história: terreno com estacas, corda, plaquinha com símbolo, pilha que cresce e armação;
// e os efeitos: árvore que tomba, fita e confete da obra pronta. Só aparência; props.js chama. Dono: técnico.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDINGS } from './data/buildings.js';
import { OBRAS } from './data/receitas.js';
import { iconURL } from './icons.js';
import { curve } from './material.js';

/** Construções que já estão no mapa quebradas, à espera da obra. */
export const RUINA = { townhall: 'townhall_ruina', fountain: 'fountain_ruina' };
const FITA = '#e2503f', FESTA = ['#ffcf5a', '#e2705a', '#7cc65a', '#59c9d6', '#f29ab6', '#fff6d8'];

// ---------- geometria ----------
const limpa = new Map();
/** Cópia só com o que o material das construções usa, em números comuns: assim peças de arquivos diferentes se juntam. */
export function simples(assets, nome) {
  if (!limpa.has(nome)) {
    const de = assets.geo(nome), g = new THREE.BufferGeometry(), n = de.attributes.position.count;
    for (const k of ['position', 'normal', 'color']) {
      const a = de.attributes[k], out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = a.getComponent(i, j);
      g.setAttribute(k, new THREE.BufferAttribute(out, 3));
    }
    g.setIndex(Array.from(de.index.array));
    limpa.set(nome, g);
  }
  return limpa.get(nome);
}
/** Junta e completa com aGlow (ninguém acende). */
export function junta(lista) {
  const geo = mergeGeometries(lista);
  for (const g of lista) g.dispose();
  geo.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
  return geo;
}

/** Desenho da face da plaquinha: o ícone da obra, pintado numa textura no primeiro uso. */
const faces = new Map(), quadro = new THREE.PlaneGeometry(0.34, 0.34);
export function faceDaPlaca({ type, dono }) {
  const id = `obra_${Object.hasOwn(OBRAS, `${type}:${dono}`) ? `${type}:${dono}` : type}`;
  if (!faces.has(id)) {
    const tela = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), map = new THREE.CanvasTexture(tela), img = new Image();
    map.colorSpace = THREE.SRGBColorSpace;
    img.onload = () => { tela.getContext('2d').drawImage(img, 0, 0, 128, 128); map.needsUpdate = true; };
    img.src = iconURL(id);
    faces.set(id, curve(new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 })));
  }
  const m = new THREE.Mesh(quadro, faces.get(id));
  m.frustumCulled = false;
  m.receiveShadow = true;
  return m;
}

const FACE = { y: 0.64, z: 0.076 }; // meio da face lisa de obra_placa (0,54 x 0,36 m)
/** Fase da pilha (0 nada, 1 a 3) e se a armação já subiu. */
export const faseDe = (p) => ({ pilha: p <= 0 ? 0 : p < 0.34 ? 1 : p < 0.67 ? 2 : 3, armacao: p >= 0.5 });

/**
 * A malha da obra com rot 0, centrada na pegada, em metros. ruina: só a plaquinha e a pilha, na frente da construção quebrada.
 * null se faltar algum modelo.
 */
export function malhaDaObra(assets, type, { pilha, armacao }, ruina = false) {
  if (!['obra_estaca', 'obra_corda', 'obra_placa', 'obra_pilha_1', 'obra_pilha_2', 'obra_pilha_3', 'obra_armacao'].every(assets.has)) return null;
  const { w, d, porta } = BUILDINGS[type], lista = [], m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const poe = (nome, x, z, yaw = 0, sx = 1) => lista.push(simples(assets, nome).clone().applyMatrix4(m.compose(v.set(x, 0, z), q.setFromEuler(e.set(0, yaw, 0)), s.set(sx, 1, 1))));
  const X = w / 2 - 0.13, Z = d / 2 - 0.13, col = (i) => i + 0.5 - w / 2;
  const px = Math.min(X - 0.25, col(porta + (type === 'townhall' ? 2 : 1))), pz = ruina ? d / 2 + (type === 'townhall' ? 0.5 : 0.35) : d / 2 - 0.08;
  poe('obra_placa', px, pz);
  const pronta = () => { const g = junta(lista); g.userData.placa = [px, FACE.y, pz + FACE.z]; return g; }; // onde vai o ícone
  if (pilha) poe(`obra_pilha_${pilha}`, ruina ? col(type === 'townhall' ? w - 1 : 0) + 0.1 : Math.max(-X + 0.6, col(porta - 1)), ruina ? d / 2 + 0.55 : d / 2 - 0.68, ruina ? 0.2 : 0);
  if (ruina) return pronta();

  const estacas = new Set();
  const estaca = (x, z) => { const k = `${x.toFixed(2)},${z.toFixed(2)}`; if (!estacas.has(k)) { estacas.add(k); poe('obra_estaca', x, z, estacas.size * 1.3); } };
  /** Corda de (x0,z0) a (x1,z1), com estaca nas pontas e a cada 2 m. */
  const cerca = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2)), yaw = Math.atan2(-(z1 - z0), x1 - x0);
    estaca(x0, z0);
    for (let i = 1; i <= n; i++) estaca(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n);
    const p = Math.max(1, Math.round(L)); // módulos de corda, esticados para fechar a conta
    for (let i = 0; i < p; i++) poe('obra_corda', x0 + (x1 - x0) * (i + 0.5) / p, z0 + (z1 - z0) * (i + 0.5) / p, yaw, L / p);
  };
  cerca(-X, -Z, X, -Z);
  cerca(-X, -Z, -X, Z);
  cerca(X, -Z, X, Z);
  const a = col(porta) - 0.55, b = col(porta) + 0.55; // a entrada fica aberta
  if (a + X > 0.35) cerca(-X, Z, a, Z);
  if (X - b > 0.35) cerca(b, Z, X, Z);
  if (armacao) for (let i = 0; i < w; i++) for (let j = 0; j < d - 1; j++) poe('obra_armacao', col(i), j + 0.5 - d / 2);
  return pronta();
}

// ---------- efeitos ----------
/** mat(nome): material das construções. Devolve { tomba, festa, update }. */
export function criaEfeitos(ctx, group) {
  const caindo = [], festas = [], eixo = new THREE.Vector3(), giro = new THREE.Quaternion(), pos = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3(), mat = new THREE.Matrix4();
  const puff = (...a) => ctx.terrain?.puff?.(...a);
  const QUEDA = 0.9, FICA = 0.35, SOME = 0.25;

  /** A árvore tomba devagar para longe do jogador e se desfaz em folhas. `m` = matriz dela em pé. */
  function tomba(geo, material, m, { x, z, top, folha }) {
    const mesh = new THREE.InstancedMesh(geo, material, 1); // instância, para usar o mesmo shader das que estão em pé
    mesh.frustumCulled = false;
    mesh.setMatrixAt(0, m);
    group.add(mesh);
    const p = ctx.player?.pos, d = Math.atan2(x - (p?.x ?? x), z - (p?.z ?? z - 1));
    caindo.push({ mesh, base: m.clone(), dx: Math.sin(d), dz: Math.cos(d), x, z, top, folha, t: 0, bateu: false });
  }
  function cai(c, dt) {
    c.t += dt;
    const f = Math.min(1, c.t / QUEDA), depois = c.t - QUEDA;
    const ang = depois < 0 ? 1.42 * f ** 2.4 : 1.42 - 0.1 * Math.sin(Math.min(1, depois / 0.22) * Math.PI);
    c.base.decompose(pos, q0, s0);
    const y = pos.y;
    pos.y += 0.22 * f;
    giro.setFromAxisAngle(eixo.set(c.dz, 0, -c.dx), ang).multiply(q0);
    if (depois > FICA) s0.multiplyScalar(Math.max(0.001, 1 - (depois - FICA) / SOME));
    c.mesh.setMatrixAt(0, mat.compose(pos, giro, s0));
    c.mesh.instanceMatrix.needsUpdate = true;
    if (depois >= 0 && !c.bateu) {
      c.bateu = true;
      for (const k of [0.45, 0.8]) puff(c.x + c.dx * c.top * k, y + 0.3, c.z + c.dz * c.top * k, c.folha, 8, { spread: 0.5, up: 1.1, gravity: 3, life: 0.9, size: 0.5 });
      puff(c.x + c.dx * c.top * 0.6, y + 0.1, c.z + c.dz * c.top * 0.6, '#d9c39a', 6, { spread: 0.7, up: 0.7 });
    }
    if (depois < FICA + SOME) return true;
    group.remove(c.mesh);
    c.mesh.dispose();
    return false;
  }

  /** Obra pronta: a fita na porta se abre e chove confete de folhas. (x,z) = calçada da porta; (fx,fz) = para onde ela olha. */
  function festa(material, { x, y, z, fx, fz, topo }) {
    const lados = [-1, 1].map((l) => {
      const g = new THREE.BoxGeometry(1.05, 0.1, 0.02).translate(-l * 0.525, 0, 0), c = new THREE.Color(FITA);
      g.deleteAttribute('uv');
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c.toArray()).flat(), 3));
      const m = new THREE.Mesh(g, material);
      m.frustumCulled = false;
      m.position.set(x + fz * l * 1.05, y + 0.62, z - fx * l * 1.05);
      m.rotation.order = 'YXZ';
      m.rotation.y = Math.atan2(fx, fz);
      group.add(m);
      return { m, l };
    });
    festas.push({ lados, x, y, z, fx, fz, topo, t: 0, chuva: 0 });
  }
  function festeja(f, dt) {
    f.t += dt;
    const abre = Math.min(1, Math.max(0, f.t - 0.9) / 0.45);
    for (const { m, l } of f.lados) { m.rotation.z = -l * 1.5 * abre * abre; m.scale.setScalar(Math.max(0.001, 1 - Math.max(0, f.t - 1.9) / 0.4)); }
    if (f.t < 3.4 && (f.chuva -= dt) <= 0) {
      f.chuva = 0.13;
      const a = Math.random() * 6.28, r = 0.4 + Math.random() * 1.6, cor = FESTA[Math.floor(Math.random() * FESTA.length)];
      puff(f.x + Math.sin(a) * r, f.y + 1.6 + Math.random() * f.topo * 0.4, f.z + Math.cos(a) * r, cor, 3, { spread: 0.2, up: 0.9, gravity: 2.2, life: 1.2 });
    }
    if (f.t < 3.6) return true;
    for (const { m } of f.lados) { group.remove(m); m.geometry.dispose(); }
    return false;
  }

  return {
    tomba, festa,
    update(dt) {
      for (let i = caindo.length - 1; i >= 0; i--) if (!cai(caindo[i], dt)) caindo.splice(i, 1);
      for (let i = festas.length - 1; i >= 0; i--) if (!festeja(festas[i], dt)) festas.splice(i, 1);
    },
  };
}
