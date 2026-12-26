// Câmera: segue o jogador de longe e gira 360° em volta dele; dentro de casa fica fixa e enquadra a sala inteira (menos na
// sala aberta, o deserto); no menu, passeia pela ilha; no modo edição, vê a ilha toda do alto.
// Campo de visão e afastamento por formato de tela vêm de ctx.device.quadro.
import * as THREE from 'three';
import { LEVEL_H, N, WATER_Y, cellX, cellZ, clamp, damp, inMap, lerp } from './core.js';
import { footprint } from './data/buildings.js';
import { curveUniform, focusUniform } from './material.js';

const FOV = 35; // o de telas deitadas; em pé abre mais
const RAD = Math.PI / 180;
const PITCH = 42 * RAD, PITCH_LUTA = 50 * RAD; // no deserto olha mais de cima: a cabeça do jogador não esconde o monstrinho
const ZOOM_MIN = 7, ZOOM_MAX = 18;
const ROOM_TOP = 2.1; // altura da sala que precisa aparecer
const LOOK_Y = 0.6;
const EM_PE = 0.68; // sala em tela em pé: fração da distância que mostraria a largura toda

/** Passeio do menu: mais baixa que no jogo, para o céu aparecer. Lugares por nome em world.points (os que não existem são pulados). */
const PASSEIO = {
  lugares: ['vila', 'lago', 'pomar', 'bosque', 'jardim', 'praia', 'praiaLeste'], comeco: 'vila',
  vel: 0.9, pitch: 31 * RAD, dist: 12.5, vai: 1.2, // m/s; inclinação; distância e quanto ela vai e volta
  norte: 2, // olha um pouco ao norte de cada lugar, onde ficam as fachadas
  dentro: 0.82, // encolhe a volta para o meio da ilha: menos mar vazio (o começo, na praça, fica onde está)
  telhado: { pitch: 37 * RAD, perto: 0.78 }, // com um prédio na frente: olha mais de cima e passa rente a ele
  lado: 0.22, // telas deitadas: a cena vai para a direita do menu (fração da distância)
};
/** Giro em volta do jogador: `k` = pressa de alcançar o alvo; `max` = rad/s (mais que isso enjoa). */
const GIRO = { k: 9, max: 3.4 };
/** Vista de edição. pitch: [ilha inteira, de perto]; margem: fração da tela que a ilha usa (embaixo fica a barra do editor); zoom em m de distância. */
const EDICAO = { pitch: [50 * RAD, 46 * RAD], margem: { lados: 0.95, cima: 0.92, baixo: 0.8 }, perto: 13, folga: 1.12, tempo: 1.5, alto: 3 };
const suave = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export function createCam(ctx) {
  const cam = ctx.camera;

  let pitch = PITCH;
  let wanted = 11;              // zoom escolhido
  let x = 0, y = 0, z = 0;      // ponto olhado
  let dist = 11;
  let aheadX = 0, aheadZ = 0;   // adianto na direção do movimento
  let lastX = 0, lastZ = 0;
  let mode = null;
  let focusOn = null;
  let abalo = 0, abaloT = 0;    // tremida: m e s
  let cena = null;              // plano de cinema em curso (ver cenas, abaixo)
  let yaw = 0, yawTo = 0;       // 0 = câmera ao sul do ponto olhado; +90° = a leste
  const solto = () => mode !== 'dentro' || !!ctx.interior?.aberto; // segue o jogador (na ilha e no deserto)

  /** Dentro das casas (sem parede sul) a câmera não gira. */
  const gira = () => (cena ? cena.a.yaw : solto() ? yaw : 0);
  const DOIS_PI = Math.PI * 2;
  function roda(dt) {
    const falta = yawTo - yaw, passo = falta * (1 - Math.exp(-GIRO.k * dt)), max = GIRO.max * dt;
    yaw = Math.abs(falta) < 1e-4 ? yawTo : yaw + clamp(passo, -max, max);
    if (Math.abs(yaw) > Math.PI) { const volta = Math.sign(yaw) * DOIS_PI; yaw -= volta; yawTo -= volta; } // sempre entre -180° e 180°
  }

  const inclina = () => (mode === 'dentro' && ctx.interior?.aberto ? PITCH_LUTA : PITCH);

  /** Distância mínima para os 8 cantos da sala caberem na tela. Em pé, chega mais perto e corta os lados: a câmera acompanha o jogador. */
  function roomDistance() {
    const { x: rx, z: rz } = ctx.interior.size; // até as paredes
    const tv = Math.tan((cam.fov * RAD) / 2), th = tv * cam.aspect;
    const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
    const corte = cam.aspect < 0.8 ? EM_PE : 1;
    let d = 0;
    for (let i = 0; i < 8; i++) {
      const px = (rx + 0.15) * (i & 1 ? 1 : -1);
      const py = (i & 2 ? ROOM_TOP : 0) - LOOK_Y;
      const pz = i & 4 ? rz : -rz - 0.15;
      const depth = -py * SIN - pz * COS; // positivo = mais longe da câmera
      const up = py * COS - pz * SIN;
      d = Math.max(d, (Math.abs(px) / th - depth) * corte, Math.abs(up) / tv - depth);
    }
    return d * 1.04;
  }

  const target = { x: 0, y: 0, z: 0, dist: 11 };
  function aim() {
    const p = ctx.player.pos;
    if (!solto()) {
      target.dist = Math.max(cam.aspect < 0.8 ? 7 : 9.5, roomDistance());
      const vista = Math.tan((cam.fov * RAD) / 2) * cam.aspect * target.dist; // metade da largura que aparece no meio da sala
      const sobra = Math.max(0, ctx.interior.size.x + 0.15 - vista);
      target.x = clamp(p.x, -sobra, sobra);
      target.y = LOOK_Y;
      target.z = 0;
    } else {
      target.x = p.x + aheadX;
      target.y = p.y + LOOK_Y;
      target.z = p.z + aheadZ;
      target.dist = wanted * (ctx.device?.quadro.longe ?? 1); // tela em pé: afasta para não ficar estreito demais
      if (mode === 'dentro') { // na beirada do deserto a câmera para antes e mostra menos duna
        const { x: rx, z: rz } = ctx.interior.size;
        const sx = 1.5 * Math.sin(yaw), sz = 1.5 * Math.cos(yaw); // do lado da câmera para antes: mostra o caminho e não a duna de trás
        target.x = clamp(target.x, 4.5 - sx - rx, rx - 4.5 - sx);
        target.z = clamp(target.z, 4.5 - sz - rz, rz - 4.5 - sz);
      }
    }
    if (focusOn) {
      target.x = focusOn.x;
      target.y = focusOn.y - 0.3; // deixa espaço para a caixa de conversa embaixo
      target.z = focusOn.z;
      target.dist = focusOn.dist ?? Math.max(6.5, target.dist * 0.65);
    }
  }

  function place() {
    if (ed.k > 0) { placeEdicao(); return; }
    const f = abalo * abaloT / 0.22, t = Math.sin(abaloT * 95) * f, ty = Math.sin(abaloT * 71 + 1) * f * 0.7;
    const a = gira(), s = Math.sin(a), c = Math.cos(a);
    poe(x + t * c, y + ty, z - t * s, dist, pitch, s, c);
  }
  /** Câmera a `d` m do ponto, inclinada `p`, no lado (s, c) = (sen, cos) do giro. */
  function poe(px, py, pz, d, p, s, c) {
    const chao = Math.cos(p) * d;
    cam.position.set(px + s * chao, py + Math.sin(p) * d, pz + c * chao);
    cam.lookAt(px, py, pz);
    focusUniform.value = Math.max(4, d - 2); // a curva do mundo começa 2 m antes do ponto olhado, em qualquer zoom
  }

  // ---------- vista de edição: a ilha inteira do alto ----------
  // k vai de 0 (câmera do jogo) a 1 (vista de edição); (x, z, dist) é o que se pede e (sx, sz, sd), o que aparece, sempre um pouco atrás.
  const ed = { on: false, k: 0, x: 0, z: 0, dist: 60, sx: 0, sz: 0, sd: 60, cx: 0, cz: 0, raio: 20, cabe: 60, recuo: 0 };
  let antes = null; // curva, névoa e alcance de fora, para devolver na saída
  const naEdicao = () => ed.on || ed.k > 0;
  /** Círculo que contém toda a terra (com qualquer giro a ilha cabe na tela). */
  function medeIlha() {
    const { world } = ctx;
    let x0 = N, x1 = 0, z0 = N, z1 = 0;
    for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) if (world.h(cx, cz) > 0) {
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); z0 = Math.min(z0, cz); z1 = Math.max(z1, cz);
    }
    ed.cx = (cellX(x0) + cellX(x1)) / 2;
    ed.cz = (cellZ(z0) + cellZ(z1)) / 2;
    ed.raio = 0;
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) if (world.h(cx, cz) > 0) ed.raio = Math.max(ed.raio, Math.hypot(cellX(cx) - ed.cx, cellZ(cz) - ed.cz) + 0.7);
  }
  /** Distância em que a ilha toda cabe e quanto o ponto olhado chega para perto da câmera (o lado de cá parece maior). */
  function enquadra() {
    const { lados, cima, baixo } = EDICAO.margem, tv = Math.tan((cam.fov * RAD) / 2), th = tv * cam.aspect * lados;
    const S = Math.sin(EDICAO.pitch[0]), C = Math.cos(EDICAO.pitch[0]);
    ed.cabe = Infinity;
    for (let recuo = 0; recuo <= ed.raio * 0.5; recuo += 0.5) {
      let d = 0;
      for (let i = 0; i < 48; i++) {
        const g = (i % 24) / 24 * DOIS_PI, lado = Math.sin(g) * ed.raio, perto = Math.cos(g) * ed.raio - recuo, h = i < 24 ? 0 : EDICAO.alto;
        const fundo = perto * C + h * S, alto = h * C - perto * S; // quanto está mais perto da câmera; altura na tela
        d = Math.max(d, Math.abs(lado) / th + fundo, Math.abs(alto) / (tv * (alto > 0 ? cima : baixo)) + fundo);
      }
      if (d < ed.cabe) { ed.cabe = d; ed.recuo = recuo; }
    }
  }
  /** Mantém o zoom e o ponto olhado dentro da ilha: de longe quase não anda; de perto vai até a praia. */
  function limitaEdicao() {
    ed.dist = clamp(ed.dist, EDICAO.perto, ed.cabe * EDICAO.folga);
    const max = ed.raio * clamp(1.25 - ed.dist / ed.cabe, 0.3, 0.92), dx = ed.x - ed.cx, dz = ed.z - ed.cz, d = Math.hypot(dx, dz);
    if (d > max) { ed.x = ed.cx + dx / d * max; ed.z = ed.cz + dz / d * max; }
  }
  /** Inclinação e recuo do ponto olhado na distância `d`. */
  function jeito(d) {
    const longe = clamp(d / ed.cabe, 0, 1);
    return [lerp(EDICAO.pitch[1], EDICAO.pitch[0], clamp((longe - 0.3) / 0.7, 0, 1)), ed.recuo * longe * longe];
  }
  /** Onde o ponto da tela cai no chão, contado de (ed.x, ed.z), com a vista de edição parada na distância `d`. */
  function sob(clientX, clientY, d) {
    const b = ctx.renderer.domElement.getBoundingClientRect(), th = Math.tan((cam.fov * RAD) / 2), [p, r] = jeito(d);
    const nx = ((clientX - b.left) / b.width * 2 - 1) * th * cam.aspect, ny = (1 - (clientY - b.top) / b.height * 2) * th;
    const S = Math.sin(p), C = Math.cos(p), t = d * S / Math.max(0.08, S - ny * C);
    const lado = nx * t, perto = r + d * C - (C + ny * S) * t, s = Math.sin(yaw), c = Math.cos(yaw);
    return [c * lado + s * perto, c * perto - s * lado];
  }
  function placeEdicao() {
    const k = suave(ed.k), s = Math.sin(yaw), c = Math.cos(yaw), [p, r] = jeito(ed.sd);
    const d = dist * (ed.sd / dist) ** k; // afasta por igual o tempo todo, sem disparar no começo
    const ex = ed.sx + s * r, ez = ed.sz + c * r;
    poe(lerp(x, ex, k), lerp(y, LEVEL_H, k), lerp(z, ez, k), d, lerp(pitch, p, k), s, c);
    // o mundo fica plano e a névoa vai para o fim do mar
    curveUniform.value = antes.curva * (1 - k);
    const fog = ctx.scene.fog;
    if (fog) { fog.near = lerp(antes.near, d + 24, k); fog.far = lerp(antes.far, d + 64, k); }
    const near = lerp(0.5, 3, k), far = lerp(150, 420, k);
    if (cam.near !== near || cam.far !== far) { cam.near = near; cam.far = far; cam.updateProjectionMatrix(); }
  }
  function updateEdicao(dt) {
    const alvo = ed.on ? 1 : 0;
    ed.k = alvo > ed.k ? Math.min(1, ed.k + dt / EDICAO.tempo) : Math.max(alvo, ed.k - dt / EDICAO.tempo);
    ed.sx = damp(ed.sx, ed.x, 10, dt);
    ed.sz = damp(ed.sz, ed.z, 10, dt);
    ed.sd = damp(ed.sd, ed.dist, 10, dt);
    if (!naEdicao()) fimEdicao();
  }
  function fimEdicao() {
    ed.on = false;
    ed.k = 0;
    if (!antes) return;
    curveUniform.value = antes.curva;
    Object.assign(ctx.scene.fog, { near: antes.near, far: antes.far });
    cam.near = 0.5;
    cam.far = 150;
    cam.updateProjectionMatrix();
    antes = null;
  }

  const raio = new THREE.Vector3();
  /** Raio que sai da câmera pelo ponto (px) da tela, em `raio`. */
  function mira(clientX, clientY) {
    const b = ctx.renderer.domElement.getBoundingClientRect();
    cam.updateMatrixWorld();
    raio.set((clientX - b.left) / b.width * 2 - 1, 1 - (clientY - b.top) / b.height * 2, 0.5).unproject(cam).sub(cam.position).normalize();
  }
  /** Célula sob o ponto da tela, contando a altura dos degraus (o mundo tem de estar plano: vista de edição). */
  function celula(clientX, clientY) {
    mira(clientX, clientY);
    if (raio.y > -1e-3) return null;
    const o = cam.position, topo = 3 * LEVEL_H;
    const t = Math.max(0, (topo - o.y) / raio.y); // nada é mais alto que o nível 3: começa ali
    let cx = Math.floor(o.x + raio.x * t + N / 2), cz = Math.floor(o.z + raio.z * t + N / 2);
    const px = Math.sign(raio.x), pz = Math.sign(raio.z), HALF = N / 2;
    for (let i = 0; i < 32; i++) { // anda de célula em célula até bater num topo ou numa parede
      const saiX = px ? (cx + (px > 0 ? 1 : 0) - HALF - o.x) / raio.x : Infinity, saiZ = pz ? (cz + (pz > 0 ? 1 : 0) - HALF - o.z) / raio.z : Infinity;
      const sai = Math.min(saiX, saiZ), h = Math.max(WATER_Y, ctx.world.topY(cx, cz));
      if (o.y + raio.y * sai <= h) return inMap(cx, cz) ? { cx, cz } : null;
      if (saiX < saiZ) cx += px; else cz += pz;
    }
    return null;
  }

  /** Campo de visão do formato da tela atual. */
  function lens() {
    cam.fov = ctx.device?.quadro.fov ?? FOV;
    cam.updateProjectionMatrix();
  }
  lens();

  // ---------- cenas: um plano fixo, longe do jogador (abertura, inauguração, chegada) ----------
  // a = o que está na tela; de → para em s segundos; volta: o destino é o jogador, onde ele estiver.
  const CENA = ['x', 'y', 'z', 'dist', 'yaw', 'pitch', 'plano'];
  let curva0 = 0; // curva do mundo antes da cena
  function pedeCena(o, s) {
    const antes = cena, volta = !o;
    if (volta && !antes) return Promise.resolve();
    if (!antes) curva0 = curveUniform.value;
    const a = antes?.a ?? { x, y, z, dist, yaw: gira(), pitch, plano: 0 }, para = {};
    if (!volta) {
      const chao = mode === 'dentro' ? 0 : ctx.world.groundY(o.x, o.z);
      Object.assign(para, { x: o.x, y: o.y ?? chao + LOOK_Y, z: o.z, dist: o.dist ?? a.dist, pitch: o.pitch ?? a.pitch, plano: o.plano ?? 0, yaw: a.yaw });
      if (o.yaw !== undefined) para.yaw = a.yaw + Math.atan2(Math.sin(o.yaw - a.yaw), Math.cos(o.yaw - a.yaw)); // pelo lado mais curto
    }
    antes?.ok();
    return new Promise((ok) => {
      cena = { a, de: { ...a }, para, volta, t: 0, s, ok };
      if (s <= 0) updateCena(0);
    });
  }
  function updateCena(dt) {
    const c = cena, { a } = c;
    c.t += dt;
    const k = c.s > 0 ? suave(clamp(c.t / c.s, 0, 1)) : 1;
    if (c.volta) {
      aim();
      const g = solto() ? yaw : 0;
      Object.assign(c.para, target, { pitch: inclina(), plano: 0, yaw: c.de.yaw + Math.atan2(Math.sin(g - c.de.yaw), Math.cos(g - c.de.yaw)) });
    }
    for (const n of CENA) a[n] = lerp(c.de[n], c.para[n], k);
    curveUniform.value = curva0 * (1 - a.plano);
    lastX = ctx.player.pos.x;
    lastZ = ctx.player.pos.z;
    aheadX = aheadZ = 0;
    const f = abalo * abaloT / 0.22, tx = Math.sin(abaloT * 95) * f, sen = Math.sin(a.yaw), cos = Math.cos(a.yaw);
    poe(a.x + tx * cos, a.y + Math.sin(abaloT * 71 + 1) * f * 0.7, a.z - tx * sen, a.dist, a.pitch, sen, cos);
    if (k < 1) return;
    if (c.volta) { ({ x, y, z, dist, pitch } = a); fimCena(); } else c.ok();
  }
  function fimCena() {
    if (!cena) return;
    const { ok, a } = cena;
    cena = null;
    if (curveUniform.value === curva0 * (1 - a.plano)) curveUniform.value = curva0; // se já mudou, foi a troca de sala: vale a dela
    ok();
  }

  /** Corta para o jogador, sem viagem. */
  function snap() {
    fimCena();
    if (naEdicao()) fimEdicao();
    encosta();
  }
  function encosta() {
    mode = ctx.mode;
    yaw = yawTo;
    pitch = inclina();
    aheadX = aheadZ = 0;
    lastX = ctx.player.pos.x;
    lastZ = ctx.player.pos.z;
    aim();
    ({ x, y, z, dist } = target);
    place();
  }

  // ---------- passeio do menu e chegada ao jogador ----------
  let voo = null; // { rota, len, u, t } passeando; { de, t, dur, ok } chegando
  const lugar = new THREE.Vector3();

  /** Volta fechada pelos lugares bonitos, na ordem em que ficam em volta do centro (o caminho não se cruza). */
  function fazRota() {
    const { points, spawn, building } = ctx.world, chafariz = building('fountain')?.obj;
    const p = PASSEIO.lugares.filter((n) => points[n]).map((n) => ({ n, x: cellX(points[n].cx), z: cellZ(points[n].cz) - PASSEIO.norte }));
    const praca = p.find((q) => q.n === PASSEIO.comeco);
    if (praca && chafariz) praca.x = cellX(chafariz.cx + 1); // começa com o chafariz no meio da vista
    if (p.length < 3) for (const [a, b] of [[0, 0], [7, 0], [3, -5]]) p.push({ x: cellX(spawn.cx + a), z: cellZ(spawn.cz + b) });
    const mx = p.reduce((s, q) => s + q.x, 0) / p.length, mz = p.reduce((s, q) => s + q.z, 0) / p.length;
    for (const q of p) if (q.n !== PASSEIO.comeco) { q.x = lerp(mx, q.x, PASSEIO.dentro); q.z = lerp(mz, q.z, PASSEIO.dentro); }
    p.sort((a, b) => Math.atan2(a.z - mz, a.x - mx) - Math.atan2(b.z - mz, b.x - mx));
    const i = Math.max(0, p.findIndex((q) => q.n === PASSEIO.comeco));
    const rota = new THREE.CatmullRomCurve3([...p.slice(i), ...p.slice(0, i)].map((q) => new THREE.Vector3(q.x, 0, q.z)), true, 'centripetal');
    rota.arcLengthDivisions = 400;
    return rota;
  }

  /** Um telhado entre a câmera e o ponto olhado taparia a vista. */
  function tapado() {
    const meia = 3 + 3 * clamp(cam.aspect, 0.4, 1.6), camX = lugar.x - 2 * clamp(cam.aspect - 1, 0, 1);
    return ctx.world.buildings.some(({ def, obj }) => {
      const { w } = footprint(obj), dx = cellX(obj.cx) + w / 2 - 0.5 - camX, norte = cellZ(obj.cz) - 0.5 - lugar.z;
      return def.acao && Math.abs(dx) < meia + w / 2 && norte > 1.5 && norte < 11;
    }) ? 1 : 0;
  }

  function passeia(dt, ja = false) {
    voo.u = (voo.u + (dt * PASSEIO.vel) / voo.len) % 1;
    voo.t += dt;
    voo.rota.getPointAt(voo.u, lugar);
    if (!ja) { // arredonda as esquinas do caminho
      lugar.x = damp(voo.x, lugar.x, 0.7, dt);
      lugar.z = damp(voo.z, lugar.z, 0.7, dt);
    }
    voo.x = lugar.x;
    voo.z = lugar.z;
    voo.alvo = damp(voo.alvo, tapado(), 0.9, dt); // duas suavizações seguidas: começa e termina sem tranco
    voo.alto = ja ? voo.alvo = tapado() : damp(voo.alto, voo.alvo, 0.9, dt);
    dist = (PASSEIO.dist + Math.sin(voo.t * 0.13) * PASSEIO.vai) * lerp(1, ctx.device?.quadro.longe ?? 1, 0.7)
      * lerp(1, PASSEIO.telhado.perto, voo.alto);
    x = lugar.x - dist * PASSEIO.lado * clamp(cam.aspect - 1, 0, 1);
    z = lugar.z;
    const chao = Math.max(0.4, ctx.world.groundY(lugar.x, lugar.z)) + 1;
    voo.chao = ja ? chao : damp(voo.chao, chao, 1, dt);
    y = ja ? chao : damp(y, voo.chao, 1, dt); // degraus viram rampa
    pitch = lerp(PASSEIO.pitch, PASSEIO.telhado.pitch, voo.alto);
    place();
  }

  function chega(dt) {
    voo.t = Math.min(1, voo.t + dt / voo.dur);
    const { de, alto } = voo, k = suave(voo.t);
    aim();
    x = lerp(de.x, target.x, k);
    y = lerp(de.y, target.y, k);
    z = lerp(de.z, target.z, k);
    dist = lerp(de.dist, target.dist, k) + Math.sin(Math.PI * k) * alto; // sobe no meio do caminho e desce
    pitch = lerp(de.pitch, inclina(), k);
    place();
    if (voo.t < 1) return;
    const { ok } = voo;
    voo = null;
    lastX = ctx.player.pos.x;
    lastZ = ctx.player.pos.z;
    ok();
  }

  return {
    snap, celula,
    lens() {
      lens();
      if (naEdicao()) { // virou o aparelho no meio da edição: a ilha inteira continua inteira
        const f = ed.dist / ed.cabe;
        enquadra();
        ed.dist = f * ed.cabe;
        limitaEdicao();
      }
    },
    /** Giro que está na tela agora (rad, entre -PI e PI): 0 = câmera ao sul, PI/2 = a leste. Dentro das casas é sempre 0. */
    get yaw() { return gira(); },
    /** Giro de quando se está fora ou no deserto, mesmo com o jogador dentro de casa. */
    get yawFora() { return yaw; },
    /** Soma ao giro pedido. Positivo: a câmera anda para a direita dela (o que está perto vai para a esquerda da tela). */
    gira(rad) { if (solto() && !voo && !cena) yawTo = clamp(yawTo + rad, yaw - DOIS_PI, yaw + DOIS_PI); },
    /** Vai para um giro certo pelo lado mais curto; com `ja`, na hora. */
    setYaw(rad, ja = false) {
      yawTo = yaw + Math.atan2(Math.sin(rad - yaw), Math.cos(rad - yaw));
      if (ja) yaw = yawTo;
    },

    /** Liga ou desliga a vista de edição (só do lado de fora). A troca leva 1,5 s. */
    edicao(on) {
      if (on === ed.on || (on && ctx.mode !== 'fora')) return;
      ed.on = on;
      if (!on) return;
      if (cena) { fimCena(); encosta(); }
      const { fog } = ctx.scene;
      antes ??= { curva: curveUniform.value, near: fog.near, far: fog.far };
      medeIlha();
      enquadra();
      ed.x = ed.cx;
      ed.z = ed.cz;
      ed.dist = ed.cabe;
      if (ed.k === 0) Object.assign(ed, { sx: ed.x, sz: ed.z, sd: ed.dist });
    },
    /**
     * Plano de cinema: a câmera vai em `s` segundos (0 = corta) olhar para (x, z) da ilha ou da sala e fica lá. Resolve ao chegar.
     * yaw e pitch em rad (yaw 0 = do sul; omitidos, os de agora); dist e y (altura olhada) em m; plano: 0..1, quanto a curva do mundo some.
     * cena(null, { s }) volta para o jogador. Entrar, sair ou editar a ilha acaba com a cena. Não trava o jogador: quem chama usa player.locked.
     */
    cena: (o, { s = o?.s ?? 1.2 } = {}) => pedeCena(o, s),
    get emCena() { return !!cena; },
    /** Quanto da vista de edição está na tela: 0 = nada, 1 = chegou. */
    get emEdicao() { return ed.k; },
    /** Anda com o ponto olhado, em metros: dx para a direita da tela, dz para baixo dela. */
    panEdicao(dx, dz) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      ed.x += dx * c + dz * s;
      ed.z += dz * c - dx * s;
      limitaEdicao();
    },
    /** Multiplica a distância: menos de 1 chega perto, mais de 1 afasta. Com (clientX, clientY), o lugar sob o ponteiro fica onde está. */
    zoomEdicao(f, clientX, clientY) {
      const d = clamp(ed.dist * f, EDICAO.perto, ed.cabe * EDICAO.folga);
      if (clientX !== undefined) {
        const a = sob(clientX, clientY, ed.dist), b = sob(clientX, clientY, d);
        ed.x += a[0] - b[0];
        ed.z += a[1] - b[1];
      }
      ed.dist = d;
      limitaEdicao();
    },
    /** Arrasta a ilha com o dedo ou o mouse: o chão acompanha o ponteiro (dx, dy em px da tela). */
    arrastaEdicao(dx, dy) {
      const m = 2 * Math.tan((cam.fov * RAD) / 2) * ed.sd / (ctx.device?.h ?? innerHeight);
      this.panEdicao(-dx * m, -dy * m / Math.sin(EDICAO.pitch[0]));
    },
    /** Começa a passear pela ilha (menu). */
    tour() {
      fimCena();
      if (naEdicao()) fimEdicao();
      yaw = yawTo = 0; // o passeio olha sempre do sul
      const rota = fazRota();
      voo = { rota, len: rota.getLength(), u: 0, t: 0, alvo: 0, alto: 0, chao: 0, x: 0, z: 0 };
      mode = ctx.mode;
      aheadX = aheadZ = 0;
      passeia(0, true);
    },
    /** Sai do passeio e desce até o jogador. Resolve ao chegar. (Na abertura a tela está escura: viagem curta.) */
    land() {
      if (!voo) return Promise.resolve();
      const longe = Math.hypot(ctx.player.pos.x - x, ctx.player.pos.z - z);
      return new Promise((ok) => {
        voo = { de: { x, y, z, dist, pitch }, t: 0, dur: ctx.abertura?.deve ? 0.8 : clamp(1.7 + longe * 0.04, 1.9, 3.2), alto: Math.min(7, longe * 0.18), ok };
      });
    },
    /** Ponto olhado enquanto a câmera está solta do jogador (menu e edição); senão, null. */
    get solta() {
      if (naEdicao()) return lugar.set(ed.sx, LEVEL_H, ed.sz);
      return voo ? lugar.set(x, y - LOOK_Y, z) : null;
    },
    /** Positivo afasta. Aceita passos (1) ou o deltaY da roda (100). */
    zoom(delta) {
      if (!delta) return;
      wanted = clamp(wanted + (Math.abs(delta) > 10 ? delta / 100 : delta), ZOOM_MIN, ZOOM_MAX);
    },
    /** Ponto central da conversa (altura do peito ou da cabeça); null volta ao jogador. opts.dist fixa a distância. */
    focus(fx, fy, fz, opts = {}) {
      focusOn = fx === null || fx === undefined ? null : { x: fx, y: fy ?? ctx.player.pos.y + 0.7, z: fz, dist: opts.dist };
    },
    /** Tremidinha de impacto; `forca` em metros. A mais forte vence. */
    shake(forca) {
      if (forca < (abalo * abaloT) / 0.22) return;
      abalo = forca;
      abaloT = 0.22;
    },
    update(dt) {
      abaloT = Math.max(0, abaloT - dt);
      if (voo) { if (voo.rota) passeia(dt); else chega(dt); return; }
      const p = ctx.player.pos;
      if (mode !== ctx.mode) { snap(); return; }
      if (dt <= 0) return;
      if (cena) { updateCena(dt); return; }
      roda(dt);
      if (naEdicao()) updateEdicao(dt);
      const dx = p.x - lastX, dz = p.z - lastZ;
      if (solto() && Math.hypot(dx, dz) > 3) { encosta(); return; } // teleporte (na saída da edição, a viagem de volta continua)
      lastX = p.x;
      lastZ = p.z;
      aheadX = damp(aheadX, clamp(dx / dt, -4, 4) * 0.35, 2.5, dt);
      aheadZ = damp(aheadZ, clamp(dz / dt, -4, 4) * 0.35, 2.5, dt);
      aim();
      x = damp(x, target.x, 5, dt);
      z = damp(z, target.z, 5, dt);
      y = damp(y, target.y, 3.5, dt); // mais lento: o pulinho não sacode a tela
      dist = damp(dist, target.dist, 6, dt);
      place();
    },
  };
}
