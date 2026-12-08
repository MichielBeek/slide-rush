// Junkyard world: scrap heaps, car wrecks, tires, barrels, junk robots and oil slicks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';
import { mesh, rand, pick, makeTexture } from './props.js';

const o = c => new THREE.Color(c).multiplyScalar(0.33).getHex();
const T = (c, opts = {}) => toon(c, { outlineColor: o(c), ...opts });
const PAINT = [0xd9533b, 0x2f8fd6, 0xf2b632, 0x3aa874, 0x8b62c9, 0xe9e3d5];
const RUST = 0xa0522d;

export const JUNK = { low: 0x7d6a58, high: 0xb49c80, piste: 0xc4ad8c, mound: 0x8f7a63 };

// ---------------------------------------------------------------------
//  Little pieces
// ---------------------------------------------------------------------
const tireMat = () => T(0x2b2d33);
function tire(r = 0.42, tube = 0.17) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(r, tube, 10, 26), tireMat()));
  g.add(mesh(new THREE.CircleGeometry(r - tube * 0.6, 18), toon(0x5d636e, { outline: false, side: THREE.DoubleSide })));
  return g;
}

export function buildBarrel(color = pick([0x2f8fd6, 0xd9533b, 0xf2b632, 0x3aa874])) {
  const g = new THREE.Group();
  const paint = T(color);
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.86, 18), paint, 0, 0.43, 0));
  const rim = toon(new THREE.Color(color).multiplyScalar(0.7).getHex(), { outline: false });
  for (const y of [0.08, 0.3, 0.56, 0.78]) g.add(mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.035, 18), rim, 0, y, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), toon(0x444a55), 0.15, 0.875, 0));
  // a hazard label
  g.add(mesh(new THREE.CircleGeometry(0.1, 3), toon(0xffe14d, { outline: false }), 0, 0.5, 0.302));
  return g;
}

export function buildTireStack(n = 3) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const t = tire(0.4, 0.15);
    t.rotation.x = Math.PI / 2;
    t.position.set(rand(-0.05, 0.05), 0.15 + i * 0.29, rand(-0.05, 0.05));
    g.add(t);
  }
  return g;
}

export function buildCarWreck(color = pick(PAINT)) {
  const g = new THREE.Group();
  const paint = T(color);
  const rust = T(RUST);
  g.add(mesh(new RoundedBoxGeometry(2.5, 0.6, 1.2, 3, 0.12), paint, 0, 0.55, 0));
  g.add(mesh(new RoundedBoxGeometry(1.35, 0.5, 1.08, 3, 0.12), paint, -0.15, 1.05, 0));
  const glass = toon(0x253446, { outline: false });
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(1.1, 0.34, 0.01), glass, -0.15, 1.07, s * 0.545));
    g.add(mesh(new THREE.CircleGeometry(0.12, 12), toon(0xfff3c4, { outline: false }), 1.252, 0.62, s * 0.4).rotateY(Math.PI / 2));
  }
  g.add(mesh(new THREE.BoxGeometry(0.01, 0.34, 0.9), glass, 0.53, 1.07, 0));
  // rust patches and a dent
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CircleGeometry(rand(0.08, 0.16), 10), rust, rand(-1, 1), rand(0.4, 0.75), 0.602));
  // wheels, one missing
  for (const [x, z] of [[-0.8, 0.6], [0.8, 0.6], [-0.8, -0.6]]) {
    const w = tire(0.24, 0.1);
    w.position.set(x, 0.24, z);
    g.add(w);
  }
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.25, 0.2), T(0x6b6f78), 0.8, 0.13, -0.5)); // brick instead of a wheel
  return g;
}

export function buildCrushedCubes(n = 3) {
  const g = new THREE.Group();
  let y = 0;
  for (let i = 0; i < n; i++) {
    const s = 0.75 - i * 0.08;
    const c = mesh(new RoundedBoxGeometry(s, s * 0.8, s, 2, 0.06), T(pick(PAINT)), rand(-0.05, 0.05), y + s * 0.4, 0);
    c.rotation.y = rand(-0.4, 0.4);
    g.add(c);
    // crumple lines
    for (let k = 0; k < 3; k++) g.add(mesh(new THREE.BoxGeometry(s * 1.01, 0.03, s * 1.01), toon(0x3a3a3a, { outline: false, opacity: 0.35 }), c.position.x, y + s * (0.15 + k * 0.25), 0).rotateY(c.rotation.y));
    y += s * 0.8;
  }
  return g;
}

// A cheerful robot made of junk (the junkyard's snowman)
export function buildJunkRobot(variant = 0) {
  const g = new THREE.Group();
  const body = T([0x9aa6b4, 0xd9533b, 0x2f8fd6][variant % 3]);
  const metal = T(0xb7c2cf);
  g.add(buildBarrel(0x6b7280));
  g.add(mesh(new RoundedBoxGeometry(0.62, 0.5, 0.45, 2, 0.06), body, 0, 1.12, 0));
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  g.add(head);
  if (variant === 1) head.add(mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.36, 16), metal)); // bucket head
  else head.add(mesh(new RoundedBoxGeometry(0.5, 0.38, 0.38, 2, 0.06), metal));         // TV head
  const eye = toon(0x7fffd4, { emissive: 0x2ad8a8, outline: false });
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.065, 12, 10), eye, s * 0.11, 0.03, 0.2));
    const arm = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.55, 8), metal, s * 0.45, 1.05, 0);
    arm.rotation.z = s * (variant === 2 ? -0.5 : 0.5);
    g.add(arm);
    g.add(mesh(new THREE.TorusGeometry(0.07, 0.025, 6, 12, Math.PI * 1.4), metal, s * 0.58, variant === 2 ? 1.33 : 0.82, 0));
  }
  head.add(mesh(new THREE.BoxGeometry(0.2, 0.03, 0.01), toon(0x222222, { outline: false }), 0, -0.09, 0.2));
  head.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), metal, 0.1, 0.32, 0));
  head.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), toon(0xff4f7b, { emissive: 0x8a1a3a }), 0.1, 0.48, 0));
  g.add(mesh(new THREE.CircleGeometry(0.08, 12), toon(0xffe14d, { outline: false }), 0, 1.2, 0.226)); // heart light
  return g;
}

export function buildFlatTire(cluster = false) {
  const g = new THREE.Group();
  const spots = cluster ? [[0, 0], [0.55, 0.25]] : [[0, 0]];
  for (const [x, z] of spots) {
    const t = tire(0.42, 0.17);
    t.rotation.x = -Math.PI / 2;
    t.position.set(x, 0.17, z);
    g.add(t);
  }
  return g;
}

export function buildPipe(double = false) {
  const g = new THREE.Group();
  const ys = double ? [0.27, 0.27, 0.72] : [0.27];
  const zs = double ? [-0.27, 0.27, 0] : [0];
  const concrete = T(0xa9a59c);
  const inside = toon(0x2c2a27, { outline: false });
  for (let i = 0; i < ys.length; i++) {
    const p = mesh(new THREE.CylinderGeometry(0.27, 0.27, 2.6, 18, 1, true), toon(0xa9a59c, { outlineColor: o(0xa9a59c), side: THREE.DoubleSide }), 0, ys[i], zs[i]);
    p.rotation.z = Math.PI / 2;
    g.add(p);
    for (const s of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(0.27, 0.035, 6, 20), concrete, s * 1.3, ys[i], zs[i]);
      ring.rotation.y = Math.PI / 2;
      g.add(ring);
      const hole = mesh(new THREE.CircleGeometry(0.25, 18), inside, s * 1.0, ys[i], zs[i]);
      hole.rotation.y = s * Math.PI / 2;
      g.add(hole);
    }
  }
  // a rust stripe
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.02, 0.2), T(RUST), 0.4, double ? 0.99 : 0.54, 0));
  return g;
}

let stripeTex = null;
export function buildBarrier() {
  stripeTex ??= makeTexture(256, 32, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e2312f';
    for (let x = -h; x < w; x += 48) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 24, h); c.lineTo(x + 24 + h, 0); c.lineTo(x + h, 0); c.fill(); }
  });
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(2.5, 0.2, 0.06, 2, 0.02), toon(0xffffff, { map: stripeTex, outlineColor: 0x5a1010 }), 0, 0.42, 0));
  const leg = T(0x9aa6b4);
  for (const x of [-1.05, 1.05]) for (const s of [-1, 1]) {
    const l = mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), leg, x, 0.28, s * 0.12);
    l.rotation.x = s * 0.35;
    g.add(l);
  }
  g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), toon(0xffb020, { emissive: 0xaa5500, outline: false }), -1.05, 0.58, 0));
  return g;
}

export function buildRollingTire() {
  const g = new THREE.Group();
  const spin = tire(0.45, 0.17);
  spin.name = 'ball';
  spin.position.y = 0.62; // stands upright and rolls sideways across the track
  // hubcap so you can see it turn
  spin.add(mesh(new THREE.BoxGeometry(0.5, 0.06, 0.02), toon(0xd9e2ec, { outline: false })));
  g.add(spin);
  return g;
}

// A plank on a tire: a small jump
export function buildPlankKicker() {
  const g = new THREE.Group();
  const t = tire(0.32, 0.12);
  t.rotation.x = Math.PI / 2;
  t.position.set(0, 0.12, -0.6);
  g.add(t);
  const plank = mesh(new RoundedBoxGeometry(1.8, 0.07, 2.1, 2, 0.02), T(0xb58451), 0, 0.17, 0);
  plank.rotation.x = Math.atan2(0.3, 2.1);
  g.add(plank);
  return g;
}

export function buildRaccoon() {
  const g = new THREE.Group();
  const fur = T(0x8d939c);
  const dark = toon(0x2c2f36, { outline: false });
  const light = T(0xe2e5ea);
  g.add(mesh(new THREE.SphereGeometry(0.26, 16, 12).scale(1, 1.2, 0.95), fur, 0, 0.3, 0));
  g.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), fur, 0, 0.66, 0.04));
  g.add(mesh(new THREE.SphereGeometry(0.11, 12, 10).scale(1.4, 0.5, 0.6), dark, 0, 0.68, 0.18)); // mask
  g.add(mesh(new THREE.SphereGeometry(0.08, 12, 10).scale(1, 0.8, 1.2), light, 0, 0.6, 0.2));
  g.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), dark, 0, 0.62, 0.29));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), toon(0xffffff, { outline: false, emissive: 0xffffff }), s * 0.07, 0.7, 0.22));
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.12, 8), fur, s * 0.13, 0.84, 0));
  }
  // striped tail
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.SphereGeometry(0.09 - i * 0.008, 10, 8), i % 2 ? dark : fur, 0.18 + i * 0.07, 0.12 + i * 0.03, -0.22 - i * 0.05));
  return g;
}

export function buildCaravan() {
  const g = new THREE.Group();
  const body = T(0xf1ece0);
  g.add(mesh(new RoundedBoxGeometry(3.4, 1.8, 2.0, 4, 0.45), body, 0, 1.2, 0));
  g.add(mesh(new RoundedBoxGeometry(3.42, 0.25, 2.02, 2, 0.1), T(0x2bb3a0), 0, 1.0, 0));
  const glow = toon(0xffd36b, { emissive: 0xc98a10, outline: false });
  for (const x of [-0.9, 0.9]) g.add(mesh(new RoundedBoxGeometry(0.7, 0.45, 0.05, 2, 0.08), glow, x, 1.5, 1.0));
  g.add(mesh(new RoundedBoxGeometry(0.6, 1.2, 0.05, 2, 0.05), T(0x8a5a33), 0.05, 0.85, 1.0));
  const w = tire(0.3, 0.12);
  w.position.set(0, 0.3, 1.0);
  g.add(w);
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.08, 0.1), T(0x6b6f78), 2.0, 0.45, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CircleGeometry(rand(0.1, 0.18), 10), T(RUST), rand(-1.4, 1.4), rand(0.5, 1.8), 1.005));
  return g;
}

export function buildCone() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), T(0xff6a1a), 0, 0.025, 0));
  g.add(mesh(new THREE.ConeGeometry(0.15, 0.6, 14), T(0xff6a1a), 0, 0.33, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.115, 0.1, 14), toon(0xffffff, { outline: false }), 0, 0.33, 0));
  return g;
}

export function buildJunkFence() {
  const g = new THREE.Group();
  const cols = [0x9a6a3c, 0x6f8a5a, 0x8c8f99, 0xb0603a, 0x5f7fa0];
  for (let i = 0; i < 9; i++) {
    const h = rand(0.7, 1.05);
    const p = mesh(new RoundedBoxGeometry(0.26, h, 0.05, 2, 0.02), T(pick(cols)), -1.1 + i * 0.275, h / 2, 0);
    p.rotation.z = rand(-0.06, 0.06);
    g.add(p);
  }
  g.add(mesh(new THREE.BoxGeometry(2.6, 0.08, 0.05), T(0x5c3d22), 0, 0.3, -0.05));
  return g;
}

export function buildJunkPile() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(1, 14, 10).scale(rand(1.2, 1.8), rand(0.6, 0.9), rand(1.1, 1.5)), T(0x7a6450), 0, -0.1, 0));
  for (let i = 0; i < 7; i++) {
    const kind = Math.floor(Math.random() * 3);
    let m;
    if (kind === 0) m = mesh(new RoundedBoxGeometry(rand(0.3, 0.6), rand(0.2, 0.4), rand(0.3, 0.6), 2, 0.04), T(pick(PAINT)));
    else if (kind === 1) { m = tire(0.25, 0.1); }
    else m = mesh(new THREE.CylinderGeometry(0.15, 0.15, rand(0.5, 0.9), 10), T(pick([0xb7c2cf, RUST, 0x6b7280])));
    const a = Math.random() * Math.PI * 2, r = rand(0.2, 1.0);
    m.position.set(Math.cos(a) * r, rand(0.25, 0.65), Math.sin(a) * r);
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    g.add(m);
  }
  return g;
}

export function buildWeeds() {
  const g = new THREE.Group();
  const geos = [];
  for (let i = 0; i < 9; i++) geos.push(new THREE.ConeGeometry(0.05, rand(0.4, 0.8), 4).translate(rand(-0.3, 0.3), 0.25, rand(-0.3, 0.3)).rotateZ(rand(-0.3, 0.3)));
  g.add(mesh(mergeGeometries(geos), T(pick([0x6d8a3f, 0x8a9a4b]))));
  return g;
}

// Junk heaps and chimneys on the horizon
export function buildJunkHorizon() {
  const g = new THREE.Group();
  const cols = [0x8a7865, 0x7a6b5e, 0x9a8670].map(c => { const m = toon(c, { outline: false }).clone(); m.fog = false; return m; });
  const bits = PAINT.map(c => { const m = toon(c, { outline: false }).clone(); m.fog = false; return m; });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
    const r = 210 + Math.random() * 80;
    const h = rand(30, 70), w = rand(40, 70);
    const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 9), cols[i % 3]);
    m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    for (let k = 0; k < 5; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(rand(4, 9), rand(3, 6), rand(4, 9)), pick(bits));
      const t = rand(0.2, 0.8);
      const ang = Math.random() * Math.PI * 2;
      b.position.set(Math.cos(ang) * w * (1 - t) * 0.9, -h / 2 + h * t, Math.sin(ang) * w * (1 - t) * 0.9);
      b.rotation.set(Math.random(), Math.random(), Math.random());
      m.add(b);
    }
    g.add(m);
  }
  const brick = toon(0x9a4a35, { outline: false }).clone(); brick.fog = false;
  for (const [a, r] of [[0.4, 240], [2.3, 260], [4.4, 250]]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 110, 10), brick);
    c.position.set(Math.cos(a) * r, 55, Math.sin(a) * r);
    g.add(c);
  }
  return g;
}

let oilTex = null;
export function oilMaterial() {
  oilTex ??= makeTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#1b1626'; c.fillRect(0, 0, w, h);
    const cols = ['rgba(255,80,160,0.35)', 'rgba(80,200,255,0.35)', 'rgba(255,220,80,0.3)', 'rgba(140,90,255,0.35)'];
    for (let r = 58; r > 4; r -= 7) {
      c.strokeStyle = cols[(r / 7 | 0) % cols.length];
      c.lineWidth = 3;
      c.beginPath(); c.ellipse(w / 2 + Math.sin(r) * 4, h / 2, r, r * 0.8, r * 0.1, 0, Math.PI * 2); c.stroke();
    }
  });
  return toon(0xffffff, { map: oilTex, outline: false, emissive: 0x0a0812 });
}

export function dirtGroundTexture() {
  return makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = pick(['rgba(90,70,50,0.25)', 'rgba(255,255,255,0.35)', 'rgba(60,60,70,0.2)']);
      const r = rand(1, 3.5);
      g.beginPath(); g.arc(Math.random() * s, Math.random() * s, r, 0, Math.PI * 2); g.fill();
    }
  }, 24, 24);
}
export function dirtPisteTexture() {
  return makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(90,70,50,0.2)';
    for (let y = 0; y < s; y += 16) g.fillRect(0, y, s, 4);
    // tire tracks along the road
    g.fillStyle = 'rgba(70,55,40,0.22)';
    for (const x of [22, 40, 88, 106]) for (let y = 0; y < s; y += 8) g.fillRect(x, y, 8, 4);
  });
}
