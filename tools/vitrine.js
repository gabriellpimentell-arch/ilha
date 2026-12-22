// Vitrine de modelos para conferir de perto (só para desenvolvimento).
// Monta: node tools/vitrine.mjs  →  dist/vitrine.html?m=player,coelho&az=20&el=10&d=2.2&y=0.6
import * as THREE from 'three';
import { loadAssets } from '../src/assets.js';
import { curveUniform } from '../src/material.js';
import { createOutfit } from '../src/outfit.js';
import { createFace } from '../src/face.js';

const q = new URLSearchParams(location.search);
const names = (q.get('m') || 'player,coelho,raposa').split(',');
const az = +(q.get('az') ?? 20) * Math.PI / 180, el = +(q.get('el') ?? 12) * Math.PI / 180;
const dist = +(q.get('d') ?? 3), ty = +(q.get('y') ?? 0.6), gap = +(q.get('gap') ?? 1.1);
curveUniform.value = 0;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.style.margin = 0;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfe6ee');
scene.add(new THREE.HemisphereLight('#fff7e8', '#8fb07a', 1.6));
const sun = new THREE.DirectionalLight('#fff3dc', 2.2);
sun.position.set(3, 6, 5);
sun.castShadow = true;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: '#8fcf5f' }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 100);

const assets = await loadAssets();
window.__assets = assets;
window.__THREE = THREE;
window.__scene = scene;
window.__models = [];
const x0 = -(names.length - 1) * gap / 2;
names.forEach((n, i) => {
  const g = assets.make(n);
  g.position.x = x0 + i * gap;
  // ?look=hair,hairColor,top,topColor,bottom,bottomColor  ?face=olhos,boca,bochechas
  const outfit = createOutfit(g);
  const lk = (q.get('look') || '').split(',');
  if (outfit) g.userData.outfit = outfit, outfit.apply(lk.length === 6 ? { hair: lk[0], hairColor: '#' + lk[1], top: lk[2], topColor: '#' + lk[3], bottom: lk[4], bottomColor: '#' + lk[5] } : null);
  const parts = g.userData.parts;
  if (parts.face) { g.userData.face = createFace(parts.face, n); g.userData.face.set(...(q.get('face') || 'aberto,sorriso,normal').split(',')); }
  scene.add(g);
  window.__models.push(g);
});
const t = new THREE.Vector3(0, ty, 0);
cam.position.set(t.x + Math.sin(az) * Math.cos(el) * dist, t.y + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
cam.lookAt(t);
window.__render = () => renderer.render(scene, cam);
window.__look = (i, look) => { window.__models[i].userData.outfit.apply(look); window.__render(); };
window.__face = (i, ...f) => { window.__models[i].userData.face.set(...f); window.__render(); };
window.__render();
window.__pronto = true;
