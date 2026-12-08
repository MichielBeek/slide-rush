// All the 3D objects on the mountain: sleds, trees, obstacles, scenery, signs.
// Built from simple shapes with cartoon (toon) materials.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];

/** A texture drawn in code: draw(ctx, w, h) */
export function makeTexture(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Shared materials
const M = {
  snow: toon(0xf4f9ff, { outlineColor: 0x9db4d6, thickness: 0.003 }),
  snowBright: toon(0xf7fbff, { outlineColor: 0x7f97bd }),
  wood: toon(0x8a5a33),
  woodLight: toon(0xc98b4e),
  woodEnd: toon(0xd9b07a, { outline: false }),
  bark: toon(0x7a5232),
  coal: toon(0x222226),
  rock: toon(0x8a93a3, { outlineColor: 0x2c3340 }),
  rockBlue: toon(0x7d8aa3, { outlineColor: 0x2c3340 }),
  rockWarm: toon(0x9a958f, { outlineColor: 0x33302c }),
};

// ---------------------------------------------------------------------
//  Sled (unchanged look)
// ---------------------------------------------------------------------
export function buildSled({ length: L, width: W }) {
  const g = new THREE.Group();
  const wood = toon(0xc98b4e);
  const red = toon(0xd8312f);
  const rope = toon(0xe7d3a8);
  const plankW = W / 3 - 0.015;
  for (let i = -1; i <= 1; i++) {
    g.add(mesh(new RoundedBoxGeometry(plankW, 0.045, L, 3, 0.018), wood, i * (plankW + 0.015), 0.22, 0));
  }
  const bars = L > 2 ? [-L * 0.36, 0, L * 0.36] : [-L * 0.32, L * 0.32];
  for (const z of bars) {
    g.add(mesh(new RoundedBoxGeometry(W + 0.04, 0.04, 0.08, 2, 0.015), wood, 0, 0.185, z));
  }
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.02);
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0.04, L / 2 + 0.02),
      new THREE.Vector3(x, 0.03, 0),
      new THREE.Vector3(x, 0.035, -L / 2 + 0.05),
      new THREE.Vector3(x, 0.12, -L / 2 - 0.1),
      new THREE.Vector3(x, 0.26, -L / 2 - 0.08),
      new THREE.Vector3(x, 0.27, -L / 2 + 0.06),
    ]);
    g.add(mesh(new THREE.TubeGeometry(path, 40, 0.025, 8, false), red));
    for (const z of [...bars, 0]) {
      g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), red, x, 0.11, z));
    }
  }
  const ropePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-W / 2 + 0.02, 0.27, -L / 2 + 0.04),
    new THREE.Vector3(-W * 0.2, 0.33, -L / 2 + 0.3),
    new THREE.Vector3(W * 0.2, 0.33, -L / 2 + 0.3),
    new THREE.Vector3(W / 2 - 0.02, 0.27, -L / 2 + 0.04),
  ]);
  g.add(mesh(new THREE.TubeGeometry(ropePath, 30, 0.012, 6, false), rope));
  g.userData.deckTop = 0.245;
  return g;
}

// ---------------------------------------------------------------------
//  Trees (several kinds, made once and then copied)
// ---------------------------------------------------------------------
function pine(leafColor) {
  const trunk = new THREE.CylinderGeometry(0.12, 0.16, 0.9, 8).translate(0, 0.15, 0);
  const leaves = [], caps = [];
  for (let i = 0; i < 3; i++) {
    const r = 1.0 - i * 0.25, h = 1.2 - i * 0.2, y = 0.8 + i * 0.6;
    leaves.push(new THREE.ConeGeometry(r, h, 8).translate(0, y, 0));
    caps.push(new THREE.ConeGeometry(r * 0.55, h * 0.45, 8).translate(0, y + h * 0.3, 0));
  }
  const g = new THREE.Group();
  g.add(mesh(trunk, M.bark));
  g.add(mesh(mergeGeometries(leaves), toon(leafColor, { outlineColor: 0x14402a })));
  g.add(mesh(mergeGeometries(caps), M.snow));
  return g;
}

function spruce() {
  const trunk = new THREE.CylinderGeometry(0.1, 0.14, 1.0, 8).translate(0, 0.2, 0);
  const leaves = [], caps = [];
  for (let i = 0; i < 5; i++) {
    const r = 0.75 - i * 0.13, h = 0.9, y = 0.75 + i * 0.55;
    leaves.push(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0));
    caps.push(new THREE.ConeGeometry(r * 0.6, h * 0.35, 7).translate(0, y + h * 0.33, 0));
  }
  const g = new THREE.Group();
  g.add(mesh(trunk, M.bark));
  g.add(mesh(mergeGeometries(leaves), toon(0x1f6e4c, { outlineColor: 0x0f3324 })));
  g.add(mesh(mergeGeometries(caps), M.snow));
  return g;
}

function bush() {
  const green = [], white = [];
  const blobs = [[0, 0.35, 0, 0.5], [0.4, 0.28, 0.1, 0.36], [-0.38, 0.26, -0.05, 0.34], [0.05, 0.3, 0.35, 0.3]];
  for (const [x, y, z, r] of blobs) {
    green.push(new THREE.SphereGeometry(r, 12, 9).translate(x, y, z));
    white.push(new THREE.SphereGeometry(r * 0.82, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.38).translate(x, y + r * 0.2, z));
  }
  const g = new THREE.Group();
  g.add(mesh(mergeGeometries(green), toon(0x3a8f5e, { outlineColor: 0x174a30 })));
  g.add(mesh(mergeGeometries(white), M.snow));
  return g;
}

function birch() {
  const g = new THREE.Group();
  const trunkMat = toon(0xf1ede4, { outlineColor: 0x5b564c });
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.6, 8).translate(0, 1.7, 0), trunkMat));
  const marks = [];
  for (let i = 0; i < 9; i++) {
    marks.push(new THREE.BoxGeometry(0.08, 0.03, 0.02).translate(0, 0.3 + i * 0.36, 0.1).rotateY(i * 1.7));
  }
  g.add(mesh(mergeGeometries(marks), toon(0x2a2a2e, { outline: false })));
  const branches = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.CylinderGeometry(0.025, 0.04, 1.0, 5).translate(0, 0.5, 0);
    b.rotateZ(0.8 + Math.random() * 0.3);
    b.rotateY(i * 1.3);
    b.translate(0, 1.6 + i * 0.4, 0);
    branches.push(b);
  }
  g.add(mesh(mergeGeometries(branches), trunkMat));
  // a few golden leaves that survived the winter
  const leaves = [];
  for (let i = 0; i < 6; i++) leaves.push(new THREE.SphereGeometry(rand(0.25, 0.4), 8, 6).translate(rand(-0.6, 0.6), rand(2.4, 3.6), rand(-0.6, 0.6)));
  g.add(mesh(mergeGeometries(leaves), toon(0xf2b84b, { outlineColor: 0x7a4f10 })));
  return g;
}

function deadTree() {
  const g = new THREE.Group();
  const geos = [new THREE.CylinderGeometry(0.1, 0.18, 2.6, 7).translate(0, 1.3, 0)];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.CylinderGeometry(0.03, 0.06, 0.9, 5).translate(0, 0.45, 0);
    b.rotateZ((i % 2 ? 1 : -1) * (0.7 + Math.random() * 0.3));
    b.rotateY(i * 0.9);
    b.translate(0, 1.2 + i * 0.35, 0);
    geos.push(b);
  }
  g.add(mesh(mergeGeometries(geos), toon(0x5e4632)));
  g.add(mesh(new THREE.SphereGeometry(0.16, 8, 6).scale(1.2, 0.5, 1.2).translate(0, 2.62, 0), M.snow));
  return g;
}

let treeProtos = null;
function treeProtosOnce() {
  if (!treeProtos) {
    treeProtos = [
      { w: 0.22, g: pine(0x2e8a5c) },
      { w: 0.16, g: pine(0x287a50) },
      { w: 0.12, g: pine(0x3f9c69) },
      { w: 0.24, g: spruce() },
      { w: 0.12, g: bush() },
      { w: 0.09, g: birch() },
      { w: 0.05, g: deadTree() },
    ];
  }
  return treeProtos;
}
/** A random tree for the scenery beside the track. */
export function randomTree() {
  const list = treeProtosOnce();
  let r = Math.random() * list.reduce((a, t) => a + t.w, 0);
  for (const t of list) { if ((r -= t.w) < 0) return t.g.clone(); }
  return list[0].g.clone();
}
/** A tree that stands on the track (pine or spruce only, so it's easy to read). */
export function trackTree() {
  const list = treeProtosOnce();
  return pick([list[0], list[1], list[3]]).g.clone();
}

// ---------------------------------------------------------------------
//  Obstacles
// ---------------------------------------------------------------------
export function buildSnowman(variant = Math.floor(Math.random() * 3)) {
  const g = new THREE.Group();
  const coal = M.coal;
  g.add(mesh(new THREE.SphereGeometry(0.55, 24, 18), M.snowBright, 0, 0.48, 0));
  g.add(mesh(new THREE.SphereGeometry(0.4, 24, 18), M.snowBright, 0, 1.12, 0));
  g.add(mesh(new THREE.SphereGeometry(0.28, 24, 18), M.snowBright, 0, 1.6, 0));
  const carrot = mesh(new THREE.ConeGeometry(0.05, 0.28, 12), toon(0xff8a1f), 0, 1.6, 0.36);
  carrot.rotation.x = Math.PI / 2;
  g.add(carrot);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), coal, s * 0.1, 1.68, 0.24));
    const stick = mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.6, 6), toon(0x6b4423), s * 0.55, 1.25, 0);
    stick.rotation.z = s * (variant === 1 ? -0.4 : -1.0); // variant 1 waves its arms up
    if (variant === 1) stick.position.y = 1.4;
    g.add(stick);
  }
  for (const y of [1.0, 1.15, 1.3]) g.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), coal, 0, y, 0.39 - Math.abs(y - 1.12) * 0.4));
  const scarfColor = [0xe23b3b, 0x2f6bff, 0x22a95a][variant];
  const scarf = mesh(new THREE.TorusGeometry(0.26, 0.06, 10, 24), toon(scarfColor), 0, 1.4, 0);
  scarf.rotation.x = Math.PI / 2;
  g.add(scarf);
  const tail = mesh(new RoundedBoxGeometry(0.12, 0.32, 0.04, 2, 0.02), toon(scarfColor), 0.14, 1.26, 0.26);
  tail.rotation.z = 0.2;
  g.add(tail);
  if (variant === 1) { // top hat
    g.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 20), coal, 0, 1.84, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 20), coal, 0, 2.0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 20), toon(0xe23b3b), 0, 1.89, 0));
  } else if (variant === 2) { // bucket hat
    const bucket = mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.24, 16), toon(0xff9f1c), 0, 1.92, 0);
    bucket.rotation.z = 0.25;
    g.add(bucket);
  }
  g.scale.setScalar(variant === 2 ? 0.85 : 1);
  return g;
}

export function buildRock() {
  const g = new THREE.Group();
  const cluster = Math.random() < 0.35;
  const mat = pick([M.rock, M.rockBlue, M.rockWarm]);
  const pieces = cluster ? [[0, 0, 0, 0.5], [0.55, 0, 0.2, 0.32], [-0.45, 0, -0.15, 0.28]] : [[0, 0, 0, 0.6]];
  for (const [x, , z, r] of pieces) {
    const rock = mesh(new THREE.IcosahedronGeometry(r, 0), mat, x, r * 0.37, z);
    rock.scale.set(rand(1.1, 1.35), rand(0.55, 0.75), 1);
    rock.rotation.y = Math.random() * Math.PI;
    g.add(rock);
    const cap = mesh(new THREE.SphereGeometry(r * 0.7, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), M.snow, x, r * 0.33, z);
    cap.scale.set(1.2, 0.8, 0.95);
    g.add(cap);
  }
  return g;
}

export function buildLog(double = false) {
  const g = new THREE.Group();
  // one log, or two side by side with a third on top
  const ys = double ? [0.22, 0.22, 0.6] : [0.22];
  const zs = double ? [-0.23, 0.23, 0] : [0];
  for (let i = 0; i < ys.length; i++) {
    const log = mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.6, 16), M.wood, 0, ys[i], zs[i]);
    log.rotation.z = Math.PI / 2;
    g.add(log);
    for (const s of [-1, 1]) {
      const end = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16), M.woodEnd, s * 1.305, ys[i], zs[i]);
      end.rotation.z = Math.PI / 2;
      g.add(end);
    }
  }
  const topY = double ? 0.82 : 0.44;
  g.add(mesh(new RoundedBoxGeometry(2.2, 0.08, 0.26, 2, 0.035), M.snow, 0, topY, 0));
  return g;
}

export function buildCrates(count = 1, { snow = true } = {}) {
  const g = new THREE.Group();
  const wood = toon(0xb57a42, { outlineColor: 0x4a2f14 });
  const slat = toon(0x8a5a2b, { outline: false });
  for (let i = 0; i < count; i++) {
    const y = 0.3 + i * 0.6;
    const c = mesh(new RoundedBoxGeometry(0.6, 0.6, 0.6, 2, 0.04), wood, i ? 0.06 : 0, y, 0);
    c.rotation.y = i ? 0.35 : 0;
    g.add(c);
    for (const s of [-1, 1]) {
      const p = mesh(new THREE.BoxGeometry(0.62, 0.07, 0.62), slat, i ? 0.06 : 0, y + s * 0.18, 0);
      p.rotation.y = c.rotation.y;
      g.add(p);
    }
  }
  if (snow) g.add(mesh(new RoundedBoxGeometry(0.56, 0.08, 0.56, 2, 0.035), M.snow, count > 1 ? 0.06 : 0, count * 0.6 + 0.02, 0));
  return g;
}

export function buildFence({ color = 0x9a6a3c, snow = true } = {}) {
  const g = new THREE.Group();
  const wood = toon(color, { outlineColor: new THREE.Color(color).multiplyScalar(0.4).getHex() });
  for (const x of [-1.15, 0, 1.15]) g.add(mesh(new RoundedBoxGeometry(0.1, 0.62, 0.1, 2, 0.02), wood, x, 0.31, 0));
  for (const y of [0.2, 0.42]) g.add(mesh(new RoundedBoxGeometry(2.5, 0.09, 0.05, 2, 0.02), wood, 0, y, 0.05));
  if (snow) g.add(mesh(new RoundedBoxGeometry(2.4, 0.05, 0.12, 2, 0.02), M.snow, 0, 0.49, 0.05));
  return g;
}

export function buildIgloo() {
  const g = new THREE.Group();
  const ice = toon(0xeaf6ff, { outlineColor: 0x6f93c2 });
  g.add(mesh(new THREE.SphereGeometry(1.3, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), ice));
  for (const y of [0.35, 0.7, 1.0]) {
    const r = Math.sqrt(1.3 * 1.3 - y * y);
    const ring = mesh(new THREE.TorusGeometry(r + 0.005, 0.012, 6, 40), toon(0xa9c8ec, { outline: false }), 0, y, 0);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = false;
    g.add(ring);
  }
  const tunnel = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 16, 1, false, 0, Math.PI), ice, 0, 0, 1.25);
  tunnel.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  g.add(tunnel);
  const door = mesh(new THREE.CircleGeometry(0.36, 16, 0, Math.PI), toon(0x1f3554, { outline: false }), 0, 0.01, 1.66);
  g.add(door);
  return g;
}

export function buildPenguin() {
  const g = new THREE.Group();
  const black = toon(0x1d2333, { outlineColor: 0x000000 });
  const white = toon(0xffffff, { outlineColor: 0x3a4660 });
  const orange = toon(0xff9a1f);
  const body = new THREE.Group();
  body.name = 'body';
  g.add(body);
  body.add(mesh(new THREE.SphereGeometry(0.32, 20, 16).scale(1, 1.35, 0.95), black, 0, 0.45, 0));
  body.add(mesh(new THREE.SphereGeometry(0.25, 20, 16).scale(1, 1.3, 0.7), white, 0, 0.4, 0.1));
  body.add(mesh(new THREE.SphereGeometry(0.23, 20, 16), black, 0, 0.92, 0.02));
  body.add(mesh(new THREE.SphereGeometry(0.15, 16, 12).scale(1.1, 0.9, 0.6), white, 0, 0.9, 0.12));
  const beak = mesh(new THREE.ConeGeometry(0.05, 0.14, 10), orange, 0, 0.88, 0.27);
  beak.rotation.x = Math.PI / 2;
  body.add(beak);
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), toon(0x111111, { outline: false }), s * 0.08, 0.97, 0.2));
    body.add(mesh(new THREE.SphereGeometry(0.012, 6, 5), toon(0xffffff, { outline: false, emissive: 0xffffff }), s * 0.08 + 0.012, 0.985, 0.232));
    const flipper = mesh(new THREE.SphereGeometry(0.16, 12, 10).scale(0.3, 1, 0.6), black, s * 0.32, 0.5, 0);
    flipper.name = s < 0 ? 'flipperL' : 'flipperR';
    flipper.rotation.z = s * 0.3;
    body.add(flipper);
    g.add(mesh(new THREE.SphereGeometry(0.09, 10, 8).scale(1, 0.4, 1.4), orange, s * 0.12, 0.04, 0.08));
  }
  // a tiny red scarf, for style
  const scarf = mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 20), toon(0xe23b3b), 0, 0.74, 0.02);
  scarf.rotation.x = Math.PI / 2;
  body.add(scarf);
  g.scale.setScalar(1.25);
  return g;
}

// A small snowdrift that gives a little hop
export function buildKicker(color = null) {
  const g = new THREE.Group();
  const mat = color == null ? M.snowBright : toon(color, { outlineColor: new THREE.Color(color).multiplyScalar(0.55).getHex() });
  const m = mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat, 0, -0.05, 0);
  m.scale.set(1.2, 0.5, 1.1);
  g.add(m);
  return g;
}

export function buildRamp({ color = 0x8fd0ff, outline = 0x2a6aa8, stripe = 0xffffff, flag = 0xff5a5a } = {}) {
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3, 0), new THREE.Vector2(3, 0.8)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: false });
  geo.rotateY(Math.PI / 2);
  geo.translate(-1.2, -0.15, 1.5);
  const g = new THREE.Group();
  g.add(mesh(geo, toon(color, { outlineColor: outline })));
  // stripes on the ramp
  for (const x of [-0.8, 0, 0.8]) {
    const s = mesh(new THREE.BoxGeometry(0.22, 0.02, 3.05), toon(stripe, { outline: false }), x, 0.27, 0);
    s.rotation.x = Math.atan2(0.8, 3);
    g.add(s);
  }
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), toon(0xffffff), s * 1.3, 1.15, -1.5));
    g.add(mesh(new THREE.BoxGeometry(0.02, 0.22, 0.32), toon(flag), s * 1.3, 1.53, -1.34));
  }
  return g;
}

const iceMat = toon(0xa6e2ff, { opacity: 0.85, emissive: 0x1a3a50 });
/** A flat oval patch that follows the bumps underneath it (ice, quicksand, oil...) */
export function buildIce(x0, z0, heightAt, mat = iceMat) {
  const geo = new THREE.RingGeometry(0.001, 1, 28, 5);
  geo.rotateX(-Math.PI / 2);
  geo.scale(2.2, 1, 3.4);
  const pos = geo.attributes.position;
  const h0 = heightAt(x0, z0);
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(x0 + pos.getX(i), z0 + pos.getZ(i)) - h0 + 0.05);
  geo.computeVertexNormals();
  const m = mesh(geo, mat);
  m.castShadow = false;
  const g = new THREE.Group();
  g.add(m);
  return g;
}

// ---------------------------------------------------------------------
//  Scenery beside the track
// ---------------------------------------------------------------------
export function buildMarker(color = 0xff7a1a, band = 0x222226) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), toon(color), 0, 0.6, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.18, 8), toon(band), 0, 0.85, 0));
  return g;
}

export function buildMound(color = 0xf2f7ff) {
  const m = mesh(new THREE.SphereGeometry(1, 14, 8), toon(color, { outline: false }), 0, -0.25, 0);
  m.scale.set(rand(0.8, 1.8), rand(0.4, 0.8), rand(0.8, 1.6));
  const g = new THREE.Group();
  g.add(m);
  return g;
}

export function buildCabin() {
  const g = new THREE.Group();
  const logs = toon(0x9a6136, { outlineColor: 0x3d230f });
  const dark = toon(0x6f4122);
  g.add(mesh(new RoundedBoxGeometry(3.2, 2.0, 2.6, 2, 0.08), logs, 0, 1.0, 0));
  for (let y = 0.25; y < 2; y += 0.35) g.add(mesh(new THREE.BoxGeometry(3.22, 0.04, 2.62), dark, 0, y, 0));
  // snowy roof
  for (const s of [-1, 1]) {
    const roof = mesh(new RoundedBoxGeometry(3.8, 0.2, 1.75, 2, 0.06), toon(0x7a3b2a), 0, 2.45, s * 0.72);
    roof.rotation.x = s * 0.6;
    g.add(roof);
    const snow = mesh(new RoundedBoxGeometry(3.85, 0.18, 1.7, 2, 0.08), M.snowBright, 0, 2.6, s * 0.78);
    snow.rotation.x = s * 0.6;
    g.add(snow);
  }
  g.add(mesh(new RoundedBoxGeometry(0.4, 0.9, 0.4, 2, 0.04), toon(0x8b8f99), 0.9, 3.0, -0.4)); // chimney
  const glow = toon(0xffd36b, { emissive: 0xc98a10, outline: false });
  for (const x of [-0.8, 0.8]) {
    g.add(mesh(new THREE.BoxGeometry(0.6, 0.5, 0.05), glow, x, 1.2, 1.31));
    g.add(mesh(new THREE.BoxGeometry(0.64, 0.06, 0.08), dark, x, 1.2, 1.33));
  }
  g.add(mesh(new RoundedBoxGeometry(0.7, 1.3, 0.08, 2, 0.03), dark, 0, 0.65, 1.32));
  return g;
}

export function buildSideFence(opts) {
  const g = buildFence(opts);
  g.scale.set(1.3, 1.1, 1);
  return g;
}

// Big soft mountains on the horizon (not affected by fog, so they stay visible)
export function buildMountains() {
  const g = new THREE.Group();
  const rockA = toon(0x9fb9dc, { outline: false }).clone();
  const rockB = toon(0x88a6d1, { outline: false }).clone();
  const snow = toon(0xf2f7ff, { outline: false }).clone();
  for (const m of [rockA, rockB, snow]) m.fog = false;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
    const r = 220 + Math.random() * 80;
    const h = 55 + Math.random() * 85, w = 50 + Math.random() * 50;
    const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 7), i % 2 ? rockA : rockB);
    m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    m.rotation.y = Math.random() * Math.PI;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.42, h * 0.42, 7), snow);
    cap.position.set(0, h * 0.29 + 0.5, 0);
    m.add(cap);
    g.add(m);
  }
  return g;
}

// Fluffy cartoon clouds
export function buildClouds(count = 14, color = 0xffffff) {
  const g = new THREE.Group();
  const mat = toon(color, { outline: false }).clone();
  mat.fog = false;
  for (let i = 0; i < count; i++) {
    const c = new THREE.Group();
    const n = 4 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(rand(6, 11), 12, 10), mat);
      s.position.set(k * 9 - n * 4.5, rand(-2, 3), rand(-3, 3));
      s.scale.y = 0.7;
      c.add(s);
    }
    const a = Math.random() * Math.PI * 2, r = rand(150, 240);
    c.position.set(Math.cos(a) * r, rand(55, 95), Math.sin(a) * r);
    c.rotation.y = Math.random() * Math.PI;
    c.userData.speed = rand(0.5, 1.5);
    g.add(c);
  }
  return g;
}

// ---------------------------------------------------------------------
//  Distance signs and milestone arches
// ---------------------------------------------------------------------
function labelTexture(text, { bg = '#2f6bff', fg = '#ffffff', w = 512, h = 160, font = 96 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, shade(bg, -0.25));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `800 ${font}px "Bricolage Grotesque", "Inter", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function shade(hex, amt) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
}

export function buildDistanceSign(meters) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), toon(0x6b4423), 0, 0.8, 0));
  const tex = labelTexture(`${meters} m`, { bg: '#ff7a1a', w: 320, h: 160, font: 84 });
  const board = new THREE.Group();
  board.add(mesh(new RoundedBoxGeometry(0.9, 0.45, 0.06, 2, 0.04), toon(0xffffff, { outlineColor: 0x6b3a10 }), 0, 0, 0));
  const face = new THREE.MeshBasicMaterial({ map: tex });
  face.userData.outlineParameters = { visible: false };
  face.userData.own = true;
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.38), face);
    p.position.z = s * 0.032;
    p.rotation.y = s > 0 ? 0 : Math.PI;
    board.add(p);
  }
  board.position.y = 1.55;
  g.add(board);
  return g;
}

const ARCH_COLORS = ['#2f6bff', '#7a4dff', '#ff4fa3', '#12c27e', '#ff9f1c'];
export function buildMilestoneArch(meters, width) {
  const g = new THREE.Group();
  const color = ARCH_COLORS[Math.floor(meters / 50) % ARCH_COLORS.length];
  const poleMat = toon(new THREE.Color(color).getHex());
  const stripe = toon(0xffffff, { outline: false });
  for (const s of [-1, 1]) {
    const x = s * width / 2;
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 5, 12), poleMat, x, 2.5, 0));
    for (let y = 0.6; y < 5; y += 1.0) g.add(mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.25, 12), stripe, x, y, 0));
    g.add(mesh(new THREE.SphereGeometry(0.3, 16, 12), toon(0xffd25a, { emissive: 0x6a4a00 }), x, 5.15, 0));
  }
  const bw = width * 0.62;
  g.add(mesh(new RoundedBoxGeometry(width + 0.4, 0.22, 0.3, 2, 0.08), poleMat, 0, 4.85, 0));
  const tex = labelTexture(`${meters} m`, { bg: color, w: 1024, h: 220, font: 150 });
  const board = mesh(new RoundedBoxGeometry(bw + 0.2, 1.35, 0.14, 3, 0.1), toon(0xffffff, { outlineColor: 0x0c1733 }), 0, 4.0, 0);
  g.add(board);
  const face = new THREE.MeshBasicMaterial({ map: tex });
  face.userData.outlineParameters = { visible: false };
  face.userData.own = true;
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(bw, 1.2), face);
    p.position.set(0, 4.0, s * 0.075);
    p.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(p);
  }
  // little flags along the top
  for (let i = 0; i < 9; i++) {
    const x = -width / 2 + (i + 0.5) * (width / 9);
    const f = mesh(new THREE.ConeGeometry(0.18, 0.4, 3), toon(new THREE.Color(ARCH_COLORS[i % ARCH_COLORS.length]).getHex(), { outline: false }), x, 4.55, 0.1);
    f.rotation.z = Math.PI;
    g.add(f);
  }
  return g;
}

// ---------------------------------------------------------------------
//  Gifts to collect
// ---------------------------------------------------------------------
const GIFT_COLORS = [[0xff4f7b, 0xffe066], [0x3d8bff, 0xffffff], [0x22c38e, 0xff5a5a], [0xa56bff, 0xffd23f], [0xffa41c, 0x3d8bff]];
const giftProtos = [];
// A soft glowing rim, brightest at the edges: makes a see-through glass bubble
function glassMaterial(color) {
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 color; varying vec3 vN; varying vec3 vV;
      void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(mix(color * 1.2, vec3(1.0), f * 0.3), f * 0.9 + 0.07); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  m.userData.outlineParameters = { visible: false };
  return m;
}

export function buildGift() {
  if (!giftProtos.length) {
    const shineMat = toon(0xffffff, { emissive: 0xffffff, outline: false, opacity: 0.75 });
    const sparkMat = toon(0xfff6b0, { emissive: 0xffe066, outline: false });
    for (const [box, ribbon] of GIFT_COLORS) {
      const g = new THREE.Group();
      const spin = new THREE.Group();
      spin.name = 'spin';
      g.add(spin);
      const rib = toon(ribbon, { outlineColor: new THREE.Color(ribbon).multiplyScalar(0.4).getHex(), emissive: new THREE.Color(ribbon).multiplyScalar(0.25).getHex() });
      spin.add(mesh(new RoundedBoxGeometry(0.42, 0.42, 0.42, 3, 0.06), toon(box, { emissive: new THREE.Color(box).multiplyScalar(0.3).getHex() }), 0, 0, 0));
      spin.add(mesh(new THREE.BoxGeometry(0.44, 0.44, 0.1), rib));
      spin.add(mesh(new THREE.BoxGeometry(0.1, 0.44, 0.44), rib));
      // a big glossy bow: two loops, a knot and two little tails
      for (const s of [-1, 1]) {
        const loop = mesh(new THREE.TorusGeometry(0.085, 0.032, 10, 18), rib, s * 0.085, 0.29, 0);
        loop.rotation.set(0, Math.PI / 2, s * 0.6);
        loop.scale.set(1, 1.25, 1);
        spin.add(loop);
        const tail = mesh(new THREE.BoxGeometry(0.05, 0.012, 0.16), rib, s * 0.07, 0.225, 0.12);
        tail.rotation.set(0.3, s * 0.5, 0);
        spin.add(tail);
      }
      spin.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), rib, 0, 0.25, 0));
      // shiny highlights on the box, like light reflecting off glossy paper
      const streak = mesh(new THREE.PlaneGeometry(0.07, 0.3), shineMat, -0.13, 0.02, 0.215);
      streak.rotation.z = 0.5;
      spin.add(streak);
      spin.add(mesh(new THREE.PlaneGeometry(0.035, 0.12), shineMat, -0.04, 0.1, 0.215).rotateZ(0.5));
      const topShine = mesh(new THREE.PlaneGeometry(0.06, 0.22), shineMat, -0.13, 0.214, -0.1);
      topShine.rotation.set(-Math.PI / 2, 0, 0.6);
      spin.add(topShine);
      // the glass bubble around it, with a bright reflection dot
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.43, 28, 20), glassMaterial(box));
      bubble.name = 'bubble';
      g.add(bubble);
      const dot = mesh(new THREE.SphereGeometry(0.05, 10, 8), shineMat, -0.2, 0.25, 0.3);
      dot.scale.set(1, 0.6, 0.3);
      g.add(dot);
      // a twinkling star next to it
      const star = mesh(new THREE.OctahedronGeometry(0.07), sparkMat, 0.32, 0.28, 0.1);
      star.name = 'twinkle';
      star.scale.set(0.5, 1.4, 0.5);
      g.add(star);
      g.userData.kind = 'gift';
      giftProtos.push(g);
    }
  }
  return pick(giftProtos).clone();
}
