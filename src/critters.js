// Criaturas: 12 espécies coletáveis, cada uma na sua área. Fogem do jogador e aceitam terreno mudando.
import * as THREE from 'three';
import { N, KINDS, WATER_Y, isGrass, inMap, idx, cellX, cellZ, toCell, clamp, damp, dampAngle } from './core.js';
import { isBuilding } from './data/buildings.js';
import { curve, curveUniform, focusUniform } from './material.js';
import { criaJunta } from './longe.js';

const LONGE = 18; // m: além disso a criatura fica invisível e parada
const MIUDO = 13; // m da câmera: além disso, pernas em movimento não se notam
const PERNAS = 'legL,legR', TUDO = 'legL,legR,wingL,wingR';
const LIMITE = N / 2 - 2.5; // voadores não passam daqui
const PATO_Y = WATER_Y - 0.075; // boia com a barriga na água
const MAX_EXTRAS = 8; // soltas pelo jogador além da população normal
const AREIAS = new Set(['areia', 'areia_rosa'].map((id) => KINDS.findIndex((k) => k.id === id)));
const FOLHAS = KINDS.findIndex((k) => k.id === 'folhas'); // chão de bosque, como a grama
const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]];
const ALTURA = { porto: 2.3, poste_torto: 1.7, bancada: 1, coluna_caida: 0.5 }; // m: por onde os voadores passam (história)
const rand = (a, b) => a + Math.random() * (b - a);

// jeito: nada | anda | ave | voa. area: lista de células onde nasce e anda.
// n: quantas no mapa. vel/fuga: m/s. arco: altura do pulinho. plano: não troca de nível.
// quando: 'dia' ou 'noite' (sem o campo: sempre).
const ESPECIES = {
  pato: { n: 2, jeito: 'nada', area: 'lago' },
  caranguejo: { n: 3, jeito: 'anda', area: 'areia', vel: 0.7, fuga: 2.8, pausa: [1, 4], arco: 0 },
  sapo: { n: 1, jeito: 'anda', area: 'margem', vel: 1.8, fuga: 2.8, pausa: [1.5, 5], arco: 0.35 },
  besouro: { n: 1, jeito: 'anda', area: 'bosque', vel: 0.35, fuga: 0.9, pausa: [1, 4], arco: 0, plano: true },
  caracol: { n: 1, jeito: 'anda', area: 'bosque', vel: 0.11, fuga: 0, pausa: [2, 6], arco: 0, plano: true },
  joaninha: { n: 1, jeito: 'anda', area: 'floral', vel: 0.3, fuga: 2.6, pausa: [1, 4], arco: 0, plano: true, quando: 'dia' },
  passarinho: { n: 3, jeito: 'ave', area: 'livre', quando: 'dia' },
  borboleta: { n: 3, jeito: 'voa', area: 'floral', vel: 0.9, fuga: 2.4, alto: 0.9, onda: 0.5, bate: 20, asa: 0.9, quando: 'dia' },
  borboleta_azul: { n: 1, jeito: 'voa', area: 'floral', vel: 1.1, fuga: 2.7, alto: 1.05, onda: 0.6, bate: 16, asa: 1, quando: 'dia' },
  abelha: { n: 1, jeito: 'voa', area: 'floral', vel: 1.2, fuga: 2.3, alto: 0.8, onda: 0.3, bate: 70, asa: 0.45, quando: 'dia' },
  libelula: { n: 1, jeito: 'voa', area: 'agua', vel: 2, fuga: 3, alto: 0.75, onda: 0, bate: 55, asa: 0.3 },
  vagalume: { n: 5, jeito: 'voa', area: 'noturna', vel: 0.5, fuga: 1.6, alto: 0.95, onda: 0.35, bate: 45, asa: 0.5, quando: 'noite' },
};

// ---------- brilho do vagalume (sem luz de verdade) ----------
let matLuz = null, matHalo = null;
function materiaisDeLuz() {
  if (matLuz) return;
  matLuz = curve(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  matHalo = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uCurve: curveUniform, uFocus: focusUniform, cor: { value: new THREE.Color('#ffd84a') } },
    vertexShader: `uniform float uCurve; uniform float uFocus; varying float vF;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vF = max(0.0, dot(normalize(normalMatrix * normal), normalize(-p.xyz)));
        float d = max(0.0, -p.z - uFocus);
        p.y -= uCurve * d * d;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform vec3 cor; varying float vF;
      void main() { gl_FragColor = vec4(cor, vF * vF * vF * 0.6); }`,
  });
}

/** Nuvenzinha de "puf": bolinhas numa malha instanciada só. */
function criaPuf(scene) {
  const MAX = 24;
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.07, 1), curve(new THREE.MeshBasicMaterial({ color: '#fffaf0' })), MAX,
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  const m = new THREE.Matrix4();
  const p = [];
  for (let i = 0; i < MAX; i++) p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 1 });
  let prox = 0;
  scene.add(mesh);
  return {
    solta(x, y, z) {
      for (let i = 0; i < 8; i++) {
        const q = p[prox];
        prox = (prox + 1) % MAX;
        const a = (i / 8) * Math.PI * 2;
        q.x = x; q.y = y + 0.1; q.z = z;
        q.vx = Math.sin(a) * rand(0.7, 1.1); q.vz = Math.cos(a) * rand(0.7, 1.1); q.vy = rand(0.3, 0.9);
        q.t = 0;
      }
      mesh.visible = true;
    },
    update(dt) {
      if (!mesh.visible) return;
      let vivos = 0;
      for (let i = 0; i < MAX; i++) {
        const q = p[i];
        q.t = Math.min(1, q.t + dt / 0.45);
        if (q.t < 1) vivos++;
        const k = 1 - q.t;
        q.x += q.vx * k * dt; q.y += q.vy * k * dt; q.z += q.vz * k * dt;
        const e = Math.sin(Math.PI * Math.min(1, q.t * 0.8 + 0.2)) * 1.1;
        m.makeScale(e, e, e).setPosition(q.x, q.y, q.z);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = vivos > 0;
    },
  };
}

export function createCritters(ctx) {
  const { world, events, assets } = ctx;
  const puf = criaPuf(ctx.scene);
  let tempo = 0;
  let sujo = true;
  let espera = 0; // junta várias edições numa só recontagem
  let px = 0, py = 0, pz = 0, velJog = 0;
  let raio = 0; // distância em que fogem agora
  let noite = false;

  const todos = []; // toda criatura criada, presente ou não
  const list = []; // só as presentes no mapa

  // ---------- leitura do mapa ----------
  function novaArea() {
    return { cel: new Int16Array(N * N), n: 0, tem: new Uint8Array(N * N) };
  }
  const areas = {
    lago: novaArea(), areia: novaArea(), margem: novaArea(), bosque: novaArea(),
    floral: novaArea(), livre: novaArea(), agua: novaArea(), noturna: novaArea(),
  };
  const listaAreas = Object.values(areas);
  const visto = new Uint8Array(N * N);
  const fila = new Int16Array(N * N);
  const arvores = new Uint8Array(N * N); // árvores a até 3 células
  const flores = [];

  function poeNaArea(a, k) {
    if (a.tem[k]) return;
    a.tem[k] = 1;
    a.cel[a.n++] = k;
  }
  const chao = (cx, cz) => inMap(cx, cz) && world.h(cx, cz) > 0 && !world.blocked(cx, cz);
  /** Chama poe em volta de (cx,cz), só onde dá para pisar. */
  function emVolta(a, cx, cz, r) {
    for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) if (chao(x, z)) poeNaArea(a, idx(x, z));
  }
  const ehArvore = (o) => o.corte === undefined && ((o.type === 'tree' && o.stage === 2) || o.type === 'palm' || o.type === 'pine'); // cortada, só sobra o toco

  function leMapa() {
    sujo = false;
    for (const a of listaAreas) { a.n = 0; a.tem.fill(0); }
    visto.fill(0);
    arvores.fill(0);
    flores.length = 0;

    for (const o of world.objects) {
      if (o.type.startsWith('flower_') && (o.stage ?? 1) >= 1) {
        flores.push(o);
        emVolta(areas.floral, o.cx, o.cz, 1);
      } else if (ehArvore(o)) {
        for (let z = Math.max(0, o.cz - 3); z <= Math.min(N - 1, o.cz + 3); z++) {
          for (let x = Math.max(0, o.cx - 3); x <= Math.min(N - 1, o.cx + 3); x++) arvores[idx(x, z)]++;
        }
      }
    }

    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        const k = idx(x, z);
        if (world.h(x, z) > 0) {
          if (!chao(x, z)) continue;
          const piso = world.kind(x, z);
          if (AREIAS.has(piso)) poeNaArea(areas.areia, k);
          else if (isGrass(piso) || piso === FOLHAS) {
            if (!world.objectAt(x, z)) poeNaArea(areas.livre, k);
            if (arvores[k] >= 3) poeNaArea(areas.bosque, k);
          }
          continue;
        }
        if (visto[k]) continue;
        // grupo de água que não toca a borda do mapa = lago (3+ células)
        let fim = 1, mar = false;
        fila[0] = k;
        visto[k] = 1;
        for (let i = 0; i < fim; i++) {
          const ax = fila[i] % N, az = (fila[i] - ax) / N;
          if (ax === 0 || az === 0 || ax === N - 1 || az === N - 1) mar = true;
          for (const d of DIRS) {
            const bx = ax + d[0], bz = az + d[1];
            if (!inMap(bx, bz) || visto[idx(bx, bz)] || world.h(bx, bz) > 0) continue;
            visto[idx(bx, bz)] = 1;
            fila[fim++] = idx(bx, bz);
          }
        }
        if (!mar && fim >= 3) {
          for (let i = 0; i < fim; i++) {
            const ax = fila[i] % N, az = (fila[i] - ax) / N;
            poeNaArea(areas.agua, fila[i]);
            if (!world.objectAt(ax, az)) poeNaArea(areas.lago, fila[i]);
          }
        }
      }
    }
    // poucas árvores juntas: vale perto de qualquer uma
    if (areas.bosque.n < 6) {
      for (let k = 0; k < N * N; k++) {
        const x = k % N, z = (k - x) / N;
        if (arvores[k] && chao(x, z) && isGrass(world.kind(x, z))) poeNaArea(areas.bosque, k);
      }
    }
    for (let i = 0; i < areas.lago.n; i++) {
      const x = areas.lago.cel[i] % N;
      emVolta(areas.margem, x, (areas.lago.cel[i] - x) / N, 1);
    }
    for (let i = 0; i < areas.margem.n; i++) {
      poeNaArea(areas.agua, areas.margem.cel[i]);
      poeNaArea(areas.noturna, areas.margem.cel[i]);
    }
    for (let i = 0; i < areas.bosque.n; i++) poeNaArea(areas.noturna, areas.bosque.cel[i]);
  }

  const distJog = (x, z) => Math.hypot(x - px, z - pz);
  const distCel = (k) => distJog(cellX(k % N), cellZ(Math.floor(k / N)));
  const naArea = (a, x, z) => inMap(x, z) && a.tem[idx(x, z)] === 1;

  function temIgualPerto(c, x, z) {
    for (const o of list) if (o !== c && o.model === c.model && Math.hypot(o.pos.x - x, o.pos.z - z) < 4) return true;
    return false;
  }

  /** Sorteia uma célula da área entre min e max metros do jogador; -1 se não achar. */
  function sorteia(c, min, max) {
    const a = areas[c.esp.area];
    if (!a.n) return -1;
    for (let i = 0; i < 16; i++) {
      const k = a.cel[Math.floor(Math.random() * a.n)];
      const d = distCel(k);
      if (d < min || d > max || (i < 10 && temIgualPerto(c, cellX(k % N), cellZ(Math.floor(k / N))))) continue;
      return k;
    }
    if (max < 999) return -1;
    let best = -1, bd = min; // sem sorte: a mais longe, se passar do mínimo
    for (let i = 0; i < a.n; i++) {
      const d = distCel(a.cel[i]);
      if (d >= bd) { bd = d; best = a.cel[i]; }
    }
    return best;
  }

  // ---------- base comum ----------
  function cria(model, extra = false) {
    const g = assets.make(model);
    const parts = g.userData.parts || {};
    const base = {};
    for (const k in parts) {
      const r = parts[k].rotation;
      base[k] = { x: r.x, y: r.y, z: r.z };
    }
    if (parts.glow) {
      materiaisDeLuz();
      parts.glow.material = matLuz;
      if (parts.halo) parts.halo.material = matHalo;
      parts.glow.castShadow = false;
    }
    const junta = criaJunta(g, 'body', [PERNAS, TUDO]);
    g.visible = false;
    ctx.scene.add(g);
    const c = {
      model, esp: ESPECIES[model], g, parts, base, junta, pos: g.position, extra,
      presente: false, volta: 0, min: 3, saindo: false, parte: 0, calmo: 0, migra: rand(5, 20),
      rot: rand(-3, 3), quer: 0, esc: 0, escQuer: 0, fase: rand(0, 6),
      cx: 0, cz: 0, nx: 0, nz: 0, modo: 'parado', espera: rand(0.5, 2), preso: 0, d: 99,
      movendo: false, corre: false, t: 0, dur: 1, arco: 0, sx: 0, sy: 0, sz: 0, tx: 0, ty: 0, tz: 0,
      flor: null, temAlvo: false, ax: 0, az: 0, susto: 0,
    };
    todos.push(c);
    return c;
  }

  function entra(c) {
    c.presente = true;
    c.saindo = false;
    c.parte = 0;
    c.calmo = 0;
    c.movendo = false;
    c.modo = 'parado';
    c.preso = 0;
    c.susto = 0;
    c.flor = null;
    c.temAlvo = false;
    c.espera = rand(0.5, 2);
    c.escQuer = 1;
    if (!list.includes(c)) list.push(c);
  }

  /** Encolhe e some; tenta renascer depois de t segundos a pelo menos `min` metros do jogador. */
  function sai(c, t, min = 4) {
    if (c.saindo || !c.presente) return;
    c.saindo = true;
    c.escQuer = 0;
    c.volta = t;
    c.min = min;
  }

  function sumiu(c) {
    c.presente = false;
    c.saindo = false;
    c.esc = c.escQuer = 0;
    c.g.visible = false;
    c.flor = null;
    const i = list.indexOf(c);
    if (i >= 0) list.splice(i, 1);
    if (c.extra) {
      ctx.scene.remove(c.g);
      todos.splice(todos.indexOf(c), 1);
    }
  }

  const naHora = (c) => !c.esp.quando || (c.esp.quando === 'noite') === noite;

  /** Gira uma parte em relação ao repouso; ignora se não existir. */
  function gira(c, nome, eixo, v) {
    const p = c.parts[nome];
    if (p) p.rotation[eixo] = c.base[nome][eixo] + v;
  }
  function asas(c, v) {
    gira(c, 'wingL', 'z', v);
    gira(c, 'wingR', 'z', -v);
  }

  function vai(c, x, y, z, vel, arco = 0) {
    c.sx = c.pos.x; c.sy = c.pos.y; c.sz = c.pos.z;
    c.tx = x; c.ty = y; c.tz = z;
    c.dur = Math.max(0.15, Math.hypot(x - c.sx, z - c.sz) / vel);
    c.arco = arco;
    c.t = 0;
    c.movendo = true;
    c.quer = Math.atan2(x - c.sx, z - c.sz);
  }

  /** Devolve true quando chega. */
  function avanca(c, dt) {
    c.t = Math.min(1, c.t + dt / c.dur);
    const t = c.t;
    c.pos.x = c.sx + (c.tx - c.sx) * t;
    c.pos.z = c.sz + (c.tz - c.sz) * t;
    c.pos.y = c.sy + (c.ty - c.sy) * t + c.arco * 4 * t * (1 - t);
    if (t < 1) return false;
    c.movendo = false;
    return true;
  }

  function poe(c, cx, cz, x, y, z) {
    c.cx = c.nx = cx;
    c.cz = c.nz = cz;
    c.pos.set(x, y, z);
  }

  /** Ponto dentro da célula: fora do meio, para não atravessar flor ou concha. */
  function desvio(cx, cz) {
    const v = rand(0.2, 0.3);
    return world.objectAt(cx, cz) ? (Math.random() < 0.5 ? -v : v) : rand(-0.28, 0.28);
  }

  // Vizinha escolhida por vizinha() (evita criar arrays)
  let vx = 0, vz = 0;
  const DE = { nada: (c, x, z) => naArea(areas.lago, x, z) && world.h(x, z) === 0,
    ave: (c, x, z) => chao(x, z) && world.canStep(c.cx, c.cz, x, z),
    anda: (c, x, z) => naArea(areas[c.esp.area], x, z) && chao(x, z) && world.canStep(c.cx, c.cz, x, z)
      && (!c.esp.plano || world.h(x, z) === world.h(c.cx, c.cz)) };
  /** Vizinha aceita: ao acaso, ou a mais longe do jogador (false se nenhuma afasta). */
  function vizinha(c, fugindo) {
    const ok = DE[c.esp.jeito];
    let bd = fugindo ? distJog(cellX(c.cx), cellZ(c.cz)) : -1, achou = false;
    for (const dir of DIRS) {
      const x = c.cx + dir[0], z = c.cz + dir[1];
      if (!ok(c, x, z)) continue;
      const d = fugindo ? distJog(cellX(x), cellZ(z)) : Math.random();
      if (d > bd) { bd = d; vx = x; vz = z; achou = true; }
    }
    return achou;
  }

  function aplica(c, dt) {
    c.esc = damp(c.esc, c.escQuer, c.saindo ? 9 : 6, dt);
    c.g.visible = c.esc > 0.03;
    c.g.scale.setScalar(Math.max(0.03, c.esc));
    c.rot = dampAngle(c.rot, c.quer, 9, dt);
    c.g.rotation.y = c.rot;
    // pernas e asas paradas (ou pernas longe) são desenhadas junto com o corpo
    const pernas = (parada(c, 'legL') && parada(c, 'legR')) || c.pos.distanceTo(ctx.camera.position) > MIUDO;
    c.junta(!pernas ? '' : c.parts.wingL && parada(c, 'wingL') && parada(c, 'wingR') ? TUDO : PERNAS);
  }
  /** A peça está na posição de repouso (ou não existe)? */
  function parada(c, nome) {
    const p = c.parts[nome], b = c.base[nome];
    return !p || Math.abs(p.rotation.x - b.x) + Math.abs(p.rotation.y - b.y) + Math.abs(p.rotation.z - b.z) < 0.02;
  }

  const foge = (c) => c.d < raio && c.calmo <= 0 && !c.saindo;

  // ---------- nascer ----------
  /** Devolve false se não houver lugar agora. */
  function nasce(c, min, max = 999) {
    if (!naHora(c)) return false;
    const { jeito } = c.esp;
    if (c.esp.area === 'floral' && !flores.length) return false;
    const k = sorteia(c, min, max);
    if (k < 0) return false;
    const cx = k % N, cz = (k - cx) / N;
    if (jeito === 'nada') {
      if (world.h(cx, cz) > 0) return false;
      entra(c);
      poe(c, cx, cz, cellX(cx), PATO_Y, cellZ(cz));
    } else if (jeito === 'voa') {
      entra(c);
      poe(c, cx, cz, cellX(cx), topo(cellX(cx), cellZ(cz)) + 1, cellZ(cz));
    } else {
      if (!chao(cx, cz)) return false;
      entra(c);
      poe(c, cx, cz, cellX(cx) + desvio(cx, cz), world.topY(cx, cz), cellZ(cz) + desvio(cx, cz));
      if (jeito === 'ave') { // chega voando
        const a = rand(-3.1, 3.1), { x, y, z } = c.pos;
        c.pos.set(x + Math.sin(a) * 6, y + 4, z + Math.cos(a) * 6);
        c.modo = 'volta';
        vai(c, x, y, z, 4);
        c.rot = c.quer;
      }
    }
    c.d = distJog(c.pos.x, c.pos.z);
    return true;
  }

  // ---------- pato ----------
  function patoVoa(c) {
    if (c.saindo) return;
    const k = sorteia(c, 3, 999);
    if (k < 0 || k === idx(c.cx, c.cz)) {
      if (!areas.lago.n) sai(c, rand(8, 15)); // acabou o lago
      else { c.movendo = false; c.modo = 'parado'; c.espera = 1; c.preso++; }
      if (c.preso > 3) sai(c, rand(5, 10));
      return;
    }
    c.modo = 'voa';
    c.preso = 0;
    c.nx = k % N; c.nz = (k - c.nx) / N;
    const x = cellX(c.nx), z = cellZ(c.nz);
    const d = Math.hypot(x - c.pos.x, z - c.pos.z);
    vai(c, x, PATO_Y, z, 3.5, d > 5 ? 4.5 : 1.5); // voo longo passa por cima de casa e árvore
  }

  function upNada(c, dt) {
    const nada = DE.nada;
    if (c.parte > 0) c.pos.y = damp(c.pos.y, Math.max(PATO_Y, world.topY(c.cx, c.cz)), 10, dt); // solto fora do lago
    else if (c.movendo) {
      if (!nada(c, c.nx, c.nz)) patoVoa(c); // o destino virou terra no meio do caminho
      if (c.movendo && avanca(c, dt)) {
        c.cx = c.nx; c.cz = c.nz;
        c.modo = 'parado';
        c.espera = Math.random() < 0.5 ? 0 : rand(1, 4);
      }
    } else if (!nada(c, c.cx, c.cz)) {
      if (c.espera > 0 && c.preso) c.espera -= dt; // já tentou voar agora há pouco
      else patoVoa(c);
    } else {
      c.preso = 0;
      c.espera -= dt;
      const fuga = foge(c);
      if (fuga || c.espera <= 0) {
        if (vizinha(c, fuga)) {
          c.nx = vx; c.nz = vz;
          c.modo = 'nada';
          vai(c, cellX(vx), PATO_Y, cellZ(vz), fuga ? 2 : 0.6);
        } else if (fuga) patoVoa(c);
        else c.espera = 2;
      }
    }
    const voa = c.modo === 'voa';
    if (!voa && c.parte <= 0) c.pos.y = PATO_Y + Math.sin(tempo * 2 + c.fase) * 0.015;
    asas(c, voa ? Math.sin(tempo * 24) * 0.9 : 0);
    gira(c, 'head', 'x', voa ? 0 : Math.max(0, Math.sin(tempo * 0.7 + c.fase) - 0.85) * 4); // bica a água
    const pe = c.movendo ? Math.sin(tempo * 9) * 0.5 : 0;
    gira(c, 'legL', 'x', pe);
    gira(c, 'legR', 'x', -pe);
  }

  // ---------- voadores: borboletas, abelha, libélula, vagalume ----------
  /** Altura do que existe em (x,z): chão ou água, mais construção ou árvore adulta. */
  function topo(x, z) {
    const o = world.objectAt(toCell(x), toCell(z));
    let extra = 0;
    if (o) {
      if (o.obra || ALTURA[o.type]) extra = ALTURA[o.type] ?? 1.8; // só na história: terreno em obra, ruína e entulho
      else if (isBuilding(o.type)) extra = o.type === 'townhall' ? 4 : o.type === 'fountain' ? 1.4 : o.type.startsWith('stall') ? 2.1 : 2.8;
      else if (ehArvore(o)) extra = o.type === 'tree' ? 2 : 2.6;
      else if (o.type === 'parasol' || o.type === 'lamp') extra = 1.6;
    }
    return Math.max(WATER_Y, world.groundY(x, z)) + extra;
  }

  function florOcupada(f) {
    for (const o of list) if (o.flor === f) return true;
    return false;
  }

  function novoAlvo(c, fugindo) {
    const min = fugindo ? 3 : 0;
    c.modo = 'voa';
    c.temAlvo = true;
    if (c.esp.area === 'floral') {
      // de algumas flores sorteadas, fica com a mais próxima
      let best = null, bd = 14;
      for (let i = 0; i < 6 && flores.length; i++) {
        const f = flores[Math.floor(Math.random() * flores.length)];
        const x = cellX(f.cx), z = cellZ(f.cz), d = Math.hypot(x - c.pos.x, z - c.pos.z);
        if (f === c.flor || d >= bd || distJog(x, z) < min || florOcupada(f)) continue;
        best = f; bd = d;
      }
      c.flor = best;
      if (best) { c.ax = cellX(best.cx); c.az = cellZ(best.cz); return; }
    } else {
      const a = areas[c.esp.area];
      let bd = 7;
      let achou = false;
      for (let i = 0; i < 8 && a.n; i++) {
        const k = a.cel[Math.floor(Math.random() * a.n)];
        const x = cellX(k % N), z = cellZ(Math.floor(k / N)), d = Math.hypot(x - c.pos.x, z - c.pos.z);
        if (d >= bd || d < 0.5 || distJog(x, z) < min) continue;
        c.ax = x; c.az = z; bd = c.model === 'libelula' ? 0 : d; achou = true;
      }
      if (achou) return;
    }
    // sem lugar bom: dá uma volta por perto
    const a = fugindo ? Math.atan2(c.pos.x - px, c.pos.z - pz) + rand(-0.6, 0.6) : rand(-3.1, 3.1);
    const r = fugindo ? 3 : rand(1, 2.5);
    c.ax = clamp(c.pos.x + Math.sin(a) * r, -LIMITE, LIMITE);
    c.az = clamp(c.pos.z + Math.cos(a) * r, -LIMITE, LIMITE);
  }

  function upVoa(c, dt) {
    const e = c.esp;
    if (!c.saindo && c.calmo <= 0 && (e.area === 'floral' ? !flores.length : !areas[e.area].n)) sai(c, rand(8, 15));
    c.susto = Math.max(0, c.susto - dt);
    if (foge(c) && c.susto < 1) { c.susto = 2; novoAlvo(c, true); }
    if (!c.temAlvo) novoAlvo(c, false);

    const dx = c.ax - c.pos.x, dz = c.az - c.pos.z;
    const d = Math.hypot(dx, dz);
    // olha 1 m adiante para subir antes de casa, árvore ou degrau
    let solo = topo(c.pos.x, c.pos.z);
    if (c.modo === 'voa') {
      const k = 1 / Math.max(1, d);
      solo = Math.max(solo, topo(c.pos.x + dx * k, c.pos.z + dz * k));
    }
    let altura = solo + e.alto + Math.sin(tempo * 3 + c.fase) * 0.15;
    if (c.modo === 'pousa') {
      if (c.flor) altura = solo + 0.5 + (c.model === 'abelha' ? Math.sin(tempo * 5 + c.fase) * 0.05 : 0);
      c.espera -= dt;
      if (c.espera <= 0) novoAlvo(c, false);
    } else if (d < 0.08) {
      c.modo = 'pousa';
      c.espera = c.flor ? rand(2, 5) : c.model === 'libelula' ? rand(0.6, 2.5) : 0.3;
    } else {
      const p = Math.min(d, (c.susto > 0 ? e.fuga : e.vel) * dt);
      const onda = d > 0.5 ? Math.sin(tempo * 4 + c.fase) * e.onda * dt : 0; // voo em zigue-zague
      c.pos.x += (dx / d) * p + (dz / d) * onda;
      c.pos.z += (dz / d) * p - (dx / d) * onda;
      c.quer = Math.atan2(dx, dz);
    }
    c.pos.y = damp(c.pos.y, altura, 4, dt);
    const borb = e.area === 'floral' && c.model !== 'abelha';
    asas(c, borb && c.modo === 'pousa' && c.flor ? 0.6 + Math.sin(tempo * 3 + c.fase) * 0.5
      : 0.3 + Math.sin(tempo * e.bate + c.fase) * e.asa);
    if (c.parts.halo) { // pisca devagar
      const k = 0.55 + 0.45 * Math.sin(tempo * 1.8 + c.fase * 2);
      c.parts.halo.scale.setScalar(0.5 + k * 0.9);
      c.parts.glow.scale.setScalar(0.9 + k * 0.15);
    }
  }

  // ---------- no chão: caranguejo, sapo, besouro, caracol, joaninha ----------
  function passo(c, fuga) {
    const e = c.esp;
    c.nx = vx; c.nz = vz;
    const y = world.topY(vx, vz);
    vai(c, cellX(vx) + desvio(vx, vz), y, cellZ(vz) + desvio(vx, vz), fuga ? e.fuga : e.vel,
      e.arco || (Math.abs(y - c.pos.y) > 0.1 ? 0.3 : 0));
    c.modo = 'anda';
    c.corre = fuga;
    if (c.model === 'caranguejo') { // anda de lado: escolhe o lado que exige menos giro
      const a = c.quer + Math.PI / 2, b = c.quer - Math.PI / 2;
      c.quer = Math.cos(a - c.rot) > Math.cos(b - c.rot) ? a : b;
    }
  }

  /** Joaninha: abre as asas e voa para outra flor, sempre longe do jogador. */
  function voaParaFlor(c) {
    const k = sorteia(c, 4, 14);
    if (k < 0) { sai(c, rand(5, 9)); return; }
    c.nx = k % N; c.nz = (k - c.nx) / N;
    vai(c, cellX(c.nx) + desvio(c.nx, c.nz), world.topY(c.nx, c.nz), cellZ(c.nz) + desvio(c.nx, c.nz), c.esp.fuga, 3.2);
    c.modo = 'voa';
  }

  function sapoMergulha(c) {
    for (const d of DIRS) {
      const x = c.cx + d[0], z = c.cz + d[1];
      if (!naArea(areas.lago, x, z) || world.h(x, z) > 0) continue;
      vai(c, cellX(x), WATER_Y - 0.25, cellZ(z), 2.6, 0.45);
      c.nx = x; c.nz = z;
      c.modo = 'mergulha';
      return true;
    }
    return false;
  }

  function fugaNoChao(c) {
    if (c.model === 'joaninha') voaParaFlor(c);
    else if (c.model === 'sapo' && sapoMergulha(c)) return;
    else if (vizinha(c, true)) passo(c, true);
    else if (c.model === 'caranguejo' || c.model === 'sapo') sai(c, rand(3, 6)); // some na areia ou no mato
    else c.espera = 0.3;
  }

  function upAnda(c, dt) {
    const e = c.esp;
    const medo = foge(c);
    if (c.modo === 'mergulha') {
      if (c.movendo) avanca(c, dt);
      else sai(c, rand(5, 10));
    } else if (!chao(c.nx, c.nz)) { // o chão mudou: some e volta em outro lugar
      sai(c, rand(3, 5));
      if (c.movendo) avanca(c, dt);
    } else if (c.movendo) {
      c.ty = world.topY(c.nx, c.nz);
      const pressa = medo && !c.corre && c.modo === 'anda' && e.fuga > e.vel; // susto no meio do passo
      if (avanca(c, pressa ? dt * e.fuga / e.vel : dt)) {
        c.cx = c.nx; c.cz = c.nz;
        c.modo = 'parado';
        c.espera = Math.random() < 0.45 && c.model !== 'sapo' ? 0 : rand(e.pausa[0], e.pausa[1]);
      }
    } else if (!c.saindo && c.parte <= 0) {
      c.pos.y = damp(c.pos.y, world.topY(c.cx, c.cz), 14, dt); // o bloco pode subir ou descer
      c.espera -= dt;
      if (medo && e.fuga) {
        fugaNoChao(c);
      } else if (c.espera <= 0 && !medo) {
        if (vizinha(c, false)) { c.preso = 0; passo(c, false); } else {
          c.espera = 2;
          // piso trocado, sem flor por perto...: muda de lugar
          if (++c.preso > 4 && !naArea(areas[e.area], c.cx, c.cz)) sai(c, rand(3, 6));
        }
      }
    }
    animaChao(c, medo, dt);
  }

  function animaChao(c, medo, dt) {
    if (c.model === 'sapo') {
      const pulo = c.movendo ? Math.sin(c.t * Math.PI) : 0;
      gira(c, 'legL', 'x', pulo * 1.1);
      gira(c, 'legR', 'x', pulo * 1.1);
      gira(c, 'body', 'x', -pulo * 0.3);
      const papo = 1 + Math.max(0, Math.sin(tempo * 3 + c.fase)) * 0.05 * (1 - pulo);
      c.parts.body?.scale.set(papo, 1 / papo + pulo * 0.08, papo);
      return;
    }
    if (c.model === 'caracol') { // recolhe a cabeça
      const h = c.parts.head;
      if (h) h.scale.setScalar(damp(h.scale.x, medo ? 0.35 : 1, 5, dt));
      gira(c, 'head', 'y', Math.sin(tempo * 0.8 + c.fase) * 0.25);
      const p = c.movendo ? 1 + Math.sin(tempo * 3) * 0.05 : 1;
      c.parts.body?.scale.set(1, 1, p);
      return;
    }
    const pe = c.movendo && c.modo !== 'voa' ? Math.sin(tempo * 22) : 0;
    if (c.model === 'caranguejo') {
      const garra = medo ? 0.7 : Math.max(0, Math.sin(tempo * 1.6 + c.fase)) * 0.35;
      gira(c, 'clawL', 'x', -garra);
      gira(c, 'clawR', 'x', -garra);
      gira(c, 'legL', 'z', pe * 0.35);
      gira(c, 'legR', 'z', pe * 0.35);
      gira(c, 'body', 'z', pe * 0.05);
      return;
    }
    // joaninha e besouro: élitros abrem voando, ou dão uma espiadinha parados
    const abre = c.modo === 'voa' ? 0.95 + Math.sin(tempo * 45) * 0.25
      : medo || Math.sin(tempo * 0.9 + c.fase) > 0.97 ? 0.35 : 0;
    asas(c, abre);
    gira(c, 'legL', 'y', pe * 0.25);
    gira(c, 'legR', 'y', pe * 0.25);
  }

  // ---------- passarinho ----------
  function upAve(c, dt) {
    if (c.modo === 'foge') {
      if (avanca(c, dt) || c.t > 0.6) sai(c, rand(8, 15), 5);
    } else if (!c.saindo && c.calmo <= 0 && (foge(c) || noite || !chao(c.nx, c.nz))) {
      const a = Math.atan2(c.pos.x - px, c.pos.z - pz) + rand(-0.5, 0.5);
      c.modo = 'foge';
      vai(c, c.pos.x + Math.sin(a) * 8, c.pos.y + 5, c.pos.z + Math.cos(a) * 8, 5);
    } else if (c.movendo) {
      c.ty = world.topY(c.nx, c.nz);
      if (avanca(c, dt)) {
        c.cx = c.nx; c.cz = c.nz;
        c.modo = 'parado';
        c.espera = Math.random() < 0.55 ? 0.12 : rand(1.5, 4);
      }
    } else if (!c.saindo) {
      c.pos.y = damp(c.pos.y, world.topY(c.cx, c.cz), 14, dt);
      c.espera -= dt;
      if (c.espera <= 0) {
        if (vizinha(c, false)) {
          c.nx = vx; c.nz = vz;
          c.modo = 'pula';
          vai(c, cellX(vx) + desvio(vx, vz), world.topY(vx, vz), cellZ(vz) + desvio(vx, vz), 2.2, 0.25);
        } else c.espera = 2;
      }
    }
    const voa = c.modo === 'foge' || c.modo === 'volta';
    asas(c, voa ? Math.sin(tempo * 28) * 1.1 : c.modo === 'pula' ? 0.3 : 0);
    gira(c, 'head', 'x', c.modo === 'parado' ? Math.max(0, Math.sin(tempo * 5 + c.fase)) * 0.6 : 0); // bica o chão
    const pe = c.modo === 'pula' ? Math.sin(c.t * Math.PI) * 0.6 : 0;
    gira(c, 'legL', 'x', pe);
    gira(c, 'legR', 'x', pe);
  }

  const UP = { nada: upNada, anda: upAnda, ave: upAve, voa: upVoa };

  function atualiza(c, dt) {
    if (!c.presente) {
      c.volta -= dt;
      if (c.volta <= 0 && !nasce(c, c.min)) c.volta = rand(4, 8); // sem lugar ou fora de hora: tenta depois
      return;
    }
    c.d = distJog(c.pos.x, c.pos.z);
    if (c.d > LONGE) {
      c.g.visible = false;
      if (c.extra || c.saindo) { sumiu(c); return; }
      if (!naHora(c)) { c.volta = rand(1, 6); c.min = 5; sumiu(c); return; }
      // longe há um tempo: muda para um canto da sua área mais perto do jogador
      c.migra -= dt;
      if (c.migra <= 0) {
        c.migra = rand(10, 22);
        if (!areas[c.esp.area].n) { c.volta = rand(5, 10); sumiu(c); } // acabou a área dela
        else if (nasce(c, 10, 17)) c.esc = 0;
      }
      return;
    }
    if (c.calmo > 0) c.calmo -= dt;
    else if (c.esp.jeito !== 'ave' && !naHora(c)) sai(c, rand(1, 6), 5); // o passarinho vai embora voando
    if (c.parte > 0 && !c.saindo) {
      c.parte -= dt;
      if (c.parte <= 0) {
        puf.solta(c.pos.x, c.pos.y, c.pos.z);
        sai(c, rand(6, 12), 5);
        c.parte = 0.001; // continua parado enquanto some
      }
    }
    UP[c.esp.jeito](c, dt);
    aplica(c, dt);
    if (c.saindo && c.esc < 0.04) sumiu(c);
  }

  // ---------- capturar e soltar ----------
  function catchAt(x, z, r = 1) {
    let best = null, bd = r;
    for (const c of list) {
      if (c.saindo || !c.g.visible || c.esc < 0.3) continue;
      const d = Math.hypot(c.pos.x - x, c.pos.z - z);
      if (d > bd || Math.abs(c.pos.y - py) > 2.2) continue;
      bd = d; best = c;
    }
    if (!best) return null;
    const pos = best.pos.clone();
    puf.solta(pos.x, pos.y, pos.z);
    best.volta = rand(60, 120);
    best.min = 9;
    sumiu(best);
    return { model: best.model, pos };
  }

  function release(model, x, z) {
    const e = Object.hasOwn(ESPECIES, model) ? ESPECIES[model] : null;
    const cx = toCell(x), cz = toCell(z);
    if (!e || !inMap(cx, cz)) return false;
    if (sujo) leMapa();
    const agua = world.h(cx, cz) === 0;
    if (e.jeito === 'nada' ? !agua && !chao(cx, cz) : e.jeito !== 'voa' && !chao(cx, cz)) return false;

    // usa uma ausente; senão uma que ninguém vê; senão cria uma a mais
    let c = null;
    for (const o of todos) if (o.model === model && !o.presente) { c = o; break; }
    if (!c) for (const o of list) if (o.model === model && !o.extra && !o.g.visible) { c = o; break; }
    if (!c) {
      let extras = 0;
      for (const o of todos) if (o.extra) extras++;
      if (extras >= MAX_EXTRAS) return false;
      c = cria(model, true);
    }
    entra(c);
    poe(c, cx, cz, x, e.jeito === 'voa' ? topo(x, z) + 0.7 : agua ? PATO_Y : world.topY(cx, cz), z);
    c.esc = 0.2;
    c.calmo = 2;
    c.d = distJog(x, z);
    c.rot = c.quer = Math.atan2(px - x, pz - z); // olha para quem soltou
    c.espera = 1.5;
    if (e.jeito === 'nada' ? !DE.nada(c, cx, cz) : e.jeito === 'anda' && !naArea(areas[e.area], cx, cz)) c.parte = 2.5;
    puf.solta(x, c.pos.y, z);
    return true;
  }

  // ---------- início ----------
  if (ctx.player) { px = ctx.player.pos.x; pz = ctx.player.pos.z; py = ctx.player.pos.y ?? 0; }
  noite = (ctx.sky?.night ?? 0) > 0.5;
  leMapa();
  for (const model in ESPECIES) {
    for (let i = 0; i < ESPECIES[model].n; i++) {
      const c = cria(model);
      if (!nasce(c, 3)) c.volta = rand(1, 5);
    }
  }

  const marca = () => { sujo = true; };
  for (const e of ['terrain', 'object:add', 'object:remove', 'object:change']) events.on(e, marca);

  return {
    list,
    catchAt,
    release,
    update(dt) {
      if (ctx.mode === 'dentro' || !(dt > 0)) return; // ninguém vê
      tempo += dt;
      const p = ctx.player.pos;
      velJog = damp(velJog, Math.min(6, Math.hypot(p.x - px, p.z - pz) / dt), 8, dt);
      px = p.x; py = p.y; pz = p.z;
      // devagar dá para chegar mais perto; com o chá ninguém foge
      raio = ctx.systems?.buff?.('calma') ? 0 : velJog > 3 ? 1.9 : velJog > 0.4 ? 1.35 : 0.85;
      noite = (ctx.sky?.night ?? 0) > 0.5;
      espera -= dt;
      if (sujo && espera <= 0) {
        espera = 0.4;
        leMapa();
        for (const c of list) if (c.flor && !flores.includes(c.flor)) { c.flor = null; c.temAlvo = false; }
      }
      for (let i = todos.length - 1; i >= 0; i--) atualiza(todos[i], dt);
      puf.update(dt);
    },
  };
}
