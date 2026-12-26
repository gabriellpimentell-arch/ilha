// Vizinhos: quem tem loja (e o prefeito) atende sempre no posto; os outros passeiam pela ilha, com agenda,
// caminhada por células e pequenas ações. Dados em data/npcs.js.
// As construções e o terreno mudam (pá, modo edição): nada do mapa fica guardado; ver "o que o mapa manda".
// Na história (contrato 1.0) só existe quem está na ilha: ver "quem está na ilha". Tudo o que é dela depende de `hist`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { N, WATER_Y, inMap, idx, cellX, cellZ, toCell, clamp, damp, dampAngle, hash, pick } from './core.js';
import { createRig } from './anim.js';
import { BUILDINGS, cellAt, doorOf, footprint, frontOf, yawOf } from './data/buildings.js';
import { AGENDA_ESPERA, NPCS, ATIVIDADES, BARRACAS } from './data/npcs.js';
import { curve } from './material.js';
import { usaTempo } from './data/dialogues.js';
import { criaJunta, foraDaTela } from './longe.js';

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
const ATENDE = 3; // m: no balcão, vira-se para quem chega
const LADO = 0.3; // m: na ponte, anda junto do corrimão da direita e sobra passagem para o jogador
const MOLHADO = 1.2; // na chuva todos apertam o passo
const SECO = ['regar', 'sentar']; // o que não se faz na chuva
const PULO = 4; // células: até onde pula, na primeira tentativa, para voltar à ilha se cavarem em volta
const MIUDO = [16, 15]; // m da câmera: além disso, orelhas e rabo entram na malha da cabeça e do corpo; volta ao chegar a 15
const PASSO_FORA = 0.1; // s entre poses de quem está perto, mas fora da tela
const PASSO_LONGE = 0.25; // s entre atualizações de quem ninguém vê
const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]]; // sul primeiro (lado da câmera)
const MUDANCA = 25; // s que o lojista tem para andar até a loja que ficou pronta
const FESTA = 9; // m: quem está perto comemora a construção pronta
const FOLGA_CORTE = 1.4; // m: a mesma folga que main.js dá a quem já está na cena, por causa do mundo curvo
const DEQUE = 0.065; // m: o deque do porto fica um tico acima do chão

const rand = (a, b) => a + Math.random() * (b - a);
const suave = (a, b, t) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const ehFlor = (o) => o.type.startsWith('flower_');
const ehPlanta = (o) => ehFlor(o) || o.type === 'horta' || (o.type === 'tree' && (o.stage ?? 2) < 2);

/** O "!" de quem quer falar: dourado, com contorno escuro (o próprio desenho inflado e do avesso), numa malha só. */
let marcaPronta = null;
function marcaDe() {
  if (marcaPronta) return marcaPronta;
  const pinta = (g, cor) => {
    const c = new THREE.Color(cor), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.deleteAttribute('uv');
    return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  };
  const partes = [
    new THREE.LatheGeometry([[0, 0.13], [0.035, 0.138], [0.05, 0.165], [0.085, 0.36], [0.08, 0.41], [0.05, 0.437], [0, 0.445]].map(([x, y]) => new THREE.Vector2(x, y)), 16),
    new THREE.SphereGeometry(0.056, 16, 12).translate(0, 0.056, 0),
  ];
  const geos = [];
  for (const g of partes) {
    const fora = g.clone(), p = fora.attributes.position, n = fora.attributes.normal, i = fora.index;
    for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) + n.getX(k) * 0.028, p.getY(k) + n.getY(k) * 0.028, p.getZ(k) + n.getZ(k) * 0.028);
    for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); }
    geos.push(pinta(g, '#ffcf5a'), pinta(fora, '#4a3a35'));
  }
  const geo = mergeGeometries(geos);
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += FOLGA_CORTE;
  return marcaPronta = { geo, mat: curve(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })) };
}

export function createNpcs(ctx) {
  const { world, events, assets, state } = ctx;
  const hist = ctx.historia?.ativa ? ctx.historia : null; // na vila, null: nada muda
  const list = [];
  let acc = 0;
  let dentro = false;
  let buscas = 0; // buscas de caminho que ainda cabem neste quadro
  let amanheceu = false;
  let vez = 0; // quem é atendido primeiro no quadro (rodízio)
  let sujo = false; // terreno ou objetos mudaram
  let velho = true; // o que foi calculado do mapa não vale mais
  let gente = false; // alguém chegou, ou o lugar de alguém ficou pronto
  let pcx = -99, pcz = -99; // célula do jogador (-99 quando está dentro de casa)
  let px = 0, pz = 0;

  // ---------- o que o mapa manda (refeito quando algo muda de lugar) ----------
  const evita = new Set(); // em frente às portas, balcões, porteira e placa: pode passar, não pode parar
  const terra = new Int16Array(N * N); // 1 = faz parte do maior pedaço de chão ligado
  const fila = new Int16Array(N * N);
  const lugares = new Map(); // ponto -> célula de verdade (o ponto pode ter virado água ou ficado ilhado)

  const pisa = (cx, cz) => inMap(cx, cz) && world.h(cx, cz) > 0 && !world.blocked(cx, cz);
  /** Onde um vizinho pode ficar; a porteira é só passagem, e assim o cercado fica para os bichos. */
  const valida = (cx, cz) => pisa(cx, cz) && world.objectAt(cx, cz)?.type !== 'porteira';
  const passa = hist ? pisa : valida; // na história a pessoa cerca o que quiser, até a casa de alguém: porteira liga os dois lados

  function confere() {
    if (!velho) return;
    velho = false;
    lugares.clear();
    evita.clear();
    const marca = (cx, cz) => { if (inMap(cx, cz)) evita.add(idx(cx, cz)); };
    for (const o of world.objects) {
      const def = BUILDINGS[o.type], [dx, dz] = frontOf(o);
      if (def && o.type !== 'fountain') {
        for (let i = -1; i <= 1; i++) for (let j = 0; j < 2; j++) marca(...cellAt(o, def.porta + i, def.d + j));
      } else if (o.type === 'porteira' || o.type === 'placa_ilha') {
        marca(o.cx + dx, o.cz + dz);
        marca(o.cx - dx, o.cz - dz);
      }
    }
    // o maior pedaço de chão ligado
    terra.fill(0);
    let maior = 0, dono = 0, cor = 0;
    for (let k = 0; k < N * N; k++) {
      if (terra[k] || !passa(k % N, Math.floor(k / N))) continue;
      let fim = 1;
      fila[0] = k;
      terra[k] = ++cor;
      for (let i = 0; i < fim; i++) {
        const cx = fila[i] % N, cz = (fila[i] - cx) / N;
        for (const [dx, dz] of DIRS) {
          const x = cx + dx, z = cz + dz;
          if (!inMap(x, z) || terra[idx(x, z)] || !passa(x, z) || !world.canStep(cx, cz, x, z)) continue;
          terra[idx(x, z)] = cor;
          fila[fim++] = idx(x, z);
        }
      }
      if (fim > maior) { maior = fim; dono = cor; }
    }
    for (let k = 0; k < N * N; k++) terra[k] = terra[k] === dono ? 1 : 0;
    if (hist) {
      for (const o of world.objects) if (o.type === 'porteira') terra[idx(o.cx, o.cz)] = 0;
      if (ctx.fazenda?.fechado) for (const [x, z] of ctx.fazenda.celulas) terra[idx(x, z)] = 0; // o cercado é dos bichos
    }
    for (const n of list) if (n.posto) instala(n);
  }
  const naIlha = (cx, cz) => inMap(cx, cz) && terra[idx(cx, cz)] === 1;

  /** Célula de um ponto da agenda; se ele não serve mais, a mais próxima da ilha. */
  function lugar(ponto) {
    if (lugares.has(ponto)) return lugares.get(ponto);
    const p = (hist ? pontoVivo(ponto) : world.points[ponto]) ?? world.spawn;
    let best = p, bd = Infinity;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const d = Math.hypot(x - p.cx, z - p.cz);
      if (d < bd && naIlha(x, z)) { bd = d; best = { cx: x, cz: z }; }
    }
    lugares.set(ponto, best);
    return best;
  }

  // ---------- lugares da história: onde quer que a pessoa os tenha posto ----------
  const prontas = (f) => world.buildings.filter((b) => !b.obj.obra && f(b.obj, b.def));
  const portoPronto = () => prontas((o) => o.type === 'porto')[0] ?? null;
  /** O lugar deste vizinho (loja ou casa), pronto ou em obra; null se o terreno ainda não foi posto. */
  const lugarDele = (n) => world.buildings.find(({ obj }) => (n.data.posto ? obj.type === n.data.posto : obj.dono === n.id)) ?? null;
  /** O canto com mais flores e horta: { cx, cz } ou null se ainda há poucas. */
  function canteiro() {
    const conta = new Map();
    let best = null;
    for (const o of world.objects) {
      if (!ehFlor(o) && o.type !== 'horta') continue;
      const k = (o.cx >> 2) * 99 + (o.cz >> 2), c = conta.get(k) ?? { n: 0, cx: o.cx, cz: o.cz };
      conta.set(k, c);
      if (++c.n > (best?.n ?? 2)) best = c;
    }
    return best;
  }
  /** Ponto da agenda na cidade que a pessoa inventou; sem o lugar de verdade, vale o do mapa. */
  function pontoVivo(nome) {
    const { points, objects } = world;
    let o = null;
    if (nome === 'chegada' || nome === 'pier' || nome === 'pierLeste') o = portoPronto()?.obj;
    else if (nome === 'praca') o = objects.find((a) => a.type === 'fountain') ?? objects.find((a) => a.type === 'placa_ilha');
    else if (nome === 'fazenda') o = prontas((a) => a.type === 'celeiro')[0]?.obj;
    else if (nome === 'jardim') return canteiro() ?? points.jardim ?? points.chegada;
    else if (nome === 'vila') { // a rua do dia: todos se encontram na frente da mesma construção
      const ruas = prontas((a, def) => def.acao && a.type !== 'porto');
      o = ruas[Math.floor(hash(state.day, 5, 3) * ruas.length)]?.obj;
    } else if (nome.startsWith('obra:')) {
      const b = lugarDele({ id: nome.slice(5), data: NPCS.find((d) => d.id === nome.slice(5)) });
      return b?.door ?? pontoVivo('chegada');
    }
    if (o) return BUILDINGS[o.type] ? doorOf(o) : o;
    return points[nome] ?? points.chegada;
  }
  /** Célula de onde este vizinho deve estar agora. */
  const destino = (n) => lugar(n.plano.ponto === 'obra' ? `obra:${n.id}` : n.plano.ponto);

  // ---------- células ----------
  function ocupada(n, cx, cz) {
    if (cx === pcx && cz === pcz) return true;
    for (const o of list) {
      if (o === n || o.posto) continue;
      if (o.cx === cx && o.cz === cz) return true;
      if (o.andando && o.nx === cx && o.nz === cz) return true;
    }
    return false;
  }
  const livre = (n, cx, cz) => valida(cx, cz) && !ocupada(n, cx, cz);
  const naoPara = (cx, cz) => evita.has(idx(cx, cz)) || world.isBridge(cx, cz); // o píer também é ponte

  /** Distância da célula ao jogador (infinita com ele dentro de casa). */
  const dist = (cx, cz) => (dentro ? Infinity : Math.hypot(cellX(cx) - px, cellZ(cz) - pz));

  /** Caminho no mundo, no máximo um por quadro (quem chama confere `buscas`). */
  function busca(n, cx, cz, limite) {
    buscas--;
    return world.path(n.cx, n.cz, cx, cz, limite);
  }

  /** Célula livre da ilha mais próxima de (cx,cz), fora das portas e pontes e, se der, das flores. */
  function livrePerto(n, cx, cz, raio, sorte = 0) {
    let best = null, bc = Infinity;
    for (let z = cz - raio; z <= cz + raio; z++) {
      for (let x = cx - raio; x <= cx + raio; x++) {
        if (!naIlha(x, z) || naoPara(x, z) || !livre(n, x, z)) continue;
        const custo = Math.hypot(x - cx, z - cz) + (world.objectAt(x, z) ? 0.8 : 0) + Math.random() * sorte;
        if (custo < bc) { bc = custo; best = [x, z]; }
      }
    }
    return best;
  }
  const maisProxima = (n, cx, cz) => livrePerto(n, cx, cz, RAIO) || livrePerto(n, cx, cz, 9) || livrePerto(n, cx, cz, N);

  // ---------- agenda ----------
  function itemAtual(n) {
    const m = state.minutes % 1440;
    const ag = n.agenda;
    let at = ag.length - 1;
    for (let i = 0; i < ag.length; i++) {
      const atraso = (hash(state.day, i, n.semente) - 0.5) * 30; // ±15 min, muda por dia
      if (m >= ag[i].h * 60 + atraso) at = i;
      else break;
    }
    return at;
  }

  function trocaPlano(n, i) {
    const a = n.agenda[i];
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

  /** Mostra só este modelo na mão (nenhum: mão vazia). */
  function segura(n, nome) {
    for (const k in n.itens) n.itens[k].visible = k === nome;
  }

  function paraAcao(n) {
    if (!n.acao) return;
    const def = ATIVIDADES[n.acao];
    n.acao = null;
    n.fora = false;
    segura(n, null);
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
    else if (def.alvo === 'gente') n.quer = ctx.cam?.yaw ?? 0; // de frente para a câmera
    segura(n, def.item);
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
    if (world.isBridge(cx, cz)) { n.tx -= Math.sign(cz - n.cz) * LADO; n.tz += Math.sign(cx - n.cx) * LADO; }
    n.len = Math.max(0.2, Math.hypot(n.tx - n.sx, n.tz - n.sz));
    n.pulo = Math.abs(n.ty - n.sy) > 0.1 || n.len > 1.6;
    n.t = 0;
    n.andando = true;
    olhaPara(n, n.tx, n.tz);
  }

  /** Avança o passo; devolve a sobra em metros ao terminar, ou -1. */
  function avanca(n, dt) {
    // jogador entrou na célula de destino: volta para a de onde saiu
    if (n.t < 0.5 && (n.nx !== n.cx || n.nz !== n.cz) && n.nx === pcx && n.nz === pcz && !world.isBridge(pcx, pcz) && livre(n, n.cx, n.cz)) {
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
      if (!world.canStep(n.cx, n.cz, x, z)) {
        paraRota(n); // o terreno mudou: recalcula daqui a pouco
        n.retry = Math.max(n.retry, 0.4);
        return;
      }
      const doJogador = x === pcx && z === pcz;
      // escondido, na frente de uma porta ou travado de novo e de novo: passa pelo outro vizinho; na ponte passa por todos, de lado
      const naPorta = naoPara(n.cx, n.cz), meio = n.ri < n.rota.length - 1;
      const atravessa = world.isBridge(x, z) || (!doJogador && (n.oculto || (meio && (n.travas >= 2 || naPorta || ocupada(n, n.cx, n.cz)))));
      if (!atravessa && ocupada(n, x, z)) {
        n.preso += dt;
        olhaPara(n, cellX(x), cellZ(z));
        if (n.preso > (naPorta ? 0.4 : 1.5)) { n.travas++; desvia(n); n.retry = naPorta ? 0 : rand(0.5, 1.5); }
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

  /** A célula virou água, ou puseram algo em cima: salta para a válida mais próxima. */
  function resgata(n) {
    paraAcao(n);
    paraRota(n);
    n.chegou = false;
    n.retry = 1;
    const c = maisProxima(n, n.cx, n.cz);
    if (!c) n.espera = 2;
    else if (Math.hypot(c[0] - n.cx, c[1] - n.cz) > PULO) poe(n, c[0], c[1]);
    else passo(n, c[0], c[1]);
  }

  // ---------- decisões ----------
  function chega(n) {
    n.chegou = true;
    n.falhas = 0;
    n.travas = 0;
    n.fora = false;
  }

  // ---------- quem atende: sempre no posto, de dia e de noite ----------
  /** O jogador está vendo a sala onde este vizinho está? */
  const vista = (n) => ctx.mode === 'dentro' && !!ctx.interior && ctx.interior === ctx.rooms.get(n.sala);

  /** Põe no lugar certo: atrás do balcão da sala, ou dentro da barraca, girando junto com ela. */
  function instala(n) {
    if (n.sala) {
      const room = ctx.rooms.get(n.sala);
      if (n.group.parent !== room.scene) { room.scene.add(n.group); room.setKeeper(n); }
      if (n.senta && !room.keeper.senta) n.rig.stop?.(); // a prefeitura ficou pronta: levanta do banquinho
      n.senta = !!room.keeper.senta;
      n.pos.set(room.keeper.x, n.senta ? room.keeper.y ?? 0.42 : 0, room.keeper.z);
      n.frente = room.keeper.rot;
    } else {
      const { obj } = world.building(n.posto) ?? {};
      if (!obj) return;
      const { w, d } = footprint(obj), { x, y, z } = BARRACAS[n.posto];
      const yaw = yawOf(obj), c = Math.cos(yaw), s = Math.sin(yaw);
      n.pos.set(cellX(obj.cx) + (w - 1) / 2 + x * c + z * s, world.topY(obj.cx, obj.cz) + y, cellZ(obj.cz) + (d - 1) / 2 - x * s + z * c);
      n.frente = yaw;
    }
    n.rot = n.quer = n.frente;
  }

  /** De frente para quem chega, mas nunca de costas para o balcão. */
  function olhaCliente(n, x, z) {
    const a = Math.atan2(x - n.pos.x, z - n.pos.z) - n.frente;
    n.quer = n.frente + clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.9, 0.9);
  }

  /** No banquinho, tudo o que ele faz é sem levantar: olha, acena com o braço, suspira. */
  function sentado(n, cliente, comSono, dt) {
    const { x, z } = ctx.player.pos;
    if (cliente) olhaCliente(n, x, z);
    else n.quer = n.frente;
    if (cliente && !n.acenou) { n.acenou = true; n.aceno = 1.7; n.rig.mood({ eyes: 'feliz', mouth: 'aberta' }, 1.6); }
    n.espera -= dt;
    if (n.espera > 0) return;
    n.espera = rand(7, 13);
    if (comSono) { if (cliente) n.rig.mood({ eyes: 'fechado', mouth: 'o' }, 1.4); } // bocejo
    else n.rig.mood(pick([{ eyes: 'triste', mouth: 'reta' }, { eyes: 'feliz', mouth: 'sorriso' }, { eyes: 'fechado', mouth: 'sorriso' }]), 1.8);
  }
  const giro = new THREE.Euler(), alvoQ = new THREE.Quaternion();
  /** O braço direito acena por cima da pose sentada. */
  function aceno(n, dt) {
    if (n.aceno <= 0) return;
    n.aceno -= dt;
    const braco = n.group.userData.parts.armR, k = suave(0, 0.3, n.aceno) * suave(0, 0.3, 1.7 - n.aceno);
    if (braco) braco.quaternion.slerp(alvoQ.setFromEuler(giro.set(-1.75, 0, -1.05 + 0.28 * Math.sin(n.aceno * 11))).multiply(n.bracoQ), k);
  }

  function atende(n, dt) {
    if (n.sala ? !vista(n) : dentro) { n.acenou = false; return; }
    const { x, z } = ctx.player.pos, dx = x - n.pos.x, dz = z - n.pos.z, d = Math.hypot(dx, dz);
    if (!n.sala) {
      n.oculto = d > (n.oculto ? VOLTA : SOME) && !n.talking;
      n.group.visible = !n.oculto;
      if (n.oculto) { n.acenou = false; return; }
    }
    const cliente = d < ATENDE && dx * Math.sin(n.frente) + dz * Math.cos(n.frente) > 0; // pela frente do balcão
    if (d > LONGE) n.acenou = false;
    const [h0, h1] = n.data.sono, h = (state.minutes / 60) % 24;
    const comSono = h0 > h1 ? h >= h0 || h < h1 : h >= h0 && h < h1;
    if (n.talking) olhaCliente(n, x, z);
    else if (n.senta) sentado(n, cliente, comSono, dt);
    else if (n.acao) {
      n.acaoT -= dt;
      if (n.acaoT <= 0) paraAcao(n);
    } else if (cliente && !n.acenou) {
      n.acenou = true;
      comeca(n, 'acenar', ctx.player.pos);
      olhaCliente(n, x, z);
    } else {
      if (cliente) olhaCliente(n, x, z);
      else n.quer = n.frente;
      n.espera -= dt;
      if (n.espera <= 0) {
        n.espera = rand(9, 16);
        if (!comSono) comeca(n, 'cheirar');
        else if (cliente) n.rig.mood({ eyes: 'fechado', mouth: 'o' }, 1.4); // bocejo
      }
    }
    // sem ninguém no balcão, cochila em pé: a cabeça vai caindo e volta
    const cochila = comSono && !cliente && !n.acao && !n.talking;
    n.sono = damp(n.sono, cochila ? 1 : 0, cochila ? 0.9 : 9, dt);
    if (cochila && n.sono > 0.5) n.rig.mood({ eyes: 'fechado' }, 0.2);
    if (n.senta && n.rig.playing !== 'sit') n.rig.play('sit');
    anima(n, dt);
    if (n.senta) aceno(n, dt);
    if (!n.sala) miudezas(n);
    if (n.sono > 0.01) {
      n.balanco = (n.balanco + dt / 5) % 1; // cai devagar e levanta depressa
      n.group.userData.parts.head?.rotateX(n.sono * (0.06 + 0.2 * suave(0, 0.8, n.balanco) * (1 - suave(0.86, 1, n.balanco))));
    }
  }

  // ---------- quem passeia ----------
  const chove = () => ctx.tempo?.clima === 'chuva' && !ctx.tempo.neve;
  /** Velocidade do vizinho; longe: trajeto comprido. */
  const ritmo = (n, longe) => (n.data.corre ? VEL_CORRE : (longe ? VEL_VIAGEM : VEL) * (n.data.ritmo ?? 1)) * (chove() ? MOLHADO : 1);

  function vaiAoPonto(n) {
    const p = destino(n);
    const c = livrePerto(n, p.cx, p.cz, RAIO, n.falhas ? 3 : 0) || maisProxima(n, p.cx, p.cz);
    if (c && c[0] === n.cx && c[1] === n.cz) { chega(n); return; }
    if (c && buscas <= 0) return; // fica para outro quadro
    const rota = c && busca(n, c[0], c[1]);
    if (rota && rota.length) {
      paraAcao(n);
      paraRota(n);
      n.rota = rota;
      n.indo = true;
      n.falhas = 0;
      n.vel = ritmo(n, rota.length > TRAJETO);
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
    if (!naIlha(n.cx, n.cz)) { // cavaram em volta: volta para a ilha num pulo só
      const perto = livrePerto(n, n.cx, n.cz, PULO + 2 * (n.falhas - 1)); // cada vez mais longe
      if (perto) { passo(n, perto[0], perto[1]); return; }
    }
    if (n.falhas >= 2 && n.plano.fazer.includes('dormir') && n.acao !== 'dormir' && !naoPara(n.cx, n.cz)) {
      comeca(n, 'dormir'); // dorme onde está, mas continua atento ao terreno
      n.fora = true;
    }
  }

  /** Escondido e atrasado: salta na rota até a última célula fora da vista. */
  function adianta(n) {
    let j = -1;
    for (let i = n.ri; i < n.rota.length; i++) {
      const [x, z] = n.rota[i];
      if (dist(x, z) <= PULA || !pisa(x, z)) break;
      j = i;
    }
    if (j < 0) return;
    poe(n, n.rota[j][0], n.rota[j][1]);
    n.ri = j + 1;
  }

  /** Passeio curto, célula a célula, sem busca de caminho. */
  function passeia(n) {
    const p = n.chegou ? destino(n) : null;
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
      if (!naoPara(ux, uz) && !world.objectAt(ux, uz)) break;
      rota.pop();
    }
    paraRota(n);
    n.vel = Math.min(VEL * MOLHADO, ritmo(n));
    if (rota.length) n.rota = rota;
    else if (naoPara(n.cx, n.cz)) { n.chegou = false; n.retry = 0.3; } // sai da frente da porta
    else n.espera = rand(2, 5);
  }

  /** Corridinha até um lugar sorteado em volta do ponto. */
  function corre(n) {
    const p = destino(n);
    if (buscas <= 0) return false;
    for (let k = 0; k < 6; k++) {
      const x = p.cx + Math.round(rand(-7, 7)), z = p.cz + Math.round(rand(-6, 6));
      if (Math.abs(x - n.cx) + Math.abs(z - n.cz) < 4 || naoPara(x, z) || !livre(n, x, z) || world.objectAt(x, z)) continue;
      const rota = busca(n, x, z, 400);
      if (!rota || rota.length > 24) return false;
      paraRota(n);
      n.rota = rota;
      n.vel = VEL_CORRE;
      return true;
    }
    return false;
  }

  /** Leva uma carta: vai até o lado da porta de uma construção por perto e acena para ela. */
  function entrega(n) {
    if (buscas <= 0) return false;
    const { obj, def } = pick(world.buildings);
    if (!def.acao || def.acao === 'portal' || def.acao === 'porto' || obj.obra) return false;
    const [x, z] = cellAt(obj, def.porta + pick([-2, 2]), def.d);
    if (!naIlha(x, z) || naoPara(x, z) || !livre(n, x, z)) return false;
    const rota = busca(n, x, z, 1600);
    if (!rota || rota.length < 2 || rota.length > 45) return false;
    paraRota(n);
    n.rota = rota;
    n.vel = ritmo(n, true);
    const [cx, cz] = cellAt(obj, def.porta, def.d - 1);
    n.depois = { nome: 'acenar', alvo: { x: cellX(cx), z: cellZ(cz) } };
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
      if (d < bd && livre(n, x, z) && !naoPara(x, z) && Math.abs(world.h(x, z) - world.h(o.cx, o.cz)) <= 1) { bd = d; lado = [x, z]; }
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
    let { fazer } = n.plano;
    if (ocupada(n, n.cx, n.cz) && desvia(n)) return; // dois na mesma célula
    if (naoPara(n.cx, n.cz)) { passeia(n); return; }
    if (fazer.includes('dormir')) { comeca(n, 'dormir'); return; }
    if (Math.random() < (n.data.corre ? 0.15 : 0.35)) { passeia(n); return; }
    if (n.data.neve && ctx.tempo?.neve && Math.random() < 0.3) { comeca(n, 'pular'); return; }
    if (chove()) fazer = fazer.filter((f) => !SECO.includes(f));
    const nome = Math.random() < 0.08 || !fazer.length ? pick(n.data.surpresas) : pick(fazer);
    const def = ATIVIDADES[nome];
    let ok = true;
    if (nome === 'passear') ok = false;
    else if (nome === 'correr') ok = corre(n);
    else if (nome === 'entregar') ok = entrega(n);
    else if (def.alvo === 'planta') ok = naPlanta(n, nome);
    else if (def.alvo === 'vizinho') {
      const o = list.find((v) => v !== n && !v.posto && v.chegou && !v.andando && !v.talking && !v.rota && !v.acao
        && Math.hypot(v.pos.x - n.pos.x, v.pos.z - n.pos.z) < 3.2);
      ok = !!o;
      if (o) { comeca(n, nome, o.pos); comeca(o, nome, n.pos); o.acaoT = n.acaoT; }
    } else comeca(n, nome);
    if (!ok) passeia(n);
  }

  // ---------- um vizinho ----------
  // ---------- quem está na ilha (só na história) ----------
  /** O lugar onde ele atende já existe? O prefeito atende sempre, até na ruína. */
  const temPosto = (data) => !!data.posto && (!hist || !!data.sempre || (hist.pronta(data.posto) && !!world.building(data.posto)));
  /** Enquanto não tem casa nem loja, espera por perto do cais; depois, a vida de sempre. */
  function agendaDe(data) {
    if (!hist || data.sempre) return data.agenda;
    const b = lugarDele({ id: data.id, data });
    return !data.posto && ((b && !b.obj.obra) || hist.fase(data.id) === 'mora') ? data.agenda : AGENDA_ESPERA;
  }

  /** Quem chegou passa a existir; quem ganhou casa muda de rotina; quem ganhou loja vai para ela. */
  function confereGente() {
    gente = false;
    NPCS.forEach((data, k) => {
      if (!hist.naIlha(data.id) || list.some((n) => n.id === data.id)) return;
      const n = cria(data, k);
      n.group.traverse((o) => {
        if (!o.isMesh || !o.frustumCulled) return;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        o.geometry.boundingSphere.radius += FOLGA_CORTE;
      });
      if (!n.posto) desembarca(n);
    });
    for (const n of list) {
      if (n.posto) continue;
      if (temPosto(n.data)) { if (!(n.muda > 0)) n.muda = MUDANCA; continue; }
      const ag = agendaDe(n.data);
      if (ag !== n.agenda) { n.agenda = ag; n.item = -1; } // vive() escolhe o plano novo
    }
  }

  /** Chega de barquinho: pula para a ponta do píer e vem andando até a terra. Sem porto, aparece no ponto de chegada. */
  function desembarca(n) {
    const c = world.cais?.() ?? null, o = c?.obj ?? portoPronto()?.obj;
    if (!o) {
      const p = lugar('chegada'), q = maisProxima(n, p.cx, p.cz) ?? [p.cx, p.cz];
      poe(n, q[0], q[1]);
      return;
    }
    const pier = [...(c?.pier ?? [])].reverse(), { d } = BUILDINGS.porto; // a cabaninha ocupa a esquerda do deque: passa pela direita
    n.desce = [...pier, cellAt(o, 2, 0), cellAt(o, 2, 1), cellAt(o, 2, d)];
    const [x, z] = n.desce.shift();
    poe(n, x, z);
    if (c?.vaga && ctx.barco?.ocupado) { // com o barquinho encostado, sai de dentro dele
      n.pos.set(cellX(c.vaga[0]), WATER_Y + 0.06, cellZ(c.vaga[1]));
      passo(n, x, z);
    }
    n.rot = n.quer = Math.atan2(cellX(n.desce[0][0]) - cellX(x), cellZ(n.desce[0][1]) - cellZ(z));
  }
  /** Um passo do desembarque; false quando já está em terra. */
  function descendo(n, dt) {
    while (n.desce?.length && n.desce[0][0] === n.cx && n.desce[0][1] === n.cz) n.desce.shift();
    if (!n.desce?.length) { n.desce = null; n.chegou = false; n.retry = 0; return false; }
    const [x, z] = n.desce[0];
    if (!dentro && x === pcx && z === pcz) { olhaPara(n, px, pz); return true; } // espera o jogador sair da frente
    passo(n, x, z);
    if (world.objectAt(x, z)?.type === 'porto') n.ty += DEQUE;
    return true;
  }

  /** Assume a loja que ficou pronta: daqui em diante só atende. */
  function assume(n) {
    paraAcao(n);
    paraRota(n);
    n.muda = n.festa = 0;
    n.desce = null;
    n.andando = n.oculto = n.acenou = false;
    n.posto = n.data.posto;
    n.sala = ctx.rooms?.has(n.posto) ? n.posto : null;
    n.group.visible = true;
    n.rig.stop?.();
    instala(n);
  }
  /** Loja pronta: anda até a porta e entra; escondido, ou se demorar, já está lá. */
  function mudaSe(n, dt) {
    n.muda -= dt;
    const d = world.building(n.data.posto)?.door;
    if (!d || dentro || n.oculto || n.muda <= 0 || (n.cx === d.cx && n.cz === d.cz)) { assume(n); return; }
    if (!n.rota && n.retry <= 0 && buscas > 0) {
      const rota = busca(n, d.cx, d.cz);
      paraRota(n);
      n.retry = 3;
      if (rota?.length) { n.rota = rota; n.vel = ritmo(n, true); }
    }
    if (n.rota) segue(n, dt);
  }

  /** "!" de quem tem algo novo a pedir (ou de quem uma missão manda procurar). */
  let olhaMarcas = 0, tempoM = 0;
  function marcas(dt) {
    tempoM += dt;
    olhaMarcas -= dt;
    if (olhaMarcas <= 0) {
      olhaMarcas = 0.5;
      for (const n of list) {
        const q = hist.missaoDe(n.id);
        n.marca = !!q && (!!q.nova || !!q.m?.metas?.some((m) => m.fala === n.id));
      }
    }
    for (const n of list) {
      n.marcaK = damp(n.marcaK, n.marca && !n.talking && !n.desce ? 1 : 0, 10, dt);
      if (n.marcaK < 0.02) { if (n.sinal) n.sinal.visible = false; continue; }
      if (!n.group.visible || (n.sala ? !vista(n) : dentro)) continue;
      if (!n.sinal) {
        const { geo, mat } = marcaDe();
        n.sinal = new THREE.Mesh(geo, mat);
        n.group.add(n.sinal);
      }
      const pula = Math.abs(Math.sin(tempoM * 2.6 + n.semente));
      n.sinal.visible = true;
      n.sinal.position.set(0, n.alto + 0.14 + 0.09 * pula - (n.senta ? 0.2 : 0), 0);
      n.sinal.scale.setScalar(n.marcaK * (1 + 0.05 * pula));
      n.sinal.rotation.y = 0.35 * Math.sin(tempoM * 1.6 + n.semente);
    }
  }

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
    if (n.desce && descendo(n, dt)) return;
    if (!pisa(n.cx, n.cz)) { resgata(n); return; }
    n.pos.y = damp(n.pos.y, world.topY(n.cx, n.cz), 14, dt);
    if (n.talking) { if (!dentro) olhaPara(n, px, pz); return; }

    const i = itemAtual(n);
    if (i !== n.item) trocaPlano(n, i);

    // nunca fica parado na célula do jogador (na ponte, passam lado a lado)
    if (n.cx === pcx && n.cz === pcz && !(n.rota && world.isBridge(pcx, pcz))) {
      paraAcao(n);
      n.chegou = false;
      n.retry = Math.max(n.retry, 2);
      desvia(n);
      return;
    }

    if (n.festa > 0 && !n.acao) { // construção pronta aqui perto: pulos de alegria
      n.festa--;
      comeca(n, 'pular', n.festeja);
      return;
    }
    if (n.muda > 0 && !n.festa && n.acao !== 'pular') {
      if (n.acao) paraAcao(n);
      mudaSe(n, dt);
      return;
    }

    // cumprimenta uma vez por aproximação (sem interromper regar, dormir...)
    const ocupado = n.acao && ATIVIDADES[n.acao].anim && n.acao !== 'sentar';
    if (pd < PERTO && !n.acenou && !ocupado && !naoPara(n.cx, n.cz)) {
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
      n.espera = n.rota || naoPara(n.cx, n.cz) ? 0.2 : rand(2, 5);
      return;
    }
    if (naoPara(n.cx, n.cz) || ocupada(n, n.cx, n.cz)) { // aqui não se espera: sai logo
      n.espera = 0;
      if (!n.falhas) n.retry = Math.min(n.retry, 0.3);
      if (!n.rota) n.chegou = false;
    }
    if (n.espera > 0) {
      n.espera -= dt;
      if (pd < PERTO) olhaPara(n, px, pz);
      return;
    }

    if (n.rota) {
      if (n.data.distraido && !n.oculto && Math.random() < 0.05 && !naoPara(n.cx, n.cz) && !world.objectAt(n.cx, n.cz)) {
        n.quer = n.rot + rand(-1.6, 1.6); // parou no meio do caminho: viu alguma coisa
        n.espera = rand(1.5, 3);
        return;
      }
      if (n.oculto && n.indo && n.atraso > ATRASO) adianta(n);
      segue(n, dt);
      if (n.andando) {
        if (sobra > 0) n.t = Math.min(0.9, sobra / n.len);
        return;
      }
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

  /** De longe, orelhas e rabo são desenhados junto com a cabeça e o corpo. */
  function miudezas(n) {
    const m = n.pos.distanceTo(ctx.camera.position) > MIUDO[n.miudo ? 1 : 0];
    if (m === n.miudo) return;
    n.miudo = m;
    n.cabeca(m ? 'earL,earR' : '');
    n.corpo(m ? 'tail' : '');
  }

  function anima(n, dt) {
    n.rot = dampAngle(n.rot, n.quer, 10, dt);
    n.group.rotation.y = n.rot;
    const a = n.anim;
    a.speed = n.andando ? n.vel : 0;
    a.run = n.andando && n.vel >= VEL_CORRE;
    a.air = n.andando && n.pulo && n.t > 0.1 && n.t < 0.9;
    a.talking = !n.andando && (n.talking || (!!n.acao && !!ATIVIDADES[n.acao].fala));
    n.rig.update(dt, a);
  }

  function update(dt) {
    dentro = ctx.mode === 'dentro';
    confere();
    if (hist) { if (gente) confereGente(); marcas(dt); }
    for (const n of list) if (n.posto) atende(n, dt);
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
      for (const n of list) {
        if (n.posto || n.talking) continue;
        if (n.muda > 0) { assume(n); continue; }
        n.desce = null;
        trocaPlano(n, itemAtual(n));
        coloca(n);
      }
    }
    if (sujo) {
      sujo = false;
      // quem estava sem caminho tenta de novo logo (mas não a cada edição)
      for (const n of list) if (n.falhas > 0) n.retry = Math.min(n.retry, 2);
    }
    vez = list.length ? (vez + 1) % list.length : 0;
    for (let i = 0; i < list.length; i++) {
      const n = list[(vez + i) % list.length];
      if (n.posto) continue;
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
        n.semPose += dt;
        if (n.semPose < PASSO_FORA && !n.talking && foraDaTela(ctx.camera, n.pos)) continue;
        anima(n, Math.min(n.semPose, PASSO_LONGE));
        n.semPose = 0;
        miudezas(n);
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

  /** Põe onde a agenda manda. */
  function coloca(n) {
    const p = destino(n);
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
      for (const f of [...a.fazer, ...(a.ou?.fazer ?? []), ...data.surpresas]) if (ATIVIDADES[f].item) nomes.add(ATIVIDADES[f].item);
    }
    return nomes;
  }

  function cria(data, k) {
    const group = assets.make(assets.has(data.model) ? data.model : 'coelho');
    const rig = createRig(group);
    const n = {
      id: data.id, data, rig, group, pos: group.position, rot: 0, talking: false,
      semente: 11 + k * 17, agenda: agendaDe(data), quer: 0, cx: 0, cz: 0, nx: 0, nz: 0,
      andando: false, pulo: false, t: 0, len: 1, sx: 0, sy: 0, sz: 0, tx: 0, ty: 0, tz: 0,
      posto: temPosto(data) ? data.posto : null, sala: temPosto(data) && ctx.rooms?.has(data.posto) ? data.posto : null, frente: 0, sono: 0, balanco: 0, // quem atende
      senta: false, aceno: 0, bracoQ: null, // atende sentado (banquinho do prefeito)
      marca: false, marcaK: 0, sinal: null, alto: 1.35, muda: 0, festa: 0, festeja: null, desce: null, // história: "!", mudança para a loja, comemoração, desembarque
      item: -1, plano: null, chegou: false, falhas: 0, retry: 0, espera: 0,
      rota: null, ri: 0, depois: null, indo: false, preso: 0, travas: 0, vel: VEL, atraso: 0,
      acao: null, acaoT: 0, fora: false, acenou: false, itens: {},
      semPose: 0, miudo: false, cabeca: null, corpo: null,
      oculto: false, acc: (k / NPCS.length) * PASSO_LONGE, // cada um no seu quadro
      anim: { speed: 0, run: false, air: false, talking: false },
    };
    n.cabeca = criaJunta(group, 'head', ['earL,earR']);
    n.corpo = criaJunta(group, 'body', ['tail']);
    if (hist) {
      n.alto = new THREE.Box3().setFromObject(group).max.y;
      n.bracoQ = group.userData.parts?.armR?.quaternion.clone();
    }
    const mao = group.userData.parts?.handR;
    for (const nome of mao ? itensDe(data) : []) {
      if (!assets.has(nome)) continue;
      const o = n.itens[nome] = assets.make(nome);
      o.visible = false;
      mao.add(o);
    }
    trocaPlano(n, itemAtual(n));
    list.push(n);
    if (!n.sala) ctx.scene.add(group);
    return n;
  }
  NPCS.forEach((data, k) => { if (!hist || hist.naIlha(data.id)) cria(data, k); }); // na história, quem não chegou não existe

  confere(); // também põe no posto quem atende
  for (const n of list) if (!n.posto) coloca(n); // já começam onde a agenda manda
  if (ctx.tempo) usaTempo(ctx.tempo);

  /** Está no mesmo lugar que o jogador (lá fora ou na mesma sala)? */
  const aqui = (n) => (n.sala ? vista(n) : ctx.mode === 'fora');

  const marca = () => { sujo = velho = true; };
  for (const e of ['terrain', 'object:add', 'object:remove', 'object:change', 'object:move']) events.on(e, marca);

  // o jogador dormiu: todos amanhecem onde a agenda manda (o relógio pode mudar só depois do evento)
  events.on('sleep', () => { amanheceu = true; });

  if (hist) {
    velho = true; // o cercado dos bichos só existe depois de nós: confere de novo no primeiro quadro
    for (const e of ['chegada', 'historia', 'sleep']) events.on(e, () => { gente = true; });
    events.on('object:change', ({ obj }) => { if (BUILDINGS[obj.type]) gente = true; });
    events.on('day', () => { lugares.clear(); }); // a rua do dia muda
    events.on('obra', ({ obj, fase }) => {
      if (fase !== 'pronta') return;
      gente = true;
      const { w, d } = footprint(obj), at = { x: cellX(obj.cx) + (w - 1) / 2, z: cellZ(obj.cz) + (d - 1) / 2 };
      for (const n of list) {
        if (n.posto || n.oculto || n.talking || n.desce || dentro || Math.hypot(n.pos.x - at.x, n.pos.z - at.z) > FESTA) continue;
        paraAcao(n);
        paraRota(n);
        n.festa = 3;
        n.festeja = at;
      }
    });
  }

  return {
    list,
    update,
    here: aqui,
    nearest(x, z, r) {
      let best = null, bd = r;
      for (const n of list) {
        // o vendedor da barraca alcança por cima do balcão
        const d = aqui(n) ? Math.hypot(n.pos.x - x, n.pos.z - z) - (n.posto && !n.sala ? 0.4 : 0) : Infinity;
        if (d <= bd) { bd = d; best = n; }
      }
      return best;
    },
    /** Células em uso (inclui o destino de quem está no meio de um passo). */
    cells() {
      const out = [];
      for (const n of list) {
        if (n.posto) continue;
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
      if (n.posto) olhaCliente(n, ctx.player.pos.x, ctx.player.pos.z);
      else if (!n.andando) olhaPara(n, ctx.player.pos.x, ctx.player.pos.z);
    },
    /** Quem atende nesta construção (barraca ou sala), ou null. */
    atendente: (type) => list.find((n) => n.posto === type) ?? null,
    /** O jogador saiu do modo edição: a ilha pode ter mudado inteira. Todos vão para onde estariam a esta hora. */
    volta() {
      velho = true;
      confere();
      sujo = false;
      if (ctx.mode !== 'dentro') { pcx = toCell(ctx.player.pos.x); pcz = toCell(ctx.player.pos.z); }
      for (const n of list) if (!n.posto) n.cx = n.cz = n.nx = n.nz = -99; // ninguém guarda lugar
      for (const n of list) {
        n.talking = n.acenou = false;
        if (n.posto) continue;
        n.desce = null;
        if (n.muda > 0) { assume(n); continue; }
        trocaPlano(n, itemAtual(n));
        coloca(n);
        n.chegou = true;
      }
    },
    endTalk(n) {
      n.talking = false;
      n.espera = n.posto ? rand(9, 16) : rand(1, 2);
    },
  };
}
