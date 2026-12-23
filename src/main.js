// Início do jogo: monta o ctx, liga teclado/tela e roda o laço principal.
// Com ?teste na URL: painel de FPS, window.__jogo (ctx) e window.__passo(segundos).
import * as THREE from 'three';
import { cellX, cellZ, makeEvents } from './core.js';
import { curveUniform } from './material.js';
import { loadAssets } from './assets.js';
import { MAP } from './data/map.js';
import { createWorld } from './world.js';
import { createTerrain } from './terrain.js';
import { createProps } from './props.js';
import { createGrass } from './grass.js';
import { createSky } from './sky.js';
import { createSystems } from './systems.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { createPlayer } from './player.js';
import { createCam } from './camera.js';
import { createNpcs } from './npc.js';
import { createCritters } from './critters.js';
import { createShop } from './shop.js';
import { createProgress } from './progress.js';
import { createInterior } from './interior.js';
import { createRooms } from './rooms.js';
import { createInteract } from './interact.js';
import { createBag } from './bag.js';
import { createFishing } from './fishing.js';
import { loadState, newState, createSave, clearSave } from './save.js';

const CURVE = curveUniform.value;   // curvatura do lado de fora
const MAX_DT = 0.05;
const CULL_MARGIN = 1.4;            // m: folga de visibilidade por causa do mundo curvo
const TEST = new URLSearchParams(location.search).has('teste');

const MOVE = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

const $ = (id) => document.getElementById(id);
let ctx = null;
let running = false;
let manual = false; // __passo está no comando

// ---------- erros ----------
function showError(e) {
  console.error(e);
  running = false;
  ctx?.save?.stop(); // não grava um estado possivelmente quebrado
  $('carregando').hidden = true;
  $('erroTexto').textContent = e?.message || String(e);
  $('erro').hidden = false;
}
$('erroRecarregar').onclick = () => location.reload();
$('erroApagar').onclick = () => {
  if (ctx?.save) ctx.save.reset();
  else clearSave();
  location.reload();
};
function onLooseError(e) {
  if (!e) return;
  if (running) { console.error(e); ctx.ui.toast(`Erro: ${e.message || e}`); } else if ($('erro').hidden) showError(e);
}
window.addEventListener('error', (e) => onLooseError(e.error));
window.addEventListener('unhandledrejection', (e) => onLooseError(e.reason));

// ---------- montagem ----------
function createRenderer() {
  const canvas = $('tela');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // já é a versão suave neste Three
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showError(new Error('A placa de vídeo reiniciou. Recarregue para continuar.'));
  });
  return renderer;
}

function resize() {
  const w = window.innerWidth, h = Math.max(1, window.innerHeight);
  ctx.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  ctx.renderer.setSize(w, h);
  ctx.camera.aspect = w / h;
  ctx.camera.updateProjectionMatrix();
}

/** A curva desenha as peças mais baixo do que o Three calcula: aumenta a folga para não sumirem na borda. */
function addCullMargin(scene) {
  const done = new Set();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.frustumCulled || done.has(o.geometry)) return;
    done.add(o.geometry);
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.geometry.boundingSphere.radius += CULL_MARGIN;
  });
}

async function start() {
  const renderer = createRenderer();
  const assets = await loadAssets();
  const state = loadState() ?? newState();

  ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(35, 1, 0.5, 150), renderer, assets,
    state, events: makeEvents(), mode: 'fora', input: { x: 0, z: 0, run: false, use: false },
    switching: false, enterHouse, enterRoom, leaveHouse, goHome,
  };
  resize();

  ctx.world = createWorld(MAP, state.world, ctx.events);
  state.world = null; // daqui em diante quem manda é ctx.world (o save lê de lá)
  ctx.terrain = createTerrain(ctx);
  ctx.props = createProps(ctx);
  ctx.grass = createGrass(ctx);
  ctx.sky = createSky(ctx);
  ctx.systems = createSystems(ctx);
  ctx.audio = createAudio(ctx);
  ctx.ui = createUI(ctx);
  ctx.player = createPlayer(ctx);
  if (!ctx.player.group.parent) ctx.scene.add(ctx.player.group);
  ctx.cam = createCam(ctx);
  ctx.rooms = createRooms(ctx); // antes dos vizinhos: alguns já começam no balcão
  ctx.npcs = createNpcs(ctx);
  ctx.critters = createCritters(ctx);
  ctx.shop = createShop(ctx);
  ctx.progress = createProgress(ctx);
  ctx.home = createInterior(ctx);
  ctx.interior = ctx.home; // a sala em que o jogador está (ou esteve por último)
  ctx.bag = createBag(ctx);
  ctx.fishing = createFishing(ctx);
  ctx.interact = createInteract(ctx);
  ctx.save = createSave(ctx, savedPos);

  ctx.player.setTool(state.tool);
  ctx.audio.setMuted(state.muted);
  addCullMargin(ctx.scene);
  bindInput();
  window.addEventListener('resize', resize);

  // Prepara os shaders das salas já na carga, para a primeira entrada não engasgar.
  renderer.compile(ctx.home.scene, ctx.camera);
  for (const r of ctx.rooms.list) renderer.compile(r.scene, ctx.camera);
  ctx.cam.snap();
  ctx.ui.show();
  if (TEST) startTestMode();

  running = true;
  tick(1 / 60);
  render();
  $('carregando').hidden = true;
  if (!state.pos) { // jogo novo
    const touch = matchMedia('(pointer: coarse)').matches;
    ctx.ui.toast(touch ? 'Boas-vindas! Arraste o direcional para andar. Dúvidas? Toque em "?".'
      : 'Boas-vindas! WASD anda, E interage. Dúvidas? Aperte H.');
  }
  requestAnimationFrame(loop);
}

/** Posição guardada no save: sempre do lado de fora. */
function savedPos() {
  if (ctx.mode === 'fora') return { x: ctx.player.pos.x, z: ctx.player.pos.z };
  const { door } = ctx.world.building(ctx.interior.id);
  return { x: cellX(door.cx), z: cellZ(door.cz) };
}

// ---------- entrar, sair, voltar para casa ----------
/** Escurece a tela, troca o que for preciso e devolve o controle, mesmo se algo falhar. */
async function transition(change) {
  if (ctx.switching) return;
  ctx.switching = true;
  ctx.player.locked = true;
  try {
    await ctx.ui.fade(change);
  } finally {
    ctx.player.locked = false;
    ctx.switching = false;
  }
}

function setMode(mode, x, z, rot) {
  const inside = mode === 'dentro';
  ctx.mode = mode;
  curveUniform.value = inside ? 0 : CURVE;
  (inside ? ctx.interior.scene : ctx.scene).add(ctx.player.group);
  ctx.player.teleport(x, z, rot);
  ctx.cam.snap();
}

const enterHouse = () => enter(ctx.home);
/** Loja ou prefeitura: `type` é o tipo do prédio. */
const enterRoom = (type) => enter(ctx.rooms.get(type));

async function enter(room) {
  if (ctx.mode === 'dentro' || ctx.switching || !room) return;
  const home = room === ctx.home; // só a porta da casa tem animação
  if (home) ctx.props.openDoor(true);
  ctx.audio.play('door');
  await transition(() => {
    const s = room.spawn;
    ctx.interior = room;
    setMode('dentro', s.x, s.z, s.rot);
    if (home) ctx.props.openDoor(false);
    ctx.events.emit('enter', { onde: room.id });
  });
}

async function leaveHouse() {
  if (ctx.mode !== 'dentro' || ctx.switching) return;
  const home = ctx.interior === ctx.home;
  ctx.audio.play('door');
  await transition(() => {
    if (home) ctx.props.openDoor(true);
    const p = savedPos();
    setMode('fora', p.x, p.z, 0);
    ctx.events.emit('exit');
  });
  if (home) ctx.props.openDoor(false);
}

/** Botão "Voltar para casa": tira o jogador de qualquer aperto. */
async function goHome() {
  if (ctx.ui.isOpen || ctx.switching) return;
  if (ctx.player.rig.playing === 'sleep') return; // já vai acordar sozinho
  const inside = ctx.mode === 'dentro';
  if (inside && ctx.interior === ctx.home) { await leaveHouse(); return; }
  await transition(() => {
    const { spawn, house: { door } } = ctx.world;
    // O ponto inicial só serve se ainda estiver ligado à porta; a frente da porta não pode ser cavada.
    const c = ctx.world.path(door.cx, door.cz, spawn.cx, spawn.cz) ? spawn : door;
    setMode('fora', cellX(c.cx), cellZ(c.cz), 0);
    if (inside) ctx.events.emit('exit'); // estava numa loja
  });
}

// ---------- teclado, mouse e toque ----------
const keys = new Set();

function bindInput() {
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // atalhos do navegador
    ctx.audio.unlock();
    if (MOVE[e.code]) keys.add(e.code); // vale mesmo apertada com a tela escurecendo; readInput ignora com UI aberta
    if (!running || ctx.ui.key(e)) return;
    if (MOVE[e.code] || e.code === 'Space') e.preventDefault(); // não rola a página
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'Enter') ctx.interact.act();
    else if (e.code === 'Space') ctx.interact.useTool();
  });
  bindPinch();
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  const release = () => { keys.clear(); ctx.ui.releaseTouch(); };
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  // O som só pode ligar depois de um gesto (em alguns celulares, só ao soltar o dedo).
  window.addEventListener('pointerdown', () => ctx.audio.unlock());
  window.addEventListener('pointerup', () => ctx.audio.unlock());
  $('tela').addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    ctx.cam.zoom(Math.max(-1, Math.min(1, d / 100)));
  }, { passive: false });
}

/** Zoom com dois dedos. */
function bindPinch() {
  const pts = new Map();
  let gap = 0;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const canvas = $('tela');
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) gap = dist();
  });
  window.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size !== 2) return;
    const d = dist();
    ctx.cam.zoom(Math.max(-1, Math.min(1, (gap - d) / 40)));
    gap = d;
  });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => pts.delete(e.pointerId));
}

function readInput() {
  const { input, touch } = ctx;
  let x = 0, z = 0;
  input.run = input.use = false;
  if (!ctx.ui.isOpen) {
    for (const code in MOVE) if (keys.has(code)) { x += MOVE[code][0]; z += MOVE[code][1]; }
    x = Math.sign(x);
    z = Math.sign(z);
    if (x && z) { x *= Math.SQRT1_2; z *= Math.SQRT1_2; }
    input.run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (!x && !z) {
      x = touch.x;
      z = touch.z;
      if (Math.hypot(x, z) > 0.92) input.run = true;
    }
    input.use = keys.has('Space') || touch.use;
  }
  input.x = x;
  input.z = z;
}

// ---------- laço ----------
function tick(dt) {
  readInput();
  ctx.player.update(dt);
  ctx.npcs.update(dt);          // sabe quando o jogador está dentro de casa
  if (ctx.mode === 'fora') {
    ctx.critters.update(dt);
    ctx.terrain.update(dt);
    ctx.props.update(dt);
    ctx.grass.update(dt);
  } else ctx.interior.update(dt); // depois do jogador: segura a pose no sofá e na cama
  ctx.bag.update(dt);
  ctx.fishing.update(dt);
  ctx.systems.update(dt);
  ctx.interact.update(dt);
  ctx.sky.update(dt);
  ctx.cam.update(dt);
  ctx.audio.update(dt);
  ctx.ui.update(dt);
}

const render = () => ctx.renderer.render(ctx.mode === 'dentro' ? ctx.interior.scene : ctx.scene, ctx.camera);

let last = 0;
/** Aparelho lento: rareia o gramado aos poucos até o jogo voltar a fluir. */
let slow = 0;
function easeLoad(real) {
  if (real > 0.25) return; // engasgo isolado ou aba que voltou
  slow = Math.max(0, slow + (real > 1 / 28 ? real : -real * 0.5));
  if (slow < 3) return;
  slow = 0;
  if (ctx.grass.quality > 0.3) ctx.grass.quality -= 0.25;
  else if (ctx.renderer.getPixelRatio() > 1) ctx.renderer.setPixelRatio(1);
}

function loop(now) {
  if (!running) return;
  requestAnimationFrame(loop); // com a aba oculta o navegador não chama: o jogo pausa sozinho
  const real = (now - last) / 1000;
  last = now;
  if (manual || real <= 0) return;
  try {
    tick(Math.min(MAX_DT, real));
    render();
    if (!TEST) easeLoad(real);
    onFrame?.(real);
  } catch (e) {
    showError(e);
  }
}

// ---------- modo de teste ----------
let onFrame = null;
function startTestMode() {
  const panel = $('teste');
  panel.hidden = false;
  let frames = 0, time = 0;
  onFrame = (real) => {
    frames++;
    time += real;
    if (time < 0.5) return;
    const { calls, triangles } = ctx.renderer.info.render;
    panel.textContent = `${Math.round(frames / time)} FPS | ${triangles} tri | ${calls} calls`;
    frames = time = 0;
  };
  window.__jogo = ctx;
  /** Avança a simulação sem esperar o relógio. Use com await. */
  window.__passo = async (seconds = 1) => {
    manual = true;
    try {
      const n = Math.max(1, Math.round(seconds * 30));
      for (let i = 0; i < n; i++) {
        tick(1 / 30);
        // Deixa as promessas (conversa, troca de cena) andarem junto com a simulação.
        if (i % 5 === 4) await new Promise((ok) => setTimeout(ok));
      }
      render();
    } catch (e) {
      showError(e);
      throw e;
    } finally {
      manual = false;
    }
  };
}

start().catch(showError);
