// From 3D scene to finished picture. First the scene is drawn (with its cartoon outlines) onto an invisible
// canvas that can store extra-bright colors. Then a few finishing steps make it look like a film:
//   - contact shadows: soft dark corners where things touch the ground
//   - glow ("bloom"): bright things shine over their edges
//   - sunbeams past trees and mountains
//   - speed blur, depth of field, lens flare, and the color mood
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createOutline } from './outline.js';
import { env } from './env.js';

// What each quality setting does
export const QUALITY = {
  ultra:  { post: true, pixels: 2, msaa: 4, ao: true, rays: true, blur: true, shadow: 4096, weather: 2600, forest: 420 },
  high:   { post: true, pixels: 1.25, msaa: 4, ao: false, rays: true, blur: true, shadow: 2048, weather: 1400, forest: 240 },
  normal: { post: false, pixels: 1, msaa: 0, ao: false, rays: false, blur: false, shadow: 2048, weather: 600, forest: 120 },
};

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({
  uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra,
});
const v = value => ({ value });
const MIPS = 6;

const AO_FRAG = `
uniform sampler2D tDepth; uniform mat4 uInv; uniform vec2 uPx; uniform float uP11, uAspect;
vec3 at(vec2 uv) { vec4 p = uInv * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float rnd(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  float d = texture2D(tDepth, vUv).r;
  if (d > 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = at(vUv);
  if (-P.z > 85.0) { gl_FragColor = vec4(1.0); return; }
  vec3 r = at(vUv + vec2(uPx.x, 0.0)) - P, l = P - at(vUv - vec2(uPx.x, 0.0));
  vec3 u = at(vUv + vec2(0.0, uPx.y)) - P, b = P - at(vUv - vec2(0.0, uPx.y));
  vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
  float rad = 0.75, pr = min(rad * uP11 * 0.5 / -P.z, 0.14), turn = rnd(gl_FragCoord.xy) * 6.2832, occ = 0.0;
  for (int i = 0; i < 14; i++) {
    float k = (float(i) + 0.5) / 14.0, a = float(i) * 2.39996 + turn;
    vec2 o = vec2(cos(a) / uAspect, sin(a)) * k * pr;
    vec3 q = at(vUv + o) - P;
    float q2 = dot(q, q);
    occ += max(0.0, dot(q, N) - 0.012 - 0.0022 * -P.z) / (q2 + 0.02) * smoothstep(rad * rad * 1.6, rad * rad * 0.4, q2);
  }
  float ao = max(0.0, 1.0 - occ * 2.0 * 0.42 / 14.0);
  gl_FragColor = vec4(vec3(mix(ao, 1.0, smoothstep(45.0, 85.0, -P.z))), 1.0);
}`;
const AO_BLUR = `
uniform sampler2D tAo, tDepth; uniform vec2 uPx; uniform float uNear, uFar;
float lin(vec2 uv) { float z = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - z * (uFar - uNear)); }
void main() {
  float c = lin(vUv), s = 0.0, w = 0.0;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
    vec2 o = vUv + vec2(x, y) * uPx;
    float k = smoothstep(0.12, 0.0, abs(lin(o) - c) / c);
    s += texture2D(tAo, o).r * k; w += k;
  }
  gl_FragColor = vec4(vec3(s / max(w, 0.001)), 1.0);
}`;
const DOWN_FRAG = `
uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst;
vec3 t(float x, float y) { return min(texture2D(tSrc, vUv + vec2(x, y) * uPx).rgb, vec3(24.0)); }
void main() {
  vec3 c = t(0.0, 0.0) * 0.125;
  c += (t(-2.0, 2.0) + t(2.0, 2.0) + t(-2.0, -2.0) + t(2.0, -2.0)) * 0.03125;
  c += (t(0.0, 2.0) + t(-2.0, 0.0) + t(2.0, 0.0) + t(0.0, -2.0)) * 0.0625;
  c += (t(-1.0, 1.0) + t(1.0, 1.0) + t(-1.0, -1.0) + t(1.0, -1.0)) * 0.125;
  if (uFirst > 0.5) { // only the brightest parts glow
    float b = max(c.r, max(c.g, c.b));
    float soft = clamp(b - 1.05, 0.0, 0.9); soft = soft * soft / 3.6;
    c *= max(soft, b - 1.5) / max(b, 0.0001);
  }
  gl_FragColor = vec4(c, 1.0);
}`;
const UP_FRAG = `
uniform sampler2D tSrc; uniform vec2 uPx; uniform float uGain;
vec3 t(float x, float y) { return texture2D(tSrc, vUv + vec2(x, y) * uPx).rgb; }
void main() {
  vec3 c = t(0.0, 0.0) * 4.0 + (t(-1.0, 0.0) + t(1.0, 0.0) + t(0.0, 1.0) + t(0.0, -1.0)) * 2.0 + t(-1.0, 1.0) + t(1.0, 1.0) + t(-1.0, -1.0) + t(1.0, -1.0);
  gl_FragColor = vec4(c / 16.0 * uGain, 1.0);
}`;
const RAYS_FRAG = `
uniform sampler2D tDepth, tScene; uniform vec2 uSun; uniform float uAspect;
float rnd(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 dir = (uSun - vUv) * 0.92;
  vec3 c = vec3(0.0);
  float j = rnd(gl_FragCoord.xy), w = 1.0, sum = 0.0;
  for (int i = 0; i < 36; i++) {
    vec2 p = vUv + dir * ((float(i) + j) / 36.0);
    float sky = step(0.9999, texture2D(tDepth, clamp(p, 0.001, 0.999)).r);
    vec2 q = (p - uSun) * vec2(uAspect, 1.0);
    c += min(texture2D(tScene, clamp(p, 0.001, 0.999)).rgb, vec3(2.0)) * sky * exp(-dot(q, q) * 16.0) * w;
    sum += w;
  }
  gl_FragColor = vec4(c / sum, 1.0);
}`;
const FINAL_FRAG = `
uniform sampler2D tScene, tDepth, tAo, tBloom, tRays;
uniform mat4 uInv, uCam;
uniform vec2 uPx, uSun, uShockAt;
uniform float uAspect, uNear, uFar, uTime, uSpeed, uAo, uBloomAmt, uRaysAmt, uFlare, uScatter, uShock, uNearAt, uNearLen, uFarAt, uFarLen, uDofSize, uBlurAll, uHurt;
uniform float uExpo, uSat, uContrast, uVig, uFade;
uniform vec3 uDark, uLight, uSunCol, uDiscDir;
float rnd(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float lin(vec2 uv) { float z = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - z * (uFar - uNear)); }
// how out of focus something is, 0..1
float coc(float z) { return max(uBlurAll, max(clamp((uNearAt - z) / uNearLen, 0.0, 1.0), clamp((z - uFarAt) / uFarLen, 0.0, 1.0))); }
vec3 blurred(vec2 uv) {
  float z0 = lin(uv), c0 = coc(z0);
  vec3 here = texture2D(tScene, uv).rgb, back = here * 0.2, front = vec3(0.0);
  float wb = 0.2, wf = 0.0;
  for (int i = 0; i < 64; i++) {
    float k = sqrt((float(i) + 0.5) / 64.0), a = float(i) * 2.39996;
    vec2 o = uv + vec2(cos(a) / uAspect, sin(a)) * k * uDofSize;
    float z = lin(o), c = coc(z);
    vec3 s = min(texture2D(tScene, o).rgb, vec3(4.0));
    float b = 0.5 + dot(s, vec3(0.25));             // bright spots become little discs of light
    // things out of focus in front smear over everything behind them
    if (z < z0 * 0.8) { float w = smoothstep(k - 0.2, k + 0.05, c) * step(0.05, c); front += s * b * w; wf += b * w; }
    else { float w = smoothstep(k - 0.2, k + 0.05, min(c, c0)) * b * step(0.02, c0); back += s * w; wb += w; }
  }
  return mix(back / wb, front / max(wf, 0.0001), clamp(wf / 64.0 * 1.6, 0.0, 1.0));
}
vec3 flare(vec2 uv) {
  vec2 c = (uv - 0.5) * vec2(uAspect, 1.0), s = (uSun - 0.5) * vec2(uAspect, 1.0);
  vec3 f = vec3(0.0);
  #define GHOST(at, size, col) { float d = length(c - s * (at)); f += col * (smoothstep(size, size * 0.86, d) * (0.35 + 0.65 * smoothstep(0.0, size, d))); }
  GHOST(-0.35, 0.05, vec3(0.35, 0.75, 1.0) * 0.16)
  GHOST(-0.62, 0.11, vec3(1.0, 0.6, 0.85) * 0.07)
  GHOST(0.45, 0.03, vec3(1.0, 0.9, 0.5) * 0.2)
  GHOST(-1.05, 0.17, vec3(0.5, 0.65, 1.0) * 0.05)
  return f;
}
void main() {
  vec2 uv = vUv, c = uv - 0.5;
  float r = length(c * vec2(1.0, 0.85));
  if (uShock > 0.0 && uShock < 1.0) { // a wave that rolls over the picture
    vec2 q = (uv - uShockAt) * vec2(uAspect, 1.0);
    float d = length(q), wave = uShock * 1.3, k = smoothstep(0.12, 0.0, abs(d - wave)) * (1.0 - uShock);
    uv -= normalize(q + 0.0001) * k * 0.035;
  }
  float z = lin(uv);
  vec3 col;
  float edge = smoothstep(0.2, 0.75, r);
  float blurAmt = uDofSize > 0.0 ? coc(z) : 0.0;
  col = uDofSize > 0.0 ? blurred(uv) : texture2D(tScene, uv).rgb;
  if (uSpeed > 0.01) { // the faster, the more the edges streak past
    float j = rnd(gl_FragCoord.xy);
    vec2 dir = (uv - vec2(0.5, 0.52)) * edge * uSpeed * 0.075;
    vec3 sp = vec3(0.0);
    for (int i = 0; i < 10; i++) sp += texture2D(tScene, uv - dir * (float(i) + j) / 10.0).rgb;
    sp /= 10.0;
    sp.r = mix(sp.r, texture2D(tScene, uv + dir * 0.12).r, 0.5 * edge);
    sp.b = mix(sp.b, texture2D(tScene, uv - dir * 0.25).b, 0.5 * edge);
    col = mix(col, sp, edge);
  }

  if (uAo > 0.0) col *= mix(vec3(1.0), mix(vec3(0.36, 0.38, 0.62), vec3(1.0), texture2D(tAo, uv).r), uAo * (1.0 - blurAmt));

  // air between you and the mountains catches the sunlight
  vec4 vp = uInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(mat3(uCam) * (vp.xyz / vp.w));
  float toSun = max(0.0, dot(dir, uDiscDir)), raw = texture2D(tDepth, uv).r;
  float haze = raw > 0.9999 ? 0.0 : 1.0 - exp(-z / 150.0);
  // All this extra light may never wash out the picture: what's bright already gets less of it,
  // and what's close by (where you steer!) gets hardly any sunbeams.
  float far = smoothstep(12.0, 110.0, z), room = 1.0 - smoothstep(0.25, 0.95, dot(col, vec3(0.2126, 0.7152, 0.0722)));
  vec3 rays = (texture2D(tRays, uv + uPx * vec2(3.0, 3.0)).rgb + texture2D(tRays, uv + uPx * vec2(-3.0, 3.0)).rgb + texture2D(tRays, uv + uPx * vec2(3.0, -3.0)).rgb + texture2D(tRays, uv - uPx * 3.0).rgb) * 0.25 * uRaysAmt;
  col += uSunCol * pow(toSun, 5.0) * haze * uScatter * room * far;
  col += min(texture2D(tBloom, uv).rgb * uBloomAmt, vec3(0.7)) * (0.35 + 0.65 * room);
  col += min(rays, vec3(0.6)) * room * (0.2 + 0.8 * far);
  if (uFlare > 0.01) col += flare(uv) * uFlare * uSunCol * room;

  // color mood
  col *= uExpo;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col *= mix(uDark, uLight, smoothstep(0.0, 0.75, l));
  col = max(vec3(0.0), mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, uSat));
  // very bright colors melt softly into white instead of getting cut off
  vec3 over = max(col - 0.6, 0.0);
  col = min(col, 0.6) + 0.34 * (1.0 - exp(-over / 0.46));
  col *= mix(vec3(1.0), vec3(0.24, 0.16, 0.5), smoothstep(0.42, 0.98, r) * uVig);
  col = mix(col, vec3(0.9, 0.05, 0.2), uHurt * edge * 0.55);
  col = mix(col * 12.92, 1.055 * pow(max(col, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
  col = (col - 0.5) * uContrast + 0.5;
  col += (rnd(gl_FragCoord.xy + fract(uTime) * 60.0) - 0.5) / 255.0; // hides color bands in the sky
  gl_FragColor = vec4(col, 1.0);
}`;

export function createPipeline(renderer) {
  const outline = createOutline(renderer), quad = new FullScreenQuad();
  let Q = QUALITY.ultra, name = 'ultra', W = 1, H = 1;
  let rt = null, aoRT = null, aoRT2 = null, raysRT = null, mips = [], ups = [];
  const half = THREE.HalfFloatType;

  const mAo = pass({ tDepth: v(null), uInv: v(null), uPx: v(new THREE.Vector2()), uP11: v(1), uAspect: v(1) }, AO_FRAG);
  const mAoBlur = pass({ tAo: v(null), tDepth: v(null), uPx: v(new THREE.Vector2()), uNear: v(0.1), uFar: v(100) }, AO_BLUR);
  const mDown = pass({ tSrc: v(null), uPx: v(new THREE.Vector2()), uFirst: v(0) }, DOWN_FRAG);
  const mUp = pass({ tSrc: v(null), uPx: v(new THREE.Vector2()), uGain: v(1) }, UP_FRAG, { blending: THREE.AdditiveBlending, transparent: true });
  const mRays = pass({ tDepth: v(null), tScene: v(null), uSun: v(new THREE.Vector2()), uAspect: v(1) }, RAYS_FRAG);
  const F = {
    tScene: v(null), tDepth: v(null), tAo: v(null), tBloom: v(null), tRays: v(null), uInv: v(null), uCam: v(null),
    uPx: v(new THREE.Vector2()), uSun: v(new THREE.Vector2(0.5, 0.5)), uShockAt: v(new THREE.Vector2(0.5, 0.5)),
    uAspect: v(1), uNear: v(0.1), uFar: v(100), uTime: env.u.uTime, uSpeed: v(0), uAo: v(0), uBloomAmt: v(0.5), uRaysAmt: v(0), uFlare: v(0), uScatter: v(0),
    uShock: v(0), uNearAt: v(0), uNearLen: v(1), uFarAt: v(1e4), uFarLen: v(1), uDofSize: v(0), uBlurAll: v(0), uHurt: v(0),
    uExpo: v(1), uSat: v(1), uContrast: v(1), uVig: v(0.3), uFade: v(0),
    uDark: v(new THREE.Color(1, 1, 1)), uLight: v(new THREE.Color(1, 1, 1)), uSunCol: env.u.uSunCol, uDiscDir: env.u.uDiscDir,
  };
  const mFinal = pass(F, FINAL_FRAG);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;

  const target = (w, h, type = half) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type, depthBuffer: false });
  function free() { for (const t of [rt, aoRT, aoRT2, raysRT, ...mips, ...ups]) t?.dispose(); rt?.depthTexture?.dispose(); rt = aoRT = aoRT2 = raysRT = null; mips = []; ups = []; }
  function build() {
    free();
    if (!Q.post) return;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    W = size.x; H = size.y;
    rt = new THREE.WebGLRenderTarget(W, H, { type: half, samples: Q.msaa, stencilBuffer: true, resolveStencilBuffer: false });
    rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedInt248Type);
    rt.depthTexture.format = THREE.DepthStencilFormat;
    if (Q.ao) { aoRT = target(W / 2, H / 2, THREE.UnsignedByteType); aoRT2 = target(W / 2, H / 2, THREE.UnsignedByteType); }
    if (Q.rays) raysRT = target(W / 4, H / 4);
    for (let i = 0; i < MIPS; i++) mips.push(target(W / 2 ** (i + 1), H / 2 ** (i + 1)));
  }
  function draw(mat, to) { quad.material = mat; renderer.setRenderTarget(to); quad.render(renderer); }

  const sun = new THREE.Vector3(), fwd = new THREE.Vector3();
  // things that happen now and then: shock waves, a red flash...
  const live = { shock: 0, hurt: 0, speed: 0, flare: 0, blur: 0 };

  return {
    get quality() { return Q; },
    get qualityName() { return name; },
    setQuality(n) {
      name = QUALITY[n] ? n : 'ultra'; Q = QUALITY[name];
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pixels));
    },
    resize(w, h) { renderer.setSize(w, h, false); build(); },
    /** A wave over the picture from a spot on the screen (0..1) */
    shock(x = 0.5, y = 0.5) { live.shock = 0.001; F.uShockAt.value.set(x, y); },
    hurt() { live.hurt = 1; },
    /**
     * @param o.speed   0..1: how strongly the edges streak past
     * @param o.dof     depth of field: { near, nearLen, far, farLen, size }: sharp between `near` and `far` meters,
     *                  and beyond that blurrier and blurrier (fully after nearLen / farLen meters)
     * @param o.blur    0..1: blur everything (behind a menu)
     */
    render(scene, camera, { dt = 1 / 60, speed = 0, dof = null, blur = 0 } = {}) {
      if (!Q.post || !rt) { renderer.setRenderTarget(null); outline.render(scene, camera); return; }
      const m = env.mood;
      if (live.shock > 0) { live.shock += dt * 1.9; if (live.shock >= 1) live.shock = 0; }
      live.hurt = Math.max(0, live.hurt - dt * 2);
      live.speed += (speed - live.speed) * Math.min(1, dt * 4);
      live.blur += (blur - live.blur) * Math.min(1, dt * 5);

      renderer.setRenderTarget(rt);
      renderer.clear();
      outline.render(scene, camera);
      const depth = rt.depthTexture;
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;

      if (aoRT) {
        const u = mAo.uniforms;
        u.tDepth.value = depth; u.uInv.value = camera.projectionMatrixInverse; u.uPx.value.set(1 / W, 1 / H);
        u.uP11.value = camera.projectionMatrix.elements[5]; u.uAspect.value = W / H;
        draw(mAo, aoRT);
        const b = mAoBlur.uniforms;
        b.tAo.value = aoRT.texture; b.tDepth.value = depth; b.uPx.value.set(2 / W, 2 / H); b.uNear.value = camera.near; b.uFar.value = camera.far;
        draw(mAoBlur, aoRT2);
      }

      // glow: shrink the bright parts step by step, then add them all up again
      let src = rt;
      mips.forEach((t, i) => {
        mDown.uniforms.tSrc.value = src.texture; mDown.uniforms.uPx.value.set(1 / src.width, 1 / src.height); mDown.uniforms.uFirst.value = i ? 0 : 1;
        draw(mDown, t); src = t;
      });
      for (let i = MIPS - 1; i > 0; i--) {
        mUp.uniforms.tSrc.value = mips[i].texture; mUp.uniforms.uPx.value.set(1 / mips[i].width, 1 / mips[i].height); mUp.uniforms.uGain.value = 0.85;
        draw(mUp, mips[i - 1]);
      }

      // where is the sun on the screen?
      camera.getWorldDirection(fwd);
      const facing = fwd.dot(env.u.uDiscDir.value);
      sun.copy(env.u.uDiscDir.value).multiplyScalar(500).add(camera.position).project(camera);
      const sx = sun.x * 0.5 + 0.5, sy = sun.y * 0.5 + 0.5;
      const off = Math.max(0, Math.abs(sun.x) - 1, Math.abs(sun.y) - 1);
      const seen = facing > 0.2 ? Math.max(0, 1 - off * 1.6) : 0;
      const rays = raysRT && seen > 0.01 ? m.rays * seen : 0;
      if (rays) {
        const u = mRays.uniforms;
        u.tDepth.value = depth; u.tScene.value = rt.texture; u.uSun.value.set(sx, sy); u.uAspect.value = W / H;
        draw(mRays, raysRT);
      }

      F.tScene.value = rt.texture; F.tDepth.value = depth;
      F.tAo.value = aoRT2 ? aoRT2.texture : white; F.uAo.value = aoRT2 ? 0.85 : 0;
      F.tBloom.value = mips[0].texture; F.uBloomAmt.value = m.bloom;
      F.tRays.value = rays ? raysRT.texture : black; F.uRaysAmt.value = rays * 1.4;
      F.uFlare.value = Math.max(0, seen - 0.2) * m.discPow * 0.8 * (m.stars > 0.5 ? 0 : 1);
      F.uSun.value.set(sx, sy);
      F.uInv.value = camera.projectionMatrixInverse; F.uCam.value = camera.matrixWorld;
      F.uPx.value.set(1 / W, 1 / H); F.uAspect.value = W / H; F.uNear.value = camera.near; F.uFar.value = camera.far;
      F.uSpeed.value = Q.blur ? live.speed : 0;
      const all = Q.blur && live.blur > 0.02 ? live.blur : 0, D = Q.blur ? dof : null;
      F.uBlurAll.value = all;
      F.uDofSize.value = Math.max(D?.size ?? 0, all * 0.011);
      F.uNearAt.value = D?.near ?? 0; F.uNearLen.value = D?.nearLen ?? 1; F.uFarAt.value = D?.far ?? 1e5; F.uFarLen.value = D?.farLen ?? 1;
      F.uShock.value = live.shock; F.uHurt.value = live.hurt;
      F.uExpo.value = m.expo; F.uSat.value = m.sat; F.uContrast.value = m.contrast; F.uVig.value = m.vig; F.uScatter.value = m.scatter;
      F.uDark.value.copy(m.dark); F.uLight.value.copy(m.light);
      draw(mFinal, null);
      renderer.autoClear = autoClear;
    },
  };
}
