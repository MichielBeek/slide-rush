// Snowy trees and the mountains on the horizon.
//
// Snowy nature: detailed pines heavy with snow, birches, and the mountain range on the horizon.
// Every tree is one painted mesh (see toon.js), so even with a lot of detail it's quick to draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, paintedMesh } from '../toon.js';
import { env } from './env.js';
import { NOISE_GLSL, SKY_GLSL, skyUniforms } from './sky.js';

const R = (a, b) => a + Math.random() * (b - a);
const C = h => new THREE.Color(h);
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------------
//  Pines
// ---------------------------------------------------------------------
/**
 * One "skirt" of branches: a drooping cone with a wavy edge.
 * @param to    how far down it reaches (0 = only the tip, 1 = all of it); a number, or a function of the angle
 * @param lift  moves it outward a bit (for the snow lying on top)
 */
function skirt({ r, h, y, lobes, seed, seg = 22, rows = 4, to = 1, lift = 0, under = true, depth = 0.16 }) {
  const pos = [], idx = [], info = []; // info: [how far down 0..1, is it the underside?]
  const wave = a => Math.cos(a * lobes + seed) * 0.5 + Math.cos(a * (lobes * 2 - 1) + seed * 2.3) * 0.22;
  const point = (a, t, inward = 0) => {
    const w = wave(a), out = r * Math.pow(t, 0.86) * (1 + w * 0.16 * t * t) * (1 - inward) + lift * Math.min(1, t * 3);
    const down = h * (t + 0.22 * t * t * t) + w * depth * t * t * h; // the tips of the branches hang down
    pos.push(Math.sin(a) * out, y - down + lift * 1.3 + inward * h * 0.28, Math.cos(a) * out);
  };
  for (let k = 0; k <= rows + (under ? 1 : 0); k++) for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, reach = typeof to === 'function' ? to(a) : to;
    if (k <= rows) { point(a, Math.max(0.001, (k / rows) * reach)); info.push([k / rows * reach, 0, wave(a)]); }
    else { point(a, reach, lift ? 0.1 : 0.62); info.push([reach, 1, wave(a)]); }
  }
  const all = rows + (under ? 1 : 0);
  for (let k = 0; k < all; k++) for (let i = 0; i < seg; i++) {
    const a = k * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { g, info };
}

/** A pine with snow on its branches. */
export function buildPine({ green = 0x2a8a60, layers = 4, height = 3.4, width = 1.15, snow = 0.62, lean = 0.05, seg = 22 } = {}) {
  const geos = [], dark = C(green).multiplyScalar(0.42).lerp(C(0x0d2a4a), 0.25), mid = C(green), tip = C(green).lerp(C(0xa8f0b0), 0.38);
  const line = [C(green).multiplyScalar(0.3).lerp(C(0x0b1c3a), 0.4).getHex(), 0.0034];
  const white = C(0xffffff), shade = C(0x9fbcf0), tmp = new THREE.Color();
  geos.push(paint(new THREE.CylinderGeometry(0.1, 0.19, height * 0.42, 9).translate(0, height * 0.14, 0), (x, y) => tmp.set(0x5c3a24).lerp(C(0x8a5a36), Math.max(0, y)), { outline: [0x2a180e, 0.003] }));
  const top = height, bottom = height * 0.2, gap = (top - bottom) / (layers + 0.35);
  for (let i = 0; i < layers; i++) { // from the bottom up
    const k = i / Math.max(1, layers - 1), y = bottom + gap * (i + 1.35), r = width * (1 - k * 0.66), h = gap * (1.5 - k * 0.12);
    const lobes = Math.round(9 - k * 3), seed = R(0, 6);
    const tx = Math.sin(i * 2.1) * lean * k, tz = Math.cos(i * 1.7) * lean * k;
    const leaf = skirt({ r, h, y, lobes, seed, seg });
    const at = leaf.info;
    paint(leaf.g, (x, yy, z, n) => {
      const [t, under, w] = at[n];
      if (under) return tmp.copy(dark).multiplyScalar(0.8);
      return tmp.copy(dark).lerp(mid, Math.min(1, t * 1.5)).lerp(tip, Math.max(0, t - 0.55) * 1.3 * (0.6 + w));
    }, { outline: line });
    geos.push(leaf.g.translate(tx, 0, tz));
    // snow: thick in the middle, running out in lobes along the branches
    const s2 = R(0, 6), reach = a => snow * (0.82 + 0.28 * (Math.cos(a * lobes + seed) * 0.5 + 0.5) + 0.12 * Math.cos(a * 3 + s2)) * (i === layers - 1 ? 1.12 : 1);
    const cap = skirt({ r, h, y, lobes, seed, seg, rows: 3, to: reach, lift: 0.045 });
    paint(cap.g, (x, yy, z, n) => tmp.copy(white).lerp(shade, cap.info[n][1] ? 1 : Math.max(0, cap.info[n][0] - 0.35) * 0.9), { outline: [0x7f9fd4, 0.0022] });
    geos.push(cap.g.translate(tx, 0, tz));
  }
  // a little blob of snow on the very top
  geos.push(paint(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.8, 1).translate(0, top + gap * 0.04, 0), white, { outline: [0x7f9fd4, 0.0022] }));
  const g = new THREE.Group();
  g.add(paintedMesh(geos, 0.0055));
  return g;
}

export function buildSnowBush() {
  const geos = [], tmp = new THREE.Color();
  for (const [x, y, z, r] of [[0, 0.35, 0, 0.5], [0.42, 0.27, 0.12, 0.36], [-0.4, 0.26, -0.05, 0.36], [0.05, 0.28, 0.4, 0.3], [-0.15, 0.25, 0.32, 0.26]]) {
    const b = new THREE.IcosahedronGeometry(r, 3), p = b.attributes.position;
    for (let i = 0; i < p.count; i++) { const n = 1 + 0.09 * Math.sin(p.getX(i) * 21 / r * 0.4 + 2) * Math.cos(p.getY(i) * 19 / r * 0.4) * Math.sin(p.getZ(i) * 17 / r * 0.4 + x * 9); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n); }
    b.computeVertexNormals();
    b.translate(x, y, z);
    geos.push(paint(b, (px, py) => tmp.set(0x1f6a48).lerp(C(0x58b87c), Math.max(0, Math.min(1, (py - y) / r * 0.6 + 0.45))), { outline: [0x12402e, 0.0032] }));
    geos.push(paint(new THREE.SphereGeometry(r * 0.94, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.4).translate(x, y + r * 0.14, z), (px, py) => tmp.set(0xffffff).lerp(C(0xb4cbf5), Math.max(0, 1 - (py - y) / r * 1.3)), { outline: [0x7f9fd4, 0.0022] }));
  }
  const g = new THREE.Group();
  g.add(paintedMesh(geos, 0.004));
  return g;
}

function branch(from, to, r0, r1) {
  const d = new THREE.Vector3().subVectors(to, from), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, 6).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(from.x, from.y, from.z);
}
export function buildBirch({ leaves = 0xf6b73c, bare = false } = {}) {
  const geos = [], tmp = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const H = R(3.2, 4.1), bend = R(-0.25, 0.25);
  const trunk = new THREE.CylinderGeometry(0.06, 0.14, H, 10, 14).translate(0, H / 2, 0), p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend * (p.getY(i) / H) ** 2);
  trunk.computeVertexNormals();
  // black bands in the white bark
  geos.push(paint(trunk, (x, y, z) => (bare ? tmp.set(0x6a5040).lerp(C(0x8f735c), y / H) : Math.sin(y * 9.3 + Math.sin(Math.atan2(z, x) * 2) * 1.3) > 0.78 ? tmp.set(0x35323a) : tmp.set(0xf7f1e6).lerp(C(0xcfd6ea), Math.max(0, x) * 4)), { outline: [0x4a4450, 0.003] }));
  const wood = bare ? 0x7c6250 : 0xe6dfd2;
  for (let i = 0; i < 7; i++) {
    const y = H * (0.4 + i * 0.085), a = i * 2.4 + R(-0.3, 0.3), L = R(0.6, 1.05) * (1.15 - i * 0.08), bx = bend * (y / H) ** 2;
    const tip = V(bx + Math.sin(a) * L, y + L * 0.7, Math.cos(a) * L);
    geos.push(paint(branch(V(bx, y, 0), tip, 0.045, 0.015), wood, { outline: [0x4a4450, 0.0026] }));
    if (bare) geos.push(paint(new THREE.SphereGeometry(0.07, 8, 6).scale(1.6, 0.6, 1.2).translate(tip.x * 0.7, (y + tip.y) / 2 + 0.07, tip.z * 0.7), 0xffffff, { outline: [0x7f9fd4, 0.002] }));
    else {
      const r = R(0.26, 0.42), hue = C(leaves).offsetHSL(R(-0.02, 0.015), 0, R(-0.04, 0.04));
      const b = new THREE.IcosahedronGeometry(r, 2), q = b.attributes.position;
      for (let k = 0; k < q.count; k++) { const n = 1 + 0.13 * Math.sin(q.getX(k) * 15 + i) * Math.cos(q.getY(k) * 14) * Math.sin(q.getZ(k) * 13); q.setXYZ(k, q.getX(k) * n, q.getY(k) * n * 0.85, q.getZ(k) * n); }
      b.computeVertexNormals();
      b.translate(tip.x, tip.y, tip.z);
      geos.push(paint(b, (px, py) => tmp.copy(hue).multiplyScalar(0.72).lerp(C(0xffe08a), Math.max(0, Math.min(0.9, (py - tip.y) / r * 0.5 + 0.35))), { outline: [0x7a4510, 0.003] }));
      geos.push(paint(new THREE.SphereGeometry(r * 0.8, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.33).translate(tip.x, tip.y + r * 0.16, tip.z), 0xffffff, { outline: [0x9fb4d8, 0.002] }));
    }
  }
  geos.push(paint(new THREE.SphereGeometry(0.28, 12, 8).scale(1.3, 0.4, 1.2).translate(0, 0.04, 0), 0xffffff));
  const g = new THREE.Group();
  g.add(paintedMesh(geos, 0.004));
  return g;
}

let kinds = null;
function treeKinds() {
  return (kinds ??= [
    { w: 0.17, g: buildPine({ green: 0x2c8f63, layers: 4, height: 3.3, width: 1.2 }), track: true },
    { w: 0.15, g: buildPine({ green: 0x23785a, layers: 5, height: 3.9, width: 1.15 }), track: true },
    { w: 0.13, g: buildPine({ green: 0x3aa06a, layers: 3, height: 2.5, width: 1.05, snow: 0.7 }), track: true },
    { w: 0.17, g: buildPine({ green: 0x1d6a58, layers: 6, height: 4.3, width: 0.88, snow: 0.58 }), track: true },
    { w: 0.1, g: buildPine({ green: 0x2a8468, layers: 4, height: 3.0, width: 1.1, snow: 0.98 }) }, // nearly all white
    { w: 0.11, g: buildSnowBush() },
    { w: 0.06, g: buildBirch() },
    { w: 0.05, g: buildBirch({ leaves: 0xff8a4a }) },
    { w: 0.06, g: buildBirch({ bare: true }) },
  ]);
}
/** A random tree for the scenery beside the track. */
export function randomTree() {
  const list = treeKinds();
  let r = Math.random() * list.reduce((a, t) => a + t.w, 0);
  for (const t of list) { if ((r -= t.w) < 0) return t.g.clone(); }
  return list[0].g.clone();
}
/** A tree that stands on the track (pines only, so it's easy to read). */
export const trackTree = () => pick(treeKinds().filter(t => t.track)).g.clone();
/** Simpler pines for the deep forest further away */
export const forestTrees = () => [
  buildPine({ green: 0x2a8460, layers: 3, height: 3.6, width: 1.15, seg: 9 }),
  buildPine({ green: 0x1f6c58, layers: 4, height: 4.4, width: 1.0, seg: 9 }),
];

// ---------------------------------------------------------------------
//  The mountains on the horizon
// ---------------------------------------------------------------------
/**
 * A ring of craggy, snow-capped peaks, with its own light and haze so it always fits the time of day.
 * Two ranges: dark wooded hills in front, big snowy peaks behind.
 */
export function buildMountainRange({ rock = [0x5f7fc0, 0x7f9bd4], snow = 0xffffff, snowShade = 0xa9c2f2, wood = [0x2f6a78, 0x4a8f8a], gapAt = null } = {}) {
  const pos = [], col = [], far = [], tmp = new THREE.Color();
  const h2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { // smooth random bumps
    const xi = Math.floor(x), yi = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi);
    return (h2(xi, yi) * (1 - u) + h2(xi + 1, yi) * u) * (1 - v) + (h2(xi, yi + 1) * (1 - u) + h2(xi + 1, yi + 1) * u) * v;
  };
  const ridged = (x, y) => { let s = 0, a = 0.5; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(noise(x, y) * 2 - 1)); x = x * 2.1 + 5; y = y * 2.1 + 3; a *= 0.5; } return s; };
  function range({ r0, r1, rings, seg, peaks, heightOf, colorOf, f }) {
    const P = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i < seg; i++) {
      const a = ((i + (j % 2) * 0.5) / seg) * Math.PI * 2, r = r0 + (r1 - r0) * (j / rings) + (h2(i, j + 9) - 0.5) * 5;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r;
      let h = 0;
      for (const p of peaks) { // pointed mountains with ridges running down
        const dx = x - p.x, dz = z - p.z, th = Math.atan2(dx, dz);
        const d = Math.hypot(dx, dz) / p.w * (1 + 0.2 * Math.sin(th * 5 + p.s) + 0.1 * Math.sin(th * 9 + p.s * 2));
        if (d < 1) h = Math.max(h, p.h * Math.pow(1 - d, 1.15));
      }
      h = heightOf(h, x, z, j / rings);
      P.push([x, h, z]);
    }
    const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
    const face = (i, j, k) => {
      const [p, q, s] = [P[i], P[j], P[k]];
      A.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); B.set(s[0] - p[0], s[1] - p[1], s[2] - p[2]);
      N.crossVectors(A, B).normalize();
      const x = (p[0] + q[0] + s[0]) / 3, y = (p[1] + q[1] + s[1]) / 3, z = (p[2] + q[2] + s[2]) / 3;
      colorOf(tmp, x, y, z, N.y);
      for (const t of [p, q, s]) { pos.push(...t); col.push(tmp.r, tmp.g, tmp.b); far.push(f); }
    };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg;
      if (j % 2) { face(a, d, b); face(a, c, d); const _ = 0; } else { face(a, c, b); face(b, c, d); }
    }
  }
  // the big peaks: a few heroes, the rest lower, so the skyline goes up and down
  const peaks = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + R(-0.09, 0.09), r = R(228, 292), hero = i % 5 === 2;
    let h = hero ? R(104, 128) : R(58, 94);
    if (gapAt != null) { const off = Math.atan2(Math.sin(a - gapAt), Math.cos(a - gapAt)); h *= 1 - 0.5 * Math.exp(-((off / 0.2) ** 2)); } // low where the sun hangs
    peaks.push({ x: Math.sin(a) * r, z: -Math.cos(a) * r, h, w: h * R(0.72, 0.95), s: R(0, 6) });
  }
  const rk = rock.map(C), sn = C(snow), sh = C(snowShade), wd = wood.map(C);
  range({
    r0: 190, r1: 335, rings: 20, seg: 230, peaks, f: 1,
    heightOf: (h, x, z, t) => Math.max(0, h + (ridged(x * 0.03, z * 0.03) - 0.5) * 20 * Math.min(1, h / 30) + 6 * Math.sin(t * Math.PI)),
    colorOf: (c, x, y, z, up) => {
      const line = 38 + ridged(x * 0.045 + 9, z * 0.045) * 30;
      if (y > line || up > 0.83 && y > 26) c.copy(sn).lerp(sh, Math.max(0, 0.85 - up) * 1.3 * noise(x * 0.2, z * 0.2));
      else c.copy(rk[0]).lerp(rk[1], noise(x * 0.08, z * 0.08 + y * 0.05)).lerp(sn, up > 0.72 ? 0.45 : 0);
    },
  });
  // wooded hills in front of them
  const hills = [];
  for (let i = 0; i < 34; i++) { const a = R(0, Math.PI * 2), r = R(160, 205), h = R(14, 34); hills.push({ x: Math.sin(a) * r, z: -Math.cos(a) * r, h, w: h * R(1.3, 2), s: R(0, 6) }); }
  range({
    r0: 138, r1: 222, rings: 12, seg: 200, peaks: hills, f: 0,
    heightOf: (h, x, z, t) => (h > 0 ? h + (ridged(x * 0.06, z * 0.06) - 0.4) * 9 * Math.min(1, h / 8) : -2) * Math.min(1, t * 5),
    colorOf: (c, x, y, z, up) => { c.copy(wd[0]).lerp(wd[1], noise(x * 0.12, z * 0.12)).lerp(sn, Math.max(0, up - 0.55) * 0.9 * noise(x * 0.3 + 4, z * 0.3) + Math.max(0, y - 16) / 60); },
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aFar', new THREE.Float32BufferAttribute(far, 1));
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    fog: false, vertexColors: true, side: THREE.DoubleSide,
    uniforms: { uSunDir: env.u.uSunDir, uDiscDir: env.u.uDiscDir, uSunCol: env.u.uSunCol, uMid: env.u.uMid, uLow: env.u.uLow, uMistCol: env.u.uMistCol, uMist: env.u.uMist, uAmb: env.u.uAmb, uTime: env.u.uTime },
    vertexShader: `
      attribute float aFar;
      varying vec3 vC, vN, vP; varying float vFar;
      void main() {
        vC = color; vFar = aFar; vP = position;
        vN = normalize(normal / vec3(1.9, 0.95, 1.9)); // (the whole ring gets stretched wider)
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uSunDir, uDiscDir, uSunCol, uMid, uLow, uMistCol, uAmb;
      uniform float uMist, uTime;
      varying vec3 vC, vN, vP; varying float vFar;
      ${NOISE_GLSL}
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vN : -vN);
        float l = dot(n, normalize(uSunDir * vec3(1.0, 0.7, 1.0) + vec3(0.25, 0.0, 0.1)));
        float lit = smoothstep(-0.1, 0.02, l) * 0.45 + smoothstep(0.3, 0.42, l) * 0.35; // cartoon light in two steps
        vec3 shade = mix(uMid, uMistCol, 0.35) * 0.72 * uAmb;
        vec3 c = vC * mix(shade, uSunCol * 1.12, lit);
        // the further away and the lower, the more it melts into the mist
        float low = smoothstep(62.0, 0.0, vP.y + (vnoise(vP.xz * 0.03 + uTime * 0.04) - 0.5) * 16.0);
        c = mix(c, mix(uLow, uMistCol, 0.6), clamp(0.12 + vFar * 0.14 + low * uMist * (0.5 + 0.35 * vFar), 0.0, 0.94));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.outlineParameters = { visible: false };
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  const g = new THREE.Group();
  g.add(m);
  g.userData.dispose = () => { geo.dispose(); mat.dispose(); };
  return g;
}

// ---------------------------------------------------------------------
//  Clouds you can fly past
// ---------------------------------------------------------------------
let cloudMat = null;
function cloudMaterial() {
  if (cloudMat) return cloudMat;
  cloudMat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uSunDir: env.u.uSunDir, uDiscDir: env.u.uDiscDir, uDisc: env.u.uDisc, uDiscPow: env.u.uDiscPow, uCloudLit: env.u.uCloudLit, uCloudShade: env.u.uCloudShade },
    vertexShader: `varying vec3 vN, vD; varying float vY;
      void main() { vN = normalize(mat3(modelMatrix) * normal); vY = position.y; vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSunDir, uDiscDir, uDisc, uCloudLit, uCloudShade; uniform float uDiscPow;
      varying vec3 vN, vD; varying float vY;
      void main() {
        vec3 n = normalize(vN), d = normalize(vD);
        float l = dot(n, normalize(uSunDir + vec3(0.0, 0.5, 0.0))) + vY * 0.03;
        vec3 c = mix(uCloudShade, uCloudLit, smoothstep(-0.25, -0.1, l) * 0.45 + smoothstep(0.2, 0.32, l) * 0.55);
        // a silver (or golden) lining near the sun
        float edge = pow(1.0 - abs(dot(n, d)), 2.0);
        c += uDisc * uDiscPow * edge * pow(max(0.0, dot(d, uDiscDir)), 6.0) * 0.9;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  cloudMat.userData.outlineParameters = { visible: false };
  return cloudMat;
}
export function buildFluffyClouds(count = 14) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const n = 7 + Math.floor(Math.random() * 6), L = n * 4.4, puffs = [];
    for (let k = 0; k < n; k++) {
      const u = (k / (n - 1)) * 2 - 1, r = R(4.5, 8) * (1.15 - 0.65 * u * u);
      puffs.push(new THREE.SphereGeometry(r, 14, 10).scale(1.1, 0.82, 1).translate(u * L, r * 0.35 + R(-0.6, 1.4), R(-3, 3)));
      if (Math.abs(u) < 0.6) puffs.push(new THREE.SphereGeometry(r * 0.8, 14, 10).translate(u * L + R(-3, 3), r * 1.05, R(-3, 3)));
    }
    const geo = mergeGeometries(puffs), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) if (p.getY(k) < -1.5) p.setY(k, -1.5 - (p.getY(k) + 1.5) * -0.12); // flat bottoms
    geo.computeVertexNormals();
    const c = new THREE.Mesh(geo, cloudMaterial());
    const holder = new THREE.Group(), a = (i / count) * Math.PI * 2 + R(-0.2, 0.2), r = R(170, 270);
    c.position.set(Math.sin(a) * r, R(58, 92), -Math.cos(a) * r);
    c.rotation.y = -a + R(-0.3, 0.3);
    c.scale.setScalar(R(0.7, 1.25));
    holder.add(c);
    holder.userData.speed = R(0.6, 1.4);
    g.add(holder);
  }
  g.userData.own = true;
  return g;
}

// ---------------------------------------------------------------------
//  Ice that mirrors the sky
// ---------------------------------------------------------------------
let iceMat = null;
export function iceMaterial() {
  if (iceMat) return iceMat;
  iceMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    uniforms: skyUniforms({ uAmb: env.u.uAmb, uSunDir: env.u.uSunDir, uSunCol: env.u.uSunCol }),
    vertexShader: `varying vec2 vE; varying vec3 vW, vN;
      void main() { vE = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uAmb, uSunDir, uSunCol; varying vec2 vE; varying vec3 vW, vN;
      ${SKY_GLSL}
      // thin white cracks inside the ice
      float crack(vec2 p) {
        vec2 i = floor(p); float a = 9.0, b = 9.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 c = i + vec2(x, y), o = c + 0.15 + 0.7 * vec2(hash21(c), hash21(c + 8.3)); float d = length(p - o);
          if (d < a) { b = a; a = d; } else if (d < b) b = d;
        }
        return b - a;
      }
      void main() {
        float r = length(vE) + (vnoise(vW.xz * 2.2) - 0.5) * 0.22;
        vec3 d = normalize(vW - cameraPosition);
        vec3 n = normalize(vN + vec3(vnoise(vW.xz * 3.0) - 0.5, 0.0, vnoise(vW.xz * 3.0 + 9.0) - 0.5) * 0.12);
        float f = 0.22 + 0.78 * pow(1.0 - max(0.0, dot(n, -d)), 2.0);
        vec3 m = skyColor(normalize(reflect(d, n)), 0.0);
        vec2 deep = vW.xz + d.xz * 0.35; // looking a bit into the ice
        vec3 base = mix(vec3(0.10, 0.42, 0.78), vec3(0.45, 0.82, 1.0), vnoise(deep * 0.7)) * uAmb;
        float c1 = smoothstep(0.05, 0.0, crack(vW.xz * 0.8)), c2 = smoothstep(0.05, 0.0, crack(deep * 1.1 + 3.0)) * 0.4;
        vec3 col = mix(base, m, f * 0.85);
        col += (c1 * 0.5 + c2) * uAmb * 0.6;
        col += uSunCol * pow(max(0.0, dot(reflect(d, n), uSunDir)), 60.0) * 1.6;
        float streak = smoothstep(0.75, 0.95, vnoise(vec2(vW.x * 0.5 + vW.z * 0.5, (vW.x - vW.z) * 0.08) * 2.0));
        col += streak * 0.22 * uAmb;
        float frost = smoothstep(0.72, 0.95, r);
        col = mix(col, vec3(0.93, 0.98, 1.0) * uAmb, frost * 0.85);
        gl_FragColor = vec4(col, smoothstep(1.02, 0.9, r) * 0.96);
        #include <colorspace_fragment>
      }`,
  });
  iceMat.userData.outlineParameters = { visible: false };
  return iceMat;
}
