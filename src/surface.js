// Fine detail on the ground and the track.
//
// Extra detail for the ground and the track, in every world.
// On top of each world's own texture we mix in:
//  - big, soft light and dark patches (so large areas never look flat),
//  - a fine world-specific detail texture (grains, ripples, crystals...),
//  - tiny twinkling glints (snow crystals, sugar, mica in the sand).
// Everything is looked up by position in the world, so it never stretches.
import * as THREE from 'three';
import { env } from './gfx/env.js';

export const surfaceTime = { value: 0 }; // updated every frame by the ride

// ---------- textures (tileable: everything is drawn again at the edges) ----------
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
// draw something 9 times (with offsets) so it wraps around the edges seamlessly
function wrap(s, fn) { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) fn(ox, oy); }
const R = (a, b) => a + Math.random() * (b - a);

let macroTex = null;
function macro() {
  return macroTex ??= canvasTex(256, (g, s) => {
    g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = R(18, 70), light = Math.random() < 0.5;
      wrap(s, (ox, oy) => {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, light ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)');
        gr.addColorStop(1, 'rgba(128,128,128,0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      });
    }
  });
}

// Fine detail per world. Mid grey (128) = no change; lighter/darker = brighten/darken.
const MICRO = {
  snow(g, s) { // wind-blown snow: soft streaks and little crystals
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * s, y = Math.random() * s, L = R(14, 40), light = Math.random() < 0.55;
      wrap(s, (ox, oy) => {
        g.strokeStyle = light ? 'rgba(255,255,255,0.35)' : 'rgba(70,100,150,0.16)';
        g.lineWidth = R(1.5, 3.5); g.lineCap = 'round';
        g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + L / 2, y + oy + R(-4, 4), x + ox + L, y + oy + R(-2, 2)); g.stroke();
      });
    }
    grains(g, s, 500, 'rgba(255,255,255,0.55)', 'rgba(90,120,170,0.18)', 1, 2);
  },
  sand(g, s) { // small ripples and grains
    for (let y = 0; y < s; y += 9) {
      g.strokeStyle = 'rgba(120,70,20,0.22)'; g.lineWidth = 2;
      g.beginPath();
      for (let x = 0; x <= s; x += 4) g.lineTo(x, y + Math.sin((x / s) * Math.PI * 6 + y * 0.7) * 2.5);
      g.stroke();
      g.strokeStyle = 'rgba(255,240,210,0.28)'; g.lineWidth = 1.2;
      g.beginPath();
      for (let x = 0; x <= s; x += 4) g.lineTo(x, y + 2 + Math.sin((x / s) * Math.PI * 6 + y * 0.7) * 2.5);
      g.stroke();
    }
    grains(g, s, 900, 'rgba(255,245,220,0.5)', 'rgba(110,60,20,0.3)', 1, 2);
  },
  dirt(g, s) { // grit, pebbles and hairline cracks
    grains(g, s, 700, 'rgba(255,255,255,0.3)', 'rgba(40,30,20,0.35)', 1, 3);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = R(2, 5);
      wrap(s, (ox, oy) => {
        g.fillStyle = 'rgba(40,30,25,0.35)'; g.beginPath(); g.ellipse(x + ox + 1, y + oy + 1, r, r * 0.7, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(230,220,200,0.45)'; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.7, 0, 0, 7); g.fill();
      });
    }
    cracks(g, s, 10, 'rgba(30,20,15,0.35)');
  },
  basalt(g, s) { // cracked dark rock with grit
    cracks(g, s, 26, 'rgba(0,0,0,0.4)');
    cracks(g, s, 8, 'rgba(255,140,60,0.35)');
    grains(g, s, 600, 'rgba(255,255,255,0.22)', 'rgba(0,0,0,0.3)', 1, 2.5);
  },
  sugar(g, s) { // sugar crystals and tiny piped swirls
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = R(5, 12);
      wrap(s, (ox, oy) => {
        g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2;
        g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 1.4); g.stroke();
        g.strokeStyle = 'rgba(160,40,90,0.14)';
        g.beginPath(); g.arc(x + ox + 1.5, y + oy + 1.5, r, 0, Math.PI * 1.4); g.stroke();
      });
    }
    grains(g, s, 700, 'rgba(255,255,255,0.6)', 'rgba(170,60,110,0.16)', 1, 2);
  },
  regolith(g, s) { // tiny craters and dust
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = R(2, 7);
      wrap(s, (ox, oy) => {
        g.fillStyle = 'rgba(30,30,50,0.25)'; g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x + ox, y + oy, r, 2.6, 5.8); g.stroke();
      });
    }
    grains(g, s, 900, 'rgba(255,255,255,0.4)', 'rgba(30,30,50,0.25)', 1, 2);
  },
};
function grains(g, s, n, light, dark, a, b) {
  for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? light : dark; const r = R(a, b); g.fillRect(Math.random() * s, Math.random() * s, r, r); }
}
function cracks(g, s, n, color) {
  g.strokeStyle = color; g.lineWidth = 1.3;
  for (let i = 0; i < n; i++) {
    const pts = [[Math.random() * s, Math.random() * s]];
    for (let k = 0; k < 4; k++) { const [x, y] = pts[pts.length - 1]; pts.push([x + R(-18, 18), y + R(-18, 18)]); }
    wrap(s, (ox, oy) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo : g.moveTo).call(g, x + ox, y + oy)); g.stroke(); });
  }
}
const microCache = {};
function micro(kind) {
  return microCache[kind] ??= canvasTex(256, (g, s) => { g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, s, s); MICRO[kind](g, s); });
}

// What each world gets
const LOOK = {
  snow:    { micro: 'snow',     macro: 0.22, detail: 0.5,  glint: 1.0, glintColor: 0xeaf6ff, relief: 0.75, sheen: 0.14 },
  dunes:   { micro: 'sand',     macro: 0.25, detail: 0.6,  glint: 0.45, glintColor: 0xfff1c8, relief: 0.7, sheen: 0.06 },
  junk:    { micro: 'dirt',     macro: 0.3,  detail: 0.65, glint: 0.15, glintColor: 0xd8e6ff, sheen: 0.05 },
  volcano: { micro: 'basalt',   macro: 0.3,  detail: 0.7,  glint: 0.35, glintColor: 0xffa050, sheen: 0.08, lava: 1 },
  candy:   { micro: 'sugar',    macro: 0.2,  detail: 0.5,  glint: 0.9, glintColor: 0xffffff },
  moon:    { micro: 'regolith', macro: 0.28, detail: 0.6,  glint: 0.35, glintColor: 0xe8ecff, relief: 0.8, clouds: 0, sheen: 0.06 },
};

/**
 * Add the extra detail to a ground or track material.
 * @param scale  how big the fine detail is (bigger number = smaller detail)
 */
export function enhanceSurface(mat, worldId, { scale = 0.55, track = false } = {}) {
  const L = LOOK[worldId] || LOOK.snow;
  const uniforms = {
    uMacro: { value: macro() }, uMicro: { value: micro(L.micro) },
    uMacroAmt: { value: L.macro }, uDetailAmt: { value: L.detail * (track ? 0.8 : 1) },
    uScale: { value: scale }, uGlint: { value: L.glint }, uGlintColor: { value: new THREE.Color(L.glintColor) },
    uRelief: { value: L.relief ?? 0.5 }, uCloudSh: { value: L.clouds ?? 1 }, uSheen: { value: L.sheen ?? 0.1 }, uLava: { value: L.lava ?? 0 }, uGlow: env.u.uGlow,
    uTime: surfaceTime, uSunDir: env.u.uSunDir, uRimCol: env.u.uRimCol,
  };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSurfPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vSurfPos;
uniform sampler2D uMacro, uMicro;
uniform float uMacroAmt, uDetailAmt, uScale, uGlint, uTime, uRelief, uCloudSh, uSheen, uLava, uGlow;
uniform vec3 uGlintColor, uSunDir, uRimCol;
float surfHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bumps(vec2 wp) { return texture2D(uMicro, wp * uScale * 0.18).r * 0.65 + texture2D(uMicro, wp * uScale * 0.71 + 0.5).r * 0.35; }
// one layer of glittering crystals
float glitter(vec2 wp, float size, float rare) {
  vec2 cell = floor(wp * size), f = fract(wp * size) - 0.5;
  float h = surfHash(cell);
  vec2 o = (vec2(surfHash(cell + 1.7), surfHash(cell + 5.3)) - 0.5) * 0.6;
  float shape = smoothstep(0.2, 0.0, length(f - o)) + 0.6 * smoothstep(0.035, 0.0, min(abs(f.x - o.x), abs(f.y - o.y))) * smoothstep(0.42, 0.0, length(f - o));
  float turn = sin(h * 80.0 + uTime * (0.8 + h * 2.0) + dot(cameraPosition.xz, vec2(1.3, 0.9)) * (0.6 + h) + cell.x * 0.7);
  return step(rare, h) * shape * pow(max(0.0, turn), 14.0);
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec2 wp = vSurfPos.xz;
  float m = texture2D(uMacro, wp * 0.011).r * 0.6 + texture2D(uMacro, wp * 0.037 + 0.3).r * 0.4;
  float d = bumps(wp);
  float dist = length(vSurfPos - cameraPosition);
  float fade = clamp(1.0 - dist / 70.0, 0.25, 1.0); // fine detail fades in the distance
  diffuseColor.rgb *= 1.0 + (m - 0.5) * 2.0 * uMacroAmt;
  diffuseColor.rgb *= 1.0 + (d - 0.5) * 2.0 * uDetailAmt * fade;
  // little ridges catch the light on the side of the sun
  vec2 toSun = normalize(uSunDir.xz + 0.0001);
  float near = clamp(1.0 - dist / 32.0, 0.0, 1.0);
  float ridge = (bumps(wp + toSun * 0.05) - d) * near;
  ridge += (texture2D(uMacro, (wp + toSun * 0.5) * 0.12).r - texture2D(uMacro, wp * 0.12).r) * 1.4 * clamp(1.0 - dist / 90.0, 0.0, 1.0);
  diffuseColor.rgb *= 1.0 - clamp(ridge * uRelief * 2.2, -0.16, 0.3) * vec3(1.0, 0.85, 0.5);
  // shadows of clouds drift over the mountain
  float cl = texture2D(uMacro, wp * 0.0042 + vec2(uTime * 0.0045, uTime * 0.002)).r * 0.65 + texture2D(uMacro, wp * 0.0097 - uTime * 0.003).r * 0.35;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.83, 1.0), smoothstep(0.5, 0.42, cl) * uCloudSh);
}`)
      .replace('#include <opaque_fragment>', `{
  float dist = length(vSurfPos - cameraPosition), near = clamp(1.0 - dist / 34.0, 0.0, 1.0);
  float sunlit = clamp(dot(reflectedLight.directDiffuse, vec3(0.5)), 0.12, 1.0);
  // crystals that sparkle as you ride past
  float g = glitter(vSurfPos.xz, 5.0, 0.86) * 1.4 + glitter(vSurfPos.xz * 1.31 + 7.0, 9.0, 0.8) + glitter(vSurfPos.xz * 0.77 - 3.0, 2.6, 0.93) * 2.0;
  outgoingLight += mix(uGlintColor, uRimCol, 0.3) * g * near * uGlint * sunlit * 3.2;
  // glowing cracks: orange spots give light
  if (uLava > 0.0) { float hot = smoothstep(0.12, 0.4, diffuseColor.r - diffuseColor.b * 1.6); outgoingLight += vec3(1.0, 0.32, 0.06) * hot * uGlow * (0.45 + 0.2 * sin(uTime * 1.7 + vSurfPos.x * 0.6 + vSurfPos.z * 0.4)) * clamp(1.2 - dist / 90.0, 0.2, 1.0); }
  // seen at a flat angle, the surface mirrors a little of the sky
  float flatly = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
  outgoingLight += uRimCol * flatly * uSheen;
}
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'surface2-' + worldId + (track ? '-t' : '');
  return mat;
}
