// Interação: E age no alvo mais próximo (gente, porta, objetos, móveis);
// Espaço usa a ferramenta na célula à frente, marcada com um contorno.
import { Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { cellX, cellZ, WATER_Y } from './core.js';
import { curve } from './material.js';
import { ITEMS } from './data/items.js';
import { getDialogue } from './data/dialogues.js';

const NPC_REACH = 1.7;     // m
const DOOR_REACH = 1.15;
const OBJ_REACH = 1.6;
const SEAT_Y = 0.33;       // altura do assento do banco (ver blender/objetos.py)
const FIRST_TALK = 3;      // amizade da primeira conversa do dia
const SHAKE = 0.2;         // s de tremida do contorno quando não pode
const GRASS = 0;

const COLOR_OK = '#fff6d8', COLOR_NO = '#e2503f';

const isFlower = (o) => o.type.startsWith('flower_');
const isPlant = (o) => o.type === 'tree' || isFlower(o);
const isDecor = (o) => !!ITEMS[o.type]?.coloca;

export function createInteract(ctx) {
  const { world, state, player, ui } = ctx;
  let target = null;       // { label, run }
  let talking = false;
  let seatFrom = null;     // lugar para onde volta ao levantar do banco
  let lastPath = '';       // segurar Espaço não troca o piso da mesma célula sem parar
  let shakeT = 0;

  const outline = makeOutline();
  ctx.scene.add(outline);

  const seated = () => player.rig.playing === 'sit';
  const occupied = () => [player.cell(), ...ctx.npcs.cells()];

  /** Está no meio de algo que não pode ser interrompido? */
  function blocked() {
    if (talking || ui.isOpen || player.busy || ctx.switching) return true;
    if (!player.locked) return false;
    return !(ctx.mode === 'dentro' && seated()); // no sofá, E serve para levantar
  }

  function fail(reason) {
    ui.toast(reason);
    ctx.audio.play('error');
    shakeT = SHAKE;
  }

  // ---------- alvo do E ----------
  let best = Infinity;
  /** Candidato: vence o mais perto, com vantagem para quem está à frente. */
  function consider(x, z, reach, label, run) {
    const dx = x - player.pos.x, dz = z - player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > reach) return;
    const facing = d < 0.4 ? 1 : (dx * Math.sin(player.rot) + dz * Math.cos(player.rot)) / d;
    if (facing < 0.2) return;
    const score = d - facing * 0.7;
    if (score < best) { best = score; target = { label, run }; }
  }

  function considerObject(o) {
    if (!o || o.type === 'house') return;
    const x = cellX(o.cx), z = cellZ(o.cz);
    if (Math.abs(world.topY(o.cx, o.cz) - player.pos.y) > 0.8) return;
    const add = (label, run) => consider(x, z, OBJ_REACH, label, run);
    if (o.type === 'tree') { if (o.stage === 2) add('Sacudir', () => shakeTree(o)); }
    else if (isFlower(o)) { if (o.stage !== 0) add('Colher', () => collect(o)); }
    else if (o.type === 'shell') add('Pegar concha', () => collect(o));
    else if (o.type === 'fence') add('Guardar cerca', () => collect(o));
    else if (o.type === 'bench') add('Sentar', () => sitOn(o));
    else if (o.type === 'sellbox') add('Abrir a lojinha', () => ctx.shop.open());
    else if (o.type === 'mailbox') add('Ver objetivos', () => ui.goals());
  }

  function findTarget() {
    target = null;
    best = Infinity;
    if (ctx.mode === 'dentro') { findInside(); return; }
    if (seated()) { target = { label: 'Levantar', run: standUp }; return; }

    for (const n of ctx.npcs.list) consider(n.pos.x, n.pos.z, NPC_REACH, `Conversar com ${n.data.nome}`, () => talkTo(n));
    const { door } = world.house;
    consider(cellX(door.cx), cellZ(door.cz) - 0.5, DOOR_REACH, 'Entrar', () => ctx.enterHouse());
    const [cx, cz] = player.cell();
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) considerObject(world.objectAt(x, z));
  }

  /** Dentro de casa não exige estar de frente: os pontos já são pequenos. */
  function findInside() {
    const { x, z } = player.pos;
    const near = (p) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > p.r || d >= best) return false;
      best = d;
      return true;
    };
    for (const it of ctx.interior.interactables) if (near(it)) target = { label: it.label, run: () => it.run() };
    if (!seated() && near(ctx.interior.exit)) target = { label: 'Sair', run: () => ctx.leaveHouse() };
  }

  // ---------- ações do E ----------
  function shakeTree(o) {
    player.lookAt(cellX(o.cx), cellZ(o.cz));
    return player.act('shake', {
      onHit() {
        const tree = world.find(o.id);
        if (!tree) return;
        ctx.props.shake(tree.id);
        ctx.systems.shakeTree(tree);
      },
    });
  }

  function collect(o) {
    player.lookAt(cellX(o.cx), cellZ(o.cz));
    return player.act('pickup', { onHit() { if (world.find(o.id)) ctx.systems.collect(o); } });
  }

  // Mover também levanta: aí quem tira o jogador de cima do banco é player.js.
  function sitOn(o) {
    seatFrom = { x: player.pos.x, z: player.pos.z };
    player.teleport(cellX(o.cx), cellZ(o.cz), o.rot * Math.PI / 2);
    player.pos.y += SEAT_Y;
    return player.act('sit');
  }
  function standUp() {
    player.teleport(seatFrom?.x ?? player.pos.x, seatFrom?.z ?? player.pos.z, player.rot);
    seatFrom = null;
  }

  async function talkTo(npc) {
    if (talking) return;
    talking = true;
    player.locked = true;
    ui.prompt(null);
    try {
      ctx.npcs.startTalk(npc);
      player.lookAt(npc.pos.x, npc.pos.z);
      ctx.cam.focus((player.pos.x + npc.pos.x) / 2, (player.pos.y + npc.pos.y) / 2 + 0.7, (player.pos.z + npc.pos.z) / 2);

      // Valores de ANTES desta conversa.
      const last = state.talkedDay[npc.id];
      const day = state.day; // a conversa pode atravessar a meia-noite
      const talkedToday = last === day;
      const talk = getDialogue(npc.id, {
        hour: ctx.systems.hour(), night: ctx.systems.isNight(), friendship: state.friendship[npc.id] ?? 0,
        firstEver: last === undefined, talkedToday, day: state.day, stats: state.stats,
        goal: ui.touchGoal(ctx.progress.atual()?.goal),
      });
      const who = { name: npc.data.nome, voz: npc.data.voz };
      const i = await ui.say({ ...who, lines: talk.lines, choices: talk.choices });
      const choice = i === null ? null : talk.choices?.[i];
      if (choice) await ui.say({ ...who, lines: choice.resposta });

      state.talkedDay[npc.id] = day;
      // Só a primeira conversa do dia conta: repetir não enche a barra de amizade.
      if (!talkedToday) ctx.systems.addFriend(npc.id, FIRST_TALK + (choice?.amizade ?? 0));
      ctx.events.emit('talk', { npc });
    } catch (e) {
      console.error(e);
      ui.toast('A conversa travou, mas está tudo bem.');
    } finally {
      player.locked = false;
      talking = false;
      ctx.cam.focus(null);
      ctx.npcs.endTalk(npc);
    }
  }

  // ---------- ferramentas ----------
  const plantAt = ([cx, cz]) => {
    const o = world.objectAt(cx, cz);
    return o && isPlant(o) ? o : null;
  };

  /** O que a ferramenta faria agora: { cx, cz, ok, reason, anim, hit() } ou null. */
  function plan() {
    const tool = state.tool;
    const front = player.frontCell();
    const [cx, cz] = front;

    if (tool === 'raise' || tool === 'lower' || tool === 'path') {
      const { ok, reason } = world.canEdit(tool, cx, cz, occupied());
      return { cx, cz, ok, reason, anim: tool === 'lower' ? 'dig' : 'build', hit: () => world.edit(tool, cx, cz, occupied()) };
    }
    if (tool === 'can') {
      const o = plantAt(front) ?? plantAt(player.cell());
      const reason = !o ? 'Nenhuma planta aqui.' : o.watered ? 'Já está regada.' : '';
      return {
        cx: o?.cx ?? cx, cz: o?.cz ?? cz, ok: !reason, reason, anim: 'water',
        hit() { ctx.systems.water(o); }, // systems já avisa se algo mudou
      };
    }
    if (tool === 'plant') {
      const seed = state.seed;
      let reason = '';
      if (!seed || !(state.inv[seed] > 0)) reason = 'Sem sementes. Compre na lojinha.';
      else if (!world.canPlace(cx, cz)) reason = world.h(cx, cz) === 0 ? 'Na água não dá.' : 'Não cabe aqui.';
      else if (occupied().some((c) => c[0] === cx && c[1] === cz)) reason = 'Tem alguém aí.';
      else if (ITEMS[seed].planta && world.kind(cx, cz) !== GRASS) reason = 'Plantas só crescem na grama.';
      return { cx, cz, ok: !reason, reason, anim: 'plant', hit: () => ctx.systems.plant(seed, cx, cz) };
    }
    // Mão: guarda cerca, banco e poste; arranca planta, arbusto e pedra.
    const o = world.objectAt(cx, cz);
    if (!o) return null;
    if (isDecor(o)) return { cx, cz, ok: true, reason: '', anim: 'pickup', hit() { ctx.systems.collect(o); } };
    if (isPlant(o) || o.type === 'bush' || o.type === 'rock') {
      return { cx, cz, ok: true, reason: '', anim: 'pickup', hit() { ctx.systems.uproot(o); } };
    }
    return null;
  }

  function useTool() {
    if (blocked() || seated()) return;
    if (ctx.mode === 'dentro') { ui.toast('Ferramentas só lá fora.'); return; }
    const p = plan();
    if (!p) { ui.toast('Nada para guardar ou arrancar aqui.'); return; }
    if (!p.ok) { fail(p.reason); return; }
    start(p);
  }

  function start(p) {
    if (state.tool === 'path') lastPath = `${p.cx},${p.cz}`;
    player.act(p.anim, {
      onHit() {
        const r = p.hit(); // reavalia tudo no impacto: alguém pode ter entrado na célula
        if (r && !r.ok) fail(r.reason);
      },
    });
  }

  // ---------- quadro a quadro ----------
  function update(dt) {
    shakeT = Math.max(0, shakeT - dt);
    const busy = blocked();
    if (busy) target = null;
    else findTarget();
    ui.prompt(target?.label ?? null);

    if (!ctx.input.use) lastPath = '';
    const canUse = ctx.mode === 'fora' && !ui.isOpen && !talking && !ctx.switching && !seated();
    if (!canUse) { outline.visible = false; return; }
    if (player.busy && shakeT === 0) return; // durante o golpe o contorno fica onde está
    const p = plan();
    outline.visible = !!p;
    if (!p) return;

    // Segurar Espaço repete, só enquanto der certo (sem encher a tela de avisos).
    if (ctx.input.use && !busy && p.ok && state.tool !== 'hand'
      && !(state.tool === 'path' && lastPath === `${p.cx},${p.cz}`)) start(p);

    const wobble = shakeT > 0 ? Math.sin(shakeT * 70) * 0.06 : 0;
    outline.position.set(cellX(p.cx) + wobble, Math.max(world.topY(p.cx, p.cz), WATER_Y + 0.03) + 0.04, cellZ(p.cz));
    outline.material.color.set(p.ok && shakeT === 0 ? COLOR_OK : COLOR_NO);
  }

  function act() {
    if (blocked()) return;
    findTarget(); // o alvo pode ter mudado desde o último quadro
    target?.run();
  }

  return { update, act, useTool };
}

/** Moldura quadrada deitada no chão, do tamanho da célula. */
function makeOutline() {
  const geo = new RingGeometry(0.58, 0.68, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
  const mat = curve(new MeshBasicMaterial({ color: COLOR_OK, transparent: true, opacity: 0.9, depthWrite: false }));
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  return mesh;
}
