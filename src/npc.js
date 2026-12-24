// Vizinhos: agenda, caminhada por células e pequenas ações. Dados em data/npcs.js.
import { Quaternion, Vector3 } from 'three';
import { inMap, idx, cellX, cellZ, toCell, clamp, damp, dampAngle, hash, pick } from './core.js';
import { createRig } from './anim.js';
import { NPCS, ATIVIDADES } from './data/npcs.js';

const VEL = 1.3; // m/s
const VEL_VIAGEM = 1.8; // m/s em trajetos longos
const VEL_CORRE = 2.8; // m/s
const TRAJETO = 12; // células: daí em diante é viagem
const SOME = 20, VOLTA = 19; // m do jogador: some / reaparece
const PULA = 22; // m: só salta na rota para células mais longe que isto
const ATRASO = 8; // s a caminho antes de poder saltar (só escondido)
const PERTO = 2; // m: olha para o jogador
const LONGE = 4; // m: só volta a acenar depois que o jogador se afasta
const RAIO = 3; // células em volta do ponto
const ATENDE = 3; // m: dentro da loja, vira-se para quem chega
const PASSO_LONGE = 0.25; // s entre atualizações de quem ninguém vê
const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]]; // sul primeiro (lado da câmera)

const EM_USO = new Quaternion(); // segue o braço (o modelo pende do cabo para baixo)
const NO_OMBRO = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), new Vector3(-0.5, 0.85, 0.12).normalize());

const rand = (a, b) => a + Math.random() * (b - a);
const suave = (a, b, t) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const ehFlor = (o) => o.type.startsWith('flower_');
const ehPlanta = (o) => ehFlor(o) || (o.type === 'tree' && (o.stage ?? 2) < 2);

export function createNpcs(ctx) {
  const { world, events, assets, state } = ctx;
  const list = [];
  let acc = 0;
  let dentro = false;
  let buscas = 0; // buscas de caminho que ainda cabem neste quadro
  let amanheceu = false;
  let vez = 0; // quem é atendido primeiro no quadro (rodízio)
  let sujo = false; // terreno ou objetos mudaram
  let pcx = -99, pcz = -99; // célula do jogador (-99 quando está dentro de casa)
  let px = 0, pz = 0;

  // ---------- células ----------
  const valida = (cx, cz) => inMap(cx, cz) && world.h(cx, cz) > 0 && !world.blocked(cx, cz);

  function ocupada(n, cx, cz) {
    if (cx === pcx && cz === pcz) return true;
    for (const o of list) {
      if (o === n) continue;
      if (o.cx === cx && o.cz === cz) return true;
      if (o.andando && o.nx === cx && o.nz === cz) return true;
    }
    return false;
  }
  const livre = (n, cx, cz) => valida(cx, cz) && !ocupada(n, cx, cz);

  // Em frente às portas e balcões: pode passar, não pode parar.
  const portas = new Set();
  for (let x = -1; x <= 1; x++) portas.add(idx(world.house.door.cx + x, world.house.door.cz));
  for (const { def, door } of world.buildings ?? []) {
    if (!def.acao || !door) continue;
    portas.add(idx(door.cx, door.cz));
    portas.add(idx(door.cx, door.cz + 1));
  }
  // Lugar de cada lojista: só ele para ali.
  const postos = new Set();
  for (const { agenda } of NPCS) {
    for (const a of agenda) {
      const p = a.posto && !a.sala && world.points[a.ponto];
      if (p) postos.add(idx(p.cx, p.cz));
    }
  }
  const naoPara = (n, cx, cz) => portas.has(idx(cx, cz)) || (!n.plano.posto && postos.has(idx(cx, cz)));

  /** Distância da célula ao jogador (infinita com ele dentro de casa). */
  const dist = (cx, cz) => (dentro ? Infinity : Math.hypot(cellX(cx) - px, cellZ(cz) - pz));

  /** Caminho no mundo, no máximo um por quadro (quem chama confere `buscas`). */
  function busca(n, cx, cz, limite) {
    buscas--;
    return world.path(n.cx, n.cz, cx, cz, limite);
  }

  /** Célula livre mais próxima de (cx,cz), evitando flores, portas e balcões. */
  function livrePerto(n, cx, cz, raio, sorte = 0) {
    let best = null, bc = Infinity;
    for (let z = cz - raio; z <= cz + raio; z++) {
      for (let x = cx - raio; x <= cx + raio; x++) {
        if (!livre(n, x, z)) continue;
        const custo = Math.hypot(x - cx, z - cz) + (world.objectAt(x, z) ? 0.8 : 0) + (naoPara(n, x, z) ? 4 : 0) + Math.random() * sorte;
        if (custo < bc) { bc = custo; best = [x, z]; }
      }
    }
    return best;
  }
  const maisProxima = (n, cx, cz) => livrePerto(n, cx, cz, 4) || livrePerto(n, cx, cz, 24);

  // ---------- agenda ----------
  function itemAtual(n) {
    const m = state.minutes % 1440;
    const ag = n.data.agenda;
    let at = ag.length - 1;
    for (let i = 0; i < ag.length; i++) {
      // ±15 min, muda por dia; quem tem posto é pontual
      const atraso = ag[i].posto || ag[i].pontual ? 0 : (hash(state.day, i, n.semente) - 0.5) * 30;
      if (m >= ag[i].h * 60 + atraso) at = i;
      else break;
    }
    return at;
  }

  function trocaPlano(n, i) {
    const a = n.data.agenda[i];
    n.item = i;
    n.plano = a.ou && hash(state.day, i, n.semente + 7) < 0.3 ? a.ou : a;
    n.chegou = false;
    n.falhas = 0;
    n.travas = 0;
    n.espera = 0;
    n.atraso = 0;
    n.retry = rand(0, 3); // espalha as buscas quando vários mudam na mesma hora
    paraRota(n);
    paraAcao(n);
    segura(n, n.plano.naMao);
  }

  // ---------- ações ----------
  function paraRota(n) {
    n.rota = null;
    n.ri = 0;
    n.depois = null;
    n.indo = false;
    n.preso = 0;
    n.vel = VEL;
  }

  /** Mostra só este modelo na mão (nenhum: mão vazia); fora de uso, vai apoiado para cima. */
  function segura(n, nome, usando) {
    for (const k in n.itens) {
      n.itens[k].visible = k === nome;
      n.itens[k].quaternion.copy(usando ? EM_USO : NO_OMBRO);
    }
  }

  function paraAcao(n) {
    if (!n.acao) return;
    const def = ATIVIDADES[n.acao];
    n.acao = null;
    n.fora = false;
    segura(n, n.plano.naMao);
    if (def.loop) {
      if (n.rig.stop) n.rig.stop();
      else n.rig.play('happy'); // sem stop(): outra ação curta encerra a pose
    }
  }

  function comeca(n, nome, alvo) {
    const def = ATIVIDADES[nome];
    paraAcao(n);
    n.acao = nome;
    n.acaoT = rand(def.dur[0], def.dur[1]);
    if (alvo) olhaPara(n, alvo.x, alvo.z);
    else if (def.alvo === 'mar') olhaMar(n);
    else if (def.alvo === 'gente') n.quer = 0; // de frente para a câmera
    segura(n, def.item ?? (def.anim ? null : n.plano.naMao), !!def.item);
    if (def.anim) n.rig.play(def.anim, { chao: true }); // sem cadeira por perto: senta no chão
  }

  function olhaPara(n, x, z) {
    const dx = x - n.pos.x, dz = z - n.pos.z;
    if (dx * dx + dz * dz > 1e-4) n.quer = Math.atan2(dx, dz);
  }

  function olhaMar(n) {
    let best = 24;
    for (const [dx, dz] of DIRS) {
      for (let k = 1; k < best; k++) {
        if (world.h(n.cx + dx * k, n.cz + dz * k) > 0) continue;
        best = k;
        n.quer = Math.atan2(dx, dz);
        break;
      }
    }
  }

  // ---------- passos ----------
  function passo(n, cx, cz) {
    n.nx = cx; n.nz = cz;
    n.sx = n.pos.x; n.sy = n.pos.y; n.sz = n.pos.z;
    n.tx = cellX(cx); n.ty = world.topY(cx, cz); n.tz = cellZ(cz);
    n.len = Math.max(0.2, Math.hypot(n.tx - n.sx, n.tz - n.sz));
    n.pulo = Math.abs(n.ty - n.sy) > 0.1 || n.len > 1.6;
    n.t = 0;
    n.andando = true;
    olhaPara(n, n.tx, n.tz);
  }

  /** Avança o passo; devolve a sobra em metros ao terminar, ou -1. */
  function avanca(n, dt) {
    // jogador entrou na célula de destino: volta para a de onde saiu
    if (n.t < 0.5 && (n.nx !== n.cx || n.nz !== n.cz) && n.nx === pcx && n.nz === pcz && livre(n, n.cx, n.cz)) {
      passo(n, n.cx, n.cz);
      paraRota(n);
      n.retry = 1;
    }
    n.t += (dt * n.vel) / n.len;
    const t = Math.min(1, n.t);
    const dy = n.ty - n.sy;
    n.pos.x = n.sx + (n.tx - n.sx) * t;
    n.pos.z = n.sz + (n.tz - n.sz) * t;
    // sobe antes da borda, desce depois dela
    n.pos.y = n.sy + dy * (dy > 0 ? suave(0.1, 0.5, t) : suave(0.5, 0.9, t)) + (n.pulo ? 0.8 * t * (1 - t) : 0);
    if (n.t < 1) return -1;
    n.andando = false;
    n.cx = n.nx; n.cz = n.nz;
    return (n.t - 1) * n.len;
  }

  /** Tenta o próximo passo da rota. */
  function segue(n, dt) {
    while (n.rota && n.ri < n.rota.length) {
      const [x, z] = n.rota[n.ri];
      if (x === n.cx && z === n.cz) { n.ri++; continue; }
      if (!valida(x, z) || !world.canStep(n.cx, n.cz, x, z)) {
        paraRota(n); // o terreno mudou: recalcula daqui a pouco
        n.retry = Math.max(n.retry, 0.4);
        return;
      }
      const doJogador = x === pcx && z === pcz;
      // escondido ou travado de novo e de novo: passa pelo outro vizinho
      const atravessa = !doJogador && (n.oculto || (n.travas >= 3 && n.ri < n.rota.length - 1));
      if (!atravessa && ocupada(n, x, z)) {
        n.preso += dt;
        olhaPara(n, cellX(x), cellZ(z));
        if (n.preso > 1.5) { n.travas++; desvia(n); n.retry = rand(0.5, 1.5); }
        return;
      }
      n.preso = 0;
      n.ri++;
      passo(n, x, z);
      return;
    }
  }

  /** Um passo para uma célula vizinha livre qualquer. */
  function desvia(n) {
    const i0 = Math.floor(Math.random() * 4);
    paraRota(n);
    for (let i = 0; i < 4; i++) {
      const [dx, dz] = DIRS[(i0 + i) % 4];
      const x = n.cx + dx, z = n.cz + dz;
      if (livre(n, x, z) && world.canStep(n.cx, n.cz, x, z)) { passo(n, x, z); return true; }
    }
    return false;
  }

  /** A célula virou inválida: salta para a válida mais próxima. */
  function resgata(n) {
    paraAcao(n);
    paraRota(n);
    n.chegou = false;
    n.retry = 1;
    const c = maisProxima(n, n.cx, n.cz);
    if (c) passo(n, c[0], c[1]);
    else n.espera = 2;
  }

  // ---------- decisões ----------
  function chega(n) {
    n.chegou = true;
    n.falhas = 0;
    n.travas = 0;
    n.fora = false;
    if (n.plano.sala) entra(n);
  }

  // ---------- dentro das lojas e da prefeitura ----------
  /** O jogador está vendo a sala onde este vizinho está? */
  const vista = (n) => ctx.mode === 'dentro' && !!ctx.interior && ctx.interior === ctx.rooms.get(n.sala);

  /** Sai do mapa e aparece no balcão; se o jogador já está na sala, vem andando da porta. */
  function entra(n, jaLa = false) {
    paraAcao(n);
    paraRota(n);
    n.sala = n.plano.sala;
    n.andando = n.pulo = n.saindo = false;
    n.cx = n.nx = n.cz = n.nz = -99; // não ocupa célula do mapa
    n.group.visible = true;
    n.oculto = false;
    const room = ctx.rooms.get(n.sala);
    room.scene.add(n.group);
    n.trilho = !jaLa && vista(n) ? [...room.trail] : null;
    const { x, z, rot } = room.keeper;
    if (n.trilho) n.pos.set(room.exit.x, 0, room.exit.z);
    else n.pos.set(x, 0, z);
    n.rot = n.quer = n.trilho ? Math.PI : rot;
    n.espera = rand(6, 12);
    room.setKeeper(n.trilho ? null : n);
  }

  /** Volta para o mapa, na frente da porta. */
  function sai(n) {
    const { door } = world.building(n.sala);
    ctx.rooms.get(n.sala).setKeeper(null);
    n.sala = n.trilho = null;
    n.saindo = n.andando = false;
    ctx.scene.add(n.group);
    const c = maisProxima(n, door.cx, door.cz) || [door.cx, door.cz];
    poe(n, c[0], c[1]);
    n.chegou = false;
    n.retry = 0;
  }

  function naSala(n, dt) {
    const room = ctx.rooms.get(n.sala), vendo = vista(n);
    if (!n.talking) {
      const i = itemAtual(n);
      if (i !== n.item) trocaPlano(n, i);
      if (n.plano.sala !== n.sala && !n.saindo) { // fim do expediente
        if (!vendo) { sai(n); return; }
        paraAcao(n);
        room.setKeeper(null);
        n.saindo = true;
        n.trilho = [...room.trail.slice(0, -1).reverse(), [room.exit.x, room.exit.z]];
      }
    }
    if (!vendo) { // ninguém vê: termina o trajeto na hora
      if (n.saindo) { sai(n); return; }
      if (n.trilho) entra(n, true);
      n.acenou = false;
      return;
    }
    const { x, z } = ctx.player.pos;
    const d = Math.hypot(x - n.pos.x, z - n.pos.z);
    n.andando = !!n.trilho && !n.talking;
    if (n.talking) olhaPara(n, x, z);
    else if (n.trilho) {
      n.vel = VEL;
      const [tx, tz] = n.trilho[0], falta = Math.hypot(tx - n.pos.x, tz - n.pos.z), passo = VEL * dt;
      olhaPara(n, tx, tz);
      if (falta > passo) {
        n.pos.x += ((tx - n.pos.x) / falta) * passo;
        n.pos.z += ((tz - n.pos.z) / falta) * passo;
      } else {
        n.pos.set(tx, 0, tz);
        n.trilho.shift();
        if (!n.trilho.length) {
          if (n.saindo) { sai(n); return; }
          n.trilho = null;
          n.andando = false;
          n.quer = room.keeper.rot;
          room.setKeeper(n);
        }
      }
    } else if (n.acao) {
      n.acaoT -= dt;
      if (n.acaoT <= 0) paraAcao(n);
    } else if (d < ATENDE && !n.acenou) {
      n.acenou = true;
      comeca(n, 'acenar', { x, z });
    } else {
      if (d < ATENDE) olhaPara(n, x, z);
      else n.quer = room.keeper.rot;
      n.espera -= dt;
      if (n.espera <= 0) { n.espera = rand(9, 16); comeca(n, 'cheirar', d < ATENDE ? { x, z } : null); }
    }
    anima(n, dt);
  }

  function vaiAoPonto(n) {
    const p = n.plano.sala ? world.building(n.plano.sala)?.door : world.points[n.plano.ponto];
    if (!p) { n.chegou = true; return; }
    const c = livrePerto(n, p.cx, p.cz, RAIO, n.falhas ? 3 : 0);
    if (c && c[0] === n.cx && c[1] === n.cz) { chega(n); return; }
    if (c && buscas <= 0) return; // fica para outro quadro
    const rota = c && busca(n, c[0], c[1]);
    if (rota && rota.length) {
      paraAcao(n);
      paraRota(n);
      n.rota = rota;
      n.indo = true;
      n.falhas = 0;
      n.vel = n.data.corre ? VEL_CORRE : rota.length > TRAJETO ? VEL_VIAGEM : VEL;
      return;
    }
    // sem caminho, mas ninguém vê nem a saída nem a chegada: vai direto
    if (c && n.oculto && dist(c[0], c[1]) > PULA) {
      paraAcao(n);
      poe(n, c[0], c[1]);
      chega(n);
      return;
    }
    n.falhas++;
    n.retry = Math.min(20, 3 * n.falhas) + rand(0, 2);
    if (n.falhas >= 2 && n.plano.fazer.includes('dormir') && n.acao !== 'dormir') {
      comeca(n, 'dormir'); // dorme onde está, mas continua atento ao terreno
      n.fora = true;
    }
  }

  /** Escondido e atrasado: salta na rota até a última célula fora da vista. */
  function adianta(n) {
    let j = -1;
    for (let i = n.ri; i < n.rota.length; i++) {
      const [x, z] = n.rota[i];
      if (dist(x, z) <= PULA || !valida(x, z)) break;
      j = i;
    }
    if (j < 0) return;
    poe(n, n.rota[j][0], n.rota[j][1]);
    n.ri = j + 1;
  }

  /** Passeio curto, célula a célula, sem busca de caminho. */
  function passeia(n) {
    const p = n.chegou ? world.points[n.plano.ponto] : null;
    const mx = p ? p.cx : n.cx, mz = p ? p.cz : n.cz;
    const rota = [];
    let x = n.cx, z = n.cz;
    for (let k = 1 + Math.floor(Math.random() * 3); k > 0; k--) {
      const i0 = Math.floor(Math.random() * 4);
      for (let i = 0; i < 4; i++) {
        const [dx, dz] = DIRS[(i0 + i) % 4];
        const ax = x + dx, az = z + dz;
        if (ax === n.cx && az === n.cz) continue;
        if (rota.some((c) => c[0] === ax && c[1] === az)) continue;
        const d = Math.hypot(ax - mx, az - mz);
        if (d > RAIO && d >= Math.hypot(x - mx, z - mz)) continue;
        if (!livre(n, ax, az) || !world.canStep(x, z, ax, az)) continue;
        rota.push([ax, az]);
        x = ax; z = az;
        break;
      }
    }
    while (rota.length) { // não termina em flor nem na porta
      const [ux, uz] = rota[rota.length - 1];
      if (!naoPara(n, ux, uz) && !world.objectAt(ux, uz)) break;
      rota.pop();
    }
    paraRota(n);
    if (rota.length) n.rota = rota;
    else n.espera = naoPara(n, n.cx, n.cz) ? 0.5 : rand(2, 5);
  }

  /** Corridinha até um lugar sorteado em volta do ponto. */
  function corre(n) {
    const p = world.points[n.plano.ponto];
    if (!p || buscas <= 0) return false;
    for (let k = 0; k < 6; k++) {
      const x = p.cx + Math.round(rand(-7, 7)), z = p.cz + Math.round(rand(-6, 6));
      if (Math.abs(x - n.cx) + Math.abs(z - n.cz) < 4 || naoPara(n, x, z) || !livre(n, x, z) || world.objectAt(x, z)) continue;
      const rota = busca(n, x, z, 400);
      if (!rota || rota.length > 24) return false;
      paraRota(n);
      n.rota = rota;
      n.vel = VEL_CORRE;
      return true;
    }
    return false;
  }

  const naBeira = (cx, cz) => DIRS.some(([dx, dz]) => inMap(cx + dx, cz + dz) && world.h(cx + dx, cz + dz) === 0);

  /** Vai até a beira da água mais próxima e faz a ação. */
  function naAgua(n, nome) {
    if (naBeira(n.cx, n.cz) && !naoPara(n, n.cx, n.cz)) { comeca(n, nome); return true; }
    if (n.plano.posto || buscas <= 0) return false;
    let lado = null, bd = Infinity;
    for (let z = n.cz - 5; z <= n.cz + 5; z++) {
      for (let x = n.cx - 5; x <= n.cx + 5; x++) {
        const d = Math.abs(x - n.cx) + Math.abs(z - n.cz);
        if (d < bd && livre(n, x, z) && !naoPara(n, x, z) && naBeira(x, z)) { bd = d; lado = [x, z]; }
      }
    }
    const rota = lado && busca(n, lado[0], lado[1], 200);
    if (!rota) return false;
    paraRota(n);
    n.rota = rota;
    n.depois = { nome };
    return true;
  }

  /** Vai para o lado de uma planta próxima e faz a ação. */
  function naPlanta(n, nome) {
    const perto = world.objects.filter((o) => ehPlanta(o) && Math.hypot(o.cx - n.cx, o.cz - n.cz) <= 5);
    if (!perto.length) return false;
    const o = pick(perto);
    const alvo = { x: cellX(o.cx), z: cellZ(o.cz) };
    let lado = null, bd = Infinity;
    for (const [dx, dz] of DIRS) {
      const x = o.cx + dx, z = o.cz + dz;
      const d = Math.abs(x - n.cx) + Math.abs(z - n.cz);
      if (d < bd && livre(n, x, z) && !naoPara(n, x, z) && Math.abs(world.h(x, z) - world.h(o.cx, o.cz)) <= 1) { bd = d; lado = [x, z]; }
    }
    if (!lado) return false;
    if (bd === 0) { comeca(n, nome, alvo); return true; }
    if (buscas <= 0) return false;
    const rota = busca(n, lado[0], lado[1], 150);
    if (!rota || !rota.length || rota.length > 12) return false;
    paraRota(n);
    n.rota = rota;
    n.depois = { nome, alvo };
    return true;
  }

  function decide(n) {
    const { fazer, posto, ponto } = n.plano;
    if (fazer.includes('dormir')) { comeca(n, 'dormir'); return; }
    if (ocupada(n, n.cx, n.cz) && desvia(n)) return; // dois na mesma célula
    if (posto) { // atende sempre no mesmo lugar; volta se foi empurrado
      const p = world.points[ponto];
      if (p && (n.cx !== p.cx || n.cz !== p.cz) && livre(n, p.cx, p.cz)) { n.chegou = false; n.retry = 0.5; return; }
    } else if (naoPara(n, n.cx, n.cz) || Math.random() < (n.data.corre ? 0.15 : 0.35)) { passeia(n); return; }
    const nome = !posto && Math.random() < 0.08 ? pick(n.data.surpresas) : pick(fazer);
    const def = ATIVIDADES[nome];
    let ok = true;
    if (nome === 'passear') ok = false;
    else if (nome === 'correr') ok = corre(n);
    else if (def.alvo === 'planta') ok = naPlanta(n, nome);
    else if (def.alvo === 'agua') ok = naAgua(n, nome);
    else if (def.alvo === 'vizinho') {
      const o = list.find((v) => v !== n && !v.sala && !v.andando && !v.talking && !v.rota && (!v.acao || v.acao === 'atender')
        && Math.hypot(v.pos.x - n.pos.x, v.pos.z - n.pos.z) < 3.2);
      ok = !!o;
      if (o) { comeca(n, nome, o.pos); comeca(o, nome, n.pos); o.acaoT = n.acaoT; }
    } else comeca(n, nome);
    if (ok) return;
    if (posto) comeca(n, 'atender');
    else passeia(n);
  }

  // ---------- um vizinho ----------
  function vive(n, dt) {
    n.retry -= dt;
    n.atraso = n.chegou ? 0 : n.atraso + dt;
    const pd = dentro ? 99 : Math.hypot(px - n.pos.x, pz - n.pos.z);
    if (pd > LONGE) n.acenou = false;

    let sobra = 0;
    if (n.andando) {
      sobra = avanca(n, dt);
      if (sobra < 0) return;
    }
    if (!valida(n.cx, n.cz)) { resgata(n); return; }
    n.pos.y = damp(n.pos.y, world.topY(n.cx, n.cz), 14, dt);
    if (n.talking) { if (!dentro) olhaPara(n, px, pz); return; }

    const i = itemAtual(n);
    if (i !== n.item) trocaPlano(n, i);

    // nunca fica parado na célula do jogador
    if (n.cx === pcx && n.cz === pcz) {
      paraAcao(n);
      n.chegou = false;
      n.retry = Math.max(n.retry, 2);
      desvia(n);
      return;
    }

    // cumprimenta uma vez por aproximação (sem interromper regar, dormir...)
    const ocupado = n.acao && ATIVIDADES[n.acao].anim && n.acao !== 'sentar';
    if (pd < PERTO && !n.acenou && !ocupado) {
      n.acenou = true;
      comeca(n, 'acenar', { x: px, z: pz });
      return;
    }

    if (n.acao === 'dormir') {
      if (n.fora && n.retry <= 0) vaiAoPonto(n);
      return;
    }
    if (n.acao) {
      n.acaoT -= dt;
      if (pd < PERTO && !ocupado) olhaPara(n, px, pz);
      if (n.acaoT > 0) return;
      const { emenda } = ATIVIDADES[n.acao];
      paraAcao(n);
      if (emenda && Math.random() < 0.5) { const q = n.quer; comeca(n, emenda); n.quer = q; return; }
      n.espera = n.rota || naoPara(n, n.cx, n.cz) ? 0.2 : rand(2, 5);
      return;
    }
    if (n.espera > 0) {
      n.espera -= dt;
      if (pd < PERTO) olhaPara(n, px, pz);
      return;
    }

    if (n.rota) {
      if (n.oculto && n.indo && n.atraso > ATRASO) adianta(n);
      segue(n, dt);
      if (n.andando) { if (sobra > 0) n.t = Math.min(0.9, sobra / n.len); return; }
      if (!n.rota || n.ri < n.rota.length) return; // bloqueado ou cancelado
      const { depois, indo } = n;
      paraRota(n);
      if (ocupada(n, n.cx, n.cz)) { n.chegou = false; n.retry = 0.3; } // alguém chegou antes
      else if (indo) chega(n);
      else if (depois) comeca(n, depois.nome, depois.alvo);
      else n.espera = rand(2, 5);
      return;
    }
    if (n.chegou) decide(n);
    else if (n.retry <= 0) vaiAoPonto(n);
    else if (n.falhas > 0) passeia(n); // sem caminho: fica por perto
  }

  function anima(n, dt) {
    n.rot = dampAngle(n.rot, n.quer, 10, dt);
    n.group.rotation.y = n.rot;
    const a = n.anim;
    a.speed = n.andando ? n.vel : 0;
    a.run = n.andando && n.vel === VEL_CORRE;
    a.air = n.andando && n.pulo && n.t > 0.1 && n.t < 0.9;
    a.talking = !n.andando && (n.talking || (!!n.acao && !!ATIVIDADES[n.acao].fala));
    n.rig.update(dt, a);
  }

  function update(dt) {
    dentro = ctx.mode === 'dentro';
    for (const n of list) if (n.sala) naSala(n, dt);
    if (dentro) {
      acc += dt;
      if (acc < PASSO_LONGE) return;
      dt = acc;
      acc = 0;
      pcx = pcz = -99;
    } else {
      acc = 0;
      px = ctx.player.pos.x; pz = ctx.player.pos.z;
      pcx = toCell(px); pcz = toCell(pz);
    }
    buscas = 1;
    if (amanheceu) {
      amanheceu = false;
      for (const n of list) if (!n.talking) { trocaPlano(n, itemAtual(n)); coloca(n, n.plano.ponto); }
    }
    if (sujo) {
      sujo = false;
      // quem estava sem caminho tenta de novo logo (mas não a cada edição)
      for (const n of list) if (n.falhas > 0) n.retry = Math.min(n.retry, 2);
    }
    vez = (vez + 1) % list.length;
    for (let i = 0; i < list.length; i++) {
      const n = list[(vez + i) % list.length];
      if (n.sala) continue;
      const d = dentro ? Infinity : Math.hypot(px - n.pos.x, pz - n.pos.z);
      n.oculto = d > (n.oculto ? VOLTA : SOME) && !n.talking;
      n.group.visible = !n.oculto;
      if (n.oculto) { // ninguém vê: poucos passos por segundo, sem animação
        n.acc += dt;
        if (n.acc < PASSO_LONGE) continue;
        vive(n, n.acc);
        n.acc = 0;
        n.group.rotation.y = n.rot = n.quer;
      } else {
        n.acc = 0;
        vive(n, dt);
        anima(n, dt);
      }
    }
  }

  // ---------- criação ----------
  /** Põe na célula, sem andar. */
  function poe(n, cx, cz) {
    n.cx = n.nx = cx;
    n.cz = n.nz = cz;
    n.andando = false;
    n.pos.set(cellX(cx), world.topY(cx, cz), cellZ(cz));
  }

  function coloca(n, ponto) {
    if (n.plano.sala) { entra(n, true); return; }
    if (n.sala) sai(n);
    const p = world.points[ponto] || world.spawn;
    const c = maisProxima(n, p.cx, p.cz) || [p.cx, p.cz];
    poe(n, c[0], c[1]);
  }

  if (ctx.player && ctx.mode !== 'dentro') {
    pcx = toCell(ctx.player.pos.x);
    pcz = toCell(ctx.player.pos.z);
  }
  /** Modelos de mão que as atividades deste vizinho pedem. */
  function itensDe(data) {
    const nomes = new Set();
    for (const a of data.agenda) {
      if (a.naMao) nomes.add(a.naMao);
      for (const f of [...a.fazer, ...(a.ou?.fazer ?? []), ...data.surpresas]) if (ATIVIDADES[f].item) nomes.add(ATIVIDADES[f].item);
    }
    return nomes;
  }

  NPCS.forEach((data, k) => {
    const group = assets.make(data.model);
    const rig = createRig(group);
    const n = {
      id: data.id, data, rig, group, pos: group.position, rot: 0, talking: false,
      semente: 11 + k * 17, quer: 0, cx: 0, cz: 0, nx: 0, nz: 0,
      andando: false, pulo: false, t: 0, len: 1, sx: 0, sy: 0, sz: 0, tx: 0, ty: 0, tz: 0,
      sala: null, trilho: null, saindo: false, // dentro de um prédio
      item: -1, plano: null, chegou: false, falhas: 0, retry: 0, espera: 0,
      rota: null, ri: 0, depois: null, indo: false, preso: 0, travas: 0, vel: VEL, atraso: 0,
      acao: null, acaoT: 0, fora: false, acenou: false, itens: {},
      oculto: false, acc: (k / NPCS.length) * PASSO_LONGE, // cada um no seu quadro
      anim: { speed: 0, run: false, air: false, talking: false },
    };
    const mao = group.userData.parts?.handR;
    for (const nome of mao ? itensDe(data) : []) {
      if (!assets.has(nome)) continue;
      const o = n.itens[nome] = assets.make(nome);
      o.visible = false;
      mao.add(o);
    }
    trocaPlano(n, itemAtual(n));
    coloca(n, n.plano.ponto); // já começa onde a agenda manda
    list.push(n);
    if (!n.sala) ctx.scene.add(group);
  });

  /** Está no mesmo lugar que o jogador (lá fora ou na mesma sala)? */
  const aqui = (n) => (n.sala ? vista(n) : ctx.mode === 'fora');

  const marca = () => { sujo = true; };
  for (const e of ['terrain', 'object:add', 'object:remove', 'object:change']) events.on(e, marca);

  // o jogador dormiu: todos amanhecem onde a agenda manda (o relógio pode mudar só depois do evento)
  events.on('sleep', () => { amanheceu = true; });

  return {
    list,
    update,
    here: aqui,
    nearest(x, z, r) {
      let best = null, bd = r;
      for (const n of list) {
        const d = aqui(n) ? Math.hypot(n.pos.x - x, n.pos.z - z) : Infinity;
        if (d <= bd) { bd = d; best = n; }
      }
      return best;
    },
    /** Células em uso (inclui o destino de quem está no meio de um passo). */
    cells() {
      const out = [];
      for (const n of list) {
        if (n.sala) continue;
        out.push([n.cx, n.cz]);
        if (n.andando && (n.nx !== n.cx || n.nz !== n.cz)) out.push([n.nx, n.nz]);
      }
      return out;
    },
    startTalk(n) {
      paraAcao(n);
      paraRota(n);
      n.talking = true;
      n.acenou = true;
      if (!n.andando) olhaPara(n, ctx.player.pos.x, ctx.player.pos.z);
    },
    endTalk(n) {
      n.talking = false;
      n.espera = n.sala ? rand(9, 16) : rand(1, 2);
    },
  };
}
