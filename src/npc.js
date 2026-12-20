// Vizinhos: agenda, caminhada por células e pequenas ações. Dados em data/npcs.js.
import { inMap, cellX, cellZ, toCell, clamp, damp, dampAngle, hash, pick } from './core.js';
import { createRig } from './anim.js';
import { NPCS, ATIVIDADES } from './data/npcs.js';

const VEL = 1.3; // m/s
const PERTO = 2; // m: olha para o jogador
const LONGE = 4; // m: só volta a acenar depois que o jogador se afasta
const RAIO = 3; // células em volta do ponto
const PASSO_DENTRO = 0.25; // s entre atualizações com o jogador dentro de casa
const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]]; // sul primeiro (lado da câmera)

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

  /** Em frente à porta da casa: pode passar, não pode parar. */
  function naPorta(cx, cz) {
    const c = world.house;
    return !!c && cz === c.cz + 4 && cx >= c.cx + 1 && cx <= c.cx + 3;
  }

  /** Célula livre mais próxima de (cx,cz), evitando flores e a porta. */
  function livrePerto(n, cx, cz, raio, sorte = 0) {
    let best = null, bc = Infinity;
    for (let z = cz - raio; z <= cz + raio; z++) {
      for (let x = cx - raio; x <= cx + raio; x++) {
        if (!livre(n, x, z)) continue;
        const custo = Math.hypot(x - cx, z - cz) + (world.objectAt(x, z) ? 0.8 : 0) + (naPorta(x, z) ? 1.5 : 0) + Math.random() * sorte;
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
      const atraso = (hash(state.day, i, n.semente) - 0.5) * 30; // ±15 min, muda por dia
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
    n.espera = 0;
    n.retry = rand(0, 0.6);
    paraRota(n);
    paraAcao(n);
  }

  // ---------- ações ----------
  function paraRota(n) {
    n.rota = null;
    n.ri = 0;
    n.depois = null;
    n.indo = false;
    n.preso = 0;
  }

  function paraAcao(n) {
    if (!n.acao) return;
    const def = ATIVIDADES[n.acao];
    n.acao = null;
    n.fora = false;
    if (n.lata) n.lata.visible = false;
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
    if (def.item && n.lata) n.lata.visible = true;
    if (def.anim) n.rig.play(def.anim);
  }

  function olhaPara(n, x, z) {
    const dx = x - n.pos.x, dz = z - n.pos.z;
    if (dx * dx + dz * dz > 1e-4) n.quer = Math.atan2(dx, dz);
  }

  function olhaMar(n) {
    let best = 99;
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
    n.t += (dt * VEL) / n.len;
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
      if (ocupada(n, x, z)) {
        n.preso += dt;
        olhaPara(n, cellX(x), cellZ(z));
        if (n.preso > 1.5) { desvia(n); n.retry = rand(0.5, 1.5); }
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
  function vaiAoPonto(n) {
    const p = world.points[n.plano.ponto];
    if (!p) { n.chegou = true; return; }
    const c = livrePerto(n, p.cx, p.cz, RAIO, n.falhas ? 3 : 0);
    if (c && c[0] === n.cx && c[1] === n.cz) { n.chegou = true; n.falhas = 0; n.fora = false; return; }
    const rota = c && world.path(n.cx, n.cz, c[0], c[1]);
    if (rota && rota.length) {
      paraAcao(n);
      paraRota(n);
      n.rota = rota;
      n.indo = true;
      n.falhas = 0;
      return;
    }
    n.falhas++;
    n.retry = Math.min(20, 3 * n.falhas) + rand(0, 2);
    if (n.falhas === 1) console.info(`[npc] ${n.data.nome} sem caminho para "${n.plano.ponto}"`);
    if (n.falhas >= 2 && n.plano.fazer.includes('dormir') && n.acao !== 'dormir') {
      comeca(n, 'dormir'); // dorme onde está, mas continua atento ao terreno
      n.fora = true;
    }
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
      if (!naPorta(ux, uz) && !world.objectAt(ux, uz)) break;
      rota.pop();
    }
    paraRota(n);
    if (rota.length) n.rota = rota;
    else n.espera = rand(2, 5);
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
      if (d < bd && livre(n, x, z) && Math.abs(world.h(x, z) - world.h(o.cx, o.cz)) <= 1) { bd = d; lado = [x, z]; }
    }
    if (!lado) return false;
    if (bd === 0) { comeca(n, nome, alvo); return true; }
    const rota = world.path(n.cx, n.cz, lado[0], lado[1]);
    if (!rota || !rota.length || rota.length > 12) return false;
    paraRota(n);
    n.rota = rota;
    n.depois = { nome, alvo };
    return true;
  }

  function decide(n) {
    const { fazer } = n.plano;
    if (fazer.includes('dormir')) { comeca(n, 'dormir'); return; }
    if (naPorta(n.cx, n.cz) || Math.random() < 0.4) { passeia(n); return; }
    const nome = Math.random() < 0.08 ? pick(n.data.surpresas) : pick(fazer);
    const def = ATIVIDADES[nome];
    if (nome === 'passear') passeia(n);
    else if (def.alvo === 'planta') { if (!naPlanta(n, nome)) passeia(n); }
    else if (def.alvo === 'vizinho') {
      const o = list.find((v) => v !== n && !v.andando && !v.talking && !v.acao && !v.rota && Math.hypot(v.pos.x - n.pos.x, v.pos.z - n.pos.z) < 3.2);
      if (o) { comeca(n, nome, o.pos); comeca(o, nome, n.pos); o.acaoT = n.acaoT; }
      else passeia(n);
    } else comeca(n, nome);
  }

  // ---------- um vizinho ----------
  function vive(n, dt) {
    n.retry -= dt;
    const dentro = pcx === -99;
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
      paraAcao(n);
      n.espera = n.rota ? 0.2 : rand(2, 5);
      return;
    }
    if (n.espera > 0) {
      n.espera -= dt;
      if (pd < PERTO) olhaPara(n, px, pz);
      return;
    }

    if (n.rota) {
      segue(n, dt);
      if (n.andando) { if (sobra > 0) n.t = Math.min(0.9, sobra / n.len); return; }
      if (!n.rota || n.ri < n.rota.length) return; // bloqueado ou cancelado
      const { depois, indo } = n;
      paraRota(n);
      if (indo) n.chegou = true;
      else if (depois) comeca(n, depois.nome, depois.alvo);
      else n.espera = rand(2, 5);
      return;
    }
    if (n.chegou) decide(n);
    else if (n.retry <= 0) vaiAoPonto(n);
    else if (n.falhas > 0) passeia(n); // sem caminho: fica por perto
  }

  function update(dt) {
    const dentro = ctx.mode === 'dentro';
    if (dentro) {
      acc += dt;
      if (acc < PASSO_DENTRO) return;
      dt = acc;
      acc = 0;
      pcx = pcz = -99;
    } else {
      acc = 0;
      px = ctx.player.pos.x; pz = ctx.player.pos.z;
      pcx = toCell(px); pcz = toCell(pz);
    }
    if (sujo) {
      sujo = false;
      // quem estava sem caminho tenta de novo logo (mas não a cada edição)
      for (const n of list) if (n.falhas > 0) n.retry = Math.min(n.retry, 2);
    }
    for (const n of list) {
      vive(n, dt);
      n.rot = dampAngle(n.rot, n.quer, 10, dt);
      n.group.rotation.y = n.rot;
      if (dentro) continue; // ninguém vê: sem animação
      const a = n.anim;
      a.speed = n.andando ? VEL : 0;
      a.air = n.andando && n.pulo && n.t > 0.1 && n.t < 0.9;
      a.talking = !n.andando && (n.talking || (!!n.acao && !!ATIVIDADES[n.acao].fala));
      n.rig.update(dt, a);
    }
  }

  // ---------- criação ----------
  function coloca(n, ponto) {
    const p = world.points[ponto] || world.spawn;
    const c = maisProxima(n, p.cx, p.cz) || [p.cx, p.cz];
    n.cx = n.nx = c[0];
    n.cz = n.nz = c[1];
    n.andando = false;
    n.pos.set(cellX(c[0]), world.topY(c[0], c[1]), cellZ(c[1]));
  }

  if (ctx.player && ctx.mode !== 'dentro') {
    pcx = toCell(ctx.player.pos.x);
    pcz = toCell(ctx.player.pos.z);
  }
  NPCS.forEach((data, k) => {
    const group = assets.make(data.model);
    const rig = createRig(group);
    const n = {
      id: data.id, data, rig, group, pos: group.position, rot: 0, talking: false,
      semente: 11 + k * 17, quer: 0, cx: 0, cz: 0, nx: 0, nz: 0,
      andando: false, pulo: false, t: 0, len: 1, sx: 0, sy: 0, sz: 0, tx: 0, ty: 0, tz: 0,
      item: -1, plano: null, chegou: false, falhas: 0, retry: 0, espera: 0,
      rota: null, ri: 0, depois: null, indo: false, preso: 0,
      acao: null, acaoT: 0, fora: false, acenou: false, lata: null,
      anim: { speed: 0, run: false, air: false, talking: false },
    };
    const mao = group.userData.parts?.handR;
    if (mao && data.agenda.some((a) => a.fazer.includes('regar')) && assets.has('can')) {
      n.lata = assets.make('can');
      n.lata.visible = false;
      mao.add(n.lata);
    }
    trocaPlano(n, itemAtual(n));
    coloca(n, n.plano.ponto); // já começa onde a agenda manda
    list.push(n);
    ctx.scene.add(group);
  });

  const marca = () => { sujo = true; };
  for (const e of ['terrain', 'object:add', 'object:remove', 'object:change']) events.on(e, marca);

  // o jogador dormiu: todos amanhecem em casa
  events.on('sleep', () => {
    if (ctx.mode !== 'dentro') return;
    for (const n of list) {
      if (n.talking) continue;
      paraAcao(n);
      paraRota(n);
      coloca(n, n.data.casa);
      n.item = -1;
    }
  });

  return {
    list,
    update,
    nearest(x, z, r) {
      let best = null, bd = r;
      for (const n of list) {
        const d = Math.hypot(n.pos.x - x, n.pos.z - z);
        if (d <= bd) { bd = d; best = n; }
      }
      return best;
    },
    /** Células em uso (inclui o destino de quem está no meio de um passo). */
    cells() {
      const out = [];
      for (const n of list) {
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
      n.espera = rand(1, 2);
    },
  };
}
