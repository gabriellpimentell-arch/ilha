// Interação: Agir (E) usa o alvo mais próximo (gente, portas, objetos, móveis);
// Usar (Espaço) usa a ferramenta ou o item na mão, na célula à frente, marcada com um contorno.
import { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { ARADA, cellX, cellZ, pick, toCell, WATER_Y } from './core.js';
import { curve } from './material.js';
import { GIRAM, ITEMS } from './data/items.js';
import { frontOf, isBuilding } from './data/buildings.js';
import { canShake, isCrop, plantName } from './systems.js';
import { getDialogue } from './data/dialogues.js';

const NPC_REACH = 1.7;     // m
const PET_REACH = 3;      // até o meio do bicho: quem diz se ele está perto é fazenda.js (a vaca é comprida)
const DOOR_REACH = 1.15;
const OBJ_REACH = 1.6;
const SEAT_Y = 0.33;       // altura do assento do banco (ver blender/objetos.py)
const FIRST_TALK = 3;      // amizade da primeira conversa do dia
const SHAKE = 0.2;         // s de tremida do contorno quando não pode
const GIFT_REACH = 1.7;    // m até o vizinho que recebe o presente (igual em ui.js)
const NET_FRONT = 0.9, NET_R = 1.1; // centro e raio do golpe da rede
const VISIT_R = 4;         // m: chegou à vila
const REPEATS = ['shovel', 'can', 'hoe']; // segurar Usar repete só estas
const ANIM = { raise: 'build', lower: 'dig', floor: 'build' };
const SHOVEL_LABEL = { raise: 'Subir', lower: 'Abaixar', floor: 'Trocar piso' };
const UPROOT = ['bush', 'rock', 'palm', 'pine'];
const LAST = 0.8;          // m a mais na conta do E: sacudir sem fruta e girar enfeite perdem para gente, bicho, porta e frutas
// Enfeites que o E gira (o banco serve para sentar, a placa da ilha para editar: esses giram só pelo comando Girar).
const TURN = { fence: 'cerca', fence_white: 'cerca', parasol: 'guarda-sol', sign: 'placa', porteira: 'porteira', cocho: 'cocho', feno: 'feno', crate: 'caixote' };

// Saudação de quem oferece algo antes da conversa.
const HELLO = {
  capivara: 'Ora, ora, que honra! Veio mostrar a sua coleção?',
  gato: 'Chegou quem faltava! Vai uma isca fresquinha?',
  coruja: 'Olá. Em que posso ajudar hoje?',
  ovelha: 'Oi, oi... Sente só esse perfume!',
  porco: 'Fruta boa é aqui! Pode escolher, freguesia!',
  urso: 'Oi... Quer um lanchinho?',
};
const THANKS = [
  'Para mim? Que surpresa boa! Muito obrigado mesmo!',
  'Nossa, que carinho! Você acertou em cheio!',
  'Um presente! Meu dia ficou muito melhor!',
];
const MISSES = ['Quase! Chegue mais perto.', 'Escapou! Tente devagarinho.', 'Só vento na rede. Tente de novo!'];

const COLOR_OK = '#fff6d8', COLOR_NO = '#e2503f';

const isFlower = (o) => o.type.startsWith('flower_');
const isPlant = (o) => o.type === 'tree' || isFlower(o);
const isDecor = (o) => !!ITEMS[o.type]?.coloca;

export function createInteract(ctx) {
  const { world, state, player, ui } = ctx;
  let target = null;       // { label, run }
  let talking = false;
  let seatFrom = null;     // lugar para onde volta ao levantar do banco
  let inVila = false;
  let shakeT = 0;
  let rot = 0;             // lado (0..3) do enfeite que está na mão: vale para os próximos também
  let hoeing = null;       // 'till' | 'untill': o que a enxada começou a fazer. Segurar só repete a mesma coisa, senão desfaria o que acabou de arar

  const outline = makeOutline(), ghost = makeGhost(ctx);
  ctx.scene.add(outline, ghost.group);

  const seated = () => player.rig.playing === 'sit';
  const fishing = () => !!ctx.fishing?.active;
  const occupied = () => [player.cell(), ...ctx.npcs.cells(), ...(ctx.fazenda.cells?.() ?? [])];

  /** Está no meio de algo que não pode ser interrompido? */
  function blocked() {
    if (talking || ui.isOpen || player.busy || ctx.switching || fishing() || ctx.editor?.ativo) return true;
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
  /** Candidato: vence o mais perto, com vantagem para quem está à frente. late: metros a mais, para quem só vale na falta de outro. */
  function consider(x, z, reach, label, run, late = 0) {
    const dx = x - player.pos.x, dz = z - player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > reach) return;
    const facing = d < 0.4 ? 1 : (dx * Math.sin(player.rot) + dz * Math.cos(player.rot)) / d;
    if (facing < 0.2) return;
    const score = d - facing * 0.7 + late;
    if (score < best) { best = score; target = { label, run, late }; }
  }

  function considerObject(o) {
    if (!o || isBuilding(o.type)) return;
    const x = cellX(o.cx), z = cellZ(o.cz);
    if (Math.abs(world.topY(o.cx, o.cz) - player.pos.y) > 0.8) return;
    const add = (label, run, late) => consider(x, z, OBJ_REACH, label, run, late);
    if (isFlower(o)) { if (o.stage !== 0) add('Colher', () => collect(o)); } // sacudir a flor é com as mãos livres, em Usar
    else if (canShake(o)) add(`Sacudir ${plantName(o)}`, () => shakePlant(o), o.fruit > 0 ? 0 : LAST);
    else if (o.type === 'shell') add('Pegar concha', () => collect(o));
    else if (TURN[o.type]) add(`Girar ${TURN[o.type]}`, () => turn(o), LAST);
    else if (o.type === 'placa_ilha') add('Editar a ilha', editIsland);
    else if (o.type === 'bench') add('Sentar', () => sitOn(o));
    else if (o.type === 'sellbox') add('Abrir a lojinha', () => ctx.shop.open());
    else if (o.type === 'mailbox') add('Ver objetivos', () => ui.goals());
  }

  function findTarget() {
    target = null;
    best = Infinity;
    if (ctx.mode === 'dentro') { findInside(); return; }
    if (seated()) { target = { label: 'Levantar', run: standUp }; return; }

    for (const n of ctx.npcs.list) if (!n.sala) consider(n.pos.x, n.pos.z, NPC_REACH, `Conversar com ${n.data.nome}`, () => talkTo(n));
    for (const b of world.buildings) considerBuilding(b);
    const [cx, cz] = player.cell();
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) considerObject(world.objectAt(x, z));
    considerFarm();
    if ((!target || target.late) && state.tool === 'rod' && waterAhead()) target = { label: 'Pescar', run: () => ctx.fishing.use() };
  }

  /** Bicho da fazendinha ao alcance (fazenda.js). Aceita posição em `pos` ou no próprio bicho. */
  function considerFarm() {
    const farm = ctx.fazenda, pet = farm?.perto?.(player.pos.x, player.pos.z);
    if (!pet || !farm.carinho) return;
    const at = pet.pos ?? pet;
    consider(at.x, at.z, PET_REACH, 'Fazer carinho', () => {
      player.lookAt(at.x, at.z);
      return player.act('pickup', { onHit() { farm.carinho(pet); } });
    });
  }

  /** Tem água a até 3 células na direção do olhar? */
  function waterAhead() {
    for (let d = 1; d <= 3; d++) {
      if (world.h(toCell(player.pos.x + Math.sin(player.rot) * d), toCell(player.pos.z + Math.cos(player.rot) * d)) === 0) return true;
    }
    return false;
  }

  function considerBuilding({ obj, def, door }) {
    if (!def.acao || !door) return;
    const { type } = obj, [fx, fz] = frontOf(obj);
    const x = cellX(door.cx) - fx * 0.5, z = cellZ(door.cz) - fz * 0.5; // a soleira, entre a calçada e a parede
    const add = (label, run) => consider(x, z, DOOR_REACH, label, () => { player.lookAt(x - fx, z - fz); return run(); });
    if (def.acao === 'casa') add('Entrar', () => ctx.enterHouse());
    else if (def.acao === 'portal') add('Atravessar o portal', () => ctx.enterRoom(type));
    else if (ctx.rooms.has(type)) add(`${def.nome}: entrar`, () => ctx.enterRoom(type));
    else if (def.acao === 'loja') { // barraca: o vendedor atende do outro lado do balcão
      const quem = ctx.npcs.atendente(type);
      if (quem) add(`Conversar com ${quem.data.nome}`, () => talkTo(quem));
      else add(`${def.nome}: ver a loja`, () => ctx.shop.open(def.loja));
    }
    else if (def.acao === 'bater') {
      add('Bater na porta', () => {
        ctx.audio.play('step_madeira', { pitch: 1.4 });
        ui.toast('Toc, toc! Ninguém atendeu. Deve estar passeando.');
      });
    }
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
    const npc = ctx.npcs.nearest(x, z, NPC_REACH);
    if (npc) { best = Math.hypot(npc.pos.x - x, npc.pos.z - z) - 0.5; target = { label: `Conversar com ${npc.data.nome}`, run: () => talkTo(npc) }; }
    for (const it of ctx.interior.interactables) if (near(it)) target = { label: it.label, run: () => it.run() };
    if (!seated() && near(ctx.interior.exit)) target = { label: ctx.interior.exit.label ?? 'Sair', run: () => ctx.leaveHouse() };
  }

  // ---------- ações do E ----------
  function shakePlant(o) {
    player.lookAt(cellX(o.cx), cellZ(o.cz));
    return player.act('shake', {
      onHit() {
        const plant = world.find(o.id);
        if (!plant) return;
        ctx.props.shake(plant.id);
        ctx.systems.shake(plant);
      },
    });
  }

  /** Dá um quarto de volta no enfeite do chão. */
  function turn(o) {
    if (!ctx.systems.girar(o)) return false;
    ctx.audio.play('girar');
    return true;
  }

  /** A plaquinha: some com o contorno e abre o modo edição. */
  function editIsland() {
    target = null;
    ui.prompt(null);
    outline.visible = false;
    ghost.hide();
    ctx.events.emit('visit', { ponto: 'placa' });
    return ctx.editor?.entra();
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

  /** De costas para a câmera (que gira) o jogador taparia o vizinho: dá um passinho e fica ao lado dele. */
  let aside = null; // { x0, z0, sx, sz, fx, fz, k, done }: passinho em curso, no tempo do jogo (s = parte de lado, f = parte para a câmera)
  async function stepAside(npc) {
    if (npc.sala) return; // tem um balcão no meio
    const { pos } = player, cam = ctx.camera.position;
    let ux = cam.x - npc.pos.x, uz = cam.z - npc.pos.z; // u: rumo da câmera; (uz, -ux): direita da tela
    const len = Math.hypot(ux, uz) || 1;
    ux /= len; uz /= len;
    const split = (x, z) => [x * uz - z * ux, x * ux + z * uz]; // [de lado, para a câmera]
    const [lado, frente] = split(pos.x - npc.pos.x, pos.z - npc.pos.z);
    if (Math.abs(lado) > Math.abs(frente) * 1.2) return;
    const own = player.cell(), near = lado < 0 ? -1 : 1;
    const free = (x, z) => {
      const c = [toCell(x), toCell(z)];
      return world.path(...own, ...c, 60) && world.topY(...c) === world.topY(...own)
        && !ctx.npcs.list.some((n) => n !== npc && !n.sala && Math.hypot(n.pos.x - x, n.pos.z - z) < 0.6);
    };
    for (const side of [near, -near]) {
      const x = npc.pos.x + uz * side * 0.95 + ux * 0.3, z = npc.pos.z - ux * side * 0.95 + uz * 0.3;
      if (!free(x, z) || !free(x + uz * side * 0.28, z - ux * side * 0.28)) continue;
      const [s, f] = split(x - pos.x, z - pos.z);
      await new Promise((done) => { aside = { x0: pos.x, z0: pos.z, sx: uz * s, sz: -ux * s, fx: ux * f, fz: uz * f, k: 0, done }; });
      return;
    }
  }

  async function talkTo(npc) {
    if (talking) return;
    talking = true;
    player.locked = true;
    ui.prompt(null);
    let after = null; // janela que abre só depois de soltar o jogador
    try {
      ctx.npcs.startTalk(npc);
      await stepAside(npc);
      player.lookAt(npc.pos.x, npc.pos.z);
      ctx.cam.focus((player.pos.x + npc.pos.x) / 2, (player.pos.y + npc.pos.y) / 2 + 0.7, (player.pos.z + npc.pos.z) / 2);

      const who = { name: npc.data.nome, voz: npc.data.voz };

      // Lojista e prefeito perguntam antes o que você quer.
      const { loja } = npc.data;
      const mayor = npc.id === 'capivara';
      if (loja || mayor) {
        const i = await ui.say({
          ...who, lines: [HELLO[npc.id] ?? 'Olá! Como posso ajudar?'],
          choices: [{ texto: mayor ? 'Ver coleção' : 'Ver a loja' }, { texto: 'Conversar' }, ...(mayor ? [{ texto: 'Melhorar a vila' }] : [])],
        });
        if (i === null) return;
        if (i !== 1) {
          after = () => (i === 2 ? ui.melhorias() : mayor ? ui.collection() : ctx.shop.open(loja));
          ctx.events.emit('talk', { npc });
          return;
        }
      }

      // Valores de ANTES desta conversa.
      const last = state.talkedDay[npc.id];
      const day = state.day; // a conversa pode atravessar a meia-noite
      const talkedToday = last === day;
      const talk = getDialogue(npc.id, {
        hour: ctx.systems.hour(), night: ctx.systems.isNight(), friendship: state.friendship[npc.id] ?? 0,
        firstEver: last === undefined, talkedToday, day: state.day, stats: state.stats,
        goal: ui.touchGoal(ctx.progress.atual()?.goal),
      });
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
      after?.();
    }
  }

  // ---------- usar itens da mochila ----------
  const giftKey = (npc) => `presente:${npc.id}`;
  const npcNear = () => ctx.npcs.nearest(player.pos.x, player.pos.z, GIFT_REACH);

  /** Vizinho que receberia este item agora, ou null (1 presente por vizinho por dia). */
  function giftFor(id) {
    if (!ITEMS[id]?.amizade || !(state.inv[id] > 0)) return null;
    const npc = npcNear();
    return npc && state.talkedDay[giftKey(npc)] !== state.day ? npc : null;
  }

  /** Clique no inventário (quem chama mostra o motivo se não der): presente, comer, remédio, segurar semente/enfeite ou soltar bicho. */
  function useItem(id) {
    const no = (reason) => {
      ctx.audio.play('error');
      return { ok: false, reason };
    };
    const item = ITEMS[id];
    if (!item) return no('Isso não dá para usar.');
    if (talking || ctx.switching || player.busy) return no('Um instante...');
    if (fishing()) ctx.fishing.cancel();

    const npc = giftFor(id);
    if (npc) return give(npc, id);
    if (id === 'bouquet' && npcNear()) return no(`${npcNear().data.nome} já ganhou presente hoje.`);

    const r = ctx.systems.useItem(id);
    if (!r.ok) return no(r.reason);
    if (r.hold) ui.toast(`${item.nome} na mão. Escolha um lugar e toque em Usar.`);
    else if (!player.locked && !player.rig.playing) { // sentado ou dormindo, só vale o efeito
      if (item.efeito) player.act('eat');
      else if (id === 'med_adubo') player.act('plant');
    }
    if (item.amizade && npcNear()) ui.toast(`${npcNear().data.nome} já ganhou presente hoje. Este ficou para você!`);
    return r;
  }

  function give(npc, id) {
    if (!ctx.systems.takeItem(id, 1)) return { ok: false, reason: 'Você não tem mais disso.' };
    state.talkedDay[giftKey(npc)] = state.day;
    ctx.systems.addFriend(npc.id, ITEMS[id].amizade);
    ctx.events.emit('gift', { npc, id });
    ctx.save?.mark();
    thank(npc);
    return { ok: true, reason: '', gift: npc.id };
  }

  async function thank(npc) {
    talking = true;
    player.locked = true;
    try {
      ctx.npcs.startTalk(npc);
      player.lookAt(npc.pos.x, npc.pos.z);
      npc.rig?.play?.('happy');
      await new Promise((ok) => setTimeout(ok)); // deixa a mochila fechar antes da fala
      const line = pick(THANKS);
      if (ui.isOpen) ui.toast(`${npc.data.nome}: ${line}`);
      else await ui.say({ name: npc.data.nome, voz: npc.data.voz, lines: [line] });
    } catch (e) {
      console.error(e);
    } finally {
      player.locked = false;
      talking = false;
      ctx.npcs.endTalk(npc);
    }
  }

  // ---------- ferramentas ----------
  const plantAt = ([cx, cz]) => {
    const o = world.objectAt(cx, cz);
    return o && isCrop(o) ? o : null;
  };

  /** Item na mão que dá para plantar ou colocar, ou null. */
  const held = () => (state.tool === 'hand' && state.hold && state.inv[state.hold] > 0 ? state.hold : null);
  /** O que o comando Girar viraria agora: 'mao' (o enfeite que vai para o chão), o objeto à frente, ou null. */
  function turnable() {
    if (ctx.mode === 'dentro' || ctx.combate?.armado || seated()) return null;
    const id = held();
    if (id) return GIRAM.has(id) ? 'mao' : null;
    const o = world.objectAt(...player.frontCell());
    return o && GIRAM.has(o.type) ? o : null;
  }
  /** Comando Girar (tecla R e botão na tela): um quarto de volta no enfeite da mão ou no que está à frente. false = nada para girar. */
  function gira() {
    if (blocked()) return false;
    const what = turnable();
    if (!what) return false;
    if (what !== 'mao') return turn(what);
    rot = (rot + 1) % 4;
    ctx.audio.play('girar');
    return true;
  }

  /** O que Usar faria agora na célula: { cx, cz, ok, reason, anim, label, hit() } ou null (rede, vara ou nada). */
  function plan() {
    const { tool } = state;
    const front = player.frontCell();
    const [cx, cz] = front;

    if (tool === 'shovel') {
      const op = state.shovel, kind = state.floor;
      const { ok, reason } = world.canEdit(op, cx, cz, occupied(), kind);
      return { cx, cz, ok, reason, anim: ANIM[op], hit: () => world.edit(op, cx, cz, occupied(), kind) };
    }
    if (tool === 'hoe') {
      const op = world.kind(cx, cz) === ARADA && world.h(cx, cz) > 0 ? 'untill' : 'till';
      const { ok, reason } = world.canEdit(op, cx, cz, occupied());
      return { cx, cz, ok, reason, op, anim: 'hoe', label: op === 'till' ? 'Arar a terra' : 'Desfazer a terra', hit: () => world.edit(op, cx, cz, occupied()) };
    }
    if (tool === 'can') {
      const o = plantAt(front) ?? plantAt(player.cell());
      const reason = !o ? 'Nenhuma planta aqui.' : o.watered ? 'Já está regada.' : '';
      return {
        cx: o?.cx ?? cx, cz: o?.cz ?? cz, ok: !reason, reason, anim: 'water',
        hit() { ctx.systems.water(o); }, // systems já avisa se algo mudou
      };
    }
    if (tool !== 'hand') return null;
    const id = held();
    if (id) {
      const { ok, reason } = ctx.systems.canPlant(id, cx, cz), side = GIRAM.has(id) ? rot : 0;
      return { cx, cz, ok, reason, anim: 'plant', ghost: ITEMS[id].coloca ? id : null, rot: side, hit: () => ctx.systems.plant(id, cx, cz, side) };
    }
    // Mão vazia: guarda enfeites; sacode flor aberta (colher é o E); arranca planta, arbusto e pedra; muda volta para a mochila.
    const o = world.objectAt(cx, cz);
    if (!o) return null;
    if (isDecor(o)) return { cx, cz, ok: true, reason: '', anim: 'pickup', label: 'Guardar', hit() { ctx.systems.collect(o); } };
    if (isFlower(o) && canShake(o)) return { cx, cz, ok: true, reason: '', anim: 'shake', label: 'Sacudir', hit() { ctx.props.shake(o.id); ctx.systems.shake(o); } };
    if (isPlant(o) || UPROOT.includes(o.type)) {
      return { cx, cz, ok: true, reason: '', anim: 'pickup', label: o.stage === 1 && (o.muda || (isCrop(o) && !isPlant(o))) ? 'Guardar muda' : 'Arrancar', hit() { ctx.systems.uproot(o); } };
    }
    return null;
  }

  /** Golpe da rede: pega o bichinho mais perto do centro do golpe. */
  function swingNet() {
    ctx.audio.play('net');
    return player.act('net', {
      onHit() {
        const x = player.pos.x + Math.sin(player.rot) * NET_FRONT, z = player.pos.z + Math.cos(player.rot) * NET_FRONT;
        const got = ctx.critters.catchAt(x, z, NET_R);
        if (!got) { ui.toast(pick(MISSES)); return; }
        const id = `bicho_${got.model}`;
        if (ctx.systems.addCatch(id)) ctx.bag?.collect(id, 1, got.pos);
      },
    });
  }

  function useTool() {
    if (ctx.combate?.armado) { if (!talking) ctx.combate.atacar(); return; } // no deserto, Usar é bater
    if (fishing()) { if (!ui.isOpen) ctx.fishing.use(); return; }
    if (blocked() || seated()) return;
    if (ctx.mode === 'dentro') { ui.toast(held() ? 'Isso é para colocar lá fora.' : 'Ferramentas só lá fora.'); return; }
    if (state.tool === 'rod') { ctx.fishing.use(); return; }
    if (state.tool === 'net') { swingNet(); return; }
    const p = plan();
    if (!p) { ui.toast('Mãos livres! Escolha uma ferramenta ou um item da mochila.'); return; }
    if (!p.ok) { fail(p.reason); return; }
    start(p);
  }

  function start(p) {
    hoeing = p.op ?? null;
    player.act(p.anim, {
      onHit() {
        const r = p.hit(); // reavalia tudo no impacto: alguém pode ter entrado na célula
        if (r && !r.ok) fail(r.reason);
      },
    });
  }

  /** Texto curto do que Usar faz agora; vazio se não faz nada. */
  function usingLabel() {
    if (fishing()) return 'Puxar';
    if (ctx.combate?.armado) return 'Bater';
    if (ctx.mode === 'dentro' || seated()) return '';
    if (state.tool === 'shovel') return SHOVEL_LABEL[state.shovel] ?? 'Usar';
    if (state.tool === 'can') return 'Regar';
    if (state.tool === 'net') return 'Capturar';
    if (state.tool === 'hoe') return plan().label;
    if (state.tool === 'rod') return 'Pescar';
    const id = held();
    if (id) return ITEMS[id].planta ? `Plantar ${ITEMS[id].nasce}` : `Colocar ${ITEMS[id].nome.toLowerCase()}`;
    return plan()?.label ?? '';
  }

  /** Avisa quando o jogador chega à vila (rearma ao se afastar um pouco mais). */
  function checkVisit() {
    const p = world.points?.vila;
    if (!p || ctx.mode !== 'fora') return;
    const d = Math.hypot(player.pos.x - cellX(p.cx), player.pos.z - cellZ(p.cz));
    if (!inVila && d <= VISIT_R) {
      inVila = true;
      ctx.events.emit('visit', { ponto: 'vila' });
    } else if (d > VISIT_R * 2) inVila = false;
  }

  // ---------- quadro a quadro ----------
  function update(dt) {
    if (aside) { // em arco, para não atravessar o vizinho
      const a = aside;
      a.k = Math.min(1, a.k + dt / 0.24);
      const s = Math.sin(a.k * Math.PI / 2), f = 1 - Math.cos(a.k * Math.PI / 2);
      player.pos.x = a.x0 + a.sx * s + a.fx * f;
      player.pos.z = a.z0 + a.sz * s + a.fz * f;
      if (a.k === 1) { aside = null; a.done(); }
    }
    shakeT = Math.max(0, shakeT - dt);
    checkVisit();
    const busy = blocked();
    if (busy) target = null;
    else findTarget();
    ui.prompt(target?.label ?? null);

    const canUse = ctx.mode === 'fora' && !ui.isOpen && !talking && !ctx.switching && !seated() && !fishing() && !ctx.editor?.ativo;
    if (!canUse) { outline.visible = false; ghost.hide(); return; }
    if (player.busy && shakeT === 0) return; // durante o golpe o contorno fica onde está
    const p = plan();
    outline.visible = !!p;
    if (!p?.ghost) ghost.hide();
    if (!p) return;

    // Segurar Espaço repete, só enquanto der certo (sem encher a tela de avisos).
    if (ctx.input.use && !busy && p.ok && REPEATS.includes(state.tool) && (!p.op || !hoeing || p.op === hoeing)) start(p);
    else if (!ctx.input.use) hoeing = null;

    const wobble = shakeT > 0 ? Math.sin(shakeT * 70) * 0.06 : 0;
    outline.position.set(cellX(p.cx) + wobble, Math.max(world.topY(p.cx, p.cz), WATER_Y + 0.03) + 0.04, cellZ(p.cz));
    outline.material.color.set(p.ok && shakeT === 0 ? COLOR_OK : COLOR_NO);
    if (p.ghost) ghost.show(p.ghost, outline.position, world.topY(p.cx, p.cz), p.rot * Math.PI / 2, p.ok);
  }

  function act() {
    if (fishing()) { if (!ui.isOpen) ctx.fishing.use(); return; }
    if (blocked()) return;
    findTarget(); // o alvo pode ter mudado desde o último quadro
    target?.run();
  }

  return {
    update, act, useTool, useItem, giftFor, get usingLabel() { return usingLabel(); },
    /** Girar enfeite: `gira()` devolve se girou; `podeGirar` diz se o botão deve aparecer; `rotAtual` = lado (0..3) de quem seria girado. */
    gira,
    get podeGirar() { return !talking && !!turnable(); },
    get rotAtual() { const what = turnable(); return what && what !== 'mao' ? what.rot ?? 0 : rot; },
  };
}

/** Prévia do enfeite que está na mão: o próprio modelo, meio transparente, já virado para o lado certo. */
function makeGhost(ctx) {
  const group = new Group(), cache = new Map();
  const mat = curve(new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false }));
  let shown = null;
  group.visible = false;
  return {
    group,
    hide() { group.visible = false; },
    show(type, at, y, yaw, ok) {
      if (shown !== type) {
        shown = type;
        if (!cache.has(type)) {
          const mesh = ctx.assets.has(type) ? new Mesh(ctx.assets.geo(type), mat) : null;
          if (mesh) { mesh.renderOrder = 4; mesh.frustumCulled = false; }
          cache.set(type, mesh);
        }
        group.clear();
        if (cache.get(type)) group.add(cache.get(type));
      }
      group.visible = true;
      group.position.set(at.x, y, at.z);
      group.rotation.y = yaw;
      mat.color.set(ok ? '#ffffff' : COLOR_NO);
    },
  };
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
