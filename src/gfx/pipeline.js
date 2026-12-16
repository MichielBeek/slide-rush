// Final picture: glow, sunbeams and speed blur.
//
// From 3D scene to finished picture. First the scene is drawn (with its cartoon outlines) onto an invisible
// canvas that can store extra-bright colors. Then a few finishing steps make it look like a film:
//   - glow ("bloom"): bright things shine over their edges
//   - sunbeams past trees and mountains
//   - speed blur, depth of field, lens flare, and the color mood
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createOutline } from './outline.js';
import { env } from './env.js';

// What each quality setting does
export const QUALITY = {
  high:   { post: true, pixels: 1.25, msaa: 4, rays: true, blur: true, shadow: 2048, weather: 1400, forest: 320 },
  normal: { post: false, pixels: 1, msaa: 0, rays: false, blur: false, shadow: 2048, weather: 600, forest: 120 },
};

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({
  uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra,
});
const v = value => ({ value });
const MIPS = 6;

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
  for (int i = 0; i < 24; i++) {
    vec2 p = vUv + dir * ((float(i) + j) / 24.0);
    float sky = step(0.9999, texture2D(tDepth, clamp(p, 0.001, 0.999)).r);
    vec2 q = (p - uSun) * vec2(uAspect, 1.0);
    c += min(texture2D(tScene, clamp(p, 0.001, 0.999)).rgb, vec3(2.0)) * sky * exp(-dot(q, q) * 16.0) * w;
    sum += w;
  }
  gl_FragColor = vec4(c / sum, 1.0);
}`;
// Blur for things out of focus. Done at half size: you can't see the difference, and it's much less work.
const DOF_FRAG = `
uniform sampler2D tScene, tDepth; uniform float uAspect, uNear, uFar, uNearAt, uNearLen, uFarAt, uFarLen, uFarMax, uDofSize, uBlurAll;
float lin(vec2 uv) { float z = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - z * (uFar - uNear)); }
float coc(float z) { return max(uBlurAll, max(clamp((uNearAt - z) / uNearLen, 0.0, 1.0), uFarMax * clamp((z - uFarAt) / uFarLen, 0.0, 1.0))); }
void main() {
  float z0 = lin(vUv), c0 = coc(z0);
  vec3 back = texture2D(tScene, vUv).rgb * 0.3, front = vec3(0.0);
  float wb = 0.3, wf = 0.0;
  for (int i = 0; i < 26; i++) {
    float k = sqrt((float(i) + 0.5) / 26.0), a = float(i) * 2.39996;
    vec2 o = vUv + vec2(cos(a) / uAspect, sin(a)) * k * uDofSize;
    float z = lin(o), c = coc(z);
    vec3 s = min(texture2D(tScene, o).rgb, vec3(3.0));
    // things out of focus in front smear over everything behind them
    if (z < z0 * 0.8 && (z < uFarAt || uFarMax > 0.99)) { float w = smoothstep(k - 0.2, k + 0.05, c) * step(0.05, c); front += s * w; wf += w; }
    else { float w = smoothstep(k - 0.2, k + 0.05, min(c, c0)) * step(0.02, c0); back += s * w; wb += w; }
  }
  float f = clamp(wf / 26.0 * 1.6, 0.0, 1.0);
  gl_FragColor = vec4(mix(back / wb, front / max(wf, 0.0001), f), f);
}`;
// Smooths jagged edges in the finished picture
const SMOOTH_FRAG = `
uniform sampler2D tSrc; uniform vec2 uPx;
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec3 m = texture2D(tSrc, vUv).rgb;
  float nw = lum(texture2D(tSrc, vUv + vec2(-1.0, -1.0) * uPx).rgb), ne = lum(texture2D(tSrc, vUv + vec2(1.0, -1.0) * uPx).rgb);
  float sw = lum(texture2D(tSrc, vUv + vec2(-1.0, 1.0) * uPx).rgb), se = lum(texture2D(tSrc, vUv + uPx).rgb), l = lum(m);
  float lo = min(l, min(min(nw, ne), min(sw, se))), hi = max(l, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(0.03, hi * 0.08)) { gl_FragColor = vec4(m, 1.0); return; }
  vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
  float r = 1.0 / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * 0.03125, 0.0078));
  d = clamp(d * r, -8.0, 8.0) * uPx;
  vec3 a = 0.5 * (texture2D(tSrc, vUv - d / 6.0).rgb + texture2D(tSrc, vUv + d / 6.0).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(tSrc, vUv - d * 0.5).rgb + texture2D(tSrc, vUv + d * 0.5).rgb);
  float lb = lum(b);
  gl_FragColor = vec4(lb < lo || lb > hi ? a : b, 1.0);
}`;
const FINAL_FRAG = `
uniform sampler2D tScene, tDepth, tDof, tBloom, tRays;
uniform mat4 uInv, uCam;
uniform vec2 uPx, uSun, uShockAt;
uniform float uAspect, uNear, uFar, uTime, uSpeed, uBloomAmt, uRaysAmt, uFlare, uScatter, uShock, uNearAt, uNearLen, uFarAt, uFarLen, uFarMax, uDofSize, uBlurAll, uHurt;
uniform float uExpo, uSat, uContrast, uVig, uFade;
uniform vec3 uDark, uLight, uSunCol, uDiscDir;
float rnd(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float lin(vec2 uv) { float z = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - z * (uFar - uNear)); }
float coc(float z) { return max(uBlurAll, max(clamp((uNearAt - z) / uNearLen, 0.0, 1.0), uFarMax * clamp((z - uFarAt) / uFarLen, 0.0, 1.0))); }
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
  col = texture2D(tScene, uv).rgb;
  if (uDofSize > 0.0) { // mix in the blurred picture where things are out of focus
    vec4 d = vec4(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) d += texture2D(tDof, uv + vec2(x, y) * uPx * 1.5) / 9.0;
    col = mix(col, d.rgb, smoothstep(0.02, 0.4, max(coc(z), d.a)));
  }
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
  let Q = QUALITY.high, name = 'high', W = 1, H = 1;
  let rt = null, dofRT = null, outRT = null, raysRT = null, mips = [], ups = [];
  const half = THREE.HalfFloatType;

  const mDown = pass({ tSrc: v(null), uPx: v(new THREE.Vector2()), uFirst: v(0) }, DOWN_FRAG);
  const mUp = pass({ tSrc: v(null), uPx: v(new THREE.Vector2()), uGain: v(1) }, UP_FRAG, { blending: THREE.AdditiveBlending, transparent: true });
  const mRays = pass({ tDepth: v(null), tScene: v(null), uSun: v(new THREE.Vector2()), uAspect: v(1) }, RAYS_FRAG);
  const F = {
    tScene: v(null), tDepth: v(null), tDof: v(null), tBloom: v(null), tRays: v(null), uInv: v(null), uCam: v(null),
    uPx: v(new THREE.Vector2()), uSun: v(new THREE.Vector2(0.5, 0.5)), uShockAt: v(new THREE.Vector2(0.5, 0.5)),
    uAspect: v(1), uNear: v(0.1), uFar: v(100), uTime: env.u.uTime, uSpeed: v(0), uBloomAmt: v(0.5), uRaysAmt: v(0), uFlare: v(0), uScatter: v(0),
    uShock: v(0), uNearAt: v(0), uNearLen: v(1), uFarAt: v(1e4), uFarLen: v(1), uFarMax: v(1), uDofSize: v(0), uBlurAll: v(0), uHurt: v(0),
    uExpo: v(1), uSat: v(1), uContrast: v(1), uVig: v(0.3), uFade: v(0),
    uDark: v(new THREE.Color(1, 1, 1)), uLight: v(new THREE.Color(1, 1, 1)), uSunCol: env.u.uSunCol, uDiscDir: env.u.uDiscDir,
  };
  const mFinal = pass(F, FINAL_FRAG);
  const mDof = pass(F, DOF_FRAG); // (shares the numbers of the final step)
  const mSmooth = pass({ tSrc: v(null), uPx: v(new THREE.Vector2()) }, SMOOTH_FRAG);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;

  const target = (w, h, type = half) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type, depthBuffer: false });
  function free() { for (const t of [rt, dofRT, outRT, raysRT, ...mips, ...ups]) t?.dispose(); rt?.depthTexture?.dispose(); rt = dofRT = outRT = raysRT = null; mips = []; ups = []; }
  function build() {
    free();
    if (!Q.post) return;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    W = size.x; H = size.y;
    rt = new THREE.WebGLRenderTarget(W, H, { type: half, samples: Q.msaa, stencilBuffer: true, resolveStencilBuffer: false });
    rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedInt248Type);
    rt.depthTexture.format = THREE.DepthStencilFormat;
    if (Q.blur) dofRT = target(W / 2, H / 2);
    outRT = target(W, H, THREE.UnsignedByteType);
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
      name = QUALITY[n] ? n : 'high'; Q = QUALITY[name];
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pixels));
    },
    resize(w, h) { renderer.setSize(w, h, false); build(); },
    /** A wave over the picture from a spot on the screen (0..1) */
    shock(x = 0.5, y = 0.5) { live.shock = 0.001; F.uShockAt.value.set(x, y); },
    hurt() { live.hurt = 1; },
    /**
     * @param o.speed   0..1: how strongly the edges streak past
     * @param o.dof     depth of field: { near, nearLen, far, farLen, farMax, size }: sharp between `near` and `far` meters,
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
      F.tBloom.value = mips[0].texture; F.uBloomAmt.value = m.bloom;
      F.tRays.value = rays ? raysRT.texture : black; F.uRaysAmt.value = rays * 1.4;
      F.uFlare.value = Math.max(0, seen - 0.2) * m.discPow * 0.8 * (m.stars > 0.5 ? 0 : m.flare ?? 1);
      F.uSun.value.set(sx, sy);
      F.uInv.value = camera.projectionMatrixInverse; F.uCam.value = camera.matrixWorld;
      F.uPx.value.set(1 / W, 1 / H); F.uAspect.value = W / H; F.uNear.value = camera.near; F.uFar.value = camera.far;
      F.uSpeed.value = Q.blur ? live.speed : 0;
      const all = Q.blur && live.blur > 0.02 ? live.blur : 0, D = Q.blur ? dof : null;
      F.uBlurAll.value = all;
      F.uDofSize.value = Math.max(D?.size ?? 0, all * 0.011);
      F.uNearAt.value = D?.near ?? 0; F.uNearLen.value = D?.nearLen ?? 1; F.uFarAt.value = D?.far ?? 1e5; F.uFarLen.value = D?.farLen ?? 1; F.uFarMax.value = D?.farMax ?? 1;
      F.uShock.value = live.shock; F.uHurt.value = live.hurt;
      F.uExpo.value = m.expo; F.uSat.value = m.sat; F.uContrast.value = m.contrast; F.uVig.value = m.vig; F.uScatter.value = m.scatter;
      F.uDark.value.copy(m.dark); F.uLight.value.copy(m.light);
      if (dofRT && F.uDofSize.value > 0) { F.tDof.value = null; draw(mDof, dofRT); F.tDof.value = dofRT.texture; }
      F.tDof.value ??= black;
      draw(mFinal, outRT);
      mSmooth.uniforms.tSrc.value = outRT.texture; mSmooth.uniforms.uPx.value.set(1 / W, 1 / H);
      draw(mSmooth, null);
      renderer.autoClear = autoClear;
    },
  };
}
