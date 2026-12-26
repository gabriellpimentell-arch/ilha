// Início do jogo: monta o ctx, liga teclado/tela e roda o laço principal.
// Com ?teste na URL: pula o menu (a não ser com &menu), a tela de criar o personagem (a não ser com &criador) e a abertura (a não ser com &abertura), &ilha=historia ou vila escolhe a ilha sem mudar a do jogador, painel de FPS, window.__jogo (ctx) e window.__passo(segundos).
import * as THREE from 'three';
import { cellX, cellZ, clamp, makeEvents } from './core.js';
import { frontOf, yawOf } from './data/buildings.js';
import { curveUniform } from './material.js';
import { loadAssets } from './assets.js';
import { createWorld } from './world.js';
import { createTempo } from './tempo.js';
import { createClima } from './clima.js';
import { createPontes } from './pontes.js';
import { createFazenda } from './fazenda.js';
import { createEditor } from './editor.js';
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
import { createDesert } from './deserto.js';
import { createCombate } from './combate.js';
import { createInteract } from './interact.js';
import { createBag } from './bag.js';
import { createFishing } from './fishing.js';
import { VAGAS, clearSave, createSave, defineAtiva, loadState, mapaDe, newState, vagaAtiva } from './save.js';
import { confere, empacota, entrega, escolhe, grava, resumo } from './saves.js';
import { createHistoria } from './historia.js';
import { createObra } from './obra.js';
import { createOficina } from './oficina.js';
import { createHorta } from './horta.js';
import { createBarco } from './barco.js';
import { createAbertura } from './abertura.js';
import { createCriador } from './criador.js';
import { createOptions } from './options.js';
import { createDevice, createGraphics } from './device.js';
import { createMenu } from './menu.js';

const CURVE = curveUniform.value;   // curvatura do lado de fora
const MAX_DT = 0.05;
const CULL_MARGIN = 1.4;            // m: folga de visibilidade por causa do mundo curvo
const URLP = new URLSearchParams(location.search);
const TEST = URLP.has('teste');
const JA = 'ilha-comecar'; // sessionStorage: a página recarregou para jogar outra ilha, não mostre o menu de novo
const VAGA = TEST && Object.hasOwn(VAGAS, URLP.get('ilha') ?? '') ? URLP.get('ilha') : vagaAtiva(); // a ilha desta página, até recarregar

const MOVE = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

const GIRA = { KeyQ: -1, KeyE: 1 }, GIRA_VEL = 2.3, FOLGA = 8; // girar a câmera: rad/s das teclas; px até o arrasto valer (abaixo disso é toque)
/** rad por px arrastado: quase a largura da tela dá meia volta. */
const porPx = () => Math.PI / clamp(ctx.device.w * 0.9, 340, 1000);

const $ = (id) => document.getElementById(id);
let ctx = null;
let running = false;
let manual = false; // __passo está no comando
let stage = 'jogo'; // 'menu' (ilha viva, tempo parado), 'chegando' (a câmera desce até o jogador), 'criando' (tela do personagem) ou 'jogo'
let graphics = null;
let menu = null;
let moradores = []; // jogador, vizinhos, bichos e efeitos deles na cena de fora

// ---------- a placa de vídeo caiu ----------
// Ao abrir o programa, o navegador pode trocar o processo da placa (tenta a de verdade, não consegue e recomeça por software).
// Quem pediu o vídeo nesse instante o perde sem ter culpa. Antes de o jogo começar, a página se refaz sozinha, uma vez só.
const VIDEO = 'ilha-video'; // sessionStorage: '1' = já se refez nesta abertura; 'leve' = e caiu desenhando, então volta com gráficos leves
let desenhou = false;
const refeita = (() => { try { return sessionStorage.getItem(VIDEO); } catch { return null; } })();
let leve = refeita === 'leve'; // até a pessoa escolher os gráficos em Opções
const nivelGrafico = () => (leve ? 'leve' : ctx.options.get('graficos'));
function esqueceQueda() { try { sessionStorage.removeItem(VIDEO); } catch { /* bloqueado */ } }
/** Recarrega se ainda não recarregou nesta abertura. false = mostre o erro. */
function refaz() {
  if (stage === 'jogo' && ctx?.save) return false; // no meio do jogo quem decide é a pessoa
  try {
    if (sessionStorage.getItem(VIDEO)) return false;
    sessionStorage.setItem(VIDEO, desenhou ? 'leve' : '1');
    if (!sessionStorage.getItem(VIDEO)) return false;
    if (stage === 'chegando' || stage === 'criando') sessionStorage.setItem(JA, '1'); // já tinha saído do menu
  } catch { return false; } // sem onde anotar, poderia virar um laço
  ctx?.save?.stop();
  $('carregando').hidden = false;
  setTimeout(() => location.reload(), 600); // a placa leva um instante para voltar
  return true;
}

// ---------- erros ----------
let caiu = false; // a montagem não continua por baixo do erro
function showError(e) {
  console.error(e);
  running = false;
  caiu = true;
  if (e?.video) ctx?.save?.saveNow(); // a ilha está boa, só a imagem parou: guarda até aqui
  if (e?.video && refaz()) return;
  ctx?.save?.stop(); // não grava um estado possivelmente quebrado
  $('carregando').hidden = true;
  $('erroTexto').textContent = e?.video || TEST ? e?.message || String(e) : 'O jogo tropeçou em alguma coisa. Tente abrir de novo.'; // o detalhe técnico fica no console
  $('erroApagar').hidden = !!e?.video; // apagar a ilha não conserta a placa de vídeo
  $('erro').hidden = false;
}
const erroDeVideo = (texto) => Object.assign(new Error(texto), { video: true });
/** Apagar pede confirmação ali mesmo. O "não" fica onde estava o "apagar": dois toques seguidos não apagam nada. */
const ERRO = { recarregar: $('erroRecarregar').textContent, apagar: $('erroApagar').textContent, texto: null };
function confirmaApagar(on) {
  const sim = $('erroRecarregar'), nao = $('erroApagar');
  if (on) ERRO.texto = $('erroTexto').textContent;
  $('erroTexto').textContent = on ? `Apagar "${VAGAS[VAGA].nome}"? Tudo o que você fez nela some para sempre. A outra ilha não muda.` : ERRO.texto;
  sim.textContent = on ? 'Sim, apagar esta ilha' : ERRO.recarregar;
  nao.textContent = on ? 'Não, voltar' : ERRO.apagar;
  sim.classList.toggle('suave', on);
  nao.classList.toggle('suave', !on);
  if (!on) ERRO.texto = null;
}
$('erroRecarregar').onclick = () => {
  if (ERRO.texto !== null) {
    if (ctx?.save) ctx.save.reset();
    else clearSave(undefined, VAGA);
  }
  esqueceQueda(); // abertura nova
  location.reload();
};
$('erroApagar').onclick = () => confirmaApagar(ERRO.texto === null);
function onLooseError(e) {
  if (!e) return;
  if (running) { console.error(e); ctx.ui.toast(`Erro: ${e.message || e}`); } else if ($('erro').hidden) showError(e);
}
window.addEventListener('error', (e) => onLooseError(e.error));
window.addEventListener('unhandledrejection', (e) => onLooseError(e.reason));

// ---------- montagem ----------
function createRenderer() {
  const canvas = $('tela');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    console.error(e);
    throw erroDeVideo('Não consegui ligar a placa de vídeo. Feche outras abas ou jogos e tente de novo. A sua ilha está guardada.');
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // já é a versão suave neste Three
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showError(erroDeVideo('A placa de vídeo reiniciou. Recarregue para continuar. A sua ilha está guardada.'));
  });
  return renderer;
}

/** Tela mudou de tamanho, de lado ou de aparelho. */
function resize() {
  const { w, h } = ctx.device;
  graphics.sizes();
  ctx.camera.aspect = w / h;
  if (ctx.cam) ctx.cam.lens();
  else ctx.camera.updateProjectionMatrix();
}

/** As opções valem na hora: aqui cada uma encontra quem a obedece. */
function applyOption(id, v) {
  const { audio } = ctx;
  if (id === 'som') {
    if (ctx.state.muted === v) audio.setMuted(!v);
  } else if (id === 'graficos') { leve = false; graphics.set(v); }
  else if (id === 'musica' || id === 'efeitos' || id === 'ambiente') audio.setVolume(id, v);
  if (id !== 'musica' && id !== 'ambiente') audio.play('ui_select'); // nesses dois, o próprio som é a resposta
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
  const assets = await loadAssets(); // antes do vídeo: dá tempo de a placa se assentar quando o programa acabou de abrir
  const renderer = createRenderer();
  await new Promise((ok) => setTimeout(ok, 120)); // se a placa ia cair, cai aqui, antes de montar a ilha
  if (caiu) return;
  const saved = loadState(undefined, VAGA);
  const state = saved ?? newState(VAGA);

  ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(35, 1, 0.5, 150), renderer, assets,
    state, events: makeEvents(), mode: 'fora', input: { x: 0, z: 0, run: false, use: false },
    switching: false, enterHouse, enterRoom, leaveHouse, goHome, toMenu, newGame, pertoDaPlaca, save: null, saves: criaSaves(),
  };
  ctx.options = createOptions(ctx);
  ctx.device = createDevice(ctx);
  graphics = createGraphics(ctx, () => [ctx.scene, ctx.home?.scene, ctx.deserto?.scene, ...(ctx.rooms?.list ?? []).map((r) => r.scene)].filter(Boolean));
  resize();
  ctx.device.on(resize);

  ctx.world = createWorld(mapaDe(VAGA), state.world, ctx.events);
  state.world = null; // daqui em diante quem manda é ctx.world (o save lê de lá)
  ctx.historia = createHistoria(ctx); // antes de todos os que perguntam a ela; na vila, neutra
  ctx.obra = createObra(ctx);
  ctx.oficina = createOficina(ctx);
  ctx.horta = createHorta(ctx);
  ctx.tempo = createTempo(ctx);
  ctx.terrain = createTerrain(ctx);
  ctx.props = createProps(ctx);
  ctx.pontes = createPontes(ctx);
  ctx.grass = createGrass(ctx);
  ctx.sky = createSky(ctx);
  ctx.clima = createClima(ctx);
  ctx.systems = createSystems(ctx);
  ctx.audio = createAudio(ctx);
  ctx.ui = createUI(ctx);
  const fixos = new Set(ctx.scene.children); // o que vem depois disto é gente e bicho: some no modo edição
  ctx.player = createPlayer(ctx);
  if (!ctx.player.group.parent) ctx.scene.add(ctx.player.group);
  ctx.cam = createCam(ctx);
  ctx.rooms = createRooms(ctx); // antes dos vizinhos: alguns já começam no balcão
  ctx.npcs = createNpcs(ctx);
  ctx.critters = createCritters(ctx);
  ctx.fazenda = createFazenda(ctx);
  ctx.barco = createBarco(ctx);
  ctx.shop = createShop(ctx);
  ctx.progress = createProgress(ctx);
  ctx.home = createInterior(ctx);
  ctx.interior = ctx.home; // a sala em que o jogador está (ou esteve por último)
  ctx.bag = createBag(ctx);
  ctx.fishing = createFishing(ctx);
  moradores = ctx.scene.children.filter((o) => !fixos.has(o) && !o.isLight);
  ctx.deserto = createDesert(ctx); // sala aberta do outro lado do portal
  ctx.combate = createCombate(ctx);
  ctx.interact = createInteract(ctx);
  ctx.editor = createEditor(ctx); // usa todos os outros
  ctx.abertura = createAbertura(ctx);
  ctx.criador = createCriador(ctx);

  ctx.player.setTool(state.tool);
  ctx.audio.setMuted(!ctx.options.get('som'));
  for (const g of ['musica', 'efeitos', 'ambiente']) ctx.audio.setVolume(g, ctx.options.get(g));
  graphics.set(nivelGrafico());
  ctx.options.on(applyOption);
  // No Automático, girar ou trocar de aparelho pode pedir outro nível.
  let tipo = ctx.device.tipo;
  ctx.device.on((d) => { if (d.tipo !== tipo) { tipo = d.tipo; graphics.set(nivelGrafico()); } });
  addCullMargin(ctx.scene);
  for (const n of ['terrain', 'object:add', 'object:remove', 'object:change']) ctx.events.on(n, mudou);
  bindInput();
  hasGame = !!saved;
  menu = createMenu(ctx, { temJogo: () => hasGame, continuar: play, novo: newGame });

  aPreparar = [ctx.home, ...ctx.rooms.list, ctx.deserto];
  ctx.cam.snap();
  if (TEST) startTestMode();

  const fresh = takeFlag(); // acabou de pedir um jogo novo
  const skip = TEST && !URLP.has('menu');
  if (!skip) { stage = fresh ? 'chegando' : 'menu'; ctx.cam.tour(); }
  running = true;
  tick(1 / 60);
  render();
  $('carregando').hidden = true;
  if (skip) begin(URLP.has('abertura'));
  else if (fresh) play();
  else menu.show();
  requestAnimationFrame(loop);
}

/** Salas cujos shaders ainda faltam: uma por quadro, depois do primeiro desenho, para a primeira entrada não engasgar nem a abertura prender a placa. */
let aPreparar = [];
function preparaSala() {
  const sala = aPreparar.shift();
  if (sala) ctx.renderer.compile(sala.scene, ctx.camera);
}

// ---------- menu principal ----------
let hasGame = false; // há ilha para continuar

/** O jogo passa a valer: interface na tela e salvamento ligado (no menu nada é gravado). */
function begin(abre = true) {
  stage = 'jogo';
  esqueceQueda();
  ctx.save ??= createSave(ctx, savedPos, undefined, VAGA);
  ctx.ui.show();
  if (ctx.historia.ativa) {
    if (abre && ctx.abertura.deve) ctx.abertura.toca().catch(onLooseError);
  } else if (!hasGame) {
    ctx.ui.toast(ctx.device.toque ? 'Boas-vindas! Arraste o dedo do lado esquerdo para andar. Toque no relógio para abrir a mochila.'
      : 'Boas-vindas! Ande com WASD. Tecla\u00a0E: interagir. Tab: mochila.');
  }
  hasGame = true;
}

/** Sai do menu: a câmera desce até o jogador e o jogo começa. */
async function play() {
  const cria = !hasGame && (!TEST || URLP.has('criador')); // ilha nova: primeiro, quem você é
  stage = 'chegando';
  if (ctx.abertura.deve && !cria) ctx.abertura.prepara();
  menu.hide();
  await ctx.cam.land();
  if (cria) await criaPersonagem();
  begin();
}

/**
 * Tela do personagem no começo de uma ilha nova. O relógio fica parado e nada é gravado ainda:
 * quem fechar o jogo no meio recomeça daqui. Se ela falhar, o jogo segue com o visual inicial.
 */
async function criaPersonagem() {
  stage = 'criando';
  try {
    await ctx.criador.abre('comeco');
  } catch (e) { console.error(e); }
  if (ctx.abertura.deve) await ctx.ui.fade(() => ctx.abertura.prepara());
}

function hideUI() {
  if (ctx.ui.hide) ctx.ui.hide();
  else $('ui').hidden = true;
}

/** Salva e volta ao menu principal. */
async function toMenu() {
  if (stage !== 'jogo' || ctx.switching || ctx.editor.ativo) return;
  await transition(() => {
    const inside = ctx.mode === 'dentro';
    if (inside) sai();
    else setMode('fora', ctx.player.pos.x, ctx.player.pos.z, ctx.player.rot); // também levanta do banco e recolhe a vara
    if (inside) ctx.events.emit('exit');
    ctx.save.saveNow();
    keys.clear();
    hideUI();
    stage = 'menu';
    ctx.cam.tour();
    menu.show();
  });
}

/** Ilha nova. Se já houver uma, ela é apagada (quem chama confirma antes) e a página recarrega. */
async function newGame() {
  if (!hasGame) { await play(); return; }
  await ctx.ui.fade(() => {
    if (ctx.save) ctx.save.reset();
    else clearSave(undefined, VAGA);
    try { sessionStorage.setItem(JA, '1'); } catch { /* bloqueado: volta pelo menu */ }
    location.reload();
    return new Promise(() => {}); // fica escuro até a página trocar
  });
}
// ---------- as duas ilhas (contrato 1.0, seção 2) ----------
/**
 * Troca de ilha: guarda a de agora, para de salvar, muda o que for preciso e recarrega a página.
 * A ordem importa: sem o stop() antes, ao fechar a página a ilha velha seria gravada por cima da que acabou de chegar.
 * Só volta (com { ok:false, motivo }) se não deu certo; aí a ilha de agora continua como estava.
 */
async function trocaIlha(vaga, muda) {
  if (ctx.switching) return { ok: false, motivo: 'ocupado' };
  let r = { ok: false, motivo: 'erro' };
  await ctx.ui.fade(() => {
    ctx.save?.saveNow();
    ctx.save?.stop();
    const antes = vagaAtiva();
    r = defineAtiva(vaga) ? muda() : { ok: false, motivo: 'bloqueado' };
    if (!r.ok) { defineAtiva(antes); ctx.save?.retoma(); return undefined; }
    try { sessionStorage.setItem(JA, '1'); } catch { /* bloqueado: volta pelo menu */ }
    location.reload();
    return new Promise(() => {}); // fica escuro até a página trocar
  });
  return r;
}
function criaSaves() {
  return {
    ativa: VAGA,
    lista: () => Object.keys(VAGAS).map((vaga) => ({ vaga, nome: VAGAS[vaga].nome, ativa: vaga === VAGA, resumo: resumo(vaga) })),
    /** Continua (ou começa) esta ilha. */
    joga: (vaga) => (vaga === VAGA ? play() : trocaIlha(vaga, () => ({ ok: true }))),
    /** Começa do zero só esta ilha (quem chama confirma antes). */
    nova: (vaga) => (vaga === VAGA ? newGame() : trocaIlha(vaga, () => { clearSave(undefined, vaga); return { ok: true }; })),
    /** Guarda em arquivo: 'guardou' | 'fechou' | 'erro' | 'vazia'. */
    async guarda(vaga = VAGA) {
      if (vaga === VAGA) ctx.save?.saveNow();
      const p = empacota(vaga);
      return p ? entrega(p.nome, p.texto) : 'vazia';
    },
    escolhe, confere, // escolhe() → texto; confere(texto) → pacote, sem mudar nada
    /** Põe no jogo um pacote já conferido, na ilha a que ele pertence. */
    traz: ({ vaga, state }) => trocaIlha(vaga, () => grava(vaga, state)),
  };
}

function takeFlag() {
  try {
    const v = sessionStorage.getItem(JA);
    sessionStorage.removeItem(JA);
    return v === '1';
  } catch { return false; }
}

/** Lugar livre ao lado da plaquinha do modo edição (de preferência na frente dela); sem placa, o ponto inicial. */
function pertoDaPlaca() {
  const { world } = ctx, o = world.objects.find((a) => a.type === 'placa_ilha');
  if (o) {
    const [dx, dz] = frontOf(o), base = world.h(o.cx, o.cz);
    const livre = ([x, z]) => world.h(x, z) > 0 && !world.blocked(x, z) && Math.abs(world.h(x, z) - base) <= 1;
    const lados = [[dx, dz], [dz, dx], [-dz, -dx], [-dx, -dz], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => [o.cx + a, o.cz + b]);
    const c = lados.find(livre);
    if (c) return { x: cellX(c[0]), z: cellZ(c[1]) };
  }
  const c = world.blocked(world.spawn.cx, world.spawn.cz) || !world.h(world.spawn.cx, world.spawn.cz) ? world.house.door : world.spawn;
  return { x: cellX(c.cx), z: cellZ(c.cz) };
}

/** Construção de onde a sala atual sai (null se não houver). */
const predio = () => ctx.world.building(ctx.interior.id);
/** Posição guardada no save: sempre do lado de fora, em chão livre (a ilha pode ter mudado no modo edição). */
function savedPos() {
  if (ctx.mode === 'fora') return ctx.editor.ativo ? pertoDaPlaca() : { x: ctx.player.pos.x, z: ctx.player.pos.z };
  const { cx, cz } = predio()?.door ?? ctx.world.spawn;
  return { x: cellX(cx), z: cellZ(cz) };
}
/** Põe o jogador na calçada da sala de onde saiu, de costas para a porta, com a câmera do lado que vê a fachada. */
function sai() {
  const p = savedPos(), b = predio(), rot = b ? yawOf(b.obj) : 0;
  const torto = Math.abs(Math.atan2(Math.sin(rot - ctx.cam.yawFora), Math.cos(rot - ctx.cam.yawFora)));
  if (torto > 1.6) ctx.cam.setYaw(rot, true); // só vira se a construção fosse ficar na frente
  setMode('fora', p.x, p.z, rot);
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
  const inside = mode === 'dentro', antes = ctx.mode === 'dentro' ? ctx.interior : null;
  ctx.mode = mode;
  curveUniform.value = inside && !ctx.interior.aberto ? 0 : CURVE; // o deserto também é curvo
  (inside ? ctx.interior.scene : ctx.scene).add(ctx.player.group);
  if (antes?.aberto && !inside) ctx.combate.sai();
  if (inside && ctx.interior.aberto) { ctx.interior.entra(); ctx.combate.entra(); }
  ctx.player.teleport(x, z, rot);
  ctx.cam.snap();
}

const enterHouse = () => enter(ctx.home);
/** Loja, prefeitura ou portal: `type` é o tipo do prédio. */
const enterRoom = (type) => enter(type === ctx.deserto.id ? ctx.deserto : ctx.rooms.get(type));

async function enter(room) {
  if (ctx.mode === 'dentro' || ctx.switching || !room) return;
  const home = room === ctx.home; // só a porta da casa tem animação
  if (home) ctx.props.openDoor(true);
  ctx.audio.play(room.aberto ? 'portal' : 'door');
  await transition(() => {
    const s = room.spawn;
    ctx.interior = room;
    if (room.aberto) ctx.cam.setYaw(0, true); // chega olhando para a trilha
    setMode('dentro', s.x, s.z, s.rot);
    if (home) ctx.props.openDoor(false);
    ctx.events.emit('enter', { onde: room.id });
  });
}

/** desmaio: ficou sem corações no deserto e acorda na frente do portal. */
async function leaveHouse({ desmaio = false } = {}) {
  if (ctx.mode !== 'dentro' || ctx.switching) return;
  const home = ctx.interior === ctx.home, { id, aberto } = ctx.interior;
  if (!desmaio) ctx.audio.play(aberto ? 'portal' : 'door');
  await transition(() => {
    if (home) ctx.props.openDoor(true);
    sai();
    ctx.events.emit('exit', { onde: id });
  });
  if (home) ctx.props.openDoor(false);
  if (desmaio) ctx.ui.toast('Que sono! Você acordou na vila, com tudo o que tinha.');
}

/** Botão "Voltar para casa": tira o jogador de qualquer aperto. */
async function goHome() {
  if (ctx.ui.isOpen || ctx.switching || ctx.editor.ativo) return;
  if (ctx.player.rig.playing === 'sleep') return; // já vai acordar sozinho
  const inside = ctx.mode === 'dentro';
  if (inside && ctx.interior === ctx.home) { await leaveHouse(); return; }
  await transition(() => {
    const { spawn, house } = ctx.world, { door } = house, rot = yawOf(house);
    // O ponto inicial só serve se ainda estiver ligado à porta; a frente da porta não pode ser cavada. Sem casa (história), a porta é a da prefeitura.
    const c = house.existe && ctx.world.path(door.cx, door.cz, spawn.cx, spawn.cz) ? spawn : door;
    ctx.cam.setYaw(rot, true);
    setMode('fora', cellX(c.cx), cellZ(c.cz), rot);
    if (inside) ctx.events.emit('exit'); // estava numa loja
  });
}

// ---------- teclado, mouse e toque ----------
const keys = new Set();
const mouse = new Set();             // botões apertados sobre o jogo: valem só no deserto
const DEFENDE = ['KeyF', 'KeyK'];
const noDeserto = () => running && stage === 'jogo' && ctx.combate.armado;
const giro = new Set();              // Q e E apertados para girar a câmera
/** Há janela na frente? A tela do personagem cuida das próprias teclas. */
const janela = () => ctx.ui.isOpen || ctx.criador.aberto;
/** A câmera pode girar agora? (lá fora ou no deserto, sem janela na frente) */
const podeGirar = () => running && stage === 'jogo' && !janela() && (ctx.mode === 'fora' || ctx.interior.aberto);
/** E também é "interagir": só gira quando não há nada por perto para usar. */
const temAlvo = () => !$('dica').hidden || ctx.fishing.active;
const defesa = () => ctx.combate?.defender(noDeserto() && (mouse.has(2) || DEFENDE.some((k) => keys.has(k))));

function bindInput() {
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // atalhos do navegador
    ctx.audio.unlock();
    if (running && stage === 'menu') { menu.key(e); return; }
    if (MOVE[e.code]) keys.add(e.code); // vale mesmo apertada com a tela escurecendo; readInput ignora com UI aberta
    if (!running || stage !== 'jogo' || ctx.criador.aberto) return;
    if (ctx.editor.ativo) { keyEdicao(e); return; }
    if (GIRA[e.code] && podeGirar() && (e.code === 'KeyQ' || (!e.repeat && !temAlvo()))) { giro.add(e.code); return; } // R troca de ferramenta
    if (ctx.ui.key(e)) return;
    if (MOVE[e.code] || e.code === 'Space') e.preventDefault(); // não rola a página
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'Enter') ctx.interact.act();
    else if (e.code === 'Space') ctx.interact.useTool();
    else if (DEFENDE.includes(e.code)) defesa();
  });
  $('tela').addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || !noDeserto() || ctx.ui.isOpen) return;
    mouse.add(e.button);
    if (e.button === 0) ctx.interact.useTool();
    else if (e.button === 2) defesa();
  });
  window.addEventListener('pointerup', (e) => { if (mouse.delete(e.button) && e.button === 2) defesa(); });
  $('tela').addEventListener('contextmenu', (e) => e.preventDefault());
  bindGiro();
  bindDedos();
  window.addEventListener('keyup', (e) => { giro.delete(e.code); if (keys.delete(e.code) && DEFENDE.includes(e.code)) defesa(); });
  const release = () => { keys.clear(); giro.clear(); mouse.clear(); ctx.combate?.defender(false); ctx.ui.releaseTouch(); };
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  // O som só pode ligar depois de um gesto (em alguns celulares, só ao soltar o dedo).
  window.addEventListener('pointerdown', () => ctx.audio.unlock());
  window.addEventListener('pointerup', () => ctx.audio.unlock());
  $('tela').addEventListener('wheel', (e) => {
    e.preventDefault();
    if (stage !== 'jogo') return;
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    aproxima(clamp(d / 100, -1, 1), e.clientX, e.clientY);
  }, { passive: false });
}

/** Zoom da roda ou das teclas, na vista em que se está. Positivo afasta. */
function aproxima(d, x, y) {
  if (ctx.editor.ativo) ctx.cam.zoomEdicao(1.12 ** d, x, y);
  else ctx.cam.zoom(d);
}

/** Teclas no modo edição: Q e E giram, setas e WASD andam pela ilha, + e - aproximam; o resto é do editor. */
function keyEdicao(e) {
  if (GIRA[e.code]) giro.add(e.code);
  else if (e.code === 'Equal' || e.code === 'NumpadAdd') aproxima(-1);
  else if (e.code === 'Minus' || e.code === 'NumpadSubtract') aproxima(1);
  else ctx.editor.key?.(e);
  if (MOVE[e.code] || e.code === 'Tab') e.preventDefault();
}

/** Girar com o botão direito do mouse (no deserto ele é o escudo). */
function bindGiro() {
  let id = null, x = 0;
  $('tela').addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 2 || noDeserto() || !podeGirar()) return;
    id = e.pointerId;
    x = e.clientX;
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    if (!(e.buttons & 2) || !podeGirar()) { id = null; return; }
    ctx.cam.gira((x - e.clientX) * porPx());
    x = e.clientX;
  });
  window.addEventListener('pointerup', (e) => { if (e.pointerId === id && e.button === 2) id = null; });
}

/**
 * Dedos na tela livre: um arrasta e gira a câmera (no modo edição, um dedo é do editor); dois dão zoom, giram ao torcer e,
 * na edição, também arrastam a ilha. O direcional e os botões ficam por cima da tela e nunca chegam aqui.
 */
function bindDedos() {
  const pts = new Map(), canvas = $('tela');
  let gap = 0, rumo = 0, meio = [0, 0], torceu = 0, andou = 0;
  const dois = () => {
    const [a, b] = [...pts.values()];
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), g: Math.atan2(b[1] - a[1], b[0] - a[0]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    andou = 0;
    if (pts.size !== 2) return;
    ({ d: gap, g: rumo, m: meio } = dois());
    torceu = 0;
  });
  window.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p[0];
    p[0] = e.clientX;
    p[1] = e.clientY;
    if (stage !== 'jogo') return;
    const edita = ctx.editor.ativo;
    if (pts.size === 1) {
      if (edita || !podeGirar()) return;
      andou += dx;
      if (Math.abs(andou) > FOLGA) ctx.cam.gira(-dx * porPx());
      return;
    }
    if (pts.size !== 2 || ctx.ui.isOpen) return;
    const { d, g, m } = dois(), vira = Math.atan2(Math.sin(g - rumo), Math.cos(g - rumo));
    if (edita) {
      ctx.cam.zoomEdicao(clamp(gap / d, 0.8, 1.25), ...m);
      ctx.cam.arrastaEdicao(m[0] - meio[0], m[1] - meio[1]);
    } else ctx.cam.zoom(clamp((gap - d) / 40, -1, 1));
    torceu += vira;
    if (Math.abs(torceu) > 0.14 && podeGirar()) ctx.cam.gira(vira); // a cena acompanha os dedos
    gap = d;
    rumo = g;
    meio = m;
  });
  for (const n of ['pointerup', 'pointercancel']) {
    window.addEventListener(n, (e) => { if (pts.delete(e.pointerId)) andou = -Infinity; }); // o dedo que sobra da pinça não gira
  }
}

function readInput() {
  const { input, touch } = ctx;
  let x = 0, z = 0;
  input.run = input.use = false;
  if (stage === 'jogo' && !janela()) {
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
    input.use = keys.has('Space') || mouse.has(0) || touch.use;
  }
  // cima na tela = para longe da câmera, em qualquer giro
  const yaw = ctx.cam.yaw, s = Math.sin(yaw), c = Math.cos(yaw);
  input.x = x * c + z * s;
  input.z = z * c - x * s;
}
/** Q e E seguradas giram a câmera sem parar. */
function giraTeclas(dt) {
  if (!giro.size || !podeGirar()) return;
  let g = 0;
  for (const k of giro) g += GIRA[k];
  ctx.cam.gira(g * GIRA_VEL * dt);
}

// ---------- laço ----------
function tick(dt) {
  if (stage !== 'jogo') { tickMenu(dt); return; }
  if (ctx.editor.ativo !== editando) trocaEdicao();
  if (editando || (ctx.cam.emEdicao > 0 && ctx.mode === 'fora')) { tickEdicao(dt); return; }
  if (graphics.sombra !== null) desceu(); // a câmera cortou direto para o jogador, sem a viagem de volta
  giraTeclas(dt);
  readInput();
  ctx.tempo.update(dt);
  const aberto = ctx.mode === 'dentro' && ctx.interior.aberto;
  const jogo = aberto ? ctx.combate.tempo(dt) : dt; // no deserto, um golpe certeiro congela tudo por um instante
  ctx.player.update(jogo);
  ctx.npcs.update(dt);          // sabe quando o jogador está dentro de casa
  if (ctx.mode === 'fora') {
    ctx.critters.update(dt);
    ctx.fazenda.update(dt);
    ctx.terrain.update(dt);
    ctx.props.update(dt);
    ctx.pontes.update(dt);
    ctx.clima.update(dt);
    ctx.grass.update(dt);
  } else {
    ctx.interior.update(jogo); // depois do jogador: segura a pose no sofá e na cama
    if (aberto) ctx.combate.update(jogo);
  }
  ctx.bag.update(dt);
  ctx.fishing.update(dt);
  ctx.systems.update(dt);
  ctx.historia.update(dt);
  ctx.barco.update(dt);
  ctx.abertura.update(dt);
  ctx.interact.update(dt);
  ctx.sky.update(dt);
  ctx.cam.update(dt);
  ctx.audio.update(dt);
  ctx.ui.update(dt);
}

// ---------- modo edição ----------
let editando = false, parados = []; // [objeto, estava visível]
let sombraNova = 0, sombraEm = 0; // s em que a sombra guardada da ilha ainda é refeita (algo mudou); s até a próxima vez
const mudou = () => { sombraNova = 0.8; };
/** Entra ou sai da edição: gente e bichos somem da cena e a câmera sobe (ou volta). */
function trocaEdicao() {
  editando = ctx.editor.ativo;
  keys.clear();
  giro.clear();
  ctx.ui.releaseTouch();
  ctx.cam.edicao(editando);
  if (editando) {
    mudou();
    sombraDaIlha(true); // antes do céu, que também abre o quadro: guarda o normal
    if (parados.length) return; // voltou a editar antes de a câmera descer
    const todos = new Set([...moradores, ctx.player.group, ...ctx.npcs.list.map((n) => n.group)]);
    parados = [...todos].filter((o) => o.parent === ctx.scene).map((o) => [o, o.visible]);
    for (const [o] of parados) o.visible = false;
  }
}
function voltaGente() {
  for (const [o, v] of parados) o.visible = v;
  parados = [];
}
/** Relógio, jogador, vizinhos, bichos, fazenda e pesca parados: só o cenário e o editor andam. */
function tickEdicao(dt) {
  const { cam, input } = ctx;
  input.x = input.z = 0;
  input.run = input.use = false;
  if (editando) {
    giraTeclas(dt);
    let x = 0, z = 0;
    for (const code in MOVE) if (keys.has(code)) { x += MOVE[code][0]; z += MOVE[code][1]; }
    const v = 14 * dt * Math.max(0.5, cam.solta ? ctx.camera.position.y / 30 : 1); // de longe anda mais depressa
    if (x || z) cam.panEdicao(Math.sign(x) * v, Math.sign(z) * v);
  }
  cenario(dt);
  ctx.editor.update(dt);
  ctx.audio.update(dt);
  ctx.ui.update(dt);
  if (!editando && cam.emEdicao < 0.35 && parados.length) voltaGente(); // já dá para ver quem está embaixo
}
/** Fim da vista do alto: devolve gente, sombra e gramado. */
function desceu() {
  if (parados.length) voltaGente();
  sombraDaIlha(false);
  graphics.sombra = null;
  ctx.grass.group.visible = true;
}
/** O que se vê da ilha com a câmera solta do jogador (menu e edição): céu, sombra e corte seguem o ponto olhado. */
function cenario(dt) {
  const at = ctx.cam.solta;
  if (at) from(at.x, at.y, at.z, () => ctx.sky.update(dt));
  else ctx.sky.update(dt);
  ctx.cam.update(dt); // depois do céu: na vista de edição, quem afasta a névoa é a câmera
  const alto = ctx.cam.emEdicao;
  ctx.terrain.update(dt);
  ctx.props.update(dt);
  ctx.pontes.update(dt);
  ctx.clima.update(dt);
  if (editando || alto < 0.3) ctx.grass.update(dt); // editando, ele só se esconde; na descida, os tufos voltam perto do chão
  if (alto > 0) {
    ctx.grass.group.visible = !editando && alto < 0.3;
    sombraDaIlha(true);
    sombraNova = Math.max(0, sombraNova - dt);
    sombraEm -= dt;
    graphics.sombra = sombraNova > 0 ? sombraEm <= 0 : false; // umas 8 vezes por segundo: pintar o chão não pesa a cada quadro
    if (graphics.sombra) sombraEm = 0.12;
  } else if (graphics.sombra !== null) desceu();
}

/** Do alto, a sombra cobre a ilha inteira (sky.js só cobre 20 m em volta do ponto olhado). */
let sol = null, caixa = null; // luz com sombra e o quadro normal dela
const dirSol = new THREE.Vector3();
function sombraDaIlha(on) {
  sol ??= ctx.scene.children.find((o) => o.isDirectionalLight && o.castShadow) ?? null;
  if (!sol || (!on && !caixa)) return;
  const c = sol.shadow.camera, { left, right, top, bottom, near, far } = c;
  if (!on) {
    Object.assign(c, caixa);
    caixa = null;
    c.updateProjectionMatrix();
    return;
  }
  if (!caixa) { caixa = { left, right, top, bottom, near, far }; mudou(); }
  const r = 36;
  dirSol.copy(sol.position).sub(sol.target.position).normalize();
  sol.target.position.set(0, 0, 0);
  sol.position.copy(dirSol).multiplyScalar(70);
  if (c.right === r) return;
  Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 120 });
  c.updateProjectionMatrix();
}

/** Menu e chegada: a ilha vive, mas o relógio e o jogador ficam parados (systems e interact não rodam). */
function tickMenu(dt) {
  readInput(); // zera a direção
  ctx.player.update(dt);
  ctx.npcs.update(dt);
  ctx.critters.update(dt);
  ctx.fazenda.update(dt);
  cenario(dt);
  ctx.bag.update(dt);
  ctx.fishing.update(dt);
  ctx.audio.update(dt);
  ctx.ui.update(dt); // o véu das transições mora aqui
}

/** Roda `fn` como se o jogador estivesse em outro ponto. */
function from(x, y, z, fn) {
  const { pos } = ctx.player, px = pos.x, py = pos.y, pz = pos.z;
  pos.set(x, y, z);
  try { fn(); } finally { pos.set(px, py, pz); }
}

const render = () => { desenhou = true; graphics.render(ctx.mode === 'dentro' ? ctx.interior.scene : ctx.scene); };

let last = 0;
function loop(now) {
  if (!running) return;
  requestAnimationFrame(loop); // com a aba oculta o navegador não chama: o jogo pausa sozinho
  const real = (now - last) / 1000;
  last = now;
  if (manual || real <= 0) return;
  try {
    tick(Math.min(MAX_DT, real));
    if (ctx.criador.aberto) return; // a tela do personagem cobre tudo e tem desenho próprio
    render();
    if (aPreparar.length) preparaSala();
    if (!TEST) graphics.ease(real);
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
