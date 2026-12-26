// O barquinho que traz os moradores (contrato 1.0, seção 8). Dono: movimento.
// O estado manda: `barco{npc}` põe a cena na água; encostou, a pessoa acena e historia.desembarca(npc) a faz existir. Daí em diante
// quem a move é npc.js (pula do barco e anda pelo píer); a malinha vai junto. Taparam a água ou tiraram o porto: desembarca sem cena.
import { BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, Quaternion, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_H, N, WATER_Y, cellX, cellZ, clamp, dampAngle, idx, inMap, lerp, toCell } from './core.js';
import { footprint, pierOf } from './data/buildings.js';
import { NPCS } from './data/npcs.js';
import { createRig } from './anim.js';
import { toon } from './material.js';

const VIAGEM = 12, VEL = [2.2, 4.2]; // s da borda do mar ao cais; m/s, limites para isso
const LONGE = 15;                    // m além da borda do mapa em que ele aparece e some
const FREIA = 1.1, ARRANCA = 1.3;    // m/s²
const PROA = 1.25;                   // m do centro à ponta, com uma folga
const ASSENTO = { y: 0.06, z: -0.2 };
const ACENA = 1.45, ESPERA = 1.9;    // s acenando a bordo; s até o barco sair depois que ela pula
const MALA = 40;                     // s que a malinha ainda fica com ela depois de chegar
const BOTE = 0.62;                   // tamanho do barco a remo em relação ao barquinho: 1,4 m, com água dos lados num canal de 1 bloco
const CANAL = 5;                     // blocos do porto em que o barco a remo pode ficar parado
const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Malinha com as correias, pendurada pela alça (origem na mão). */
function criaMala() {
  const pinta = (g, hex) => {
    const c = new Color(hex), n = g.attributes.position.count;
    g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  const tira = (x) => pinta(new BoxGeometry(0.026, 0.158, 0.094), '#8f552c').translate(x, -0.125, 0);
  const canto = (x, y) => pinta(new CylinderGeometry(0.02, 0.02, 0.092, 10).rotateX(Math.PI / 2), '#ecc088').translate(x, -0.125 + y, 0);
  const m = new Mesh(mergeGeometries([
    pinta(new BoxGeometry(0.22, 0.15, 0.085), '#d9825c').translate(0, -0.125, 0), tira(-0.06), tira(0.06),
    canto(-0.1, 0.065), canto(0.1, 0.065), canto(-0.1, -0.065), canto(0.1, -0.065),
    pinta(new TorusGeometry(0.035, 0.009, 7, 14, Math.PI), '#8f552c').translate(0, -0.05, 0),
  ].map((g) => (g.index ? g.toNonIndexed() : g))), toon);
  m.castShadow = true;
  return m;
}
/** No lugar do modelo, se ele faltar. */
function caixa() {
  const g = new BoxGeometry(0.9, 0.5, 2.3), c = new Color('#c78f58'), n = g.attributes.position.count, grupo = new Group();
  g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  grupo.add(new Mesh(g, toon));
  return grupo;
}

/**
 * Menor caminho pela água, da célula `vaga` até a borda do mapa (ou até `ate`): [[cx, cz], ...] a partir da vaga, ou null.
 * Passa em canal de 1 bloco, mas prefere água aberta. `mar`: Uint8Array de world.mar().
 */
export function rotaDoMar(mar, vaga, ate = null) {
  const agua = (x, z) => inMap(x, z) && mar[idx(x, z)] === 1;
  if (!agua(...vaga)) return null;
  const custo = new Float64Array(N * N).fill(Infinity), de = new Int32Array(N * N).fill(-1), feito = new Uint8Array(N * N), baldes = [[idx(...vaga)]];
  custo[idx(...vaga)] = 0;
  const perto = (x, z) => (VIZ.some(([a, b]) => inMap(x + a, z + b) && !agua(x + a, z + b)) ? 5 : VIZ.some(([a, b]) => inMap(x + 2 * a, z + 2 * b) && !agua(x + 2 * a, z + 2 * b)) ? 2 : 0);
  let fim = -1;
  for (let c = 0; c < baldes.length && fim < 0; c++) for (const k of baldes[c] ?? []) { // custos inteiros: uma fila por custo
    if (feito[k]) continue;
    feito[k] = 1;
    const x = k % N, z = (k - x) / N;
    if (ate ? x === ate[0] && z === ate[1] : !x || !z || x === N - 1 || z === N - 1) { fim = k; break; }
    for (const [a, b] of VIZ) {
      const nx = x + a, nz = z + b;
      if (!agua(nx, nz) || (a && b && !(agua(nx, z) && agua(x, nz)))) continue; // não corta quina de terra
      const q = idx(nx, nz), novo = c + (a && b ? 6 : 4) + perto(nx, nz);
      if (novo >= custo[q]) continue;
      custo[q] = novo;
      de[q] = k;
      (baldes[novo] ??= []).push(q);
    }
  }
  if (fim < 0) return null;
  const lista = [];
  for (let k = fim; k >= 0; k = de[k]) lista.push([k % N, Math.floor(k / N)]);
  return lista.reverse();
}

/** Estica o caminho onde a água é larga e arredonda as curvas. Pontos em metros, na mesma ordem. */
export function alisa(mar, cells) {
  const livre = (x, z) => { const a = toCell(x), b = toCell(z); return !inMap(a, b) || mar[idx(a, b)] === 1; };
  const P = cells.map(([cx, cz]) => ({ x: cellX(cx), z: cellZ(cz) }));
  const reto = (a, b) => { // cabe o barco inteiro na linha de a até b?
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), lx = -dz / d * 0.85, lz = dx / d * 0.85;
    for (let s = 0; s <= d; s += 0.25) for (const k of [-1, 0, 1]) if (!livre(a.x + dx * s / d + lx * k, a.z + dz * s / d + lz * k)) return false;
    return true;
  };
  const cantos = [P[0]];
  for (let i = 0; i < P.length - 1;) {
    let j = P.length - 1;
    while (j > i + 1 && !reto(P[i], P[j])) j--;
    cantos.push(P[i = j]);
  }
  const out = [cantos[0]];
  for (let i = 1; i < cantos.length - 1; i++) {
    const a = cantos[i - 1], b = cantos[i], c = cantos[i + 1], d1 = Math.hypot(a.x - b.x, a.z - b.z), d2 = Math.hypot(c.x - b.x, c.z - b.z);
    const r1 = Math.min(d1 * 0.45, 2.2) / d1, r2 = Math.min(d2 * 0.45, 2.2) / d2;
    const u = { x: lerp(b.x, a.x, r1), z: lerp(b.z, a.z, r1) }, v = { x: lerp(b.x, c.x, r2), z: lerp(b.z, c.z, r2) };
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, m = 1 - t;
      out.push({ x: m * m * u.x + 2 * m * t * b.x + t * t * v.x, z: m * m * u.z + 2 * m * t * b.z + t * t * v.z });
    }
  }
  if (cantos.length > 1) out.push(cantos.at(-1));
  return out;
}

export function createBarco(ctx) {
  const { world, events, assets, historia } = ctx;
  const group = new Group();
  group.name = 'barco';
  if (!historia.ativa) return { group, ocupado: false, update() {} };

  ctx.scene.add(group);
  const nau = assets.has('barquinho') ? assets.make('barquinho') : caixa(), vela = nau.userData.parts?.vela;
  nau.visible = false;
  group.add(nau);
  let bote = null;              // o barco a remo do canalzinho
  let tempo = 0, sujo = true, olhar = 0;
  let fase = null, espera = 0;  // null | 'vem' | 'acena' | 'desce' | 'vai'; s nela
  let rota = null;              // { pts, ac (m acumulados), len }: do cais (0) para o mar
  let s = 0, v = 0, cruza = 3;  // m até o cais, m/s, velocidade de cruzeiro
  let yaw = 0, vira = 0;
  let pessoa = null;            // quem vem a bordo: { id, g, rig, mala }
  let pendente = historia.viagem; // já vinha no save: desembarca assim que o jogo andar
  const malas = [];             // malinhas que ficaram com quem chegou: { mesh, n, t }
  const q1 = new Quaternion(), q2 = new Quaternion();

  // ---------- rota ----------
  function mede(pts) {
    const ac = [0];
    for (let i = 1; i < pts.length; i++) ac.push(ac[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    return { pts, ac, len: ac.at(-1) };
  }
  /** Ponto a `d` m do cais e o rumo de quem vai para o mar. */
  const at = { x: 0, z: 0, dx: 0, dz: 1 };
  function ponto(d) {
    const { pts, ac } = rota;
    let i = 1;
    while (i < pts.length - 1 && ac[i] < d) i++;
    const a = pts[i - 1], b = pts[i], l = ac[i] - ac[i - 1] || 1, k = (d - ac[i - 1]) / l;
    at.x = lerp(a.x, b.x, k); at.z = lerp(a.z, b.z, k);
    at.dx = (b.x - a.x) / l; at.dz = (b.z - a.z) / l;
    return at;
  }
  function planeja(cais, ate = null) {
    const mar = world.mar(), cells = rotaDoMar(mar, cais.vaga, ate);
    if (!cells) return null;
    const pts = alisa(mar, cells), agua = (x, z) => !inMap(x, z) || mar[idx(x, z)] === 1;
    if (!ate) { // mar aberto, para fora do mapa
      const [x, z] = cells.at(-1), nx = x === 0 ? -1 : x === N - 1 ? 1 : 0, nz = nx ? 0 : z === 0 ? -1 : 1;
      pts.push({ x: cellX(x) + nx * LONGE, z: cellZ(z) + nz * LONGE });
    }
    if (pts.length < 2) return null;
    // a proa para antes do píer (ou da margem) que estiver depois da vaga
    const [a, b] = [pts[0], pts[1]], d = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
    if (!agua(toCell(a.x - ux), toCell(a.z - uz))) {
      const r = mede(pts), recua = Math.min(PROA - 0.5, r.len - 0.1);
      let i = 1;
      while (i < pts.length - 1 && r.ac[i] <= recua) i++;
      const k = (recua - r.ac[i - 1]) / (r.ac[i] - r.ac[i - 1]);
      pts.splice(0, i, { x: lerp(pts[i - 1].x, pts[i].x, k), z: lerp(pts[i - 1].z, pts[i].z, k) });
    }
    const r = mede(pts);
    // na volta sai de ré até ter espaço para girar
    r.gira = r.len;
    for (let m = 2; m < r.len; m += 0.5) {
      rota = r;
      ponto(m);
      const cx = toCell(at.x), cz = toCell(at.z);
      if (VIZ.every(([i, j]) => agua(cx + i, cz + j))) { r.gira = m; break; }
    }
    return r;
  }

  // ---------- a pessoa ----------
  function embarca(id) {
    const data = NPCS.find((n) => n.id === id), modelo = data && assets.has(data.model) ? data.model : 'coelho';
    const g = assets.make(modelo), rig = createRig(g), mala = criaMala();
    nau.add(g);
    g.position.set(0, ASSENTO.y, ASSENTO.z);
    rig.parts.handL?.add(mala);
    pessoa = { id, g, rig, mala };
  }
  /** A mala fica de pé, seja qual for o balanço do braço. */
  function prumo(mala, g) {
    g.updateWorldMatrix(true, false);
    mala.parent.updateWorldMatrix(true, false);
    mala.quaternion.copy(mala.parent.getWorldQuaternion(q1).invert()).multiply(g.getWorldQuaternion(q2));
  }
  function tiraPessoa() {
    if (!pessoa) return;
    pessoa.g.removeFromParent();
    if (!malas.some((m) => m.mesh === pessoa.mala)) pessoa.mala.geometry.dispose();
    pessoa = null;
  }
  const desembarca = (id) => { if (historia.viagem === id) historia.desembarca(id); };
  const vizinho = (id) => ctx.npcs?.list.find((n) => n.id === id) ?? null;
  /** O vizinho de verdade já existe: começa de onde a pessoa estava a bordo e leva a malinha. */
  function passaPara(n) {
    const { g, mala } = pessoa, mao = n.rig.parts.handL, { x, y, z } = g.getWorldPosition(new Vector3());
    if (n.desce && n.andando) { Object.assign(n, { sx: x, sy: y, sz: z }); n.pos.set(x, y, z); }
    if (mao) { mao.add(mala); malas.push({ mesh: mala, n, t: 0 }); }
    tiraPessoa();
  }

  // ---------- a viagem ----------
  function parte(id) {
    encerra();
    const cais = world.cais();
    rota = cais ? planeja(cais) : null;
    if (!rota) { desembarca(id); return; }
    embarca(id);
    s = rota.len;
    cruza = clamp(rota.len / VIAGEM * 1.15, ...VEL);
    v = cruza;
    fase = 'vem';
    ponto(s);
    yaw = Math.atan2(-at.dx, -at.dz);
    nau.visible = true;
  }
  function encerra() {
    tiraPessoa();
    fase = rota = null;
    nau.visible = false;
  }
  /** O mundo mudou com o barco a caminho: a água que falta ainda está lá? */
  function confere() {
    if (!rota || !fase) return;
    const cais = world.cais(), mar = world.mar();
    let boa = !!cais || fase === 'vai';
    for (let m = 0; boa && m < (fase === 'vem' ? s : rota.len); m += 0.5) {
      ponto(m);
      const cx = toCell(at.x), cz = toCell(at.z);
      if (inMap(cx, cz) && !mar[idx(cx, cz)]) boa = false;
    }
    if (boa) return;
    if (fase === 'vem' && cais) {
      const cx = toCell(nau.position.x), cz = toCell(nau.position.z), nova = inMap(cx, cz) ? planeja(cais, [cx, cz]) : planeja(cais);
      if (nova) { rota = nova; s = Math.min(rota.len, inMap(cx, cz) ? rota.len : s); return; }
    }
    const id = pessoa?.id;
    encerra();
    if (id) desembarca(id);
  }

  function navega(dt) {
    const vem = fase === 'vem';
    if (vem) {
      v = Math.min(cruza, Math.sqrt(2 * FREIA * Math.max(0, s)) + 0.12);
      s = Math.max(0, s - v * dt);
    } else {
      const quer = s < rota.gira ? 0.95 : Math.abs(vira) > 0.35 ? 0.7 : cruza;
      v += clamp(quer - v, -FREIA * dt, ARRANCA * dt);
      s = Math.min(rota.len, s + v * dt);
    }
    ponto(s);
    const re = !vem && s < rota.gira, alvo = vem || re ? Math.atan2(-at.dx, -at.dz) : Math.atan2(at.dx, at.dz), antes = yaw;
    yaw = dampAngle(yaw, alvo, vem || re ? 3.2 : 1.7, dt);
    vira = Math.atan2(Math.sin(alvo - yaw), Math.cos(alvo - yaw));
    const giro = Math.atan2(Math.sin(yaw - antes), Math.cos(yaw - antes)) / Math.max(dt, 1e-3);
    nau.position.x = at.x;
    nau.position.z = at.z;
    boia(nau, yaw, giro, v / cruza);
    espuma(dt);
    if (vem && s <= 0.02) { fase = 'acena'; espera = 0; v = 0; }
    else if (!vem && s >= rota.len - 0.01) encerra();
  }
  function boia(o, rumo, giro = 0, anda = 0) {
    o.position.y = WATER_Y + 0.025 * Math.sin(tempo * 1.7);
    o.rotation.set(-0.03 * anda + 0.025 * Math.sin(tempo * 1.3), rumo, 0.035 * Math.sin(tempo * 1.05 + 1) + clamp(giro * 0.12, -0.12, 0.12), 'YXZ');
    if (o === nau && vela) vela.rotation.y = 0.3 + 0.08 * Math.sin(tempo * 0.9) + clamp(giro * 0.5, -0.4, 0.4);
  }
  let rastro = 0;
  function espuma(dt) {
    if (v < 0.5 || (rastro -= dt) > 0) return;
    rastro = 0.16;
    const perto = Math.hypot(nau.position.x - ctx.player.pos.x, nau.position.z - ctx.player.pos.z) < 30, popa = fase === 'vai' && s < rota.gira ? 1 : -1;
    if (perto) ctx.terrain.puff?.(nau.position.x + Math.sin(yaw) * popa, WATER_Y + 0.05, nau.position.z + Math.cos(yaw) * popa, '#f4fffb', 2, { spread: 0.3, up: 0.5 });
  }

  /** Encostado: acena, pula para as tábuas (npc.js) e o barco vai embora. */
  function encostado(dt) {
    boia(nau, yaw);
    espera += dt;
    if (fase === 'acena') {
      if (espera >= 0.25 && !pessoa.acenou) { pessoa.acenou = true; pessoa.rig.play('wave'); }
      const { pos } = ctx.player, a = nau.position, perto = ctx.mode === 'fora' && Math.hypot(pos.x - a.x, pos.z - a.z) < 14;
      if (perto) pessoa.g.rotation.y = dampAngle(pessoa.g.rotation.y, Math.atan2(pos.x - a.x, pos.z - a.z) - yaw, 8, dt);
      if (espera < ACENA) return;
      fase = 'desce';
      espera = 0;
      desembarca(pessoa.id); // npc.js cria o vizinho no próximo quadro
      return;
    }
    if (pessoa) {
      const n = vizinho(pessoa.id);
      if (n) passaPara(n);
      else if (espera > 0.5) tiraPessoa();
    }
    if (espera > ESPERA) { fase = 'vai'; s = v = 0; }
  }
  function updateMalas(dt) {
    for (let i = malas.length - 1; i >= 0; i--) {
      const m = malas[i];
      m.t += dt;
      const some = clamp((m.t - MALA) / 0.4, 0, 1);
      m.mesh.scale.setScalar(Math.max(0.001, 1 - some));
      if (m.mesh.parent) prumo(m.mesh, m.n.group);
      if (some >= 1 || !m.mesh.parent) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); malas.splice(i, 1); }
    }
  }

  // ---------- o barco a remo, parado no canalzinho ----------
  function poeBote() {
    const cais = world.cais(), mar = cais && world.mar();
    let melhor = null, nota = -Infinity;
    if (cais && assets.has('barquinho')) {
      const { w, d } = footprint(cais.obj), { cx: x0, cz: z0 } = cais.obj, fica = new Set(pierOf(cais.obj).map(([x, z]) => idx(x, z)));
      const usa = new Set((rotaDoMar(mar, cais.vaga) ?? []).map(([x, z]) => idx(x, z)));
      const serve = (x, z) => inMap(x, z) && mar[idx(x, z)] === 1 && !fica.has(idx(x, z)) && !usa.has(idx(x, z));
      for (let z = z0 - CANAL; z < z0 + d + CANAL; z++) for (let x = x0 - CANAL; x < x0 + w + CANAL; x++) {
        if (!serve(x, z) || !world.eraTerra(x, z)) continue;
        for (const [a, b] of [VIZ[0], VIZ[2]]) { // no meio de três blocos de água em linha: sobra água na proa e na popa
          if (!serve(x + a, z + b) || !serve(x - a, z - b)) continue;
          const margens = VIZ.slice(0, 4).filter(([i, j]) => inMap(x + i, z + j) && !mar[idx(x + i, z + j)]).length;
          const n = margens * 3 - Math.hypot(x - cais.vaga[0], z - cais.vaga[1]) * 0.2;
          if (n > nota) { nota = n; melhor = { x: cellX(x), z: cellZ(z), rot: Math.atan2(a, b) }; }
        }
      }
    }
    if (melhor && !bote) {
      bote = assets.make('barquinho');
      bote.scale.setScalar(BOTE);
      if (bote.userData.parts?.vela) bote.userData.parts.vela.visible = false; // vela recolhida
      group.add(bote);
    }
    if (!bote) return;
    bote.visible = !!melhor;
    if (melhor) { bote.position.set(melhor.x, WATER_Y, melhor.z); bote.userData.rumo = melhor.rot; }
  }

  events.on('barco', ({ npc }) => { pendente = null; parte(npc); });
  events.on('chegada', ({ npc }) => { // alguém a desembarcou antes (dormiu, por exemplo): o barco dá meia-volta de onde está
    if (pessoa?.id !== npc || fase === 'desce') return;
    tiraPessoa();
    fase = 'vai';
  });
  const marca = () => { sujo = true; };
  for (const e of ['terrain', 'object:add', 'object:remove', 'object:change', 'object:move', 'obra']) events.on(e, marca);

  return {
    group,
    /** Há um barco a caminho, com gente a bordo ou desembarcando? */
    get ocupado() { return !!fase && fase !== 'vai'; },
    update(dt) {
      tempo += dt;
      if (pendente) { // recarregou com o barco a caminho
        desembarca(pendente);
        pendente = null;
      }
      if (sujo && (olhar -= dt) <= 0) { sujo = false; olhar = 0.5; confere(); poeBote(); }
      if (bote?.visible) boia(bote, bote.userData.rumo);
      if (malas.length) updateMalas(dt);
      if (!fase) return;
      if (fase === 'vem' || fase === 'vai') {
        navega(dt);
      } else encostado(dt);
      if (pessoa) { pessoa.rig.update(dt, {}); prumo(pessoa.mala, pessoa.g); }
    },
  };
}
