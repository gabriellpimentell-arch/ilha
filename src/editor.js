// Modo edição da ilha, aberto pela plaquinha (dono: 22; interface: 11).
// Só move: quem perde o lugar vai para a bandeja (state.bandeja), e com ela cheia não se sai. Terreno, piso, praia, relevo e pontes são livres.
// As regras (o que cabe onde) são de world.js: fits, settle, lift, sculpt, load. Aqui ficam o dedo, a prévia, os botões e o desfazer.
import * as THREE from 'three';
import { KINDS, LEVEL_H, N, WATER_Y, cellX, cellZ, clamp, hash, inMap, toCell } from './core.js';
import { BUILDINGS, cellsOf, isBuilding, pierOf, stripOf, yawOf } from './data/buildings.js';
import { CORTE } from './data/receitas.js';
import { isObra, obraCells } from './data/vila.js';
import { WILD } from './world.js';
import { icon, kindIcon } from './icons.js';

const VOLTAS = 40;          // quantos passos o Desfazer guarda
const FOLGA = 6;            // px que o dedo pode tremer sem virar arrasto
const SEM_QUERER = 0.4;     // s: se o segundo dedo vem até aqui, o que o primeiro pintou volta atrás
const ESPERA = 0.1;         // s: no toque, o pincel espera para ver se vem o segundo dedo
const RECADO = 4.5;         // s que um aviso fica
const TORCE = 0.14;         // rad que os dois dedos torcem antes de girar a vista
const COR = {
  sim: '#48d233', frente: '#ffe066', nao: '#f23f2b', sai: '#ff961a', tanto: '#d9cdb4', brilho: '#ffc928',
};

/** Pincéis: op de world.sculpt, som e dica de cada um. */
const PINCEIS = {
  terra: { op: 'land', som: 'ed_terra', dica: 'Pinte a água para ganhar terra.' },
  praia: { op: 'beach', som: 'ed_terra', dica: 'Pinte para virar praia.' },
  agua: { op: 'water', som: 'ed_agua', dica: 'Pinte a terra para virar água.' },
  subir: { op: 'raise', som: 'ed_terra', dica: 'Cada passada sobe um degrau.' },
  descer: { op: 'lower', som: 'ed_terra', dica: 'Cada passada desce um degrau.' },
  piso: { op: 'floor', som: 'ed_terra', dica: 'Escolha o piso e pinte o chão.' },
  ponte: { op: 'bridge', som: 'ed_ponte', dica: 'Pinte a água para fazer uma ponte.' },
  semPonte: { op: 'unbridge', som: 'ed_terra', dica: 'Pinte uma ponte para tirar.' },
};
/** Barra de ferramentas: [id, ícone, texto, nome completo]. */
const BARRA = [
  ['mover', 'ed_mover', 'Mover', 'Mover as coisas da ilha'],
  ['vista', 'tool_hand', 'Passear', 'Arrastar a vista'],
  ['terra', 'ed_terra', 'Terra', 'Pôr terra'],
  ['praia', 'ed_praia', 'Praia', 'Pôr praia'],
  ['agua', 'ed_agua', 'Água', 'Tirar terra: vira água'],
  ['subir', 'ed_subir', 'Subir', 'Subir o chão'],
  ['descer', 'ed_descer', 'Descer', 'Descer o chão'],
  ['piso', 'ed_piso', 'Piso', 'Trocar o piso'],
  ['ponte', 'ed_ponte', 'Ponte', 'Fazer ponte'],
  ['semPonte', 'ed_sem_ponte', 'Sem ponte', 'Tirar ponte'],
];
/** Na história a plaquinha só move e gira: o chão é com a pá. */
const SO_MOVE = new Set(['mover', 'vista']);
const NOMES = {
  tree: 'Macieira', sapling: 'Mudinha', sprout: 'Broto', rock: 'Pedra', sellbox: 'Caixa de vendas', mailbox: 'Caixa de correio', lamp: 'Poste de luz',
  fence: 'Cerca', fence_white: 'Cerca branca', bench: 'Banco', bush: 'Arbusto', palm: 'Coqueiro', pine: 'Pinheiro', flowerpot: 'Vaso de flores',
  sign: 'Placa', parasol: 'Guarda-sol', barrel: 'Barril', crate: 'Caixote', shell: 'Concha', placa_ilha: 'Plaquinha da ilha', cocho: 'Cocho',
  feno: 'Feno', porteira: 'Porteira', vila_canteiro: 'Canteiro de cactos', vila_estatua: 'Estátua do Tatuzão', vila_varal: 'Varal de luzinhas',
  flower_red: 'Flor vermelha', flower_yellow: 'Flor amarela', flower_blue: 'Flor azul', flower_pink: 'Flor rosa', flower_white: 'Flor branca', flower_purple: 'Flor roxa',
  galho: 'Galho', pedrinha: 'Pedrinha', vidrinho: 'Vidrinho do mar', tronco: 'Tronco', bancada: 'Bancada', cama_folhas: 'Cama de folhas',
  entulho_a: 'Entulho', entulho_b: 'Entulho', entulho_c: 'Entulho', banco_quebrado: 'Banco quebrado', poste_torto: 'Poste torto',
  vaso_quebrado: 'Vaso quebrado', coluna_caida: 'Coluna caída',
};
const RUINA = { townhall: 'townhall_ruina', fountain: 'fountain_ruina' };
const FRUTEIRAS = { orange: 'Laranjeira', pear: 'Pereira', cherry: 'Cerejeira', peach: 'Pessegueiro', banana: 'Bananeira' };
const nomeComum = (o) => BUILDINGS[o.type]?.nome ?? (o.corte !== undefined ? (o.type === 'rock' ? 'Pedra quebrada' : 'Toco') : null) ?? (o.type === 'tree' ? FRUTEIRAS[o.fruta] : null) ?? NOMES[o.type] ?? 'Peça';

/** Modelo do objeto como props.js desenha (plantas mudam com o estágio). */
function modeloDe(assets, o) {
  if (o.corte !== undefined) return CORTE[o.type]?.sobra ?? o.type;
  if (o.obra && RUINA[o.type]) return RUINA[o.type];
  if (o.type === 'tree') return ['sprout', 'sapling'][o.stage] ?? (assets.has(`tree_${o.fruta}`) ? `tree_${o.fruta}` : 'tree');
  if (o.type.startsWith('flower_') && o.stage === 0) return 'sprout';
  if (WILD.has(o.type) && (o.stage === 0 || o.stage === 1)) return ['sprout', 'sapling'][o.stage];
  return o.type;
}
const SOLTOS = new Set(['galho', 'pedrinha', 'vidrinho', 'tronco', 'vaso_quebrado']);
/** Células que o objeto cobre em (cx, cz, rot). */
const celulasDe = (o) => (isObra(o.type) ? obraCells(o) : cellsOf(o));
/** Tamanho em células (w x d) e quanto o canto noroeste fica de (cx, cz): só a cama de folhas virada foge de 0. */
function tamanhoDe(o) {
  if (isObra(o.type)) return { w: 1, d: 1, i: 0, j: 0 };
  const c = cellsOf({ ...o, cx: 0, cz: 0, rot: o.rot ?? 0 }), xs = c.map((p) => p[0]), zs = c.map((p) => p[1]), i = Math.min(...xs), j = Math.min(...zs);
  return { w: Math.max(...xs) - i + 1, d: Math.max(...zs) - j + 1, i, j };
}
const copia = (v) => JSON.parse(JSON.stringify(v));
const plural = (n, um, muitos) => (n === 1 ? um : muitos.replace('#', n));

export function createEditor(ctx) {
  const { world, state, events, assets } = ctx;
  const som = (nome, opts) => ctx.audio?.play(nome, opts);
  const historia = !!ctx.historia?.ativa, barra = BARRA.filter(([id]) => !historia || SO_MOVE.has(id));
  /** Terreno em obra diz o que vai ser: 'Obra: Casa do Zeca'. */
  const nomeDe = (o) => (isBuilding(o.type) && historia ? `${o.obra ? 'Obra: ' : ''}${ctx.obra.nome(o)}` : nomeComum(o));

  let ativo = false;
  let ferramenta = 'mover', tamanho = 1, piso = 2;
  let pega = null;          // quem está na mão: { obj, rot, mx, mz (centro, em células), cx, cz, r (resposta de fits), daBandeja, y, no }
  let sobre = null;         // objeto sob o mouse
  let gesto = null;         // o que o dedo está fazendo (ver "dedo e mouse")
  let historico = [], comeco = null;

  // ---------- desenhos sobre o chão ----------
  const marcas = new THREE.Group();
  marcas.name = 'edicao';
  marcas.visible = false;
  ctx.scene.add(marcas);

  /** Lote de instâncias coloridas refeito a cada mudança. */
  function lote(geo, mat, cap, ordem) {
    const m = new THREE.InstancedMesh(geo, mat, cap), cor = new THREE.Color();
    m.setColorAt(0, cor); // cria o atributo antes do primeiro desenho
    m.frustumCulled = false;
    m.renderOrder = ordem;
    m.count = 0;
    marcas.add(m);
    return {
      zera() { m.count = 0; m.visible = false; },
      poe(mat4, c) {
        if (m.count >= cap) return;
        m.setMatrixAt(m.count, mat4);
        m.setColorAt(m.count, cor.set(c));
        m.count++;
        m.visible = true;
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      },
    };
  }
  const plano = { transparent: true, depthWrite: false, fog: false, toneMapped: false };
  /** Ladrilho de cantos redondos com borda branca: aparece por cima de tudo, para a pegada nunca sumir atrás de uma copa. */
  const ladrilho = (a, r) => {
    const s = new THREE.Shape();
    s.moveTo(-a + r, -a).lineTo(a - r, -a).quadraticCurveTo(a, -a, a, -a + r).lineTo(a, a - r).quadraticCurveTo(a, a, a - r, a)
      .lineTo(-a + r, a).quadraticCurveTo(-a, a, -a, a - r).lineTo(-a, -a + r).quadraticCurveTo(-a, -a, -a + r, -a);
    return new THREE.ShapeGeometry(s, 3).rotateX(-Math.PI / 2);
  };
  const borda = lote(ladrilho(0.49, 0.16), new THREE.MeshBasicMaterial({ ...plano, depthTest: false, opacity: 0.8 }), 160, 19);
  const chao = lote(ladrilho(0.42, 0.12), new THREE.MeshBasicMaterial({ ...plano, depthTest: false, opacity: 0.85 }), 160, 20);
  /** Cortina de luz em volta de um objeto: forte embaixo, some para cima. */
  const cortina = (() => {
    const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.5, 0).toNonIndexed();
    const p = g.attributes.position, c = new Float32Array(p.count * 4).fill(1);
    for (let i = 0; i < p.count; i++) c[i * 4 + 3] = p.getY(i) > 0.5 ? 0 : 1;
    return g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  })();
  const luzes = lote(cortina, new THREE.MeshBasicMaterial({ ...plano, vertexColors: true, side: THREE.DoubleSide }), 64, 21);
  // Setinha em cima de quem vai para a bandeja: aparece mesmo por baixo da casa que chega.
  const seta = (() => {
    const s = new THREE.Shape([[0, 0], [0.42, 0.42], [0.17, 0.42], [0.17, 0.85], [-0.17, 0.85], [-0.17, 0.42], [-0.42, 0.42]].map((p) => new THREE.Vector2(...p)));
    return new THREE.ShapeGeometry(s);
  })(), semFundo = new THREE.MeshBasicMaterial({ ...plano, depthTest: false });
  const contorno = lote(seta, semFundo, 48, 23), setas = lote(seta, semFundo, 48, 24);
  const m4 = new THREE.Matrix4(), p3 = new THREE.Vector3();
  const alturaDe = (cx, cz) => Math.max(world.topY(cx, cz), WATER_Y);
  function marcaCelula(cx, cz, cor) {
    if (!inMap(cx, cz)) return;
    m4.makeTranslation(cellX(cx), alturaDe(cx, cz) + 0.05, cellZ(cz));
    borda.poe(m4, '#ffffff');
    chao.poe(m4, cor);
  }

  // ---------- caixas dos objetos (para o toque e para a cortina) ----------
  const medidas = new Map(); // modelo -> { raio, topo }
  function medida(modelo) {
    if (!medidas.has(modelo)) {
      const b = assets.has(modelo) ? new THREE.Box3().setFromObject(assets.make(modelo)) : new THREE.Box3(new THREE.Vector3(-0.4, 0, -0.4), new THREE.Vector3(0.4, 0.8, 0.4));
      medidas.set(modelo, { raio: Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), topo: b.max.y });
    }
    return medidas.get(modelo);
  }
  /** { x, z, y (pé), w, d, h } em metros. */
  function caixaDe(o, y = world.topY(o.cx, o.cz)) {
    const { raio, topo } = medida(modeloDe(assets, o)), cel = celulasDe(o);
    const x0 = Math.min(...cel.map((c) => c[0])), x1 = Math.max(...cel.map((c) => c[0])), z0 = Math.min(...cel.map((c) => c[1])), z1 = Math.max(...cel.map((c) => c[1]));
    const sobra = cel.length > 1 ? 0 : clamp(raio * 2, 0.6, 1.3) - 1;
    return { x: (cellX(x0) + cellX(x1)) / 2, z: (cellZ(z0) + cellZ(z1)) / 2, y, w: x1 - x0 + 1 + sobra, d: z1 - z0 + 1 + sobra, h: Math.max(0.35, topo) };
  }
  function marcaObjeto(o, cor, y) {
    const c = caixaDe(o, y);
    luzes.poe(m4.makeScale(c.w + 0.1, clamp(c.h * 0.8, 0.9, 2.4), c.d + 0.1).setPosition(c.x, c.y + 0.03, c.z), cor);
  }

  const olhar = new THREE.Quaternion(), tam = new THREE.Vector3(), cima = new THREE.Vector3();
  function marcaSeta(o) {
    const c = caixaDe(o);
    olhar.copy(ctx.camera.quaternion); // sempre de frente para a tela; de longe, maior
    cima.set(0, 1, 0).applyQuaternion(olhar);
    const k = clamp(ctx.camera.position.distanceTo(p3.set(c.x, c.y + c.h * 0.7, c.z)) / 34, 0.8, 1.5);
    setas.poe(m4.compose(p3, olhar, tam.setScalar(k)), COR.sai);
    // contorno branco: a mesma seta, um pouco maior, por baixo
    contorno.poe(m4.compose(p3.addScaledVector(cima, -0.12 * k), olhar, tam.setScalar(k * 1.27)), '#ffffff');
  }

  // ---------- prévia ----------
  const fantasma = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.86 });
  function criaPrevia(o) {
    const nome = modeloDe(assets, o), no = new THREE.Group();
    if (assets.has(nome)) no.add(assets.make(nome));
    no.traverse((m) => { if (m.isMesh) { m.material = fantasma; m.castShadow = m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 22; } });
    marcas.add(no);
    return no;
  }

  // ---------- raio do dedo ----------
  const raio = new THREE.Raycaster(), tela = new THREE.Vector2(), caixa = new THREE.Box3();
  function mira(x, y) {
    ctx.camera.updateMatrixWorld();
    const r = ctx.renderer.domElement.getBoundingClientRect();
    raio.setFromCamera(tela.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), ctx.camera);
    return raio.ray;
  }
  /** Célula do chão sob o ponto da tela, [cx, cz], ou null (fora do mapa). */
  function celula(x, y) {
    const c = ctx.cam.celula(x, y);
    return c && inMap(c.cx, c.cz) ? [c.cx, c.cz] : null;
  }
  /** Objeto sob o ponto da tela: o primeiro que o raio encontra; com o dedo, vale um pouco em volta. */
  function objetoEm(x, y, dedo) {
    const ray = mira(x, y);
    let melhor = null, perto = Infinity;
    for (const o of world.objects) {
      if (o.type === 'horta') continue; // presa na terra arada
      const c = caixaDe(o);
      caixa.min.set(c.x - c.w / 2, c.y, c.z - c.d / 2);
      caixa.max.set(c.x + c.w / 2, c.y + c.h, c.z + c.d / 2);
      const p = ray.intersectBox(caixa, p3), d = p ? p.distanceTo(ray.origin) : Infinity;
      if (d < perto) { perto = d; melhor = o; }
    }
    if (melhor || !dedo) return melhor;
    const c = celula(x, y);
    if (!c) return null;
    for (const [i, j] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const o = world.objectAt(c[0] + i, c[1] + j);
      if (o && o.type !== 'horta') return o;
    }
    return null;
  }
  /** Ponto do chão (plano) sob a tela: base do arrasto da vista. */
  function chaoEm(x, y, para) {
    const { origin, direction } = mira(x, y), t = Math.min(160, (origin.y - LEVEL_H) / Math.max(0.06, -direction.y));
    return para.copy(origin).addScaledVector(direction, t);
  }
  const antes = new THREE.Vector3(), agora = new THREE.Vector3();
  function arrastaVista(x0, y0, x1, y1) {
    chaoEm(x0, y0, antes);
    chaoEm(x1, y1, agora);
    antes.sub(agora);
    const e = ctx.camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1, rx = e[0] / l, rz = e[2] / l; // direita da tela, no chão
    ctx.cam.panEdicao(antes.x * rx + antes.z * rz, antes.z * rx - antes.x * rz);
  }

  // ---------- desfazer ----------
  const retrato = () => ({ mundo: world.serialize(), bandeja: copia(state.bandeja) });
  function guarda(r) {
    historico.push(r);
    if (historico.length > VOLTAS) historico.shift();
  }
  function volta(r) {
    world.load(r.mundo);
    state.bandeja = copia(r.bandeja);
    mudou();
  }
  function desfaz() {
    if (pega) { solta(); return; }
    const r = historico.pop();
    if (!r) return;
    volta(r);
    som('ui_close');
  }
  async function desfazTudo() {
    if (!historico.length && !pega) return;
    if (!await pergunta('Voltar a ilha para como estava quando você abriu a edição?', 'Voltar tudo', 'Deixar assim')) return;
    if (pega) solta();
    historico = [];
    volta(comeco);
    som('ui_close');
    recado('Pronto, tudo como antes.');
  }
  /** Depois de qualquer mudança que vale. */
  function mudou() {
    ctx.save?.mark?.();
    sobre = null;
    // Quem estava parado ali não pode ficar na água nem dentro de uma parede (a página pode fechar no meio da edição).
    const { x, z } = ctx.player.pos;
    if (!pisavel(toCell(x), toCell(z))) {
      const c = lugarDoJogador();
      if (c) ctx.player.teleport(cellX(c.cx), cellZ(c.cz), 0);
    }
    pinta();
    desenhaBarras();
  }

  // ---------- mover ----------
  /** Põe o objeto na mão. O original some da ilha só no desenho (props.js escuta os eventos); em world.js ele continua no lugar até confirmar. */
  function segura(obj, daBandeja = false) {
    const { w, d, i, j } = tamanhoDe(obj);
    let mx = obj.cx + i + (w - 1) / 2, mz = obj.cz + j + (d - 1) / 2;
    if (daBandeja) {
      const c = celula(innerWidth / 2, innerHeight * 0.45) ?? [N / 2, N / 2];
      [mx, mz] = c;
    } else events.emit('object:remove', { obj });
    pega = { obj, rot: obj.rot ?? 0, mx, mz, cx: obj.cx, cz: obj.cz, r: null, daBandeja, no: criaPrevia(obj), y: null, t: 0 };
    sobre = null;
    som('ed_pega');
    preve();
    desenhaBarras();
  }
  /** Larga sem mudar nada. */
  function solta() {
    if (!pega) return;
    const { obj, no, daBandeja } = pega;
    marcas.remove(no);
    pega = null;
    if (!daBandeja) events.emit('object:add', { obj });
    som('ui_close');
    pinta();
    desenhaBarras();
  }
  const noLugar = () => pega && !pega.daBandeja && pega.cx === pega.obj.cx && pega.cz === pega.obj.cz && pega.rot === (pega.obj.rot ?? 0);
  /** Refaz a conta do lugar da peça na mão. */
  function preve() {
    const { obj, rot, mx, mz } = pega, { w, d, i, j } = tamanhoDe({ ...obj, rot });
    const x0 = clamp(Math.floor(mx - (w - 1) / 2 + 0.5), 0, N - w), z0 = clamp(Math.floor(mz - (d - 1) / 2 + 0.5), 0, N - d);
    pega.cx = x0 - i;
    pega.cz = z0 - j;
    pega.r = world.fits(obj, pega.cx, pega.cz, rot);
    const { no, cx, cz } = pega, novo = { ...obj, cx, cz, rot };
    no.position.x = cellX(x0) + (w - 1) / 2;
    no.position.z = cellZ(z0) + (d - 1) / 2;
    // a construção aplaina o chão: fica na altura mais comum embaixo dela, como em world.js
    const conta = [0, 0, 0, 0];
    for (const [x, z] of celulasDe(novo)) conta[world.h(x, z)]++;
    pega.y = Math.max(WATER_Y, conta.indexOf(Math.max(...conta)) * LEVEL_H);
    no.rotation.y = semLado(obj) ? hash(cx, cz, 23) * Math.PI * 2 : yawOf({ rot });
    fantasma.color.set(pega.r.ok ? '#ffffff' : '#ff9d8f');
    pinta();
    desenhaPeca();
  }
  function gira(n = 1) {
    if (!pega || semLado(pega.obj)) return;
    pega.rot = (pega.rot + n + 4) % 4;
    som('girar');
    preve();
  }
  /** Plantas, pedras e conchas são iguais de todo lado: não há o que girar. */
  const semLado = (o) => o.type === 'tree' || WILD.has(o.type) || o.type === 'rock' || o.type === 'shell' || o.type.startsWith('flower_') || o.type.startsWith('entulho_') || SOLTOS.has(o.type);
  function vaiPara(c, dx = 0, dz = 0) {
    if (!c || (pega.mx === c[0] + dx && pega.mz === c[1] + dz)) return;
    pega.mx = c[0] + dx;
    pega.mz = c[1] + dz;
    preve();
  }
  function confirma() {
    if (!pega) return;
    if (noLugar()) { solta(); return; }
    if (!pega.r.ok) { recado(pega.r.reason, true); treme('.ed-peca'); return; }
    const { obj, cx, cz, rot, no, daBandeja } = pega, foto = retrato(), r = world.settle(obj, cx, cz, rot);
    if (!r.ok) { recado(r.reason, true); return; }
    guarda(foto);
    marcas.remove(no);
    pega = null;
    if (daBandeja) state.bandeja.splice(state.bandeja.indexOf(obj), 1);
    paraBandeja(r.saiu);
    som('ed_poe');
    mudou();
  }
  function guardaNaBandeja() {
    if (!pega || pega.daBandeja || isBuilding(pega.obj.type)) return;
    const { obj, no } = pega, foto = retrato();
    marcas.remove(no);
    pega = null;
    if (world.lift(obj.id)) { guarda(foto); paraBandeja([obj]); }
    som('bag_open');
    mudou();
  }
  function paraBandeja(lista) {
    if (!lista.length) return;
    state.bandeja.push(...lista);
    recado(lista.length === 1 ? `${nomeDe(lista[0])}: está na bandeja.` : `${lista.length} coisas foram para a bandeja.`);
    treme('.ed-bandeja', 'pula');
  }

  // ---------- pincéis ----------
  /** Células do pincel com o centro em [cx, cz]. */
  function pincel([cx, cz]) {
    const r = (tamanho - 1) / 2, out = [];
    for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) if (inMap(x, z)) out.push([x, z]);
    return out;
  }
  const tracoNovo = () => ({ ...PINCEIS[ferramenta], feitas: new Set(), foto: null, saiu: [], motivo: '', fim: null });
  /** Passa o pincel até a célula `c`, sem pular nenhuma no caminho. Cada célula muda uma vez só por passada. */
  function passa(traco, c) {
    const de = traco.fim ?? c, n = Math.max(1, Math.abs(c[0] - de[0]), Math.abs(c[1] - de[1]));
    let fez = false;
    for (let i = traco.fim ? 1 : 0; i <= n; i++) {
      const meio = [Math.round(de[0] + (c[0] - de[0]) * i / n), Math.round(de[1] + (c[1] - de[1]) * i / n)];
      for (const [x, z] of pincel(meio)) {
        const k = z * N + x;
        if (traco.feitas.has(k)) continue;
        traco.feitas.add(k);
        const r = world.sculpt(traco.op, x, z, piso, true);
        if (!r.ok) { if (!traco.motivo || (x === meio[0] && z === meio[1])) traco.motivo = r.reason; continue; }
        traco.foto ??= retrato();
        traco.saiu.push(...world.sculpt(traco.op, x, z, piso).saiu);
        fez = true;
      }
    }
    traco.fim = c;
    if (fez) som(traco.som);
  }
  function terminaTraco(traco) {
    if (traco.foto) {
      guarda(traco.foto);
      paraBandeja(traco.saiu);
      mudou();
    } else if (traco.motivo) recado(traco.motivo, true);
  }

  // ---------- o que aparece no chão ----------
  let cursor = null; // célula do pincel sob o mouse ou o dedo
  function pinta() {
    borda.zera();
    chao.zera();
    luzes.zera();
    setas.zera();
    contorno.zera();
    if (!ativo) return;
    if (pega) {
      const { obj, cx, cz, rot, r } = pega, novo = { ...obj, cx, cz, rot }, saem = new Set(r.saem);
      for (const [x, z] of celulasDe(novo)) marcaCelula(x, z, !r.ok ? COR.nao : saem.has(world.objectAt(x, z)) ? COR.sai : COR.sim);
      if (isBuilding(obj.type)) for (const [x, z] of stripOf(novo)) marcaCelula(x, z, !r.ok ? COR.nao : saem.has(world.objectAt(x, z)) ? COR.sai : COR.frente);
      for (const [x, z] of pierOf(novo).slice(0, 2)) if (!world.h(x, z)) marcaCelula(x, z, r.ok ? COR.frente : COR.nao); // porto: água atrás, para o píer e o barco
      marcaObjeto(novo, r.ok ? COR.sim : COR.nao, pega.y);
      for (const o of saem) { marcaObjeto(o, COR.sai); marcaSeta(o); }
    } else if (PINCEIS[ferramenta] && cursor) {
      for (const [x, z] of pincel(cursor)) {
        const r = world.sculpt(PINCEIS[ferramenta].op, x, z, piso, true);
        // "já é praia", "aqui já é água": não é erro, só não há o que fazer
        marcaCelula(x, z, r.ok ? (r.saiu.length ? COR.sai : COR.sim) : /^(Já|Aqui)/.test(r.reason) ? COR.tanto : COR.nao);
      }
    } else if (sobre) marcaObjeto(sobre, COR.brilho);
  }
  function poeCursor(c) {
    if (c?.[0] === cursor?.[0] && c?.[1] === cursor?.[1]) return;
    cursor = c;
    pinta();
  }

  // ---------- interface ----------
  let raiz = null;
  const $ = (s) => raiz.querySelector(s);
  const botao = (acao, id, texto, titulo = texto, classe = '') => `<button type="button" data-acao="${acao}" class="${classe}" title="${titulo}" aria-label="${titulo}">${icon(id)}<span>${texto}</span></button>`;

  function monta() {
    raiz = document.createElement('div');
    raiz.id = 'edicaoIlha';
    raiz.hidden = true;
    raiz.innerHTML = `
      <div class="ed-mapa"></div>
      <div class="ed-alto">
        ${botao('desfaz', 'ed_desfazer', 'Desfazer', 'Desfazer (Ctrl+Z)')}
        ${botao('desfazTudo', 'ui_reset', 'Desfazer tudo')}
      </div>
      ${botao('pronto', 'ed_pronto', 'Pronto', 'Pronto: sair da edição', 'ed-pronto')}
      <p class="ed-recado" role="status" aria-live="polite"></p>
      <div class="ed-giros">
        ${botao('giraEsq', 'ui_girar_esq', '', 'Girar a vista para a esquerda (Q)')}
        ${botao('giraDir', 'ui_girar_dir', '', 'Girar a vista para a direita (E)')}
      </div>
      <div class="ed-bandeja" role="group" aria-label="Bandeja" hidden>
        <b>${icon('ed_bandeja')}<span>Bandeja</span><i></i></b><div class="ed-fila"></div>
      </div>
      <div class="ed-baixo">
        <div class="ed-peca" hidden>
          <div class="ed-quem"><span class="ed-foto"></span><p><b></b><span></span></p></div>
          <div class="ed-botoes">
            ${botao('gira', 'ui_girar', 'Girar', 'Girar (R)')}
            ${botao('guarda', 'ed_bandeja', 'Guardar', 'Guardar na bandeja')}
            ${botao('solta', 'ui_close', 'Cancelar', 'Cancelar (Esc)')}
            ${botao('confirma', 'ui_check', 'Confirmar', 'Confirmar (Enter)', 'ed-sim')}
          </div>
        </div>
        <div class="ed-extra" hidden>
          <div class="ed-tamanho" role="group" aria-label="Tamanho do pincel">
            <button type="button" data-tamanho="1" aria-label="Pincel de 1 bloco"><i></i></button><button type="button" data-tamanho="3" aria-label="Pincel de 3 por 3 blocos"><i class="nove"></i></button>
          </div>
          <div class="ed-pisos" role="group" aria-label="Pisos">${KINDS.map((k, i) => (k.oculto ? '' : `<button type="button" data-piso="${i}" title="${k.nome}" aria-label="${k.nome}">${kindIcon(i)}</button>`)).join('')}</div>
        </div>
        <div class="ed-ferramentas" role="toolbar" aria-label="Ferramentas">
          ${barra.map(([id, arte, texto, nome]) => botao(`usa:${id}`, arte, texto, nome)).join('')}
        </div>
      </div>
      <div class="ed-pergunta" role="dialog" aria-modal="true" hidden><div><p></p><div><button type="button" data-resposta="0"></button><button type="button" data-resposta="1" class="ed-sim"></button></div></div></div>`;
    document.getElementById('ui').append(raiz);

    raiz.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // o clique não prende o teclado no botão
    raiz.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || ctx.switching) return;
      const { acao, tamanho: t, piso: p, resposta, bandeja: i } = b.dataset;
      if (resposta !== undefined) responde(resposta === '1');
      else if (acao?.startsWith('usa:')) usa(acao.slice(4));
      else if (acao) ACOES[acao]();
      else if (t) { tamanho = +t; som('ui_select'); pinta(); desenhaBarras(); }
      else if (p) { piso = +p; som('ui_select'); recado(KINDS[piso].nome); desenhaBarras(); }
      else if (i !== undefined) daBandeja(state.bandeja[+i]);
    });
    ligaDedo($('.ed-mapa'));
  }
  const ACOES = {
    desfaz, desfazTudo, gira: () => gira(), guarda: guardaNaBandeja, solta, confirma,
    pronto: () => sai(),
    giraEsq: () => ctx.cam.gira(-Math.PI / 4), giraDir: () => ctx.cam.gira(Math.PI / 4),
  };

  function usa(id) {
    if (pega) solta();
    ferramenta = id;
    sobre = null;
    cursor = null;
    som('ui_select');
    recado(id === 'mover' ? 'Toque em algo para pegar.' : id === 'vista' ? 'Arraste para passear pela ilha.' : PINCEIS[id].dica);
    pinta();
    desenhaBarras();
  }
  function daBandeja(obj) {
    if (!obj) return;
    const outra = pega?.obj === obj;
    if (pega) solta();
    if (outra) return; // tocou de novo na mesma: larga
    if (ferramenta !== 'mover') { ferramenta = 'mover'; cursor = null; }
    segura(obj, true);
  }

  function desenhaBarras() {
    if (!raiz) return;
    for (const b of raiz.querySelectorAll('.ed-ferramentas button')) b.classList.toggle('ed-ativo', b.dataset.acao === `usa:${ferramenta}`);
    for (const b of raiz.querySelectorAll('[data-tamanho]')) b.classList.toggle('ed-ativo', +b.dataset.tamanho === tamanho);
    for (const b of raiz.querySelectorAll('[data-piso]')) b.classList.toggle('ed-ativo', +b.dataset.piso === piso);
    $('.ed-ferramentas').hidden = !!pega;
    $('.ed-peca').hidden = !pega;
    $('.ed-extra').hidden = !!pega || !PINCEIS[ferramenta];
    $('.ed-pisos').hidden = ferramenta !== 'piso';
    $('[data-acao=desfaz]').disabled = $('[data-acao=desfazTudo]').disabled = !historico.length && !pega;
    raiz.classList.toggle('ed-segurando', !!pega);
    const lista = state.bandeja;
    $('.ed-bandeja').hidden = !lista.length;
    $('.ed-bandeja i').textContent = lista.length;
    const fila = $('.ed-fila'), rolagem = [fila.scrollLeft, fila.scrollTop];
    fila.replaceChildren(...lista.map((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.bandeja = i;
      b.title = nomeDe(o);
      b.className = pega?.obj === o ? 'ed-ativo' : '';
      b.append(foto(o), Object.assign(document.createElement('span'), { textContent: nomeDe(o) }));
      return b;
    }));
    [fila.scrollLeft, fila.scrollTop] = rolagem;
    if (pega) {
      $('.ed-foto').replaceChildren(foto(pega.obj));
      desenhaPeca();
    }
  }
  /** Painel da peça na mão: nome, se cabe e quem sai. */
  function desenhaPeca() {
    const { obj, r } = pega, n = r.saem.length, texto = $('.ed-quem p > span');
    $('.ed-quem b').textContent = nomeDe(obj);
    texto.textContent = !r.ok ? r.reason
      : noLugar() ? 'Toque onde você quer pôr.'
        : n ? plural(n, `${nomeDe(r.saem[0])} vai para a bandeja.`, '# coisas vão para a bandeja.') : 'Cabe direitinho!';
    texto.className = r.ok ? (n ? 'ed-laranja' : '') : 'ed-vermelho';
    $('[data-acao=gira]').disabled = semLado(obj);
    $('[data-acao=guarda]').hidden = pega.daBandeja || isBuilding(obj.type);
    $('[data-acao=confirma]').classList.toggle('ed-apagado', !r.ok);
  }

  let falta = 0; // s que o recado ainda fica
  function recado(texto, erro = false, tempo = RECADO) {
    const p = $('.ed-recado');
    p.textContent = texto;
    p.classList.toggle('ed-erro', erro);
    p.classList.add('ed-vem');
    falta = tempo;
    if (erro) som('error');
  }
  function treme(seletor, classe = 'treme') {
    const e = $(seletor);
    e.classList.remove(`ed-${classe}`);
    void e.offsetWidth; // recomeça a animação
    e.classList.add(`ed-${classe}`);
  }

  let responde = () => {};
  /** Pergunta de sim ou não: true, false ou null (Esc). Sem `nao`, só um botão. */
  function pergunta(texto, sim, nao) {
    const caixa_ = $('.ed-pergunta');
    responde(null);
    return new Promise((ok) => {
      $('.ed-pergunta p').textContent = texto;
      $('[data-resposta="1"]').textContent = sim;
      $('[data-resposta="0"]').textContent = nao ?? '';
      $('[data-resposta="0"]').hidden = !nao;
      caixa_.hidden = false;
      som('ui_open');
      responde = (v) => { responde = () => {}; caixa_.hidden = true; ok(v); };
    });
  }
  const perguntando = () => !$('.ed-pergunta').hidden;

  // ---------- fotinhas da bandeja: o próprio modelo, desenhado uma vez ----------
  const fotos = new Map();
  function foto(o) {
    const nome = modeloDe(assets, o);
    if (!fotos.has(nome)) fotos.set(nome, assets.has(nome) ? retrata(nome) : '');
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.src = fotos.get(nome);
    return img;
  }
  function retrata(nome) {
    const PX = 112, { renderer } = ctx, cena = new THREE.Scene(), peca = assets.make(nome), alvo = new THREE.WebGLRenderTarget(PX, PX, { samples: 4 });
    const sol = new THREE.DirectionalLight('#fff4dd', 2.4);
    sol.position.set(-0.6, 1.4, 1);
    cena.add(peca, sol, new THREE.HemisphereLight('#ffffff', '#c9b79a', 2));
    const b = new THREE.Box3().setFromObject(peca), meio = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2 * 0.86;
    const olho = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, 40);
    olho.position.copy(meio).add(new THREE.Vector3(-0.45, 0.55, 1).setLength(20));
    olho.lookAt(meio);
    const fundo = renderer.getClearColor(new THREE.Color()), alfa = renderer.getClearAlpha(), dado = new Uint8Array(PX * PX * 4);
    renderer.setRenderTarget(alvo);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(cena, olho);
    renderer.readRenderTargetPixels(alvo, 0, 0, PX, PX, dado);
    renderer.setRenderTarget(null);
    renderer.setClearColor(fundo, alfa);
    alvo.dispose();
    const tela_ = document.createElement('canvas'), g = (tela_.width = tela_.height = PX, tela_.getContext('2d')), img = g.createImageData(PX, PX);
    for (let y = 0; y < PX; y++) {
      for (let x = 0; x < PX; x++) {
        const i = (y * PX + x) * 4, j = ((PX - 1 - y) * PX + x) * 4, a = dado[j + 3] / 255; // vem de cabeça para baixo e em luz linear
        for (let c = 0; c < 3; c++) {
          const v = a ? Math.min(1, dado[j + c] / 255 / a) : 0;
          img.data[i + c] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
        }
        img.data[i + 3] = dado[j + 3];
      }
    }
    g.putImageData(img, 0, 0);
    return tela_.toDataURL();
  }

  // ---------- dedo e mouse ----------
  // gesto.tipo: 'vista' arrasta a ilha; 'talvez' tocou num objeto; 'leva' carrega a peça; 'pincel' pinta; 'pinca' dois dedos.
  const dedos = new Map();
  function ligaDedo(mapa) {
    mapa.addEventListener('pointerdown', (e) => {
      if (!ativo || ctx.switching || dedos.size >= 2) return;
      e.preventDefault();
      try { mapa.setPointerCapture(e.pointerId); } catch { /* ponteiro de teste */ }
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 2) comecaPinca();
      else comeca(e.clientX, e.clientY, e.button, e.pointerType !== 'mouse');
    });
    mapa.addEventListener('pointermove', (e) => {
      if (!ativo || ctx.switching) return;
      const p = dedos.get(e.pointerId), x = e.clientX, y = e.clientY;
      if (!p) { if (e.pointerType === 'mouse' && !dedos.size) paira(x, y); return; }
      const [x0, y0] = p;
      p[0] = x;
      p[1] = y;
      if (gesto?.tipo === 'pinca') pinca();
      else if (gesto) segue(x0, y0, x, y);
    });
    const larga = (e) => {
      if (!dedos.delete(e.pointerId)) return;
      if (gesto?.tipo === 'pinca') { gesto = dedos.size ? { tipo: 'nada' } : null; return; } // o dedo que sobrou não pinta sem querer
      const g = gesto;
      gesto = null;
      if (g) termina(g, e.type === 'pointercancel', e.pointerType !== 'mouse');
    };
    mapa.addEventListener('pointerup', larga);
    mapa.addEventListener('pointercancel', larga);
    mapa.addEventListener('pointerleave', () => { if (!dedos.size) { sobre = null; poeCursor(null); pinta(); } });
    mapa.addEventListener('contextmenu', (e) => e.preventDefault());
    mapa.addEventListener('wheel', (e) => {
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      ctx.cam.zoomEdicao(Math.exp(clamp(d, -120, 120) * 0.0016), e.clientX, e.clientY);
    }, { passive: false });
  }
  const vaoDosDedos = () => { const [a, b] = [...dedos.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, vao: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), rumo: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };

  function paira(x, y) {
    if (pega) return;
    if (PINCEIS[ferramenta]) { poeCursor(celula(x, y)); return; }
    const o = ferramenta === 'mover' ? objetoEm(x, y, false) : null;
    if (o === sobre) return;
    sobre = o;
    raiz.querySelector('.ed-mapa').style.cursor = o ? 'grab' : '';
    pinta();
  }
  function comeca(x, y, tecla, dedo) {
    gesto = { tipo: 'vista', x, y, t: 0 };
    if (tecla !== 0 || ferramenta === 'vista') return;
    if (PINCEIS[ferramenta]) {
      const c = celula(x, y);
      if (!c) return;
      gesto = { tipo: 'pincel', traco: tracoNovo(), c, t: 0, comecou: !dedo };
      poeCursor(c);
      if (!dedo) { passa(gesto.traco, c); pinta(); }
    } else if (pega) {
      gesto = { tipo: 'leva', x, y, de: [pega.mx, pega.mz], ...agarra(x, y) };
      leva(x, y);
    } else {
      const obj = objetoEm(x, y, dedo);
      if (obj) { gesto = { tipo: 'talvez', obj, x, y }; sobre = obj; pinta(); }
    }
  }
  /** Tocou na própria peça: ela anda junto sem pular. Fora dela: o meio vem para o dedo. */
  function agarra(x, y) {
    const c = celula(x, y), { obj, cx, cz, rot, mx, mz } = pega, k = caixaDe({ ...obj, cx, cz, rot }, pega.y);
    caixa.min.set(k.x - k.w / 2, k.y, k.z - k.d / 2);
    caixa.max.set(k.x + k.w / 2, k.y + k.h + 0.4, k.z + k.d / 2);
    return c && mira(x, y).intersectBox(caixa, p3) ? { dx: mx - c[0], dz: mz - c[1] } : { dx: 0, dz: 0 };
  }
  const leva = (x, y) => vaiPara(celula(x, y), gesto.dx, gesto.dz);
  function segue(x0, y0, x, y) {
    if (gesto.tipo === 'vista') arrastaVista(x0, y0, x, y);
    else if (gesto.tipo === 'talvez') {
      if (Math.hypot(x - gesto.x, y - gesto.y) < FOLGA) return;
      const { x: xa, y: ya, obj } = gesto;
      segura(obj);
      gesto = { tipo: 'leva', x: xa, y: ya, de: [pega.mx, pega.mz], ...agarra(xa, ya) };
      leva(x, y);
    } else if (gesto.tipo === 'leva') leva(x, y);
    else if (gesto.tipo === 'pincel') {
      const c = celula(x, y);
      if (!c) return;
      gesto.c = c;
      poeCursor(c);
      if (gesto.comecou) { passa(gesto.traco, c); pinta(); }
    }
  }
  function termina(g, cancelado, dedo) {
    if (g.tipo === 'talvez') { if (cancelado) { sobre = null; pinta(); } else segura(g.obj); }
    if (g.tipo !== 'pincel') return;
    if (!cancelado && !g.comecou) passa(g.traco, g.c); // toque rápido
    terminaTraco(g.traco);
    if (dedo) poeCursor(null);
    else pinta();
  }
  /** Veio o segundo dedo: era para mexer na vista. Desfaz o que o primeiro acabou de começar; uma pincelada longa fica. */
  function comecaPinca() {
    if (gesto?.tipo === 'leva') vaiPara(gesto.de);
    if (gesto?.tipo === 'pincel') {
      const { traco, t } = gesto;
      if (traco.foto && t < SEM_QUERER) volta(traco.foto);
      else terminaTraco({ ...traco, motivo: '' });
    }
    sobre = null;
    poeCursor(null);
    pinta();
    gesto = { tipo: 'pinca', torceu: 0, ...vaoDosDedos() };
  }
  function pinca() {
    if (dedos.size < 2) return;
    const g = gesto, n = vaoDosDedos();
    arrastaVista(g.x, g.y, n.x, n.y);
    ctx.cam.zoomEdicao(g.vao / n.vao, n.x, n.y);
    const vira = Math.atan2(Math.sin(n.rumo - g.rumo), Math.cos(n.rumo - g.rumo));
    g.torceu += vira;
    if (Math.abs(g.torceu) > TORCE) ctx.cam.gira(vira); // a ilha acompanha os dedos
    Object.assign(g, n);
  }

  // ---------- teclado ----------
  /** main.js repassa as teclas da edição; ele mesmo cuida de girar (Q e E), andar (setas e WASD) e aproximar (+ e -). */
  function key(e) {
    if (!ativo || ctx.switching || e.repeat || ((e.code === 'Enter' || e.code === 'Space') && e.target.closest?.('button'))) return; // o navegador cuida dos botões
    if (perguntando()) {
      if (e.code === 'Enter' || e.code === 'Escape') responde(e.code === 'Enter' ? true : null);
    } else if (e.code === 'KeyR') gira(e.shiftKey ? -1 : 1);
    else if (e.code === 'Escape') { if (pega) solta(); else if (ferramenta !== 'mover') usa('mover'); } else if (e.code === 'Enter') confirma();
  }
  window.addEventListener('keydown', (e) => {
    if (!ativo || e.code !== 'KeyZ' || !(e.ctrlKey || e.metaKey) || perguntando() || ctx.switching) return;
    e.preventDefault();
    desfaz();
  });
  window.addEventListener('blur', () => { dedos.clear(); if (gesto) { const g = gesto; gesto = null; termina(g, true, true); } });

  // ---------- entrar e sair ----------
  const pisavel = (cx, cz) => inMap(cx, cz) && world.h(cx, cz) > 0 && !world.blocked(cx, cz);
  /** Lugar para o jogador: colado na placa (de preferência na frente e com caminho até a porta de casa). `longe` = não sobrou nenhum do lado dela. */
  function lugarDoJogador() {
    const placa = world.objects.find((o) => o.type === 'placa_ilha') ?? world.house.door, { door } = world.house;
    const [fx, fz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][placa.rot ?? 0], lista = [];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (pisavel(x, z)) lista.push({ cx: x, cz: z, d: Math.hypot(x - placa.cx - fx * 0.6, z - placa.cz - fz * 0.6) });
    lista.sort((a, b) => a.d - b.d);
    const junto = lista.filter((c) => Math.max(Math.abs(c.cx - placa.cx), Math.abs(c.cz - placa.cz)) === 1), chega = (c) => world.path(c.cx, c.cz, door.cx, door.cz);
    const c = junto.find(chega) ?? junto[0] ?? lista.find(chega) ?? lista[0];
    return c ? { ...c, longe: !junto.length } : null;
  }
  /** Portas aonde não se chega a pé a partir de `c`. A casa vem primeiro. */
  const semCaminho = (c) => world.buildings.filter((b) => b.def.acao && !(c && world.path(c.cx, c.cz, b.door.cx, b.door.cz)))
    .sort((a, b) => (b.obj.type === 'house') - (a.obj.type === 'house')).map((b) => b.def.nome);

  /** Troca de cena com a tela escura; nada mais pode começar no meio. */
  async function comVeu(fn) {
    ctx.switching = true;
    try { await ctx.ui.fade(fn); } finally { ctx.switching = false; }
  }
  async function entra() {
    if (ativo || ctx.switching || ctx.mode !== 'fora' || (historia && !ctx.historia.abriu('placa'))) return;
    if (!raiz) monta();
    som('ui_open');
    await comVeu(() => {
      ativo = true;
      ferramenta = 'mover';
      tamanho = 1;
      historico = [];
      comeco = retrato();
      cursor = sobre = gesto = null;
      dedos.clear();
      marcas.visible = true;
      raiz.hidden = false;
      document.body.classList.add('edita-ilha');
      ctx.cam.edicao(true);
      pinta();
      desenhaBarras();
      falta = 0.01;
    });
    state.stats.edicoes = (state.stats.edicoes ?? 0) + 1;
    if (state.stats.edicoes === 1) await pergunta(`Aqui você arruma a ilha toda! Toque em algo para pegar e leve para onde quiser. ${historia ? 'O chão é com a pá.' : 'Os pincéis mudam o chão.'} ${
      ctx.device.toque ? 'Dois dedos movem e aproximam a vista.' : 'O botão direito arrasta a vista, e a roda aproxima.'}`, 'Vamos lá!');
    recado('Toque em algo para pegar.');
  }
  async function sai() {
    if (!ativo || ctx.switching || perguntando()) return;
    if (pega) { recado('Antes, confirme ou cancele o que está na sua mão.', true); treme('.ed-peca'); return; }
    const n = state.bandeja.length;
    if (n) {
      recado(plural(n, 'Falta achar um lugar para o que está na bandeja.', 'Falta achar um lugar para as # coisas da bandeja.'), false, 6);
      som('error', { vol: 0.6 });
      treme('.ed-bandeja', 'pula');
      return;
    }
    const c = lugarDoJogador(), presos = semCaminho(c);
    if (presos.length || c?.longe) {
      const casa = presos[0] === BUILDINGS.house.nome, resto = [...new Set(presos)], nomes = resto.length > 3 ? 'vários lugares da ilha' : resto.join(' e ');
      const texto = c?.longe ? 'Não sobrou lugar para ficar ao lado da plaquinha. Assim, depois, não dá para abrir a edição de novo.'
        : casa ? 'Da plaquinha não dá para chegar a pé até a sua casa. Que tal uma ponte ou um caminho?' : `Da plaquinha não dá para chegar a pé até: ${nomes}.`;
      if (await pergunta(texto, 'Vou arrumar', 'Sair assim mesmo') !== false) return;
    }
    som('ui_close');
    await comVeu(() => {
      ativo = false;
      marcas.visible = false;
      raiz.hidden = true;
      document.body.classList.remove('edita-ilha');
      historico = [];
      comeco = null;
      if (c) ctx.player.teleport(cellX(c.cx), cellZ(c.cz), 0);
      ctx.cam.edicao(false);
      ctx.npcs.volta?.();
      ctx.fazenda.volta?.();
      ctx.save?.mark?.();
    });
  }

  function update(dt) {
    if (!ativo) return;
    if (falta > 0 && (falta -= dt) <= 0) $('.ed-recado').classList.remove('ed-vem');
    if (gesto?.tipo === 'pincel' && (gesto.t += dt) > ESPERA && !gesto.comecou) {
      gesto.comecou = true;
      passa(gesto.traco, gesto.c);
      pinta();
    }
    if (pega) {
      pega.t += dt;
      if (pega.r.saem.length && Math.abs(ctx.camera.quaternion.dot(olhar)) < 0.9999) pinta(); // a vista girou: as setinhas também
      pega.no.position.y = pega.y + 0.35 + Math.sin(pega.t * 4) * 0.08; // na mão: flutua um pouquinho
    }
  }

  return { get ativo() { return ativo; }, entra, sai, update, key };
}
