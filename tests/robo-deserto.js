// Robô do deserto: joga com as teclas e confere as regras do contrato 0.8. Roda dentro da página (cenário `combate` de jogo.cjs), como corpo de função com (c, passo).
const falhas = [], linhas = [], diz = (ok, t) => { console.log((ok ? "ok    " : "FALHA ") + t); linhas.push((ok ? 'ok   ' : 'FALHA ') + t); if (!ok) falhas.push(t); };
const tecla = (code, tipo = 'keydown') => window.dispatchEvent(new KeyboardEvent(tipo, { code, bubbles: true, cancelable: true }));
const solta = () => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space', 'ShiftLeft'].forEach((k) => tecla(k, 'keyup'));
const p = c.player, cb = c.combate, ms = cb.monstros, D = c.deserto;
const eventos = []; for (const n of ['mob', 'vida', 'enter', 'exit', 'item']) c.events.on(n, (d) => eventos.push([n, d]));
const sorteio = Math.random;
const desenha = c.renderer.render; c.renderer.render = () => {}; // só regras: sem desenhar anda 20x mais rápido
c.state.minutes = 600;
await Promise.all([c.enterRoom('portal'), passo(3)]);
diz(c.mode === 'dentro' && c.interior === D && cb.armado, 'entra no deserto armado');
diz(cb.vida === 8 && cb.max === 8, '4 corações');
diz(D.trilha.every((q) => ms.lista.every((m) => Math.hypot(m.casa.x - q.x, m.casa.z - q.z) > 4.6)), 'casinhas longe da trilha: ' + Math.min(...D.trilha.flatMap((q) => ms.lista.map((m) => Math.hypot(m.casa.x - q.x, m.casa.z - q.z)))).toFixed(2));
diz(ms.lista.every((m) => { const o = { x: m.casa.x, z: m.casa.z }; return !D.corrige(o, 0.3); }), 'casinhas livres: ' + ms.lista.filter((m) => D.corrige({ x: m.casa.x, z: m.casa.z }, 0.3)).map((m) => m.tipo + m.casa.x));
diz(D.vasos.every((v) => !D.colliders.some((k) => !v.caixas.some((q) => q.c === k) && v.x > k.x0 - 0.1 && v.x < k.x1 + 0.1 && v.z > k.z0 - 0.1 && v.z < k.z1 + 0.1)), 'vasos soltos');

// anda até um ponto só com as teclas
async function anda(x, z, perto = 0.4, limite = 12) {
  let t = 0;
  for (; t < limite && Math.hypot(p.pos.x - x, p.pos.z - z) > perto; t += 1 / 15) {
    const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
    solta();
    if (dx / d > 0.38) tecla('KeyD'); else if (dx / d < -0.38) tecla('KeyA');
    if (dz / d > 0.38) tecla('KeyS'); else if (dz / d < -0.38) tecla('KeyW');
    await passo(1 / 15);
  }
  solta();
  return t < limite;
}
// 1. atravessa a trilha inteira sem lutar
let chegou = true;
for (let i = 4; i < D.trilha.length; i += 4) chegou = (await anda(D.trilha[i].x, D.trilha[i].z, 0.5)) && chegou;
diz(chegou && cb.vida === 8, `trilha a pé até a clareira, vida ${cb.vida}`);
diz(ms.tatu.estado === 'dorme', 'Tatuzão segue dormindo com você na entrada da clareira');

// 2. cada monstrinho: avisa ≥ 0,8 s, acerta quem fica parado (meio coração), desiste
const cena = async () => { solta(); await Promise.all([c.leaveHouse(), passo(2)]); c.player.group.visible; Math.random = () => 0.3; await Promise.all([c.enterRoom('portal'), passo(2)]); Math.random = sorteio; for (const m of ms.lista) if (m.estado === 'fora') { m.estado = 'toa'; } };
const livre = (m, d) => { for (let g = 0; g < 6.28; g += 0.3) { const o = { x: m.x + Math.sin(g) * d, z: m.z + Math.cos(g) * d }; if (!D.corrige({ ...o }, 0.4) && !D.corrige({ x: (o.x + m.x) / 2, z: (o.z + m.z) / 2 }, 0.35)) return o; } return { x: m.x, z: m.z + d }; };
for (const tipo of ['mob_cacto', 'mob_besouro', 'mob_brisa']) {
  await cena();
  const m = ms.lista.find((o) => o.tipo === tipo), o = livre(m, 2.3);
  p.teleport(o.x, o.z, Math.atan2(m.x - o.x, m.z - o.z));
  let aviso = 0, ataques = 0, antes = '', max = 0, t = 0, desistiu = false;
  for (; t < 22 && !desistiu; t += 1 / 30) {
    await passo(1 / 30);
    if (m.estado === 'avisa') { aviso += 1 / 30; } else if (antes === 'avisa') { max = max ? Math.min(max, aviso) : aviso; aviso = 0; ataques++; }
    antes = m.estado; desistiu = m.estado === 'volta';
  }
  diz(max >= 0.8 && desistiu && cb.vida >= 6, `${tipo}: aviso ${max.toFixed(2)} s, ${ataques} ataques, desistiu em ${t.toFixed(1)} s, parado ficou com ${cb.vida}/8`);
  // vencer batendo com Espaço
  await cena();
  const q = livre(m, 1);
  p.teleport(q.x, q.z, Math.atan2(m.x - q.x, m.z - q.z));
  const n0 = eventos.filter((e) => e[0] === 'mob').length;
  tecla('Space');
  let venceu = 0;
  for (t = 0; t < 14 && m.estado !== 'fora'; t += 0.1) { // segura Espaço e vai atrás
    if (m.d > 1.1 && m.estado !== 'tchau') { p.lookAt(m.x, m.z); if (m.d > 1.4) { const w = livre(m, 0.8); p.teleport(w.x, w.z, Math.atan2(m.x - w.x, m.z - w.z)); } }
    await passo(0.1);
    if (!venceu && m.estado === 'tchau') { venceu = t; tecla('Space', 'keyup'); }
  }
  diz(m.estado === 'fora' && eventos.filter((e) => e[0] === 'mob').length === n0 + 1, `${tipo}: vencido segurando Espaço em ${venceu.toFixed(1)} s, mergulhou`);
}
// 3. defesa anula, e no instante certo deixa tonto
for (const tipo of ['mob_cacto', 'mob_besouro', 'mob_brisa']) for (const certo of [false, true]) {
  await cena();
  const m = ms.lista.find((o) => o.tipo === tipo), o = livre(m, 2.1);
  p.teleport(o.x, o.z, Math.atan2(m.x - o.x, m.z - o.z));
  if (!certo) tecla('KeyF');
  let r = '', viu = false;
  const olha = c.audio.play; c.audio.play = (n, ...a) => { if (n === 'aparar' || n === 'escudo') r ||= n; return olha(n, ...a); };
  for (let t = 0; t < 14 && !r; t += 1 / 30) {
    if (!cb.defendendo) p.lookAt(m.x, m.z);
    if (certo) {
      const b = tipo === 'mob_brisa', bola = m.estado === 'recupera' && m.t > 0.18 && m.t < 0.6;
      const hora = b ? bola && m.t * 3.4 + 0.45 > m.d - 0.8 : m.estado === 'ataca' && (tipo === 'mob_cacto' ? m.t > 0.38 : m.d < 1.25);
      if (hora && !viu) { viu = true; tecla('KeyF'); }
    }
    await passo(1 / 30);
  }
  c.audio.play = olha;
  const est = m.estado, vida = cb.vida;
  await passo(tipo === 'mob_brisa' ? 0.9 : 0.1);
  diz(vida === 8 && r === (certo ? 'aparar' : 'escudo') && (!certo || tipo === 'mob_brisa' || est === 'tonto'), `${tipo}: ${certo ? 'defesa certa' : 'defesa'} -> ${r}, ${est}, vida ${vida}, depois ${m.estado} (${m.vida})`);
  solta();
}
// 4. vaso, baú, água
await cena();
const v = D.vasos[0]; p.teleport(v.x, v.z + 0.7, Math.PI); tecla('Space'); tecla('Space', 'keyup'); await passo(0.6);
diz(!v.inteiro, 'vaso quebra');
await cena(); diz(v.inteiro, 'vaso volta na próxima visita');
p.teleport(-15.4, -10.75, Math.PI); await passo(0.2); const dica = document.getElementById('dicaTexto').textContent; tecla('KeyE'); await passo(2.5);
diz(dica === 'Abrir o baú' && (c.state.inv.ambar > 0 || eventos.some((e) => e[0] === 'item')), `baú: "${dica}", âmbar ${c.state.inv.ambar}`);
// 5. Tatuzão: 5 golpes ou 3 defesas; dorme até amanhã
const T = ms.tatu;
for (const jeito of ['golpes', 'defesas']) {
  await cena(); c.state.deserto.guardiao = 0; T.feito = false;
  p.teleport(0.6, -10.9, Math.PI); await passo(0.3);
  const ini = c.state.minutes; let golpes = 0, h = T.humor, t = 0, danos = 0, vd = cb.vida;
  if (jeito === 'defesas') tecla('KeyF');
  for (; t < 90 && T.estado !== 'feliz' && c.mode === 'dentro'; t += 0.1) {
    if (!cb.defendendo) p.lookAt(T.x, T.z);
    if (jeito === 'golpes') { if (T.d > 1.9) await anda(T.x, T.z, 1.8, 0.2); tecla('Space'); await passo(0.05); tecla('Space', 'keyup'); } else if (!cb.defendendo || Math.abs(Math.atan2(Math.sin(Math.atan2(T.x - p.pos.x, T.z - p.pos.z) - p.rot), Math.cos(Math.atan2(T.x - p.pos.x, T.z - p.pos.z) - p.rot))) > 0.8) { tecla('KeyF', 'keyup'); await passo(0.05); p.lookAt(T.x, T.z); await passo(0.3); tecla('KeyF'); }
    await passo(0.1);
    if (T.humor < h) { golpes++; h = T.humor; }
    if (cb.vida < vd) danos++; vd = cb.vida;
  }
  solta();
  diz(T.estado === 'feliz' && golpes === (jeito === 'golpes' ? 5 : 3), `Tatuzão por ${jeito}: ${golpes}, ${((c.state.minutes - ini) / 2).toFixed(1)} s, ${danos} sustos`);
  await passo(12);
  diz(T.estado === 'dorme' && c.state.deserto.guardiao === c.state.day, `dorme de novo (${T.estado}), guardiao=${c.state.deserto.guardiao}, nota: ${JSON.stringify(c.state.deserto)}`);
}
// 6. desmaio volta à vila
await cena();
const itens = JSON.stringify(c.state.inv), coins = c.state.coins, longe = ms.lista[0];
for (let i = 0; i < 40 && cb.vida > 0; i++) { const f = longe; p.teleport(f.x + 0.4, f.z, 0); f.inv = 0; cb.monstros; ferirTeste(); await passo(1.2); }
function ferirTeste() { const m = longe; m.estado = 'ataca'; m.t = 0.5; m.ox = m.x; m.oz = m.z; m.ax = p.pos.x; m.az = p.pos.z; }
await passo(5);
diz(c.mode === 'fora' && JSON.stringify(c.state.inv) === itens && c.state.coins >= coins && !p.locked && p.group.visible, `desmaiou e acordou em ${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)} (${c.mode})`);
const porta = c.world.building('portal')?.door; if (porta) diz(Math.hypot(porta.cx - 31.5 - p.pos.x, porta.cz - 31.5 - p.pos.z) < 0.6, 'na porta do portal');
// 7. entra pela porta da vila com E
await passo(1); p.lookAt(p.pos.x, p.pos.z - 1); await passo(0.5); tecla('KeyE'); await passo(3);
diz(c.mode === 'dentro' && cb.vida === 8, 'atravessa o portal com E');
p.teleport(0, 15.4, Math.PI); await passo(0.2); tecla('KeyE'); await passo(3);
diz(c.mode === 'fora' && !cb.armado, 'volta para a vila com E');
await c.save?.saveNow?.();
// 8. 3 minutos de bagunça
await Promise.all([c.enterRoom('portal'), passo(3)]);
let piorX = 0; const chaves = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space', 'ShiftLeft', 'KeyE'];
for (let t = 0; t < 180; t += 0.5) {
  solta(); for (const k of chaves) if (Math.random() < 0.35) tecla(k);
  if (c.mode === 'fora') { await Promise.all([c.enterRoom('portal'), passo(3)]); }
  if (t % 15 < 0.5) { const m = ms.lista[Math.floor(Math.random() * 7)]; const o = livre(m, 1.5); p.teleport(o.x, o.z, 0); }
  await passo(0.5);
  if (![p.pos.x, p.pos.z, cb.vida, ...ms.lista.flatMap((m) => [m.x, m.z, m.sq])].every(Number.isFinite)) throw new Error('NaN');
  for (const m of ms.lista) if (m.estado !== 'fora' && m.estado !== 'ataca') { const o = { x: m.x, z: m.z }; D.corrige(o, m.raio - 0.02); piorX = Math.max(piorX, Math.hypot(o.x - m.x, o.z - m.z)); }
  if (document.getElementById('erro').hidden === false) throw new Error('tela de erro');
}
solta();
diz(piorX < 0.12, `3 min de bagunça sem travar; maior invasão de parede ${piorX.toFixed(3)} m`);
return linhas.join('\n') + `\n${falhas.length ? falhas.length + ' FALHAS' : 'TUDO CERTO'}`;
