// Ciclo do dia: cor do céu e da névoa, luz ambiente, sol/lua com sombra e nuvens no horizonte; por cima, a estação e o tempo.
// É daqui que saem, a cada quadro, os valores de tempoUniforms (material.js) que chão, capim, copas e telhados leem.
import * as THREE from 'three';
import { hash } from './core.js';
import { curve, tempoUniforms } from './material.js';

const color = (hex) => new THREE.Color(hex);
const key = (h, sky, up, down, amb, sun, pow) => ({ h, sky: color(sky), up: color(up), down: color(down), amb, sun: color(sun), pow });

// hora, céu/névoa, ambiente de cima, ambiente de baixo, força, sol (ou lua), força
const NIGHT = ['#27335f', '#93a6ff', '#4a568c', 1.55, '#b4c4ff', 0.8];
const DAY = ['#a9e0f5', '#f2faff', '#dcc7a4', 1.75, '#fff0d2', 2.3];
const KEYS = [
  key(0, ...NIGHT),
  key(4.8, ...NIGHT),
  key(6.2, '#ffcfae', '#ffe2d2', '#8f7f86', 1.55, '#ffb684', 1.6),
  key(8, ...DAY),
  key(16.4, ...DAY),
  key(18.1, '#ffc08a', '#ffdcc8', '#927686', 1.5, '#ff9f5e', 1.9),
  key(19.6, ...NIGHT),
  key(24, ...NIGHT),
];
// Cada estação multiplica as cores do dia: céu, luz de cima, luz de baixo, sol, força do ambiente e do sol.
const ESTACAO = [
  { sky: [0.98, 1.0, 1.0], up: [1, 1, 1], down: [0.98, 1.03, 0.94], sun: [1, 1, 1], amb: 1.02, pow: 1 },              // primavera: fresca
  { sky: [0.78, 0.97, 1.03], up: [1.01, 1, 0.95], down: [1.05, 1, 0.88], sun: [1.04, 0.95, 0.76], amb: 0.98, pow: 1.1 }, // verão: dourada
  { sky: [1.2, 1.0, 0.88], up: [1.03, 0.98, 0.91], down: [1.1, 0.96, 0.8], sun: [1.05, 0.9, 0.66], amb: 1, pow: 1.02 },   // outono: âmbar
  { sky: [1.35, 1.06, 1.0], up: [0.93, 0.98, 1.07], down: [0.72, 0.92, 1.45], sun: [0.97, 0.97, 1.06], amb: 1.02, pow: 0.86 }, // inverno: fria e clara
];
// Cor do gramado em cada estação: matriz por linhas aplicada à cor do piso (mantém manchas e a diferença entre os pisos).
const RELVA = [
  [1.16, 0.05, 0, 0, 1.10, 0, 0, 0, 1.05],
  [0.98, 0.0, 0, 0, 0.93, 0, 0, 0, 0.72],
  [0.50, 1.02, 0, 0.12, 0.78, 0, 0, 0.09, 0.55],
  [0.80, 0.16, 0.05, 0.06, 0.74, 0.08, 0.05, 0.12, 1.1],
];
const TROCA = 1.5; // s: quanto demora a passagem de uma estação para outra
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const SHADOW_HALF = 10, SHADOW_ILHA = 36, SHADOW_MAP = 1024, SUN_DIST = 24;
const CLOUDS = 8, PUFFS = 4, ARCO = 2.1, CLOUD_D = 42; // nuvens num arco (rad) à frente da câmera, a tantos metros dela

export function createSky(ctx) {
  const { scene, renderer, state } = ctx;
  if (renderer) renderer.shadowMap.enabled = true;

  const sky = new THREE.Color();
  scene.background = sky;
  const NEVOA = [25, 46]; // o que está perto fica nítido; o resto some no horizonte
  scene.fog = new THREE.Fog(0xffffff, ...NEVOA);

  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  const cam = sun.shadow.camera;
  cam.left = cam.bottom = -SHADOW_HALF;
  cam.right = cam.top = SHADOW_HALF;
  cam.near = 1;
  cam.far = SUN_DIST * 2;
  cam.updateProjectionMatrix();
  scene.add(hemi, sun, sun.target);

  // Nuvens: um só InstancedMesh. Acompanham a câmera e só aparecem no horizonte.
  const clouds = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 7, 5),
    curve(new THREE.MeshLambertMaterial({ color: '#ffffff', fog: false, emissive: '#ffffff', emissiveIntensity: 0.15 })),
    CLOUDS * PUFFS,
  );
  clouds.frustumCulled = false;
  scene.add(clouds);
  const m = new THREE.Matrix4(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), spot = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  let drift = 0;
  /** Cada nuvem tem um lugar fixo em volta da ilha; a que sai de um lado da vista reaparece do outro. */
  function moveClouds(dt, nuvens) {
    drift += dt * 0.35 / CLOUD_D;
    const { position: at } = ctx.camera, giro = ctx.cam?.yaw ?? 0;
    clouds.visible = !(ctx.cam?.emEdicao > 0.3 || ctx.editor?.ativo); // vista do alto: ficariam na frente da ilha
    if (!clouds.visible) return;
    for (let c = 0, i = 0; c < CLOUDS; c++) {
      const lugar = (c + hash(c, 1, 5) * 0.7) * ARCO / CLOUDS - drift * (0.7 + hash(c, 2, 5) * 0.6) - giro;
      const a = giro + (((lugar + ARCO / 2) % ARCO) + ARCO) % ARCO - ARCO / 2, sin = Math.sin(a), cos = Math.cos(a);
      const y = 2.2 + hash(c, 3, 5) * 2, far = CLOUD_D + hash(c, 4, 5) * 4, size = (0.8 + hash(c, 5, 5) * 0.6) * (1 + 0.35 * nuvens);
      const x = -sin * far, z = -cos * far;
      for (let p = 0; p < PUFFS; p++, i++) {
        const r = size * (p === 1 ? 1.25 : 0.75 + hash(c, p, 6) * 0.3), lado = (p - 1.4) * size * 1.25, fundo = (hash(c, p, 8) - 0.5) * 0.8;
        quat.setFromAxisAngle(Y, a);
        m.compose(spot.set(x + cos * lado + sin * fundo, y + (p === 1 ? 0.3 : 0), z - sin * lado + cos * fundo), quat, scl.set(r * 1.35, r * 0.75, r));
        clouds.setMatrixAt(i, m);
      }
    }
    clouds.instanceMatrix.needsUpdate = true;
    clouds.position.set(at.x, 0, at.z);
  }

  // ---------- estação e tempo ----------
  const pesos = [0, 0, 0, 0], uT = tempoUniforms;
  pesos[ctx.tempo?.estacao ?? 0] = 1;
  const media = (f) => pesos.reduce((t, w, i) => t + w * f(ESTACAO[i]), 0);
  const pinta = (cor, qual) => cor.setRGB(cor.r * media((e) => e[qual][0]), cor.g * media((e) => e[qual][1]), cor.b * media((e) => e[qual][2]));
  const luma = (c) => 0.25 * c.r + 0.6 * c.g + 0.15 * c.b;
  const cinza = new THREE.Color();
  /** Puxa a cor para o cinza dela mesma. */
  const apaga = (cor, k, azul = 1.04) => { const l = luma(cor); return cor.lerp(cinza.setRGB(l * 0.95, l, l * azul), k); };
  let molhado = 0;
  function estacoes(dt) {
    const alvo = ctx.tempo?.estacao ?? 0, passo = dt / TROCA;
    let soma = 0;
    pesos.forEach((w, i) => { pesos[i] = i === alvo ? w : Math.max(0, w - passo); if (i !== alvo) soma += pesos[i]; });
    pesos[alvo] = 1 - soma;
    uT.uEstacao.value.fromArray(pesos);
    uT.uRelva.value.set(...RELVA[0].map((_, i) => pesos.reduce((t, w, e) => t + w * RELVA[e][i], 0)));
    uT.uNeve.value = pesos[3];
    const chuva = (ctx.tempo?.cai ?? 0) * (1 - pesos[3]);
    uT.uCai.value = chuva < 0.01 ? 0 : chuva;
    molhado = dt > 0 ? molhado + (chuva - molhado) * (1 - Math.exp(-dt / (chuva > molhado ? 1.5 : 6))) : chuva; // molha depressa, seca devagar
    uT.uMolhado.value = molhado < 0.01 ? 0 : molhado;
  }

  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  let night = 0, sent = -1, branco = 0;

  function update(dt) {
    estacoes(dt);
    const nuvens = ctx.tempo?.nuvens ?? 0, neve = pesos[3];
    const h = ((state.minutes / 60) % 24 + 24) % 24;
    let i = 0;
    while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = smooth(a.h, b.h, h);
    sky.lerpColors(a.sky, b.sky, t);
    hemi.color.lerpColors(a.up, b.up, t);
    hemi.groundColor.lerpColors(a.down, b.down, t);
    hemi.intensity = a.amb + (b.amb - a.amb) * t;
    sun.color.lerpColors(a.sun, b.sun, t);
    sun.intensity = a.pow + (b.pow - a.pow) * t;
    // estação
    pinta(sky, 'sky');
    pinta(hemi.color, 'up');
    pinta(hemi.groundColor, 'down');
    pinta(sun.color, 'sun');
    hemi.intensity *= media((e) => e.amb);
    sun.intensity *= media((e) => e.pow);
    // luzes acesas das 18h às 6h, com transição curta
    night = h < 12 ? 1 - smooth(5.8, 6.3, h) : smooth(17.7, 18.2, h);
    // noite de neve: o branco devolveria azul demais
    apaga(hemi.color, 0.32 * neve * night, 1.12);
    apaga(sun.color, 0.4 * neve * night, 1.1);
    hemi.intensity *= 1 - 0.2 * neve * night;
    // nublado: céu claro e leitoso, sol fraco, sombras quase sumidas. Continua acolhedor, nunca escuro.
    apaga(sky, 0.72 * nuvens, 1.1).multiplyScalar(1 - 0.16 * nuvens * (1 - neve));
    apaga(hemi.color, 0.5 * nuvens);
    apaga(sun.color, 0.6 * nuvens);
    sun.intensity *= 1 - 0.66 * nuvens;
    sun.shadow.intensity = 1 - 0.45 * nuvens;
    hemi.intensity *= 1 + 0.16 * nuvens;
    scene.fog.color.copy(sky);
    uT.uCeu.value.copy(sky);
    clouds.material.color.setScalar(1 - 0.14 * nuvens * (1 - neve));
    const alto = ctx.editor?.ativo; // na vista da ilha inteira, sem névoa
    scene.fog.near = alto ? 400 : NEVOA[0] - 4 * nuvens;
    scene.fog.far = alto ? 500 : NEVOA[1];

    if (Math.abs(night - sent) > 0.004 || (night !== sent && (night === 0 || night === 1)) || (night > 0 && Math.abs(neve - branco) > 0.02)) {
      sent = night;
      branco = neve;
      ctx.props?.setNight(night);
      // na neve o halo clareia demais: mais fraco e mais alaranjado
      const cor = ctx.props?.lightColor;
      cor?.setRGB(cor.r * (1 - 0.32 * neve), cor.g * (1 - 0.45 * neve), cor.b * (1 - 0.75 * neve));
    }

    // Sol de leste a oeste, sempre um pouco ao sul (frentes iluminadas); à noite a lua faz a volta.
    const ang = (h - 6) / 12 * Math.PI;
    dir.set(Math.cos(ang) * 0.75, 0.75 + 0.35 * Math.abs(Math.sin(ang)), 0.5).normalize();
    right.crossVectors(Y, dir).normalize();
    up.crossVectors(dir, right);
    // Na vista de edição a sombra cobre a ilha toda; senão, 20 m em volta do jogador, um pouco à frente da câmera.
    const half = alto ? SHADOW_ILHA : SHADOW_HALF;
    if (cam.right !== half) {
      cam.left = cam.bottom = -half;
      cam.right = cam.top = half;
      cam.far = SUN_DIST * 2 * (alto ? 2.6 : 1);
      cam.updateProjectionMatrix();
    }
    const texel = half * 2 / SHADOW_MAP, longe = SUN_DIST * (alto ? 2.6 : 1);
    // O centro da sombra anda em passos de 1 texel, para a borda não tremer.
    const p = alto ? null : ctx.player?.pos, giro = ctx.cam?.yaw ?? 0;
    const px = p ? p.x - 2 * Math.sin(giro) : 0, py = p ? p.y : 0.5, pz = p ? p.z - 2 * Math.cos(giro) : 0;
    const u = Math.round((px * right.x + py * right.y + pz * right.z) / texel) * texel;
    const v = Math.round((px * up.x + py * up.y + pz * up.z) / texel) * texel;
    const w = px * dir.x + py * dir.y + pz * dir.z;
    sun.target.position.set(0, 0, 0).addScaledVector(right, u).addScaledVector(up, v).addScaledVector(dir, w);
    sun.position.copy(sun.target.position).addScaledVector(dir, longe);

    moveClouds(dt, nuvens);
  }
  update(0);

  return { update, get night() { return night; } };
}
