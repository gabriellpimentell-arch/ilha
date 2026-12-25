// Os monstrinhos do deserto: poucos, distraídos e bobinhos. Só ligam para quem chega bem perto, um de cada vez,
// avisam antes de brincar de atacar e desistem logo. Vencido, o bichinho fica tonto, dá um presente, acena e mergulha na areia.
// Estados: toa, percebe, segue, avisa, ataca, recupera, susto, tonto, desiste, volta, tchau (e some/surge do Sopro).
import * as THREE from 'three';
import { clamp, damp, dampAngle } from './core.js';
import { curve } from './material.js';
import { CLAREIRA } from './deserto.js';

const VE = 3.4, VE_DORMINDO = 2.6;   // m em que liga para o jogador
const LARGA = 5, COLEIRA = 5.5;      // m até o jogador e até a casinha em que desiste
const CALMA = 5;                     // s ignorando o jogador depois de desistir
const RAIO_JOGADOR = 0.28;
const MAIOR = 1.12; // os pequenos, um pouco maiores que no modelo: a cara deles se lê de longe
const PI = Math.PI;

/** aviso e folga em s; perto = distância em que prepara o ataque; vel = m/s ao seguir. */
const TIPOS = {
  mob_cacto: { nome: 'Espinhudo', raio: 0.3, alto: 0.75, vida: 2, vel: 1.25, perto: 2.3, aviso: 0.95, folga: 1.3 },
  mob_besouro: { nome: 'Cascudo', raio: 0.32, alto: 0.6, vida: 2, vel: 1, perto: 3, aviso: 1.05, folga: 1.4 },
  mob_brisa: { nome: 'Sopro', raio: 0.3, alto: 0.85, vida: 2, vel: 1.1, perto: 4, aviso: 1, folga: 1.6 },
};
/** Casinhas: [modelo, x, z, distração, borboleta]. Todas longe da trilha principal. A cada visita, uma ou duas podem estar vazias. */
const CASAS = [
  ['mob_cacto', 9.4, 6.6, 'danca'], ['mob_cacto', 14.6, 6, 'danca'], ['mob_cacto', 10.4, -11, 'passeia'],
  ['mob_besouro', 11.2, -0.6, 'dorme'], ['mob_besouro', 18.4, -10.6, 'passeia'],
  ['mob_brisa', -10.8, 2, 'borboleta', 0], ['mob_brisa', -13.4, -6.4, 'borboleta', 1],
];
const TATU = { raio: 0.95, alto: 1.7, humor: 15, golpe: 3, defesa: 5, acorda: 2.5, onda: 2.9, velOnda: 3.4, rola: 3.4 }; // 5 golpes ou 3 defesas

const ESPACO = new Set(['acorda', 'segue', 'avisaPisa', 'recupera', 'feliz']);

export function createMonstros(ctx, sala, fx) {
  const { assets } = ctx;
  const jog = ctx.player;
  const branco = curve(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#fff6e0', emissiveIntensity: 0.75 }));
  let vez = null, pausa = 0; // quem está "brincando" com o jogador agora; intervalo até o próximo

  // ---------- modelos ----------
  function corpo(nome, sombra = ['body', 'head']) {
    const g = assets.has(nome) ? assets.make(nome) : new THREE.Group();
    const partes = g.userData.parts ?? {}, malhas = [], repouso = {};
    g.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = sombra.includes(o.name);
      malhas.push({ o, mat: o.material });
    });
    for (const n in partes) repouso[n] = partes[n].position.clone();
    g.visible = false;
    sala.scene.add(g);
    return { g, partes, malhas, repouso };
  }
  const novo = (tipo, casa) => ({
    ...corpo(tipo), tipo, def: TIPOS[tipo], raio: TIPOS[tipo].raio, alto: TIPOS[tipo].alto,
    casa: { x: casa[1], z: casa[2] }, distrai: casa[3], borboleta: casa[4],
    x: casa[1], y: 0, z: casa[2], rot: 0, vx: 0, vz: 0, estado: 'fora', t: 0, vivo: 0, vida: 0, inv: 0, calma: 0, ciclos: 0, casco: 0,
    sq: 0, sqV: 0, flash: 0, tonteira: 0, virado: false, ax: 0, az: 0, ox: 0, oz: 0, d: 99, bateu: false, passo: 0, alvoX: 0, alvoZ: 0, espera: 0, dado: false,
  });
  const lista = CASAS.map((c) => novo(c[0], c));

  // ---------- ajudantes ----------
  const vai = (m, estado) => { m.estado = estado; m.t = 0; };
  const aperta = (m, v) => { m.sqV += v; }; // impulso da mola de achatar (-) e esticar (+)
  const paraJogador = (m) => Math.atan2(jog.pos.x - m.x, jog.pos.z - m.z);
  const larga = (m) => { if (vez === m) { vez = null; pausa = 1.2; } };
  function anda(m, ang, v, dt) {
    m.x += Math.sin(ang) * v * dt;
    m.z += Math.cos(ang) * v * dt;
    m.passo += v * dt;
  }
  function assenta(m) {
    m.bateu = sala.corrige(m, m.raio);
    for (const o of lista) {
      if (o === m || o.estado === 'fora') continue;
      const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz), min = m.raio + o.raio;
      if (d < min && d > 1e-4) { m.x += (dx / d) * (min - d); m.z += (dz / d) * (min - d); }
    }
    if (m.y < 0.15) { // não fica dentro do jogador
      const dx = m.x - jog.pos.x, dz = m.z - jog.pos.z, d = Math.hypot(dx, dz), min = m.raio + RAIO_JOGADOR;
      if (d < min && d > 1e-4) { m.x += (dx / d) * (min - d); m.z += (dz / d) * (min - d); sala.corrige(m, m.raio); }
    }
  }

  // ---------- distrações ----------
  function passeia(m, dt, vel) {
    m.espera -= dt;
    const dx = m.alvoX - m.x, dz = m.alvoZ - m.z, d = Math.hypot(dx, dz);
    if (d < 0.15 || m.bateu || m.espera < -4) {
      if (m.espera < 0) m.espera = 1 + Math.random() * 2;
      const g = Math.random() * 6.28, r = Math.random() * 1.5;
      m.alvoX = m.casa.x + Math.sin(g) * r;
      m.alvoZ = m.casa.z + Math.cos(g) * r;
      return;
    }
    if (m.espera > 0) return;
    const g = Math.atan2(dx, dz);
    m.rot = dampAngle(m.rot, g, 7, dt);
    anda(m, g, vel, dt);
  }
  function distrai(m, dt) {
    if (m.distrai === 'danca') m.rot = dampAngle(m.rot, Math.sin(m.vivo * 0.9) * 0.9, 6, dt);
    else if (m.distrai === 'dorme') { if ((m.espera -= dt) <= 0) { m.espera = 1.7; fx.balao(m, 'z', 1.3); } }
    else if (m.distrai === 'borboleta') { // corre atrás da borboleta e nunca alcança
      const b = sala.borboletas[m.borboleta], dx = b.x - m.x, dz = b.z - m.z, d = Math.hypot(dx, dz), g = Math.atan2(dx, dz);
      m.rot = dampAngle(m.rot, g, 6, dt);
      if (d > 0.7) anda(m, g, Math.min(1.1, d - 0.5), dt);
    } else passeia(m, dt, 0.55);
  }

  // ---------- estados comuns ----------
  const podeVer = () => fx.livre() && pausa <= 0 && (!vez || vez.estado === 'fora') && tatu.estado === 'dorme';
  function age(m, dt) {
    const { def } = m;
    switch (m.estado) {
      case 'toa': {
        m.calma -= dt;
        const perto = m.d < (m.distrai === 'dorme' ? VE_DORMINDO : VE);
        if (perto && m.calma <= 0 && podeVer()) { vez = m; m.ciclos = 0; vai(m, 'percebe'); fx.balao(m, '!', 0.7); aperta(m, 5); fx.som('percebe', 0.7); return; }
        if (perto && m.distrai !== 'dorme') m.rot = dampAngle(m.rot, paraJogador(m), 4, dt); // só espia
        else distrai(m, dt);
        return;
      }
      case 'percebe':
        m.rot = dampAngle(m.rot, paraJogador(m), 10, dt);
        m.y = Math.max(0, Math.sin(clamp(m.t / 0.35, 0, 1) * PI) * 0.22);
        if (m.t > 0.6) vai(m, 'segue');
        return;
      case 'segue': {
        const g = paraJogador(m);
        m.rot = dampAngle(m.rot, g, 8, dt);
        if (!fx.livre() || m.d > LARGA || Math.hypot(m.x - m.casa.x, m.z - m.casa.z) > COLEIRA || m.t > 2.6) { desiste(m); return; }
        if (m.tipo === 'mob_brisa' && m.d < 2) anda(m, g + PI, 0.9, dt); // prefere distância
        else if (m.d > def.perto * 0.9) anda(m, g, def.vel, dt);
        if (m.d < def.perto && m.t > 0.35) vai(m, 'avisa');
        return;
      }
      case 'avisa': {
        const k = m.t / def.aviso;
        if (k < 0.62) { // depois disso o lugar está decidido: dá para sair
          m.rot = dampAngle(m.rot, paraJogador(m), 12, dt);
          const l = Math.min(m.d, 2.6) / Math.max(m.d, 0.01);
          m.ax = m.x + (jog.pos.x - m.x) * l;
          m.az = m.z + (jog.pos.z - m.z) * l;
        }
        if (m.tipo === 'mob_cacto') fx.marca(0, m.ax, m.az, 0.62, k);
        if (m.tipo === 'mob_besouro' && fx.vezes(m, 0.13)) fx.po(m.x - Math.sin(m.rot) * 0.35, 0.08, m.z - Math.cos(m.rot) * 0.35, 1, 0.5);
        if (k >= 1) comeca(m);
        return;
      }
      case 'ataca': ataca(m, dt); return;
      case 'recupera':
        if (m.t > def.folga) { if (++m.ciclos >= 2 || !fx.livre()) desiste(m); else if (m.tipo === 'mob_brisa') vai(m, 'some'); else vai(m, 'segue'); }
        return;
      case 'susto': // levou um golpe
        if (m.t > 0.55) { if (vez && vez !== m) desiste(m); else { vez = m; vai(m, 'segue'); } }
        return;
      case 'tonto':
        fx.estrelas(m);
        if (m.t > m.tonteira) { m.virado = false; aperta(m, 5); if (++m.ciclos >= 2) desiste(m); else vai(m, 'recupera'); }
        return;
      case 'some':
        if (m.t > 0.4) {
          const g = Math.random() * 6.28;
          m.x = clamp(jog.pos.x + Math.sin(g) * 2.8, m.casa.x - 3.5, m.casa.x + 3.5);
          m.z = clamp(jog.pos.z + Math.cos(g) * 2.8, m.casa.z - 3, m.casa.z + 3);
          assenta(m);
          fx.po(m.x, 0.2, m.z, 5, 0.7);
          vai(m, 'surge');
        }
        return;
      case 'surge':
        m.rot = paraJogador(m);
        if (m.t > 0.45) vai(m, 'segue');
        return;
      case 'desiste':
        if (m.t > 0.9) vai(m, 'volta');
        return;
      case 'volta': {
        const dx = m.casa.x - m.x, dz = m.casa.z - m.z, d = Math.hypot(dx, dz), g = Math.atan2(dx, dz);
        m.rot = dampAngle(m.rot, g, 6, dt);
        anda(m, g, 1.1, dt);
        if (d < 0.6 || m.t > 6) { m.calma = CALMA; m.espera = 0.5; m.alvoX = m.x; m.alvoZ = m.z; vai(m, 'toa'); }
        return;
      }
      case 'tchau': tchau(m, dt); return;
      default:
    }
  }
  function desiste(m) {
    larga(m);
    m.virado = false;
    m.y = 0;
    vai(m, 'desiste');
    fx.balao(m, 'nota', 0.9);
  }

  // ---------- ataques ----------
  function comeca(m) {
    vai(m, 'ataca');
    m.ox = m.x; m.oz = m.z;
    if (m.tipo === 'mob_cacto') { aperta(m, 7); fx.som('pulo'); } else if (m.tipo === 'mob_brisa') {
      fx.bolinha(m, m.x + Math.sin(m.rot) * 0.45, m.z + Math.cos(m.rot) * 0.45, m.rot);
      aperta(m, -6);
      vai(m, 'recupera');
    }
  }
  /** O jogador defendeu, levou ou escapou: o que o monstrinho sente. */
  function reage(m, r) {
    if (r === 'aparou') tonteia(m, 2.2);
    else if (r === 'escudo') { if (m.tipo === 'mob_besouro') tonteia(m, 1.9); else { empurra(m, paraJogador(m) + PI, 3.4); aperta(m, -7); vai(m, 'recupera'); } }
    else if (r === 'feriu') { m.ciclos = 2; vai(m, 'recupera'); } // pronto, já brincou
  }
  function tonteia(m, s) {
    empurra(m, paraJogador(m) + PI, 2.6);
    m.tonteira = s;
    m.virado = m.tipo === 'mob_besouro';
    m.casco = 0;
    aperta(m, -8);
    vai(m, 'tonto');
  }
  function ataca(m, dt) {
    if (m.tipo === 'mob_cacto') {
      const k = Math.min(1, m.t / 0.52);
      m.x = m.ox + (m.ax - m.ox) * k;
      m.z = m.oz + (m.az - m.oz) * k;
      m.y = 4 * 0.75 * k * (1 - k);
      fx.marca(0, m.ax, m.az, 0.62, 1);
      if (k < 1) return;
      m.y = 0;
      aperta(m, -9);
      fx.po(m.x, 0.06, m.z, 7, 0.9);
      fx.som('land', 0.7);
      const d = Math.hypot(jog.pos.x - m.x, jog.pos.z - m.z);
      vai(m, 'recupera');
      if (d < 0.72) reage(m, fx.ferir(m.ox, m.oz, m));
    } else { // rola em linha reta
      const v = 4.4 * Math.min(1, m.t / 0.18);
      anda(m, m.rot, v, dt);
      if (fx.vezes(m, 0.07)) fx.po(m.x - Math.sin(m.rot) * 0.2, 0.06, m.z - Math.cos(m.rot) * 0.2, 1, 0.45);
      if (Math.hypot(jog.pos.x - m.x, jog.pos.z - m.z) < 0.62) {
        const r = fx.ferir(m.x - Math.sin(m.rot), m.z - Math.cos(m.rot), m);
        if (r !== 'nada') { reage(m, r); return; }
      }
      if (sala.corrige(m, m.raio)) { fx.treme(0.05); fx.som('escudo', 0.6); tonteia(m, 2); return; }
      if (m.t > 1.25) vai(m, 'recupera');
    }
  }

  // ---------- levar golpe ----------
  function empurra(m, ang, f) { m.vx = Math.sin(ang) * f; m.vz = Math.cos(ang) * f; }
  /** Devolve 'acerto', 'casco' (bateu na casca) ou null. */
  function leva(m, ang, forca = 1) {
    if (m.inv > 0 || m.estado === 'fora' || m.estado === 'tchau' || m.estado === 'some' || (m.estado === 'surge' && m.t < 0.2)) return null;
    m.inv = 0.24;
    const casca = m.tipo === 'mob_besouro' && !m.virado && (m.estado === 'avisa' || m.estado === 'ataca');
    if (casca && forca < 2 && ++m.casco < 2) { empurra(m, ang, 2); aperta(m, -4); return 'casco'; } // insistir vira o bichinho
    if (casca && forca < 2) { tonteia(m, 2); return 'casco'; }
    m.vida -= forca;
    m.flash = 0.1;
    m.y = 0;
    empurra(m, ang, 4.2);
    aperta(m, -10);
    if (m.vida <= 0) { larga(m); m.virado = false; m.dado = false; vai(m, 'tchau'); } else if (m.estado !== 'tonto') vai(m, 'susto');
    return 'acerto';
  }
  function tchau(m, dt) {
    const { t } = m;
    if (t < 1) fx.estrelas(m);
    if (t > 0.6 && !m.dado) { m.dado = true; fx.vencido(m); aperta(m, 5); }
    if (t > 1) m.rot = dampAngle(m.rot, 0, 8, dt);
    if (t > 1.05 && t < 1.12) fx.balao(m, 'amor', 1);
    if (t > 2) { // pula e mergulha
      const k = (t - 2) / 0.62;
      const antes = m.y;
      m.y = 3.1 * k - 5.2 * k * k;
      if (antes > -0.1 && m.y <= -0.1) { fx.po(m.x, 0.05, m.z, 12, 1.1); fx.som('monstro_puf'); }
      if (k >= 1.1) { m.estado = 'fora'; m.g.visible = false; }
    }
  }

  // ---------- pose ----------
  const zera = (m) => { for (const n in m.partes) { m.partes[n].rotation.set(0, 0, 0); m.partes[n].position.copy(m.repouso[n]); } };
  function pose(m, dt) {
    const { partes: p, vivo: v, estado: e, t } = m, k = clamp(t / m.def.aviso, 0, 1);
    zera(m);
    let sq = 0, incl = 0, giro = 0, sobe = 0, tam = 1;
    const treme = e === 'avisa' ? Math.sin(v * 46) * 0.05 * k : 0;
    if (e === 'avisa') sq -= 0.26 * clamp(k * 1.6, 0, 1);
    if (e === 'tonto' || (e === 'tchau' && t < 1)) { incl = Math.sin(v * 7) * 0.16; giro = Math.sin(v * 3.3) * 0.25; }
    if (e === 'susto') incl = Math.sin(t * 30) * 0.22 * Math.max(0, 1 - t / 0.4);
    if (e === 'desiste') giro = Math.sin(t * 9) * 0.35;
    const acena = e === 'tchau' && t > 1;
    const andando = e === 'segue' || e === 'volta' || (e === 'toa' && (m.distrai === 'passeia'));

    if (m.tipo === 'mob_cacto') {
      const danca = e === 'toa' && m.distrai === 'danca', b = Math.sin(v * 5.2);
      const pulo = andando ? Math.abs(Math.sin(m.passo * 7)) : danca ? Math.abs(Math.sin(v * 5.2)) * 0.7 : 0;
      sobe = pulo * 0.09;
      sq += pulo * 0.08 - 0.04 + 0.02 * Math.sin(v * 2.6);
      if (p.armL && p.armR) {
        const ar = danca ? 0.7 + b * 0.5 : e === 'ataca' ? 1.5 : e === 'avisa' ? -0.5 * k : 0.12 * Math.sin(v * 2.6);
        p.armL.rotation.z = ar;
        p.armR.rotation.z = acena ? -(1.7 + Math.sin(t * 13) * 0.45) : danca ? -(0.7 - b * 0.5) : -ar;
      }
      if (p.legL && p.legR) { const s = andando ? Math.sin(m.passo * 14) * 0.6 : 0; p.legL.rotation.x = s; p.legR.rotation.x = -s; }
      if (danca) incl = b * 0.13;
      if (p.head) p.head.rotation.z = Math.sin(v * 5.2 - 0.7) * (danca ? 0.25 : 0.07);
      if (p.body && e === 'ataca') p.body.rotation.x = 0.35;
    } else if (m.tipo === 'mob_besouro') {
      const dorme = e === 'toa' && m.distrai === 'dorme';
      if (p.body) {
        if (m.virado) { p.body.rotation.x = -2.6 + Math.sin(v * 9) * 0.1; p.body.position.y += 0.03; } else if (e === 'ataca') m.rola = p.body.rotation.x = (m.rola || 0) + dt * 14;
        else { m.rola = 0; p.body.rotation.x = e === 'avisa' ? -0.25 * k : dorme ? 0.08 : 0.05 * Math.sin(m.passo * 12); }
      }
      if (dorme) sq += 0.045 * Math.sin(v * 1.9) - 0.05;
      if (p.head) { p.head.rotation.x = dorme ? 0.3 : 0.06 * Math.sin(v * 3); if (acena) p.head.rotation.z = Math.sin(t * 11) * 0.3; }
      if (p.legL && p.legR) { const s = m.virado || acena ? Math.sin(v * 16) * 0.7 : andando ? Math.sin(m.passo * 16) * 0.6 : 0; p.legL.rotation.x = s; p.legR.rotation.x = -s; }
      if (acena) sobe = Math.abs(Math.sin(t * 8)) * 0.07;
    } else {
      const vel = e === 'avisa' ? 5 + 9 * k : e === 'recupera' || e === 'tonto' ? 2 : 5;
      m.gira = (m.gira || 0) + dt * vel;
      if (p.giro) p.giro.rotation.y = m.gira;
      if (p.folhas) p.folhas.rotation.y = -m.gira * 0.55;
      sobe = 0.06 + Math.sin(v * 2.7) * 0.05;
      if (e === 'avisa') { sq += 0.42 * k; tam = 1 + 0.1 * k; } // puxa o ar
      if (e === 'some') tam = Math.max(0.01, 1 - t / 0.36);
      if (e === 'surge') tam = clamp(t / 0.36, 0.01, 1);
      if (p.head) p.head.rotation.x = e === 'recupera' ? 0.25 : 0.06 * Math.sin(v * 2.2);
      if (p.armL && p.armR) { const a = e === 'avisa' ? 0.9 * k : 0.25 + 0.15 * Math.sin(v * 3); p.armL.rotation.z = a; p.armR.rotation.z = acena ? -(1.8 + Math.sin(t * 13) * 0.45) : -a; }
      if (acena) incl = Math.sin(t * 9) * 0.12;
      if (e === 'toa') incl = Math.sin(v * 1.9) * 0.1;
    }
    // mola de geleia
    m.sqV += (-240 * m.sq - 15 * m.sqV) * dt;
    m.sq = clamp(m.sq + m.sqV * dt, -0.45, 0.45);
    const y = Math.max(0.4, 1 + sq + m.sq), xz = 1 / Math.sqrt(y);
    m.g.position.set(m.x + treme, m.y + sobe, m.z);
    m.g.rotation.set(0, (m.virado ? 0 : m.rot) + giro, incl);
    m.g.scale.set(xz * tam * MAIOR, y * tam * MAIOR, xz * tam * MAIOR);
  }
  function brilha(m, dt) {
    const antes = m.flash;
    m.flash = Math.max(0, m.flash - dt);
    if ((antes > 0) !== (m.pintado === true)) { m.pintado = antes > 0; for (const { o, mat } of m.malhas) o.material = m.pintado ? branco : mat; }
  }

  // ---------- Tatuzão, o dorminhoco ----------
  const tatu = {
    ...corpo('mob_guardiao', ['body', 'head', 'tail']), bola: corpo('mob_guardiao_bola', ['body']), flor: corpo('cacto_flor', ['body']),
    tipo: 'mob_guardiao', raio: TATU.raio, alto: TATU.alto, x: CLAREIRA.x, y: 0, z: CLAREIRA.z, rot: 0, vx: 0, vz: 0, estado: 'dorme', t: 0, vivo: 0, inv: 0,
    humor: TATU.humor, feito: false, d: 99, sq: 0, sqV: 0, flash: 0, onda: 0, quica: 0, vez: 0, espera: 0, longe: 0, dado: false, ondaOk: false, rola: 0, deitado: 1,
    corpo: { x0: 0, x1: 0, z0: 0, z1: 0 }, firme: true,
  };
  tatu.def = { aviso: 1.25 };
  tatu.malhas.push(...tatu.bola.malhas);
  if (tatu.partes.palpebras) tatu.partes.palpebras.castShadow = false;
  sala.colliders.push(tatu.corpo);
  const jaDorme = () => ctx.state.deserto?.guardiao === ctx.state.day;

  function humor(m, n) {
    m.humor -= n;
    if (m.humor > 0) return false;
    m.dado = false;
    m.y = 0;
    vai(m, 'feliz');
    fx.balao(m, 'amor', 1.8);
    return true;
  }
  /** Rolando, a casca protege; dormindo depois de feito, nem sente. */
  function levaTatu(ang) {
    const m = tatu;
    if (m.inv > 0 || ['acorda', 'feliz', 'volta'].includes(m.estado)) return null;
    m.inv = 0.7; // resmunga um pouco antes de sentir o próximo
    if (m.estado === 'dorme' && m.feito) { fx.balao(m, 'z', 1.2); aperta(m, -2); return 'casco'; }
    if (m.estado === 'rola') return 'casco';
    m.flash = 0.1;
    aperta(m, -4);
    if (humor(m, TATU.golpe)) return 'acerto';
    if (m.estado === 'dorme') acorda(m);
    else if (m.estado === 'segue') m.t = 9; // já prepara a resposta
    return 'acerto';
  }
  function acorda(m) {
    vai(m, 'acorda');
    larga(vez);
    fx.balao(m, '!', 1);
    fx.som('guardiao');
    fx.aviso('O Tatuzão acordou de mau humor!');
  }
  function ageTatu(m, dt) {
    const g = paraJogador(m), casa = Math.hypot(m.x - CLAREIRA.x, m.z - CLAREIRA.z);
    const longe = Math.hypot(jog.pos.x - CLAREIRA.x, jog.pos.z - CLAREIRA.z) > 6.2 || !fx.livre();
    m.longe = longe ? m.longe + dt : 0;
    if (m.d < 2 && ESPACO.has(m.estado)) anda(m, g + PI, 1.5 * Math.min(1, (2 - m.d) * 4), dt); // focinho comprido: recua um passo
    switch (m.estado) {
      case 'dorme':
        if ((m.espera -= dt) <= 0) { m.espera = 1.9; if (m.d < 11) fx.balao(m, 'z', 1.5); }
        if (!m.feito && m.d < TATU.acorda && fx.livre() && (!vez || m.d < 1.6)) acorda(m);
        return;
      case 'acorda':
        if (m.t > 0.7) m.rot = dampAngle(m.rot, g, 4, dt);
        if (m.t > 1.6) vai(m, 'segue');
        return;
      case 'segue':
        m.rot = dampAngle(m.rot, g, 3.5, dt);
        if (m.longe > 1.4) { vai(m, 'volta'); return; }
        if (m.d > 1.7 && casa < CLAREIRA.r) anda(m, m.rot, 0.85, dt);
        if (m.t > 0.8 && (m.d < 2.6 || m.t > 2.4)) vai(m, m.vez++ % 2 ? 'avisaRola' : 'avisaPisa');
        return;
      case 'avisaPisa':
        if (m.t < 0.6) m.rot = dampAngle(m.rot, g, 5, dt);
        fx.marca(1, m.x, m.z, TATU.onda, m.t / 1.25);
        if (m.t > 1.25) { vai(m, 'pisa'); m.onda = 0.7; m.ondaOk = false; aperta(m, -5); fx.treme(0.16); fx.som('land', 1.3, 0.6); fx.po(m.x, 0.08, m.z, 14, 1.5); fx.anel(m.x, m.z, 0.7, TATU.onda, (TATU.onda - 0.7) / TATU.velOnda); }
        return;
      case 'pisa': // a onda corre pelo chão
        m.onda += TATU.velOnda * dt;
        if (!m.ondaOk && Math.abs(m.d - m.onda) < 0.32) {
          const r = fx.ferir(m.x, m.z, m);
          if (r !== 'nada') { m.ondaOk = true; if (defendeu(m, r)) return; }
        }
        if (m.onda > TATU.onda) vai(m, 'recupera');
        return;
      case 'avisaRola':
        if (m.t < 0.85) m.rot = dampAngle(m.rot, g, 9, dt);
        if (fx.vezes(m, 0.09)) fx.po(m.x - Math.sin(m.rot) * 0.7, 0.1, m.z - Math.cos(m.rot) * 0.7, 1, 0.9);
        if (m.t > 1.25) { vai(m, 'rola'); m.quica = 1; fx.som('guardiao', 0.5, 1.3); }
        return;
      case 'rola': {
        anda(m, m.rot, TATU.rola * Math.min(1, m.t / 0.3), dt);
        if (fx.vezes(m, 0.08)) fx.po(m.x - Math.sin(m.rot) * 0.6, 0.08, m.z - Math.cos(m.rot) * 0.6, 1, 0.8);
        if (m.d < 1.15) {
          const r = fx.ferir(m.x, m.z, m);
          if (r !== 'nada') { empurra(m, g + PI, 2.4); if (!defendeu(m, r)) vai(m, r === 'feriu' ? 'recupera' : 'tonto'); m.tonteira = 1.9; return; }
        }
        const bateu = sala.corrige(m, 0.8) || casa > CLAREIRA.r - 0.3;
        if (bateu && m.t > 0.25) {
          fx.treme(0.1); fx.som('escudo', 0.6, 0.6); fx.po(m.x, 0.3, m.z, 8, 1.1);
          if (m.quica-- > 0 && !longe) { m.rot = g; m.t = 0; anda(m, Math.atan2(CLAREIRA.x - m.x, CLAREIRA.z - m.z), 0.35, 1); } else { m.tonteira = 2.2; vai(m, 'tonto'); }
        } else if (m.t > 2) { m.tonteira = 1.7; vai(m, 'tonto'); }
        return;
      }
      case 'recupera': if (m.t > 1.9) vai(m, 'segue'); return;
      case 'tonto': fx.estrelas(m); if (m.t > (m.tonteira || 1.8)) vai(m, 'segue'); return;
      case 'feliz':
        m.rot = dampAngle(m.rot, g, 5, dt);
        if (m.t > 0.9 && !m.dado) { m.dado = true; m.feito = true; aperta(m, 5); fx.vencido(m); }
        if (m.t > 2.6) vai(m, 'volta');
        return;
      case 'volta': {
        const dx = CLAREIRA.x - m.x, dz = CLAREIRA.z - m.z, d = Math.hypot(dx, dz);
        if (d > 0.12) { const a = Math.atan2(dx, dz); m.rot = dampAngle(m.rot, a, 5, dt); anda(m, a, Math.min(1.1, d * 3), dt); } else { m.rot = dampAngle(m.rot, 0.35, 3, dt); if (m.t > 1.2) { vai(m, 'dorme'); m.espera = 1; } }
        return;
      }
      default:
    }
  }
  /** Defesa certa melhora o humor; true se já ficou de bem. */
  function defendeu(m, r) {
    if (r !== 'escudo' && r !== 'aparou') return false;
    if (humor(m, TATU.defesa)) return true;
    if (r === 'aparou' || m.estado === 'rola') { m.tonteira = 2.2; vai(m, 'tonto'); }
    return false;
  }
  function poseTatu(m, dt) {
    const { partes: p, estado: e, t, vivo: v } = m, bola = e === 'rola' || (e === 'avisaRola' && t > 0.45);
    m.g.visible = !bola;
    m.bola.g.visible = bola;
    zera(m);
    m.deitado = damp(m.deitado, e === 'dorme' ? 1 : 0, 5, dt);
    const dt1 = m.deitado, k = clamp(t / 1.25, 0, 1);
    let sq = 0.022 * Math.sin(v * 1.6), incl = 0, sobe = 0;
    const anda1 = e === 'segue' || e === 'volta' ? Math.sin(v * 7) : 0;
    if (p.palpebras) p.palpebras.visible = e === 'dorme' || (e === 'acorda' && t < 0.7) || (e === 'volta' && t > 1.2) || Math.sin(v * 1.3) > 0.992;
    if (p.body) { p.body.position.y -= 0.3 * dt1; p.body.rotation.z = anda1 * 0.05; }
    if (p.head) { p.head.rotation.x = 0.35 * dt1 + (e === 'acorda' ? -0.4 * Math.sin(clamp(t / 1.4, 0, 1) * PI) : 0) + anda1 * 0.04; p.head.position.y -= 0.1 * dt1; p.head.rotation.z = 0.16 * dt1; }
    if (p.legL && p.legR) { p.legL.rotation.x = anda1 * 0.4 - 1.2 * dt1; p.legR.rotation.x = -anda1 * 0.4 - 1.2 * dt1; }
    if (p.armL && p.armR) {
      let a = 0.05 * Math.sin(v * 2) - 0.75 * dt1, b = a;
      if (e === 'avisaPisa') a = b = -1.7 * clamp(k * 1.4, 0, 1);
      if (e === 'pisa') a = b = 0.25;
      if (e === 'feliz' && t > 0.9) b = -2.3 + Math.sin(t * 11) * 0.35;
      p.armL.rotation.x = a; p.armR.rotation.x = b;
    }
    if (p.tail) p.tail.rotation.y = Math.sin(v * (e === 'feliz' ? 14 : 2)) * 0.25;
    if (e === 'avisaPisa') { incl = -0.34 * clamp(k * 1.4, 0, 1); sobe = 0.12 * k; sq += 0.08 * k; }
    if (e === 'pisa') incl = 0.08;
    if (e === 'feliz') sobe = Math.abs(Math.sin(t * 6)) * 0.16 * clamp(2.2 - t, 0, 1);
    if (e === 'acorda') sq += 0.05 * Math.sin(t * 9);
    m.sqV += (-200 * m.sq - 13 * m.sqV) * dt;
    m.sq = clamp(m.sq + m.sqV * dt, -0.3, 0.3);
    const y = 1 + sq + m.sq, xz = 1 / Math.sqrt(y);
    const balanca = e === 'tonto' ? Math.sin(v * 6) * 0.1 : 0;
    m.g.position.set(m.x, sobe, m.z);
    m.g.rotation.set(incl, m.rot, balanca, 'YXZ');
    m.g.scale.set(xz, y, xz);
    if (bola) {
      m.rola += dt * (e === 'rola' ? TATU.rola / 0.78 : 4 + 9 * k);
      m.bola.g.position.set(m.x + (e === 'rola' ? 0 : Math.sin(v * 40) * 0.02), 0, m.z);
      m.bola.g.rotation.y = m.rot;
      if (m.bola.partes.body) m.bola.partes.body.rotation.x = m.rola;
    } else m.rola = 0;
    // a flor preferida: entre as patas quando dorme
    const f = m.flor.g, quer = e === 'dorme' && dt1 > 0.6;
    f.visible = m.g.visible || bola;
    if (quer) { f.position.set(m.x + Math.sin(m.rot) * 1.36 + Math.cos(m.rot) * 0.62, 0, m.z + Math.cos(m.rot) * 1.36 - Math.sin(m.rot) * 0.62); f.rotation.y = 0.4; }
    const alvo = quer ? 0.72 : 0.001;
    f.scale.setScalar(damp(f.scale.x, alvo, 8, dt));
  }

  // ---------- quadro a quadro ----------
  const perto = (m, dx = 13) => Math.abs(m.x - jog.pos.x) < dx && m.z - jog.pos.z < 9 && jog.pos.z - m.z < 17;
  function desliza(m, dt) { // empurrão que se gasta
    if (!m.vx && !m.vz) return;
    m.x += m.vx * dt; m.z += m.vz * dt;
    m.vx = damp(m.vx, 0, 9, dt); m.vz = damp(m.vz, 0, 9, dt);
    if (Math.abs(m.vx) + Math.abs(m.vz) < 0.05) m.vx = m.vz = 0;
  }
  function update(dt) {
    pausa = Math.max(0, pausa - dt);
    for (const m of lista) {
      if (m.estado === 'fora') continue;
      m.d = Math.hypot(jog.pos.x - m.x, jog.pos.z - m.z);
      const ver = perto(m);
      if (!ver && m.estado === 'toa') { m.g.visible = false; continue; }
      m.t += dt; m.vivo += dt; m.inv -= dt;
      desliza(m, dt);
      age(m, dt);
      if (m.estado === 'fora') continue;
      if (m.estado !== 'ataca') { if (m.estado !== 'percebe' && m.estado !== 'tchau') m.y = 0; assenta(m); }
      m.g.visible = ver;
      if (!ver) continue;
      pose(m, dt);
      brilha(m, dt);
    }
    const m = tatu;
    m.d = Math.hypot(jog.pos.x - m.x, jog.pos.z - m.z);
    if (!perto(m, 15) && m.estado === 'dorme') { m.g.visible = m.bola.g.visible = m.flor.g.visible = false; } else {
      m.t += dt; m.vivo += dt; m.inv -= dt;
      desliza(m, dt);
      ageTatu(m, dt);
      if (m.estado !== 'rola') sala.corrige(m, 0.8);
      poseTatu(m, dt);
      brilha(m, dt);
    }
    // corpo grande: só vira parede quando o jogador está do lado de fora
    const w = 0.72, dx = Math.abs(jog.pos.x - m.x), dz = Math.abs(jog.pos.z - m.z);
    if (m.estado === 'rola') m.firme = false;
    else if (!m.firme) m.firme = dx > w + 0.3 || dz > w + 0.3;
    const c = m.corpo, x = m.firme ? m.x : 999, z = m.firme ? m.z : 999;
    c.x0 = x - w; c.x1 = x + w; c.z0 = z - w; c.z1 = z + w;
  }

  return {
    lista, tatu,
    get agressor() { return vez; },
    /** Nova visita: todos em casa, menos um ou dois que saíram para passear. */
    entra() {
      vez = null; pausa = 0;
      const fora = new Set(), n = Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) { const m = lista[Math.floor(Math.random() * lista.length)]; if (![...fora].some((o) => o.tipo === m.tipo)) fora.add(m); }
      for (const m of lista) {
        Object.assign(m, { x: m.casa.x, z: m.casa.z, y: 0, vx: 0, vz: 0, rot: 0, estado: fora.has(m) ? 'fora' : 'toa', t: 0, vivo: Math.random() * 6, vida: m.def.vida, inv: 0, calma: 0, ciclos: 0, casco: 0, virado: false, sq: 0, sqV: 0, flash: 0, alvoX: m.casa.x, alvoZ: m.casa.z, espera: 1 });
        m.g.visible = false;
        brilha(m, 0);
      }
      Object.assign(tatu, { x: CLAREIRA.x, z: CLAREIRA.z, vx: 0, vz: 0, rot: 0.35, estado: 'dorme', t: 0, inv: 0, humor: TATU.humor, feito: jaDorme(), flash: 0, vez: 0, longe: 0, deitado: 1, sq: 0, sqV: 0, firme: true });
      brilha(tatu, 0);
      update(0.001);
    },
    update,
    /** Golpe em arco a partir de (x,z) para `ang`; `ja` guarda quem este golpe já acertou. fn(m, resultado). */
    golpe(x, z, ang, alcance, meioArco, ja, fn) {
      const testa = (m) => {
        if (ja.has(m)) return;
        const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz);
        if (d > alcance + m.raio) return;
        const g = Math.atan2(dx, dz), dif = Math.abs(Math.atan2(Math.sin(g - ang), Math.cos(g - ang)));
        if (d > m.raio + 0.32 && dif > meioArco + Math.atan2(m.raio, d) * 0.6) return;
        const r = m === tatu ? levaTatu(g) : leva(m, g);
        if (r) { ja.add(m); fn(m, r); }
      };
      for (const m of lista) if (m.estado !== 'fora') testa(m);
      testa(tatu);
    },
    /** Bolinha devolvida pelo escudo: acerta o primeiro monstrinho em (x,z). */
    bolada(x, z) {
      for (const m of lista) {
        if (m.estado === 'fora' || m.estado === 'tchau' || Math.hypot(m.x - x, m.z - z) > m.raio + 0.24) continue;
        if (leva(m, Math.atan2(m.x - x, m.z - z), 1) === 'acerto' && m.estado === 'susto') tonteia(m, 1.6);
        return m;
      }
      return null;
    },
    /** O mais perto à frente, para o golpe mirar com uma ajudinha. */
    alvo(x, z, ang, alcance, abertura) {
      let melhor = null, d0 = Infinity;
      const olha = (m) => {
        const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz) - m.raio, g = Math.atan2(dx, dz);
        if (d > alcance || d > d0 || Math.abs(Math.atan2(Math.sin(g - ang), Math.cos(g - ang))) > abertura) return;
        d0 = d; melhor = m;
      };
      for (const m of lista) if (m.estado !== 'fora' && m.estado !== 'tchau') olha(m);
      if (!(tatu.estado === 'dorme' && tatu.feito) && tatu.estado !== 'feliz') olha(tatu);
      return melhor;
    },
  };
}
