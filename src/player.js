// Jogador: movimento, colisão, pulinho de nível e ferramenta na mão.
import { Box3, Color, CylinderGeometry, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { N, WATER_Y, cellX, cellZ, toCell, inMap, clamp, damp, lerp } from './core.js';
import { createRig } from './anim.js';
import { createOutfit } from './outfit.js';
import { DUAS_MAOS, createGrip } from './empunha.js';
import { curve, toon } from './material.js';
import { isCrop } from './systems.js';
import { isBuilding } from './data/buildings.js';

const R = 0.28;
const WALK = 2.1, RUN = 3.9;
const ACCEL = 13, BRAKE = 19, HALT = 40;      // m/s²: arrancar, frear e parar para uma ação
const TURN_WALK = 14, TURN_RUN = 10.5;        // rad/s: correndo, faz a curva mais aberta
const HOP = 0.28;
const WOOD = 9;       // piso da casa em KINDS (madeira)
const BONUS = 1.25;   // correr mais (fruta, lanche, vitamina)
const NPC_GAP = 0.5; // m entre o centro do jogador e o do vizinho
const GUARD = 1.3;   // m/s com o escudo erguido
const SLIP = 9;      // 1/s: quanto o empurrão perde força (anda força/9 metros)
const RECOVER = 1.5; // m/s para se afastar de uma borda que acabou de virar sólida

// Ferramenta na mão. Modelo com o cabo na origem, pendendo para -Y.
// actions: ações em que ela aparece (nas outras some). alto: comprimento desejado do cabo à ponta, em metros.
// maos: segura com as duas mãos, presa ao tronco (empunha.js). carry: ao andar, vai com a ponta para cima e para fora, longe do chão e da cabeça.
const TOOLS = {
  shovel: { actions: ['dig', 'build'], scale: 0.86, y: 0, maos: DUAS_MAOS.shovel },
  hoe: { actions: ['hoe'], scale: 0.86, y: 0, maos: DUAS_MAOS.hoe },
  can: { actions: ['water', 'encher'], scale: 0.85, y: 0, tip: [0, -0.11, 0.34] }, // tip: a boca do bico
  net: { actions: ['net'], alto: 0.78, y: 0, maos: DUAS_MAOS.net },
  rod: { actions: ['cast', 'fishing', 'reel'], alto: 1.15, y: 0.04, carry: true },
  // história (1.0): só na mão de quem já ganhou ou fez
  axe: { actions: ['axe'], scale: 0.86, y: 0, maos: DUAS_MAOS.axe },
  pick: { actions: ['pick'], scale: 0.86, y: 0, maos: DUAS_MAOS.pick },
};
// Distância (m) do jogador ao meio da célula do alvo em que o golpe encosta: ao agir, ele dá um passinho até lá.
const PARA = { axe: 0.82, pick: 0.95, water: 0.6, encher: 0.8, dig: 0.74, build: 0.8, hoe: 0.85, martelar: 0.9, plant: 0.52, pickup: 0.44, shake: 0.78 }, PASSINHO = 0.45;
const DESLOCA = 0.22; // s do passinho
// Mãos vazias que vão até a coisa: [de, até] em s, com a mão nela. Ao sacudir, o corpo chega mais perto do que a colisão deixa (só no desenho): raio do tronco + PERTO.
const TOCA = { pickup: [0.12, 0.34], plant: [0.14, 0.62], shake: [0.08, 0.58] };
const TRONCO = { tree: 0.17, palm: 0.15, pine: 0.14, bush: 0.36 }, PERTO = 0.27;
// Regador, no espaço do jogador: [instante, quanto o bico desce (rad)]. JORRO: de quando a quando sai água.
const TOMBA = {
  water: [[0, 0], [0.16, 0.05], [0.42, 0.92], [0.82, 0.95], [1.16, 0]],
  encher: [[0, 0], [0.34, -0.36], [0.56, -0.4], [0.76, -0.1], [0.95, 0]],
};
const JORRO = [0.4, 0.84], GOTAS = 64, POR_S = 90, QUEDA = 0.3, PESO = 9;
// Marteladas, no espaço do jogador: [instante, mão (x,y,z), direção do cabo até a cabeça]. A estaca fica em ESTACA e desce a cada batida.
const ESTACA = { x: 0.03, z: 0.38, alto: 0.44, desce: 0.055, bate: [0.22, 0.5, 0.79] };
const batida = (i) => [-0.115, ESTACA.alto - ESTACA.desce * i + 0.075, 0.17, 0.57, -0.02, 0.82], ergue = [-0.23, 0.6, 0.2, -0.3, 0.62, 0.72];
const MARTELO = [
  [0, -0.22, 0.38, 0.1, -0.1, -0.7, 0.7], [0.14, ...ergue], [0.22, ...batida(0)], [0.255, ...batida(1)], [0.29, ...batida(1)], [0.42, ...ergue], [0.5, ...batida(1)], [0.535, ...batida(2)], [0.57, ...batida(2)],
  [0.7, ...ergue], [0.79, ...batida(2)], [0.825, ...batida(3)], [0.9, ...batida(3)], [1.05, -0.22, 0.4, 0.1, -0.1, -0.7, 0.7],
];
/** Lê a trilha [[t, ...valores], ...] em t, macio; escreve em out. */
function le(trilha, t, out) {
  let i = 1;
  while (i < trilha.length - 1 && t > trilha[i][0]) i++;
  const a = trilha[i - 1], b = trilha[i], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), e = k * k * (3 - 2 * k);
  for (let j = 1; j < a.length; j++) out[j - 1] = lerp(a[j], b[j], e);
  return out;
}
const DOWN = new Vector3(0, -1, 0), SIDE = new Vector3(1, 0, 0);
const CARRY = new Quaternion().setFromUnitVectors(DOWN, new Vector3(-0.72, 0.64, 0.28).normalize());
const GRIP = new Quaternion(); // em uso: segue o braço
// Espada: em descanso, ponta para cima, para a frente e um pouco para fora. Escudo: de lado no braço, ou de frente ao defender.
const SWORD_REST = new Quaternion().setFromUnitVectors(DOWN, new Vector3(-0.35, 0.8, 0.5).normalize());
const SWORD_ACTIONS = ['slash', 'slash2'];
const CHAO = ['deitado', 'acordar']; // deitado na areia: não anda nem é empurrado
const SHIELD_SIDE = new Quaternion().setFromEuler(new Euler(0.1, 1.15, 0)), SHIELD_FRONT = new Quaternion().setFromEuler(new Euler(-0.1, 0.06, 0));

const peca = (r0, r1, h, cor) => {
  const g = new CylinderGeometry(r0, r1, h, 14), c = new Color(cor), n = g.attributes.position.count;
  g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
};
/** Martelinho da ação `martelar`: cabo de madeira e cabeça deitada, com a face de bater para a frente. */
function criaMartelo() {
  const cabo = peca(0.017, 0.021, 0.27, '#d8a56c').translate(0, -0.115, 0);
  const cabeca = peca(0.045, 0.045, 0.1, '#8b98a6').rotateX(Math.PI / 2).translate(0, -0.25, 0);
  const faces = [-1, 1].map((k) => peca(0.053, 0.053, 0.028, '#6f7c8b').rotateX(Math.PI / 2).translate(0, -0.25, 0.06 * k));
  const m = new Mesh(mergeGeometries([cabo, cabeca, ...faces]), toon);
  m.castShadow = true;
  return m;
}

/** Estaquinha que o martelo finca: origem no topo. */
function criaEstaca() {
  const m = new Mesh(mergeGeometries([peca(0.03, 0.026, 0.4, '#b98a5a').translate(0, -0.2, 0), peca(0.034, 0.034, 0.022, '#d8a56c').translate(0, -0.011, 0), peca(0.026, 0.003, 0.09, '#9a6b45').translate(0, -0.445, 0)]), toon);
  m.castShadow = true;
  return m;
}

/** Água do regador: gotas que saem do bico e caem em cima do alvo. */
function criaJorro(scene) {
  const mesh = new InstancedMesh(new SphereGeometry(0.017, 8, 6), curve(new MeshBasicMaterial({ color: '#8fe3f2' })), GOTAS);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const g = Array.from({ length: GOTAS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, chao: 0, vida: 0 }));
  const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), v = new Vector3();
  let prox = 0;
  return {
    /** Solta uma gota de `de` que chega a (x, y, z) em QUEDA segundos. */
    solta(de, x, y, z) {
      const o = g[prox++ % GOTAS];
      o.x = de.x; o.y = de.y; o.z = de.z; o.chao = y; o.vida = QUEDA + 0.14;
      o.vx = (x - de.x) / QUEDA; o.vz = (z - de.z) / QUEDA; o.vy = (y - de.y) / QUEDA + PESO * QUEDA / 2;
      mesh.visible = true;
    },
    update(dt) {
      if (!mesh.visible) return;
      let viva = false;
      g.forEach((o, i) => {
        o.vida -= dt;
        let k = 0;
        if (o.vida > 0) {
          viva = true;
          o.vy -= PESO * dt;
          o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
          if (o.y < o.chao && o.vy < 0) { o.y = o.chao; o.vy = 0.9; o.vx *= 0.3; o.vz *= 0.3; } // respinga
          k = Math.min(1, o.vida / 0.14);
          q.setFromUnitVectors(DOWN, v.set(o.vx, o.vy, o.vz).normalize());
        }
        mesh.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q, s.set(k, k * 2, k))); // comprida no rumo em que cai
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = viva;
    },
  };
}

export function createPlayer(ctx) {
  const group = ctx.assets.make('player');
  const outfit = createOutfit(group); // cabelo, blusa e calça do guarda-roupa
  const rig = createRig(group);
  for (const p of ['legL', 'legR']) if (rig.parts[p]) rig.parts[p].castShadow = true; // pernas à mostra fazem sombra
  /** Veste e troca os olhos; devolve o visual válido. */
  function dress(look) {
    const valid = outfit.apply(look);
    rig.face?.setStyle?.(valid.eyes, valid.eyesColor);
    return valid;
  }
  if (outfit) ctx.state.look = dress(ctx.state.look);
  const pos = new Vector3();
  let rot = 0, rotTo = 0;
  let spin = 0, speed = 0;            // giro (rad/s) e velocidade: anda sempre para onde o corpo aponta
  let vx = 0, vz = 0, shown = 0;      // velocidade no chão e a mostrada na animação
  let offX = 0, offZ = 0;             // suaviza o desenho quando a posição é corrigida
  let sx = 0, sz = 0, rising = false; // célula que sustenta os pés
  let hop = null;                     // { t, from, to }
  let mode = ctx.mode;
  let kx = 0, kz = 0;                 // empurrão levado (m/s)
  let dir = 0;                        // defendendo: rumo em relação ao corpo
  let arms = null, armed = false;     // espada e escudo
  let tool = null, toolId;             // { def, holder, tip } na mão, ou null
  const toolCache = {}, aim = new Quaternion();
  const grip = createGrip();
  const qa = new Quaternion(), qb = new Quaternion();

  const inclina = [0], pose = new Float64Array(6), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), qc = new Quaternion(), m4 = new Matrix4();
  let alvo = null;                    // o que a ação em curso acerta: { x, y, z, dx, dz, n, baixo }
  let faltaT = 0, entra = 0, entrou = 0; // s do passinho; m que o desenho chega além da colisão (pedido e atual)
  let faltaX = 0, faltaZ = 0;         // passinho que falta para o golpe encostar
  let jorro = null, sobra = 0;

  const inside = () => ctx.mode === 'dentro' && !!ctx.interior;

  // ---------- regras do terreno ----------
  const standable = (cx, cz) => inMap(cx, cz) && ctx.world.h(cx, cz) > 0 && !ctx.world.blocked(cx, cz);
  function passable(ax, az, bx, bz) {
    if (!standable(bx, bz)) return false;
    if (ax === bx && az === bz) return true;
    if (Math.abs(ax - bx) + Math.abs(az - bz) === 1) return !!ctx.world.canStep(ax, az, bx, bz);
    // diagonal: as quinas das laterais são tratadas pela própria colisão
    return Math.abs(ctx.world.h(ax, az) - ctx.world.h(bx, bz)) <= 1;
  }

  // ---------- colisão: círculo contra retângulos ----------
  const p2 = { x: 0, z: 0 };
  function pushOut(x0, z0, x1, z1) {
    const dx = p2.x - clamp(p2.x, x0, x1), dz = p2.z - clamp(p2.z, z0, z1);
    const d = Math.hypot(dx, dz);
    if (d >= R || d < 1e-6) return; // centro dentro é caso de evict()
    p2.x += (dx / d) * (R - d);
    p2.z += (dz / d) * (R - d);
  }
  function resolve(cx, cz) {
    for (let pass = 0; pass < 2; pass++) {
      if (inside()) {
        const b = ctx.interior.bounds; // limites do CENTRO do jogador (raio já descontado)
        for (const c of ctx.interior.colliders) pushOut(c.x0, c.z0, c.x1, c.z1);
        p2.x = clamp(p2.x, b.x0, b.x1);
        p2.z = clamp(p2.z, b.z0, b.z1);
      } else {
        // Vizinhos primeiro; as paredes por último, para nunca empurrar para dentro de uma.
        for (const n of ctx.npcs?.list ?? []) {
          if (n.sala) continue; // está dentro de um prédio: a posição dele é a da sala
          const dx = p2.x - n.pos.x, dz = p2.z - n.pos.z, d = Math.hypot(dx, dz);
          if (d < NPC_GAP && d > 1e-4) { p2.x = n.pos.x + dx / d * NPC_GAP; p2.z = n.pos.z + dz / d * NPC_GAP; }
        }
        // Bichos do cercado: cápsulas compridas como o corpo deles.
        for (const b of ctx.fazenda?.list ?? []) {
          if (b.cede || Math.abs(p2.x - b.pos.x) + Math.abs(p2.z - b.pos.z) > 2) continue; // cede: ficou apertado, deixa passar
          const s = Math.sin(b.rot), c = Math.cos(b.rot), k = clamp((p2.x - b.pos.x) * s + (p2.z - b.pos.z) * c, -b.meio, b.meio);
          const dx = p2.x - b.pos.x - s * k, dz = p2.z - b.pos.z - c * k, d = Math.hypot(dx, dz), r = b.raio + R * 0.7;
          if (d < r && d > 1e-4) { p2.x += dx / d * (r - d); p2.z += dz / d * (r - d); }
        }
        for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) {
          if ((x !== cx || z !== cz) && !passable(cx, cz, x, z)) {
            pushOut(x - N / 2, z - N / 2, x - N / 2 + 1, z - N / 2 + 1);
          }
        }
      }
    }
  }
  const inCollider = (x, z) => ctx.interior.colliders.some((c) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1);
  /** O centro do jogador pode ir da célula (cx,cz) para o ponto (x,z)? */
  const centerOk = (cx, cz, x, z) => (inside() ? !inCollider(x, z) : passable(cx, cz, toCell(x), toCell(z)));

  function move(dx, dz, dt) {
    const ox = pos.x, oz = pos.z;
    const cx = toCell(ox), cz = toCell(oz);
    p2.x = ox + dx;
    p2.z = oz + dz;
    resolve(cx, cz);
    // Limita a correção: sempre vence o avanço, mas sem dar tranco perto de degraus.
    let ex = p2.x - (ox + dx), ez = p2.z - (oz + dz);
    const e = Math.hypot(ex, ez), max = Math.hypot(dx, dz) + RECOVER * dt;
    if (e > max) { ex *= max / e; ez *= max / e; }
    const nx = ox + dx + ex, nz = oz + dz + ez;
    // Garantia final: o centro nunca entra em lugar proibido; tenta deslizar em cada eixo.
    if (centerOk(cx, cz, nx, nz)) { pos.x = nx; pos.z = nz; }
    else if (centerOk(cx, cz, nx, oz)) pos.x = nx;
    else if (centerOk(cx, cz, ox, nz)) pos.z = nz;
  }

  /** Posição atual inválida (terreno ou objeto mudou): vai ao ponto válido mais próximo. */
  function evict() {
    let bx = 0, bz = 0, best = Infinity;
    const tryPoint = (x, z) => {
      const d = (x - pos.x) ** 2 + (z - pos.z) ** 2;
      if (d < best) { best = d; bx = x; bz = z; }
    };
    if (inside()) {
      if (!inCollider(pos.x, pos.z)) return;
      const { bounds: b, colliders, spawn } = ctx.interior;
      const free = (x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1
        && colliders.every((c) => Math.hypot(x - clamp(x, c.x0, c.x1), z - clamp(z, c.z0, c.z1)) >= R);
      const g = R + 0.01;
      for (const c of colliders) {
        for (const [x, z] of [[c.x0 - g, pos.z], [c.x1 + g, pos.z], [pos.x, c.z0 - g], [pos.x, c.z1 + g]]) {
          if (free(x, z)) tryPoint(x, z);
        }
      }
      if (best === Infinity) tryPoint(spawn.x, spawn.z);
    } else {
      if (standable(toCell(pos.x), toCell(pos.z))) return;
      const m = 0.5 - R; // o círculo inteiro cabe na célula
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
        if (standable(x, z)) tryPoint(clamp(pos.x, cellX(x) - m, cellX(x) + m), clamp(pos.z, cellZ(z) - m, cellZ(z) + m));
      }
      if (best === Infinity) return;
    }
    const far = best > 2.25;
    if (!far) { offX += pos.x - bx; offZ += pos.z - bz; }
    pos.x = bx;
    pos.z = bz;
    if (far) snapHeight();
  }

  // ---------- altura ----------
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  /** Gira para rotTo e ajusta a velocidade; numa virada brusca freia, gira e arranca de novo. */
  function steer(dt, wanted) {
    const left = wrap(rotTo - rot);
    const limit = lerp(TURN_WALK, TURN_RUN, clamp((speed - WALK) / (RUN - WALK), 0, 1));
    spin = damp(spin, clamp(left * 15, -limit, limit), 32, dt);
    const by = spin * dt;
    if (Math.abs(left) < 0.002 || (by * left > 0 && Math.abs(by) >= Math.abs(left))) { rot = rotTo; spin = 0; }
    else rot += by;
    const aligned = clamp(Math.cos(left) + 0.3, 0, 1);
    const goal = wanted * aligned;
    speed += clamp((goal - speed) * 15 * dt, -(player.busy ? HALT : BRAKE) * dt, ACCEL * dt);
    if (!wanted && speed < 0.06) speed = 0;
    vx = Math.sin(rot) * speed;
    vz = Math.cos(rot) * speed;
  }

  /** Escudo erguido: anda devagar para qualquer lado sem virar o corpo. */
  function strafe(dt, ix, iz) {
    spin = 0;
    rotTo = rot;
    const k = 1 - Math.exp(-14 * dt);
    vx += (ix * GUARD - vx) * k;
    vz += (iz * GUARD - vz) * k;
    speed = Math.hypot(vx, vz);
    if (speed > 0.15) dir = wrap(Math.atan2(vx, vz) - rot);
  }

  function snapHeight() {
    hop = null;
    rising = false;
    sx = toCell(pos.x);
    sz = toCell(pos.z);
    pos.y = inside() ? 0 : ctx.world.topY(sx, sz);
  }
  function height(dt) {
    if (inside()) { hop = null; pos.y = 0; return; }
    const w = ctx.world;
    const speed = Math.hypot(vx, vz);
    const cx = toCell(pos.x), cz = toCell(pos.z);
    // célula logo à frente: num degrau para cima o pulo começa antes da borda
    let ax = cx, az = cz;
    if (speed > 0.3) {
      const reach = 0.2 + speed * 0.03;
      ax = toCell(pos.x + (vx / speed) * reach);
      az = toCell(pos.z + (vz / speed) * reach);
    }
    if (cx === sx && cz === sz) rising = false;
    else if (rising) {
      if (ax !== sx || az !== sz) { sx = cx; sz = cz; rising = false; } // desistiu de subir
    } else {
      // descendo: espera o corpo sair da borda
      const d = Math.hypot(pos.x - clamp(pos.x, sx - N / 2, sx - N / 2 + 1), pos.z - clamp(pos.z, sz - N / 2, sz - N / 2 + 1));
      if (d > 0.12 || speed < 0.1 || w.topY(cx, cz) >= w.topY(sx, sz)) { sx = cx; sz = cz; }
    }
    if (w.topY(ax, az) > w.topY(sx, sz) && passable(cx, cz, ax, az)) {
      sx = ax; sz = az;
      rising = ax !== cx || az !== cz;
    }
    const top = w.topY(sx, sz);
    if (!hop && Math.abs(top - pos.y) > 0.05) {
      hop = { t: 0, from: pos.y, to: top };
      ctx.events.emit('jump', {});
    }
    if (!hop) { pos.y = top; return; }
    hop.t += dt;
    const k = Math.min(1, hop.t / HOP), up = hop.to > hop.from;
    // subindo ganha altura cedo (passa da quina); descendo cai no fim
    const e = up ? 1 - (1 - k) * (1 - k) : k * k;
    pos.y = hop.from + (hop.to - hop.from) * e + 4 * (up ? 0.16 : 0.12) * k * (1 - k);
    if (k >= 1) {
      pos.y = hop.to;
      hop = null;
      ctx.events.emit('land', {});
    }
  }

  rig.onStep = (run) => {
    const kind = inside() ? ctx.interior.piso ?? WOOD : ctx.world.kind(toCell(pos.x), toCell(pos.z));
    ctx.events.emit('step', { kind, run });
  };

  // ---------- ferramenta ----------
  function setTool(id) {
    toolId = id;
    if (tool) tool.holder.removeFromParent();
    tool = null;
    const def = Object.hasOwn(TOOLS, id) ? TOOLS[id] : null;
    if (!def || !rig.parts.handR || !ctx.assets.has(id)) return;
    if (!toolCache[id]) {
      const model = ctx.assets.make(id), holder = new Group();
      const box = new Box3().setFromObject(model);
      const scale = def.scale ?? def.alto / Math.max(0.1, -box.min.y);
      model.scale.setScalar(scale);
      model.position.y = def.y;
      holder.add(model);
      holder.updateMatrixWorld(true); // ainda solto: mundo = espaço da mão
      const mark = model.userData.parts?.tip;
      const tip = def.tip ? new Vector3(...def.tip) : mark ? mark.getWorldPosition(new Vector3()) : new Vector3(0, box.min.y * scale + def.y, 0);
      toolCache[id] = { def, holder, tip };
    }
    tool = toolCache[id];
    if (def.maos) { grip.reset(); rig.parts.body.add(tool.holder); return; }
    if (def.carry) tool.holder.quaternion.copy(CARRY);
    rig.parts.handR.add(tool.holder);
  }
  /** Com um item na mão (state.hold), a ferramenta fica guardada. */
  const wantedTool = () => (ctx.state.hold || (ctx.historia && !ctx.historia.temFerramenta(ctx.state.tool)) ? 'hand' : ctx.state.tool);
  const umaMao = { L: null, R: grip.R };

  /** Chamada pelo rig no meio do quadro, já com a ação avançada: põe o cabo no lugar e diz onde vão as mãos. */
  rig.hold = (dt) => {
    const id = wantedTool();
    if (id !== toolId) setTool(id);
    const bate = martela();
    if (bate) return bate;
    const maos = tool?.def.maos;
    if (!maos) return maosNoAlvo();
    const { playing } = rig, { holder } = tool;
    const mostra = playing === 'mostra'; // "olha o que ganhei": vale também dentro de casa
    holder.visible = mostra || (!inside() && !armed && (!playing || tool.def.actions.includes(playing)));
    if (!holder.visible) { grip.reset(); return maosNoAlvo(); }
    grip.update(maos, dt, { nome: playing, t: rig.clock, dur: rig.length, corre: rig.running, passo: rig.beat, baixo: alvo?.baixo ? 1 : 0 });
    holder.position.copy(grip.pos);
    holder.quaternion.copy(grip.quat);
    return mostra ? umaMao : grip;
  };
  const toque = { L: null, R: null }, toqueL = new Vector3(), toqueR = new Vector3();
  /** Catar, colher, plantar e sacudir: as mãos vão até a coisa. Devolve os pontos delas no espaço do tronco, ou null. */
  function maosNoAlvo() {
    const { playing, clock } = rig, k = TOCA[playing];
    if (!k || !alvo?.pega || clock < k[0] || clock > k[1]) return null;
    // lado = para a esquerda do personagem; frente = para longe dele
    const s = Math.sin(rot), c = Math.cos(rot), { body } = rig.parts, r = alvo.raio;
    const poe = (v, lado, frente, alto) => body.worldToLocal(v.set(alvo.x + lado * c + frente * s, alvo.y + alto, alvo.z - lado * s + frente * c));
    group.updateWorldMatrix(true, false);
    body.updateWorldMatrix(true, false);
    toque.L = toque.R = null;
    if (playing === 'pickup') toque.R = poe(toqueR, -0.02, alvo.rente, alvo.alto);
    else if (playing === 'plant') { // aperta a terra, uma mão de cada vez
      const m = 0.02 * Math.sin((clock - 0.14) * 26);
      toque.L = poe(toqueL, 0.07, -0.08, 0.015 + m);
      toque.R = poe(toqueR, -0.07, -0.08, 0.015 - m);
    } else {
      toque.L = poe(toqueL, r * 0.7, -r * 0.6, alvo.alto);
      toque.R = poe(toqueR, -r * 0.7, -r * 0.6, alvo.alto);
    }
    return toque;
  }
  let usaVara = 0; // s de uso: a vara vai do ombro ao arremesso por cima, sem passar pelo chão
  function updateTool(dt) {
    rig.load = rig.abre = 0;
    if (!tool || tool.def.maos) return;
    if (rig.playing === 'mostra') { // erguida ao lado da cabeça: a vara para o alto, o regador em pé
      tool.holder.visible = true;
      rig.group.updateWorldMatrix(true, false);
      rig.parts.handR.updateWorldMatrix(true, false);
      rig.parts.handR.getWorldQuaternion(qa).invert().multiply(rig.group.getWorldQuaternion(qb));
      tool.holder.quaternion.copy(tool.def.carry ? qa.multiply(CARRY) : qa);
      return;
    }
    const using = tool.def.actions.includes(rig.playing);
    if (!tool.def.carry) tool.holder.quaternion.identity(); // depois de `mostra`
    tool.holder.visible = !inside() && (!rig.playing || using);
    if (using) rig.load = 0.4;
    if (using && TOMBA[rig.playing]) { rega(dt); return; }
    if (tool.holder.visible) rig.load = tool.def.carry ? 0.7 : 0.9;
    if (!tool.def.carry) { // regador de pé, seja qual for o balanço do braço
      tool.holder.quaternion.setFromAxisAngle(SIDE, -rig.reach);
      if (tool.holder.visible) rig.abre = 0.12;
      return;
    }
    // ao andar, compensa quase todo o balanço do braço: a ponta não bate no chão nem na cabeça
    if (!using) { usaVara = 0; if (tool.holder.visible) rig.abre = 0.22; // o cabo não encosta na coxa
    } else if ((usaVara += dt) < 0.3) {
      const k = usaVara / 0.3;
      rig.group.updateWorldMatrix(true, false);
      rig.parts.handR.updateWorldMatrix(true, false);
      rig.parts.handR.getWorldQuaternion(qa).invert().multiply(rig.group.getWorldQuaternion(qb)).multiply(CARRY);
      tool.holder.quaternion.copy(qa).slerp(GRIP, k * k * (3 - 2 * k));
      return;
    }
    if (using) aim.copy(GRIP);
    else aim.setFromAxisAngle(SIDE, -0.8 * rig.reach).multiply(CARRY);
    tool.holder.quaternion.slerp(aim, 1 - Math.exp(-(using ? 22 : 16) * dt));
  }

  /** Regador em uso: o bico olha para a planta e tomba, seja qual for a dobra do braço; a água sai dele e cai no alvo. */
  function rega(dt) {
    const { playing, clock } = rig, { holder } = tool, w = clamp(clock / 0.2, 0, 1) * clamp((rig.length - clock) / 0.3, 0, 1);
    le(TOMBA[playing], clock, inclina);
    group.updateWorldMatrix(true, false);
    rig.parts.handR.updateWorldMatrix(true, false);
    rig.parts.handR.getWorldQuaternion(qa).invert().multiply(group.getWorldQuaternion(qb));
    qb.setFromEuler(eulR.set(inclina[0], playing === 'water' ? 0.5 + 0.13 * Math.sin((clock - 0.42) * 11) : 0.15, 0));
    holder.quaternion.identity().slerp(qa.multiply(qb), w);
    if (playing !== 'water' || !alvo || clock < JORRO[0] || clock > JORRO[1]) { sobra = 0; return; }
    jorro ??= criaJorro(ctx.scene);
    player.toolTip(v1);
    for (sobra += dt * POR_S; sobra >= 1; sobra--) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()), i = Math.floor(Math.random() * alvo.n);
      v2.set(v1.x + Math.cos(a) * r * 0.03, v1.y + Math.sin(a) * r * 0.03, v1.z);
      jorro.solta(v2, alvo.x + alvo.dx * i + Math.cos(a) * r * 0.17, alvo.y, alvo.z + alvo.dz * i + Math.sin(a) * r * 0.17);
    }
  }
  const eulR = new Euler(0, 0, 0, 'YXZ');

  let martelo = null, estaca = null; // nascem na primeira martelada
  const maosMartelo = { L: new Vector3(), R: new Vector3() };
  /** Martelo e estaca ficam no espaço do jogador; as mãos vão até eles. Devolve os pontos das mãos, ou null se não está martelando. */
  function martela() {
    const bate = rig.playing === 'martelar';
    if (bate && !martelo) group.add(martelo = criaMartelo(), estaca = criaEstaca());
    if (martelo) martelo.visible = estaca.visible = bate;
    if (!bate) return null;
    const t = rig.clock;
    le(MARTELO, t, pose);
    martelo.position.set(pose[0], pose[1], pose[2]);
    v1.set(-pose[3], -pose[4], -pose[5]).normalize();         // +Y do martelo
    v2.set(0, -1, 0).addScaledVector(v1, v1.y).normalize();   // +Z: a face que bate olha para baixo
    martelo.scale.setScalar(clamp(Math.min(t, rig.length - t) / 0.1, 0.01, 1)); // cresce na mão e some encolhendo
    martelo.quaternion.setFromRotationMatrix(m4.makeBasis(v3.crossVectors(v1, v2), v1, v2));
    let fundo = 0;
    for (const b of ESTACA.bate) fundo += ESTACA.desce * clamp((t - b) / 0.035, 0, 1);
    // a estaca brota do chão (o topo sobe, a ponta já está enterrada) e no fim volta para ele
    const sobe = clamp(Math.min(t / 0.12, (rig.length - t) / 0.1), 0.01, 1);
    estaca.position.set(ESTACA.x, (ESTACA.alto - fundo) * sobe, ESTACA.z);
    estaca.scale.set(1, sobe, 1);
    group.updateWorldMatrix(true, false);
    const { body } = rig.parts;
    body.updateWorldMatrix(true, false);
    maosMartelo.R.copy(martelo.position);
    maosMartelo.L.copy(estaca.position).add(v3.set(0.02, -0.075, -0.03));
    for (const m of [maosMartelo.L, maosMartelo.R]) body.worldToLocal(group.localToWorld(m));
    if (tool?.def.maos) tool.holder.visible = false;
    return maosMartelo;
  }

  // ---------- espada e escudo ----------
  /** Modelo de verdade, se já existir em deserto.glb. */
  function armModel(id) {
    const holder = new Group();
    if (ctx.assets.has(id)) holder.add(ctx.assets.make(id));
    holder.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return holder;
  }
  function arm(on) {
    armed = !!on;
    if (armed && !arms) {
      arms = { sword: armModel('espada'), shield: armModel('escudo'), front: 0 };
      arms.sword.quaternion.copy(SWORD_REST);
      rig.parts.handR?.add(arms.sword);
      rig.parts.handL?.add(arms.shield);
    }
    if (arms) arms.sword.visible = arms.shield.visible = armed;
    if (!armed) { player.guarding = false; rig.guard = 0; }
  }
  function updateArms(dt) {
    if (!armed) return;
    rig.guard = player.guarding ? 1 : 0;
    rig.load = Math.max(rig.load, 0.55);
    const { playing } = rig, using = SWORD_ACTIONS.includes(playing);
    arms.sword.visible = arms.shield.visible = !playing || using || playing === 'hurt';
    if (using) aim.copy(GRIP);
    else aim.setFromAxisAngle(SIDE, -0.85 * rig.reach).multiply(SWORD_REST); // a ponta fica no alto enquanto o braço balança
    arms.sword.quaternion.slerp(aim, 1 - Math.exp(-(using ? 45 : 14) * dt));
    // o escudo aponta para onde o corpo olha, seja qual for a dobra do braço
    const { shield } = arms;
    arms.front = damp(arms.front, player.guarding && !using ? 1 : 0, 24, dt);
    group.updateWorldMatrix(true, false);
    shield.parent.updateWorldMatrix(true, false);
    shield.parent.getWorldQuaternion(qa).invert().multiply(group.getWorldQuaternion(qb));
    shield.quaternion.copy(qa).multiply(qb.copy(SHIELD_SIDE).slerp(SHIELD_FRONT, arms.front));
    shield.position.set(0, 0, 0.035).applyQuaternion(shield.quaternion); // um palmo à frente da mão
  }

  /** Tem ali uma planta de regar? (muda, flor ou horta) */
  const bebe = (cx, cz) => { const o = ctx.world.objectAt(cx, cz); return !!o && (o.type === 'horta' || isCrop(o)); };
  const curva = (t) => { const q = clamp(t / DESLOCA, 0, 1); return q * q * (3 - 2 * q); };
  /** A célula em que a ação acerta, e o passinho até a distância certa dela (sem trocar de célula nem de alvo). */
  function mira(name) {
    alvo = null;
    faltaX = faltaZ = faltaT = entra = 0;
    if (!PARA[name] || inside()) return;
    const w = ctx.world, [ax, az] = player.cell();
    if (name === 'pickup' || name === 'shake') { // quem chamou já virou o corpo para a coisa
      let o = null, melhor = 0.12;
      for (let z = az - 1; z <= az + 1; z++) for (let x = ax - 1; x <= ax + 1; x++) {
        const q = w.objectAt(x, z);
        if (!q || isBuilding(q.type)) continue;
        const dx = cellX(q.cx) - pos.x, dz = cellZ(q.cz) - pos.z, e = Math.abs(wrap(Math.atan2(dx, dz) - rotTo)) + 0.02 * Math.hypot(dx, dz);
        if (e < melhor) { melhor = e; o = q; }
      }
      if (!o) { const q = w.objectAt(...player.frontCell()); if (q && !isBuilding(q.type)) o = q; }
      if (!o) return;
      const duro = w.blocked(o.cx, o.cz), x = cellX(o.cx), z = cellZ(o.cz), d = Math.hypot(x - pos.x, z - pos.z);
      if (d < 0.05 || (name === 'pickup' && duro)) return;
      const r = TRONCO[o.type] ?? 0.12, para = duro ? PARA.shake : name === 'shake' ? r + PERTO + 0.05 : PARA.pickup + (o.type === 'horta' ? 0.1 : 0); // a cabeça não entra na folhagem
      const k = clamp(d - para, -PASSINHO, PASSINHO);
      rotTo = Math.atan2(x - pos.x, z - pos.z);
      faltaX = (x - pos.x) / d * k;
      faltaZ = (z - pos.z) / d * k;
      if (duro) entra = Math.max(0, d - k - r - PERTO);
      alvo = { x, y: w.topY(o.cx, o.cz), z, pega: true, raio: r, rente: o.type === 'horta' ? -0.11 : -0.03, alto: name === 'pickup' ? (o.type === 'horta' ? 0.12 : 0.06) : duro ? 0.52 : 0.25 };
      return;
    }
    const [cx, cz] = player.frontCell();
    const own = name === 'water' && !bebe(cx, cz) && bebe(ax, az);
    const x = cellX(own ? ax : cx), z = cellZ(own ? az : cz), o = own ? null : w.objectAt(cx, cz);
    const fx = Math.round(Math.sin(rotTo)), fz = Math.round(Math.cos(rotTo)), reto = Math.abs(fx) + Math.abs(fz) === 1;
    alvo = { x, y: w.topY(own ? ax : cx, own ? az : cz) + 0.05, z, dx: fx, dz: fz, n: ctx.historia?.ativa && reto ? ctx.horta?.alcance || 1 : 1, baixo: o?.corte !== undefined, pega: name === 'plant' && !o && w.h(cx, cz) > 0 };
    if (own) { alvo.x = pos.x + Math.sin(rotTo) * 0.5; alvo.z = pos.z + Math.cos(rotTo) * 0.5; return; }
    const d = Math.hypot(x - pos.x, z - pos.z);
    if (d < 1e-3) return;
    const ux = (x - pos.x) / d, uz = (z - pos.z) / d, antes = rotTo, anda = clamp(d - PARA[name], -PASSINHO, PASSINHO);
    rotTo = Math.atan2(ux, uz);
    const bom = (k) => {
      const nx = pos.x + ux * k, nz = pos.z + uz * k;
      if (toCell(nx) !== ax || toCell(nz) !== az) return false;
      const c = frente(nx, nz);
      return c[0] === cx && c[1] === cz;
    };
    for (const k of [anda, anda / 2, 0]) if (bom(k)) { faltaX = ux * k; faltaZ = uz * k; return; }
    rotTo = antes; // virar mudaria o alvo: fica como estava
  }
  /** Célula à frente de quem está em (x, z), olhando para rotTo. */
  function frente(x, z) {
    const ax = toCell(x), az = toCell(z), dx = Math.sin(rotTo), dz = Math.cos(rotTo);
    let c = [ax, az];
    for (let d = 0.9; d < 1.6 && c[0] === ax && c[1] === az; d += 0.05) c = [toCell(x + dx * d), toCell(z + dz * d)];
    return c;
  }

  const player = {
    group,
    rig,
    pos,
    busy: false,
    guarding: false, // true: escudo erguido, anda a 1,3 m/s sem virar o corpo
    get armed() { return armed; },
    arm,
    /** Empurrão curto (respeita a colisão). (dx, dz) = rumo; força em m/s: desliza cerca de força/9 metros. */
    knock(dx, dz, force = 3) {
      const d = Math.hypot(dx, dz);
      if (d < 1e-5) return;
      kx = dx / d * force;
      kz = dz / d * force;
    },
    locked: false, // true: não anda, não colide e não corrige a posição; só anima
    get rot() { return rot; },
    set rot(v) { rot = rotTo = v; spin = 0; },
    /** Para onde está indo olhar (rot ainda pode estar girando). */
    get facing() { return rotTo; },
    cell: () => [toCell(pos.x), toCell(pos.z)],
    frontCell: () => frente(pos.x, pos.z),
    setTool() { setTool(wantedTool()); }, // quem manda é o state
    /** Ponta da ferramenta na mão, no mundo (escreve em out); false se não houver nenhuma à vista. */
    toolTip(out) {
      if (!tool || !tool.holder.visible) return false;
      tool.holder.updateWorldMatrix(true, false);
      out.copy(tool.tip).applyMatrix4(tool.holder.matrixWorld);
      return true;
    },
    /** Troca o visual (guarda-roupa) e salva. */
    setLook(look) {
      if (!outfit) return;
      ctx.state.look = dress(look);
      ctx.events.emit('look', ctx.state.look);
    },
    /** Mostra um visual sem salvar (prévia). */
    previewLook(look) { if (outfit) dress(look); },
    /** Resolve true ao terminar; false se já havia outra ação em curso (onHit não é chamado). */
    act(name, opts = {}) {
      if (player.busy) return Promise.resolve(false);
      if (name === 'water' && !bebe(...player.frontCell()) && !bebe(...player.cell()) && ctx.horta?.temAgua?.(...player.frontCell())) name = 'encher'; // mergulha o regador
      player.busy = true;
      mira(name);
      return new Promise((done) => {
        rig.play(name, {
          lift: opts.lift,
          onHit() {
            if (name === 'encher' && alvo) ctx.terrain.puff?.(alvo.x + (pos.x - alvo.x) * 0.4, WATER_Y + 0.06, alvo.z + (pos.z - alvo.z) * 0.4, '#f4fffb', 6, { spread: 0.14, up: 1.2 });
            opts.onHit?.();
          },
          onDone() { player.busy = false; alvo = null; entra = 0; done(true); },
        });
      });
    },
    /** Desfaz a pose mantida: para sentar ou dormir, teleporte antes e chame a ação depois. */
    teleport(x, z, r) {
      pos.x = x;
      pos.z = z;
      if (r !== undefined && r !== null) rot = rotTo = r;
      vx = vz = speed = spin = shown = offX = offZ = kx = kz = entra = entrou = 0;
      mode = ctx.mode;
      if (rig.holding) rig.stop();
      snapHeight();
      group.position.copy(pos);
      group.rotation.y = rot;
    },
    lookAt(x, z) {
      if (Math.hypot(x - pos.x, z - pos.z) > 0.01) rotTo = Math.atan2(x - pos.x, z - pos.z);
    },
    update(dt) {
      if (dt <= 0) return;
      if (mode !== ctx.mode) { mode = ctx.mode; vx = vz = speed = 0; snapHeight(); }

      // teclado, toque e controle passam pelo mesmo caminho; diagonal normalizada
      let ix = ctx.input.x || 0, iz = ctx.input.z || 0;
      let m = Math.hypot(ix, iz);
      if (m < 0.15 || player.busy || player.locked) ix = iz = m = 0;
      else { const n = Math.min(1, m) / m; ix *= n; iz *= n; }
      const wants = m > 0, run = wants && !!ctx.input.run;
      if (wants && rig.holding) rig.stop(); // mover desfaz sentar, dormir e pescar

      const max = (run ? RUN : WALK) * (ctx.systems?.buff?.('correr') ? BONUS : 1);
      const guard = armed && player.guarding && !player.busy && !player.locked;
      if (guard) strafe(dt, ix, iz);
      else {
        if (wants) rotTo = Math.atan2(ix, iz);
        steer(dt, Math.min(1, m) * max);
        dir = damp(dir, 0, 20, dt);
      }

      if (player.locked) {
        vx = vz = speed = kx = kz = 0;
        shown = damp(shown, 0, 30, dt);
        if (hop) height(dt); // só termina o pulinho que já tinha começado
      } else if (rig.playing === 'sit' || rig.playing === 'sleep' || CHAO.includes(rig.playing) || (rig.playing === 'faint' && !kx && !kz)) {
        shown = speed = 0; // fica em cima do móvel
      } else {
        evict();
        const ox = pos.x, oz = pos.z;
        move(vx * dt, vz * dt, dt);
        if (faltaX || faltaZ) { // passinho até a mão ou o golpe encostar: arranca e para macio
          const a = curva(faltaT), b = curva(faltaT += dt);
          move(faltaX * (b - a), faltaZ * (b - a), dt);
          if (!player.busy || faltaT >= DESLOCA) faltaX = faltaZ = 0;
        }
        const real = Math.hypot(pos.x - ox, pos.z - oz) / dt;
        if (kx || kz) {
          move(kx * dt, kz * dt, dt);
          const k = Math.exp(-SLIP * dt);
          kx *= k; kz *= k;
          if (Math.hypot(kx, kz) < 0.1) kx = kz = 0;
        }
        if (real < speed * 0.6) speed = Math.max(real, Math.min(speed, 0.6)); // parede: perde o embalo, mas segue empurrando
        // anima pelo que andou de verdade: contra a parede não patina
        shown = damp(shown, Math.min(real, Math.hypot(vx, vz)), 30, dt);
        height(dt);
      }
      if (shown < 0.04) shown = 0;

      offX = damp(offX, 0, 14, dt);
      offZ = damp(offZ, 0, 14, dt);
      entrou = damp(entrou, entra, 16, dt);
      rig.vai = entra - entrou + (faltaX || faltaZ ? (faltaX * Math.sin(rot) + faltaZ * Math.cos(rot)) * (1 - curva(faltaT)) : 0);
      if (entrou < 0.002) entrou = 0;
      group.position.set(pos.x + offX + Math.sin(rot) * entrou, pos.y, pos.z + offZ + Math.cos(rot) * entrou);
      group.rotation.y = rot;
      rig.update(dt, { speed: shown, run, air: hop ? Math.max(0.01, hop.t / HOP) : 0, look: wants && !player.locked ? wrap(rotTo - rot) : 0, dir });
      updateTool(dt);
      jorro?.update(dt);
      updateArms(dt);
    },
  };

  const saved = ctx.state.pos, spawn = ctx.world.spawn;
  if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.z)) player.teleport(saved.x, saved.z, 0);
  else player.teleport(cellX(spawn.cx), cellZ(spawn.cz), 0);
  return player;
}
