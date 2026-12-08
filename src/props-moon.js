// Moon world: grey craters, glowing crystals, rockets, a lunar lander, hopping aliens and the Earth in the sky.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';
import { mesh, rand, pick, makeTexture } from './props.js';

const o = c => new THREE.Color(c).multiplyScalar(0.35).getHex();
const T = (c, opts = {}) => toon(c, { outlineColor: o(c), ...opts });

export const MOON = { low: 0x6a6d80, high: 0xcfd1dc, piste: 0xbfc2cf, mound: 0xa4a7b6 };
const rockMats = [0x8a8d9c, 0x9a9dac, 0x7a7d8c].map(c => T(c, { outlineColor: 0x2a2c3a }));
const white = T(0xf2f4f8, { outlineColor: 0x3a3e5a });

// ---------------------------------------------------------------------
//  Scenery
// ---------------------------------------------------------------------
export function buildMoonRock() {
  const g = new THREE.Group();
  const cluster = Math.random() < 0.4;
  const pieces = cluster ? [[0, 0, 0.5], [0.55, 0.2, 0.32], [-0.45, -0.1, 0.28]] : [[0, 0, rand(0.45, 0.7)]];
  for (const [x, z, r] of pieces) {
    const m = mesh(new THREE.DodecahedronGeometry(r, 1), pick(rockMats), x, r * 0.4, z);
    m.scale.set(rand(1, 1.3), rand(0.55, 0.8), rand(0.9, 1.2));
    g.add(m);
    // little crater dimples
    const dim = toon(0x6a6d7c, { outline: false });
    for (let i = 0; i < 2; i++) g.add(mesh(new THREE.CircleGeometry(r * 0.2, 10), dim, x + rand(-0.2, 0.2) * r, r * 0.75, z + r * 0.55).rotateX(-0.6));
  }
  return g;
}

export function buildCrater() {
  const g = new THREE.Group();
  const r = rand(0.9, 1.6);
  const rim = mesh(new THREE.TorusGeometry(r, r * 0.22, 6, 24).rotateX(Math.PI / 2), pick(rockMats), 0, 0, 0);
  rim.scale.y = 0.6;
  g.add(rim);
  g.add(mesh(new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), toon(0x5a5d6c, { outline: false }), 0, 0.02, 0));
  return g;
}

export function buildMoonFlag() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), T(0xdfe3ee), 0, 0.9, 0));
  const flagTex = makeTexture(64, 40, (c, w, h) => {
    const cols = ['#ff4f7b', '#ffd23f', '#45b3ff', '#22c38e'];
    cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, (i * h) / 4, w, h / 4); });
    c.fillStyle = '#fff'; c.beginPath(); c.arc(18, 20, 9, 0, Math.PI * 2); c.fill();
  });
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.5, 0.02), toon(0xffffff, { map: flagTex, outlineColor: 0x1b1238 }), 0.42, 1.5, 0));
  return g;
}

export function buildCrystalSpire(h = rand(1.6, 2.6)) {
  const g = new THREE.Group();
  const cols = [0x45d0ff, 0xa070ff, 0x6affc8];
  const c = pick(cols);
  const mat = toon(c, { emissive: new THREE.Color(c).multiplyScalar(0.35).getHex(), outlineColor: o(c) });
  g.add(mesh(new THREE.CylinderGeometry(0.0, 0.26, h, 6).translate(0, h / 2, 0), mat));
  for (let i = 0; i < 3; i++) {
    const hh = h * rand(0.3, 0.55);
    const s = mesh(new THREE.CylinderGeometry(0.0, 0.14, hh, 6).translate(0, hh / 2, 0), mat, Math.cos(i * 2.1) * 0.26, 0, Math.sin(i * 2.1) * 0.26);
    s.rotation.set(Math.sin(i * 2.1) * 0.5, 0, -Math.cos(i * 2.1) * 0.5);
    g.add(s);
  }
  g.add(mesh(new THREE.DodecahedronGeometry(0.35, 0).scale(1.2, 0.45, 1.2), pick(rockMats), 0, 0.08, 0));
  return g;
}

// ---------------------------------------------------------------------
//  Obstacles
// ---------------------------------------------------------------------
export function buildRocket(variant = 0) {
  const g = new THREE.Group();
  const col = [0xff4f5c, 0x45b3ff, 0xffb020][variant % 3];
  const pts = [[0, 0.3], [0.35, 0.3], [0.42, 0.8], [0.4, 1.5], [0.28, 2.0], [0.0, 2.45]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(pts, 20), white));
  g.add(mesh(new THREE.ConeGeometry(0.29, 0.5, 20), T(col), 0, 2.2, 0));
  g.add(mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), T(0x5a6470), 0, 1.45, 0.38));
  g.add(mesh(new THREE.CircleGeometry(0.13, 16), toon(0x9fe8ff, { emissive: 0x2a5a7a, outline: false }), 0, 1.45, 0.4));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fin = mesh(new THREE.BoxGeometry(0.06, 0.6, 0.4), T(col), Math.cos(a) * 0.42, 0.55, Math.sin(a) * 0.42);
    fin.rotation.y = -a + Math.PI / 2;
    g.add(fin);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.3, 14), T(0x5a6470), 0, 0.2, 0));
  return g;
}

export function buildSolarPanel(double = false) {
  const g = new THREE.Group();
  const cellTex = makeTexture(64, 32, (c, w, h) => {
    c.fillStyle = '#1a3a8a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#8ab0ff'; c.lineWidth = 1.5;
    for (let x = 0; x <= w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  }, 3, 1);
  const cells = toon(0xffffff, { map: cellTex, outlineColor: 0x0a1a4a, emissive: 0x0a1030 });
  const layers = double ? [[0.24, -0.25], [0.24, 0.25], [0.66, 0]] : [[0.24, 0]];
  for (const [y, z] of layers) {
    g.add(mesh(new RoundedBoxGeometry(2.55, 0.4, 0.42, 2, 0.04), T(0xb8bcc8), 0, y, z));
    g.add(mesh(new THREE.BoxGeometry(2.4, 0.3, 0.02), cells, 0, y, z + 0.215));
  }
  return g;
}

export function buildSupplyCrates(count = 1) {
  const g = new THREE.Group();
  const stripe = toon(0xff8a1f, { outline: false });
  for (let i = 0; i < count; i++) {
    const b = new THREE.Group();
    b.position.y = i * 0.62;
    b.rotation.y = rand(-0.3, 0.3);
    b.add(mesh(new RoundedBoxGeometry(0.66, 0.6, 0.66, 2, 0.06), white, 0, 0.3, 0));
    b.add(mesh(new THREE.BoxGeometry(0.67, 0.1, 0.67), stripe, 0, 0.42, 0));
    b.add(mesh(new THREE.CircleGeometry(0.1, 12), toon(0x45b3ff, { outline: false }), 0, 0.22, 0.335));
    g.add(b);
  }
  return g;
}

export function buildLaserFence() {
  const g = new THREE.Group();
  for (const x of [-1.2, 1.2]) {
    g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 8), white, x, 0.35, 0));
    g.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), toon(0xff4fa3, { emissive: 0xaa1060, outline: false }), x, 0.75, 0));
  }
  const beam = toon(0xff4fa3, { emissive: 0xff2a8a, outline: false, opacity: 0.85 });
  for (const y of [0.25, 0.5]) g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6).rotateZ(Math.PI / 2), beam, 0, y, 0));
  return g;
}

export function buildLander() {
  const g = new THREE.Group();
  const gold = T(0xffc23a, { outlineColor: 0x6a4a00 });
  g.add(mesh(new RoundedBoxGeometry(1.5, 0.9, 1.5, 2, 0.1), gold, 0, 1.0, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.55, 0.8, 0.9, 8), white, 0, 1.9, 0));
  g.add(mesh(new THREE.CircleGeometry(0.22, 14), toon(0x9fe8ff, { emissive: 0x2a5a7a, outline: false }), 0, 1.95, 0.72).rotateX(-0.25));
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 5), T(0x9aa0b0), 0.3, 2.7, 0));
  g.add(mesh(new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), white, 0.3, 3.05, 0).rotateX(Math.PI));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), T(0x9aa0b0), x * 0.95, 0.5, z * 0.95);
    leg.rotation.set(z * 0.45, 0, -x * 0.45);
    g.add(leg);
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.06, 12), T(0x9aa0b0), x * 1.2, 0.03, z * 1.2));
  }
  return g;
}

/** A cute green alien that hops from side to side */
export function buildAlien() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'body';
  g.add(body);
  const skin = T(0x7ae05a, { outlineColor: 0x1a5a10 });
  body.add(mesh(new THREE.SphereGeometry(0.32, 18, 14).scale(1, 1.15, 1), skin, 0, 0.42, 0));
  const eye = toon(0xffffff, { outline: false });
  const pupil = toon(0x1b1238, { outline: false });
  body.add(mesh(new THREE.SphereGeometry(0.15, 14, 10), eye, 0, 0.6, 0.24));
  body.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), pupil, 0, 0.6, 0.37));
  body.add(mesh(new THREE.TorusGeometry(0.07, 0.018, 4, 10, Math.PI), pupil, 0, 0.38, 0.3).rotateZ(Math.PI));
  for (const s of [-1, 1]) {
    const ant = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 5), skin, s * 0.12, 0.88, 0);
    ant.rotation.z = -s * 0.35;
    body.add(ant);
    body.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(0xff4fa3, { emissive: 0x8a1050, outline: false }), s * 0.18, 1.03, 0));
    body.add(mesh(new THREE.CapsuleGeometry(0.06, 0.12, 4, 6), skin, s * 0.32, 0.38, 0).rotateZ(s * 0.6));
    body.add(mesh(new THREE.SphereGeometry(0.09, 8, 6).scale(1, 0.6, 1.3), skin, s * 0.13, 0.06, 0.04));
  }
  g.scale.setScalar(1.3);
  return g;
}

export function buildMoonBase() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(1.8, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 0, 0));
  const glow = toon(0xffe08a, { emissive: 0xd8901a, outline: false });
  for (let i = 0; i < 4; i++) {
    const a = -0.9 + i * 0.6;
    g.add(mesh(new THREE.CircleGeometry(0.22, 14), glow, Math.sin(a) * 1.62, 0.75, Math.cos(a) * 1.62).rotateY(a));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 14).rotateX(Math.PI / 2), white, 0, 0.5, 1.8));
  g.add(mesh(new THREE.CircleGeometry(0.38, 14), T(0x45b3ff), 0, 0.5, 2.31));
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), T(0x9aa0b0), 1.0, 2.0, -0.6));
  const dish = mesh(new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.35), T(0xf2f4f8, { side: THREE.DoubleSide }), 1.0, 2.75, -0.6);
  dish.rotation.x = -0.8;
  g.add(dish);
  return g;
}

// Stars, distant grey hills and the Earth hanging in the black sky
export function buildMoonHorizon() {
  const g = new THREE.Group();
  const nofog = c => { const m = toon(c, { outline: false }).clone(); m.fog = false; return m; };
  const hills = [0x5a5d6e, 0x4a4d5e, 0x6a6d7e].map(nofog);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + Math.random() * 0.2;
    const r = 220 + Math.random() * 80;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hills[i % 3]);
    m.scale.set(rand(40, 80), rand(12, 32), rand(30, 55));
    m.position.set(Math.cos(a) * r, -2, Math.sin(a) * r);
    m.rotation.y = a;
    g.add(m);
  }
  // stars
  const N = 900, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * Math.PI * 2, v = rand(0.08, 1) * Math.PI / 2, r = 380;
    pos.set([Math.cos(u) * Math.cos(v) * r, Math.sin(v) * r, Math.sin(u) * Math.cos(v) * r], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sm = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false });
  sm.userData.outlineParameters = { visible: false };
  g.add(new THREE.Points(sg, sm));
  // the Earth
  const earthTex = makeTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#2f7bff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3fbf5f';
    for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(Math.random() * w, rand(20, h - 20), rand(10, 34), rand(8, 22), Math.random() * 3, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 18; i++) { c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, rand(10, 30), rand(3, 7), 0, 0, Math.PI * 2); c.fill(); }
  });
  const earthMat = new THREE.MeshBasicMaterial({ map: earthTex, fog: false });
  earthMat.userData.outlineParameters = { visible: false };
  const earth = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 20), earthMat);
  earth.position.set(-90, 120, -300);
  earth.rotation.z = 0.4;
  g.add(earth);
  return g;
}

let moonIceTex = null;
export function moonIceMaterial() {
  moonIceTex ??= makeTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#7ad8ff'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3;
    for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(Math.random() * w, Math.random() * h); c.lineTo(Math.random() * w, Math.random() * h); c.stroke(); }
  });
  return toon(0xffffff, { map: moonIceTex, outline: false, opacity: 0.9, emissive: 0x103a5a });
}

// Grey dust with little craters, and rover tracks on the piste
export function moonGroundTexture() {
  return makeTexture(256, 256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 22; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = rand(5, 20);
      g.fillStyle = 'rgba(60,60,80,0.18)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, Math.PI * 0.8, Math.PI * 1.9); g.stroke();
    }
    for (let i = 0; i < 300; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(60,60,80,0.15)' : 'rgba(255,255,255,0.5)'; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  }, 18, 18);
}
export function moonPisteTexture() {
  return makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(70,70,100,0.16)';
    for (const x of [24, 34, 94, 104]) for (let y = 0; y < s; y += 8) g.fillRect(x, y, 6, 4);
    for (let i = 0; i < 80; i++) { g.fillStyle = 'rgba(70,70,100,0.2)'; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  });
}
