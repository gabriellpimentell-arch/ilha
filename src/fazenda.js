// Bichos do cercado: galinhas, vaca, boi e porquinhos (dono: 13, com o 19).
// Vivem por células dentro da cerca (canStep), nunca atravessam nada nem se atravessam. Os sete são UM desenho só (e uma sombra):
// as peças de todos viram ossos de uma única malha (criaPele), então animar não custa desenho a mais.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { N, inMap, idx, cellX, cellZ, toCell, clamp, damp, dampAngle } from './core.js';
import { CERCADO } from './data/map.js';
import { BUILDINGS, cellAt, doorOf, footprint } from './data/buildings.js';
import { toon } from './material.js';

const LONGE = 26;     // m: além disso somem e param de pensar
const TOCA = 1.3;     // m do corpo do bicho à mão de quem faz carinho
const DORME = 20, ACORDA = 6; // horas
const CHEIO = 90;     // células: mais que isso não é um cercado fechado
const PASTO = 420;    // o mesmo na história, em que a pessoa cerca o tamanho que quiser
const QUINTAL = 9;    // m: até onde um cercado ainda é do celeiro (história)
const NINGUEM = [];
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const rand = (a, b) => a + Math.random() * (b - a);
const suave = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// raio e meio: cápsula do corpo (m); alcance: do centro ao focinho. perna: m por passada; baixa: quanto o corpo desce ao deitar.
// pasto e cocho: [inclina o corpo, inclina a cabeça, desce a cabeça, avança a cabeça] para comer no chão e no cocho.
const TIPOS = {
  galinha: { nome: 'Galinha', n: 3, raio: 0.17, meio: 0.03, vel: 0.62, perna: 0.24, alcance: 0.26, baixa: 0.085, som: 'bicho_galinha', ave: true, topo: 0.62, pasto: [0.5, 0.75, 0.02, 0.02], cocho: [0.2, 0.35, 0, 0.02], cores: [null, '#e8b27a', '#c9a08c'] },
  vaca: { nome: 'Vaca', n: 1, raio: 0.3, meio: 0.26, vel: 0.42, perna: 0.62, alcance: 0.6, baixa: 0.225, som: 'bicho_vaca', topo: 1.2, pasto: [0.24, 0.55, 0.12, 0.08], cocho: [0.06, 0.5, 0.1, 0.06] },
  boi: { nome: 'Boi', n: 1, raio: 0.35, meio: 0.3, vel: 0.38, perna: 0.7, alcance: 0.69, baixa: 0.255, som: 'bicho_boi', topo: 1.4, pasto: [0.2, 0.68, 0.22, 0.11], cocho: [0.06, 0.5, 0.12, 0.07] },
  porquinho: { nome: 'Porquinho', n: 2, raio: 0.23, meio: 0.1, vel: 0.6, perna: 0.34, alcance: 0.43, baixa: 0.09, som: 'bicho_porquinho', topo: 0.8, pasto: [0.12, 0.42, 0.06, 0.03], cocho: [0, 0.22, 0, 0.03], cores: [null, '#ffdccb'] },
};

// ---------- modelo ----------
const claro = new THREE.Color(), hsl = {};
/** Peças de um bicho com ossos rígidos (um por peça, postos no fim de `todos`). tinta: recolore só o que é creme ou claro. */
function criaPele(assets, nome, tinta, todos) {
  const g = assets.make(nome);
  g.updateMatrixWorld(true);
  const nomes = {}, geos = [], grupo = new THREE.Group();
  const visita = (o, pai) => {
    const b = new THREE.Bone();
    b.position.copy(o.position);
    b.userData.repouso = o.position.clone();
    (pai ?? grupo).add(b);
    const i = todos.push(b) - 1;
    nomes[pai ? o.name : 'raiz'] = b;
    if (o.isMesh) {
      const q = o.geometry.clone().applyMatrix4(o.matrixWorld), n = q.attributes.position.count;
      for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k);
      const si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
      for (let v = 0; v < n; v++) { si[v * 4] = i; sw[v * 4] = 1; }
      q.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      q.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      geos.push(q);
    }
    for (const c of o.children) visita(c, b);
  };
  visita(g.children[0], null);
  const geo = mergeGeometries(geos), cor = geo.attributes.color;
  if (tinta && cor) {
    const t = new THREE.Color(tinta), v = new THREE.Vector4();
    for (let i = 0; i < cor.count; i++) {
      v.fromBufferAttribute(cor, i);
      claro.setRGB(v.x, v.y, v.z).getHSL(hsl);
      if (hsl.l < 0.55) continue; // olhos, crista, bico e cascos ficam como são
      cor.setXYZ(i, v.x * t.r, v.y * t.g, v.z * t.b);
    }
  }
  grupo.name = nome;
  return { geo, grupo, ossos: nomes };
}

export function createFazenda(ctx) {
  const { world, events, assets } = ctx;
  const group = new THREE.Group();
  group.name = 'fazenda';
  ctx.scene.add(group);
  const list = [];
  const hist = ctx.historia?.ativa ? ctx.historia : null; // na vila, null: nada muda
  let aberta = !hist, fechado = false, tenta = 0; // história: os bichos só existem com o celeiro pronto

  // ---------- onde podem ficar ----------
  const pode = new Uint8Array(N * N); // 1 = lugar dos bichos
  let celulas = [];                   // [cx, cz] de cada lugar
  let sujo = true, casa = { cx: 0, cz: 0 };
  const livre = (cx, cz) => inMap(cx, cz) && world.h(cx, cz) > 0 && !world.blocked(cx, cz) && world.objectAt(cx, cz)?.type !== 'porteira';

  /** Tudo que se alcança andando a partir das sementes, sem passar por porteira; null se vazar (mais de `max` células). */
  function inunda(sementes, max, dentro = null) {
    const visto = new Set(), fila = [];
    const poe = (x, z) => { const k = idx(x, z); if (!visto.has(k)) { visto.add(k); fila.push([x, z]); } };
    for (const [x, z] of sementes) if (livre(x, z) && (!dentro || dentro(x, z))) poe(x, z);
    for (let i = 0; i < fila.length; i++) {
      if (fila.length > max) return null;
      const [x, z] = fila[i];
      for (const [dx, dz] of DIRS) if (livre(x + dx, z + dz) && world.canStep(x, z, x + dx, z + dz) && (!dentro || dentro(x + dx, z + dz))) poe(x + dx, z + dz);
    }
    return fila;
  }

  /** História: o cercado que a pessoa fez em volta do celeiro (ou encostado nele); sem cerca fechada, ficam na frente da porta dele. */
  function achaDaHistoria() {
    const obj = hist.pronta('celeiro') ? world.building('celeiro')?.obj : null;
    aberta = !!obj;
    group.visible = aberta;
    fechado = false;
    if (!aberta) return NINGUEM;
    const { w, d } = footprint(obj), { cx, cz } = doorOf(obj), def = BUILDINGS.celeiro;
    /** Metros da célula até a parede do celeiro. */
    const longe = (x, z) => Math.hypot(Math.max(obj.cx - x, 0, x - obj.cx - w + 1), Math.max(obj.cz - z, 0, z - obj.cz - d + 1));
    const sementes = [[cx, cz]];
    for (let z = obj.cz - 1; z <= obj.cz + d; z++) for (let x = obj.cx - 1; x <= obj.cx + w; x++) if (longe(x, z) >= 1) sementes.push([x, z]);
    for (const o of world.objects) if (o.type === 'porteira' && longe(o.cx, o.cz) <= QUINTAL) for (const [dx, dz] of DIRS) sementes.push([o.cx + dx, o.cz + dz]);
    const visto = new Set();
    let melhor = null, nota = 0;
    for (const s of sementes) { // o mais espaçoso entre os fechados; o de frente para a porta tem vantagem
      if (visto.has(idx(...s))) continue;
      const q = inunda([s], PASTO);
      visto.add(idx(...s));
      if (!q) continue;
      let porta = 0, cercado = false; // sem cerca nem porteira é só um beco entre construções
      for (const [x, z] of q) {
        visto.add(idx(x, z));
        if (x === cx && z === cz) porta = 12;
        cercado ||= DIRS.some(([dx, dz]) => ['fence', 'fence_white', 'porteira'].includes(world.objectAt(x + dx, z + dz)?.type));
      }
      if (cercado && q.length >= 8 && q.length + porta > nota) { nota = q.length + porta; melhor = q; }
    }
    fechado = !!melhor;
    if (melhor) return melhor;
    const [ox, oz] = cellAt(obj, def.porta, def.d + 2);
    let r = NINGUEM;
    for (const raio of [3, 5]) {
      const perto = (x, z) => Math.abs(x - ox) <= raio && Math.abs(z - oz) <= raio;
      r = inunda([[cx, cz], [ox, oz]], 999, perto);
      if (r.length >= 24) break;
    }
    // frente apertada (loja ou cerca colada na porta): vale qualquer chão em volta do celeiro
    return r.length >= 24 ? r : inunda([[cx, cz], ...sementes], 999, (x, z) => longe(x, z) <= 5);
  }

  /** Acha o cercado: o de sempre; senão, o que estiver fechado junto de uma porteira; sem cerca fechada, um cantinho perto de casa. */
  function acha() {
    sujo = false;
    const meio = [];
    for (let z = CERCADO.z0 + 1; z < CERCADO.z1; z++) for (let x = CERCADO.x0 + 1; x < CERCADO.x1; x++) meio.push([x, z]);
    let r = hist ? achaDaHistoria() : inunda(meio, CHEIO);
    if (!hist && (!r || r.length < 8)) {
      r = null;
      for (const o of world.objects) {
        if (o.type !== 'porteira') continue;
        for (const [dx, dz] of DIRS) {
          const q = inunda([[o.cx + dx, o.cz + dz]], CHEIO);
          if (q && q.length >= 8 && (!r || q.length > r.length)) r = q;
        }
      }
    }
    if (!r) { // cerca aberta: ninguém vai longe
      const c = world.objects.find((o) => o.type === 'porteira') ?? world.objects.find((o) => o.type === 'cocho');
      const opcoes = [[(CERCADO.x0 + CERCADO.x1) >> 1, (CERCADO.z0 + CERCADO.z1) >> 1], ...(c ? [[c.cx, c.cz]] : []), [world.points.fazenda?.cx ?? 0, world.points.fazenda?.cz ?? 0], [world.spawn.cx, world.spawn.cz]];
      for (const [ox, oz] of opcoes) {
        const perto = (x, z) => Math.abs(x - ox) <= 4 && Math.abs(z - oz) <= 4, sem = [];
        for (let z = oz - 4; z <= oz + 4; z++) for (let x = ox - 4; x <= ox + 4; x++) sem.push([x, z]);
        r = inunda(sem, 999, perto);
        if (r.length >= 12) break;
      }
    }
    celulas = r ?? [];
    pode.fill(0);
    let sx = 0, sz = 0;
    for (const [x, z] of celulas) { pode[idx(x, z)] = 1; sx += x; sz += z; }
    if (celulas.length) casa = { cx: sx / celulas.length, cz: sz / celulas.length };
    if (aberta) for (const b of list) if (!inMap(b.nx, b.nz) || !pode[idx(b.nx, b.nz)] || !pode[idx(b.cx, b.cz)]) muda(b);
  }

  // ---------- quem está por perto ----------
  let px = 0, pz = 0, vel = 0;
  /** Há gente a menos de r metros do ponto? */
  function gente(x, z, r) {
    if (Math.hypot(px - x, pz - z) < r + 0.28) return true;
    for (const n of ctx.npcs?.list ?? []) if (!n.sala && Math.hypot(n.pos.x - x, n.pos.z - z) < r + 0.25) return true;
    return false;
  }
  /** O bicho cabe na célula, contando o lugar dos outros (onde estão e para onde vão)? */
  function cabe(b, cx, cz) {
    if (!pode[idx(cx, cz)]) return false;
    for (const o of list) {
      if (o === b) continue;
      const r = b.t.alcance + o.t.alcance;
      if (Math.hypot(o.cx - cx, o.cz - cz) < r || Math.hypot(o.nx - cx, o.nz - cz) < r) return false;
    }
    return true;
  }
  function sorteia(b, max = 999) {
    for (const folga of [0.4, 0]) for (let i = 0; i < 24; i++) {
      const c = celulas[Math.floor(Math.random() * celulas.length)];
      if (c && Math.hypot(c[0] - b.cx, c[1] - b.cz) <= max && cabe(b, ...c) && !gente(cellX(c[0]), cellZ(c[1]), b.t.alcance + folga)) return c;
    }
    return max > 99 ? celulas.find((c) => cabe(b, ...c)) ?? null : null;
  }

  /** Põe direto numa célula (início, volta da edição, chão que sumiu). */
  function poe(b, cx, cz) {
    b.cx = b.nx = cx; b.cz = b.nz = cz;
    b.pos.set(cellX(cx), world.topY(cx, cz), cellZ(cz));
    b.modo = 'parado'; b.rota.length = 0; b.espera = rand(0.3, 3); b.andou = 0;
  }
  function muda(b) {
    const c = sorteia(b, 4) ?? sorteia(b);
    b.semLugar = !c;
    if (hist) b.cede = !c; // sem lugar, não é nem um empurrão invisível
    if (c) { poe(b, ...c); b.surge = 0; }
  }

  // ---------- criação ----------
  const ossosTodos = [], peles = [];
  for (const [tipo, t] of Object.entries(TIPOS)) {
    if (!assets.has(tipo)) continue;
    for (let i = 0; i < t.n; i++) {
      const { geo, grupo, ossos } = criaPele(assets, tipo, t.cores?.[i], ossosTodos);
      peles.push(geo);
      list.push({
        tipo, t, nome: t.nome, id: tipo + i, group: grupo, ossos, pos: grupo.position, rot: rand(-3, 3), quer: 0, raio: t.raio, meio: t.meio,
        cx: 0, cz: 0, nx: 0, nz: 0, modo: 'parado', espera: 1, rota: [], andou: 0, dist: 1, para: 0, semLugar: false, surge: 1,
        passo: rand(0, 1), anda: 0, deita: 0, sono: 0, come: 0, alvo: 0, feliz: 9, aperto: 0, cede: false, sumido: true, atento: 0, olha: 0, olhaX: 0, fecha: 0, pisca: rand(1, 4), fase: rand(0, 6), bico: 0, hora: rand(-0.6, 0.6), fala: rand(8, 40),
      });
      list[list.length - 1].quer = list[list.length - 1].rot;
    }
  }
  // Uma malha para todos; prende os ossos já, com todo mundo em repouso na origem.
  let manada = null;
  const esfera = new THREE.Sphere(new THREE.Vector3(), 1);
  if (peles.length) {
    manada = new THREE.SkinnedMesh(mergeGeometries(peles), toon);
    for (const b of list) manada.add(b.group);
    manada.updateMatrixWorld(true);
    manada.bind(new THREE.Skeleton(ossosTodos), new THREE.Matrix4());
    manada.boundingSphere = esfera;
    manada.castShadow = manada.receiveShadow = true;
    manada.name = 'manada';
    group.add(manada);
  }
  /** Esfera em volta de quem está à vista: fora da câmera (ou da sombra), nada é desenhado. */
  function cerca() {
    if (!manada) return;
    let n = 0;
    esfera.center.set(0, 0, 0);
    for (const b of list) if (b.group.visible) { esfera.center.add(b.pos); n++; }
    manada.visible = n > 0;
    if (!n) return;
    esfera.center.divideScalar(n);
    esfera.radius = 0;
    for (const b of list) if (b.group.visible) esfera.radius = Math.max(esfera.radius, esfera.center.distanceTo(b.pos) + 1.6);
  }
  // Os grandes primeiro: precisam de mais espaço.
  list.sort((a, b) => b.t.alcance - a.t.alcance);
  for (const b of list) b.cx = b.nx = b.cz = b.nz = -99;
  acha();

  const noite = (b) => { const h = ((ctx.state.minutes / 60 + b.hora) % 24 + 24) % 24; return h >= DORME || h < ACORDA; };

  // ---------- decidir ----------
  /** Caminho curto por dentro do cercado, desviando dos outros. */
  function rota(b, tx, tz) {
    const de = new Map([[idx(b.cx, b.cz), null]]), fila = [[b.cx, b.cz]];
    for (let i = 0; i < fila.length; i++) {
      const c = fila[i];
      if (c[0] === tx && c[1] === tz) {
        const r = [];
        for (let q = c; de.get(idx(...q)); q = de.get(idx(...q))) r.push(q);
        return r; // de trás para a frente: o próximo passo sai com pop()
      }
      for (const [dx, dz] of DIRS) {
        const x = c[0] + dx, z = c[1] + dz;
        if (!inMap(x, z) || de.has(idx(x, z)) || !cabe(b, x, z) || !world.canStep(c[0], c[1], x, z)) continue;
        de.set(idx(x, z), c);
        fila.push([x, z]);
      }
    }
    return null;
  }
  /** Lugar vazio encostado num cocho ou no feno: [cx, cz, rumo] ou null. */
  function mesa(b) {
    let melhor = null, bd = 99;
    for (const [x, z] of celulas) for (const [dx, dz] of DIRS) {
      const o = world.objectAt(x + dx, z + dz)?.type;
      if ((o !== 'cocho' && o !== 'feno') || !cabe(b, x, z)) continue;
      const d = Math.hypot(x - b.cx, z - b.cz) + Math.random() * 2;
      if (d < bd) { bd = d; melhor = [x, z, Math.atan2(dx, dz)]; }
    }
    return melhor;
  }
  function vai(b, tx, tz, depois = null) {
    const r = rota(b, tx, tz);
    if (!r) return false;
    b.rota = r; b.depois = depois;
    if (!r.length) chegou(b);
    else b.modo = 'anda';
    return true;
  }
  function chegou(b) {
    const d = b.depois;
    b.depois = null;
    if (d) { b.modo = 'cocho'; b.quer = d.rumo; b.espera = rand(6, 14); } else { b.modo = 'parado'; b.espera = rand(1, 4); }
  }
  function decide(b) {
    if (noite(b)) { b.modo = 'dorme'; b.espera = rand(4, 9); return; }
    if (b.modo === 'dorme') { b.modo = 'parado'; b.espera = rand(1, 4); return; }
    const s = Math.random();
    if (s < 0.42) {
      const c = sorteia(b, b.t.ave ? 3 : 4);
      if (c && vai(b, c[0], c[1])) return;
    } else if (s < 0.56 && !b.t.ave) {
      const m = mesa(b);
      if (m && vai(b, m[0], m[1], { rumo: m[2] })) return;
    } else if (s < 0.82) { b.modo = b.t.ave && s < 0.72 ? 'cisca' : 'pasta'; b.espera = rand(4, 9); return; } else if (s < 0.92) { b.modo = 'deita'; b.espera = rand(9, 20); return; }
    b.modo = 'parado';
    b.espera = rand(2, 5);
    if (Math.random() < 0.6) b.quer += rand(-1.2, 1.2);
  }

  // ---------- andar ----------
  function passoNovo(b) {
    const c = b.rota[b.rota.length - 1];
    if (!c) { chegou(b); return false; }
    const x = cellX(c[0]), z = cellZ(c[1]);
    if (!cabe(b, c[0], c[1]) || !world.canStep(b.cx, b.cz, c[0], c[1])) { b.rota.length = 0; b.depois = null; b.modo = 'parado'; b.espera = rand(0.4, 1.5); return false; }
    b.quer = Math.atan2(x - cellX(b.cx), z - cellZ(b.cz));
    if (gente(x, z, b.t.alcance)) { b.para += 1 / 30; if (b.para > 1.5) { b.para = 0; b.rota.length = 0; b.depois = null; b.modo = 'parado'; b.espera = 1; } return false; }
    if (Math.cos(b.quer - b.rot) < 0.8) return false; // vira antes de sair
    b.rota.pop();
    b.nx = c[0]; b.nz = c[1];
    b.andou = 0;
    return true;
  }
  const indo = (b) => b.nx !== b.cx || b.nz !== b.cz;
  function anda(b, dt) {
    if (!indo(b) && !passoNovo(b)) return 0;
    const ax = cellX(b.cx), az = cellZ(b.cz), bx = cellX(b.nx), bz = cellZ(b.nz);
    // gente no caminho: espera; se demorar, volta para a célula de onde saiu
    const fx = b.pos.x + Math.sin(b.quer) * 0.25, fz = b.pos.z + Math.cos(b.quer) * 0.25;
    if (gente(fx, fz, b.t.alcance - 0.05) && Math.hypot(px - bx, pz - bz) < Math.hypot(px - ax, pz - az) + 0.3) {
      b.para += dt;
      if (b.para > 1.4) {
        b.para = 0;
        [b.cx, b.cz, b.nx, b.nz] = [b.nx, b.nz, b.cx, b.cz];
        b.andou = 1 - b.andou;
        b.rota.length = 0; b.depois = null;
        b.quer = Math.atan2(cellX(b.nx) - cellX(b.cx), cellZ(b.nz) - cellZ(b.cz));
      }
      return 0;
    }
    b.para = 0;
    const d = b.t.vel * dt * clamp(Math.cos(b.quer - b.rot) * 1.4 - 0.2, 0.05, 1);
    b.andou = Math.min(1, b.andou + d);
    const k = b.andou, y0 = world.topY(b.cx, b.cz), y1 = world.topY(b.nx, b.nz);
    b.pos.set(ax + (bx - ax) * k, y0 + (y1 - y0) * suave(k * 2 - 0.5) + (y0 !== y1 ? 0.18 * Math.sin(Math.PI * k) : 0), az + (bz - az) * k);
    if (k >= 1) { b.cx = b.nx; b.cz = b.nz; if (!b.rota.length) chegou(b); }
    return b.t.vel;
  }

  // ---------- um quadro de um bicho ----------
  function gira(b, n, x = 0, y = 0, z = 0) { b.ossos[n]?.rotation.set(x, y, z); }
  function move(b, n, x, y, z) { const o = b.ossos[n]; if (o) o.position.copy(o.userData.repouso).add(tmp.set(x, y, z)); }
  const tmp = new THREE.Vector3();

  function atualiza(b, dt) {
    const { t } = b;
    b.d = Math.hypot(b.pos.x - px, b.pos.z - pz);
    b.group.visible = !b.semLugar && b.d < LONGE;
    if (!b.group.visible) { b.sumido = true; b.group.scale.setScalar(0); return; } // escala zero: some da malha de todos
    if (b.sumido) { // voltou à vista: já na pose da hora, sem se levantar do nada
      b.sumido = false;
      if (gente(b.pos.x, b.pos.z, t.alcance)) muda(b); // alguém surgiu bem aqui (jogo carregado, saída de uma porta)
      if (noite(b) && !indo(b)) { b.modo = 'dorme'; b.espera = rand(3, 8); b.rota.length = 0; b.deita = b.sono = 1; } else if (b.modo === 'dorme') { b.modo = 'parado'; b.deita = b.sono = 0; }
    }
    b.feliz += dt;
    const carinho = b.feliz < 1.9;
    let v = 0;
    if (indo(b) || (b.modo === 'anda' && !carinho)) v = b.deita > 0.25 ? 0 : anda(b, dt);
    else if (!carinho) {
      b.pos.y = damp(b.pos.y, world.topY(b.cx, b.cz), 12, dt);
      b.espera -= dt;
      if (b.espera <= 0) decide(b);
    }
    // o jogador chega: olha para ele e, se estiver à toa, vira o corpo
    const vendo = b.d < 3 && b.sono < 0.5, rumo = Math.atan2(px - b.pos.x, pz - b.pos.z);
    if (carinho || b.d > 2.6) b.atento = 0;
    if (carinho || (vendo && b.modo === 'parado' && b.d < 1.9 && b.atento < (noite(b) ? 1.5 : 5))) { // dá atenção por um tempo e volta à vida (ou ao sono)
      b.atento += dt;
      if (!indo(b)) b.quer = rumo;
      b.espera = Math.max(b.espera, 0.6);
    }
    // empurrado (a pessoa quer andar e não sai do lugar): abre passagem; se não der, cede e deixa passar, para ninguém ficar preso
    const colado = b.d < t.raio + t.meio + 0.5 ? distancia(b, px, pz) - t.raio : 9;
    if (colado < 0.26 && vel < 0.7 && Math.hypot(ctx.input?.x ?? 0, ctx.input?.z ?? 0) > 0.3) {
      const a = b.aperto;
      b.aperto += dt;
      if (a <= 0.6 && b.aperto > 0.6 && !indo(b) && !carinho) { const c = sorteia(b, 2.3); if (c) vai(b, c[0], c[1]); }
      if (b.aperto > 1.3) b.cede = true;
    } else b.aperto = Math.max(0, b.aperto - dt * 2);
    if (b.cede && colado > 0.24) b.cede = false;
    const antes = b.rot;
    if (b.deita < 0.3 || b.modo === 'parado') b.rot = dampAngle(b.rot, b.quer, t.ave ? 8 : 3.6, dt);
    // corpo comprido não gira por cima de quem está encostado: espera a pessoa sair
    if (b.rot !== antes && !b.cede && b.d < t.raio + t.meio + 0.3) {
      const nova = b.rot, dn = distancia(b, px, pz);
      b.rot = antes;
      if (dn > t.raio + 0.18 || dn >= distancia(b, px, pz)) b.rot = nova;
    }
    const giro = dt > 0 ? Math.atan2(Math.sin(b.rot - antes), Math.cos(b.rot - antes)) / dt : 0;
    b.group.rotation.y = b.rot;
    b.surge = Math.min(1, b.surge + dt * 3);
    b.group.scale.setScalar(0.3 + 0.7 * suave(b.surge));

    // ---------- pose ----------
    const tempo = (b.fase += dt), dorme = b.modo === 'dorme', deitado = (dorme || b.modo === 'deita') && !indo(b);
    b.deita = damp(b.deita, deitado ? 1 : 0, 3.4, dt);
    b.sono = damp(b.sono, dorme && !carinho ? 1 : 0, 2.5, dt);
    b.anda = damp(b.anda, v > 0 ? 1 : clamp(Math.abs(giro) * 0.35, 0, 0.6), 9, dt);
    b.come = damp(b.come, !carinho && (b.modo === 'pasta' || b.modo === 'cocho') ? 1 : 0, 3.5, dt);
    b.bico = damp(b.bico, !carinho && b.modo === 'cisca' ? 1 : 0, 6, dt);
    if (b.modo === 'pasta' || b.modo === 'cisca') b.prato = damp(b.prato ?? 0, 0, 6, dt); else if (b.modo === 'cocho') b.prato = damp(b.prato ?? 1, 1, 6, dt);
    b.passo = (b.passo + (v * dt + Math.abs(giro) * dt * 0.12) / t.perna) % 1;
    const w = b.anda, D = suave(b.deita), f = b.passo * Math.PI * 2, respira = Math.sin(tempo * (b.sono > 0.5 ? 1.3 : 2.1));
    // carinho: dois pulinhos macios e corpo balançando
    const e = carinho ? Math.sin(Math.min(1, b.feliz / 0.25) * Math.PI / 2) * suave((1.9 - b.feliz) / 0.4) : 0;
    const salto = e && b.feliz < 1 ? Math.abs(Math.sin(b.feliz * Math.PI * 2)) * (t.ave ? 0.13 : 0.07) * (1 - D) : 0;
    const { raiz, body } = b.ossos;
    raiz.position.y = b.ossos.raiz.userData.repouso.y - t.baixa * D + salto + (t.ave ? 0 : Math.abs(Math.sin(f)) * 0.012 * w);
    raiz.rotation.z = (t.ave ? 0.09 : 0.03) * Math.sin(f) * w + e * 0.05 * Math.sin(b.feliz * 13);
    const incha = 1 + respira * (0.008 + 0.014 * b.sono) - (salto ? 0 : e * 0.03 * Math.abs(Math.cos(b.feliz * Math.PI * 2)));
    body.scale.set(1 / Math.sqrt(incha), incha, 1 / Math.sqrt(incha));

    // cabeça: olha para o jogador; come; dorme
    let olha = 0;
    if (vendo && !b.come) olha = clamp(Math.atan2(Math.sin(rumo - b.rot), Math.cos(rumo - b.rot)), -0.75, 0.75);
    else if (vendo && b.come < 0.3) olha = clamp(Math.atan2(Math.sin(rumo - b.rot), Math.cos(rumo - b.rot)), -0.6, 0.6);
    else if (b.modo === 'parado' || b.modo === 'deita') olha = 0.45 * Math.sin(tempo * 0.45) * Math.max(0, Math.sin(tempo * 0.21 + 1));
    b.olha = damp(b.olha, olha * (1 - b.sono), 5, dt);
    b.olhaX = damp(b.olhaX, vendo && !b.come ? -0.22 * clamp(1.6 - b.d * 0.5, 0, 1) * (t.topo < 1 ? 1 : 0.35) : 0, 5, dt);
    const c = b.come, p = b.prato ?? 0, P0 = t.pasto, P1 = t.cocho, m = (i) => P0[i] + (P1[i] - P0[i]) * p;
    const mastiga = c * Math.sin(tempo * 7) * 0.05;
    // bicada: três rápidas e uma pausa
    const ritmo = (tempo * 0.75) % 1, bica = t.ave ? (b.bico + c) * Math.max(0, Math.sin(ritmo * Math.PI * 6)) * (ritmo < 0.5 ? 1 : 0) : c;
    const cisca = b.bico * (ritmo >= 0.5 ? 1 : 0);
    const nuca = t.ave ? bica : c;
    body.rotation.set(m(0) * nuca + 0.06 * w * (t.ave ? 1 : 0) + 0.12 * cisca, 0, 0);
    move(b, 'head', 0, -m(2) * nuca - (t.ave ? 0.055 * b.sono : 0.1 * b.sono * (t.topo > 1 ? 1 : 0.4)), m(3) * nuca + (t.ave ? 0.022 * Math.sin(f * 2) * w : 0));
    gira(b, 'head', m(1) * nuca + mastiga + b.olhaX + 0.32 * b.sono + (t.ave ? 0 : 0.035 * Math.sin(f * 2) * w) - 0.12 * e, b.olha * (1 - nuca) + (t.ave ? 0.5 : 0.22) * b.sono, 0.14 * e * Math.sin(b.feliz * 9) + 0.1 * b.sono);

    // olhos: piscam, fecham no sono e no carinho
    b.pisca -= dt;
    if (b.pisca < -0.13) b.pisca = rand(2, 5);
    const fecha = b.sono > 0.5 || e > 0.4 || b.pisca < 0;
    b.fecha = damp(b.fecha, fecha ? 1 : 0, 28, dt);
    if (b.ossos.eyes) b.ossos.eyes.scale.y = 1 - 0.88 * b.fecha;

    // pernas
    const A = (t.ave ? 0.6 : 0.42) * w, dobra = t.ave ? 0 : D;
    if (t.ave) {
      const some = 1 - D; // choca: as pernas somem sob as penas
      for (const [n, s] of [['legL', 1], ['legR', -1]]) {
        const patada = cisca * Math.max(0, s * Math.sin(tempo * 9));
        gira(b, n, -A * s * Math.sin(f) * some + 0.9 * patada);
        move(b, n, 0, t.baixa * D, 0);
        b.ossos[n].scale.y = Math.max(0.15, 1 - 0.85 * D);
      }
      const bate = e ? 0.55 + 0.55 * Math.sin(b.feliz * 26) : 0;
      gira(b, 'wingL', 0, 0, e * bate + 0.05 * respira * (1 - b.sono) + 0.1 * w * Math.abs(Math.sin(f)));
      gira(b, 'wingR', 0, 0, -(e * bate + 0.05 * respira * (1 - b.sono) + 0.1 * w * Math.abs(Math.sin(f))));
    } else {
      const s = Math.sin(f), abre = 0.2 * dobra;
      gira(b, 'legFL', -A * s - 1.42 * dobra, 0, abre);
      gira(b, 'legFR', A * s - 1.42 * dobra, 0, -abre);
      gira(b, 'legBL', A * s - 1.38 * dobra, 0, abre * 1.4);
      gira(b, 'legBR', -A * s - 1.38 * dobra, 0, -abre * 1.4);
    }
    // rabo, orelhas e sininho
    const mosca = Math.max(0, Math.sin(tempo * 0.9 + 2)) ** 3;
    gira(b, 'tail', 0.1 * D, (0.12 + 0.55 * mosca * (1 - b.sono) + 0.5 * e) * Math.sin(tempo * (e ? 15 : 4.2)), (0.1 + 0.4 * mosca * (1 - b.sono)) * Math.sin(tempo * 4.2 + 0.6) * (b.tipo === 'porquinho' ? 0.3 : 1));
    const abana = Math.max(0, Math.sin(tempo * 1.35)) ** 12 * Math.sin(tempo * 24) * 0.3 * (1 - b.sono);
    gira(b, 'earL', 0, 0, -0.22 * b.sono + abana + 0.16 * e * Math.sin(b.feliz * 13));
    gira(b, 'earR', 0, 0, 0.22 * b.sono - abana + 0.16 * e * Math.sin(b.feliz * 13));
    gira(b, 'bell', -m(0) * nuca + 0.25 * Math.cos(f * 2) * w * 0.5, 0, 0.3 * Math.sin(f) * w + 0.5 * e * Math.sin(b.feliz * 13));

    // de vez em quando se faz ouvir, baixinho
    b.fala -= dt;
    if (b.fala <= 0) { b.fala = rand(25, 70); if (b.d < 7 && b.sono < 0.2) ctx.audio.play?.(t.som, { vol: 0.35 * (1 - b.d / 9), pitch: rand(0.95, 1.08) }); }
  }

  // ---------- coraçõezinhos (o mesmo modelo que cai no deserto) ----------
  const MAX = 10, coracoes = Array.from({ length: MAX }, () => ({ t: 9, x: 0, y: 0, z: 0, dx: 0, a: 0, k: 1 }));
  let malha = null, vivos = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  function solta(b) {
    if (!malha && assets.has('coracao')) {
      malha = new THREE.InstancedMesh(assets.geo('coracao'), toon, MAX);
      malha.frustumCulled = false;
      group.add(malha);
    }
    const f = b.rot, frente = b.meio + 0.1;
    let n = 0;
    for (const c of coracoes) {
      if (c.t < 1.6 || n >= 4) continue;
      Object.assign(c, { t: -0.16 * n, x: b.pos.x + Math.sin(f) * frente + rand(-0.16, 0.16), y: b.pos.y + b.t.topo * (b.deita > 0.5 ? 0.75 : 1), z: b.pos.z + Math.cos(f) * frente + rand(-0.16, 0.16), dx: (n % 2 ? 1 : -1) * rand(0.05, 0.14), a: rand(0, 6), k: n ? rand(0.55, 0.8) : 1 });
      n++;
    }
    vivos = 1;
  }
  function voam(dt) {
    if (!vivos || !malha) return;
    vivos = 0;
    let n = 0;
    const yaw = ctx.cam?.yaw ?? 0; // sempre de frente para quem olha
    for (const c of coracoes) {
      if (c.t >= 1.6) continue;
      c.t += dt;
      vivos++;
      if (c.t <= 0 || c.t >= 1.6) continue;
      const lado = Math.sin(c.a + c.t * 4) * 0.05 + c.dx * c.t, k = c.k * Math.min(1, c.t * 7) * suave((1.6 - c.t) / 0.45) * (1 + 0.25 * Math.max(0, 1 - c.t * 5));
      Q.setFromEuler(E.set(0, yaw + 0.25 * Math.sin(c.t * 5), 0.2 * Math.sin(c.a + c.t * 4)));
      malha.setMatrixAt(n++, M.compose(V.set(c.x + Math.cos(yaw) * lado, c.y + 0.42 * c.t, c.z - Math.sin(yaw) * lado), Q, S.setScalar(k)));
    }
    malha.count = n;
    malha.visible = n > 0;
    malha.instanceMatrix.needsUpdate = true;
  }

  // ---------- carinho ----------
  /** Distância do ponto ao corpo do bicho (cápsula). */
  function distancia(b, x, z) {
    const s = Math.sin(b.rot), c = Math.cos(b.rot), k = clamp((x - b.pos.x) * s + (z - b.pos.z) * c, -b.meio, b.meio);
    return Math.hypot(x - b.pos.x - s * k, z - b.pos.z - c * k);
  }

  const marca = () => { sujo = true; };
  for (const e of ['terrain', 'object:add', 'object:remove', 'object:change', 'object:move']) events.on(e, marca);

  return {
    get list() { return aberta ? list : NINGUEM; },
    group,
    /** Há um cercado fechado agora? (npc.js: lá dentro não é lugar de gente) */
    get fechado() { if (hist && sujo) acha(); return fechado; },
    /** Bicho mais perto do ponto, ou null (alcance: 1,3 m do corpo). */
    perto(x, z) {
      let melhor = null, bd = TOCA;
      if (!aberta) return null;
      for (const b of list) {
        if (b.semLugar || !b.group.visible) continue;
        const d = distancia(b, x, z);
        if (d < bd) { bd = d; melhor = b; }
      }
      return melhor;
    },
    /** Faz festa no bicho; false se ele ainda estiver no meio de outra. */
    carinho(b) {
      if (!b || b.feliz < 1.2) return false;
      b.feliz = 0;
      if (b.modo !== 'dorme' && b.modo !== 'deita') { b.modo = indo(b) ? 'anda' : 'parado'; b.rota.length = 0; b.depois = null; }
      b.espera = Math.max(b.espera, 2.4);
      solta(b);
      ctx.audio.play?.(b.t.som);
      events.emit('carinho', { tipo: b.tipo, id: b.id });
      return true;
    },
    /** Células ocupadas: para não pôr nada em cima deles. */
    cells() {
      const r = [];
      if (aberta) for (const b of list) if (!b.semLugar) { r.push([b.cx, b.cz]); if (indo(b)) r.push([b.nx, b.nz]); }
      return r;
    },
    /** Refaz o cercado e põe todos em lugar válido já (ao sair do modo edição; update() também faz isso sozinho). */
    volta() { acha(); },
    /** Lugares permitidos agora (conferência). */
    get celulas() { return celulas; },
    get casa() { return casa; },
    update(dt) {
      if (!(dt > 0) || ctx.mode === 'dentro') return;
      const p = ctx.player.pos;
      vel = damp(vel, Math.min(6, Math.hypot(p.x - px, p.z - pz) / dt), 8, dt);
      px = p.x; pz = p.z;
      if (sujo) acha();
      if (!aberta) return;
      if (hist && (tenta -= dt) <= 0) { // quem ficou sem lugar procura de novo
        tenta = 3;
        for (const b of list) if (b.semLugar) muda(b);
      }
      for (const b of list) atualiza(b, dt);
      cerca();
      voam(dt);
    },
  };
}
