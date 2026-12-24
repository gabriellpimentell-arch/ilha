// Bater e defender no deserto: golpes, escudo, corações, prêmios e os efeitos na tela.
// Quem se mexe é o jogador (player.js e anim.js); os bichinhos estão em monstros.js e o lugar em deserto.js.
// Tudo anda pelo dt do jogo; partículas, prêmios e balões saem de estoques fixos.
import * as THREE from 'three';
import { clamp, damp } from './core.js';
import { curve, curveUniform, focusUniform, toon } from './material.js';
import { iconTexture, makeBillboard, setMap } from './bag.js';
import { ITEMS } from './data/items.js';
import { createMonstros } from './monstros.js';

const MAX = 8;                        // metades de coração
const ALCANCE = 1.15, MEIO_ARCO = (65 * Math.PI) / 180;
const GOLPE = 0.32, ABRE = 0.09, FECHA = 0.21; // s: duração e janela em que a espada acerta
const REPETE = 0.16;                  // s de respiro entre golpes ao segurar
const MIRA = 1.5, MIRA_ABRE = 1.25;   // m e rad: vira sozinho para quem está quase na frente
const CERTO = 0.22;                   // s depois de erguer o escudo em que a defesa é perfeita
const DESCANSO = 0.35;                // s com o escudo baixo antes de valer outra defesa perfeita
const FRENTE = 1.4;                   // rad que o escudo cobre para cada lado
const PARADA = 0.06, INVULNERAVEL = 1;
const MOEDA = 2;                      // valor de cada pedrinha

/** Presente de cada monstrinho: achado, chance dele (senão, moedas) e chance de coração. */
const PRESENTES = {
  mob_cacto: { item: 'flor_cacto', chance: 0.75, coracao: 0.3 },
  mob_besouro: { item: 'casca_dourada', chance: 0.8, coracao: 0.3 },
  mob_brisa: { item: 'areia_estelar', chance: 0.8, coracao: 0.3 },
};

export function createCombate(ctx) {
  const { player } = ctx, sala = ctx.deserto, { scene } = sala;
  const som = (nome, vol = 1, pitch = 1) => ctx.audio.play(nome, { vol, pitch });
  const acoes = (nome) => player.act(nome); // a animação; o tempo do golpe é contado aqui

  let vida = MAX, quer = false, apertou = 9, baixou = 9, ativa = false, guardaT = 9;
  let golpeT = 9, lado = 0, fila = false, rumo = 0;
  let inv = 0, parada = 0, caido = 0;
  const ja = new Set(), ouvintes = [];
  const armado = () => ctx.mode === 'dentro' && ctx.interior === sala;

  function avisa() {
    ctx.events.emit('vida', { vida, max: MAX });
    for (const fn of ouvintes) fn(combate);
  }

  // ============================================================ EFEITOS
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), cor = new THREE.Color();
  const guarda = (mesh, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => mesh.setMatrixAt(i, m4.compose(v1.set(x, y, z), q.setFromEuler(e3.set(rx, ry, rz)), v2.set(sx, sy, sz)));
  function instancias(geo, mat, n, sombra = false) {
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = sombra;
    scene.add(mesh);
    return mesh;
  }
  const mostra = (mesh, n) => { mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; } };

  // Nuvenzinhas de areia (0) e faíscas (1): bolas e losangos que encolhem, sem transparência.
  function estoque(geo, mat, n, peso, freio) {
    const mesh = instancias(geo, mat, n);
    mesh.setColorAt(0, cor.set('#ffffff')); // cria a cor por peça já na carga
    const l = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 9, dura: 1, tam: 1, c: new THREE.Color() }));
    let prox = 0;
    return {
      nasce(x, y, z, vx, vy, vz, dura, tam, c) {
        const p = l[prox++ % n];
        p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.dura = dura; p.tam = tam; p.c.set(c);
      },
      limpa() { for (const p of l) p.t = 9; mostra(mesh, 0); },
      update(dt) {
        let i = 0;
        for (const p of l) {
          p.t += dt;
          const k = p.t / p.dura;
          if (k >= 1) continue;
          p.vy -= peso * dt;
          const f = Math.exp(-freio * dt);
          p.vx *= f; p.vz *= f; if (freio > 2) p.vy *= f;
          p.x += p.vx * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.z += p.vz * dt;
          const s = p.tam * (k < 0.18 ? 0.45 + (k / 0.18) * 0.55 : 1 - ((k - 0.18) / 0.82) ** 2);
          if (peso > 3) guarda(mesh, i, p.x, p.y, p.z, p.t * 9, p.t * 7, 0, s, s * 1.7, s);
          else guarda(mesh, i, p.x, p.y, p.z, 0, p.t, 0, s);
          mesh.setColorAt(i++, p.c);
        }
        mostra(mesh, i);
      },
    };
  }
  const nuvens = estoque(new THREE.IcosahedronGeometry(0.13, 2), curve(new THREE.MeshLambertMaterial()), 90, -0.5, 3.2);
  const faiscas = estoque(new THREE.OctahedronGeometry(0.045), curve(new THREE.MeshBasicMaterial({ fog: false })), 60, 7, 1.2);
  const AREIAS = ['#f3d59c', '#e9c07e', '#fbe7bd'], BRILHOS = ['#fff7d6', '#ffd977', '#ffffff'];
  const sorte = (l) => l[Math.floor(Math.random() * l.length)];
  function po(x, y, z, n, forca = 1, cores = AREIAS) {
    for (let i = 0; i < n; i++) {
      const g = (i / n) * 6.283 + Math.random(), v = (0.5 + Math.random() * 0.9) * forca * (n > 1 ? 1.5 : 0.35);
      nuvens.nasce(x + Math.sin(g) * 0.08, y, z + Math.cos(g) * 0.08, Math.sin(g) * v, (0.5 + Math.random() * 0.9) * forca, Math.cos(g) * v, 0.4 + Math.random() * 0.3, (0.6 + Math.random() * 0.7) * (0.6 + 0.4 * forca), sorte(cores));
    }
  }
  function faisca(x, y, z, n, forca = 1, cores = BRILHOS) {
    for (let i = 0; i < n; i++) {
      const g = (i / n) * 6.283 + Math.random() * 0.7, v = (1.1 + Math.random() * 1.4) * forca;
      faiscas.nasce(x, y, z, Math.sin(g) * v, (0.8 + Math.random() * 1.8) * forca, Math.cos(g) * v, 0.28 + Math.random() * 0.2, 0.8 + Math.random() * 0.6, sorte(cores));
    }
  }

  // Desenhos chatos no chão: onde o golpe vai cair (marcas) e a onda da pisada (anel).
  const chato = (geo, c, opacity) => {
    const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), curve(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false })));
    m.frustumCulled = false;
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    return m;
  };
  const marcas = [0, 1].map(() => ({ cheia: chato(new THREE.CircleGeometry(1, 40), '#ff9a5c', 0.34), borda: chato(new THREE.RingGeometry(0.93, 1, 40), '#fff1cf', 0.85), viva: 0 }));
  const onda = { mesh: chato(new THREE.RingGeometry(0.8, 1, 48), '#fff0cb', 0.8), t: 9, dura: 1, r0: 0, r1: 1 };

  // Balõezinhos (! z coração nota) desenhados em canvas.
  const balaoTex = Object.fromEntries(['!', 'z', 'amor', 'nota'].map((k) => [k, desenhaBalao(k)]));
  const baloes = Array.from({ length: 6 }, () => { const mesh = makeBillboard(balaoTex['!']); scene.add(mesh); return { mesh, m: null, t: 9, dura: 1, tipo: '' }; });
  function balao(m, tipo, dura) {
    let b = baloes.find((o) => o.m === m && o.t < o.dura) ?? baloes.find((o) => o.t >= o.dura) ?? baloes[0];
    if (b.m === m && b.tipo === tipo && b.t < b.dura * 0.6) return;
    Object.assign(b, { m, tipo, dura, t: 0 });
    setMap(b.mesh, balaoTex[tipo]);
  }

  // Estrelinhas de tontura.
  const geoDe = (nome, r) => (ctx.assets.has(nome) ? ctx.assets.geo(nome) : corVazia(new THREE.OctahedronGeometry(r)));
  const estrelas = instancias(geoDe('estrelinha', 0.08), toon, 16);
  let nEstrelas = 0;

  // Bolinhas de areia do Sopro.
  const bolinhas = instancias(geoDe('bolinha', 0.13), toon, 4, true);
  const tiros = Array.from({ length: 4 }, () => ({ x: 0, z: 0, vx: 0, vz: 0, t: 9, dono: null, volta: false }));
  function lancaBolinha(dono, x, z, ang) {
    const b = tiros.find((o) => o.t > 2.4) ?? tiros[0];
    Object.assign(b, { x, z, vx: Math.sin(ang) * 3.4, vz: Math.cos(ang) * 3.4, t: 0, dono, volta: false });
    som('bolinha');
  }
  function devolve(b, v) {
    const g = b.dono ? Math.atan2(b.dono.x - b.x, b.dono.z - b.z) : player.rot;
    b.vx = Math.sin(g) * v; b.vz = Math.cos(g) * v; b.t = 0; b.volta = true;
    faisca(b.x, 0.5, b.z, 6);
  }

  // Rastro do golpe: um arco que varre a frente e some.
  const rastro = criaRastro();
  scene.add(rastro.mesh);

  // ---------- prêmios que pulam e são recolhidos ao passar ----------
  const TIPOS_PREMIO = ['coracao', 'gema', 'presente'];
  const malhaPremio = Object.fromEntries(TIPOS_PREMIO.map((n) => [n, instancias(geoDe(n, 0.13), toon, 14, true)]));
  const premios = Array.from({ length: 28 }, () => ({ tipo: '', item: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, raio: 0.12 }));
  function solta(tipo, x, z, item = null, forca = 1) {
    let p = premios.find((o) => !o.tipo);
    if (!p) { p = premios[0]; recebe(p); }
    const g = Math.random() * 6.283, v = (0.7 + Math.random() * 0.7) * forca;
    Object.assign(p, { tipo, item, x, z, y: 0.35, vx: Math.sin(g) * v, vz: Math.cos(g) * v * 0.7 + 0.3, vy: 3 + Math.random() * 0.8, t: 0 });
  }
  function recebe(p) {
    const { tipo, item } = p;
    p.tipo = '';
    if (tipo === 'coracao') { curar(2); som('coracao'); faisca(p.x, p.y + 0.3, p.z, 7, 0.8, ['#ff9fb0', '#ffd9dd', '#ffffff']); } else if (tipo === 'gema') { ctx.systems.addCoins(MOEDA); faisca(p.x, p.y + 0.2, p.z, 5, 0.7); } else {
      if (ctx.systems.addItem(item, 1)) { ctx.bag?.collect(item, 1, v1.set(p.x, p.y + 0.3, p.z)); ctx.ui.toast(ITEMS[item].nome, item); } else ctx.systems.addCoins(MOEDA * 4); // item ainda fora do catálogo
      faisca(p.x, p.y + 0.3, p.z, 9);
      ctx.save?.mark();
    }
  }
  function premio(tipo, x, z) {
    if (tipo === 'vaso') {
      const s = Math.random();
      if (s < (vida <= 4 ? 0.5 : 0.25)) solta('coracao', x, z, null, 0.5);
      else if (s < 0.75) solta('gema', x, z, null, 0.5);
      return;
    }
    if (tipo === 'bau' || tipo === 'mob_guardiao') {
      solta('presente', x, z, 'ambar', 0.8);
      for (let i = 0; i < (tipo === 'bau' ? 6 : 8); i++) solta('gema', x, z, null, 1.3);
      if (tipo !== 'bau') solta('coracao', x, z);
      else som('prize');
      return;
    }
    const d = PRESENTES[tipo];
    if (Math.random() < d.chance) solta('presente', x, z, d.item, 0.8);
    else for (let i = 0; i < 4; i++) solta('gema', x, z);
    if (vida < MAX && Math.random() < d.coracao * (vida <= 4 ? 2 : 1)) solta('coracao', x, z);
  }
  function atualizaPremios(dt) {
    const n = { coracao: 0, gema: 0, presente: 0 }, { pos } = player;
    for (const p of premios) {
      if (!p.tipo) continue;
      p.t += dt;
      if (p.y > 0 || p.vy > 0) {
        p.vy -= 11 * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) { p.y = 0; p.vy = p.vy < -1.6 ? -p.vy * 0.38 : 0; p.vx *= 0.5; p.vz *= 0.5; }
      } else { p.vx = damp(p.vx, 0, 8, dt); p.vz = damp(p.vz, 0, 8, dt); }
      p.x += p.vx * dt; p.z += p.vz * dt;
      const dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz);
      if (p.t > 0.55 && !caido) {
        if (d < 0.55) { recebe(p); continue; }
        if (d < 1.5) { const v = Math.min(d, 5 * (1.7 - d) * dt); p.x += (dx / d) * v; p.z += (dz / d) * v; } else sala.corrige(p, p.raio);
      } else sala.corrige(p, p.raio);
      const mesh = malhaPremio[p.tipo], i = n[p.tipo];
      if (i >= 14) continue;
      n[p.tipo]++;
      const s = Math.min(1, p.t / 0.18) * (p.tipo === 'gema' ? 1.1 : 1.05), flutua = p.y > 0 ? 0 : 0.07 + 0.05 * Math.sin(p.t * 4);
      guarda(mesh, i, p.x, p.y + flutua, p.z, 0, p.tipo === 'presente' ? Math.sin(p.t * 2) * 0.4 : p.t * 2.6, 0, s);
    }
    for (const t of TIPOS_PREMIO) mostra(malhaPremio[t], n[t]);
  }

  function atualizaEfeitos(dt) {
    nuvens.update(dt);
    faiscas.update(dt);
    mostra(estrelas, nEstrelas);
    nEstrelas = 0;
    for (const m of marcas) { m.viva -= dt; m.cheia.visible = m.borda.visible = m.viva > 0; }
    onda.t += dt;
    const k = onda.t / onda.dura;
    onda.mesh.visible = k < 1;
    if (k < 1) { onda.mesh.position.set(onda.x, 0.05, onda.z); onda.mesh.scale.setScalar(onda.r0 + (onda.r1 - onda.r0) * k); onda.mesh.material.opacity = 0.85 * (1 - k * k); }
    for (const b of baloes) {
      b.t += dt;
      const j = b.t / b.dura;
      b.mesh.visible = j < 1 && !!b.m;
      if (!b.mesh.visible) continue;
      const s = 0.46 * Math.min(1, b.t / 0.12) * (1 + 0.25 * Math.max(0, 1 - b.t / 0.22)) * clamp((1 - j) * 6, 0, 1);
      b.mesh.position.set(b.m.x + (b.tipo === 'z' ? 0.25 + j * 0.2 : 0), b.m.y + b.m.alto + 0.35 + (b.tipo === '!' ? 0 : j * 0.3), b.m.z);
      b.mesh.quaternion.copy(ctx.camera.quaternion);
      b.mesh.scale.setScalar(Math.max(0.001, s));
    }
    rastro.update(dt);
  }

  // ============================================================ O QUE OS MONSTRINHOS PEDEM
  const fx = {
    po, faisca, balao, treme: (f) => ctx.cam.shake?.(f), som, aviso: (t) => ctx.ui.toast(t),
    /** O jogador está de pé e livre para brincar? */
    livre: () => !caido && !ctx.switching && !ctx.ui.isOpen,
    vezes(m, s) { if (m.vivo < (m.ritmo ?? 0)) m.ritmo = 0; if (m.vivo - (m.ritmo ?? 0) < s) return false; m.ritmo = m.vivo; return true; },
    marca(i, x, z, r, k) {
      const { cheia, borda } = marcas[i];
      marcas[i].viva = 0.08;
      cheia.position.set(x, 0.035, z); cheia.scale.setScalar(Math.max(0.01, r * Math.min(1, k)));
      borda.position.set(x, 0.04, z); borda.scale.setScalar(r);
    },
    anel(x, z, r0, r1, dura) { Object.assign(onda, { x, z, r0, r1, dura, t: 0 }); },
    estrelas(m) {
      for (let i = 0; i < 3 && nEstrelas < 16; i++) {
        const g = m.vivo * 4 + i * 2.094, r = m.raio * 0.9 + 0.05;
        guarda(estrelas, nEstrelas++, m.x + Math.cos(g) * r, m.y + m.alto + 0.16 + Math.sin(g * 2) * 0.03, m.z + Math.sin(g) * r, 0, -g, 0, m.raio > 0.6 ? 1.6 : 1.05);
      }
    },
    bolinha: lancaBolinha,
    ferir,
    vencido(m) {
      const d = (ctx.state.deserto ??= { visitas: 0, vencidos: 0, guardiao: 0 });
      d.vencidos = (d.vencidos || 0) + 1;
      som('presente');
      premio(m.tipo, m.x + Math.sin(m.rot) * m.raio, m.z + Math.cos(m.rot) * m.raio);
      if (m.tipo === 'mob_guardiao') { d.guardiao = ctx.state.day; som('prize'); ctx.ui.toast('O Tatuzão ficou de bom humor!'); }
      ctx.events.emit('mob', { tipo: m.tipo });
      ctx.save?.mark();
    },
  };
  const monstros = createMonstros(ctx, sala, fx);

  // ============================================================ JOGADOR
  /** Golpe vindo de (x,z). Devolve 'aparou', 'escudo', 'feriu' ou 'nada'. */
  function ferir(x, z, quem) {
    if (caido || inv > 0 || !fx.livre()) return 'nada';
    const { pos } = player, g = Math.atan2(x - pos.x, z - pos.z), dif = Math.atan2(Math.sin(g - player.rot), Math.cos(g - player.rot));
    const fx1 = pos.x + Math.sin(player.rot) * 0.4, fz1 = pos.z + Math.cos(player.rot) * 0.4;
    if (ativa && Math.abs(dif) < FRENTE) {
      const certo = guardaT < CERTO;
      guardaT = 9;
      inv = 0.35;
      parada = certo ? 0.09 : PARADA;
      player.knock?.(-Math.sin(g), -Math.cos(g), certo ? 1.2 : 2.8);
      faisca(fx1, 0.6, fz1, certo ? 16 : 7, certo ? 1.35 : 0.8);
      fx.treme(certo ? 0.07 : 0.04);
      som(certo ? 'aparar' : 'escudo');
      return certo ? 'aparou' : 'escudo';
    }
    vida = Math.max(0, vida - 1);
    inv = INVULNERAVEL;
    parada = PARADA;
    fila = false;
    fx.treme(0.09);
    som('dano');
    po(pos.x, 0.5, pos.z, 5, 0.8, ['#fff3d6', '#ffd9a8']);
    player.rig.stop?.();
    if (vida > 0) { acoes('hurt'); player.knock?.(-Math.sin(g), -Math.cos(g), 4.5); } else desmaia();
    avisa();
    return 'feriu';
  }

  /** Sem corações: senta tontinho e acorda na porta do portal, com tudo o que tinha. */
  function desmaia() {
    caido = 1.5;
    quer = ativa = false;
    player.guarding = false;
    player.locked = true;
    acoes('faint');
  }

  function curar(n) {
    const antes = vida;
    vida = clamp(vida + n, 0, MAX);
    if (vida !== antes) avisa();
    return vida - antes;
  }

  function atacar() {
    if (!armado() || !fx.livre()) return;
    if (golpeT < GOLPE || player.busy) { if (golpeT > 0.08) fila = true; return; }
    if (player.locked) return;
    golpeT = 0;
    fila = false;
    ja.clear();
    lado = 1 - lado;
    ativa = false;
    player.guarding = false;
    // sem direção apertada, vira para quem está quase na frente
    rumo = player.facing;
    const alvo = monstros.alvo(player.pos.x, player.pos.z, rumo, MIRA, MIRA_ABRE);
    if (alvo) { rumo = Math.atan2(alvo.x - player.pos.x, alvo.z - player.pos.z); player.lookAt(alvo.x, alvo.z); }
    if (!alvo || Math.hypot(alvo.x - player.pos.x, alvo.z - player.pos.z) > alvo.raio + 0.75) player.knock?.(Math.sin(rumo), Math.cos(rumo), 1.4); // passinho à frente
    acoes(lado ? 'slash' : 'slash2');
    som('golpe', 1, lado ? 1 : 1.08);
    rastro.comeca(lado ? 1 : -1);
  }

  function corta() {
    const { pos } = player;
    monstros.golpe(pos.x, pos.z, rumo, ALCANCE, MEIO_ARCO, ja, (m, r) => {
      const x = (pos.x + m.x * 1.4) / 2.4, z = (pos.z + m.z * 1.4) / 2.4, y = Math.min(0.75, m.alto * 0.6);
      parada = PARADA;
      if (r === 'casco') { som('escudo', 0.8, 1.35); faisca(x, y, z, 6, 0.8); player.knock?.(-Math.sin(rumo), -Math.cos(rumo), 2.4); fx.treme(0.03); } else { som('acerto'); faisca(x, y, z, 9); po(m.x, y, m.z, 4, 0.7); fx.treme(0.05); }
    });
    for (const v of sala.vasos) {
      if (!v.inteiro) continue;
      const dx = v.x - pos.x, dz = v.z - pos.z, d = Math.hypot(dx, dz), g = Math.atan2(dx, dz);
      if (d > ALCANCE + v.r || (d > 0.55 && Math.abs(Math.atan2(Math.sin(g - rumo), Math.cos(g - rumo))) > MEIO_ARCO)) continue;
      sala.quebra(v);
      som('vaso');
      po(v.x, 0.2, v.z, 9, 1, ['#c97b4e', '#e09a66', '#a85f3b']);
      parada = 0.03;
      premio('vaso', v.x, v.z);
    }
    for (const b of tiros) { // rebater a bolinha com a espada também vale
      if (b.t > 2.4 || b.volta) continue;
      const dx = b.x - pos.x, dz = b.z - pos.z, d = Math.hypot(dx, dz), g = Math.atan2(dx, dz);
      if (d < ALCANCE + 0.2 && Math.abs(Math.atan2(Math.sin(g - rumo), Math.cos(g - rumo))) < MEIO_ARCO + 0.2) { devolve(b, 6); som('escudo', 0.8, 1.2); parada = PARADA; }
    }
  }

  function atualizaTiros(dt) {
    let n = 0;
    const { pos } = player;
    for (const b of tiros) {
      if (b.t > 2.4) continue;
      b.t += dt;
      b.x += b.vx * dt; b.z += b.vz * dt;
      let fim = b.t > 2.4 || sala.corrige(b, 0.1);
      if (b.volta) { const m = monstros.bolada(b.x, b.z); if (m) { fim = true; som('acerto'); parada = PARADA; faisca(m.x, 0.5, m.z, 9); } } else if (Math.hypot(pos.x - b.x, pos.z - b.z) < 0.42) {
        const r = ferir(b.x - b.vx, b.z - b.vz, b.dono);
        if (r === 'escudo' || r === 'aparou') { devolve(b, r === 'aparou' ? 8 : 6); fim = false; } else if (r === 'feriu') fim = true;
      }
      if (fim) { b.t = 9; po(b.x, 0.45, b.z, 6, 0.8); continue; }
      const s = Math.min(1, b.t / 0.12);
      guarda(bolinhas, n++, b.x, 0.48 + Math.sin(b.t * 9) * 0.03, b.z, b.t * 6, b.t * 3, 0, s * 1.15);
    }
    mostra(bolinhas, n);
  }

  function defender(on) {
    if (!!on === quer) return;
    quer = !!on;
    if (quer) { apertou = baixou > DESCANSO ? 0 : 9; } else baixou = 0;
  }

  function atualizaJogador(dt) {
    apertou += dt; baixou += dt; guardaT += dt; inv -= dt;
    if (caido) {
      caido -= dt;
      if (caido <= 0) { caido = 0.001; ctx.leaveHouse({ desmaio: true }); }
      return;
    }
    const antes = golpeT;
    golpeT += dt;
    if (golpeT >= ABRE && antes <= FECHA) corta();
    if (golpeT >= GOLPE && !player.busy && fx.livre()) {
      if (fila) atacar();
      else if (ctx.input.use && golpeT >= GOLPE + REPETE) atacar(); // segurar repete, com calma
    }
    const agora = quer && golpeT >= GOLPE && !player.busy && !player.locked && fx.livre();
    if (agora && !ativa) { guardaT = apertou < 0.2 ? 0 : 9; som('golpe', 0.35, 1.5); }
    ativa = agora;
    player.guarding = ativa;
    player.group.visible = inv <= 0 || inv > INVULNERAVEL - 0.12 || !fx.livre() || Math.floor(inv * 14) % 2 === 0 || ativa;
  }

  const combate = {
    get vida() { return vida; }, max: MAX,
    /** Está no deserto, de espada e escudo. */
    get armado() { return armado(); },
    get defendendo() { return ativa; },
    atacar, defender, curar, premio, monstros,
    /** Soltar o botão não faz nada: segurar só repete o golpe. Fica para a interface poder chamar. */
    soltar() {},
    on(fn) { ouvintes.push(fn); },
    /** dt do jogo depois da parada de impacto: 0 enquanto tudo congela um instante. */
    tempo(dt) {
      if (parada <= 0) return dt;
      parada -= dt;
      return 0;
    },
    /** Chamados por main.js com a tela escura. */
    entra() {
      vida = MAX; quer = ativa = fila = false; golpeT = 9; inv = 0; parada = 0; caido = 0;
      for (const p of premios) p.tipo = '';
      for (const b of tiros) b.t = 9;
      nuvens.limpa(); faiscas.limpa();
      for (const b of baloes) b.t = 9;
      onda.t = 9; rastro.para();
      player.arm?.(true);
      monstros.entra();
      atualizaPremios(0); atualizaTiros(0); atualizaEfeitos(0);
      avisa();
    },
    sai() {
      for (const p of premios) if (p.tipo === 'presente') { const { item } = p; p.tipo = ''; if (!ctx.systems.addItem(item, 1)) ctx.systems.addCoins(MOEDA * 4); } // o que ficou no chão vem junto
      quer = ativa = false; vida = MAX; inv = caido = parada = 0;
      player.guarding = false;
      player.group.visible = true;
      player.arm?.(false);
      avisa();
    },
    /** dt já sem a parada de impacto. Com janela aberta, tudo espera. */
    update(dt) {
      if (dt <= 0 || !armado()) return;
      const pausa = ctx.ui.isOpen && !ctx.switching;
      if (!pausa) {
        atualizaJogador(dt);
        monstros.update(dt);
        atualizaTiros(dt);
        atualizaPremios(dt);
        rastro.segue(player.pos.x, player.pos.z, rumo);
      }
      atualizaEfeitos(pausa ? 0 : dt);
    },
  };
  ctx.events.on('step', ({ run }) => { if (armado() && run) po(player.pos.x - Math.sin(player.rot) * 0.15, 0.05, player.pos.z - Math.cos(player.rot) * 0.15, 1, 0.45); });
  return combate;
}

// ---------------------------------------------------------------- desenhos
/** Meia-lua creme que varre a frente do jogador. */
function criaRastro() {
  const geo = new THREE.RingGeometry(0.42, 1.18, 28, 1, -MEIO_ARCO, MEIO_ARCO * 2).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2); // centro em +Z
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, Math.atan2(p.getX(i), p.getZ(i)) / (MEIO_ARCO * 2) + 0.5, (Math.hypot(p.getX(i), p.getZ(i)) - 0.42) / 0.76);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uK: { value: 1 }, uLado: { value: 1 }, uCurve: curveUniform, uFocus: focusUniform },
    vertexShader: `uniform float uCurve; uniform float uFocus; varying vec2 vU;
      void main() { vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(0.0, -mv.z - uFocus); mv.y -= uCurve * d * d; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uK; uniform float uLado; varying vec2 vU;
      void main() {
        float a = uLado > 0.0 ? 1.0 - vU.x : vU.x, ponta = min(1.0, uK * 1.9) * 1.04, atras = ponta - a;
        float cauda = smoothstep(0.8, 0.12, atras) * smoothstep(0.0, 0.12, atras);
        float fio = smoothstep(0.1, 0.75, vU.y) * smoothstep(1.0, 0.9, vU.y) * sin(3.1416 * clamp(a * 0.9 + 0.08, 0.0, 1.0));
        gl_FragColor = vec4(mix(vec3(0.36, 0.78, 0.86), vec3(1.0), smoothstep(0.3, 0.8, vU.y)), min(1.0, 1.35 * cauda * fio) * (1.0 - smoothstep(0.55, 1.0, uK)));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.55;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  let t = 9;
  const DURA = 0.26, ATRASO = 0.05;
  return {
    mesh,
    comeca(lado) { t = -ATRASO; mat.uniforms.uLado.value = lado; },
    para() { t = 9; mesh.visible = false; },
    segue(x, z, rot) { mesh.position.x = x; mesh.position.z = z; mesh.rotation.y = rot; },
    update(dt) {
      if (t >= DURA) { mesh.visible = false; return; }
      t += dt;
      mesh.visible = t > 0 && t < DURA;
      mat.uniforms.uK.value = clamp(t / DURA, 0, 1);
    },
  };
}

/** Geometria com cor branca, para um modelo que ainda não existe. */
function corVazia(g) {
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4));
  return g;
}

function desenhaBalao(tipo) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#fffaf0';
  g.strokeStyle = '#6b4a35';
  if (tipo !== 'z') {
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(52, 98); g.lineTo(64, 120); g.lineTo(78, 97);
    g.arc(64, 56, 46, 0.95, 2.2);
    g.closePath();
    g.stroke(); g.fill();
    g.beginPath(); g.arc(64, 56, 46, 0, 6.3); g.stroke(); g.fill();
    g.fillRect(56, 92, 20, 12);
  }
  const letra = (t, px, x, y, corTexto) => {
    g.font = `900 ${px}px "Trebuchet MS", "Nunito", system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = '#fffaf0'; g.strokeText(t, x, y);
    g.fillStyle = corTexto; g.fillText(t, x, y);
  };
  if (tipo === '!') letra('!', 76, 64, 58, '#e8663c');
  else if (tipo === 'nota') letra('♪', 70, 62, 54, '#4f9c8c');
  else if (tipo === 'z') { letra('z', 84, 52, 76, '#6d7fc4'); letra('z', 52, 96, 34, '#8b9bd8'); } else {
    g.fillStyle = '#ef6a7d';
    g.beginPath();
    g.moveTo(64, 84);
    g.bezierCurveTo(24, 58, 34, 28, 52, 30); g.bezierCurveTo(60, 31, 64, 40, 64, 42);
    g.bezierCurveTo(64, 40, 68, 31, 76, 30); g.bezierCurveTo(94, 28, 104, 58, 64, 84);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
