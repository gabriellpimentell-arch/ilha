// Interação: Agir (E) usa o alvo mais próximo (gente, portas, objetos, móveis);
// Usar (Espaço) usa a ferramenta ou o item na mão, na célula à frente, marcada com um contorno.
import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry } from 'three';
import { ARADA, N, cellX, cellZ, clamp, pick, toCell, WATER_Y } from './core.js';
import { curve } from './material.js';
import { GIRAM, ITEMS } from './data/items.js';
import { BUILDINGS, footprint, frontOf, isBuilding, lotAhead, lotOf, stripOf } from './data/buildings.js';
import { CATA, CORTE, LOTES } from './data/receitas.js';
import { MISSOES } from './data/historia.js';
import { AVISOS, ESPERA, FALAS, PENSA } from './data/falas-historia.js';
import { falhasDoCaminho } from './pedidos.js';
import { NPCS } from './data/npcs.js';
import { canShake, isCrop, plantName } from './systems.js';
import { getDialogue } from './data/dialogues.js';

const NPC_REACH = 1.7;     // m
const PET_REACH = 3;      // até o meio do bicho: quem diz se ele está perto é fazenda.js (a vaca é comprida)
const DOOR_REACH = 1.15;
const OBJ_REACH = 1.6;
const SEAT_FRONT = 0.5, SEAT_TURN = 0.28, SEAT_DOWN = 0.28; // m à frente do banco; s para virar de costas; s para baixar
const SEAT_Y = 0.33;       // altura do assento do banco (ver blender/objetos.py)
const FIRST_TALK = 3;      // amizade da primeira conversa do dia
const SHAKE = 0.2;         // s de tremida do contorno quando não pode
const GIFT_REACH = 1.7;    // m até o vizinho que recebe o presente (igual em ui.js)
const NET_FRONT = 0.9, NET_R = 1.1; // centro e raio do golpe da rede
const VISIT_R = 4;         // m: chegou à vila
const REPEATS = ['shovel', 'can', 'hoe', 'axe', 'pick']; // segurar Usar repete só estas (o Morro da pá, na história, não)
const ANIM = { raise: 'build', lower: 'dig', floor: 'build', land: 'build', beach: 'build' };
const SHOVEL_LABEL = { raise: 'Subir', lower: 'Abaixar', floor: 'Trocar piso', land: 'Pôr terra', beach: 'Fazer praia' };
const UPROOT = ['bush', 'rock', 'palm', 'pine'];
const LAST = 0.8;          // m a mais na conta do E: sacudir sem fruta e girar enfeite perdem para gente, bicho, porta e frutas
// Enfeites que o E gira (o banco serve para sentar, a placa da ilha para editar: esses giram só pelo comando Girar).
const TURN = { fence: 'cerca', fence_white: 'cerca', parasol: 'guarda-sol', sign: 'placa', porteira: 'porteira', cocho: 'cocho', feno: 'feno', crate: 'caixote' };

// ---------- Ilha do Recomeço (contrato 1.0) ----------
const OBRA_REACH = 0.95;   // m da borda da obra
const CAMA = { y: 0.19, pes: 0.4 }; // deitar na cama de folhas: altura e quanto o corpo desce do meio dela para os pés
const CATAR = {
  galho: 'Pegar galho', pedrinha: 'Pegar pedrinha', vidrinho: 'Pegar vidrinho', tronco: 'Pegar tronco', entulho_a: 'Limpar entulho', entulho_b: 'Limpar entulho', entulho_c: 'Limpar entulho',
};
const PREFEITO = 'capivara';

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

export function createInteract(ctx) {
  const { world, state, player, ui, historia, horta, oficina, obra } = ctx;
  const nova = historia?.ativa === true;
  const isDecor = (o) => !!(ITEMS[o.type]?.coloca || (nova && ITEMS[o.type]?.colocaHistoria));
  let target = null;       // { label, run }
  let talking = false;
  let seatFrom = null;     // lugar para onde volta ao levantar do banco
  let inVila = false;
  let shakeT = 0;
  let rot = 0;             // lado (0..3) do enfeite que está na mão: vale para os próximos também
  let hoeing = null;       // 'till' | 'untill': o que a enxada começou a fazer. Segurar só repete a mesma coisa, senão desfaria o que acabou de arar

  let solta = false;       // caiu no último golpe: é preciso soltar Usar para bater de novo (senão o toco sairia junto)
  let relogio = 0, rotLote = 0, loteNaMao = null; // giro do terreno que está na mão

  const outline = makeOutline(), ghost = makeGhost(ctx), pegada = nova ? makePegada() : null, falhas = nova ? makeFalhas() : null;
  ctx.scene.add(outline, ghost.group);
  if (nova) ctx.scene.add(pegada.mesh, falhas.mesh);
  const some = () => { outline.visible = false; ghost.hide(); pegada?.hide(); falhas?.hide(); };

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

  const naFrente = (cx, cz) => { const [x, z] = player.frontCell(); return x === cx && z === cz; };
  function considerObject(o, cx, cz) {
    if (!o || isBuilding(o.type)) return;
    const x = cellX(cx), z = cellZ(cz);
    if (Math.abs(world.topY(cx, cz) - player.pos.y) > 0.8) return;
    const add = (label, run, late) => consider(x, z, OBJ_REACH, label, run, late);
    if (nova && considerNovo(o, add)) return;
    if (isFlower(o)) { if (o.stage !== 0) add('Colher', () => collect(o)); } // sacudir a flor é com as mãos livres, em Usar
    else if (canShake(o)) add(`Sacudir ${plantName(o)}`, () => shakePlant(o), o.fruit > 0 || (nova && o.type === 'bush' && naFrente(cx, cz)) ? 0 : LAST);
    else if (o.type === 'shell') add('Pegar concha', () => collect(o));
    else if (TURN[o.type]) add(`Girar ${TURN[o.type]}`, () => turn(o), LAST);
    else if (o.type === 'placa_ilha') add('Editar a ilha', editIsland);
    else if (o.type === 'bench') { if (pelaFrente(o)) add('Sentar', () => sitOn(o)); }
    else if (o.type === 'sellbox') add('Abrir a lojinha', () => ctx.shop.open());
    else if (o.type === 'mailbox') add('Ver objetivos', () => ui.goals());
  }

  /** O que só existe na Ilha do Recomeço. true = já tratado. */
  function considerNovo(o, add) {
    if (o.type === 'bancada') add('Usar a bancada', () => ui.fazer?.(o));
    else if (o.type === 'cama_folhas') add('Dormir', () => dormeFora(o));
    else if (o.type === 'horta') { if (horta.madura(o)) add(`Colher ${ITEMS[`semente_${o.planta}`].nasce}`, () => colhe(o)); }
    else if (CATA[o.type]) add(CATAR[o.type] ?? 'Recolher', () => cata(o), o.type.startsWith('entulho') || world.blocked(o.cx, o.cz) ? 0 : -0.1);
    else if (o.type === 'placa_ilha' && !historia.abriu('placa')) add('Ler a plaquinha', placaTrancada, LAST);
    else return false;
    return true;
  }

  function findTarget() {
    target = null;
    best = Infinity;
    if (ctx.mode === 'dentro') { findInside(); return; }
    if (seated()) { target = { label: 'Levantar', run: standUp }; return; }

    for (const n of ctx.npcs.list) if (!n.sala) consider(n.pos.x, n.pos.z, NPC_REACH, `Conversar com ${n.data.nome}`, () => talkTo(n));
    for (const b of world.buildings) considerBuilding(b);
    const [cx, cz] = player.cell();
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) considerObject(world.objectAt(x, z), x, z);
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
    if (nova && obj.obra) {
      considerObra(obj);
      if (obj.type !== 'townhall') return; // só na prefeitura em ruínas se entra
    }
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

  /** Missão que pede esta construção (pelo terreno ou pela obra). */
  const missaoDaObra = (o) => MISSOES.find((m) => m.metas?.some((t) => t.constroi === o.type && (!t.dono || t.dono === o.dono)));
  /** Obra: Agir de qualquer lado, até OBRA_REACH da borda. Na prefeitura, a porta tem preferência. Antes do pedido, é só ruína. */
  function considerObra(o) {
    const m = missaoDaObra(o);
    if (historia.parado || (m && !historia.aberta(m.id) && !historia.feita(m.id))) return;
    const { w, d } = footprint(o), x0 = o.cx - N / 2, z0 = o.cz - N / 2, { x, z } = player.pos;
    const bx = clamp(x, x0, x0 + w), bz = clamp(z, z0, z0 + d);
    if (Math.abs(world.topY(o.cx, o.cz) - player.pos.y) > 0.8) return;
    consider(bx, bz, OBRA_REACH, `Ver a obra: ${obra.nome(o)}`, () => { player.lookAt(bx, bz); return ui.obra?.(o); }, o.type === 'townhall' ? 0.6 : 0);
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

  // ---------- ações da Ilha do Recomeço ----------
  /** Uma ação com o corpo virado para o objeto; `faz` só roda se ele ainda estiver lá. */
  function mexe(o, anim, faz) {
    player.lookAt(cellX(o.cx), cellZ(o.cz));
    return player.act(anim, { onHit() { if (world.find(o.id)) faz(o); } });
  }
  const cata = (o) => mexe(o, 'pickup', (x) => oficina.cata(x));
  const colhe = (o) => mexe(o, 'pickup', (x) => horta.colher(x));

  /** A plaquinha com cadeado: depois do porto, conta quantas construções faltam. */
  function placaTrancada() {
    ctx.audio.play('cadeado');
    if (!historia.feita('porto')) { ui.toast(AVISOS.placa_trancada); return; }
    const { n, total } = historia.placa();
    ui.toast(AVISOS.placa_conta.replace('{n}', n).replace('{total}', total));
  }

  /** Dorme na cama de folhas, ao ar livre, e acorda onde estava. */
  async function dormeFora(o) {
    if (historia.parado) { ui.toast('Você acabou de acordar! Melhor falar com o prefeito.'); return; }
    const volta = { x: player.pos.x, z: player.pos.z, rot: player.rot }, [fx, fz] = frontOf(o);
    talking = player.locked = true;
    try {
      player.teleport(cellX(o.cx) + fx * (0.5 + CAMA.pes), cellZ(o.cz) + fz * (0.5 + CAMA.pes), o.rot * Math.PI / 2);
      player.pos.y = world.topY(o.cx, o.cz) + CAMA.y;
      player.rig.play('sleep', { chao: true }); // senta na beirada, deita e escorrega para baixo da folha
      await new Promise((ok) => setTimeout(ok, 1900));
      await ui.fade(() => {
        ctx.systems.sleep();
        player.teleport(volta.x, volta.z, volta.rot);
        ctx.cam.snap();
      });
      ui.toast('Bom dia! Você acordou com uma folha no cabelo.');
    } finally {
      if (player.rig.playing === 'sleep') player.teleport(volta.x, volta.z, volta.rot);
      player.locked = talking = false;
    }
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
    some();
    ctx.events.emit('visit', { ponto: 'placa' });
    return ctx.editor?.entra();
  }

  function collect(o) {
    player.lookAt(cellX(o.cx), cellZ(o.cz));
    return player.act('pickup', { onHit() { if (world.find(o.id)) ctx.systems.collect(o); } });
  }

  // Mover também levanta: aí quem tira o jogador de cima do banco é player.js.
  function sitOn(o) {
    const [fx, fz] = frontOf(o), x = cellX(o.cx), z = cellZ(o.cz), { pos } = player;
    seatFrom = { x: pos.x, z: pos.z };
    player.locked = true;
    player.lookAt(pos.x + fx, pos.z + fz); // de costas para o banco
    sentando = { t: 0, x0: pos.x, y0: pos.y, z0: pos.z, bx: x + fx * SEAT_FRONT, bz: z + fz * SEAT_FRONT, x: x + fx * 0.03, y: world.topY(o.cx, o.cz) + SEAT_Y, z: z + fz * 0.03, yaw: o.rot * Math.PI / 2, baixa: false }; // 3 cm à frente do meio: ao andar, sai do banco pela frente
  }
  /** Só se senta pela frente: por trás, a pessoa atravessaria o encosto. */
  function pelaFrente(o) {
    const [fx, fz] = frontOf(o);
    return (player.pos.x - cellX(o.cx)) * fx + (player.pos.z - cellZ(o.cz)) * fz > 0.3;
  }
  let sentando = null; // a caminho do assento: vira de costas e encosta no banco; depois dobra os joelhos enquanto recua e sobe
  function senta(dt) {
    const s = sentando, { pos } = player;
    s.t += dt;
    if (!s.baixa) {
      const k = Math.min(1, s.t / SEAT_TURN), e = k * k * (3 - 2 * k);
      pos.x = s.x0 + (s.bx - s.x0) * e;
      pos.z = s.z0 + (s.bz - s.z0) * e;
      if (k < 1) return;
      s.baixa = true;
      s.t = 0;
      s.y0 = pos.y;
      player.rot = s.yaw;
      player.act('sit');
    }
    const k = Math.min(1, s.t / SEAT_DOWN), e = k * k * (3 - 2 * k);
    pos.x = s.bx + (s.x - s.bx) * e;
    pos.y = s.y0 + (s.y - s.y0) * e;
    pos.z = s.bz + (s.z - s.bz) * e;
    if (k === 1) { sentando = null; player.locked = false; }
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
      if (nova) { after = await conversaNova(npc, who); return; }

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

      await papo(npc, who);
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

  /** A conversa de sempre. lines: fala pronta, no lugar da sorteada. */
  async function papo(npc, who, lines = null) {
    // Valores de ANTES desta conversa.
    const last = state.talkedDay[npc.id];
    const day = state.day; // a conversa pode atravessar a meia-noite
    const talkedToday = last === day;
    const talk = lines ? { lines } : getDialogue(npc.id, {
      hour: ctx.systems.hour(), night: ctx.systems.isNight(), friendship: state.friendship[npc.id] ?? 0,
      firstEver: last === undefined, talkedToday, day: state.day, stats: state.stats,
      goal: ui.touchGoal(ctx.progress.atual()?.goal),
      ...(nova ? { vale } : null),
    });
    const i = await ui.say({ ...who, lines: talk.lines, choices: talk.choices });
    const choice = i === null ? null : talk.choices?.[i];
    if (choice) await ui.say({ ...who, lines: choice.resposta });
    conversou(npc, day, choice?.amizade);
  }
  /** Só a primeira conversa do dia conta: repetir não enche a barra de amizade. */
  function conversou(npc, day = state.day, mais = 0) {
    const first = state.talkedDay[npc.id] !== day;
    state.talkedDay[npc.id] = day;
    if (first) ctx.systems.addFriend(npc.id, FIRST_TALK + mais);
    ctx.events.emit('talk', { npc });
  }

  // ---------- conversa na Ilha do Recomeço ----------
  /** O que uma fala cita já existe? Vizinho, construção, ou 'vila' (só na vila pronta). */
  const vale = (id) => (id === 'vila' ? false : NPCS.some((n) => n.id === id) ? historia.naIlha(id) : BUILDINGS[id] ? historia.pronta(id) : true);
  const vezes = new Map(); // conversas por vizinho nesta partida: reveza lembrete e papo
  const adiou = new Set();   // pedidos que ouviram "Agora não" nesta partida: viram uma opção da conversa

  /** O pedido de uma missão, com as duas respostas. true aceitou, false recusou, null fechou no meio (e recomeça da próxima vez). */
  async function pede(id, who) {
    const f = FALAS[id], choices = [{ texto: f.sim[0] }, { texto: f.outra[0] }];
    let i = await ui.say({ ...who, lines: f.pedir, choices });
    for (;;) {
      if (i === null || i === undefined) return null;
      await ui.say({ ...who, lines: [(i === 0 ? f.sim : f.outra)[1]] });
      if (i === 0) return true;
      if (id !== 'acordar') return false;
      i = await ui.say({ ...who, lines: [f.pedir.at(-1)], choices }); // "como eu vim parar aqui?" responde e volta à pergunta
    }
  }
  /** Abre a missão e põe na mão o que ela dá: a ferramenta, com a pose de presente, ou o terreno. Devolve o que fazer ao soltar o jogador. */
  function abre(m) {
    if (!historia.abrir(m.id)) return null;
    const ferramenta = m.daFerramentas?.at(-1), lote = Object.keys(m.da ?? {}).find((id) => LOTES[id]);
    if (ferramenta && historia.temFerramenta(ferramenta)) {
      state.tool = ferramenta;
      state.hold = null;
      return () => {
        const c = ctx.camera.position;
        if (ctx.mode === 'fora' || !ctx.interior?.aberto) player.lookAt(player.pos.x + (c.x - player.pos.x) * 0.1, player.pos.z + (c.z - player.pos.z) * 0.1);
        player.act('mostra');
      };
    }
    if (lote && state.inv[lote] > 0) segura(lote);
    return null;
  }
  function segura(id) {
    state.tool = 'hand';
    state.hold = id;
    ctx.save?.mark();
  }

  /** Conversa com missão, entrega e loja. Devolve a janela que abre depois de soltar o jogador, ou null. */
  async function conversaNova(npc, who) {
    const { id } = npc, prefeito = id === PREFEITO;
    let mi = historia.missaoDe(id);
    if (mi?.m.id === 'acordar') { // o encontro na ruína; logo depois vem o machadinho
      if (!await pede('acordar', who) || !historia.abrir('acordar')) return null;
      mi = historia.missaoDe(id);
    }
    let pedido = mi?.nova && FALAS[mi.m.id] ? mi.m : null;
    /** Faz o pedido: { feito, depois }; feito = a conversa acaba aqui. */
    const proposta = async (m) => {
      const sim = await pede(m.id, who);
      if (sim === null) return { feito: true, depois: null };
      if (!sim && m.id !== 'bancada') { adiou.add(m.id); return { feito: false }; } // o machadinho ele dá de qualquer jeito
      const depois = abre(m);
      conversou(npc);
      return { feito: true, depois };
    };
    if (pedido && !adiou.has(pedido.id)) {
      const r = await proposta(pedido);
      if (r.feito) return r.depois;
      pedido = null; // "Agora não": segue para o resto da conversa, sem insistir
      conversou(npc);
    }
    const recusou = mi?.nova && !pedido;
    if (mi?.nova) mi = null;

    const n = vezes.get(id) ?? 0, falas = mi ? historia.lembretes(mi.m) : [], lembrar = falas.length ? falas : null;
    vezes.set(id, n + 1);
    const loja = npc.data.loja && historia.pronta(npc.data.posto) ? npc.data.loja : null, sede = prefeito && historia.pronta('townhall');
    const opcoes = [];
    if (pedido) opcoes.push(['Sobre o seu pedido', async () => (await proposta(pedido)).depois ?? null]);
    if (mi && faltaLevar(mi.m)) opcoes.push(['Entregar', () => entrega(npc, who, mi.m)]);
    if (loja) opcoes.push(['Ver a loja', () => () => ctx.shop.open(loja)]);
    if (sede && historia.abriu('cartola')) opcoes.push(['Ver a cartola', () => () => ctx.shop.open('cartola')]);
    if (sede && historia.abriu('colecao')) opcoes.push(['Ver coleção', () => () => ui.collection()]);
    if (prefeito && historia.podeSocorro()) opcoes.push(['Pedir sementes', () => { ui.toast(historia.socorro() ? AVISOS.sementes_hoje : AVISOS.sementes_amanha); return null; }]);
    const semLugar = historia.fase(id) === 'espera' || (prefeito && !sede);
    const conversa = async () => {
      const lista = semLugar ? ESPERA[id] : null;
      const fala = lembrar && n % 2 === 0 ? [lembrar[(n >> 1) % lembrar.length]] : lista ? lista[(state.day + n) % lista.length] : null;
      await papo(npc, who, fala);
      return null;
    };
    if (!opcoes.length) return recusou ? null : conversa();
    if (recusou && !loja && !sede) return null;
    opcoes.push(['Conversar', conversa]);
    const ola = lembrar && !loja && !sede ? lembrar[n % lembrar.length] : HELLO[id] ?? 'Olá! Como posso ajudar?';
    const i = await ui.say({ ...who, lines: [ola], choices: opcoes.map(([texto]) => ({ texto })) });
    if (i === null || !opcoes[i]) return null;
    const depois = await opcoes[i][1]();
    if (opcoes[i][1] !== conversa && state.talkedDay[id] !== state.day) conversou(npc);
    return depois;
  }
  /** A linha do que ainda falta levar a este vizinho ({ texto, tem, precisa }), ou null. */
  function faltaLevar(m) {
    const textos = m.metas.filter((t) => t.leva).map((t) => t.texto);
    return historia.missoes().find((o) => o.id === m.id)?.metas.find((l) => textos.includes(l.texto) && l.tem < l.precisa) ?? null;
  }
  /** Leva para o vizinho o que ele pediu, aos poucos. */
  async function entrega(npc, who, m) {
    const r = historia.leva(npc.id);
    if (r.pronta) return null; // o cartão de missão pronta já traz a fala
    const l = faltaLevar(m);
    await ui.say({ ...who, lines: [r.ok ? 'Oba, chegou! Já anotei aqui.' : historia.lembretes(m)[0], l && `${l.texto}: ${l.tem} de ${l.precisa}.`] });
    return null;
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
    if (r.hold) ui.toast(LOTES[id] ? `${item.nome}: escolha o lugar. Girar vira, Usar finca as estacas.` : `${item.nome} na mão. Escolha um lugar e toque em Usar.`);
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
    if (id) return viraNaMao(id) ? 'mao' : null;
    const o = world.objectAt(...player.frontCell());
    return o && (GIRAM.has(o.type) || (nova && o.type === 'bancada')) ? o : null;
  }
  const viraNaMao = (id) => GIRAM.has(id) || (nova && (!!LOTES[id] || id === 'bancada' || id === 'cama_folhas'));
  /** Comando Girar (tecla R e botão na tela): um quarto de volta no enfeite da mão ou no que está à frente. false = nada para girar. */
  function gira() {
    if (blocked()) return false;
    const what = turnable();
    if (!what) return false;
    if (what !== 'mao') return turn(what);
    if (LOTES[held()]) rotLote = (rotLote + 1) % 4;
    else rot = (rot + 1) % 4;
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
      const { ok, reason } = ctx.systems.canTerreno(op, cx, cz, occupied(), kind);
      return { cx, cz, ok, reason, anim: ANIM[op], hit: () => ctx.systems.terreno(op, cx, cz, occupied(), kind), umaVez: nova && op === 'raise' };
    }
    if (tool === 'hoe') {
      const op = world.kind(cx, cz) === ARADA && world.h(cx, cz) > 0 ? 'untill' : 'till';
      const { ok, reason } = ctx.systems.canTerreno(op, cx, cz, occupied());
      return { cx, cz, ok, reason, op, anim: 'hoe', label: op === 'till' ? 'Arar a terra' : 'Desfazer a terra', hit: () => ctx.systems.terreno(op, cx, cz, occupied()) };
    }
    if (nova && tool === 'can') return planoRegador(cx, cz);
    if (nova && (tool === 'axe' || tool === 'pick')) return planoGolpe(tool, cx, cz);
    if (tool === 'can') {
      const o = plantAt(front) ?? plantAt(player.cell());
      const reason = !o ? 'Nenhuma planta aqui.' : o.watered ? 'Já está regada.' : '';
      return {
        cx: o?.cx ?? cx, cz: o?.cz ?? cz, ok: !reason, reason, calmo: !!o?.watered, anim: 'water',
        hit() { ctx.systems.water(o); }, // systems já avisa se algo mudou
      };
    }
    if (tool !== 'hand') return null;
    const id = held();
    if (id) {
      if (nova && LOTES[id]) return planoLote(id, front);
      const side = viraNaMao(id) ? rot : 0, { ok, reason } = ctx.systems.canPlant(id, cx, cz, side);
      return { cx, cz, ok, reason, neutro: !!ITEMS[id].planta && !!world.objectAt(cx, cz), anim: 'plant', ghost: ITEMS[id].coloca ? id : null, rot: side, hit: () => ctx.systems.plant(id, cx, cz, side) };
    }
    // Mão vazia: guarda enfeites; sacode flor aberta (colher é o E); arranca planta, arbusto e pedra; muda volta para a mochila.
    const o = world.objectAt(cx, cz);
    if (nova) { const p = planoMao(o, cx, cz); if (p) return p; }
    if (!o) return null;
    if (isDecor(o)) return { cx, cz, ok: true, reason: '', anim: 'pickup', label: 'Guardar', hit() { ctx.systems.collect(o); } };
    if (isFlower(o) && canShake(o)) return { cx, cz, ok: true, reason: '', anim: 'shake', label: 'Sacudir', hit() { ctx.props.shake(o.id); ctx.systems.shake(o); } };
    if (isPlant(o) || UPROOT.includes(o.type)) {
      return { cx, cz, ok: true, reason: '', anim: 'pickup', label: o.stage === 1 && (o.muda || (isCrop(o) && !isPlant(o))) ? 'Guardar muda' : 'Arrancar', hit() { ctx.systems.uproot(o); } };
    }
    return null;
  }

  /** Um dos 4 lados para onde o jogador olha: [dx, dz]. */
  function rumo() {
    const dx = Math.sin(player.facing ?? player.rot), dz = Math.cos(player.facing ?? player.rot);
    return Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz) || 1];
  }
  /** Regador: rega o que tiver sede à frente (o regadorzão, 3 em fila) ou enche na água. */
  function planoRegador(cx, cz) {
    const bebe = (x, z) => { const o = world.objectAt(x, z); return o && (o.type === 'horta' || isCrop(o)) ? o : null; };
    const [dx, dz] = rumo(), fila = [];
    for (let i = 0; i < horta.alcance; i++) fila.push(bebe(cx + dx * i, cz + dz * i));
    const aqui = fila[0] ?? bebe(...player.cell()), alvos = [...new Set([...fila, aqui])].filter((o) => o && !horta.sede(o));
    if (alvos.length) {
      const [o] = alvos;
      return { cx: o.cx, cz: o.cz, ok: true, reason: '', anim: 'water', label: 'Regar', hit() { for (const a of alvos) if (horta.agua > 0) ctx.systems.water(a); } };
    }
    const seco = world.objectAt(cx, cz);
    if (seco?.type === 'fountain' && seco.obra) return { cx, cz, ok: false, reason: AVISOS.chafariz_seco, anim: 'water', label: 'Encher' };
    if (horta.temAgua(cx, cz)) {
      const cheio = horta.agua >= horta.cabe;
      return { cx, cz, ok: !cheio, reason: cheio ? AVISOS.regador_cheio : '', anim: 'water', label: 'Encher', hit() { horta.encher(); } };
    }
    return { cx: aqui?.cx ?? cx, cz: aqui?.cz ?? cz, ok: false, reason: horta.sede(aqui), calmo: !!aqui?.watered, anim: 'water', label: 'Regar' };
  }
  /** Machadinho e picareta: a árvore, o toco ou a pedra à frente. */
  function planoGolpe(tool, cx, cz) {
    const o = world.objectAt(cx, cz), c = oficina.corta(o), pedra = tool === 'pick';
    const plano = { cx, cz, ok: false, anim: tool, label: pedra ? 'Quebrar' : 'Cortar' };
    if (c?.ferramenta === tool) {
      if (c.resto) plano.label = pedra ? 'Tirar a pedrinha' : 'Tirar o toco';
      return { ...plano, ok: true, reason: '', hit() { const r = oficina.bate(o); if (r.caiu) caiu(c); return r; } };
    }
    const reason = c ? (pedra ? 'Isso é trabalho para o machadinho.' : historia.temFerramenta('pick') ? 'Isso é trabalho para a picareta.' : AVISOS.pedra_sem_picareta)
      : o?.corte !== undefined ? AVISOS.toco_broto : o && CORTE[o.type] ? 'Ainda está crescendo.' : pedra ? 'Fique de frente para uma pedra grande.' : 'Fique de frente para uma árvore.';
    return { ...plano, reason };
  }
  function caiu(c) {
    solta = true;
    if (!c.resto && c.ferramenta === 'axe' && state.stats.arvores === 1) ui.pensa?.(PENSA.primeira_arvore);
  }
  /** Terreno na mão: o lote inteiro começa na célula à frente. O porto já vem de costas para onde se olha. */
  function planoLote(id, front) {
    if (loteNaMao !== id) { loteNaMao = id; rotLote = 0; }
    const { type } = LOTES[id], dir = rumo();
    const base = type === 'porto' ? [0, 1, 2, 3].find((r) => { const [fx, fz] = frontOf({ rot: r }); return fx === -dir[0] && fz === -dir[1]; }) : 0;
    const gente = occupied(), { lado, at, ok, reason, saem } = encaixa(id, front, dir, (base + rotLote) % 4, gente);
    return {
      cx: front[0], cz: front[1], ok, reason, saem, anim: 'martelar', label: 'Fincar as estacas', lote: { type, ...at, rot: lado }, gente,
      hit() { const r = obra.por(id, at, lado, occupied()); if (r.ok) { loteNaMao = null; ctx.save?.mark(); } return r; },
    };
  }
  let encaixe = null; // último encaixe achado: refeito ao mudar de bloco ou de giro, ou depois de um instante
  /** O melhor lugar para o terreno perto de onde se aponta: ali mesmo, a 1 bloco ou, no porto, a até 3 e virando sozinho para o mar. */
  function encaixa(id, front, dir, lado, gente) {
    const chave = [id, front, dir, lado, player.cell()].join();
    if (encaixe?.chave === chave && relogio - encaixe.t < 0.3) return encaixe;
    const { type } = LOTES[id], porto = type === 'porto', r = porto ? 3 : 1;
    const tenta = (giro, dx, dz) => {
      const a = lotAhead(type, front, dir, giro), at = { cx: a.cx + dx, cz: a.cz + dz };
      return { chave, t: relogio, lado: giro, at, ...obra.canPor(id, at, giro, gente) };
    };
    const aqui = tenta(lado, 0, 0);
    encaixe = aqui;
    if (aqui.ok) return aqui;
    const lista = [];
    for (let g = 0; g < (porto ? 4 : 1); g++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (g || dx || dz) lista.push([Math.hypot(dx, dz) + (g ? 1.5 : 0), (lado + g) % 4, dx, dz]);
    }
    for (const [, g, dx, dz] of lista.sort((a, b) => a[0] - b[0])) {
      const t = tenta(g, dx, dz);
      if (t.ok) return (encaixe = t);
    }
    return aqui; // nada perto serve: mostra o motivo do lugar apontado
  }
  /** Mão vazia na Ilha do Recomeço: catar, colher, tirar o toco, recolher ponte e terreno. null = segue como na vila. */
  function planoMao(o, cx, cz) {
    const faz = (label, hit, anim = 'pickup') => ({ cx, cz, ok: true, reason: '', anim, label, hit });
    if (!o) return world.isBridge(cx, cz) && !world.isPier(cx, cz) ? faz('Guardar a ponte', () => { ctx.systems.tiraPonte(cx, cz); }) : null;
    if (CATA[o.type]) return faz(CATAR[o.type] ?? 'Recolher', () => { oficina.cata(o); });
    if (o.type === 'horta') return faz(horta.madura(o) ? 'Colher' : 'Tirar a planta', () => { horta.arrancar(o); });
    if (o.obra && isBuilding(o.type)) {
      if (o.type === 'townhall' || !missaoAndou(o)) return null;
      return obra.progresso(o) > 0 ? { ...faz('Recolher o terreno'), ok: false, reason: AVISOS.terreno_comecou } : faz('Recolher o terreno', () => recolhe(o));
    }
    if (o.corte !== undefined) {
      const c = oficina.corta(o);
      return c ? faz(o.type === 'rock' ? 'Tirar a pedrinha' : 'Arrancar o toco', () => { oficina.tira(o); }) : { ...faz('Arrancar o toco'), ok: false, reason: AVISOS.toco_broto };
    }
    const reason = ctx.systems.semMao(o);
    if (!reason) return null;
    const pensa = o.type !== 'rock' && !historia.temFerramenta('axe') ? PENSA.sem_machado : '';
    return { ...faz(''), ok: false, reason, pensa, neutro: true };
  }
  const missaoAndou = (o) => { const m = missaoDaObra(o); return !m || historia.aberta(m.id) || historia.feita(m.id); };
  function recolhe(o) {
    const antes = { ...state.inv };
    if (!obra.recolher(o)) { fail(AVISOS.terreno_comecou); return; }
    const id = Object.keys(LOTES).find((l) => (state.inv[l] ?? 0) > (antes[l] ?? 0));
    if (id) segura(id);
    ui.toast(AVISOS.terreno_voltou);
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
    if (p.pensa) { (ui.pensa ?? ui.toast)(p.pensa); return; }
    if (p.calmo) { ui.toast(p.reason); return; } // já está regada: avisa, sem cara de erro
    if (!p.ok) { fail(p.reason); return; }
    start(p);
  }

  function start(p) {
    hoeing = p.op ?? null;
    if (nova) player.lookAt(cellX(p.cx), cellZ(p.cz));
    player.act(p.anim, {
      onHit() {
        const r = p.hit(); // reavalia tudo no impacto: alguém pode ter entrado na célula
        if (r && !r.ok) fail(r.reason);
      },
    });
  }

  /** Texto curto do que Usar faz agora; vazio se não faz nada. */
  let agora = null; // o plano do último quadro
  const ACAO = { axe: 'Cortar', pick: 'Quebrar' };
  /** Terreno na mão que não cabe ali: a primeira frase do motivo ("Tem uma pedra no caminho."); senão ''. */
  const motivoUso = () => (agora?.lote && !agora.ok && !talking && !ui.isOpen ? agora.reason.match(/^.*?[.!?](?= |$)/)?.[0] ?? agora.reason : '');
  /** Missão do caminho aberta e a pá em Piso: acende de leve os blocos que ainda faltam; o mais perto fica mais forte. */
  let faltam = null, vistoEm = -1;
  function mostraFalhas() {
    const m = state.tool === 'shovel' && state.shovel === 'floor' && MISSOES.find((o) => historia.aberta(o.id) && o.metas.some((t) => t.confere === 'caminho'));
    if (!m) { falhas.hide(); vistoEm = -1; return; }
    if (vistoEm < 0 || relogio - vistoEm > 0.5) {
      vistoEm = relogio;
      const meta = m.metas.find((t) => t.confere === 'caminho'), l = historia.missoes().find((o) => o.id === m.id)?.metas.find((t) => t.texto === meta.texto);
      faltam = l && l.tem < l.precisa ? falhasDoCaminho(world) : null;
    }
    if (faltam?.length) falhas.show(world, faltam, player.pos, relogio); else falhas.hide();
  }
  /** O verbo da ferramenta para o que está na célula à frente; '' quando ela não faria nada ali. */
  function acaoFerramenta() {
    const p = agora, { tool } = state;
    if (!p?.ok || talking || ui.isOpen || ctx.switching) return ''; // durante o golpe continua valendo
    if (ACAO[tool]) return ACAO[tool];
    if (tool === 'can') return p.label ?? 'Regar';
    if (tool === 'hoe') return p.op === 'till' ? 'Arar' : '';
    return tool === 'hand' && ITEMS[held()]?.planta ? 'Plantar' : '';
  }
  function usingLabel() {
    if (fishing()) return 'Puxar';
    if (ctx.combate?.armado) return 'Bater';
    if (ctx.mode === 'dentro' || seated()) return '';
    if (state.tool === 'shovel') return nova && state.shovel === 'raise' ? 'Fazer morro' : SHOVEL_LABEL[state.shovel] ?? 'Usar';
    if (state.tool === 'can') return nova ? plan().label : 'Regar';
    if (state.tool === 'axe' || state.tool === 'pick') return plan()?.label ?? '';
    if (state.tool === 'net') return 'Capturar';
    if (state.tool === 'hoe') return plan().label;
    if (state.tool === 'rod') return 'Pescar';
    const id = held();
    if (id && LOTES[id]) return 'Fincar as estacas';
    if (id) return ITEMS[id].planta ? `Plantar ${ITEMS[id].nasce}` : `Colocar ${ITEMS[id].nome.toLowerCase()}`;
    return plan()?.label ?? '';
  }

  /** Avisa quando o jogador chega à vila (rearma ao se afastar um pouco mais). */
  function checkVisit() {
    const p = world.points?.vila;
    if (nova || !p || ctx.mode !== 'fora') return;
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
    if (sentando) senta(dt);
    shakeT = Math.max(0, shakeT - dt);
    if (!ctx.input.use) solta = false;
    relogio += dt;
    checkVisit();
    const busy = blocked();
    if (busy) target = null;
    else findTarget();
    ui.prompt(target?.label ?? null);

    const canUse = ctx.mode === 'fora' && !ui.isOpen && !talking && !ctx.switching && !seated() && !fishing() && !ctx.editor?.ativo;
    if (!canUse) { agora = null; some(); return; }
    if (player.busy && shakeT === 0) return; // durante o golpe o contorno fica onde está
    const p = agora = plan();
    outline.visible = !!p && !p.lote;
    if (!p?.ghost && !p?.lote) ghost.hide();
    if (!p?.lote) pegada?.hide();
    if (falhas) mostraFalhas();
    if (!p) return;

    // Segurar Espaço repete, só enquanto der certo (sem encher a tela de avisos).
    if (ctx.input.use && !busy && p.ok && !solta && !p.umaVez && REPEATS.includes(state.tool) && (!p.op || !hoeing || p.op === hoeing)) start(p);
    else if (!ctx.input.use) hoeing = null;

    const wobble = shakeT > 0 ? Math.sin(shakeT * 70) * 0.06 : 0;
    if (p.lote) {
      const { type, cx, cz, rot: lado } = p.lote, { w, d } = footprint(p.lote);
      pegada.show(world, p, wobble);
      ghost.show(type, { x: cx - N / 2 + w / 2 + wobble, z: cz - N / 2 + d / 2 }, world.topY(clamp(cx + (w >> 1), 0, N - 1), clamp(cz + (d >> 1), 0, N - 1)), lado * Math.PI / 2, p.ok, 0.28);
      return;
    }
    outline.position.set(cellX(p.cx) + wobble, Math.max(world.topY(p.cx, p.cz), WATER_Y + 0.03) + 0.04, cellZ(p.cz));
    outline.material.color.set((p.ok || p.calmo || p.neutro) && shakeT === 0 ? COLOR_OK : COLOR_NO);
    if (!p.ghost) return;
    const [mx, mz] = p.ghost === 'cama_folhas' ? frontOf(p).map((v) => v / 2) : [0, 0]; // 1x2: o desenho fica no meio das duas células
    const chao = p.ghost === 'ponte' ? Math.max(0.5, world.topY(p.cx, p.cz)) : world.topY(p.cx, p.cz);
    ghost.show(p.ghost, { x: outline.position.x + mx, z: outline.position.z + mz }, chao, p.rot * Math.PI / 2, p.ok);
  }

  function act() {
    if (fishing()) { if (!ui.isOpen) ctx.fishing.use(); return; }
    if (blocked()) return;
    findTarget(); // o alvo pode ter mudado desde o último quadro
    target?.run();
  }

  return {
    update, act, useTool, useItem, giftFor, get usingLabel() { return usingLabel(); },
    /** 'Cortar' | 'Quebrar' | 'Regar' | 'Encher' | 'Arar' | 'Plantar', ou '' se a ferramenta não faria nada na célula à frente. */
    get motivoUso() { return motivoUso(); },
    get acaoFerramenta() { return acaoFerramenta(); },
    /** Girar enfeite: `gira()` devolve se girou; `podeGirar` diz se o botão deve aparecer; `rotAtual` = lado (0..3) de quem seria girado. */
    gira,
    get podeGirar() { return !talking && !!turnable(); },
    get rotAtual() { const what = turnable(); return what && what !== 'mao' ? what.rot ?? 0 : LOTES[held()] ? rotLote : rot; },
  };
}

/** Prévia do enfeite que está na mão: o próprio modelo, meio transparente, já virado para o lado certo. */
function makeGhost(ctx) {
  const group = new Group(), cache = new Map();
  const mat = curve(new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false }));
  // terreno: grava só a profundidade antes, para aparecer uma camada e não a construção inteira por dentro
  const fundo = curve(new MeshBasicMaterial({ colorWrite: false, transparent: true }));
  let shown = null;
  group.visible = false;
  return {
    group,
    hide() { group.visible = false; },
    show(type, at, y, yaw, ok, opacity = 0.75) {
      if (shown !== type) {
        shown = type;
        if (!cache.has(type)) {
          const mesh = ctx.assets.has(type) ? new Mesh(ctx.assets.geo(type), mat) : null;
          if (mesh) { mesh.renderOrder = 4; mesh.frustumCulled = false; }
          if (mesh && isBuilding(type)) {
            const f = new Mesh(mesh.geometry, fundo);
            f.renderOrder = 3.5;
            f.frustumCulled = false;
            mesh.add(f);
          }
          cache.set(type, mesh);
        }
        group.clear();
        if (cache.get(type)) group.add(cache.get(type));
      }
      group.visible = true;
      group.position.set(at.x, y, at.z);
      group.rotation.y = yaw;
      mat.color.set(ok ? '#ffffff' : opacity < 0.5 ? '#ff8f80' : COLOR_NO);
      mat.opacity = opacity;
    },
  };
}

/**
 * Pegada do terreno, bloco a bloco: verde, bom; azul, falta terra; amarelo, frente da porta; laranja, volta para a mochila;
 * vermelho, não pode.
 */
const TOM = { bom: new Color('#7fd06a'), agua: new Color('#4fb4e8'), porta: new Color('#ffd95e'), volta: new Color('#ff9c45'), nao: new Color('#e2503f') };
function makePegada() {
  const mat = curve(new MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false }));
  const mesh = new InstancedMesh(new PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), mat, 48), m = new Matrix4();
  mesh.setColorAt(0, TOM.bom); // cria as cores antes do primeiro desenho
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return {
    mesh,
    hide() { mesh.visible = false; },
    show(world, { lote, ok, saem = [], gente = [] }, treme = 0) {
      const lot = lotOf(lote), strip = stripOf(lote);
      const cor = ([x, z], porta) => {
        const o = world.objectAt(x, z);
        if (x < 1 || z < 1 || x >= N - 1 || z >= N - 1 || world.isBridge(x, z)) return TOM.nao;
        if (world.h(x, z) === 0) return TOM.agua;
        if (saem.includes(o)) return TOM.volta;
        if ((o && !ok) || (!porta && gente.some((c) => c[0] === x && c[1] === z))) return TOM.nao;
        return porta ? TOM.porta : TOM.bom;
      };
      const cells = [...lot.map((c) => [c, cor(c, false)]), ...strip.map((c) => [c, cor(c, true)])];
      const culpado = ok || cells.some(([, t]) => t === TOM.nao || t === TOM.agua); // senão o problema é do lugar todo (degrau, porta de outra casa, mar)
      cells.forEach(([[x, z], t], i) => {
        mesh.setMatrixAt(i, m.makeTranslation(cellX(x) + treme, Math.max(world.topY(x, z), WATER_Y) + 0.05, cellZ(z)));
        mesh.setColorAt(i, culpado ? t : TOM.nao);
      });
      mesh.count = cells.length;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      mesh.visible = true;
    },
  };
}

/** Blocos que faltam no caminho da missão: quadradinhos claros no chão. */
function makeFalhas() {
  const MAX = 96, mat = curve(new MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
  const mesh = new InstancedMesh(new RingGeometry(0.5, 0.62, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), mat, MAX), m = new Matrix4();
  const leve = new Color('#ffe9a0'), forte = new Color('#ffb52e');
  mesh.setColorAt(0, leve);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return {
    mesh,
    hide() { mesh.visible = false; },
    show(world, cells, pos, t) {
      const longe = ([x, z]) => Math.hypot(cellX(x) - pos.x, cellZ(z) - pos.z), perto = cells.reduce((a, b) => (longe(b) < longe(a) ? b : a));
      mesh.count = Math.min(MAX, cells.length);
      for (let i = 0; i < mesh.count; i++) {
        const [x, z] = cells[i], ele = cells[i] === perto, s = ele ? 1.05 + 0.06 * Math.sin(t * 4) : 0.8;
        mesh.setMatrixAt(i, m.makeScale(s, 1, s).setPosition(cellX(x), world.topY(x, z) + 0.05, cellZ(z)));
        mesh.setColorAt(i, ele ? forte : leve);
      }
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      mesh.visible = true;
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
