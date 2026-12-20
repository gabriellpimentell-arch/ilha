// Criaturas: pato, 2 borboletas, caranguejo e passarinho. Fogem do jogador e aceitam terreno mudando.
import { N, WATER_Y, inMap, idx, cellX, cellZ, toCell, clamp, damp, dampAngle, pick } from './core.js';

const FUGA = 1.5; // m
const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]];
const rand = (a, b) => a + Math.random() * (b - a);

export function createCritters(ctx) {
  const { world, events, assets } = ctx;
  let tempo = 0;
  let sujo = true;
  let espera = 0; // junta várias edições numa só recontagem
  let px = 0, pz = 0;
  let noite = false;

  // ---------- base comum ----------
  function cria(modelo) {
    const g = assets.make(modelo);
    const parts = g.userData.parts || {};
    const base = {};
    for (const k in parts) {
      const r = parts[k].rotation;
      base[k] = { x: r.x, y: r.y, z: r.z };
    }
    ctx.scene.add(g);
    return {
      g, parts, base, pos: g.position, rot: rand(-3, 3), quer: 0, esc: 1, escQuer: 1,
      cx: 0, cz: 0, nx: 0, nz: 0, modo: 'parado', espera: rand(0.5, 2), fase: rand(0, 6),
      movendo: false, t: 0, dur: 1, arco: 0, sx: 0, sy: 0, sz: 0, tx: 0, ty: 0, tz: 0, alvo: null,
    };
  }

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
  function anda(c, dt) {
    c.t = Math.min(1, c.t + dt / c.dur);
    const t = c.t;
    c.pos.x = c.sx + (c.tx - c.sx) * t;
    c.pos.z = c.sz + (c.tz - c.sz) * t;
    c.pos.y = c.sy + (c.ty - c.sy) * t + c.arco * 4 * t * (1 - t);
    if (t < 1) return false;
    c.movendo = false;
    return true;
  }

  const distJog = (x, z) => Math.hypot(x - px, z - pz);
  const perto = (c) => distJog(c.pos.x, c.pos.z) < FUGA;
  const chao = (cx, cz) => inMap(cx, cz) && world.h(cx, cz) > 0 && !world.blocked(cx, cz);

  function poe(c, cx, cz, y) {
    c.cx = c.nx = cx;
    c.cz = c.nz = cz;
    c.pos.set(cellX(cx), y, cellZ(cz));
  }

  /** Vizinha aceita por `ok`: ao acaso, ou a mais longe do jogador (null se nenhuma afasta). */
  function vizinha(c, ok, fugindo) {
    let best = null, bd = fugindo ? distJog(cellX(c.cx), cellZ(c.cz)) : -1;
    for (const [dx, dz] of DIRS) {
      const x = c.cx + dx, z = c.cz + dz;
      if (!ok(x, z)) continue;
      const d = fugindo ? distJog(cellX(x), cellZ(z)) : Math.random();
      if (d > bd) { bd = d; best = [x, z]; }
    }
    return best;
  }

  function aplica(c, dt) {
    c.esc = damp(c.esc, c.escQuer, 6, dt);
    c.g.visible = c.esc > 0.03;
    c.g.scale.setScalar(Math.max(0.03, c.esc));
    c.rot = dampAngle(c.rot, c.quer, 9, dt);
    c.g.rotation.y = c.rot;
  }

  // ---------- leitura do mapa ----------
  const agua = new Uint8Array(N * N); // 1 = o pato pode nadar aqui
  const visto = new Uint8Array(N * N);
  let aguaLista = [];
  let areia = [];
  let flores = [];

  function leMapa() {
    agua.fill(0);
    visto.fill(0);
    aguaLista = [];
    areia = [];
    // grupos de água que não tocam a borda do mapa = lagos (3+ células)
    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        if (world.h(x, z) > 0) {
          if (world.kind(x, z) === 1 && chao(x, z)) areia.push([x, z]);
          continue;
        }
        if (visto[idx(x, z)]) continue;
        const grupo = [[x, z]];
        let mar = false;
        visto[idx(x, z)] = 1;
        for (let i = 0; i < grupo.length; i++) {
          const [ax, az] = grupo[i];
          if (ax === 0 || az === 0 || ax === N - 1 || az === N - 1) mar = true;
          for (const [dx, dz] of DIRS) {
            const bx = ax + dx, bz = az + dz;
            if (!inMap(bx, bz) || visto[idx(bx, bz)] || world.h(bx, bz) > 0) continue;
            visto[idx(bx, bz)] = 1;
            grupo.push([bx, bz]);
          }
        }
        if (!mar && grupo.length >= 3) for (const c of grupo) aguaLista.push(c);
      }
    }
    if (!aguaLista.length) { // sem lago: faixa de mar encostada na ilha
      for (let z = 0; z < N; z++) {
        for (let x = 0; x < N; x++) {
          if (world.h(x, z) > 0) continue;
          let costa = false;
          for (let dz = -1; dz <= 1 && !costa; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (inMap(x + dx, z + dz) && world.h(x + dx, z + dz) > 0) { costa = true; break; }
            }
          }
          if (costa) aguaLista.push([x, z]);
        }
      }
    }
    for (const [x, z] of aguaLista) agua[idx(x, z)] = 1;
    flores = world.objects.filter((o) => o.type.startsWith('flower_') && (o.stage ?? 1) >= 1);
  }

  const nada = (x, z) => inMap(x, z) && agua[idx(x, z)] === 1;

  /** Célula da lista longe do jogador; se todas estiverem perto, a mais longe. */
  function longe(lista, min) {
    for (let i = 0; i < 12 && lista.length; i++) {
      const c = pick(lista);
      if (distJog(cellX(c[0]), cellZ(c[1])) >= min) return c;
    }
    let best = null, bd = -1;
    for (const c of lista) {
      const d = distJog(cellX(c[0]), cellZ(c[1]));
      if (d > bd) { bd = d; best = c; }
    }
    return best;
  }

  // ---------- pato ----------
  const pato = cria('pato');

  function patoVoa() {
    const c = longe(aguaLista, 3);
    if (!c || (c[0] === pato.cx && c[1] === pato.cz)) { pato.espera = 1; return; }
    pato.modo = 'voa';
    pato.nx = c[0]; pato.nz = c[1];
    const d = Math.hypot(cellX(c[0]) - pato.pos.x, cellZ(c[1]) - pato.pos.z);
    vai(pato, cellX(c[0]), WATER_Y, cellZ(c[1]), 3.5, d > 5 ? 4.5 : 1.5); // voo longo passa por cima da casa
  }

  function upPato(dt) {
    const c = pato;
    if (c.movendo) {
      // o destino virou terra no meio do caminho
      if (!nada(c.nx, c.nz)) patoVoa();
      if (anda(c, dt)) {
        c.cx = c.nx; c.cz = c.nz;
        c.modo = 'parado';
        c.espera = Math.random() < 0.5 ? 0 : rand(1, 4);
      }
    } else if (!nada(c.cx, c.cz)) patoVoa();
    else {
      c.espera -= dt;
      const fuga = perto(c);
      if (fuga || c.espera <= 0) {
        const v = vizinha(c, nada, fuga);
        if (v) {
          c.nx = v[0]; c.nz = v[1];
          c.modo = 'nada';
          vai(c, cellX(v[0]), WATER_Y, cellZ(v[1]), fuga ? 2 : 0.6);
        } else if (fuga) patoVoa();
        else c.espera = 2;
      }
    }
    const voa = c.modo === 'voa';
    if (!voa) c.pos.y = WATER_Y + Math.sin(tempo * 2 + c.fase) * 0.015;
    asas(c, voa ? Math.sin(tempo * 24) * 0.9 : 0);
    gira(c, 'head', 'x', voa ? 0 : Math.max(0, Math.sin(tempo * 0.7 + c.fase) - 0.85) * 4); // bica a água
    const pe = c.movendo ? Math.sin(tempo * 9) * 0.5 : 0;
    gira(c, 'legL', 'x', pe);
    gira(c, 'legR', 'x', -pe);
    aplica(c, dt);
  }

  // ---------- borboletas ----------
  const borboletas = [cria('borboleta'), cria('borboleta')];

  function novaFlor(c, fugindo) {
    const outra = borboletas[0] === c ? borboletas[1] : borboletas[0];
    const min = fugindo ? 3 : 0;
    c.alvo = null;
    for (let i = 0; i < 8 && flores.length; i++) {
      const f = pick(flores);
      if (f === c.flor || f === outra.flor) continue;
      if (distJog(cellX(f.cx), cellZ(f.cz)) < min) continue;
      c.flor = f;
      c.alvo = { x: cellX(f.cx), z: cellZ(f.cz), flor: true };
      break;
    }
    if (!c.alvo) { // sem flor boa: dá uma volta
      c.flor = null;
      const p = world.points.jardim || world.spawn;
      const a = fugindo ? Math.atan2(c.pos.x - px, c.pos.z - pz) + rand(-0.6, 0.6) : rand(-3.1, 3.1);
      const ox = fugindo ? c.pos.x : cellX(p.cx), oz = fugindo ? c.pos.z : cellZ(p.cz);
      const r = fugindo ? 3 : rand(1, 3);
      c.alvo = { x: clamp(ox + Math.sin(a) * r, -9, 9), z: clamp(oz + Math.cos(a) * r, -9, 9), flor: false };
    }
    c.modo = 'voa';
  }

  /** Altura do que existe em (x,z): chão ou água, mais casa ou árvore adulta. */
  function topo(x, z) {
    const o = world.objectAt(toCell(x), toCell(z));
    const extra = !o ? 0 : o.type === 'house' ? 2.8 : o.type === 'tree' && o.stage === 2 ? 2 : 0;
    return Math.max(WATER_Y, world.groundY(x, z)) + extra;
  }

  function upBorboleta(c, dt) {
    c.escQuer = noite ? 0 : 1;
    if (noite && c.esc < 0.03) { c.g.visible = false; return; }
    c.susto = Math.max(0, (c.susto || 0) - dt);
    if (perto(c) && c.susto < 1) { c.susto = 2; novaFlor(c, true); }
    if (!c.alvo) novaFlor(c, false);

    // olha 1 m adiante para subir antes de casa, árvore ou degrau
    let solo = topo(c.pos.x, c.pos.z);
    if (c.modo === 'voa') {
      const ax = c.alvo.x - c.pos.x, az = c.alvo.z - c.pos.z;
      const k = 1 / Math.max(1, Math.hypot(ax, az));
      solo = Math.max(solo, topo(c.pos.x + ax * k, c.pos.z + az * k));
    }
    let altura = solo + 0.9 + Math.sin(tempo * 3 + c.fase) * 0.15;
    if (c.modo === 'pousa') {
      altura = solo + 0.5;
      c.espera -= dt;
      if (c.espera <= 0) novaFlor(c, false);
    } else {
      const dx = c.alvo.x - c.pos.x, dz = c.alvo.z - c.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.08) {
        c.modo = 'pousa';
        c.espera = c.alvo.flor ? rand(2, 5) : 0.3;
      } else {
        const p = Math.min(d, (c.susto > 0 ? 2.4 : 0.9) * dt);
        const onda = d > 0.5 ? Math.sin(tempo * 4 + c.fase) * 0.5 * dt : 0; // voo em zigue-zague
        c.pos.x += (dx / d) * p + (dz / d) * onda;
        c.pos.z += (dz / d) * p - (dx / d) * onda;
        c.quer = Math.atan2(dx, dz);
      }
    }
    c.pos.y = damp(c.pos.y, altura, 4, dt);
    asas(c, c.modo === 'pousa' ? 0.6 + Math.sin(tempo * 3 + c.fase) * 0.5 : 0.3 + Math.sin(tempo * 20 + c.fase) * 0.9);
    aplica(c, dt);
  }

  // ---------- caranguejo ----------
  const siri = cria('caranguejo');
  const naAreia = (x, z) => chao(x, z) && world.kind(x, z) === 1;

  /** Some na areia e reaparece em outro lugar. */
  function siriEsconde() {
    siri.modo = 'some';
    siri.movendo = false;
    siri.escQuer = 0;
    siri.espera = rand(3, 5);
  }

  function upSiri(dt) {
    const c = siri;
    if (c.modo === 'some') {
      c.espera -= dt;
      if (c.espera <= 0) {
        const lugar = longe(areia, 3);
        if (lugar && naAreia(lugar[0], lugar[1]) && distJog(cellX(lugar[0]), cellZ(lugar[1])) > FUGA) {
          poe(c, lugar[0], lugar[1], world.topY(lugar[0], lugar[1]));
          c.modo = 'parado';
          c.escQuer = 1;
          c.espera = rand(1, 2);
        } else c.espera = 4; // sem areia livre: tenta depois
      }
    } else if (!naAreia(c.nx, c.nz)) siriEsconde();
    else if (c.movendo) {
      if (anda(c, dt)) {
        c.cx = c.nx; c.cz = c.nz;
        c.espera = Math.random() < 0.5 ? 0 : rand(1, 4);
      }
    } else {
      c.espera -= dt;
      const fuga = perto(c);
      if (fuga || c.espera <= 0) {
        const v = vizinha(c, (x, z) => naAreia(x, z) && world.canStep(c.cx, c.cz, x, z), fuga);
        if (v) {
          c.nx = v[0]; c.nz = v[1];
          const y = world.topY(v[0], v[1]);
          vai(c, cellX(v[0]), y, cellZ(v[1]), fuga ? 2.8 : 0.7, Math.abs(y - c.pos.y) > 0.1 ? 0.3 : 0);
          // anda de lado: escolhe o lado que exige menos giro
          const a = c.quer + Math.PI / 2, b = c.quer - Math.PI / 2;
          c.quer = Math.cos(a - c.rot) > Math.cos(b - c.rot) ? a : b;
        } else if (fuga) siriEsconde();
        else c.espera = 2;
      }
    }
    const garra = perto(c) ? 0.7 : Math.max(0, Math.sin(tempo * 1.6 + c.fase)) * 0.35;
    gira(c, 'clawL', 'x', -garra);
    gira(c, 'clawR', 'x', -garra);
    const pe = c.movendo ? Math.sin(tempo * 22) * 0.35 : 0;
    gira(c, 'legL', 'z', pe);
    gira(c, 'legR', 'z', pe);
    gira(c, 'body', 'z', pe * 0.15);
    aplica(c, dt);
  }

  // ---------- passarinho ----------
  const ave = cria('passarinho');

  function aveFoge() {
    const a = Math.atan2(ave.pos.x - px, ave.pos.z - pz) + rand(-0.5, 0.5);
    ave.modo = 'foge';
    vai(ave, ave.pos.x + Math.sin(a) * 8, ave.pos.y + 5, ave.pos.z + Math.cos(a) * 8, 5);
  }

  function aveVolta() {
    // sorteia um chão livre, longe do jogador e sem objeto
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(Math.random() * N), z = Math.floor(Math.random() * N);
      if (!chao(x, z) || world.objectAt(x, z) || distJog(cellX(x), cellZ(z)) < 4) continue;
      const a = rand(-3.1, 3.1), y = world.topY(x, z);
      ave.nx = x; ave.nz = z;
      ave.pos.set(cellX(x) + Math.sin(a) * 6, y + 4, cellZ(z) + Math.cos(a) * 6);
      ave.modo = 'volta';
      ave.escQuer = 1;
      vai(ave, cellX(x), y, cellZ(z), 4);
      ave.rot = ave.quer;
      return;
    }
    ave.espera = 3;
  }

  function upAve(dt) {
    const c = ave;
    if (c.modo === 'longe') {
      c.espera -= dt;
      if (!noite && c.espera <= 0) aveVolta();
      if (c.modo === 'longe') { aplica(c, dt); return; }
    }
    if (c.modo === 'foge') {
      if (c.t > 0.6) c.escQuer = 0;
      if (anda(c, dt)) { c.modo = 'longe'; c.escQuer = 0; c.espera = rand(8, 15); }
    } else if (perto(c) || noite || !chao(c.nx, c.nz)) aveFoge();
    else if (c.movendo) {
      if (anda(c, dt)) {
        c.cx = c.nx; c.cz = c.nz;
        c.modo = 'parado';
        c.espera = Math.random() < 0.55 ? 0.12 : rand(1.5, 4);
      }
    } else {
      c.espera -= dt;
      if (c.espera <= 0) {
        const v = vizinha(c, (x, z) => chao(x, z) && world.canStep(c.cx, c.cz, x, z), false);
        if (v) {
          c.nx = v[0]; c.nz = v[1];
          c.modo = 'pula';
          vai(c, cellX(v[0]), world.topY(v[0], v[1]), cellZ(v[1]), 2.2, 0.25);
        } else c.espera = 2;
      }
    }
    const voa = c.modo === 'foge' || c.modo === 'volta';
    asas(c, voa ? Math.sin(tempo * 28) * 1.1 : c.modo === 'pula' ? 0.3 : 0);
    gira(c, 'head', 'x', c.modo === 'parado' ? Math.max(0, Math.sin(tempo * 5 + c.fase)) * 0.6 : 0); // bica o chão
    const pe = c.modo === 'pula' ? Math.sin(c.t * Math.PI) * 0.6 : 0;
    gira(c, 'legL', 'x', pe);
    gira(c, 'legR', 'x', pe);
    aplica(c, dt);
  }

  // ---------- início ----------
  if (ctx.player) { px = ctx.player.pos.x; pz = ctx.player.pos.z; }
  leMapa();
  sujo = false;

  const c0 = longe(aguaLista, 2);
  if (c0) poe(pato, c0[0], c0[1], WATER_Y);

  borboletas.forEach((c) => {
    novaFlor(c, false);
    c.pos.set(c.alvo.x, world.groundY(c.alvo.x, c.alvo.z) + 1, c.alvo.z);
  });

  siri.esc = 0;
  siriEsconde();
  siri.espera = 0; // já aparece na primeira atualização

  ave.esc = 0;
  ave.escQuer = 0;
  ave.modo = 'longe';
  ave.espera = 1.5;

  const marca = () => { sujo = true; };
  for (const e of ['terrain', 'object:add', 'object:remove', 'object:change']) events.on(e, marca);

  return {
    update(dt) {
      if (ctx.mode === 'dentro') return; // ninguém vê
      tempo += dt;
      px = ctx.player.pos.x;
      pz = ctx.player.pos.z;
      noite = (ctx.sky?.night ?? 0) > 0.5;
      espera -= dt;
      if (sujo && espera <= 0) {
        sujo = false;
        espera = 0.4;
        leMapa();
        for (const c of borboletas) if (c.flor && !flores.includes(c.flor)) novaFlor(c, false);
      }
      upPato(dt);
      upBorboleta(borboletas[0], dt);
      upBorboleta(borboletas[1], dt);
      upSiri(dt);
      upAve(dt);
    },
  };
}
