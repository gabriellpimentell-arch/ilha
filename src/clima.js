// O que cai do céu e o que voa no ar: chuva com respingo no chão, neve, pétalas da primavera e folhas do outono.
// Um desenho só: retângulos instanciados que o shader espalha numa caixa em volta do ponto olhado, sem conta por quadro na CPU.
// Cada um acha o chão pelo mapa do terreno e termina nele. Fica na cena de fora: em sala e no deserto não cai nada.
import * as THREE from 'three';
import { N, LEVEL_H, WATER_Y, cellX, cellZ } from './core.js';
import { footprint, yawOf } from './data/buildings.js';
import { curveUniform, focusUniform, tempoUniforms } from './material.js';

const LADO = 27;  // m: lado da caixa
const CAI = 1000; // gotas ou flocos na melhor qualidade
const VOA = 110;  // pétalas ou folhas

const VERT = `
attribute vec4 semente; // x e z na caixa, fase, sorteio
uniform float uTempo;
uniform float uCurve;
uniform float uFocus;
uniform vec2 uMeio;
uniform float uCaindo;   // 0..1: quanto cai
uniform float uFloco;    // 1 = neve, 0 = chuva
uniform vec4 uEstacao;
uniform sampler2D uMapa;
varying vec2 vUv;
varying vec4 vCor;
flat varying int vTipo;  // 0 gota, 1 respingo, 2 floco, 3 pétala, 4 folha
float sorte(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
/** Altura do chão (ou da água) embaixo do ponto. */
float chao(vec2 p) {
  ivec2 c = ivec2(floor(p + ${(N / 2).toFixed(1)}));
  if (c.x < 0 || c.y < 0 || c.x >= ${N} || c.y >= ${N}) return ${WATER_Y.toFixed(2)};
  float h = floor(texelFetch(uMapa, c, 0).g * 255.0 + 0.5);
  h = h >= 10.0 ? h - 10.0 : h;
  return h > 0.0 ? h * ${LEVEL_H.toFixed(2)} : ${WATER_Y.toFixed(2)};
}
/** Lugar fixo no mundo que se repete a cada caixa: ao andar, ninguém é arrastado junto. */
vec2 lugar(vec2 s) { return uMeio + (fract(s - uMeio / ${LADO.toFixed(1)} + 0.5) - 0.5) * ${LADO.toFixed(1)}; }
void main() {
  vUv = position.xy;
  vec3 p, e = vec3(0.0); // p = centro no mundo; e = canto, a partir dele
  vec3 direita = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), cima = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float voa = uEstacao.x + uEstacao.z;
  if (gl_InstanceID < ${VOA}) {
    bool folha = uEstacao.z > uEstacao.x;
    vTipo = folha ? 4 : 3;
    float t = uTempo / (7.5 + 4.0 * semente.w) + semente.z, a = fract(t), n = floor(t), q = min(1.0, a / 0.82);
    vec2 xz = lugar(semente.xy + vec2(sorte(vec2(n, semente.w)), sorte(vec2(semente.w, n))));
    float y = chao(xz), solto = 1.0 - q, w = uTempo * (0.9 + semente.w) + semente.z * 40.0;
    p = vec3(xz.x + 1.6 * q + 0.45 * sin(w) * min(1.0, solto * 5.0), y + 0.05 + 4.6 * solto, xz.y + 0.7 * q + 0.3 * cos(w * 0.8) * min(1.0, solto * 5.0));
    p.y = max(p.y, chao(p.xz) + 0.05);
    // rodopia e pousa deitada
    float g = w * 1.2, i = 1.1 * sin(w * 1.4) * min(1.0, solto * 6.0);
    vec3 u = vec3(cos(g), 0.0, sin(g)), v = normalize(vec3(-sin(g) * cos(i), sin(i), cos(g) * cos(i)));
    float tam = (folha ? 0.17 : 0.13) * (0.8 + 0.5 * semente.w) * smoothstep(0.0, 0.06, a) * (1.0 - smoothstep(0.93, 1.0, a)) * voa;
    e = (u * vUv.x + v * vUv.y) * tam;
    float s = fract(semente.w * 7.7);
    vCor.rgb = folha ? (s < 0.35 ? vec3(0.86, 0.33, 0.06) : s < 0.65 ? vec3(0.92, 0.55, 0.10) : s < 0.85 ? vec3(0.66, 0.13, 0.07) : vec3(0.86, 0.72, 0.16))
      : mix(vec3(0.98, 0.50, 0.63), vec3(1.0, 0.86, 0.90), s);
    vCor.a = 1.0;
  } else if (uFloco > 0.5) {
    vTipo = 2;
    float t = uTempo / (7.0 + 4.0 * semente.w) + semente.z, a = fract(t), n = floor(t), q = min(1.0, a / 0.94);
    vec2 xz = lugar(semente.xy + vec2(sorte(vec2(n, semente.w)), sorte(vec2(semente.w, n))));
    float w = uTempo * (0.5 + 0.5 * semente.w) + semente.z * 40.0;
    p = vec3(xz.x + 0.4 * sin(w), chao(xz) + 0.04 + 7.5 * (1.0 - q), xz.y + 0.3 * cos(w * 0.9));
    e = (direita * vUv.x + cima * vUv.y) * (0.07 + 0.07 * fract(semente.w * 5.3));
    vCor = vec4(vec3(1.0), 0.92 * smoothstep(0.0, 0.05, a) * (1.0 - smoothstep(0.94, 1.0, a)));
  } else {
    float t = uTempo / (1.05 + 0.3 * semente.w) + semente.z, a = fract(t), n = floor(t);
    vec2 xz = lugar(semente.xy + vec2(sorte(vec2(n, semente.w)), sorte(vec2(semente.w, n))));
    float y = chao(xz);
    if (a < 0.72) { // a gota desce um pouco inclinada
      vTipo = 0;
      vec3 queda = normalize(vec3(0.10, -1.0, 0.03));
      p = vec3(xz.x, y, xz.y) - queda * 9.0 * (1.0 - a / 0.72);
      vec3 olho = normalize(cameraPosition - p);
      e = -queda * (vUv.y + 0.5) * (0.4 + 0.25 * semente.w) + normalize(cross(queda, olho)) * vUv.x * 0.034;
      vCor = vec4(0.90, 0.96, 1.0, 0.8);
    } else { // bate no chão: um anelzinho que se abre
      vTipo = 1;
      float b = (a - 0.72) / 0.28;
      p = vec3(xz.x, y + 0.035, xz.y);
      e = vec3(vUv.x, 0.0, vUv.y) * (0.05 + 0.2 * sqrt(b));
      vCor = vec4(0.93, 0.98, 1.0, 0.75 * (1.0 - b));
    }
  }
  if (gl_InstanceID >= ${VOA}) vCor.a *= uCaindo;
  vec4 mvPosition = viewMatrix * vec4(p + e, 1.0);
  vCor.a *= smoothstep(2.0, 4.5, -mvPosition.z); // colado na câmera, some
  { float d = max(0.0, -mvPosition.z - uFocus); mvPosition.y -= uCurve * d * d; }
  gl_Position = projectionMatrix * mvPosition;
}`;

const FRAG = `
uniform vec3 uLuz;
varying vec2 vUv;
varying vec4 vCor;
flat varying int vTipo;
void main() {
  float a = 1.0, r = length(vUv) * 2.0;
  vec3 c = vCor.rgb;
  if (vTipo == 0) a = (1.0 - abs(vUv.x) * 2.0) * smoothstep(0.5, -0.4, vUv.y);
  else if (vTipo == 1) a = smoothstep(0.55, 0.78, r) * (1.0 - smoothstep(0.8, 1.0, r));
  else if (vTipo == 2) a = 1.0 - smoothstep(0.45, 1.0, r);
  else if (vTipo == 3) { // pétala: gota com um dentinho na ponta
    float l = 0.36 * sqrt(max(0.0, 1.0 - pow(abs(vUv.y * 2.0 - 0.12), 2.4))) * (0.72 + 0.5 * vUv.y);
    a = (1.0 - smoothstep(l - 0.05, l, abs(vUv.x))) * smoothstep(0.0, 0.05, abs(vUv.x) + 0.5 - vUv.y - 0.04);
    c *= 0.86 + 0.28 * (vUv.y + 0.5);
  } else { // folha de ponta fina, com a nervura
    float l = 0.27 * (1.0 - pow(abs(vUv.y * 2.0), 1.7));
    a = 1.0 - smoothstep(l - 0.03, l, abs(vUv.x));
    c *= (vUv.x > 0.0 ? 1.08 : 0.88) * (1.0 - 0.3 * (1.0 - smoothstep(0.01, 0.035, abs(vUv.x))));
  }
  gl_FragColor = vec4(c * uLuz, a * vCor.a);
  if (gl_FragColor.a < 0.02) discard;
  #include <colorspace_fragment>
}`;

/**
 * História: a fumacinha da chaleira do prefeito, que sai do telhado quebrado e passa das árvores; some quando a prefeitura fica pronta.
 * Um desenho só, com todo o movimento no shader. Sem névoa: ela é o guia de quem acorda na praia.
 * De noite, a vela dele alumia a porta: um clarão morno no chão, também um desenho só.
 */
const TUFOS = 26, ALTURA = 11; // m
function createFumaca(ctx) {
  const semente = new Float32Array(TUFOS * 2);
  for (let i = 0; i < TUFOS; i++) { semente[i * 2] = i / TUFOS; semente[i * 2 + 1] = Math.random(); }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute('semente', new THREE.InstancedBufferAttribute(semente, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.instanceCount = TUFOS;
  const uniforms = { uTempo: { value: 0 }, uPe: { value: new THREE.Vector3() }, uLuz: { value: new THREE.Color(1, 1, 1) }, uCurve: curveUniform, uFocus: focusUniform };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 semente; uniform float uTempo, uCurve, uFocus; uniform vec3 uPe; varying vec2 vUv; varying float vA; varying float vS;
void main() {
  vUv = position.xy * 2.0; vS = semente.y;
  float a = fract(semente.x + uTempo / 11.0), w = uTempo * 0.5 + semente.y * 6.28;
  vec3 p = uPe + vec3(a * a * 2.6 + 0.35 * a * sin(w + a * 5.0), a * ${ALTURA.toFixed(1)}, 0.3 * a * cos(w * 0.8 + a * 4.0));
  float g = semente.y * 6.28 + uTempo * 0.15, tam = mix(0.35, 1.9, sqrt(a)) * (0.8 + 0.4 * semente.y);
  vec2 q = mat2(cos(g), sin(g), -sin(g), cos(g)) * position.xy * tam;
  vA = smoothstep(0.0, 0.05, a) * pow(1.0 - a, 0.8);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xy += q;
  { float d = max(0.0, -mv.z - uFocus); mv.y -= uCurve * d * d; }
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform vec3 uLuz; varying vec2 vUv; varying float vA; varying float vS;
void main() {
  float r = length(vUv + 0.12 * vec2(sin(vUv.y * 5.0 + vS * 9.0), cos(vUv.x * 5.0 + vS * 7.0)));
  float a = (1.0 - smoothstep(0.35, 0.92, r)) * vA * 0.72;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.80, 0.80, 0.84), vec3(1.0, 0.99, 0.96), 0.5 + 0.5 * vUv.y) * uLuz, a);
  #include <colorspace_fragment>
}`,
  }));
  mesh.name = 'fumaca';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  ctx.scene.add(mesh);
  const forca = { value: 0 };
  const vela = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uForca: forca, uCurve: curveUniform, uFocus: focusUniform }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: `uniform float uCurve, uFocus; varying vec2 vP;
void main() { vP = position.xz * 2.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(0.0, -mv.z - uFocus); mv.y -= uCurve * d * d; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uForca; varying vec2 vP;
void main() { float a = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * a * a * (3.0 - 2.0 * a) * uForca, 1.0); }`,
  }));
  vela.name = 'vela';
  vela.scale.set(4.6, 1, 4.2);
  vela.renderOrder = 3;
  vela.frustumCulled = false;
  ctx.scene.add(vela);
  return (dt) => {
    const o = ctx.world.building('townhall')?.obj;
    mesh.visible = !!o?.obra && !(ctx.cam?.emEdicao > 0.3);
    vela.visible = mesh.visible && (ctx.sky?.night ?? 0) > 0.02;
    if (!mesh.visible) return;
    const { w, d } = footprint(o), yaw = yawOf(o), x = 1.9, z = -0.5; // o buraco do telhado, medido da frente
    uniforms.uPe.value.set(cellX(o.cx) + (w - 1) / 2 + x * Math.cos(yaw) + z * Math.sin(yaw), ctx.world.topY(o.cx, o.cz) + 2.4, cellZ(o.cz) + (d - 1) / 2 - x * Math.sin(yaw) + z * Math.cos(yaw));
    uniforms.uTempo.value += dt;
    const noite = ctx.sky?.night ?? 0;
    uniforms.uLuz.value.setRGB(1 - 0.5 * noite, 1 - 0.42 * noite, 1 - 0.2 * noite);
    if (!vela.visible) return;
    const t = uniforms.uTempo.value, frente = d / 2 + 0.1; // logo depois do último degrau
    vela.position.set(cellX(o.cx) + (w - 1) / 2 + frente * Math.sin(yaw), ctx.world.topY(o.cx, o.cz) + 0.34, cellZ(o.cz) + (d - 1) / 2 + frente * Math.cos(yaw));
    forca.value = noite * (0.62 + 0.05 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 11.9 + 1.7)); // a chama treme de leve
  };
}

export function createClima(ctx) {
  const fumaca = ctx.historia?.ativa ? createFumaca(ctx) : null;
  const total = VOA + CAI, semente = new Float32Array(total * 4);
  for (let i = 0; i < semente.length; i++) semente[i] = Math.random();
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute('semente', new THREE.InstancedBufferAttribute(semente, 4));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.instanceCount = 0;
  const uniforms = {
    uTempo: { value: 0 }, uMeio: { value: new THREE.Vector2() }, uCaindo: { value: 0 }, uFloco: { value: 0 }, uLuz: { value: new THREE.Color(1, 1, 1) },
    uMapa: { value: ctx.terrain.mapa }, uCurve: curveUniform, uFocus: focusUniform, uEstacao: tempoUniforms.uEstacao,
  };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  mesh.name = 'clima';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4; // depois do chão (2) e do mar (3)
  mesh.visible = false;
  ctx.scene.add(mesh);
  const frente = new THREE.Vector3();
  let floco = 0;

  return {
    mesh,
    update(dt) {
      fumaca?.(dt);
      const { tempo, camera } = ctx, [primavera, , outono] = tempoUniforms.uEstacao.value.toArray();
      const q = ctx.grass?.quality ?? 1, voa = primavera + outono > 0.02;
      // a troca entre chuva e neve espera o que cai rarear
      if (tempo.cai < 0.05 || tempoUniforms.uNeve.value > 0.5 !== floco > 0.5) floco = tempo.neve ? 1 : 0;
      const cai = tempo.cai > 0.01 ? Math.round(CAI * (0.35 + 0.65 * q) * (0.4 + 0.6 * tempo.cai)) : 0;
      mesh.visible = (voa || cai > 0) && !(ctx.cam?.emEdicao > 0.3 || ctx.editor?.ativo);
      if (!mesh.visible) return;
      geo.instanceCount = cai ? VOA + cai : VOA;
      uniforms.uTempo.value += dt;
      uniforms.uCaindo.value = tempo.cai;
      uniforms.uFloco.value = floco;
      const noite = ctx.sky?.night ?? 0;
      uniforms.uLuz.value.setRGB(1 - 0.5 * noite, 1 - 0.42 * noite, 1 - 0.2 * noite);
      // centro da caixa: o ponto olhado, um pouco à frente
      camera.getWorldDirection(frente);
      const longe = focusUniform.value + 2, plano = Math.hypot(frente.x, frente.z) || 1;
      uniforms.uMeio.value.set(camera.position.x + frente.x * (longe + 3 / plano), camera.position.z + frente.z * (longe + 3 / plano));
    },
  };
}
