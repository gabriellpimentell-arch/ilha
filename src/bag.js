// Bolsa das costas: ao coletar, abre ali mesmo e o item voa por cima do ombro para dentro.
// Só o visual: quem dá o item é systems.js. O jogador continua livre o tempo todo.
import {
  CanvasTexture, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OctahedronGeometry,
  PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from 'three';
import { clamp, lerp } from './core.js';
import { curve } from './material.js';
import { iconURL } from './icons.js';

const TAU = Math.PI * 2;
// Linha do tempo (s) desde que a bolsa começa a abrir.
const OPEN = 0.1, FLY = 0.12, ENTER = 0.62, STAGGER = 0.06, CLOSE = 0.86, END = 1.1;
const SLOTS = 6;            // ícones no ar ao mesmo tempo
const COPIES = 3;           // vários do mesmo item: no máximo 3 desenhos
const ICON = 0.36;          // m
const FLAP_OPEN = 1.2;      // rad: a aba sobe sem entrar no cabelo
const FLAP_LONGO = 0.8;     // o mesmo, com o cabelo caindo sobre ela
const LEAN = -0.3;          // rad: a bolsa se inclina para fora e mostra a boca
const ARCH = 0.7;           // m: passa por cima da cabeça
const GROW = 1.18;          // aberta, fica um pouco maior
const FIT = [0.8, 0.96, 0.8]; // o modelo é para um tronco mais largo: encolhe nos lados até as alças assentarem

const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// Visual que disputa o lugar da bolsa: cabelo que desce até ela (m a baixar) e cauda comprida (rad a girar em volta do corpo, para o lado esquerdo).
const DESCE = { longo: 0.09, ondulado: 0.13, dreads: 0.08, samurai: 0.05, mullet: 0.04, repicado: 0.03 };
const LADEIA = { cachorro: 1, gato: 1, raposa: 0.95, guaxinim: 0.95, esquilo: 1.1, dragao: 0.95 };
/** Passa um pouco do ponto e volta. */
const back = (k, s = 1.7) => { k = clamp(k, 0, 1) - 1; return 1 + (s + 1) * k * k * k + s * k * k; };

// ---------- peças visuais, também usadas por fishing.js ----------
/** Quadro que olha para a câmera (o Sprite do Three não aceita a curva do mundo). */
export function makeBillboard(map = null) {
  const mat = curve(new MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
  const mesh = new Mesh(new PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.visible = false;
  return mesh;
}
export function setMap(mesh, map) {
  if (mesh.material.map === map) return;
  if (!mesh.material.map !== !map) mesh.material.needsUpdate = true;
  mesh.material.map = map;
}

const textures = new Map();
/** Textura do ícone de um item (desenhada quando a imagem fica pronta). */
export function iconTexture(id) {
  if (typeof document === 'undefined') return null;
  if (textures.has(id)) return textures.get(id);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  // clarão atrás: o ícone se destaca de qualquer fundo
  const glow = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255,252,238,.65)');
  glow.addColorStop(0.6, 'rgba(255,248,220,.3)');
  glow.addColorStop(1, 'rgba(255,248,220,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  textures.set(id, tex);
  const img = new Image();
  img.onload = () => { g.drawImage(img, 16, 16, 96, 96); tex.needsUpdate = true; };
  img.src = iconURL(id);
  return tex;
}

const mat4 = new Matrix4(), quat = new Quaternion(), eul = new Euler(), v1 = new Vector3(), v2 = new Vector3();

/** Faíscas: um desenho só para todas. */
export function createSparks(count = 16) {
  const mesh = new InstancedMesh(new OctahedronGeometry(0.035), curve(new MeshBasicMaterial({ fog: false })), count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const p = Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 9, life: 1 }));
  let next = 0;
  return {
    mesh,
    burst(x, y, z, n = 8, color = '#fff0b0', power = 1) {
      mesh.material.color.set(color);
      for (let i = 0; i < n; i++) {
        const o = p[next++ % count], a = (i / n) * TAU + Math.random() * 0.6, s = (0.5 + Math.random() * 0.6) * power;
        o.x = x; o.y = y; o.z = z;
        o.vx = Math.cos(a) * s; o.vz = Math.sin(a) * s; o.vy = (1.1 + Math.random()) * power;
        o.t = 0; o.life = 0.35 + Math.random() * 0.2;
      }
      mesh.visible = true;
    },
    update(dt) {
      if (!mesh.visible) return;
      let alive = false;
      for (let i = 0; i < count; i++) {
        const o = p[i];
        o.t += dt;
        const k = o.t / o.life;
        if (k < 1) {
          alive = true;
          o.vy -= 5 * dt;
          o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
        }
        quat.setFromEuler(eul.set(o.t * 9, o.t * 7, 0));
        mat4.compose(v1.set(o.x, o.y, o.z), quat, v2.setScalar(k < 1 ? 1 - k * k : 0));
        mesh.setMatrixAt(i, mat4);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = alive;
    },
    clear() { for (const o of p) o.t = 9; mesh.visible = false; },
  };
}

// ---------- a bolsa ----------
export function createBag(ctx) {
  const { player } = ctx;
  const spine = player.rig.parts.body;

  // O modelo já vem na posição certa em relação ao corpo: body (saco) > flap (aba), e straps (alças).
  const bag = new Group();
  let sack = null, flap = null;
  const lugar = new Group(); // onde o saco fica nas costas (o balanço e a abertura são dele mesmo)
  if (ctx.assets.has('bag') && spine) {
    const model = ctx.assets.make('bag');
    const { parts } = model.userData;
    model.traverse((o) => { o.castShadow = o === parts.body; });
    sack = parts.body;
    flap = parts.flap;
    if (sack) { sack.parent.add(lugar); lugar.add(sack); }
    model.scale.set(...FIT);
    bag.add(model);
    spine.add(bag);
  }

  // ícones voando (na cena em que o jogador está)
  const fx = new Group();
  const sparks = createSparks();
  fx.add(sparks.mesh);
  const icons = [];
  for (let i = 0; i < SLOTS; i++) {
    const mesh = makeBillboard(iconTexture('ui_bag'));
    fx.add(mesh);
    // state: 0 livre, 1 esperando no ar, 2 voando para a bolsa
    icons.push({ mesh, state: 0, t: 0, delay: 0, spin: 1, from: new Vector3(), pos: new Vector3(), last: new Vector3(), dx: 0, age: 0 });
  }

  const queue = [];         // pedidos à espera da vez: funções que resolvem a promessa
  let cur = null;           // { t, done:[], sound }
  let gulp = 9;             // s desde a última engolida
  let mode = null;

  const sceneNow = () => (ctx.mode === 'dentro' && ctx.interior ? ctx.interior.scene : ctx.scene);
  const play = (name, opts) => ctx.audio?.play?.(name, opts);

  function mouth(out) {
    if (!flap || !bag.visible) return out.copy(player.pos).setY(player.pos.y + 0.55);
    sack.updateWorldMatrix(true, false);
    return out.copy(flap.position).setZ(flap.position.z - 0.05).applyMatrix4(sack.matrixWorld); // a boca, atrás da dobradiça
  }

  function collect(id, n = 1, from = null) {
    const p = player.pos;
    let x = p.x, y = p.y + 1.5, z = p.z;
    if (from && Math.hypot(from.x - p.x, from.z - p.z) < 6) { // longe demais (ou inválido): sai de cima da cabeça
      x = from.x;
      z = from.z;
      y = Number.isFinite(from.y) ? from.y : p.y + 0.6;
    }
    const total = clamp(Math.floor(n) || 1, 1, COPIES);
    for (let i = 0; i < total; i++) {
      const it = icons.find((o) => o.state === 0);
      if (!it) break; // no ar já tem bastante; este entra sem desenho
      it.state = 1;
      it.t = it.age = -i * 0.05;
      it.dx = (i - (total - 1) / 2) * 0.26;
      it.spin = i % 2 ? -1 : 1;
      it.from.set(x, y, z);
      it.pos.copy(it.from);
      setMap(it.mesh, iconTexture(id));
      it.mesh.material.depthTest = false; // nunca some atrás da árvore ou da cabeça
    }
    return new Promise((ok) => queue.push(ok));
  }

  // ---------- começo e fim ----------
  function start() {
    cur = { t: 0, done: queue.splice(0), sound: 0 };
    let k = 0;
    for (const it of icons) if (it.state === 1) {
      it.state = 2;
      it.t = 0;
      it.delay = k++ * STAGGER;
      it.last.copy(it.pos);
      it.from.x += it.dx;
      it.from.y += 0.45;
    }
  }
  function finish() {
    const { done } = cur;
    cur = null;
    for (const ok of done) ok(true);
  }
  /** Encerra tudo na hora (troca de cena). */
  function flush() {
    for (const it of icons) { it.state = 0; it.mesh.visible = false; }
    sparks.clear();
    if (cur) finish();
    for (const ok of queue.splice(0)) ok(true);
  }

  // ---------- quadro a quadro ----------
  function drawIcon(it, size, spin) {
    const { mesh } = it;
    mesh.visible = size > 0.001;
    mesh.position.copy(it.pos);
    mesh.scale.setScalar(Math.max(0.001, size));
    mesh.quaternion.copy(ctx.camera.quaternion).multiply(quat.setFromEuler(eul.set(0, 0, spin)));
  }

  function updateIcons(dt) {
    for (const it of icons) {
      if (it.state === 0) continue;
      it.t += dt;
      it.age += dt;
      const grown = ICON * back(it.age / 0.28, 2.2);
      if (it.state === 1) { // salta do lugar e flutua até a bolsa ficar livre
        const k = clamp(it.t / 0.28, 0, 1);
        it.pos.set(it.from.x + it.dx * k, it.from.y + 0.45 * back(k) + 0.03 * Math.sin(it.t * 5), it.from.z);
        drawIcon(it, grown, 0.12 * Math.sin(it.t * 4) * it.spin);
        continue;
      }
      const k = clamp((it.t - FLY - it.delay) / (ENTER - FLY), 0, 1);
      if (k >= 1) {
        it.state = 0;
        it.mesh.visible = false;
        gulp = 0;
        sparks.burst(it.pos.x, it.pos.y + 0.1, it.pos.z, 7);
        if (!player.rig.playing) player.rig.mood({ eyes: 'feliz', mouth: 'risada', cheeks: 'forte' }, 0.8);
        play('pickup', { vol: 0.5, pitch: 1.25 });
        continue;
      }
      const e = k * k * (1.6 - 0.6 * k); // sai devagar e cai dentro
      v2.lerpVectors(it.last, it.from, back(it.t / 0.2)); // termina o salto se a bolsa começou antes
      mouth(v1);
      it.pos.lerpVectors(v2, v1, e);
      it.pos.y += 4 * ARCH * k * (1 - k);
      it.mesh.material.depthTest = k > 0.72; // no fim, some atrás da cabeça e da borda da bolsa
      drawIcon(it, grown * lerp(1, 0.3, ease((k - 0.55) / 0.45)), it.spin * (0.12 * Math.sin(it.t * 4) * (1 - k) - 1.5 * k));
    }
  }

  function poseBag(dt) {
    if (!sack) return;
    const { playing } = player.rig;
    const { costas = 'nenhum', hair, cauda } = ctx.state.look ?? {}; // capa, asas ou mochila no lugar da bolsa
    bag.visible = costas === 'nenhum' && playing !== 'sit' && playing !== 'sleep' && playing !== 'faint'; // tira das costas para sentar e deitar
    const desce = DESCE[hair] ?? 0;
    lugar.position.y = -desce / FIT[1];
    lugar.rotation.y = -(LADEIA[cauda] ?? 0);
    let open = 0;
    if (cur) {
      const { t } = cur;
      open = t < CLOSE ? back((t - OPEN) / 0.22, 2.2) : 1 - ease((t - CLOSE) / 0.1);
      const c = t - CLOSE - 0.1; // quiquinho ao bater
      if (c > 0) open += 0.14 * Math.exp(-14 * c) * Math.abs(Math.sin(c * 28));
    }
    flap.rotation.x = (desce ? FLAP_LONGO : FLAP_OPEN) * open;
    sack.rotation.x = LEAN * (desce ? 1.5 : 1) * open - 0.45 * player.rig.sway; // balança com o corpo
    // engolida: incha e volta
    gulp += dt;
    const g = gulp < 0.6 ? Math.exp(-8 * gulp) * Math.cos(gulp * 22) : 0;
    const s = lerp(1, GROW, open);
    sack.scale.set(s * (1 + 0.2 * g), s * (1 - 0.16 * g), s * (1 + 0.2 * g));
  }

  function update(dt) {
    if (mode !== sceneNow()) {
      if (mode !== null) flush();
      mode = sceneNow();
      mode.add(fx);
    }
    if (!cur && queue.length) start();
    else if (cur) {
      cur.t += dt;
      const { t } = cur;
      if (cur.sound === 0 && t >= OPEN) { cur.sound = 1; play('bag_open'); }
      if (cur.sound === 1 && t >= CLOSE) { cur.sound = 2; play('bag_close'); }
      if (t >= END) finish();
    }
    poseBag(dt);
    updateIcons(dt);
    sparks.update(dt);
  }

  return {
    update,
    collect,
    get busy() { return !!cur || queue.length > 0; },
  };
}
