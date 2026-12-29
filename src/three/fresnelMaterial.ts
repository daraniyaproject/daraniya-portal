import * as THREE from 'three';

export interface FresnelOptions {
  color: number;
  intensity?: number;
  power?: number;
}

/**
 * Lightweight single-pass additive Fresnel rim glow shader.
 * Produces luminous optical auras with zero post-processing overhead (60fps on mobile/VPS).
 */
export function createFresnelGlowMaterial(
  options: FresnelOptions,
): THREE.ShaderMaterial {
  const { color, intensity = 0.85, power = 2.6 } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
      uPower: { value: power },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = clamp(abs(dot(normalize(vNormalView), viewDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uPower) * uIntensity;
        gl_FragColor = vec4(uColor * fresnel, fresnel);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}
