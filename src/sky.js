// Ciclo do dia: cor do céu e da névoa, luz ambiente, sol/lua com sombra e nuvens no horizonte.
import * as THREE from 'three';
import { hash } from './core.js';
import { curve } from './material.js';

const color = (hex) => new THREE.Color(hex);
const key = (h, sky, up, down, amb, sun, pow) => ({ h, sky: color(sky), up: color(up), down: color(down), amb, sun: color(sun), pow });

// hora, céu/névoa, ambiente de cima, ambiente de baixo, força, sol (ou lua), força
const NIGHT = ['#27335f', '#93a6ff', '#4a568c', 1.55, '#b4c4ff', 0.8];
const DAY = ['#a9e0f5', '#f2faff', '#b4c98f', 1.75, '#fff0d2', 2.3];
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
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const SHADOW_HALF = 10, SHADOW_MAP = 1024, SUN_DIST = 24;
const CLOUDS = 8, PUFFS = 4, SPAN = 96, CLOUD_Z = 42;

export function createSky(ctx) {
  const { scene, renderer, state } = ctx;
  if (renderer) renderer.shadowMap.enabled = true;

  const sky = new THREE.Color();
  scene.background = sky;
  scene.fog = new THREE.Fog(0xffffff, 25, 46); // o que está perto fica nítido; o resto some no horizonte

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
  const m = new THREE.Matrix4();
  let drift = 0;
  function moveClouds(dt) {
    drift += dt * 0.35;
    for (let c = 0, i = 0; c < CLOUDS; c++) {
      const start = (c + hash(c, 1, 5) * 0.7) * SPAN / CLOUDS;
      const x = (start + drift * (0.7 + hash(c, 2, 5) * 0.6)) % SPAN - SPAN / 2;
      const y = 2.2 + hash(c, 3, 5) * 2, z = -hash(c, 4, 5) * 4, size = 0.8 + hash(c, 5, 5) * 0.6;
      for (let p = 0; p < PUFFS; p++, i++) {
        const r = size * (p === 1 ? 1.25 : 0.75 + hash(c, p, 6) * 0.3);
        m.makeScale(r * 1.35, r * 0.75, r);
        m.setPosition(x + (p - 1.4) * size * 1.25, y + (p === 1 ? 0.3 : 0), z + (hash(c, p, 8) - 0.5) * 0.8);
        clouds.setMatrixAt(i, m);
      }
    }
    clouds.instanceMatrix.needsUpdate = true;
    const at = ctx.camera.position;
    clouds.position.set(at.x, 0, at.z - CLOUD_Z);
  }

  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const texel = SHADOW_HALF * 2 / SHADOW_MAP;
  let night = 0, sent = -1;

  function update(dt) {
    const h = ((state.minutes / 60) % 24 + 24) % 24;
    let i = 0;
    while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = smooth(a.h, b.h, h);
    sky.lerpColors(a.sky, b.sky, t);
    scene.fog.color.copy(sky);
    hemi.color.lerpColors(a.up, b.up, t);
    hemi.groundColor.lerpColors(a.down, b.down, t);
    hemi.intensity = a.amb + (b.amb - a.amb) * t;
    sun.color.lerpColors(a.sun, b.sun, t);
    sun.intensity = a.pow + (b.pow - a.pow) * t;

    // luzes acesas das 18h às 6h, com transição curta
    night = h < 12 ? 1 - smooth(5.8, 6.3, h) : smooth(17.7, 18.2, h);
    if (Math.abs(night - sent) > 0.004 || (night !== sent && (night === 0 || night === 1))) {
      sent = night;
      ctx.props?.setNight(night);
    }

    // Sol de leste a oeste, sempre um pouco ao sul (frentes iluminadas); à noite a lua faz a volta.
    const ang = (h - 6) / 12 * Math.PI;
    dir.set(Math.cos(ang) * 0.75, 0.75 + 0.35 * Math.abs(Math.sin(ang)), 0.5).normalize();
    right.crossVectors(Y, dir).normalize();
    up.crossVectors(dir, right);
    // O centro da sombra anda em passos de 1 texel, para a borda não tremer.
    const p = ctx.player?.pos;
    const px = p ? p.x : 0, py = p ? p.y : 0.5, pz = (p ? p.z : 0) - 2;
    const u = Math.round((px * right.x + py * right.y + pz * right.z) / texel) * texel;
    const v = Math.round((px * up.x + py * up.y + pz * up.z) / texel) * texel;
    const w = px * dir.x + py * dir.y + pz * dir.z;
    sun.target.position.set(0, 0, 0).addScaledVector(right, u).addScaledVector(up, v).addScaledVector(dir, w);
    sun.position.copy(sun.target.position).addScaledVector(dir, SUN_DIST);

    moveClouds(dt);
  }
  update(0);

  return { update, get night() { return night; } };
}
