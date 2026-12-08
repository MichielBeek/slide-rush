// Volcano world: dark rock, glowing lava cracks, basalt pillars, rolling boulders and lizards.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';
import { mesh, rand, pick, makeTexture } from './props.js';

const o = c => new THREE.Color(c).multiplyScalar(0.33).getHex();
const T = (c, opts = {}) => toon(c, { outlineColor: o(c), ...opts });
const glow = (c = 0xff7a1a, e = 0xff4a00) => toon(c, { emissive: e, outline: false });

export const LAVA = { low: 0x3b2f36, high: 0x75656a, piste: 0x9a8a8c, mound: 0x4e4248 };
const rockMats = [0x4a3e44, 0x5a4c52, 0x3e3438].map(c => T(c, { outlineColor: 0x140c10 }));

/** Little glowing cracks stuck onto a surface */
function cracks(g, r, y, n = 5) {
  const m = glow(0xffa040, 0xff5a00);
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const c = mesh(new THREE.BoxGeometry(rand(0.2, 0.45) * r * 2, 0.035, 0.05), m, Math.cos(a) * r * 0.92, y + rand(-0.3, 0.3) * r, Math.sin(a) * r * 0.92);
    c.rotation.set(rand(-0.5, 0.5), -a, rand(-0.8, 0.8));
    c.castShadow = false;
    g.add(c);
  }
}

// ---------------------------------------------------------------------
//  Scenery
// ---------------------------------------------------------------------
export function buildLavaRock() {
  const g = new THREE.Group();
  const cluster = Math.random() < 0.4;
  const pieces = cluster ? [[0, 0, 0.55], [0.6, 0.2, 0.35], [-0.5, -0.15, 0.3]] : [[0, 0, rand(0.5, 0.75)]];
  for (const [x, z, r] of pieces) {
    const m = mesh(new THREE.DodecahedronGeometry(r, 0), pick(rockMats), x, r * 0.45, z);
    m.scale.set(rand(1, 1.3), rand(0.7, 1.05), rand(0.9, 1.2));
    m.rotation.y = Math.random() * 3;
    g.add(m);
    const c = new THREE.Group(); c.position.set(x, 0, z); cracks(c, r, r * 0.45, 3); g.add(c);
  }
  return g;
}

export function buildCharredTree() {
  const g = new THREE.Group();
  const bark = T(0x2a2024, { outlineColor: 0x0a0608 });
  const h = rand(2.2, 3.2);
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.2, h, 7), bark, 0, h / 2, 0));
  for (let i = 0; i < 4; i++) {
    const y = h * rand(0.45, 0.9), a = (i / 4) * Math.PI * 2 + rand(-0.4, 0.4), len = rand(0.5, 1.0);
    const b = mesh(new THREE.CylinderGeometry(0.03, 0.07, len, 5), bark, Math.cos(a) * len * 0.4, y + len * 0.3, Math.sin(a) * len * 0.4);
    b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    g.add(b);
  }
  // a few glowing embers on the trunk
  const e = glow();
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.04, 6, 4), e, rand(-0.08, 0.08), rand(0.3, h * 0.8), 0.16));
  return g;
}

export function buildLavaVent() {
  const g = new THREE.Group();
  const pts = [[0.9, 0], [0.75, 0.25], [0.45, 0.6], [0.32, 0.75], [0.22, 0.7]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(pts, 10), pick(rockMats)));
  g.add(mesh(new THREE.CircleGeometry(0.3, 14).rotateX(-Math.PI / 2), glow(0xffb040, 0xff6a00), 0, 0.72, 0));
  // a puff of smoke
  const smoke = toon(0x8a7d80, { outline: false, opacity: 0.75 });
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.22 + i * 0.08, 10, 8), smoke, rand(-0.1, 0.1), 1.0 + i * 0.35, rand(-0.1, 0.1)));
  return g;
}

export function buildCrystals() {
  const g = new THREE.Group();
  const mats = [toon(0xff5a3c, { emissive: 0x6a1000, outlineColor: 0x3a0a04 }), toon(0xffa040, { emissive: 0x6a3000, outlineColor: 0x3a1a04 })];
  for (let i = 0; i < 5; i++) {
    const h = rand(0.4, 1.1);
    const c = mesh(new THREE.ConeGeometry(0.12, h, 5), pick(mats), rand(-0.3, 0.3), h / 2, rand(-0.3, 0.3));
    c.rotation.set(rand(-0.4, 0.4), 0, rand(-0.4, 0.4));
    g.add(c);
  }
  g.add(mesh(new THREE.DodecahedronGeometry(0.3, 0).scale(1.3, 0.5, 1.2), pick(rockMats), 0, 0.08, 0));
  return g;
}

// ---------------------------------------------------------------------
//  Obstacles
// ---------------------------------------------------------------------
/** Tall stack of six-sided basalt columns */
export function buildBasalt() {
  const g = new THREE.Group();
  const mats = [T(0x3a3238), T(0x4a4046), T(0x332b30)];
  const cols = [[0, 0, 2.4], [0.32, 0.12, 1.8], [-0.28, 0.18, 1.5], [0.05, -0.3, 2.0]];
  for (const [x, z, h] of cols) {
    const hh = h * rand(0.85, 1.1);
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.24, hh, 6), pick(mats), x, hh / 2, z));
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 6), glow(0xff8a3d, 0xff4a00), x, hh + 0.01, z));
  }
  return g;
}

/** A stone idol with glowing eyes */
export function buildIdol(variant = 0) {
  const g = new THREE.Group();
  const stone = T([0x6a5a5e, 0x5a4c52, 0x7a6a6c][variant % 3]);
  const dark = toon(0x2a2024, { outline: false });
  g.add(mesh(new RoundedBoxGeometry(0.8, 0.3, 0.7, 2, 0.06), stone, 0, 0.15, 0));
  g.add(mesh(new RoundedBoxGeometry(0.62, 1.5, 0.55, 3, 0.12), stone, 0, 1.05, 0));
  g.add(mesh(new RoundedBoxGeometry(0.72, 0.16, 0.6, 2, 0.05), stone, 0, 1.55, 0.03)); // brow
  const eye = glow(0xffd060, 0xff8a00);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.16, 0.1, 0.02), eye, s * 0.15, 1.42, 0.28));
    g.add(mesh(new RoundedBoxGeometry(0.1, 0.35, 0.2, 2, 0.04), stone, s * 0.36, 1.05, 0.05)); // ears
  }
  g.add(mesh(new RoundedBoxGeometry(0.16, 0.32, 0.16, 2, 0.05), stone, 0, 1.2, 0.3)); // nose
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.06, 0.02), dark, 0, 0.92, 0.28)); // mouth
  if (variant === 1) g.add(mesh(new THREE.ConeGeometry(0.34, 0.4, 6), T(0xff5a3c), 0, 2.0, 0)); // a hat of crystal
  return g;
}

export function buildMagmaRock(cluster = false) {
  const g = new THREE.Group();
  const pieces = cluster ? [[-0.4, 0, 0.42], [0.42, 0.1, 0.4], [0, -0.3, 0.3]] : [[0, 0, 0.5]];
  for (const [x, z, r] of pieces) {
    const m = mesh(new THREE.IcosahedronGeometry(r, 0), pick(rockMats), x, r * 0.55, z);
    m.scale.set(1.15, 0.8, 1.05);
    m.rotation.y = Math.random() * 3;
    g.add(m);
    const c = new THREE.Group(); c.position.set(x, 0, z); cracks(c, r, r * 0.55, 4); g.add(c);
  }
  return g;
}

export function buildCharredLog(double = false) {
  const g = new THREE.Group();
  const ys = double ? [0.22, 0.22, 0.6] : [0.22];
  const zs = double ? [-0.23, 0.23, 0] : [0];
  const bark = T(0x2a2024, { outlineColor: 0x0a0608 });
  const ember = glow(0xff9a3c, 0xff5000);
  for (let i = 0; i < ys.length; i++) {
    const log = mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.6, 9), bark, 0, ys[i], zs[i]);
    log.rotation.z = Math.PI / 2;
    g.add(log);
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.CircleGeometry(0.19, 12), ember, s * 1.302, ys[i], zs[i]);
      e.rotation.y = s * Math.PI / 2;
      g.add(e);
    }
    for (let k = 0; k < 4; k++) g.add(mesh(new THREE.BoxGeometry(0.25, 0.03, 0.03), ember, rand(-1, 1), ys[i] + 0.2, zs[i] + rand(-0.1, 0.1)));
  }
  return g;
}

/** Shiny black obsidian blocks */
export function buildObsidian(count = 1) {
  const g = new THREE.Group();
  const mat = toon(0x2a1f3a, { outlineColor: 0x0a0612 });
  const shine = toon(0x8a6ac8, { outline: false, emissive: 0x2a1a4a });
  for (let i = 0; i < count; i++) {
    const b = mesh(new RoundedBoxGeometry(0.66, 0.6, 0.66, 2, 0.04), mat, 0, 0.3 + i * 0.62, 0);
    b.rotation.y = rand(-0.3, 0.3);
    g.add(b);
    const s = mesh(new THREE.BoxGeometry(0.3, 0.05, 0.01), shine, -0.1, 0.42 + i * 0.62, 0.335);
    s.rotation.z = 0.6;
    b.add(s); s.position.set(-0.1, 0.12, 0.335);
  }
  return g;
}

export function buildLavaWall() {
  const g = new THREE.Group();
  const stones = [];
  for (let i = 0; i < 7; i++) stones.push(new THREE.DodecahedronGeometry(0.28, 0).scale(1.2, 0.85, 0.8).translate(-1.1 + i * 0.37, 0.24, rand(-0.04, 0.04)));
  g.add(mesh(mergeGeometries(stones), T(0x4a3e44)));
  g.add(mesh(new THREE.BoxGeometry(2.4, 0.05, 0.06), glow(), 0, 0.46, 0.12));
  // a little warning sign
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), T(0x2a2024), 1.25, 0.4, 0));
  const sign = mesh(new THREE.CircleGeometry(0.17, 3), T(0xffd23f, { outlineColor: 0x1b1238 }), 1.25, 0.88, 0.04);
  sign.rotation.z = Math.PI / 2;
  g.add(sign);
  return g;
}

/** A small volcano with a bubbling lava top */
export function buildMiniVolcano() {
  const g = new THREE.Group();
  const pts = [[1.45, 0], [1.25, 0.35], [0.85, 1.0], [0.55, 1.55], [0.42, 1.6]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(pts, 12), T(0x5a4c52)));
  g.add(mesh(new THREE.CircleGeometry(0.45, 16).rotateX(-Math.PI / 2), glow(0xffb040, 0xff6a00), 0, 1.52, 0));
  // lava drips down the side
  const lava = glow(0xff7a1a, 0xff4000);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const d = mesh(new THREE.CapsuleGeometry(0.09, 0.7, 4, 6), lava, Math.cos(a) * 0.72, 1.18, Math.sin(a) * 0.72);
    d.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
    g.add(d);
  }
  return g;
}

export function buildBoulder() {
  const g = new THREE.Group();
  const ball = new THREE.Group();
  ball.name = 'ball';
  ball.position.y = 0.5;
  g.add(ball);
  ball.add(mesh(new THREE.DodecahedronGeometry(0.5, 1), T(0x4a3e44, { outlineColor: 0x140c10 })));
  cracks(ball, 0.5, 0, 7);
  return g;
}

export function buildLizard() {
  const g = new THREE.Group();
  const skin = T(0xff7a3c);
  const spot = toon(0xffd23f, { outline: false });
  const black = toon(0x1a1014, { outline: false });
  g.add(mesh(new THREE.CapsuleGeometry(0.1, 0.36, 6, 10).rotateX(Math.PI / 2), skin, 0, 0.12, 0));
  g.add(mesh(new THREE.SphereGeometry(0.11, 12, 10).scale(1, 0.8, 1.25), skin, 0, 0.17, 0.27));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), toon(0xffffff, { outline: false }), s * 0.07, 0.24, 0.32));
    g.add(mesh(new THREE.SphereGeometry(0.022, 6, 5), black, s * 0.075, 0.245, 0.35));
    for (const z of [-0.12, 0.12]) g.add(mesh(new THREE.CapsuleGeometry(0.03, 0.1, 4, 5).rotateZ(Math.PI / 2), skin, s * 0.13, 0.05, z));
  }
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), spot, rand(-0.05, 0.05), 0.21, -0.1 + i * 0.1));
  const tail = mesh(new THREE.ConeGeometry(0.07, 0.45, 8).rotateX(-Math.PI / 2), skin, 0.05, 0.1, -0.42);
  tail.rotation.y = 0.4;
  g.add(tail);
  g.scale.setScalar(1.6);
  return g;
}

export function buildForgeHut() {
  const g = new THREE.Group();
  const stone = T(0x5a4c52);
  g.add(mesh(new THREE.CylinderGeometry(1.5, 1.7, 1.8, 10), stone, 0, 0.9, 0));
  g.add(mesh(new THREE.ConeGeometry(1.9, 1.3, 10), T(0x2a2024), 0, 2.45, 0));
  const light = glow(0xffc860, 0xff8a00);
  g.add(mesh(new RoundedBoxGeometry(0.6, 1.0, 0.1, 2, 0.05), light, 0, 0.55, 1.55));
  for (const a of [-0.8, 0.8]) g.add(mesh(new THREE.BoxGeometry(0.35, 0.35, 0.1), light, Math.sin(a) * 1.58, 1.15, Math.cos(a) * 1.58).rotateY(a));
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.0, 8), stone, 0.6, 3.0, 0));
  const smoke = toon(0x8a7d80, { outline: false, opacity: 0.7 });
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.25 + i * 0.1, 10, 8), smoke, 0.6 + i * 0.15, 3.7 + i * 0.4, 0));
  return g;
}

// Big volcanoes with glowing tops and smoke columns on the horizon
export function buildVolcanoHorizon() {
  const g = new THREE.Group();
  const nofog = m => { const c = m.clone(); c.fog = false; return c; };
  const mats = [0x4a3238, 0x5a3a3e, 0x3e2a30].map(c => nofog(toon(c, { outline: false })));
  const lava = nofog(toon(0xff7a1a, { emissive: 0xff4a00, outline: false }));
  const smoke = nofog(toon(0x6a5458, { outline: false }));
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
    const r = 220 + Math.random() * 80;
    const h = rand(40, 95), w = rand(50, 90);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.18, w, h, 9), mats[i % 3]);
    m.position.set(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r);
    g.add(m);
    if (i % 3 === 0) {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.17, w * 0.17, 1.5, 9), lava);
      top.position.y = h / 2;
      m.add(top);
      for (let k = 0; k < 4; k++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(w * (0.16 + k * 0.05), 10, 8), smoke);
        s.position.set(k * 4, h / 2 + 8 + k * 12, 0);
        m.add(s);
      }
      // a lava river down the side
      const river = new THREE.Mesh(new THREE.BoxGeometry(3, h * 0.9, 1), lava);
      river.position.set(0, 0, w * 0.55);
      river.rotation.x = -0.45;
      m.add(river);
    }
  }
  return g;
}

let lavaTex = null;
export function lavaCrustMaterial() {
  lavaTex ??= makeTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#ff6a1a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffb040';
    for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 8, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = '#3a1a10'; c.lineWidth = 5;
    for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(Math.random() * w, Math.random() * h); for (let k = 0; k < 4; k++) c.lineTo(Math.random() * w, Math.random() * h); c.stroke(); }
  });
  return toon(0xffffff, { map: lavaTex, outline: false, emissive: 0x5a1a00 });
}

// Dark ground with glowing cracks
export function volcanoGroundTexture() {
  return makeTexture(256, 256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 300; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(40,20,30,0.25)' : 'rgba(255,255,255,0.3)'; g.fillRect(Math.random() * s, Math.random() * s, 3, 3); }
    g.strokeStyle = 'rgba(255,120,40,0.9)'; g.lineWidth = 2.5;
    for (let i = 0; i < 7; i++) {
      g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += rand(-30, 30); y += rand(-30, 30); g.lineTo(x, y); }
      g.stroke();
    }
  }, 20, 20);
}
export function volcanoPisteTexture() {
  return makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(60,40,50,0.14)';
    for (let y = 0; y < s; y += 16) g.fillRect(0, y, s, 5);
    for (let i = 0; i < 120; i++) { g.fillStyle = Math.random() < 0.6 ? 'rgba(50,30,40,0.25)' : 'rgba(255,140,60,0.35)'; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  });
}
