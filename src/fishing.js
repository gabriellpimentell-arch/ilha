// Pescaria com a vara: arremessa, espera, fisga na hora certa e mostra o que pegou.
// Fases: cast (arremesso) → wait (o peixe chega e belisca) → bite (janela para puxar) → reel → show.
// O jogador só fica preso durante as ações curtas; esperando, andar cancela.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial,
  RingGeometry, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { N, WATER_Y, toCell, cellX, cellZ, inMap, clamp, lerp } from './core.js';
import { curve } from './material.js';
import { isBuilding } from './data/buildings.js';
import { createSparks, iconTexture, makeBillboard, setMap } from './bag.js';

const TAU = Math.PI * 2;
const NEAR = 1, FAR = 3.4;       // m: alcance do arremesso (1 a 3 células)
const RELEASE = 0.42, LAND = 0.72; // s: solta a linha e a boia cai (igual à ação `cast`)
const WINDOW = 0.9, WINDOW_TOUCH = 1.2;
const BACK = 0.3;                // s: a boia volta para a vara
const LEAP = 0.42;               // s: o peixe salta da água até as mãos
const HELD_Y = 1.5;              // m acima dos pés: o que pegou, erguido
const LINE = 14, RINGS = 5;

const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const pop = (k) => { k = clamp(k, 0, 1) - 1; return 1 + 3 * k * k * k + 2 * k * k; };

export function createFishing(ctx) {
  const { player } = ctx;
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  // ---------- desenhos ----------
  const fx = new Group();
  ctx.scene.add(fx);
  const bobber = makeBobber(ctx);
  const line = makeLine();
  const linePos = line.geometry.attributes.position;
  const shadow = makeShadow();
  const bang = makeBillboard(bangTexture());
  bang.material.depthTest = false;
  const prize = makeBillboard(iconTexture('ui_bag'));
  prize.material.depthTest = false;
  const sparks = createSparks(14);
  const rings = Array.from({ length: RINGS }, () => {
    const mesh = new Mesh(ringGeo(), curve(new MeshBasicMaterial({ color: '#f4fffb', transparent: true, depthWrite: false })));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.visible = false;
    fx.add(mesh);
    return { mesh, t: 9, size: 1 };
  });
  let ringNext = 0;
  fx.add(bobber, line, shadow, bang, prize, sparks.mesh);
  line.visible = bobber.visible = shadow.visible = false;

  // ---------- estado ----------
  let phase = '';          // '' = parado
  let t = 0;               // s na fase
  let hit = false;         // a boia caiu / o peixe saiu da água
  let backT = 9;           // volta da boia (só visual)
  let lake = false, bait = false;
  let fish = null;         // id fisgado, ainda não entregue
  let arrive = 0, swim = 1, biteAt = 0, nibbles = 0, nibbleT = 9, nextRing = 0;
  const nibbleAt = [0, 0];
  let fleeT = 9;           // peixe indo embora
  const goal = new Vector3();   // onde a boia fica
  const from = new Vector3(), start = new Vector3(), tip = new Vector3(), end = new Vector3();

  const play = (name, opts) => ctx.audio?.play?.(name, opts);
  const toast = (msg) => ctx.ui?.toast?.(msg);
  const isWater = (x, z) => ctx.world.h(toCell(x), toCell(z)) === 0; // fora do mapa também é mar

  function ripple(x, z, size = 1) {
    const r = rings[ringNext++ % RINGS];
    r.t = 0;
    r.size = size;
    r.mesh.position.set(x, WATER_Y + 0.04, z);
  }

  // ---------- onde a boia cai ----------
  /** Distância do ponto até a terra mais próxima (0,6 basta). */
  function clearance(x, z) {
    const cx = toCell(x), cz = toCell(z);
    let best = 0.6;
    for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      if (ctx.world.h(i, j) === 0) continue;
      best = Math.min(best, Math.hypot(x - clamp(x, cellX(i) - 0.5, cellX(i) + 0.5), z - clamp(z, cellZ(j) - 0.5, cellZ(j) + 0.5)));
    }
    return best;
  }
  /** Procura água na direção do olhar; escreve em goal. */
  function findSpot() {
    const dx = Math.sin(player.facing), dz = Math.cos(player.facing);
    const own = ctx.world.h(...player.cell());
    let best = -Infinity, wet = false;
    for (let d = 0.4; d <= FAR; d += 0.1) {
      const x = player.pos.x + dx * d, z = player.pos.z + dz * d;
      const cx = toCell(x), cz = toCell(z);
      if (ctx.world.h(cx, cz) > 0) {
        const o = ctx.world.objectAt(cx, cz);
        if (wet || ctx.world.h(cx, cz) > own || (o && isBuilding(o.type))) break; // linha não atravessa barranco nem casa
        continue;
      }
      wet = true;
      if (d < NEAR) continue;
      const free = clearance(x, z);
      const score = Math.min(free, 0.5) * 2 - Math.abs(d - 2.2) * 0.35;
      if (free > 0.15 && score > best) { best = score; goal.set(x, WATER_Y, z); }
    }
    return best > -Infinity;
  }
  /** Água que não chega à borda do mapa é lago. */
  const seen = new Uint8Array(N * N), stack = new Int32Array(N * N);
  function isLake(cx, cz) {
    if (!inMap(cx, cz)) return false;
    seen.fill(0);
    let n = 0;
    stack[n++] = cz * N + cx;
    seen[cz * N + cx] = 1;
    while (n) {
      const i = stack[--n], x = i % N, z = (i / N) | 0;
      if (x === 0 || z === 0 || x === N - 1 || z === N - 1) return false;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0) - (k === 1), nz = z + (k === 2) - (k === 3), j = nz * N + nx;
        if (!seen[j] && ctx.world.h(nx, nz) === 0) { seen[j] = 1; stack[n++] = j; }
      }
    }
    return true;
  }

  // ---------- fases ----------
  function go(name) { phase = name; t = 0; }

  function cast() {
    if (ctx.mode !== 'fora') { toast('Pescar, só lá fora.'); return false; }
    if (player.busy || player.locked || ctx.switching || ctx.ui?.isOpen) return false;
    if (!findSpot()) {
      toast('Chegue perto da água e olhe para ela.');
      play('error');
      return false;
    }
    hit = false;
    fish = null;
    backT = 9;
    fleeT = 9;
    shadow.visible = false;
    player.act('cast', { onHit: splashDown });
    player.lookAt(goal.x, goal.z);
    play('cast');
    go('cast');
    return true;
  }

  function splashDown() {
    if (phase !== 'cast') return;
    hit = true;
    play('splash', { vol: 0.5, pitch: 1.4 });
    ripple(goal.x, goal.z, 0.8);
    sparks.burst(goal.x, WATER_Y + 0.05, goal.z, 5, '#d8fbff', 0.7);
    lake = isLake(toCell(goal.x), toCell(goal.z));
    bait = ctx.state.inv?.isca > 0 && !!ctx.systems.takeItem('isca', 1);
  }

  /** Marca a hora de tudo: chegada, beliscadas falsas e mordida. */
  function plan() {
    const fast = (bait ? 0.6 : 1) * (ctx.systems.buff?.('sorte') ? 0.4 : 1);
    arrive = 0.4 + (0.4 + Math.random() * 2.6) * fast;
    swim = 1 + (0.6 + Math.random() * 0.8) * fast;
    nibbles = Math.floor(Math.random() * 3);
    let at = arrive + swim;
    for (let i = 0; i < nibbles; i++) { at += 0.4 + Math.random() * 0.8; nibbleAt[i] = at; }
    biteAt = at + 0.6 + Math.random() * 0.9;
    nibbleT = 9;
    // o peixe vem de um lado que tenha água
    const a0 = Math.random() * TAU;
    start.copy(goal);
    for (let i = 0; i < 8; i++) {
      const a = a0 + (i / 8) * TAU, dx = Math.cos(a), dz = Math.sin(a);
      if (!isWater(goal.x + dx * 0.7, goal.z + dz * 0.7)) continue;
      const far = isWater(goal.x + dx * 1.6, goal.z + dz * 1.6) && isWater(goal.x + dx * 1.15, goal.z + dz * 1.15);
      start.set(goal.x + dx * (far ? 1.6 : 0.7), 0, goal.z + dz * (far ? 1.6 : 0.7));
      if (far) break;
    }
    if (start.x === goal.x && start.z === goal.z) start.x += 0.4; // poça: aparece ali mesmo
  }

  function bite() {
    go('bite');
    play('bite');
    ripple(goal.x, goal.z, 1.1);
    sparks.burst(goal.x, WATER_Y + 0.05, goal.z, 6, '#d8fbff', 0.9);
    nextRing = 0.2;
    player.rig.mood({ eyes: 'surpreso', mouth: 'o' }, touch ? WINDOW_TOUCH : WINDOW);
  }

  function hook() {
    fish = ctx.systems.pickFish?.({ lago: lake, isca: bait }) ?? (lake ? 'fish_tilapia' : 'fish_sardinha');
    hit = false;
    bang.visible = false;
    player.rig.mood(null);
    go('reel');
    play('reel');
    player.act('reel', {
      onHit() {
        if (phase !== 'reel') return;
        hit = true;
        t = 0;
        from.copy(goal);
        shadow.visible = false;
        bobber.visible = false;
        setMap(prize, iconTexture(fish));
        play('splash', { vol: 0.8 });
        ripple(goal.x, goal.z, 1.5);
        sparks.burst(goal.x, WATER_Y + 0.1, goal.z, 10, '#d8fbff', 1.3);
      },
    });
  }

  function show() {
    go('show');
    play('catch');
    const yaw = ctx.cam?.yaw ?? 0;
    player.lookAt(player.pos.x + Math.sin(yaw), player.pos.z + Math.cos(yaw)); // mostra para a câmera
    player.act('show');
  }

  /** Entrega o que foi fisgado: uma vez só, aconteça o que acontecer. */
  function deliver() {
    const id = fish;
    fish = null;
    reset();
    if (!id) return;
    if (ctx.mode === 'fora' && !player.locked) player.lookAt(goal.x, goal.z); // de volta para a água
    if (ctx.systems.addCatch?.(id) === false) return;
    ctx.bag?.collect(id, 1, ctx.mode === 'fora' ? prize.position : null);
  }

  function reset() {
    phase = '';
    prize.visible = bang.visible = bobber.visible = line.visible = shadow.visible = false;
  }

  /** Para de pescar. Depois de fisgado, o peixe é entregue mesmo assim. */
  function cancel() {
    if (!phase) return;
    if (fish) {
      const { playing } = player.rig;
      deliver();
      if (playing === 'reel' || playing === 'show') player.rig.stop();
      return;
    }
    const away = phase === 'wait' || phase === 'bite';
    phase = '';
    bang.visible = false;
    player.rig.mood(null);
    const { playing } = player.rig;
    if (playing === 'cast' || playing === 'fishing') player.rig.stop();
    if (shadow.visible && away) {
      fleeT = 0;
      shadow.rotation.y += Math.PI;
      from.copy(shadow.position);
    } else shadow.visible = false;
    // a boia volta voando
    if (bobber.visible) { backT = 0; end.copy(bobber.position); }
  }

  function use() {
    switch (phase) {
      case '': return cast();
      case 'wait':
        toast('Cedo demais! Espere a boia afundar.');
        cancel();
        return true;
      case 'bite': hook(); return true;
      default: return false; // a ação em curso termina sozinha
    }
  }

  // ---------- quadro a quadro ----------
  /** Algo tirou o jogador da pescaria? */
  function interrupted() {
    if (ctx.mode !== 'fora' || ctx.switching || player.locked || ctx.ui?.isOpen) return true;
    if (ctx.state.tool !== 'rod' || ctx.state.hold) return true;
    if (phase === 'cast') return player.busy ? player.rig.playing !== 'cast' : !hit;
    return player.rig.playing !== 'fishing' || Math.hypot(ctx.input.x || 0, ctx.input.z || 0) > 0.15;
  }

  function rodTip() {
    if (player.toolTip(tip)) return true;
    tip.set(player.pos.x + Math.sin(player.rot) * 0.8, player.pos.y + 0.9, player.pos.z + Math.cos(player.rot) * 0.8);
    return !ctx.assets.has('rod'); // sem o modelo, a linha sai da frente do jogador
  }

  /** Linha fina com barriga, da vara até (x,y,z). */
  function drawLine(x, y, z, sag) {
    line.visible = true;
    const a = linePos.array;
    for (let i = 0; i < LINE; i++) {
      const k = i / (LINE - 1);
      a[i * 3] = lerp(tip.x, x, k);
      a[i * 3 + 1] = lerp(tip.y, y, k) - sag * 4 * k * (1 - k);
      a[i * 3 + 2] = lerp(tip.z, z, k);
    }
    linePos.needsUpdate = true;
  }

  function faceCamera(mesh, size) {
    mesh.visible = size > 0.001;
    mesh.scale.setScalar(Math.max(0.001, size));
    mesh.quaternion.copy(ctx.camera.quaternion);
  }

  function updateCast() {
    bobber.visible = true;
    if (!hit) {
      const k = clamp((t - RELEASE) / (LAND - RELEASE), 0, 1);
      if (k === 0) { // pendurada na ponta
        bobber.position.set(tip.x, tip.y - 0.2, tip.z);
        from.copy(bobber.position);
      } else {
        bobber.position.lerpVectors(from, goal, k);
        bobber.position.y += 4 * 0.5 * k * (1 - k);
      }
      drawLine(bobber.position.x, bobber.position.y, bobber.position.z, 0.06 * k);
      return;
    }
    float(0);
    if (!player.busy) { // caiu na água e o braço terminou: pose de espera
      plan();
      go('wait');
      player.act('fishing');
    }
  }

  /** Boia na água; sink = quanto afunda. */
  function float(sink) {
    const w = Math.sin(t * 2.4);
    bobber.position.set(goal.x, WATER_Y + 0.02 + 0.015 * w - sink, goal.z);
    bobber.rotation.set(0.1 * w, 0, 0.12 * Math.sin(t * 1.9));
    drawLine(goal.x, bobber.position.y + 0.1, goal.z, sink > 0.1 ? 0.02 : 0.16);
  }

  function updateWait(dt) {
    nibbleT += dt;
    for (let i = 0; i < nibbles; i++) {
      if (t >= nibbleAt[i] && t - dt < nibbleAt[i]) {
        nibbleT = 0;
        ripple(goal.x, goal.z, 0.6);
        play('splash', { vol: 0.15, pitch: 2 });
      }
    }
    const nib = nibbleT < 0.3 ? Math.sin((nibbleT / 0.3) * Math.PI) : 0;
    float(0.05 * nib);
    // sombra: chega perto, fica rondando e avança a cada beliscada
    const k = ease((t - arrive) / swim);
    shadow.visible = t > arrive;
    if (shadow.visible) {
      const dx = start.x - goal.x, dz = start.z - goal.z, d = Math.hypot(dx, dz) || 1;
      const r = lerp(d, 0.34 + 0.04 * Math.sin(t * 2), k) - 0.2 * nib;
      const wag = Math.sin(t * lerp(9, 4, k)) * 0.13;
      placeShadow(goal.x + (dx / d) * r, goal.z + (dz / d) * r, Math.atan2(-dx, -dz) + wag, ease((t - arrive) / 0.6));
    }
    if (t >= biteAt) bite();
  }

  function placeShadow(x, z, rot, alpha) {
    shadow.position.set(x, WATER_Y + 0.035, z);
    shadow.rotation.y = rot;
    shadow.material.opacity = 0.42 * alpha;
  }

  function updateBite(dt) {
    float(0.13 + 0.03 * Math.sin(t * 34));
    placeShadow(goal.x + 0.05 * Math.sin(t * 25), goal.z, shadow.rotation.y + Math.sin(t * 30) * 0.1, 1);
    if ((nextRing -= dt) <= 0) { nextRing = 0.25; ripple(goal.x, goal.z, 0.9); }
    bang.position.set(player.pos.x, player.pos.y + 1.62 + 0.04 * Math.sin(t * 14), player.pos.z);
    faceCamera(bang, 0.5 * pop(t / 0.16));
    if (t < (touch ? WINDOW_TOUCH : WINDOW)) return;
    toast('Escapou por pouco! Tente de novo.');
    cancel();
    player.rig.mood({ eyes: 'triste', mouth: 'triste' }, 1.2);
  }

  function updateReel() {
    if (!hit) { // puxando
      const j = Math.sin(t * 30) * 0.05;
      bobber.position.set(goal.x + j, WATER_Y - 0.1, goal.z);
      placeShadow(goal.x + j, goal.z, shadow.rotation.y + j * 3, 1);
      drawLine(goal.x + j, WATER_Y, goal.z, 0);
      if (!player.busy) { hit = true; t = 0; from.copy(goal); shadow.visible = bobber.visible = false; setMap(prize, iconTexture(fish)); }
      return;
    }
    const k = clamp(t / LEAP, 0, 1);
    end.set(player.pos.x, player.pos.y + HELD_Y, player.pos.z);
    prize.position.lerpVectors(from, end, k);
    prize.position.y += 4 * 0.55 * k * (1 - k);
    faceCamera(prize, lerp(0.25, 0.5, k));
    prize.rotateZ((1 - k) * 2.5);
    if (player.rig.playing === 'reel') drawLine(prize.position.x, prize.position.y, prize.position.z, 0);
    else line.visible = false;
    if (k >= 1 && !player.busy) show();
  }

  function updateShow() {
    line.visible = false;
    prize.position.set(player.pos.x, player.group.position.y + HELD_Y + 0.05 * Math.sin(t * 6), player.pos.z);
    faceCamera(prize, lerp(0.5, 0.66, pop(t / 0.25)));
    prize.rotateZ(0.1 * Math.sin(t * 7));
    if (!player.busy) deliver();
  }

  function update(dt) {
    if (dt <= 0) return;
    if (phase === 'reel' || phase === 'show') {
      if (ctx.mode !== 'fora') cancel(); // o peixe vai junto para dentro de casa
    } else if (phase && interrupted()) cancel();

    if (phase || backT < BACK) {
      const inHand = rodTip();
      if (phase) t += dt;
      if (phase === 'cast') updateCast();
      else if (phase === 'wait') updateWait(dt);
      else if (phase === 'bite') updateBite(dt);
      else if (phase === 'reel') updateReel();
      else if (phase === 'show') updateShow();
      if (!phase) { // boia voltando (ou nada)
        backT += dt;
        const k = clamp(backT / BACK, 0, 1);
        bobber.visible = line.visible = k < 1 && inHand && ctx.mode === 'fora';
        if (bobber.visible) {
          bobber.position.lerpVectors(end, tip, k * k);
          bobber.position.y += 0.6 * k * (1 - k);
          drawLine(bobber.position.x, bobber.position.y, bobber.position.z, 0.05);
        }
      }
    }
    if (fleeT < 0.7) { // a sombra dispara para longe
      fleeT += dt;
      const r = shadow.rotation.y;
      shadow.position.x = from.x + Math.sin(r) * fleeT * 1.4;
      shadow.position.z = from.z + Math.cos(r) * fleeT * 1.4;
      shadow.material.opacity = 0.42 * (1 - fleeT / 0.7);
      shadow.visible = fleeT < 0.7;
    }
    for (const r of rings) {
      r.t += dt;
      const k = r.t / 0.8;
      r.mesh.visible = k < 1;
      if (k >= 1) continue;
      r.mesh.scale.setScalar(r.size * lerp(0.15, 1, 1 - (1 - k) * (1 - k)));
      r.mesh.material.opacity = 0.75 * (1 - k);
    }
    sparks.update(dt);
  }

  return { update, use, cancel, get active() { return phase !== ''; } };
}

// ---------- modelos e texturas ----------
function makeBobber(ctx) {
  if (ctx.assets.has('bobber')) return ctx.assets.make('bobber');
  const m = new Mesh(new SphereGeometry(0.09, 10, 8), curve(new MeshBasicMaterial({ color: '#e2503f' })));
  return new Group().add(m);
}

function makeLine() {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(LINE * 3), 3));
  const l = new Line(geo, curve(new LineBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.85 })));
  l.frustumCulled = false;
  return l;
}

let ring = null;
const ringGeo = () => (ring ??= new RingGeometry(0.43, 0.5, 24).rotateX(-Math.PI / 2));

/** Sombra do peixe deitada na água, de cabeça para +Z. */
function makeShadow() {
  const s = new Shape();
  s.moveTo(0, 0.2);
  s.bezierCurveTo(0.11, 0.14, 0.1, -0.06, 0.025, -0.15);
  s.lineTo(0.09, -0.26);
  s.quadraticCurveTo(0, -0.21, -0.09, -0.26);
  s.lineTo(-0.025, -0.15);
  s.bezierCurveTo(-0.1, -0.06, -0.11, 0.14, 0, 0.2);
  // y do desenho vira +Z e a face continua para cima
  const geo = new ShapeGeometry(s, 8).rotateX(-Math.PI / 2).rotateY(Math.PI);
  const mesh = new Mesh(geo, curve(new MeshBasicMaterial({ color: '#1d4a63', transparent: true, depthWrite: false })));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

/** Balãozinho com "!". */
function bangTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.lineWidth = 7;
  g.lineJoin = 'round';
  g.strokeStyle = '#4a3a35';
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.arc(64, 54, 42, Math.PI * 0.62, Math.PI * 0.38 + TAU);
  g.lineTo(64, 116);
  g.closePath();
  g.stroke();
  g.fill();
  g.fillStyle = '#e2503f';
  g.beginPath();
  g.roundRect(56, 24, 16, 38, 8);
  g.arc(64, 76, 9, 0, TAU);
  g.fill();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
