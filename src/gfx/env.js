// Time of day, light and color mood.
//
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
  hemiSky: 0xcfe2ff, hemiGround: 0x8fabe6, sun: 0xfff0d2, sunPow: 2.1, hemiPow: 0.95, fillPow: 0.6,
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
// The other worlds. Same rhythm: an ordinary day, a colorful evening, a special night and a fresh morning.
const DUNE_TIMES = {
  day: {
    top: 0x1e78d8, mid: 0x6fbdf0, low: 0xffe2a8, fog: 0xf0d09a, mistCol: 0xf5dcae, hemiSky: 0xd8e4ff, hemiGround: 0xc08a58, sun: 0xffe6b8,
    sunPow: 2.15, hemiPow: 0.95, fillPow: 0.5, fill: 0xffdcb0, cloudAmt: 0.25, cloudShade: 0xe0c4a0, bloom: 0.35, rays: 0.3, scatter: 0.12, discPow: 0.9, rim: 0xfff0c8, rimAmt: 0.25,
    dark: 0xe4d8f4, light: 0xfff6e4, sat: 1.15, contrast: 1.08,
  },
  golden: { // a blazing red sunset
    top: 0x4a2a8c, mid: 0xf0603c, low: 0xffb84a, fog: 0xe88a50, mistCol: 0xf09a5a, hemiSky: 0xd0a0d8, hemiGround: 0x8a4a68, sun: 0xff9a50,
    sunPow: 2.3, hemiPow: 1.0, fill: 0xc070e0, fillPow: 0.6, disc: 0xff7a30, discPow: 1.1, el: 0.0, az: 0.28, lightEl: 0.4, lightAz: 1.15,
    cloudLit: 0xffc078, cloudShade: 0x9a3a70, cloudAmt: 0.5, rim: 0xffb070, rimAmt: 0.4, amb: 0xffd8b8, mist: 0.6, bloom: 0.5, rays: 0.5, scatter: 0.3, dark: 0xccb0f0, light: 0xfff0dc, vig: 0.36,
  },
  night: { // a cool blue desert night, with a moon and a sky full of stars
    top: 0x070b34, mid: 0x233078, low: 0x7a68b0, fog: 0x4a4a90, mistCol: 0x5c5aa0, hemiSky: 0x8a9cf0, hemiGround: 0x54407a, sun: 0xb8ccff,
    sunPow: 1.6, hemiPow: 1.15, fill: 0xff9a60, fillPow: 0.35, disc: 0xfff4dc, discPow: 0.45, el: 0.09, az: -0.34, lightEl: 0.9, lightAz: 0.7,
    cloudAmt: 0.1, cloudLit: 0x5a68b8, cloudShade: 0x262c68, stars: 1, glow: 2.2, rim: 0xa8c0ff, rimAmt: 0.4, amb: 0xa0a8e0, bloom: 0.7, rays: 0.1, scatter: 0.08, dark: 0xbcc0ff, light: 0xf0ecff, vig: 0.42, sat: 1.15,
  },
  dawn: {
    top: 0x3f78d0, mid: 0xffb0a0, low: 0xffe6b8, fog: 0xf4c4a8, mistCol: 0xf8d0b8, hemiSky: 0xffdce0, hemiGround: 0xb0809a, sun: 0xffcf9c,
    sunPow: 2.1, hemiPow: 1.0, fill: 0xd0b0ff, fillPow: 0.5, disc: 0xffd890, discPow: 1, el: 0.01, az: 0.42, lightEl: 0.5, lightAz: 1.15,
    cloudLit: 0xfff0dc, cloudShade: 0xd08aa8, cloudAmt: 0.45, rim: 0xffd8b0, rimAmt: 0.4, amb: 0xfff0e4, bloom: 0.45, rays: 0.4, scatter: 0.22, dark: 0xd4c8ff, light: 0xfff6ee,
  },
};
const JUNK_TIMES = {
  day: { // hazy and dusty
    top: 0x4d86bc, mid: 0xa8bcc0, low: 0xeccfa0, fog: 0xcdb794, mistCol: 0xd8c4a0, hemiSky: 0xd4dcec, hemiGround: 0x7a6858, sun: 0xffe0b4,
    sunPow: 2.15, hemiPow: 1.0, fillPow: 0.5, cloudAmt: 0.6, cloudLit: 0xf4ead8, cloudShade: 0x9a9488, bloom: 0.35, rays: 0.3, scatter: 0.12, discPow: 0.8, rim: 0xffecc8, rimAmt: 0.25, dark: 0xdcdcf0, light: 0xfff6e8, sat: 1.15, contrast: 1.08,
  },
  golden: { // orange smog
    top: 0x5a4a6e, mid: 0xd08048, low: 0xffc45a, fog: 0xb88858, mistCol: 0xc89a60, hemiSky: 0xd8b8c0, hemiGround: 0x6a5060, sun: 0xffb060,
    sunPow: 2.2, hemiPow: 1.05, fill: 0x60b0c0, fillPow: 0.5, disc: 0xff9a38, discPow: 1, el: 0.01, az: 0.28, lightEl: 0.45, lightAz: 1.1,
    cloudLit: 0xf8b870, cloudShade: 0x6a4a5e, cloudAmt: 0.7, rim: 0xffc080, rimAmt: 0.4, amb: 0xffe0c0, mist: 0.7, bloom: 0.5, rays: 0.5, scatter: 0.28, dark: 0xc8c8f0, light: 0xfff2dc, vig: 0.36,
  },
  night: { // factory lights: teal and green
    top: 0x06141e, mid: 0x123844, low: 0x3a8a74, fog: 0x285850, mistCol: 0x34705e, hemiSky: 0x7ac0c0, hemiGround: 0x3a4a5a, sun: 0xa8e8d8,
    sunPow: 1.6, hemiPow: 1.2, fill: 0xff8a3a, fillPow: 0.7, disc: 0xeafff0, discPow: 0.4, el: 0.09, az: -0.34, lightEl: 0.9, lightAz: 0.7,
    cloudLit: 0x4a8a78, cloudShade: 0x16343a, cloudAmt: 0.5, stars: 0.6, glow: 2.4, rim: 0x80ffc0, rimAmt: 0.4, amb: 0x90bcb0, mist: 0.7, bloom: 0.7, rays: 0.1, scatter: 0.08, dark: 0xb0e0e0, light: 0xecfff0, vig: 0.42, sat: 1.12,
  },
  dawn: {
    top: 0x5a88b8, mid: 0xe8a888, low: 0xf8e0b8, fog: 0xd4b8a4, mistCol: 0xdcc4b0, hemiSky: 0xf0dce0, hemiGround: 0x88788a, sun: 0xffd4a8,
    sunPow: 2.1, hemiPow: 1.05, fill: 0xa8c0f0, fillPow: 0.5, disc: 0xffd8a0, discPow: 0.9, el: 0.01, az: 0.42, lightEl: 0.55, lightAz: 1.1,
    cloudLit: 0xffe8d8, cloudShade: 0xa08494, cloudAmt: 0.6, rim: 0xffd8b8, rimAmt: 0.35, amb: 0xfff0e8, bloom: 0.45, rays: 0.4, scatter: 0.2, dark: 0xd0d0f4, light: 0xfff6ee,
  },
};
const VOLCANO_TIMES = {
  day: { // smoldering
    top: 0x2c1a3a, mid: 0x8a3a38, low: 0xff9a50, fog: 0x7a4440, mistCol: 0x9a5848, hemiSky: 0xe8b8b0, hemiGround: 0x7a3c40, sun: 0xffc498,
    sunPow: 2.3, hemiPow: 1.3, fill: 0xff5a28, fillPow: 0.8, disc: 0xffb060, discPow: 0.7, el: 0.03, cloudLit: 0xc0705a, cloudShade: 0x3a2430, cloudAmt: 0.6, glow: 1.9,
    rim: 0xff8a50, rimAmt: 0.4, amb: 0xe8c0b0, mist: 0.6, bloom: 0.65, rays: 0.3, scatter: 0.15, dark: 0xd8c0e8, light: 0xfff0e0, sat: 1.15, contrast: 1.1, vig: 0.38,
  },
  golden: { // everything glows red
    top: 0x1c0a1e, mid: 0xa01e1e, low: 0xff5a24, fog: 0x702824, mistCol: 0xa83a28, hemiSky: 0xe08080, hemiGround: 0x782428, sun: 0xff8a58,
    sunPow: 2.0, hemiPow: 1.0, fill: 0xff4a18, fillPow: 1.0, disc: 0xff5a28, discPow: 0.9, el: 0.02, lightEl: 0.5, cloudLit: 0xff6a40, cloudShade: 0x4a1420, cloudAmt: 0.65, glow: 2.4,
    rim: 0xff7040, rimAmt: 0.5, amb: 0xe8a898, mist: 0.75, bloom: 0.75, rays: 0.4, scatter: 0.22, dark: 0xd8b0d8, light: 0xfff0e0, sat: 1.15, vig: 0.42,
  },
  night: { // pitch-black sky, only the lava gives light
    top: 0x050309, mid: 0x1c0e26, low: 0x7a2a28, fog: 0x32202e, mistCol: 0x5a2a30, hemiSky: 0x9088c0, hemiGround: 0x702c2c, sun: 0xb0b0f0,
    sunPow: 1.7, hemiPow: 1.5, fill: 0xff5a20, fillPow: 1.1, disc: 0xffd8c0, discPow: 0.35, el: 0.09, az: -0.34, cloudLit: 0x6a3038, cloudShade: 0x180c18, cloudAmt: 0.5, stars: 0.5, glow: 3,
    rim: 0xff7840, rimAmt: 0.55, amb: 0x98808c, mist: 0.7, bloom: 0.9, rays: 0.1, scatter: 0.06, dark: 0xc8b8f0, light: 0xffeedc, sat: 1.18, vig: 0.45,
  },
  dawn: { // ash clouds and a pale sun
    top: 0x4a4258, mid: 0xa07068, low: 0xf0b880, fog: 0x8c6a64, mistCol: 0xa88078, hemiSky: 0xe0c8c8, hemiGround: 0x705058, sun: 0xffd0a0,
    sunPow: 2.0, hemiPow: 1.05, fill: 0xff7a48, fillPow: 0.6, disc: 0xffd8a0, discPow: 0.8, el: 0.02, az: 0.42, cloudLit: 0xd8a898, cloudShade: 0x5a4450, cloudAmt: 0.7, glow: 1.8,
    rim: 0xffb080, rimAmt: 0.4, amb: 0xecd0c4, mist: 0.75, bloom: 0.55, rays: 0.35, scatter: 0.18, dark: 0xd4c8e8, light: 0xfff2e6, vig: 0.36,
  },
};
const CANDY_TIMES = {
  day: {
    top: 0x58a8ff, mid: 0xa8d4ff, low: 0xffd8f0, fog: 0xffcbe8, mistCol: 0xffdcf0, hemiSky: 0xf0dcff, hemiGround: 0xd890c8, sun: 0xfff0d8,
    sunPow: 1.95, hemiPow: 0.95, fill: 0xffb0e0, fillPow: 0.4, cloudLit: 0xfff4fc, cloudShade: 0xf0a8d8, cloudAmt: 0.5, disc: 0xfff0b8, discPow: 0.7, bloom: 0.35, rays: 0.25, scatter: 0.08, rim: 0xffe0f8, rimAmt: 0.25, dark: 0xe8d4fc, light: 0xfffafc, sat: 1.2, contrast: 1.1, mist: 0.4,
  },
  golden: { // cotton-candy sunset
    top: 0x7a4ae0, mid: 0xff6fb8, low: 0xffc890, fog: 0xff9fc8, mistCol: 0xffb0d0, hemiSky: 0xe8b8ff, hemiGround: 0xa868d8, sun: 0xffc0a8,
    sunPow: 1.95, hemiPow: 1.0, fill: 0xff80d0, fillPow: 0.5, disc: 0xffa860, discPow: 1, el: 0.0, az: 0.28, lightEl: 0.5, lightAz: 1.1,
    cloudLit: 0xffd8c0, cloudShade: 0xc860c0, cloudAmt: 0.6, rim: 0xffb0d8, rimAmt: 0.4, amb: 0xffe4f0, mist: 0.55, bloom: 0.5, rays: 0.45, scatter: 0.22, dark: 0xd8bcff, light: 0xfff2f4, vig: 0.34,
  },
  night: { // a magical violet night with lights in the sky
    top: 0x1a0a52, mid: 0x5a2a9c, low: 0xe070c8, fog: 0x8a50b8, mistCol: 0xa860c8, hemiSky: 0xb898ff, hemiGround: 0x7a3ca8, sun: 0xc8c0ff,
    sunPow: 1.45, hemiPow: 1.15, fill: 0x50e8ff, fillPow: 0.6, disc: 0xfff0fa, discPow: 0.45, el: 0.09, az: -0.34, lightEl: 0.9, lightAz: 0.7,
    cloudLit: 0xc080e0, cloudShade: 0x4a2488, cloudAmt: 0.3, stars: 1, aurora: 0.8, glow: 2.4, rim: 0x80f0ff, rimAmt: 0.45, amb: 0xc0a0e8, mist: 0.6, bloom: 0.75, rays: 0.1, scatter: 0.08, dark: 0xccb8ff, light: 0xfcf0ff, vig: 0.42, sat: 1.18,
  },
  dawn: { // mint and peach
    top: 0x60b8d8, mid: 0xa8ecd8, low: 0xffe0b8, fog: 0xf0dcd0, mistCol: 0xf8e4d4, hemiSky: 0xe4f4f0, hemiGround: 0xd0a0c8, sun: 0xffdcb8,
    sunPow: 1.9, hemiPow: 0.95, fill: 0xb0ffe0, fillPow: 0.4, disc: 0xffe0a0, discPow: 0.9, el: 0.01, az: 0.42, lightEl: 0.6, lightAz: 1.1,
    cloudLit: 0xfffaf0, cloudShade: 0xa0d8d0, cloudAmt: 0.55, rim: 0xd8fff0, rimAmt: 0.35, amb: 0xfcf4f0, bloom: 0.45, rays: 0.35, scatter: 0.16, dark: 0xd4d8ff, light: 0xfffaf4,
  },
};
const MOON_TIMES = {
  day: { // hard white sunlight in a black sky
    top: 0x02030f, mid: 0x0a1030, low: 0x28305c, fog: 0x2a3052, mistCol: 0x39406a, hemiSky: 0xa8b4e8, hemiGround: 0x3c3c5c, sun: 0xfffaf0,
    sunPow: 2.2, hemiPow: 0.85, fill: 0x5a78d8, fillPow: 0.5, cloudAmt: 0, stars: 1, disc: 0xfff8e8, discPow: 0.6, el: 0.07, amb: 0xdfe4ff, mist: 0.35, glow: 1.8, bloom: 0.5, rays: 0.25, scatter: 0.05, rim: 0xb0c8ff, rimAmt: 0.35, dark: 0xc8ccf8, light: 0xffffff, sat: 1.1, contrast: 1.1, vig: 0.38,
  },
  golden: { // the light of the Earth: everything blue
    top: 0x020818, mid: 0x0c2a58, low: 0x2a78b8, fog: 0x1e4878, mistCol: 0x3068a0, hemiSky: 0x80c0ff, hemiGround: 0x284878, sun: 0xb8e0ff,
    sunPow: 1.9, hemiPow: 1.1, fill: 0x40e0e8, fillPow: 0.6, cloudAmt: 0, stars: 1, disc: 0xd8f0ff, discPow: 0.5, el: 0.07, amb: 0xb0d4f8, glow: 2.2, bloom: 0.65, rays: 0.2, scatter: 0.06, rim: 0x80e0ff, rimAmt: 0.45, dark: 0xb8d0ff, light: 0xf0fbff, sat: 1.15, vig: 0.4,
  },
  night: { // a violet nebula
    top: 0x0a0424, mid: 0x3a1468, low: 0x9838a0, fog: 0x482468, mistCol: 0x6a3488, hemiSky: 0xb090ff, hemiGround: 0x542868, sun: 0xd8c0ff,
    sunPow: 1.6, hemiPow: 1.1, fill: 0xff5ac0, fillPow: 0.6, cloudAmt: 0.35, cloudLit: 0x8a3cb0, cloudShade: 0x2a1458, stars: 1, aurora: 0.9, disc: 0xffe8ff, discPow: 0.35, el: 0.09, az: -0.34, amb: 0xb8a0e0, glow: 2.8, bloom: 0.8, rays: 0.1, scatter: 0.05, rim: 0xff90e8, rimAmt: 0.45, dark: 0xc8b4ff, light: 0xfcf0ff, sat: 1.18, vig: 0.42,
  },
  dawn: { // the sun comes back, golden
    top: 0x050412, mid: 0x2a1c3a, low: 0xb87848, fog: 0x584858, mistCol: 0x806460, hemiSky: 0xc0b0d8, hemiGround: 0x504458, sun: 0xffd8a0,
    sunPow: 2.1, hemiPow: 0.95, fill: 0x7080e0, fillPow: 0.5, cloudAmt: 0, stars: 0.8, disc: 0xffd890, discPow: 0.9, el: 0.02, az: 0.42, lightEl: 0.5, lightAz: 1.1, amb: 0xe8d8d8, glow: 1.8, bloom: 0.55, rays: 0.4, scatter: 0.12, rim: 0xffd8a0, rimAmt: 0.4, dark: 0xc8c4f4, light: 0xfff6e8, vig: 0.38,
  },
};
const DAY_STOPS = [[0, 'day'], [215, 'day'], [290, 'golden'], [470, 'golden'], [550, 'night'], [860, 'night'], [950, 'dawn'], [1110, 'dawn'], [1200, 'day'], [1250, 'day']];
const DAYTIMES = {};
for (const [id, times] of Object.entries({ snow: SNOW_TIMES, dunes: DUNE_TIMES, junk: JUNK_TIMES, volcano: VOLCANO_TIMES, candy: CANDY_TIMES, moon: MOON_TIMES })) {
  DAYTIMES[id] = { cycle: 1250, times, stops: DAY_STOPS };
}

const made = {};
/** One named mood of a world (the first one if you don't say which) */
export function moodOf(W, name = null) {
  const T = DAYTIMES[W.id];
  const key = W.id + '.' + (name ?? '');
  return (made[key] ??= worldMood(W, T ? { ...T.times.day, ...T.times[name ?? 'day'] } : {}));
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
