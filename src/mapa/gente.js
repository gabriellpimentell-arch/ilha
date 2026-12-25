// Rostos dos vizinhos, bichos do cercado e o alfinete do jogador. Raio 1 = meia cabeça; quem chama põe a escala.
import { TAU, bola, caixa, clara, escura, fio, gomos, macio, mistura, poli, traco } from './pincel.js';

/** pelo, orelha (forma), dentro da orelha, focinho/cara clara e o que só ele tem. Cores dos modelos 3D. */
const BICHO = {
  coelho: { c: '#fbf0de', orelha: 'longa', o: '#f5a9a6', cara: '#ffffff', nariz: '#ef8f92' },
  raposa: { c: '#f08f45', orelha: 'ponta', o: '#fff0da', ponta: '#5f4034', cara: '#fff0da', bochecha: true, nariz: '#4a2c22' },
  capivara: { c: '#bd865b', orelha: 'mini', o: '#8a5c3c', cara: '#d0a077', largo: true, nariz: '#6b4634', chapeu: 'cartola' },
  gato: { c: '#93a7bd', orelha: 'ponta', o: '#f5b3ac', cara: '#fff3e2', nariz: '#ef8f92', olho: '#4d8a4f', chapeu: 'palha' },
  coruja: { c: '#a87a5c', orelha: 'tufo', o: '#855a43', disco: '#fbe9cf', oculos: '#d8504a', bico: '#f2a04a' },
  ovelha: { c: '#f5d2b2', orelha: 'lado', o: '#f3b8a6', la: '#fff8ea', cara: null, nariz: '#e08f86', flor: true },
  porco: { c: '#f8bcb4', orelha: 'dobra', o: '#ef9a98', cara: '#f09a98', largo: true, nariz: '#b9585c', chapeu: 'boina' },
  urso: { c: '#a8734e', orelha: 'redonda', o: '#edcda3', cara: '#edcda3', nariz: '#4a2c22' },
  cachorra: { c: '#fbe3bd', orelha: 'caida', o: '#c4824f', cara: '#fffaf0', nariz: '#4a2c22', mancha: '#c98a56', laco: '#4f8fc4' },
  esquilo: { c: '#cf7d44', orelha: 'pincel', o: '#f3b79f', ponta: '#8a4a2a', cara: '#fff0d9', bochecha: true, nariz: '#4a2c22', chapeu: 'carteiro' },
  tartaruga: { c: '#8fcfae', orelha: null, cara: '#aee0c0', nariz: null, narinas: '#5f9c80', cabelo: '#fbf6ec', oculos: '#c9953a', laco2: '#b583c9' },
  pinguim: { c: '#46607f', orelha: null, disco: '#fff8ec', bico: '#f5a63c', chapeu: 'gorro' },
};

export function rostos(b) {
  const { g, pinta, risco, dentro } = b;
  /** Rosto com moldura branca, centrado em (0, 0), raio 1 (chapéu e orelhas passam para cima). */
  function rosto(id) {
    const e = BICHO[id] ?? { c: '#f0c090', orelha: 'redonda', o: '#e2a578', cara: '#ffe6cc', nariz: '#4a2c22' }, t = traco(e.c), l = b.linha, par = (f) => { for (const s of [-1, 1]) f(s); };
    // fundo: medalha branca com aro
    pinta(bola(0.05, 0.16, 1.24), 'rgba(50,30,40,.28)'); pinta(bola(0, 0, 1.22), '#fffdf6', mistura(e.c, '#8a6246', 0.55), l * 0.9);
    par((s) => {
      if (e.orelha === 'longa') { if (s < 0) { const p = new Path2D(); p.moveTo(-0.2, -0.6); p.bezierCurveTo(-0.35, -1.75, -1.35, -1.8, -1.32, -0.95); p.bezierCurveTo(-1.2, -0.72, -0.98, -0.86, -0.92, -1.02); p.quadraticCurveTo(-0.75, -1.12, -0.62, -0.55); p.closePath(); pinta(p, e.c, t, l); } else { pinta(bola(0.42, -1.2, 0.27, 0.74, 0.14), e.c, t, l); pinta(bola(0.42, -1.14, 0.12, 0.48, 0.14), e.o); } }
      else if (e.orelha === 'ponta' || e.orelha === 'pincel') { const p = macio([[s * 0.98, -0.1], [s * 0.86, -1.32], [s * 0.1, -0.7]], 0.1); pinta(p, e.c, t, l); if (e.ponta) dentro(p, () => pinta(poli([s * 1.2, -0.85], [s * 1, -1.6], [s * 0.2, -0.95]), e.ponta)); pinta(poli([s * 0.82, -0.4], [s * 0.76, -0.98], [s * 0.4, -0.66]), e.o); }
      else if (e.orelha === 'tufo') pinta(poli([s * 0.95, -0.2], [s * 1.08, -1.24], [s * 0.7, -0.98], [s * 0.62, -1.2], [s * 0.1, -0.7]), e.o, t, l);
      else if (e.orelha === 'redonda') { pinta(bola(s * 0.7, -0.7, 0.38), e.c, t, l); pinta(bola(s * 0.7, -0.68, 0.2), e.o); }
      else if (e.orelha === 'mini') pinta(bola(s * 0.7, -0.72, 0.25), e.c, t, l);
      else if (e.orelha === 'dobra') { pinta(macio([[s * 0.98, -0.1], [s * 1.02, -1], [s * 0.2, -0.72]], 0.16), e.c, t, l); pinta(bola(s * 0.74, -0.62, 0.2, 0.16, s * 0.6), e.o); }
      else if (e.orelha === 'lado') pinta(bola(s * 1.02, 0.02, 0.38, 0.2, s * 0.35), e.o, t, l);
    });
    const cab = bola(0, 0.02, 1, 0.92);
    pinta(cab, e.c, t, l);
    dentro(cab, () => {
      pinta(bola(0, 1.12, 1.1, 0.5), escura(e.c, 0.12)); pinta(bola(-0.3, -0.62, 0.5, 0.24), 'rgba(255,255,255,.3)');
      if (e.mancha) pinta(bola(0.46, -0.1, 0.42, 0.5), e.mancha);
      if (e.bochecha) { pinta(bola(-0.62, 0.62, 0.56, 0.46), e.cara); pinta(bola(0.62, 0.62, 0.56, 0.46), e.cara); }
      if (e.disco) { const p = bola(-0.38, 0.02, 0.46, 0.5); bola(0.38, 0.02, 0.46, 0.5, 0, p); bola(0, 0.5, 0.58, 0.36, 0, p); pinta(p, e.disco); }
    });
    if (e.cara && !e.disco) pinta(bola(0, 0.42, e.largo ? 0.5 : 0.4, e.largo ? 0.32 : 0.29), e.cara);
    if (e.la) { const p = new Path2D(); for (const [x, y, r] of [[-0.86, -0.38, 0.34], [-0.62, -0.74, 0.38], [-0.2, -0.92, 0.4], [0.26, -0.92, 0.4], [0.66, -0.72, 0.38], [0.88, -0.36, 0.34]]) bola(x, y, r, r, 0, p); g.lineJoin = 'round'; risco(p, traco('#d9c4a4'), l * 1.7); pinta(p, e.la); }
    if (e.cabelo) { const p = bola(0, -1.2, 0.34); for (const [x, y, r] of [[-0.78, -0.52, 0.28], [-0.42, -0.78, 0.32], [0, -0.86, 0.32], [0.42, -0.78, 0.32], [0.78, -0.52, 0.28]]) bola(x, y, r, r, 0, p); risco(p, traco('#d0c4b4'), l * 1.7); pinta(p, e.cabelo); risco([[-0.24, -0.98], [0.24, -0.98]], e.laco2, 0.16); }
    if (e.orelha === 'caida') par((s) => pinta(bola(s * 0.98, -0.12, 0.3, 0.62, s * -0.22), e.o, t, l));
    // olhos, nariz e boca
    par((s) => {
      pinta(bola(s * 0.4, -0.02, 0.145, 0.19), e.olho ?? '#3a2b33'); pinta(bola(s * 0.4 - 0.05, -0.09, 0.055), '#ffffff');
      pinta(bola(s * 0.68, 0.3, 0.17, 0.11), 'rgba(255,110,110,.42)');
    });
    if (e.oculos) { par((s) => pinta(bola(s * 0.4, e.cabelo ? 0.08 : 0, 0.33, e.cabelo ? 0.26 : 0.33), 'rgba(255,255,255,.18)', e.oculos, 0.11)); risco([[-0.08, 0.02], [0.08, 0.02]], e.oculos, 0.1); }
    if (e.bico) pinta(macio([[-0.2, 0.2], [0.2, 0.2], [0, 0.56]], 0.07), e.bico, traco(e.bico), l * 0.6);
    else {
      if (e.nariz) pinta(bola(0, e.largo ? 0.32 : 0.27, e.largo ? 0.2 : 0.14, 0.1), e.nariz);
      if (e.narinas) pinta(bola(-0.1, 0.32, 0.05), e.narinas), pinta(bola(0.1, 0.32, 0.05), e.narinas);
      const p = new Path2D(); p.moveTo(-0.2, 0.5); p.quadraticCurveTo(-0.1, 0.62, 0, 0.5); p.quadraticCurveTo(0.1, 0.62, 0.2, 0.5); risco(p, '#6b3f3a', 0.075);
    }
    // chapéus e enfeites
    if (e.chapeu === 'cartola') { const c = '#3a3540'; pinta(bola(0.1, -0.84, 0.62, 0.14), c, '#241f2a', l * 0.7); pinta(caixa(-0.28, -1.5, 0.78, 0.68, 0.08), c, '#241f2a', l * 0.7); pinta(caixa(-0.28, -1.04, 0.78, 0.18), '#d8504a'); }
    if (e.chapeu === 'palha') { pinta(bola(0, -0.74, 1.06, 0.24), '#f3d27e', traco('#d9a94a'), l * 0.8); const p = new Path2D(); p.moveTo(-0.56, -0.8); p.quadraticCurveTo(-0.5, -1.38, 0, -1.38); p.quadraticCurveTo(0.5, -1.38, 0.56, -0.8); p.quadraticCurveTo(0, -0.66, -0.56, -0.8); p.closePath(); pinta(p, '#f8dc90', traco('#d9a94a'), l * 0.8); risco([[-0.54, -0.86], [0, -0.78], [0.54, -0.86]], '#d8504a', 0.16); }
    if (e.chapeu === 'boina') { const p = new Path2D(); p.moveTo(-0.66, -0.72); p.quadraticCurveTo(-0.6, -1.28, 0.2, -1.2); p.quadraticCurveTo(0.98, -1.1, 0.78, -0.72); p.quadraticCurveTo(0, -0.92, -0.66, -0.72); p.closePath(); pinta(p, '#cf4f45', traco('#cf4f45'), l * 0.8); risco([[0.12, -1.18], [0.16, -1.34]], '#8f2f2c', 0.12); }
    if (e.chapeu === 'carteiro') { const p = new Path2D(); p.moveTo(-0.7, -0.68); p.quadraticCurveTo(-0.72, -1.3, 0, -1.32); p.quadraticCurveTo(0.72, -1.3, 0.7, -0.68); p.closePath(); pinta(p, '#4f8fc4', traco('#4f8fc4'), l * 0.8); const q = new Path2D(); q.moveTo(-0.78, -0.62); q.quadraticCurveTo(0, -0.92, 0.78, -0.62); q.quadraticCurveTo(0, -0.42, -0.78, -0.62); q.closePath(); pinta(q, '#34699a', traco('#34699a'), l * 0.6); pinta(bola(0, -0.98, 0.17), '#ffcf5a'); }
    if (e.chapeu === 'gorro') { const p = new Path2D(); p.moveTo(-0.86, -0.6); p.quadraticCurveTo(-0.72, -1.36, 0, -1.38); p.quadraticCurveTo(0.72, -1.36, 0.86, -0.6); p.closePath(); pinta(p, '#6fc3c9'); dentro(p, () => pinta(caixa(-1, -1.12, 2, 0.18), '#fff3e0')); pinta(p, null, traco('#6fc3c9'), l * 0.8); pinta(caixa(-0.96, -0.78, 1.92, 0.32, 0.16), '#fff3e0', traco('#cdb893'), l * 0.7); pinta(gomos(0, -1.46, 0.2, 0.2, 7), '#ef7f7a', traco('#ef7f7a'), l * 0.6); }
    if (e.flor) { const p = new Path2D(); for (let i = 0; i < 5; i++) bola(0.62 + Math.cos((i * TAU) / 5) * 0.17, -0.92 + Math.sin((i * TAU) / 5) * 0.17, 0.14, 0.14, 0, p); pinta(p, '#f2708e'); pinta(bola(0.62, -0.92, 0.1), '#ffd873'); }
    if (e.laco) { pinta(macio([[-0.5, -0.92], [-0.98, -1.24], [-0.94, -0.62]], 0.12), e.laco, traco(e.laco), l * 0.7); pinta(macio([[-0.5, -0.92], [-0.08, -1.3], [0, -0.72]], 0.12), e.laco, traco(e.laco), l * 0.7); pinta(bola(-0.5, -0.92, 0.13), clara(e.laco, 0.3), traco(e.laco), l * 0.6); }
  }

  /** Bicho do cercado, de perfil: pés em (0, 0), cerca de 2 de largura. vira: -1 olha para a esquerda. */
  function fazenda(tipo, vira) {
    const l = b.linha; g.save(); g.scale(vira, 1);
    pinta(bola(0, 0, 0.9, 0.2), 'rgba(50,60,50,.24)');
    if (tipo === 'galinha') {
      const c = '#fffaf0', t = traco('#d9b48c'); risco(fio([[-0.06, 0], [-0.06, -0.3]], fio([[0.16, 0], [0.16, -0.3]])), '#f0a03c', 0.12);
      const p = new Path2D(); p.moveTo(-0.72, -0.95); p.quadraticCurveTo(-0.6, -0.2, 0.05, -0.22); p.quadraticCurveTo(0.56, -0.26, 0.54, -0.9); p.quadraticCurveTo(0.6, -1.4, 0.3, -1.4); p.quadraticCurveTo(0.05, -1.4, 0.02, -0.98); p.quadraticCurveTo(-0.3, -0.72, -0.72, -0.95); p.closePath();
      pinta(bola(0.28, -1.44, 0.17, 0.13), '#ee4f45'); pinta(p, c, t, l); pinta(poli([0.52, -1.18], [0.8, -1.08], [0.52, -1]), '#f5a63c'); pinta(bola(0.38, -1.16, 0.06), '#3a2b33'); pinta(bola(-0.12, -0.62, 0.26, 0.17, 0.3), '#f0dcc0');
    } else {
      const v = { vaca: ['#fffaf0', '#6b5148', 1], boi: ['#b9784c', '#8a5434', 1.12], porquinho: ['#f8b8b4', '#ef9a98', 0.72] }[tipo] ?? ['#fffaf0', '#6b5148', 1], [c, c2, e] = v, t = traco(c === '#fffaf0' ? '#c9a88c' : c); g.scale(e, e);
      const p = new Path2D(); for (const x of [-0.62, -0.26, 0.24, 0.5]) caixa(x, -0.5, 0.2, 0.5, 0.07, p); pinta(p, tipo === 'porquinho' ? c2 : escura(c, 0.14), t, l * 0.8);
      const corpo = bola(-0.05, -0.78, 0.82, 0.5); pinta(corpo, c, t, l);
      if (tipo === 'vaca') dentro(corpo, () => { pinta(bola(-0.45, -1, 0.34, 0.28, 0.4), c2); pinta(bola(0.2, -0.62, 0.26, 0.2), c2); });
      if (tipo !== 'porquinho') for (const s of [-1, 1]) risco([[0.8 + s * 0.16, -1.42], [0.8 + s * 0.3, -1.66]], '#f3e2c0', 0.14);
      for (const s of [-1, 1]) pinta(bola(0.8 + s * 0.38, -1.28, 0.2, 0.12, s * 0.4), c2, t, l * 0.7);
      pinta(bola(0.8, -1.12, 0.4, 0.36), c, t, l); pinta(bola(0.84, -0.96, 0.29, 0.19), tipo === 'porquinho' ? c2 : '#f8cdb8', t, l * 0.6);
      for (const s of [-1, 1]) { pinta(bola(0.8 + s * 0.17, -1.2, 0.06, 0.08), '#3a2b33'); pinta(bola(0.84 + s * 0.1, -0.96, 0.045), '#a05a58'); }
    }
    g.restore();
  }

  /** Você: alfinete com o seu cabelo, ponta em (0, 0). ang: para onde olha na tela (rad, 0 = direita) ou null. */
  function alfinete(look, ang) {
    const l = b.linha, pele = '#fbd5b0', cabelo = look?.hairColor ?? '#a9683f';
    if (ang !== null) { // facho no chão mostrando a direção
      g.save(); g.scale(1, 0.86); g.rotate(ang);
      const p = new Path2D(); p.moveTo(0, 0); p.arc(0, 0, 2.5, -0.5, 0.5); p.closePath(); const f = g.createRadialGradient(0, 0, 0.3, 0, 0, 2.5); f.addColorStop(0, 'rgba(255,240,120,.95)'); f.addColorStop(1, 'rgba(255,214,80,.12)'); pinta(p, f);
      pinta(macio([[1.08, -0.62], [2.05, 0], [1.08, 0.62], [1.3, 0]], 0.08), '#ee4f45', '#ffffff', 0.2); g.restore();
      pinta(bola(0, 0, 0.62, 0.5), 'rgba(255,255,255,.85)', '#ee4f45', 0.16);
    } else pinta(bola(0, 0.04, 0.7, 0.26), 'rgba(50,30,40,.32)');
    const p = new Path2D(); p.moveTo(0, 0); p.bezierCurveTo(-0.3, -0.75, -1.32, -1.25, -1.32, -2.2); p.arc(0, -2.2, 1.32, Math.PI, 0); p.bezierCurveTo(1.32, -1.25, 0.3, -0.75, 0, 0); p.closePath();
    g.lineJoin = 'round'; risco(p, '#7d2530', 0.62); risco(p, '#ffffff', 0.4); pinta(p, '#f0554a'); dentro(p, () => pinta(bola(-0.5, -2.9, 0.8, 0.5, -0.5), 'rgba(255,255,255,.28)'));
    const m = bola(0, -2.2, 0.96); pinta(m, '#cfeef2', '#ffffff', 0.1);
    dentro(m, () => {
      pinta(bola(0, -2.3, 0.84, 0.82), cabelo); pinta(bola(0, -1.98, 0.66, 0.6), pele);
      const f = new Path2D(); f.moveTo(-0.74, -1.95); f.quadraticCurveTo(-0.7, -2.95, 0.05, -2.95); f.quadraticCurveTo(0.78, -2.92, 0.74, -1.95); f.quadraticCurveTo(0.6, -2.3, 0.42, -2.42); f.quadraticCurveTo(0, -2.18, -0.42, -2.42); f.quadraticCurveTo(-0.6, -2.3, -0.74, -1.95); f.closePath(); pinta(f, cabelo); pinta(bola(-0.2, -2.72, 0.26, 0.1, -0.2), clara(cabelo, 0.35));
      for (const s of [-1, 1]) { pinta(bola(s * 0.27, -1.98, 0.1, 0.14), '#3a2b33'); pinta(bola(s * 0.44, -1.76, 0.13, 0.08), 'rgba(255,110,110,.5)'); }
      const q = new Path2D(); q.moveTo(-0.13, -1.72); q.quadraticCurveTo(0, -1.6, 0.13, -1.72); risco(q, '#a04f45', 0.07);
    });
  }
  return { rosto, fazenda, alfinete };
}
