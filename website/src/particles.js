// GPU dust motes in the crema-gold accent. They drift slowly down (everything
// in this film falls), sway a little, and speed up when the visitor scrolls fast.
import * as THREE from "three";

export function makeParticles(count, color, pixelRatio, size = 26, opacity = 0.55) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 12;
    pos[i * 3 + 1] = Math.random() * 7 - 1;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 8;
    speed[i] = 0.35 + Math.random() * 0.9;
    seed[i] = Math.random() * 6.283;
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFall: { value: 0 },
      uBoost: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uSize: { value: size * pixelRatio },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      attribute float aSpeed;
      attribute float aSeed;
      uniform float uTime, uFall, uSize, uBoost;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uFall * aSpeed, 7.0) - 1.0;
        p.x += sin(uTime * 0.35 * aSpeed + aSeed) * 0.22;
        p.z += cos(uTime * 0.25 * aSpeed + aSeed) * 0.15;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (0.55 + aSpeed * 0.5) * (1.0 + uBoost * 0.25) / -mv.z;
        float twinkle = 0.6 + 0.4 * sin(uTime * 1.3 * aSpeed + aSeed * 3.0);
        vAlpha = smoothstep(10.0, 2.0, -mv.z) * twinkle;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a *= a;
        gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
      }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}
