// The mood of the light: what time of day it is, the colors of the sky, the sun, the haze...
// Every material, the sky and the final picture read these numbers, so one change here recolors the whole world.
// On the mountain the mood changes while you ride: from day to golden hour, to a night full of northern lights,
// and on to a pink dawn.
import * as THREE from 'three';

const C = h => new THREE.Color(h);
const V = () => new THREE.Vector3();

// Shared by all shaders
export const env = {
  u: {
    uTime: { value: 0 },
    uTop: { value: C(0x2f86f0) }, uMid: { value: C(0x8ecbff) }, uLow: { value: C(0xe9f6ff) },
    uBand: { value: new THREE.Vector3(-0.24, -0.06, 0.2) }, // where in the sky those three colors are (height: -1..1)
    uFog: { value: C(0xd8eefe) },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },  // where the light comes from
    uDiscDir: { value: new THREE.Vector3(0, 0.1, -1) },                // where you see the sun in the sky
    uSunCol: { value: C(0xfff2dc) }, uDisc: { value: C(0xfff3c8) }, uDiscPow: { value: 1 },
    uCloudLit: { value: C(0xffffff) }, uCloudShade: { value: C(0xb9cdf0) }, uCloudAmt: { value: 0.5 },
    uStars: { value: 0 }, uAurora: { value: 0 },
    uGlow: { value: 1 },                                               // how strongly lamps, lava and crystals shine
    uRimCol: { value: C(0xdff0ff) }, uRimAmt: { value: 0.35 },
    uAmb: { value: C(0xffffff) },                                      // the overall brightness, for things without lighting of their own
    uMistCol: { value: C(0xeaf5ff) }, uMist: { value: 0.5 },
  },
  mood: null,
};

// ---------------------------------------------------------------------
//  Moods
// ---------------------------------------------------------------------
const DAY = {
  band: [-0.24, -0.06, 0.2],
  fogNear: 55, fogFar: 175,
  hemiPow: 1.25, sunPow: 2.7, fill: 0xcfe6ff, fillPow: 1.15,
  az: 0.36, el: 0.06,           // where the sun hangs (radians, right of straight ahead / above the horizon)
  lightAz: 1.0, lightEl: 0.82,  // where its light comes from
  disc: 0xfff0c0, discPow: 1,
  cloudLit: 0xffffff, cloudShade: 0xb4c9f2, cloudAmt: 0.5,
  stars: 0, aurora: 0, glow: 1,
  rim: 0xe4f3ff, rimAmt: 0.4,
  amb: 0xffffff,
  mist: 0.5,
  // the finishing touch on the final picture
  bloom: 0.55, rays: 0.5, expo: 1, sat: 1.1, contrast: 1.05, dark: 0xdde4ff, light: 0xfffaf0, vig: 0.3, scatter: 0.25,
};
/** A world's own mood, from its colors */
function worldMood(W, extra = {}) {
  return finish({
    ...DAY,
    top: W.colors[0], mid: W.colors[1], low: W.colors[2], fog: W.fog,
    hemiSky: W.hemi[0], hemiGround: W.hemi[1], sun: W.sun,
    mistCol: W.fog,
    ...(W.cloudColor ? { cloudLit: W.cloudColor, cloudShade: C(W.cloudColor).multiplyScalar(0.5).getHex() } : {}),
    ...W.look, ...extra,
  });
}
// hex colors become THREE.Colors
const COLORS = ['top', 'mid', 'low', 'fog', 'hemiSky', 'hemiGround', 'sun', 'fill', 'disc', 'cloudLit', 'cloudShade', 'rim', 'amb', 'mistCol', 'dark', 'light'];
function finish(m) {
  const o = { ...m };
  for (const k of COLORS) o[k] = C(m[k]);
  return o;
}

// Sneeuwberg: the times of day, and at how many meters they begin and end
const SNOW_DAY = {
  top: 0x1f6fe8, mid: 0x66b4ff, low: 0xd6efff, fog: 0xcfe8ff, mistCol: 0xe8f5ff,
  hemiSky: 0xcfe2ff, hemiGround: 0x8fabe6, sun: 0xfff0d2, sunPow: 2.25, hemiPow: 1.0, fillPow: 0.7,
  bloom: 0.4, rays: 0.28, scatter: 0.1, mist: 0.4, discPow: 0.75, sat: 1.18, contrast: 1.08, rimAmt: 0.3,
};
const SNOW_TIMES = {
  day: SNOW_DAY,
  golden: {
    top: 0x3a56d8, mid: 0xff8f86, low: 0xffd08a, fog: 0xffc0a8, mistCol: 0xffc8b0,
    hemiSky: 0xd4ccff, hemiGround: 0x8088f0, sun: 0xffc9a0, sunPow: 2.2, hemiPow: 1.15, fill: 0xff9fc8, fillPow: 0.7, contrast: 1.06,
    disc: 0xffb648, discPow: 1.2, el: 0.0, az: 0.3, lightEl: 0.5, lightAz: 1.1,
    cloudLit: 0xffe0b0, cloudShade: 0xc678b4, cloudAmt: 0.55,
    rim: 0xffc0a0, rimAmt: 0.4, glow: 1.4, amb: 0xfff0dc, mist: 0.7,
    bloom: 0.5, rays: 0.5, sat: 1.15, dark: 0xd0c4ff, light: 0xfff6f0, scatter: 0.3, vig: 0.34,
  },
  night: {
    top: 0x060a3a, mid: 0x1c2f8e, low: 0x4f78d8, fog: 0x3f5fb8, mistCol: 0x5f86e0,
    hemiSky: 0x8fa8ff, hemiGround: 0x3a3fa0, sun: 0xa8c6ff, sunPow: 1.75, hemiPow: 1.25, fill: 0x58e0c0, fillPow: 0.65,
    disc: 0xe8f2ff, discPow: 0.45, el: 0.09, az: -0.34, lightEl: 0.9, lightAz: 0.7,
    cloudLit: 0x6f8fe0, cloudShade: 0x26317e, cloudAmt: 0.25,
    stars: 1, aurora: 1, glow: 2.6, rim: 0x86ffd8, rimAmt: 0.55, amb: 0x9fb4f0, mist: 0.75,
    bloom: 0.9, rays: 0.15, sat: 1.15, dark: 0xb8c4ff, light: 0xe8f0ff, scatter: 0.12, vig: 0.45, expo: 1.08,
  },
  dawn: {
    top: 0x4a58d0, mid: 0xff8fc0, low: 0xffd9c8, fog: 0xf6c6e2, mistCol: 0xffd6ea,
    hemiSky: 0xffe0f0, hemiGround: 0x8f8fe0, sun: 0xffc6a8, sunPow: 2.5, hemiPow: 1.25, fill: 0xc9b8ff, fillPow: 1.0,
    disc: 0xffd0a0, discPow: 1.2, el: 0.01, az: 0.42, lightEl: 0.6, lightAz: 1.1,
    cloudLit: 0xffe6f2, cloudShade: 0xb98ae0, cloudAmt: 0.6, stars: 0.25,
    rim: 0xffc0dc, rimAmt: 0.6, glow: 1.5, amb: 0xfff0f6, mist: 0.8,
    bloom: 0.7, rays: 0.6, sat: 1.1, dark: 0xcfc4ff, light: 0xfff2ee, scatter: 0.4,
  },
};
const DAYTIMES = {
  snow: { cycle: 1250, times: SNOW_TIMES, stops: [[0, 'day'], [215, 'day'], [290, 'golden'], [470, 'golden'], [550, 'night'], [860, 'night'], [950, 'dawn'], [1110, 'dawn'], [1200, 'day'], [1250, 'day']] },
};

const made = {};
/** One named mood of a world (the first one if you don't say which) */
export function moodOf(W, name = null) {
  const T = DAYTIMES[W.id];
  const key = W.id + '.' + (name ?? '');
  return (made[key] ??= worldMood(W, T ? { ...SNOW_DAY, ...T.times[name ?? 'day'] } : {}));
}
function mix(a, b, k) {
  const o = {};
  for (const key in a) {
    const v = a[key], w = b[key];
    o[key] = v?.isColor ? v.clone().lerp(w, k) : Array.isArray(v) ? v.map((n, i) => n + (w[i] - n) * k) : typeof v === 'number' ? v + (w - v) * k : v;
  }
  return o;
}
/** The mood after so many meters */
export function moodAt(W, d) {
  const T = DAYTIMES[W.id];
  if (!T) return moodOf(W);
  const m = d % T.cycle;
  for (let i = 1; i < T.stops.length; i++) {
    const [d0, a] = T.stops[i - 1], [d1, b] = T.stops[i];
    if (m > d1) continue;
    if (a === b) return moodOf(W, a);
    const k = (m - d0) / (d1 - d0);
    return mix(moodOf(W, a), moodOf(W, b), k * k * (3 - 2 * k));
  }
  return moodOf(W);
}

const dirFrom = (az, el, out) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
/**
 * Make this the mood of everything.
 * @param lights  { hemi, sun, rim }: the lamps of the scene that's being drawn
 */
export function applyMood(m, { scene, hemi, sun, rim } = {}) {
  const u = env.u;
  env.mood = m;
  u.uTop.value.copy(m.top); u.uMid.value.copy(m.mid); u.uLow.value.copy(m.low);
  u.uBand.value.fromArray(m.band);
  u.uFog.value.copy(m.fog);
  u.uSunCol.value.copy(m.sun);
  dirFrom(m.az, m.el, u.uDiscDir.value);
  dirFrom(m.lightAz, m.lightEl, u.uSunDir.value);
  u.uDisc.value.copy(m.disc); u.uDiscPow.value = m.discPow;
  u.uCloudLit.value.copy(m.cloudLit); u.uCloudShade.value.copy(m.cloudShade); u.uCloudAmt.value = m.cloudAmt;
  u.uStars.value = m.stars; u.uAurora.value = m.aurora; u.uGlow.value = m.glow;
  u.uRimCol.value.copy(m.rim); u.uRimAmt.value = m.rimAmt;
  u.uAmb.value.copy(m.amb);
  u.uMistCol.value.copy(m.mistCol); u.uMist.value = m.mist;
  if (scene?.fog) { scene.fog.color.copy(m.fog); }
  if (hemi) { hemi.color.copy(m.hemiSky); hemi.groundColor.copy(m.hemiGround); hemi.intensity = m.hemiPow; }
  if (sun) { sun.color.copy(m.sun); sun.intensity = m.sunPow; }
  if (rim) { rim.color.copy(m.fill); rim.intensity = m.fillPow; }
}
/** Where the sunlight comes from, as an offset (for placing the lamp) */
export const sunOffset = (m, dist, out = V()) => dirFrom(m.lightAz, m.lightEl, out).multiplyScalar(dist);
