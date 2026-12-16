// Sky with sun, clouds, stars and northern lights.
//
// The sky: a big dome around the camera with soft colors, a cartoon sun, drifting clouds,
// and at night stars and northern lights. All of it is calculated, so it never gets blurry.
import * as THREE from 'three';
import { env } from './env.js';

// Random-looking soft noise
export const NOISE_GLSL = `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return v;
}`;

// The color of the sky in a direction (also used by shiny ice, which mirrors the sky)
export const SKY_UNIFORMS = ['uTime', 'uTop', 'uMid', 'uLow', 'uBand', 'uDiscDir', 'uDisc', 'uDiscPow', 'uCloudLit', 'uCloudShade', 'uCloudAmt', 'uStars', 'uAurora', 'uFog'];
export const SKY_GLSL = `
uniform float uTime, uDiscPow, uCloudAmt, uStars, uAurora;
uniform vec3 uTop, uMid, uLow, uBand, uDiscDir, uDisc, uCloudLit, uCloudShade;
${NOISE_GLSL}
vec3 skyBase(vec3 d) {
  vec3 c = mix(uLow, uMid, smoothstep(uBand.x, uBand.y, d.y));
  return mix(c, uTop, smoothstep(uBand.y, uBand.z, d.y));
}
vec3 skyColor(vec3 d, float detail) {
  vec3 col = skyBase(d);
  float s = max(0.0, dot(d, uDiscDir));

  // stars, some of them twinkling
  if (uStars > 0.01 && detail > 0.5) {
    vec2 q = vec2(atan(d.x, -d.z), d.y) * vec2(38.0, 46.0);
    for (int k = 0; k < 2; k++) {
      vec2 cell = floor(q), f = fract(q) - 0.5;
      float h = hash21(cell + float(k) * 17.0);
      vec2 o = (vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5) * 0.7;
      float big = step(0.93, h);
      float st = smoothstep(0.05 + big * 0.07, 0.0, length(f - o)) * step(0.55, h);
      st += big * (smoothstep(0.02, 0.0, abs(f.x - o.x)) + smoothstep(0.02, 0.0, abs(f.y - o.y))) * smoothstep(0.35, 0.0, length(f - o)) * 0.7;
      col += vec3(0.85, 0.92, 1.0) * st * uStars * (0.45 + 0.55 * sin(uTime * (1.0 + h * 3.0) + h * 40.0)) * (0.8 + big);
      q = q * 1.9 + 11.0;
    }
  }

  // northern lights: waving curtains of green and violet
  if (uAurora > 0.01) {
    float a = atan(d.x, -d.z);
    vec3 au = vec3(0.0);
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      float bend = (vnoise(vec2(a * 2.2 + fk * 5.0, uTime * 0.06 + fk)) - 0.5) * 0.22 + (vnoise(vec2(a * 6.0 - uTime * 0.1, fk * 3.0)) - 0.5) * 0.05;
      float base = -0.13 + fk * 0.055 + bend;
      float y = d.y - base;
      float ray = 0.35 + 0.65 * vnoise(vec2(a * 34.0 + fk * 9.0 + bend * 30.0, uTime * 0.5 + fk)) * (0.6 + 0.8 * vnoise(vec2(a * 90.0, uTime * 0.9)));
      float band = smoothstep(0.0, 0.018, y) * exp(-max(0.0, y) * 13.0);
      float part = smoothstep(0.28, 0.7, vnoise(vec2(a * 2.6 + uTime * 0.05 + fk * 7.0, fk)));
      vec3 c = mix(vec3(0.12, 1.0, 0.62), vec3(0.62, 0.28, 1.0), smoothstep(0.0, 0.17, y + fk * 0.02));
      au += c * band * ray * part * (0.9 - fk * 0.18);
    }
    col += au * uAurora * 1.15;
  }

  // the sun (or the moon): a crisp disc, a soft glow and slowly turning cartoon rays
  float ang = acos(min(1.0, s));
  vec3 right = normalize(cross(uDiscDir, vec3(0.0, 1.0, 0.0))), up = cross(right, uDiscDir);
  float spin = atan(dot(d, up), dot(d, right));
  float burst = 0.5 + 0.5 * sin(spin * 14.0 + uTime * 0.12);
  burst = smoothstep(0.35, 0.65, burst) * 0.6 + 0.4 * (0.5 + 0.5 * sin(spin * 9.0 - uTime * 0.07));
  col += uDisc * uDiscPow * (exp(-ang * 14.0) * 0.4 + exp(-ang * 4.5) * 0.15 * (0.55 + 0.75 * burst));

  // soft cartoon clouds, lit from the sun's side
  if (uCloudAmt > 0.01) {
    vec2 p = d.xz / (d.y + 0.42) * 1.15 + vec2(uTime * 0.006, uTime * 0.002);
    float n = fbm(p * 1.7), n2 = fbm(p * 1.7 + normalize(uDiscDir.xz + 0.001) * 0.16 + vec2(0.0, 0.05));
    float th = 0.78 - uCloudAmt * 0.36;
    float cov = smoothstep(th, th + 0.07, n);
    float lit = smoothstep(-0.05, 0.07, n - n2 + 0.015);
    vec3 cc = mix(uCloudShade, uCloudLit, lit);
    cc += uDisc * uDiscPow * exp(-ang * 5.0) * 0.5;
    float fadeLow = smoothstep(uBand.x, uBand.x + 0.14, d.y);
    col = mix(col, cc, cov * fadeLow * 0.85);
  }
  float size = 0.052;
  float disc = step(0.01, uDiscPow) * smoothstep(size + 0.0025, size - 0.0025, ang);
  col = mix(col, uDisc * (1.0 + 1.6 * uDiscPow), disc);
  col += uDisc * smoothstep(size + 0.012, size, ang) * (1.0 - disc) * 0.6 * uDiscPow;
  return col;
}`;

export function skyUniforms(extra = {}) {
  const u = { ...extra };
  for (const k of SKY_UNIFORMS) u[k] = env.u[k];
  return u;
}

/** A sky for a scene. It follows the camera by itself. */
export function buildSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: skyUniforms(),
    vertexShader: `varying vec3 vDir;
      void main() {
        vDir = mat3(modelMatrix) * position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vDir, 1.0);
        gl_Position = p.xyww; // always the very farthest thing
      }`,
    fragmentShader: `varying vec3 vDir;
      ${SKY_GLSL}
      void main() {
        gl_FragColor = vec4(skyColor(normalize(vDir), 1.0), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.outlineParameters = { visible: false };
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat);
  m.frustumCulled = false;
  m.renderOrder = -1000;
  m.userData.own = true;
  return m;
}
