// City Rooftops world: sliding over sunset roofs with chimneys, AC units, water tanks, pigeons and puddles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';
import { mesh, rand, pick, makeTexture } from './props.js';

const o = c => new THREE.Color(c).multiplyScalar(0.35).getHex();
const T = (c, opts = {}) => toon(c, { outlineColor: o(c), ...opts });

export const CITY = { low: 0x8e4436, high: 0xd27459, piste: 0x8a96a6, mound: 0xb8604a };

const brickTex = makeTexture(64, 64, (c, w, h) => {
  c.fillStyle = '#e8dcd0'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#c0553a';
  for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) c.fillRect(x * 32 + (y % 2) * 16 + 2, y * 16 + 2, 28, 12);
}, 1, 2);
const brick = toon(0xffffff, { map: brickTex, outlineColor: 0x4a1a10 });
const metal = T(0x9aa3ad);
const darkMetal = T(0x5a6470);

// ---------------------------------------------------------------------
//  Scenery
// ---------------------------------------------------------------------
export function buildAntenna() {
  const g = new THREE.Group();
  const h = rand(2, 3.2);
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, h, 6), darkMetal, 0, h / 2, 0));
  for (let i = 0; i < 4; i++) {
    const w = 1.2 - i * 0.22;
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, w, 5).rotateZ(Math.PI / 2), metal, 0, h * 0.6 + i * 0.22, 0));
  }
  g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), toon(0xff3b3b, { emissive: 0xaa0000, outline: false }), 0, h + 0.05, 0));
  g.add(mesh(new RoundedBoxGeometry(0.4, 0.15, 0.4, 1, 0.04), darkMetal, 0, 0.07, 0));
  return g;
}

export function buildDish() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.2, 8), darkMetal, 0, 0.6, 0));
  const dish = mesh(new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.35), T(0xf2f4f8, { side: THREE.DoubleSide }), 0, 1.25, 0);
  dish.rotation.x = -1.0;
  g.add(dish);
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 5), darkMetal, 0, 1.35, 0.2).rotateX(-1.0));
  return g;
}

export function buildPlantPot() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.45, 12), T(0xd8755a), 0, 0.22, 0));
  const leaf = T(pick([0x3fa357, 0x4fb86a, 0x2f8a47]));
  for (let i = 0; i < 6; i++) {
    const l = mesh(new THREE.SphereGeometry(0.22, 8, 6).scale(0.5, 1.4, 0.3), leaf, Math.cos(i) * 0.12, 0.7, Math.sin(i) * 0.12);
    l.rotation.set(Math.sin(i) * 0.6, i, Math.cos(i) * 0.6);
    g.add(l);
  }
  if (Math.random() < 0.5) for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), T(pick([0xff4f7b, 0xffd23f, 0xffffff])), rand(-0.2, 0.2), rand(0.8, 1.0), rand(-0.2, 0.2)));
  return g;
}

export function buildSkylight() {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(1.4, 0.25, 1.0, 2, 0.05), darkMetal, 0, 0.12, 0));
  const glass = toon(0x9fd8ff, { emissive: 0x1a3a5a, outlineColor: 0x1a3a5a });
  for (const s of [-1, 1]) {
    const p = mesh(new THREE.BoxGeometry(1.3, 0.04, 0.6), glass, 0, 0.45, s * 0.22);
    p.rotation.x = s * 0.7;
    g.add(p);
  }
  return g;
}

// ---------------------------------------------------------------------
//  Obstacles
// ---------------------------------------------------------------------
export function buildChimney() {
  const g = new THREE.Group();
  const h = rand(1.9, 2.5);
  g.add(mesh(new RoundedBoxGeometry(0.85, h, 0.85, 2, 0.04), brick, 0, h / 2, 0));
  g.add(mesh(new RoundedBoxGeometry(1.0, 0.18, 1.0, 2, 0.04), T(0x8a8f98), 0, h + 0.05, 0));
  for (const x of [-0.18, 0.18]) g.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 10), T(0xc0553a), x, h + 0.3, 0));
  const smoke = toon(0xe8e8f0, { outline: false, opacity: 0.8 });
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.2 + i * 0.08, 10, 8), smoke, 0.1 + i * 0.12, h + 0.7 + i * 0.35, 0));
  return g;
}

/** Roof vent with a spinning turbine cap */
export function buildVent(variant = 0) {
  const g = new THREE.Group();
  const col = [0xb8c0ca, 0xd8a03a, 0x6fa8d8][variant % 3];
  g.add(mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.3, 14), T(col), 0, 0.65, 0));
  const cap = new THREE.Group();
  cap.name = 'cap';
  cap.position.y = 1.5;
  g.add(cap);
  cap.add(mesh(new THREE.SphereGeometry(0.42, 14, 10), T(0xe0e4ea)));
  const fin = toon(0x8a96a6, { outline: false });
  for (let i = 0; i < 10; i++) {
    const f = mesh(new THREE.BoxGeometry(0.03, 0.6, 0.16), fin, Math.cos(i * 0.63) * 0.41, 0, Math.sin(i * 0.63) * 0.41);
    f.rotation.y = -i * 0.63 + 0.5;
    cap.add(f);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), darkMetal, 0, 1.95, 0));
  return g;
}

export function buildRoofDomes(cluster = false) {
  const g = new THREE.Group();
  const glass = toon(0x9fd8ff, { emissive: 0x16304a, outlineColor: 0x16304a });
  const pieces = cluster ? [[-0.45, 0, 0.42], [0.45, 0.1, 0.4]] : [[0, 0, 0.55]];
  for (const [x, z, r] of pieces) {
    g.add(mesh(new THREE.CylinderGeometry(r + 0.06, r + 0.08, 0.14, 18), darkMetal, x, 0.07, z));
    g.add(mesh(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, x, 0.14, z));
    g.add(mesh(new THREE.SphereGeometry(r * 0.25, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xffffff, { outline: false, emissive: 0x8aa0b0 }), x - r * 0.3, 0.14 + r * 0.6, z + r * 0.3));
  }
  return g;
}

export function buildCopperPipe(double = false) {
  const g = new THREE.Group();
  const copper = T(0xd07a3a);
  const joint = T(0xa85a24);
  const layers = double ? [[0.22, -0.23], [0.22, 0.23], [0.6, 0]] : [[0.22, 0]];
  for (const [y, z] of layers) {
    const p = mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.6, 14), copper, 0, y, z);
    p.rotation.z = Math.PI / 2;
    g.add(p);
    for (const x of [-1.2, 0, 1.2]) { const j = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), joint, x, y, z); j.rotation.z = Math.PI / 2; g.add(j); }
  }
  // a little wheel valve on top
  g.add(mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 14).rotateX(Math.PI / 2), T(0xff3b3b), 0.5, double ? 0.86 : 0.48, 0));
  return g;
}

export function buildACUnits(count = 1) {
  const g = new THREE.Group();
  const box = T(0xdfe3e8);
  const grill = toon(0x5a6470, { outline: false });
  for (let i = 0; i < count; i++) {
    const u = new THREE.Group();
    u.position.y = i * 0.62;
    u.rotation.y = rand(-0.25, 0.25);
    u.add(mesh(new RoundedBoxGeometry(0.72, 0.6, 0.62, 2, 0.05), box, 0, 0.3, 0));
    u.add(mesh(new THREE.CircleGeometry(0.22, 18), grill, 0, 0.3, 0.315));
    const fan = toon(0xb8c0ca, { outline: false });
    for (let k = 0; k < 3; k++) u.add(mesh(new THREE.BoxGeometry(0.36, 0.06, 0.01), fan, 0, 0.3, 0.32).rotateZ(k * 1.05));
    g.add(u);
  }
  return g;
}

export function buildRailing() {
  const g = new THREE.Group();
  const rail = T(0x5a6878);
  for (const x of [-1.2, -0.6, 0, 0.6, 1.2]) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6), rail, x, 0.3, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 8).rotateZ(Math.PI / 2), rail, 0, 0.6, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6).rotateZ(Math.PI / 2), rail, 0, 0.32, 0));
  // a striped warning board
  const board = makeTexture(64, 16, (c, w, h) => { c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1238'; for (let i = -2; i < 8; i++) { c.beginPath(); c.moveTo(i * 12, h); c.lineTo(i * 12 + 6, h); c.lineTo(i * 12 + 12, 0); c.lineTo(i * 12 + 6, 0); c.fill(); } }, 2, 1);
  g.add(mesh(new THREE.BoxGeometry(2.4, 0.16, 0.04), toon(0xffffff, { map: board, outlineColor: 0x1b1238 }), 0, 0.45, 0.04));
  return g;
}

export function buildWaterTank() {
  const g = new THREE.Group();
  const wood = T(0x9a6a3c);
  const band = T(0x3a3e46);
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.2, 6), darkMetal, x, 0.6, z));
  g.add(mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 18), darkMetal, 0, 1.2, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.15, 1.2, 1.8, 18), wood, 0, 2.15, 0));
  for (const y of [1.6, 2.15, 2.7]) g.add(mesh(new THREE.TorusGeometry(1.2, 0.035, 4, 28).rotateX(Math.PI / 2), band, 0, y, 0));
  g.add(mesh(new THREE.ConeGeometry(1.3, 0.8, 18), T(0x5a6470), 0, 3.45, 0));
  g.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), T(0xffd23f), 0, 3.9, 0));
  return g;
}

/** A pigeon that waddles back and forth */
export function buildPigeon() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'body';
  g.add(body);
  const grey = T(0x8a92a8);
  const neck = T(0x6a8a8a);
  body.add(mesh(new THREE.SphereGeometry(0.34, 16, 12).scale(0.9, 0.85, 1.2), grey, 0, 0.42, 0));
  body.add(mesh(new THREE.SphereGeometry(0.2, 14, 10), neck, 0, 0.74, 0.22));
  body.add(mesh(new THREE.SphereGeometry(0.17, 14, 10), grey, 0, 0.92, 0.28));
  body.add(mesh(new THREE.ConeGeometry(0.05, 0.14, 8).rotateX(Math.PI / 2), T(0xffb020), 0, 0.9, 0.48));
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), toon(0xff8a1f, { outline: false }), s * 0.1, 0.96, 0.4));
    body.add(mesh(new THREE.SphereGeometry(0.022, 6, 5), toon(0x1b1238, { outline: false }), s * 0.11, 0.97, 0.43));
    const wing = mesh(new THREE.SphereGeometry(0.22, 10, 8).scale(0.3, 0.7, 1.2), T(0x6a7088), s * 0.3, 0.45, -0.05);
    wing.name = s < 0 ? 'wingL' : 'wingR';
    body.add(wing);
    g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 5), T(0xff6a6a), s * 0.1, 0.07, 0.05));
  }
  body.add(mesh(new THREE.ConeGeometry(0.16, 0.35, 6).rotateX(-Math.PI / 2 - 0.4), T(0x6a7088), 0, 0.5, -0.45));
  g.scale.setScalar(1.25);
  return g;
}

export function buildCat() {
  const g = new THREE.Group();
  const fur = T(pick([0xff9a3c, 0x3a3a46, 0xf2f2f2, 0x9a8a7a]));
  g.add(mesh(new THREE.SphereGeometry(0.22, 14, 10).scale(1, 1.2, 0.9), fur, 0, 0.26, 0));
  g.add(mesh(new THREE.SphereGeometry(0.17, 14, 10), fur, 0, 0.58, 0.05));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.14, 4), fur, s * 0.1, 0.74, 0.03));
    g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), toon(0x7ad04a, { outline: false, emissive: 0x1a4a00 }), s * 0.065, 0.61, 0.19));
  }
  g.add(mesh(new THREE.SphereGeometry(0.02, 6, 5), toon(0xff8fb0, { outline: false }), 0, 0.56, 0.215));
  const tail = mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 12, Math.PI * 1.2), fur, 0, 0.12, -0.12);
  tail.rotation.y = Math.PI / 2;
  g.add(tail);
  g.scale.setScalar(1.3);
  return g;
}

export function buildRoofShed() {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(3.0, 2.2, 2.4, 2, 0.06), brick, 0, 1.1, 0));
  g.add(mesh(new RoundedBoxGeometry(3.3, 0.22, 2.7, 2, 0.06), T(0x5a6470), 0, 2.3, 0));
  g.add(mesh(new RoundedBoxGeometry(0.8, 1.5, 0.08, 2, 0.03), T(0x2bb3a0), -0.6, 0.75, 1.22));
  const glow = toon(0xffe08a, { emissive: 0xd8901a, outline: false });
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.55, 0.05), glow, 0.75, 1.35, 1.22));
  // string lights
  const bulbs = [0xff4f7b, 0xffd23f, 0x45b3ff, 0x22c38e].map(c => toon(c, { emissive: c, outline: false }));
  for (let i = 0; i < 8; i++) g.add(mesh(new THREE.SphereGeometry(0.06, 6, 5), bulbs[i % 4], -1.4 + i * 0.4, 2.1 - Math.sin((i / 7) * Math.PI) * 0.2, 1.3));
  return g;
}

// City skyline with lit windows at sunset
export function buildSkyline() {
  const g = new THREE.Group();
  const winTex = makeTexture(64, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    for (let y = 6; y < h - 6; y += 12) for (let x = 6; x < w - 6; x += 12) {
      c.fillStyle = Math.random() < 0.45 ? '#ffd27a' : '#3a3e5a';
      c.fillRect(x, y, 7, 8);
    }
  });
  const cols = [0x5a4a7a, 0x6a4a6a, 0x4a4a72, 0x7a5a6a];
  const mats = cols.map(c => { const m = toon(c, { outline: false, map: winTex }).clone(); m.fog = false; return m; });
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 + Math.random() * 0.05;
    const r = 200 + Math.random() * 90;
    const h = rand(30, 110), w = rand(14, 30);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats[i % 4]);
    m.position.set(Math.cos(a) * r, h / 2 - 10, Math.sin(a) * r);
    m.rotation.y = -a;
    g.add(m);
    if (i % 7 === 0) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(w * 0.35, h * 0.35, 4), mats[(i + 1) % 4]);
      spire.position.y = h / 2 + h * 0.17;
      m.add(spire);
    }
  }
  // a big setting sun
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffc070, fog: false });
  sunMat.userData.outlineParameters = { visible: false };
  const sun = new THREE.Mesh(new THREE.CircleGeometry(26, 32), sunMat);
  sun.position.set(60, 30, -250);
  sun.lookAt(0, 0, 0);
  g.add(sun);
  return g;
}

let puddleTex = null;
export function puddleMaterial() {
  puddleTex ??= makeTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#5fa8e0'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3;
    for (let r = 50; r > 5; r -= 14) { c.beginPath(); c.ellipse(w / 2, h / 2, r, r * 0.6, 0, 0, Math.PI * 2); c.stroke(); }
  });
  return toon(0xffffff, { map: puddleTex, outline: false, opacity: 0.88, emissive: 0x10304a });
}

// Clay roof tiles all around, slate tiles on the track
export function roofGroundTexture() {
  return makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(90,30,20,0.35)'; g.lineWidth = 3;
    for (let y = 0; y < s; y += 16) {
      for (let x = 0; x < s; x += 16) { g.beginPath(); g.arc(x + ((y / 16) % 2) * 8 + 8, y + 16, 8, Math.PI, 0); g.stroke(); }
    }
  }, 40, 40);
}
export function roofPisteTexture() {
  return makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(30,40,60,0.25)'; g.lineWidth = 2;
    for (let y = 0; y <= s; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); }
    for (let y = 0; y < s; y += 16) for (let x = (y / 16) % 2 ? 16 : 0; x < s; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); }
  });
}
