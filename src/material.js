// Material único do jogo, o efeito de "mundo curvo" (só visual, não muda a posição real) e as estações do lado de fora.
import * as THREE from 'three';

export const curveUniform = { value: 0.012 };  // 0 = plano (usado dentro de casa)
export const focusUniform = { value: 9 };      // distância da câmera onde a curva começa

/** Aplica a curvatura a qualquer material padrão do Three. */
export function curve(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCurve = curveUniform;
    sh.uniforms.uFocus = focusUniform;
    sh.vertexShader = 'uniform float uCurve;\nuniform float uFocus;\n' + sh.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      { float d = max(0.0, -mvPosition.z - uFocus);
        mvPosition.y -= uCurve * d * d;
        gl_Position = projectionMatrix * mvPosition; }`,
    );
  };
  mat.customProgramCacheKey = () => 'curva';
  return mat;
}

// Personagens, móveis, itens e salas usam este: nunca muda com a estação.
export const toon = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));

// ---------- estações e tempo (só do lado de fora) ----------
/**
 * O que os shaders do lado de fora leem. Quem escreve é sky.js, a cada quadro, sempre aos poucos.
 * uEstacao = peso de cada estação (primavera, verão, outono, inverno; a soma é 1); uRelva = troca de cor do gramado;
 * uNeve = quanto a neve cobre; uMolhado = chão molhado; uCai = chuva caindo (não a neve); uCeu = cor do céu, para as poças.
 */
export const tempoUniforms = {
  uEstacao: { value: new THREE.Vector4(1, 0, 0, 0) }, uRelva: { value: new THREE.Matrix3() },
  uNeve: { value: 0 }, uMolhado: { value: 0 }, uCai: { value: 0 }, uCeu: { value: new THREE.Color('#a9e0f5') },
};

/**
 * Faz um material do lado de fora obedecer às estações: neve no que está virado para cima e, com `folha`, copa que muda de cor.
 * Chame logo depois de criar o material (antes de outros remendos de shader). `folha`: 0 = nenhum verde muda;
 * 1 = árvore e arbusto (laranja no outono); 0.15 = pinheiro, coqueiro e flor (quase não mudam).
 * Só mexe nos verdes: tronco, pétala e fruta ficam como são. `neve` = quanto a neve pega nele (flor: pouco, para a cor aparecer).
 */
export function estacoes(mat, { folha = 0, neve = 1 } = {}) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    base(sh, r);
    Object.assign(sh.uniforms, tempoUniforms, { uFolha: { value: folha }, uPega: { value: neve } });
    sh.vertexShader = `uniform vec4 uEstacao;\nuniform float uNeve;\nuniform float uFolha;\nattribute float aCoberto;\nvarying float vNeve;\nvarying vec2 vOnde;\n${
      sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      { vec3 cima = objectNormal;
        vec4 onde = vec4(transformed, 1.0);
        float planta = 0.0;
        #ifdef USE_INSTANCING
          cima = mat3(instanceMatrix) * cima;
          onde = instanceMatrix * onde;
          planta = fract(sin(dot(floor(instanceMatrix[3].xz * 2.0), vec2(12.9898, 78.233))) * 43758.5453);
        #endif
        vOnde = (modelMatrix * onde).xz + 0.7 * onde.y;
        // debaixo de telhado e toldo não neva (aCoberto: ver aoCeu)
        vNeve = uNeve > 0.0 && aCoberto < 0.5 ? normalize(mat3(modelMatrix) * cima).y : -1.0;
        if (uFolha > 0.0) {
          vec3 c = vColor.rgb;
          vNeve += 0.6 * min(0.0, c.g - 0.36); // a neve para na ponta clara dos galhos; o fundo da copa continua verde
          float verde = smoothstep(0.08, 0.3, 1.0 - max(c.r, c.b) / max(c.g, 0.001)), tom = fract(planta * 7.3 + 0.35 * sin(position.x * 9.0 + position.y * 7.0) * sin(position.z * 11.0));
          // cada árvore tem a sua cor de outono, e cada galho puxa um pouco para outra
          float qual = clamp(planta + 0.22 * (tom - 0.5), 0.0, 1.0);
          vec3 seco = mix(mix(vec3(1.72, 0.86, 0.10), vec3(1.72, 0.50, 0.06), smoothstep(0.15, 0.45, qual)), vec3(1.38, 0.23, 0.09), smoothstep(0.62, 0.85, qual));
          vec3 folhagem = c * (uEstacao.x * vec3(1.12, 1.06, 0.92) + uEstacao.y * vec3(0.92, 0.95, 0.74) + uEstacao.z + uEstacao.w * vec3(0.95, 0.88, 1.15));
          folhagem = mix(folhagem, seco * c.g, uEstacao.z * uFolha);
          vColor.rgb = mix(c, folhagem, verde);
        } }`)}`;
    sh.fragmentShader = `uniform float uNeve;\nuniform float uPega;\nvarying float vNeve;\nvarying vec2 vOnde;\n${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (uNeve > 0.0) {
        // beirada recortada, com um azulado antes do branco
        float r = sin(vOnde.x * 6.3 + 1.7 * sin(vOnde.y * 4.1)) * sin(vOnde.y * 7.1 + 1.3 * sin(vOnde.x * 3.3)) + 0.5 * sin(vOnde.x * 17.0) * sin(vOnde.y * 15.0);
        float s = vNeve + 0.13 * r - 1.0 + 0.62 * uNeve * (0.35 + 0.65 * uPega);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.52, 0.65, 0.84), vec3(0.88, 0.92, 0.97), smoothstep(0.03, 0.26, s)), smoothstep(-0.02, 0.1, s) * 0.95);
      }`)}`;
  };
  mat.customProgramCacheKey = () => `${key}-estacao`;
  return mat;
}

/**
 * Marca na geometria (atributo aCoberto) o que está debaixo de outra parte dela mesma: varanda, mercadoria sob o toldo,
 * chão de dentro. A neve não cai ali. Um mapa de alturas visto de cima, em casas de `passo` m, resolve.
 */
export function aoCeu(geo, passo = 0.09) {
  const p = geo.attributes.position, idx = geo.index?.array, n = idx ? idx.length : p.count;
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox, w = Math.ceil((max.x - min.x) / passo) + 1, d = Math.ceil((max.z - min.z) / passo) + 1;
  const alto = new Float32Array(w * d).fill(-Infinity), at = (i) => (idx ? idx[i] : i);
  const sobe = (x, y, z) => { const k = Math.round((z - min.z) / passo) * w + Math.round((x - min.x) / passo); if (y > alto[k]) alto[k] = y; };
  for (let i = 0; i < n; i += 3) {
    const a = at(i), b = at(i + 1), c = at(i + 2), ax = p.getX(a), ay = p.getY(a), az = p.getZ(a);
    const ux = p.getX(b) - ax, uy = p.getY(b) - ay, uz = p.getZ(b) - az, vx = p.getX(c) - ax, vy = p.getY(c) - ay, vz = p.getZ(c) - az;
    const m = Math.ceil(Math.max(Math.hypot(ux, uz), Math.hypot(vx, vz), Math.hypot(ux - vx, uz - vz)) / passo * 1.4) || 1;
    for (let s = 0; s <= m; s++) for (let t = 0; t <= m - s; t++) sobe(ax + (ux * s + vx * t) / m, ay + (uy * s + vy * t) / m, az + (uz * s + vz * t) / m);
  }
  const out = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = Math.round((p.getZ(i) - min.z) / passo) * w + Math.round((p.getX(i) - min.x) / passo);
    out[i] = alto[k] > p.getY(i) + 0.45 ? 1 : 0;
  }
  geo.setAttribute('aCoberto', new THREE.BufferAttribute(out, 1));
  return geo;
}
