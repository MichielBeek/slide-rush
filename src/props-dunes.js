// Sand Dunes world: palms, cacti, sandcastles, camels, tumbleweeds and quicksand.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';
import { mesh, rand, pick, makeTexture } from './props.js';

const o = c => new THREE.Color(c).multiplyScalar(0.36).getHex();
const T = (c, opts = {}) => toon(c, { outlineColor: o(c), ...opts });

export const SAND = { low: 0xd59d5c, high: 0xf6d9a0, piste: 0xf7e3b9, mound: 0xf0cd8e };

// ---------------------------------------------------------------------
//  Plants
// ---------------------------------------------------------------------
export function buildPalm() {
  const g = new THREE.Group();
  const lean = rand(0.25, 0.6) * (Math.random() < 0.5 ? -1 : 1);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.4, 1.8, 0), new THREE.Vector3(lean * 1.6, 3.4, 0));
  const segs = 9;
  const barkA = T(0x9b6b3d), barkB = T(0x82552d);
  for (let i = 0; i < segs; i++) {
    const p = curve.getPoint((i + 0.5) / segs);
    const r = 0.16 - i * 0.008;
    const seg = mesh(new THREE.CylinderGeometry(r, r + 0.03, 3.6 / segs + 0.02, 8), i % 2 ? barkA : barkB, p.x, p.y, p.z);
    seg.rotation.z = -Math.atan2(curve.getTangent((i + 0.5) / segs).x, curve.getTangent((i + 0.5) / segs).y);
    g.add(seg);
  }
  const top = curve.getPoint(1);
  const leafMat = T(0x3fa357, { side: THREE.DoubleSide });
  const leaves = [];
  for (let i = 0; i < 8; i++) {
    const leaf = new THREE.ConeGeometry(0.28, 1.9, 4, 1);
    leaf.scale(1, 1, 0.18);
    leaf.translate(0, 0.95, 0);
    leaf.rotateX(1.25 + (i % 2) * 0.35); // droop
    leaf.rotateY((i / 8) * Math.PI * 2);
    leaves.push(leaf);
  }
  g.add(mesh(mergeGeometries(leaves), leafMat, top.x, top.y, top.z));
  const nut = T(0x6b4423);
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), nut, top.x + Math.cos(i * 2.1) * 0.15, top.y - 0.12, Math.sin(i * 2.1) * 0.15));
  return g;
}

export function buildCactus(arms = 2, flower = Math.random() < 0.4) {
  const g = new THREE.Group();
  const green = T(0x3c9a5f);
  const h = rand(1.7, 2.3);
  const geos = [new THREE.CapsuleGeometry(0.26, h - 0.5, 6, 12).translate(0, h / 2, 0)];
  for (let i = 0; i < arms; i++) {
    const s = i % 2 ? 1 : -1, y = h * rand(0.35, 0.55), up = rand(0.5, 0.8);
    geos.push(new THREE.CapsuleGeometry(0.15, 0.35, 4, 10).rotateZ(Math.PI / 2).translate(s * 0.38, y, 0));
    geos.push(new THREE.CapsuleGeometry(0.15, up, 4, 10).translate(s * 0.58, y + up / 2 + 0.05, 0));
  }
  g.add(mesh(mergeGeometries(geos), green));
  // ribs: thin dark lines
  const ribs = [];
  for (let i = 0; i < 6; i++) ribs.push(new THREE.BoxGeometry(0.025, h - 0.5, 0.025).translate(Math.cos(i) * 0.255, h / 2, Math.sin(i) * 0.255));
  g.add(mesh(mergeGeometries(ribs), toon(0x2a7346, { outline: false })));
  if (flower) {
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 0.5, 1), toon(0xff6fae, { outline: false }), Math.cos(i * 1.26) * 0.08, h + 0.02, Math.sin(i * 1.26) * 0.08));
    g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(0xffe066, { outline: false }), 0, h + 0.05, 0));
  }
  return g;
}

export function buildDesertBush() {
  const g = new THREE.Group();
  const geos = [];
  for (let i = 0; i < 5; i++) geos.push(new THREE.SphereGeometry(rand(0.22, 0.38), 10, 8).translate(rand(-0.4, 0.4), rand(0.15, 0.35), rand(-0.3, 0.3)));
  g.add(mesh(mergeGeometries(geos), T(pick([0x8a9a4b, 0x9fa35a, 0x7d8f45]))));
  return g;
}

export function buildSandRock() {
  const g = new THREE.Group();
  const cols = [0xc8693f, 0xd98552, 0xb85a34];
  const cluster = Math.random() < 0.35;
  const pieces = cluster ? [[0, 0, 0.5], [0.55, 0.15, 0.32], [-0.45, -0.1, 0.28]] : [[0, 0, 0.6]];
  for (const [x, z, r] of pieces) {
    const m = mesh(new THREE.DodecahedronGeometry(r, 0), T(pick(cols)), x, r * 0.4, z);
    m.scale.set(rand(1.1, 1.35), rand(0.6, 0.8), 1);
    m.rotation.y = Math.random() * 3;
    g.add(m);
    // a lighter band of sand on top
    g.add(mesh(new THREE.SphereGeometry(r * 0.6, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.35), toon(0xf3d29a, { outline: false }), x, r * 0.55, z));
  }
  return g;
}

// ---------------------------------------------------------------------
//  Obstacles
// ---------------------------------------------------------------------
export function buildSandcastle(variant = 0) {
  const g = new THREE.Group();
  const sand = T(0xe9c27a);
  const dark = toon(0xc99a52, { outline: false });
  g.add(mesh(new RoundedBoxGeometry(1.0, 0.55, 1.0, 2, 0.06), sand, 0, 0.27, 0));
  const tower = (x, z, h, r) => {
    g.add(mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 14), sand, x, h / 2, z));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(new THREE.BoxGeometry(r * 0.45, 0.12, r * 0.45), sand, x + Math.cos(a) * r * 0.82, h + 0.06, z + Math.sin(a) * r * 0.82));
    }
  };
  for (const [x, z] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]]) tower(x, z, 0.8, 0.17);
  tower(0, 0, variant === 1 ? 1.45 : 1.2, 0.26);
  const top = variant === 1 ? 1.45 : 1.2;
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6), toon(0x6b4423), 0, top + 0.3, 0));
  const flag = mesh(new THREE.BoxGeometry(0.28, 0.16, 0.01), toon([0xff4f7b, 0x3d8bff, 0x22c38e][variant % 3]), 0.15, top + 0.46, 0);
  g.add(flag);
  // door and windows
  g.add(mesh(new THREE.CircleGeometry(0.14, 12, 0, Math.PI), dark, 0, 0.01, 0.505));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 0.01), dark, -0.48, 0.55, 0.66));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 0.01), dark, 0.48, 0.55, 0.66));
  // a little bucket next to it
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 12), T(0xff9f1c), 0.68, 0.1, 0.25));
  return g;
}

export function buildPalmLog(double = false) {
  const g = new THREE.Group();
  const ys = double ? [0.22, 0.22, 0.6] : [0.22];
  const zs = double ? [-0.23, 0.23, 0] : [0];
  const bark = T(0x9b6b3d), ring = toon(0x6e4a28, { outline: false }), end = toon(0xe2bf86, { outline: false });
  for (let i = 0; i < ys.length; i++) {
    const log = mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.6, 16), bark, 0, ys[i], zs[i]);
    log.rotation.z = Math.PI / 2;
    g.add(log);
    for (let k = -4; k <= 4; k++) {
      const r = mesh(new THREE.TorusGeometry(0.222, 0.012, 4, 20), ring, k * 0.3, ys[i], zs[i]);
      r.rotation.y = Math.PI / 2;
      g.add(r);
    }
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.CircleGeometry(0.2, 16), end, s * 1.302, ys[i], zs[i]);
      e.rotation.y = s * Math.PI / 2;
      g.add(e);
    }
  }
  return g;
}

export function buildPots(count = 1) {
  const g = new THREE.Group();
  const clay = T(0xc8693f);
  const band = toon(0xf3e0c0, { outline: false });
  if (count === 1) {
    const pts = [[0, 0], [0.22, 0.02], [0.32, 0.22], [0.28, 0.45], [0.16, 0.56], [0.18, 0.62]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(pts, 24), clay));
    const b = mesh(new THREE.TorusGeometry(0.315, 0.02, 4, 28), band, 0, 0.3, 0);
    b.rotation.x = Math.PI / 2;
    g.add(b);
  } else {
    const pts = [[0, 0], [0.18, 0.02], [0.33, 0.35], [0.33, 0.7], [0.2, 1.0], [0.13, 1.1], [0.17, 1.24]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(pts, 24), clay));
    for (const y of [0.45, 0.62]) {
      const b = mesh(new THREE.TorusGeometry(0.335, 0.02, 4, 28), band, 0, y, 0);
      b.rotation.x = Math.PI / 2;
      g.add(b);
    }
    for (const s of [-1, 1]) {
      const h = mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12, Math.PI), clay, s * 0.22, 1.0, 0);
      h.rotation.z = s * -Math.PI / 2;
      g.add(h);
    }
  }
  return g;
}

export function buildCamel() {
  const g = new THREE.Group();
  const fur = T(0xc8945a);
  const light = T(0xe2b47c);
  const dark = toon(0x2a1a10, { outline: false });
  g.add(mesh(new THREE.SphereGeometry(1, 24, 18).scale(1.0, 0.5, 0.6), fur, 0, 0.45, 0));
  g.add(mesh(new THREE.SphereGeometry(0.42, 20, 14).scale(1, 0.8, 1), fur, 0.05, 0.9, 0));
  // saddle blanket
  g.add(mesh(new RoundedBoxGeometry(0.9, 0.06, 1.25, 2, 0.03), T(0xd6342c), 0.05, 0.92, 0).rotateZ(0));
  const tassel = toon(0xffd25a, { outline: false });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.04, 6, 5), tassel, -0.35 + i * 0.18, 0.62, s * 0.62));
  // folded legs
  for (const [x, z] of [[-0.6, -0.4], [-0.6, 0.4], [0.6, -0.4], [0.6, 0.4]]) g.add(mesh(new THREE.SphereGeometry(0.2, 10, 8).scale(1.5, 0.6, 0.8), light, x, 0.1, z));
  // neck and head
  const neck = new THREE.CatmullRomCurve3([new THREE.Vector3(0.85, 0.55, 0), new THREE.Vector3(1.2, 0.85, 0), new THREE.Vector3(1.25, 1.3, 0)]);
  g.add(mesh(new THREE.TubeGeometry(neck, 12, 0.16, 10, false), fur));
  const head = new THREE.Group();
  head.position.set(1.38, 1.4, 0);
  g.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.22, 16, 12).scale(1.5, 0.85, 0.85), fur));
  head.add(mesh(new THREE.SphereGeometry(0.14, 12, 10).scale(1.2, 0.8, 1), light, 0.24, -0.06, 0));
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), dark, 0.05, 0.08, s * 0.16));
    head.add(mesh(new THREE.BoxGeometry(0.08, 0.015, 0.01), dark, 0.03, 0.135, s * 0.17)); // lashes
    head.add(mesh(new THREE.SphereGeometry(0.06, 8, 6).scale(0.6, 1.2, 0.6), fur, -0.12, 0.18, s * 0.12));
  }
  g.add(mesh(new THREE.SphereGeometry(0.08, 8, 6), fur, -0.98, 0.55, 0)); // tail
  g.rotation.y = -Math.PI / 2; // facing the rider
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}

export function buildTumbleweed() {
  const g = new THREE.Group();
  const ball = new THREE.Group();
  ball.name = 'ball';
  ball.position.y = 0.45;
  g.add(ball);
  const geos = [];
  for (let i = 0; i < 14; i++) {
    const t = new THREE.TorusGeometry(rand(0.28, 0.42), 0.018, 4, 18);
    t.rotateX(Math.random() * Math.PI);
    t.rotateY(Math.random() * Math.PI);
    geos.push(t);
  }
  ball.add(mesh(mergeGeometries(geos), toon(0xa4824f, { outlineColor: 0x4a3618, thickness: 0.002 })));
  ball.add(mesh(new THREE.IcosahedronGeometry(0.22, 0), toon(0xb89564, { outline: false, opacity: 0.6 })));
  return g;
}

export function buildMeerkat() {
  const g = new THREE.Group();
  const fur = T(0xc9a06a);
  const dark = toon(0x3a2a1a, { outline: false });
  g.add(mesh(new THREE.CapsuleGeometry(0.14, 0.4, 6, 12), fur, 0, 0.38, 0));
  g.add(mesh(new THREE.SphereGeometry(0.13, 14, 10).scale(1, 1, 1.25), fur, 0, 0.76, 0.03));
  g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), dark, 0, 0.74, 0.19));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6).scale(1, 1.3, 0.6), dark, s * 0.06, 0.8, 0.11));
    g.add(mesh(new THREE.SphereGeometry(0.02, 6, 5), toon(0xffffff, { outline: false, emissive: 0xffffff }), s * 0.06, 0.81, 0.14));
    g.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), fur, s * 0.12, 0.82, -0.02));
    const arm = mesh(new THREE.CapsuleGeometry(0.035, 0.12, 4, 6), fur, s * 0.09, 0.5, 0.1);
    arm.rotation.x = -0.6;
    g.add(arm);
  }
  const tail = mesh(new THREE.CapsuleGeometry(0.04, 0.35, 4, 6), fur, 0, 0.12, -0.2);
  tail.rotation.x = 1.2;
  g.add(tail);
  return g;
}

export function buildAdobe() {
  const g = new THREE.Group();
  const wall = T(0xdba46a);
  g.add(mesh(new RoundedBoxGeometry(3.2, 2.1, 2.6, 3, 0.18), wall, 0, 1.05, 0));
  g.add(mesh(new RoundedBoxGeometry(1.8, 1.0, 1.8, 3, 0.15), wall, 0.5, 2.5, -0.2));
  const wood = T(0x7a4a24);
  for (let i = 0; i < 5; i++) {
    const beam = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), wood, -1.2 + i * 0.6, 1.85, 1.4);
    beam.rotation.x = Math.PI / 2;
    g.add(beam);
  }
  g.add(mesh(new RoundedBoxGeometry(0.7, 1.3, 0.08, 2, 0.03), T(0x2bb3a0), -0.6, 0.65, 1.31));
  const glow = toon(0xffd36b, { emissive: 0xc98a10, outline: false });
  g.add(mesh(new THREE.BoxGeometry(0.55, 0.45, 0.05), glow, 0.75, 1.2, 1.31));
  g.add(mesh(new THREE.CylinderGeometry(0.25, 0.18, 0.5, 12), T(0xc8693f), 1.9, 0.25, 0.9));
  return g;
}

// Big dunes and red mesas on the horizon
export function buildDuneHorizon() {
  const g = new THREE.Group();
  const mats = [0xe7b876, 0xd9a35f, 0xf0c98c].map(c => { const m = toon(c, { outline: false }).clone(); m.fog = false; return m; });
  const mesa = toon(0xc0643c, { outline: false }).clone(); mesa.fog = false;
  const band = toon(0xe0905e, { outline: false }).clone(); band.fog = false;
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + Math.random() * 0.2;
    const r = 210 + Math.random() * 90;
    if (i % 4 === 0) {
      const h = rand(35, 60), w = rand(25, 45);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.8, w, h, 7), mesa);
      m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.86, w * 0.9, h * 0.12, 7), band);
      b.position.y = h * 0.15;
      m.add(b);
      g.add(m);
    } else {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats[i % 3]);
      m.scale.set(rand(50, 90), rand(18, 40), rand(35, 60));
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.rotation.y = a;
      g.add(m);
    }
  }
  // a big friendly sun
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false });
  sunMat.userData.outlineParameters = { visible: false };
  const sun = new THREE.Mesh(new THREE.CircleGeometry(16, 32), sunMat);
  sun.position.set(-120, 95, -230);
  sun.lookAt(0, 0, 0);
  g.add(sun);
  return g;
}

let qsTex = null;
export function quicksandMaterial() {
  qsTex ??= makeTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#b07a3e'; c.fillRect(0, 0, w, h);
    for (let r = 60; r > 0; r -= 9) {
      c.strokeStyle = r % 18 ? '#8a5a2a' : '#c99558';
      c.lineWidth = 4;
      c.beginPath(); c.arc(w / 2, h / 2, r, 0, Math.PI * 2); c.stroke();
    }
  });
  return toon(0xffffff, { map: qsTex, outline: false });
}

// Sand texture with wind ripples
export function sandGroundTexture() {
  return makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(180,120,60,0.22)';
    g.lineWidth = 3;
    for (let y = 6; y < s; y += 14) {
      g.beginPath();
      for (let x = 0; x <= s; x += 8) g.lineTo(x, y + Math.sin((x / s) * Math.PI * 4 + y) * 3);
      g.stroke();
    }
    for (let i = 0; i < 160; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(160,100,50,0.18)' : 'rgba(255,255,255,0.5)'; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  }, 24, 24);
}
export function sandPisteTexture() {
  return makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(190,130,60,0.16)';
    for (let y = 0; y < s; y += 16) g.fillRect(0, y, s, 5);
    for (let i = 0; i < 100; i++) { g.fillStyle = 'rgba(170,110,50,0.25)'; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  });
}
