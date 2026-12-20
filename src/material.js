// Material único do jogo e o efeito de "mundo curvo" (só visual, não muda a posição real).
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

export const toon = curve(new THREE.MeshLambertMaterial({ vertexColors: true }));
