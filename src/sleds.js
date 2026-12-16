// All sleds, with their speed and abilities.
//
// All the things you can slide on. Each one has its own model, stats,
// how well it does on each surface (snow, sand, junk), and sometimes a special ability.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';
import { mesh, buildSled, makeTexture } from './props.js';

/*  speed / steer / jump multiply the rider's own stats.
    surface: speed multiplier per world surface.
    ability: 'shield' (survives one crash), 'magnet' (pulls in gifts),
             'float' (hangs longer in the air), 'grip' (never slips or sinks)            */
export const SLEDS = [
  { id: 'classic', name: 'Wooden Sled', desc: 'The trusty classic. Good at everything.', speed: 1.0, steer: 1.0, jump: 1.0, surface: { snow: 1.06, sand: 0.94, junk: 0.96 }, build: buildSled },
  { id: 'carpet', name: 'Magic Carpet', desc: 'Glides over sand as if it flies.', speed: 1.0, steer: 1.05, jump: 1.02, surface: { snow: 0.93, sand: 1.12, junk: 0.9 }, build: buildCarpet },
  { id: 'cardboard', name: 'Cardboard Box', desc: 'Light and quick on snow. Soggy elsewhere.', speed: 1.02, steer: 1.1, jump: 1.08, surface: { snow: 1.12, sand: 0.94, junk: 0.88 }, build: buildCardboard },
  { id: 'bathtub', name: 'Bathtub', desc: 'Heavy and tough: shrugs off one crash.', speed: 1.06, steer: 0.84, jump: 0.86, surface: { snow: 1.0, sand: 0.96, junk: 1.02 }, ability: 'shield', build: buildBathtub },
  { id: 'cart', name: 'Shopping Cart', desc: 'Rattles fast over junk. Wobbly in sand.', speed: 1.05, steer: 0.95, jump: 0.9, surface: { snow: 0.95, sand: 0.86, junk: 1.12 }, build: buildCart },
  { id: 'ironing', name: 'Ironing Board', desc: 'Long and super fast, but hard to turn.', speed: 1.1, steer: 0.82, jump: 0.95, surface: { snow: 1.04, sand: 1.0, junk: 0.95 }, build: buildIroningBoard },
  { id: 'hamster', name: 'Flipflap', desc: 'A giant fluffy friend. Pulls in gifts like a magnet!', speed: 0.97, steer: 1.05, jump: 1.1, surface: { snow: 1.0, sand: 1.0, junk: 1.0 }, ability: 'magnet', build: buildHamster },
  { id: 'unicorn', name: 'Unicorn', desc: 'Bouncy! Floats long in the air.', speed: 0.98, steer: 1.0, jump: 1.14, surface: { snow: 0.98, sand: 1.04, junk: 0.95 }, ability: 'float', build: buildUnicorn },
  { id: 'door', name: 'Front Door', desc: 'A sturdy wooden front door. Rumbles over scrap.', speed: 1.04, steer: 0.92, jump: 0.92, surface: { snow: 0.95, sand: 0.95, junk: 1.12 }, build: buildFrontDoor },
  { id: 'lid', name: 'Wheelie Bin', desc: 'A big bin on wheels: the sharpest steering of all.', speed: 0.95, steer: 1.25, jump: 1.0, surface: { snow: 1.02, sand: 0.95, junk: 1.06 }, build: buildKliko },
  { id: 'kitten', name: 'Kruimel', desc: 'Never slips: ice, oil and quicksand can’t stop her.', speed: 1.0, steer: 1.0, jump: 1.0, surface: { snow: 1.0, sand: 1.0, junk: 1.0 }, ability: 'grip', build: buildKitten },
  { id: 'dogbed', name: 'Dog Cushion', desc: 'Big, soft and cosy. Bounces a little higher.', speed: 0.96, steer: 1.02, jump: 1.08, surface: { snow: 1.04, sand: 1.06, junk: 0.92 }, build: buildDogBed },
];
export const sledById = id => SLEDS.find(s => s.id === id) || SLEDS[0];

export const ABILITIES = {
  shield: { icon: '🛡️', label: 'Survives one crash' },
  magnet: { icon: '🧲', label: 'Gift magnet' },
  float: { icon: '🎈', label: 'Floaty jumps' },
  grip: { icon: '🦶', label: 'Never slips' },
};

/** Stats as 1–5 pips for the interface */
export const pips = m => Math.max(1, Math.min(5, Math.round((m - 0.8) / 0.1) + 1));
/** How well a sled fits a surface: 3 = great, 2 = good, 1 = meh */
export const fit = m => (m >= 1.08 ? 3 : m >= 0.98 ? 2 : 1);

const DS = THREE.DoubleSide;
const out = c => new THREE.Color(c).multiplyScalar(0.35).getHex();
const UP = new THREE.Vector3(0, 1, 0);

// A rounded limb (capsule) running from point a to point b
function limb(a, b, r, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = mesh(new THREE.CapsuleGeometry(r, dir.length(), 6, 12), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return m;
}

// A little paw with four claws, pointing along dir (a direction on the ground)
function paw(pos, dir, r, padMat, clawMat) {
  const p = new THREE.Group();
  p.position.copy(pos);
  p.rotation.y = Math.atan2(dir.x, dir.z);
  p.add(mesh(new THREE.SphereGeometry(r, 14, 10).scale(1, 0.55, 1.25), padMat));
  for (let i = 0; i < 4; i++) {
    p.add(mesh(new THREE.SphereGeometry(r * 0.28, 8, 6), padMat, (i - 1.5) * r * 0.42, r * 0.12, r * 1.0)); // toes
    const claw = mesh(new THREE.ConeGeometry(r * 0.13, r * 0.6, 6), clawMat, (i - 1.5) * r * 0.42, r * 0.05, r * 1.4);
    claw.rotation.x = Math.PI / 2 + 0.35; // pointing forward and a bit down
    p.add(claw);
  }
  return p;
}

// ---------------------------------------------------------------------
//  Magic carpet: a thick Persian rug with an ornate pattern, fringe and gold tassels.
//  It ripples gently, as if it really flies.
// ---------------------------------------------------------------------
let carpetTex = null;
function buildCarpet({ length: L, width: W }) {
  carpetTex ??= makeTexture(256, 512, (c, w, h) => {
    const red = '#a8232f', deep = '#6e1020', gold = '#f2c14e', blue = '#1f4e8c', cream = '#f7e1a1', teal = '#2a8c8c';
    c.fillStyle = red; c.fillRect(0, 0, w, h);
    // fine woven texture
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
    // borders: gold, then a blue band with little gold diamonds, then gold again
    c.fillStyle = gold; c.fillRect(6, 6, w - 12, h - 12);
    c.fillStyle = blue; c.fillRect(14, 14, w - 28, h - 28);
    c.fillStyle = gold;
    for (let y = 26; y < h - 20; y += 18) { for (const x of [20, w - 20]) { c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 4, y); c.lineTo(x, y + 6); c.lineTo(x - 4, y); c.fill(); } }
    for (let x = 34; x < w - 30; x += 18) { for (const y of [20, h - 20]) { c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x, y - 4); c.lineTo(x + 6, y); c.lineTo(x, y + 4); c.fill(); } }
    c.fillStyle = gold; c.fillRect(28, 28, w - 56, h - 56);
    c.fillStyle = red; c.fillRect(32, 32, w - 64, h - 64);
    const diamond = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - ry); c.lineTo(x + rx, y); c.lineTo(x, y + ry); c.lineTo(x - rx, y); c.fill(); };
    // the big centre medallion
    diamond(w / 2, h / 2, 84, 150, deep);
    diamond(w / 2, h / 2, 74, 136, gold);
    diamond(w / 2, h / 2, 64, 120, blue);
    diamond(w / 2, h / 2, 40, 76, red);
    diamond(w / 2, h / 2, 22, 40, gold);
    diamond(w / 2, h / 2, 10, 18, teal);
    for (const dy of [-1, 1]) { diamond(w / 2, h / 2 + dy * 170, 20, 26, gold); diamond(w / 2, h / 2 + dy * 170, 9, 12, blue); }
    // corner pieces
    for (const [x, y] of [[32, 32], [w - 32, 32], [32, h - 32], [w - 32, h - 32]]) {
      c.fillStyle = blue; c.beginPath(); c.arc(x, y, 34, 0, Math.PI * 2); c.fill();
      c.fillStyle = gold; c.beginPath(); c.arc(x, y, 22, 0, Math.PI * 2); c.fill();
      c.fillStyle = red; c.beginPath(); c.arc(x, y, 12, 0, Math.PI * 2); c.fill();
    }
    // little cream flowers scattered on the field
    c.fillStyle = cream;
    for (let y = 60; y < h - 50; y += 34) for (const x of [56, w - 56]) {
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; c.beginPath(); c.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3.2, 0, Math.PI * 2); c.fill(); }
    }
  });
  const g = new THREE.Group();
  const cw = W * 1.35, cl = L * 1.05;
  const geo = new THREE.PlaneGeometry(cw, cl, 8, 28);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const base = Float32Array.from(pos.array);
  const waveY = (x, z, t) => { // how high the rug is at one spot; the fringe and tassels use this too
    const curl = z < -cl * 0.36 ? (-cl * 0.36 - z) * 0.55 : 0; // the front curls up
    return 0.028 * Math.sin(z * 5 - t * 6 + x * 2) + curl * curl * 2.2 + 0.012 * Math.sin(x * 9 + t * 4);
  };
  const shapeIt = t => {
    for (let i = 0; i < pos.count; i++) pos.setY(i, waveY(base[i * 3], base[i * 3 + 2], t));
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
  shapeIt(0);
  const top = mesh(geo, toon(0xffffff, { map: carpetTex, side: DS, outlineColor: 0x4a0f14 }), 0, 0.13, 0);
  const under = mesh(geo, toon(0x5a0e18, { side: DS, outline: false }), 0, 0.105, 0); // gives the rug some thickness
  g.add(under, top);
  // cream fringe on both short ends, and fat golden tassels on the corners
  const fringe = toon(0xf7e8c4, { outline: false });
  const gold = toon(0xf2c14e, { outlineColor: 0x6b4a00 });
  const threads = [], tassels = [];
  for (const end of [-1, 1]) {
    for (let i = 0; i <= 16; i++) {
      const x = -cw / 2 + (i / 16) * cw;
      const f = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 4), fringe);
      g.add(f);
      threads.push({ f, x, end });
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tassel = new THREE.Group(); // hangs from its corner, so it can swing
    tassel.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), gold));
    tassel.add(mesh(new THREE.ConeGeometry(0.035, 0.12, 8), gold, 0, -0.07, 0));
    g.add(tassel);
    tassels.push({ tassel, x: sx * cw / 2, z: sz * cl / 2 });
  }
  // Keep the ends attached to the waving rug
  const moveEnds = t => {
    for (const { f, x, end } of threads) {
      const z = end * cl / 2, y = waveY(x, z, t);
      const slope = (y - waveY(x, z - end * 0.04, t)) / 0.04; // the threads continue in the rug's direction
      const len = Math.hypot(1, slope);
      f.position.set(x, 0.12 + y + 0.04 * slope / len, z + end * 0.04 / len);
      f.rotation.x = Math.atan2(end, slope);
    }
    for (const { tassel, x, z } of tassels) {
      tassel.position.set(x, 0.12 + waveY(x, z, t), z);
      const late = t * 6 - 0.9; // the swing comes a moment after the wave
      tassel.rotation.set(0.3 * Math.sin(z * 5 - late + x * 2), 0, 0.18 * Math.sin(x * 9 + t * 4 - 0.9));
    }
  };
  moveEnds(0);
  g.userData.deckTop = 0.15;
  g.userData.animate = t => { shapeIt(t); moveEnds(t); };
  return g;
}

// ---------------------------------------------------------------------
//  Cardboard box, flattened, with a folded-up front flap
// ---------------------------------------------------------------------
let boxTex = null;
function buildCardboard({ length: L, width: W }) {
  boxTex ??= makeTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#c99a62'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(120,80,40,0.15)';
    for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 2, h);
    c.save(); c.translate(w / 2, h / 2); c.rotate(-0.12);
    c.strokeStyle = '#d6342c'; c.lineWidth = 6; c.strokeRect(-80, -26, 160, 52);
    c.fillStyle = '#d6342c'; c.font = '800 34px "Bricolage Grotesque", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('FRAGILE', 0, 2);
    c.restore();
  });
  const g = new THREE.Group();
  const brown = toon(0xc99a62, { outlineColor: 0x5a3a14 });
  const base = mesh(new RoundedBoxGeometry(W * 1.25, 0.07, L, 2, 0.02), brown, 0, 0.05, 0);
  g.add(base);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.1, W * 0.55), toon(0xffffff, { map: boxTex, outline: false }));
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, 0.087, L * 0.25);
  g.add(label);
  const flap = mesh(new RoundedBoxGeometry(W * 1.25, 0.05, 0.36, 2, 0.02), brown, 0, 0.16, -L / 2 - 0.08);
  flap.rotation.x = -0.9;
  g.add(flap);
  for (const s of [-1, 1]) {
    const side = mesh(new RoundedBoxGeometry(0.05, 0.16, L * 0.9, 2, 0.02), brown, s * W * 0.64, 0.12, 0);
    side.rotation.z = s * 0.35;
    g.add(side);
  }
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.075, L * 0.98), toon(0xe0c79a, { outline: false }), 0, 0.055, 0)); // tape
  g.userData.deckTop = 0.09;
  return g;
}

// ---------------------------------------------------------------------
//  Bathtub with golden feet, bubbles and a tap
// ---------------------------------------------------------------------
function buildBathtub({ length: L, width: W }) {
  const g = new THREE.Group();
  const white = toon(0xf8fbff, { outlineColor: 0x6b7c99 });
  const tw = W * 1.4, tl = L * 1.08;
  g.add(mesh(new RoundedBoxGeometry(tw, 0.5, tl, 4, 0.16), white, 0, 0.38, 0));
  // the inside: a slightly smaller, light blue "water" top
  const water = mesh(new RoundedBoxGeometry(tw - 0.12, 0.04, tl - 0.12, 3, 0.02), toon(0x8fd4ff, { emissive: 0x123a55, outline: false }), 0, 0.6, 0);
  g.add(water);
  const foam = toon(0xffffff, { outline: false });
  for (let i = 0; i < 9; i++) {
    const r = 0.05 + Math.random() * 0.06;
    g.add(mesh(new THREE.SphereGeometry(r, 10, 8), foam, (Math.random() - 0.5) * (tw - 0.3), 0.63, (Math.random() - 0.5) * (tl - 0.3)));
  }
  const gold = toon(0xf2c14e, { outlineColor: 0x6b4a00 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8).scale(1, 1.4, 1), gold, sx * (tw / 2 - 0.12), 0.09, sz * (tl / 2 - 0.14)));
  }
  const chrome = toon(0xd9e2ec, { outlineColor: 0x4b5566 });
  const tap = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 10), chrome, 0, 0.75, -tl / 2 + 0.1);
  g.add(tap);
  const spout = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 10), chrome, 0, 0.88, -tl / 2 + 0.17);
  spout.rotation.x = Math.PI / 2;
  g.add(spout);
  g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), toon(0xff5a5a), 0.09, 0.9, -tl / 2 + 0.1));
  g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), toon(0x4a90ff), -0.09, 0.9, -tl / 2 + 0.1));
  g.userData.deckTop = 0.4;
  return g;
}

// ---------------------------------------------------------------------
//  Shopping cart: wire basket, red handle, four wheels
// ---------------------------------------------------------------------
let wireTex = null;
function buildCart({ length: L, width: W }) {
  wireTex ??= makeTexture(64, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < w; i += 16) { c.fillRect(i, 0, 4, h); c.fillRect(0, i, w, 4); }
  });
  const g = new THREE.Group();
  const bw = W * 1.35, bl = L * 1.0, bh = 0.42, by = 0.3;
  const wire = new THREE.MeshToonMaterial({ color: 0xc9d3df, map: wireTex, alphaTest: 0.5, side: DS, transparent: false });
  wire.userData.outlineParameters = { visible: false };
  const panel = (w, h, x, y, z, ry, rx = 0) => {
    const tex = wireTex.clone();
    tex.repeat.set(w * 5, h * 5);
    tex.needsUpdate = true;
    const m = wire.clone();
    m.map = tex;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z);
    p.rotation.set(rx, ry, 0);
    g.add(p);
  };
  panel(bw, bl, 0, by, 0, 0, -Math.PI / 2);
  panel(bl, bh, -bw / 2, by + bh / 2, 0, Math.PI / 2);
  panel(bl, bh, bw / 2, by + bh / 2, 0, Math.PI / 2);
  panel(bw, bh, 0, by + bh / 2, -bl / 2, 0);
  panel(bw, bh, 0, by + bh / 2, bl / 2, 0);
  const metal = toon(0xb7c2cf, { outlineColor: 0x404a58 });
  const bar = (w, h, d, x, y, z) => g.add(mesh(new THREE.BoxGeometry(w, h, d), metal, x, y, z));
  for (const y of [by, by + bh]) { bar(bw, 0.03, 0.03, 0, y, -bl / 2); bar(bw, 0.03, 0.03, 0, y, bl / 2); bar(0.03, 0.03, bl, -bw / 2, y, 0); bar(0.03, 0.03, bl, bw / 2, y, 0); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bar(0.03, bh, 0.03, sx * bw / 2, by + bh / 2, sz * bl / 2);
  // handle at the back
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.BoxGeometry(0.03, 0.03, 0.3), metal, s * bw / 2, by + bh + 0.06, bl / 2 + 0.13);
    arm.rotation.x = -0.4;
    g.add(arm);
  }
  g.add(mesh(new RoundedBoxGeometry(bw + 0.06, 0.07, 0.07, 2, 0.03), toon(0xe5342f), 0, by + bh + 0.12, bl / 2 + 0.26));
  // wheels
  const tire = toon(0x2a2d33);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    bar(0.025, 0.2, 0.025, sx * (bw / 2 - 0.06), 0.2, sz * (bl / 2 - 0.08));
    const wheel = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14), tire, sx * (bw / 2 - 0.06), 0.075, sz * (bl / 2 - 0.08));
    wheel.rotation.z = Math.PI / 2;
    g.add(wheel);
  }
  g.userData.deckTop = by + 0.03;
  return g;
}

// ---------------------------------------------------------------------
//  Ironing board with a polka-dot cover (and the iron still on it)
// ---------------------------------------------------------------------
let dotsTex = null;
function buildIroningBoard({ length: L, width: W }) {
  dotsTex ??= makeTexture(64, 64, (c, w, h) => {
    c.fillStyle = '#7cc7ff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff';
    for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { c.beginPath(); c.arc(x, y, (x + y) % 32 ? 4 : 7, 0, Math.PI * 2); c.fill(); }
  }, 1, 1);
  const g = new THREE.Group();
  const bl = L * 1.15, bw = W * 1.05;
  const shape = new THREE.Shape();
  shape.moveTo(-bw / 2, bl / 2);
  shape.lineTo(-bw / 2, -bl * 0.15);
  shape.quadraticCurveTo(-bw / 2, -bl / 2, 0, -bl / 2 - 0.05); // pointy front
  shape.quadraticCurveTo(bw / 2, -bl / 2, bw / 2, -bl * 0.15);
  shape.lineTo(bw / 2, bl / 2);
  shape.lineTo(-bw / 2, bl / 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
  geo.rotateX(Math.PI / 2);
  const tex = dotsTex.clone();
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  g.add(mesh(geo, toon(0xffffff, { map: tex, outlineColor: 0x1f5c8c }), 0, 0.14, 0));
  // folded legs underneath
  const metal = toon(0x9aa6b4, { outlineColor: 0x3a4250 });
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.018, 0.018, bl * 0.8, 8), metal, s * bw * 0.3, 0.06, 0);
    leg.rotation.x = Math.PI / 2;
    g.add(leg);
  }
  // the iron, resting at the back
  const iron = new THREE.Group();
  iron.add(mesh(new RoundedBoxGeometry(0.2, 0.08, 0.32, 2, 0.03), toon(0xff7a59, { outlineColor: 0x6b2410 }), 0, 0.04, 0));
  iron.add(mesh(new RoundedBoxGeometry(0.05, 0.08, 0.2, 2, 0.02), toon(0x333840), 0, 0.12, 0.02));
  iron.position.set(0, 0.17, bl / 2 - 0.05);
  iron.rotation.y = 0.4;
  iron.scale.setScalar(Math.min(1.2, L / 1.3));
  g.add(iron);
  g.userData.deckTop = 0.19;
  return g;
}

// ---------------------------------------------------------------------
//  The giant hamster: dark brown/grey, very fluffy and very cute
// ---------------------------------------------------------------------
function buildHamster({ length: L, width: W }) {
  const g = new THREE.Group();
  const s = Math.min(1.15, Math.max(0.78, L / 1.6)); // overall size
  const fur = toon(0x6e5d52, { outlineColor: 0x2a1f19 });
  const light = toon(0xd8c4b0, { outlineColor: 0x6b5545 });
  const pink = toon(0xff9fb5, { outlineColor: 0x8c3a50 });
  const black = toon(0x16110f, { outline: false });
  const shine = toon(0xffffff, { outline: false, emissive: 0xffffff });
  const bodyLen = L * 0.62;
  const bw = W * 0.78 + 0.12; // half-width of the body
  // A plump, pear-shaped body: a big round bottom at the back that flows into a smaller chest
  g.add(mesh(new THREE.SphereGeometry(1, 32, 24).scale(bw, 0.5 * s, bodyLen * 0.62), fur, 0, 0.46 * s, bodyLen * 0.3));
  g.add(mesh(new THREE.SphereGeometry(1, 32, 24).scale(bw * 0.86, 0.46 * s, bodyLen * 0.6), fur, 0, 0.47 * s, -bodyLen * 0.32));
  // soft cream belly that wraps up the sides a little, like a real hamster
  g.add(mesh(new THREE.SphereGeometry(1, 28, 20).scale(bw * 0.94, 0.38 * s, bodyLen * 0.9), light, 0, 0.32 * s, 0));
  // fluffy cheek-like fur puffs along the hips, so the outline looks soft instead of smooth
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = bodyLen * (0.55 - i * 0.22);
      g.add(mesh(new THREE.SphereGeometry(0.13 * s, 14, 10).scale(0.7, 1, 1.15), fur, side * bw * (0.92 - i * 0.04), 0.5 * s, z));
    }
  }
  // four short legs stretched out front and back (superhero style!) with pink paws and little white claws
  const footMat = toon(0xf5b8c4, { outlineColor: 0x8c3a50 });
  const clawMat = toon(0xfffaf0, { outlineColor: 0x3a2a20, thickness: 0.003 });
  for (const side of [-1, 1]) {
    const fa = new THREE.Vector3(side * bw * 0.6, 0.2 * s, -bodyLen * 0.78);
    const fb = new THREE.Vector3(side * bw * 0.8, 0.09, -bodyLen * 1.02);
    g.add(limb(fa, fb, 0.095 * s, fur));
    g.add(paw(fb, new THREE.Vector3(side * 0.35, 0, -1), 0.1 * s, footMat, clawMat));
    const ba = new THREE.Vector3(side * bw * 0.68, 0.22 * s, bodyLen * 0.68);
    const bb = new THREE.Vector3(side * bw * 0.84, 0.08, bodyLen * 0.98);
    g.add(limb(ba, bb, 0.105 * s, fur));
    g.add(paw(bb, new THREE.Vector3(side * 0.4, 0, 1), 0.115 * s, footMat, clawMat));
  }
  // head
  const head = new THREE.Group();
  head.position.set(0, 0.62 * s, -bodyLen - 0.12 * s);
  g.add(head);
  const hs = 0.36 * s;
  head.add(mesh(new THREE.SphereGeometry(hs, 28, 20).scale(1.12, 0.95, 1), fur));
  head.add(mesh(new THREE.SphereGeometry(hs * 0.62, 20, 16).scale(1.3, 0.85, 1), light, 0, -hs * 0.35, -hs * 0.55)); // muzzle
  for (const side of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(hs * 0.42, 18, 14), light, side * hs * 0.72, -hs * 0.3, -hs * 0.35)); // puffy cheeks
    head.add(mesh(new THREE.SphereGeometry(hs * 0.16, 12, 10).scale(1, 0.6, 0.4), pink, side * hs * 0.62, -hs * 0.18, -hs * 0.78)); // blush
    const ear = mesh(new THREE.SphereGeometry(hs * 0.3, 14, 12).scale(1, 1, 0.45), fur, side * hs * 0.62, hs * 0.78, -hs * 0.05);
    ear.rotation.z = side * -0.3;
    head.add(ear);
    head.add(mesh(new THREE.SphereGeometry(hs * 0.18, 12, 10).scale(1, 1, 0.3), pink, side * hs * 0.62, hs * 0.78, -hs * 0.17));
    head.add(mesh(new THREE.SphereGeometry(hs * 0.14, 14, 12), black, side * hs * 0.4, hs * 0.18, -hs * 0.86)); // eyes
    head.add(mesh(new THREE.SphereGeometry(hs * 0.05, 8, 6), shine, side * hs * 0.4 + hs * 0.05, hs * 0.25, -hs * 0.98));
    // whiskers
    for (const w of [-1, 1]) {
      const wh = mesh(new THREE.CylinderGeometry(0.004, 0.004, hs * 0.9, 4), toon(0x2a1f19, { outline: false }), side * hs * 0.85, -hs * 0.25 + w * 0.03, -hs * 0.75);
      wh.rotation.z = Math.PI / 2 + w * 0.15;
      wh.rotation.y = side * 0.3;
      head.add(wh);
    }
  }
  head.add(mesh(new THREE.SphereGeometry(hs * 0.1, 10, 8), pink, 0, -hs * 0.1, -hs * 1.08)); // nose
  head.add(mesh(new RoundedBoxGeometry(hs * 0.22, hs * 0.18, hs * 0.05, 2, 0.01), toon(0xffffff, { outlineColor: 0x888888 }), 0, -hs * 0.55, -hs * 1.0)); // teeth
  g.add(mesh(new THREE.SphereGeometry(0.07 * s, 10, 8), light, 0, 0.42 * s, bodyLen * 0.92)); // tiny stubby tail
  g.userData.deckTop = 0.9 * s;
  g.userData.head = head;
  return g;
}

// ---------------------------------------------------------------------
//  Inflatable pool unicorn
// ---------------------------------------------------------------------
function buildUnicorn({ length: L, width: W }) {
  const g = new THREE.Group();
  const white = toon(0xfdfbff, { outlineColor: 0x9a6fb0 });
  const pink = toon(0xff8fc8, { outlineColor: 0x8c2a60 });
  const gold = toon(0xffd25a, { outlineColor: 0x7a5200, emissive: 0x3a2a00 });
  const ring = mesh(new THREE.TorusGeometry(0.5, 0.2, 18, 40), white, 0, 0.2, 0);
  ring.rotation.x = Math.PI / 2;
  ring.scale.set((W * 0.7 + 0.12) / 0.5, (L * 0.5) / 0.5, 1);
  g.add(ring);
  // glossy highlights
  const hi = toon(0xffffff, { outline: false, emissive: 0xffffff });
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 0.4, 3), hi, s * (W * 0.7 + 0.12), 0.36, 0));
  // neck and head at the front
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.25, -L * 0.5),
    new THREE.Vector3(0, 0.6, -L * 0.62),
    new THREE.Vector3(0, 0.95, -L * 0.6),
  ]);
  g.add(mesh(new THREE.TubeGeometry(neckCurve, 16, 0.14, 12, false), white));
  const head = new THREE.Group();
  head.position.set(0, 1.02, -L * 0.62);
  g.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.2, 20, 16).scale(0.9, 1, 1.15), white));
  head.add(mesh(new THREE.SphereGeometry(0.13, 16, 12).scale(1, 0.85, 1.1), pink, 0, -0.07, -0.18)); // snout
  const horn = mesh(new THREE.ConeGeometry(0.05, 0.28, 12), gold, 0, 0.25, -0.05);
  horn.rotation.x = -0.35;
  head.add(horn);
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), toon(0x1a1a22, { outline: false }), s * 0.1, 0.04, -0.15));
    const ear = mesh(new THREE.ConeGeometry(0.05, 0.12, 8), white, s * 0.1, 0.19, 0.04);
    ear.rotation.z = s * -0.3;
    head.add(ear);
    head.add(mesh(new THREE.SphereGeometry(0.04, 8, 6).scale(1, 0.6, 0.4), pink, s * 0.13, -0.04, -0.14));
  }
  // rainbow mane and tail
  const rainbow = [0xff5a6e, 0xffa63d, 0xffe04d, 0x5fd17a, 0x4aa3ff, 0xa56bff];
  rainbow.forEach((c, i) => {
    const t = i / (rainbow.length - 1);
    const p = neckCurve.getPoint(0.25 + t * 0.75);
    g.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), toon(c, { outline: false }), 0, p.y + 0.08, p.z + 0.12));
    g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), toon(c, { outline: false }), (i - 2.5) * 0.05, 0.3 + i * 0.03, L * 0.5 + 0.05 + i * 0.02));
  });
  g.userData.deckTop = 0.2;
  return g;
}

// ---------------------------------------------------------------------
//  A wooden front door lying flat: raised panels, a little window,
//  brass knob, letterbox and house number
// ---------------------------------------------------------------------
let doorTex = null, numberTex = null;
function buildFrontDoor({ length: L, width: W }) {
  doorTex ??= makeTexture(128, 256, (c, w, h) => {
    c.fillStyle = '#2f7d5a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { // painted wood grain
      c.strokeStyle = `rgba(0,30,15,${0.06 + Math.random() * 0.08})`;
      c.lineWidth = 1 + Math.random() * 2;
      const x = Math.random() * w;
      c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); c.stroke();
    }
  });
  numberTex ??= makeTexture(128, 64, (c, w, h) => {
    c.fillStyle = '#f2c14e'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#6b4a00'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#3a2a00'; c.font = '700 42px "Fredoka", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('12', w / 2, h / 2 + 2);
  });
  const g = new THREE.Group();
  // a real door: 2.20 m tall (2.60 m when two people share it), whoever rides it
  const both = L >= 2;
  const dw = both ? 1.02 : 0.92, dl = both ? 2.6 : 2.2, th = 0.08, y0 = 0.08;
  const top = y0 + th / 2;
  const paint = toon(0xffffff, { map: doorTex, outlineColor: 0x0d3a26 });
  const panelMat = toon(0x3d9a70, { outlineColor: 0x0d3a26, thickness: 0.003 });
  const brass = toon(0xf2c14e, { outlineColor: 0x6b4a00, emissive: 0x2a1c00 });
  g.add(mesh(new RoundedBoxGeometry(dw, th, dl, 3, 0.02), paint, 0, y0, 0));
  // a white frame strip around the edge
  const trim = toon(0xf4efe6, { outlineColor: 0x6a6458, thickness: 0.003 });
  for (const sx of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(0.04, 0.03, dl - 0.02, 2, 0.01), trim, sx * (dw / 2 - 0.02), top + 0.005, 0));
  // raised panels at the back half
  for (const sx of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(dw * 0.34, 0.025, dl * 0.32, 2, 0.01), panelMat, sx * dw * 0.21, top + 0.01, dl * 0.27));
  // window with four panes near the front
  const winL = dl * 0.26, winW = dw * 0.72, wz = -dl * 0.3;
  g.add(mesh(new RoundedBoxGeometry(winW + 0.05, 0.03, winL + 0.05, 2, 0.01), trim, 0, top + 0.008, wz));
  const glass = mesh(new THREE.BoxGeometry(winW, 0.012, winL), toon(0x9fdcff, { emissive: 0x1a4a66, outline: false }), 0, top + 0.026, wz);
  g.add(glass);
  g.add(mesh(new THREE.BoxGeometry(0.025, 0.02, winL), trim, 0, top + 0.03, wz));
  g.add(mesh(new THREE.BoxGeometry(winW, 0.02, 0.025), trim, 0, top + 0.03, wz));
  g.add(mesh(new THREE.PlaneGeometry(winW * 0.3, 0.025).rotateX(-Math.PI / 2).rotateY(0.6), toon(0xffffff, { emissive: 0xffffff, outline: false }), -winW * 0.22, top + 0.034, wz - winL * 0.18)); // glint
  // brass letterbox, house number and doorknob
  g.add(mesh(new RoundedBoxGeometry(dw * 0.4, 0.02, 0.07, 2, 0.01), brass, 0, top + 0.012, -dl * 0.06));
  g.add(mesh(new THREE.BoxGeometry(dw * 0.3, 0.01, 0.015), toon(0x2a1c00, { outline: false }), 0, top + 0.023, -dl * 0.06));
  const num = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), toon(0xffffff, { map: numberTex, outline: false, side: DS }));
  num.rotation.x = -Math.PI / 2;
  num.position.set(0, top + 0.012, -dl * 0.13);
  g.add(num);
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), brass, dw * 0.38, top + 0.02, dl * 0.04));
  g.add(mesh(new THREE.SphereGeometry(0.045, 12, 10), brass, dw * 0.38, top + 0.06, dl * 0.04));
  // dark hinges on the other side
  for (const z of [-0.32, 0, 0.32]) g.add(mesh(new THREE.BoxGeometry(0.03, 0.05, 0.1), toon(0x2a2d33), -dw / 2 - 0.005, y0, z * dl));
  g.userData.deckTop = top + 0.03;
  g.userData.length = dl; // longer than other sleds: counts for bumping into things too
  return g;
}

// ---------------------------------------------------------------------
//  A "kliko": a dark grey Dutch wheelie bin with a blue lid, lying on its back.
//  The lid is at the front, the wheels are at the back.
// ---------------------------------------------------------------------
function buildKliko({ length: L, width: W }) {
  const g = new THREE.Group();
  const H = L * 0.88, w = W * 1.2 + 0.04, d = W * 0.95 + 0.08; // height, width and depth if it stood upright
  const taper = 0.84; // the bottom is smaller than the top
  const grey = toon(0x2c3037, { outlineColor: 0x0c0d11 });
  const dark = toon(0x1f2228, { outlineColor: 0x0c0d11 });
  const blue = toon(0x2263b0, { outlineColor: 0x0d2a52 });
  const lightBlue = toon(0x2f74c4, { outline: false });
  const box = (bw, bh, bd, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(bw, bh, bd, 4, r), mat, x, y, z);

  // Built standing up (front = +z), and laid on its back at the end
  const bin = new THREE.Group();
  const bodyGeo = new RoundedBoxGeometry(w, H, d, 6, 0.07);
  const p = bodyGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.lerp(taper, 1, p.getY(i) / H + 0.5);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, (p.getZ(i) + d / 2) * k - d / 2); // the back stays straight
  }
  bin.add(mesh(bodyGeo, grey));
  // thick collar around the top, with little supports under it
  const top = H / 2;
  bin.add(box(w + 0.08, 0.11, d + 0.06, 0.025, dark, 0, top - 0.03, 0.01));
  bin.add(box(w + 0.12, 0.035, d + 0.1, 0.015, dark, 0, top + 0.02, 0.01));
  const rib = (x, z) => bin.add(box(0.035, 0.12, 0.035, 0.012, dark, x, top - 0.13, z));
  for (const x of [-0.36, -0.12, 0.12, 0.36]) rib(x * w, d / 2 - 0.005);
  for (const sx of [-1, 1]) for (const z of [-0.3, -0.1, 0.25]) rib(sx * (w / 2 - 0.005), z * d);

  // blue lid: a flat edge, a raised middle with a hollow, and two grips at the front corners
  bin.add(box(w + 0.07, 0.06, d + 0.06, 0.025, blue, 0, top + 0.065, 0.01));
  bin.add(box(w * 0.86, 0.1, d * 0.84, 0.045, blue, 0, top + 0.1, 0.01));
  bin.add(box(w * 0.5, 0.02, d * 0.22, 0.009, lightBlue, 0, top + 0.148, d * 0.2));
  bin.add(box(w * 0.5, 0.02, d * 0.22, 0.009, lightBlue, 0, top + 0.148, -d * 0.14));
  for (const sx of [-1, 1]) {
    const grip = mesh(new THREE.CapsuleGeometry(0.028, 0.1, 6, 10), blue, sx * w * 0.36, top + 0.125, d / 2 - 0.02);
    grip.rotation.z = Math.PI / 2;
    bin.add(grip);
  }
  // the bar at the back you pull it along with
  const bar = mesh(new THREE.CylinderGeometry(0.024, 0.024, w * 0.9, 10), dark, 0, top + 0.06, -d / 2 - 0.02);
  bar.rotation.z = Math.PI / 2;
  bin.add(bar);

  // lay it down; tip it just enough that the side you sit on is level
  const tip = Math.atan(d * (1 - taper) / H);
  bin.rotation.x = -Math.PI / 2 - tip;
  bin.position.y = d / 2 + 0.05 + d * (1 - taper) / 2;
  g.add(bin);

  // two wheels on an axle
  const r = 0.15, back = H / 2 - 0.1;
  for (const sx of [-1, 1]) {
    const wheel = new THREE.Group();
    wheel.position.set(sx * (w * taper / 2 + 0.05), r, back);
    wheel.rotation.z = Math.PI / 2;
    wheel.add(mesh(new THREE.CylinderGeometry(r, r, 0.07, 28), toon(0x1c1e23, { outlineColor: 0x060608 })));
    wheel.add(mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.078, 24), grey));
    wheel.add(mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.1, 14), dark));
    for (let i = 0; i < 3; i++) { // spokes
      const spoke = mesh(new THREE.BoxGeometry(r * 1.2, 0.084, 0.022), toon(0x1c1e23, { outline: false }));
      spoke.rotation.y = i * Math.PI / 3;
      wheel.add(spoke);
    }
    g.add(wheel);
  }
  const axle = mesh(new THREE.CylinderGeometry(0.02, 0.02, w * taper + 0.1, 8), dark, 0, r, back);
  axle.rotation.z = Math.PI / 2;
  g.add(axle);

  g.userData.deckTop = d + 0.04 + d * (1 - taper) / 2;
  return g;
}

// ---------------------------------------------------------------------
//  Kruimel: a cute black cat with big white spots, lying down, so you can ride on her back
// ---------------------------------------------------------------------
let catTex = null, catHeadTex = null;
// Black fur with white spots: [across, along, width, height] (0..1 of the picture)
const catFur = spots => makeTexture(256, 256, (c, w, h) => {
  c.fillStyle = '#25252c'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff8ef';
  for (const [u, v, rw, rh] of spots) for (const wrap of [-1, 0, 1]) { // (wraps round the seam)
    c.beginPath();
    for (let i = 0; i < 48; i++) { // a round spot with a slightly wobbly edge
      const a = i / 48 * Math.PI * 2, k = 1 + Math.sin(a * 3 + u * 20) * 0.1 + Math.sin(a * 5 + v * 30) * 0.06;
      c.lineTo((u + wrap + Math.cos(a) * rw * k) * w, (1 - v - Math.sin(a) * rh * k) * h);
    }
    c.fill();
  }
  for (let i = 0; i < 900; i++) { // soft strands of fur
    c.fillStyle = Math.random() < 0.5 ? `rgba(150,150,175,${Math.random() * 0.16})` : `rgba(0,0,0,${Math.random() * 0.12})`;
    c.fillRect(Math.random() * w, Math.random() * h, 1, 3 + Math.random() * 3);
  }
});
function buildKitten({ length: L, width: W }) {
  // body: top is at 0.75 across, the sides at 0.5 and 0/1; the tail end is at the top of the picture
  catTex ??= catFur([[0.6, 0.36, 0.1, 0.12], [0.95, 0.5, 0.1, 0.14], [0.8, 0.74, 0.12, 0.09], [0.5, 0.72, 0.08, 0.1]]);
  // head: her face is at 0.75 across. A white stripe between the eyes and one spot over an ear
  catHeadTex ??= catFur([[0.75, 0.5, 0.035, 0.22], [0.75, 0.36, 0.075, 0.1], [0.56, 0.72, 0.09, 0.13]]);
  const g = new THREE.Group();
  const s = Math.min(1.15, Math.max(0.8, L / 1.6));
  const fur = toon(0xffffff, { map: catTex, outlineColor: 0x060608 });
  const black = toon(0x25252c, { outlineColor: 0x060608 });
  const white = toon(0xfff8ef, { outlineColor: 0x8a6a50 });
  const pink = toon(0xffa3b5, { outlineColor: 0x8c3a50 });
  const bodyLen = L * 0.58;
  const bw = W * 0.7 + 0.1;
  // body: a ball turned on its side, with the spots on it
  const bodyGeo = new THREE.SphereGeometry(1, 36, 28);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(bw, 0.4 * s, bodyLen);
  g.add(mesh(bodyGeo, fur, 0, 0.42 * s, 0.05));
  // cream belly and chest
  g.add(mesh(new THREE.SphereGeometry(1, 24, 18).scale(bw * 0.86, 0.28 * s, bodyLen * 0.85), white, 0, 0.24 * s, 0));
  g.add(mesh(new THREE.SphereGeometry(0.3 * s, 20, 16).scale(1.1, 1, 0.8), white, 0, 0.42 * s, -bodyLen * 0.85));
  // round back legs (haunches) with white back paws
  for (const side of [-1, 1]) {
    const hg = new THREE.SphereGeometry(0.3 * s, 20, 16);
    hg.rotateX(Math.PI / 2);
    hg.scale(0.75, 1, 1.25);
    g.add(mesh(hg, fur, side * bw * 0.78, 0.32 * s, bodyLen * 0.5));
    g.add(mesh(new THREE.SphereGeometry(0.09 * s, 12, 10).scale(1, 0.55, 1.5), white, side * bw * 0.9, 0.05, bodyLen * 0.18));
  }
  // front legs stretched forward, ending in white mittens with little toes
  for (const side of [-1, 1]) {
    const a = new THREE.Vector3(side * bw * 0.45, 0.2 * s, -bodyLen * 0.62);
    const b = new THREE.Vector3(side * bw * 0.48, 0.08, -bodyLen * 1.12);
    g.add(limb(a, b, 0.075 * s, black));
    g.add(mesh(new THREE.SphereGeometry(0.095 * s, 14, 10).scale(1, 0.6, 1.3), white, b.x, 0.07, b.z - 0.04));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.03 * s, 8, 6), white, b.x + (i - 1) * 0.05 * s, 0.1, b.z - 0.12 * s));
  }
  // head
  const head = new THREE.Group();
  head.position.set(0, 0.74 * s, -bodyLen - 0.02);
  g.add(head);
  const hs = 0.33 * s;
  head.add(mesh(new THREE.SphereGeometry(hs, 30, 22).scale(1.15, 0.95, 1), toon(0xffffff, { map: catHeadTex, outlineColor: 0x060608 })));
  for (const side of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(hs * 0.42, 16, 12).scale(1.1, 0.85, 0.9), black, side * hs * 0.72, -hs * 0.32, -hs * 0.15)); // fluffy cheeks
    head.add(mesh(new THREE.SphereGeometry(hs * 0.3, 16, 12), white, side * hs * 0.2, -hs * 0.36, -hs * 0.8)); // muzzle
  }
  head.add(mesh(new THREE.SphereGeometry(hs * 0.2, 12, 10), white, 0, -hs * 0.55, -hs * 0.7)); // chin
  head.add(mesh(new THREE.SphereGeometry(hs * 0.1, 12, 10).scale(1.3, 0.8, 0.8), pink, 0, -hs * 0.17, -hs * 1.02)); // nose
  // big brown eyes with slit pupils
  const eyes = [];
  for (const side of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(side * hs * 0.4, hs * 0.08, -hs * 0.83);
    e.add(mesh(new THREE.SphereGeometry(hs * 0.25, 16, 12).scale(1, 1.08, 0.5), toon(0x9a5a2a, { outlineColor: 0x1b1238 })));
    e.add(mesh(new THREE.SphereGeometry(hs * 0.19, 12, 10).scale(0.4, 1, 0.5), toon(0x111111, { outline: false }), 0, 0, -hs * 0.06));
    e.add(mesh(new THREE.SphereGeometry(hs * 0.06, 8, 6), toon(0xffffff, { emissive: 0xffffff, outline: false }), side * -hs * 0.06, hs * 0.08, -hs * 0.1));
    e.rotation.y = side * 0.25;
    head.add(e);
    eyes.push(e);
    // triangle ears with pink insides
    const ear = mesh(new THREE.ConeGeometry(hs * 0.4, hs * 0.78, 4), black, side * hs * 0.6, hs * 0.88, -hs * 0.05);
    ear.rotation.set(0, Math.PI / 4, side * -0.35);
    ear.scale.set(1, 1, 0.5);
    head.add(ear);
    const inner = mesh(new THREE.ConeGeometry(hs * 0.26, hs * 0.55, 4), pink, side * hs * 0.58, hs * 0.84, -hs * 0.16);
    inner.rotation.set(0, Math.PI / 4, side * -0.35);
    inner.scale.set(1, 1, 0.4);
    head.add(inner);
    // whiskers
    for (const w of [-1, 0, 1]) {
      const wh = mesh(new THREE.CylinderGeometry(0.003, 0.003, hs * 1.1, 4), toon(0xffffff, { outline: false }), side * hs * 0.75, -hs * 0.32 + w * 0.025, -hs * 0.78);
      wh.rotation.z = Math.PI / 2 + w * 0.12 * side;
      wh.rotation.y = side * 0.25;
      head.add(wh);
    }
  }
  // a tiny smile
  for (const side of [-1, 1]) {
    const m = mesh(new THREE.TorusGeometry(hs * 0.08, hs * 0.015, 6, 12, Math.PI), toon(0x5a2a1a, { outline: false }), side * hs * 0.08, -hs * 0.33, -hs * 1.0);
    m.rotation.z = Math.PI;
    head.add(m);
  }
  // black tail with a white tip, curling along her side
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.3 * s, bodyLen * 0.95);
  g.add(tailGroup);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(bw * 0.5, -0.1 * s, 0.2 * s),
    new THREE.Vector3(bw * 1.0, -0.18 * s, -bodyLen * 0.3),
    new THREE.Vector3(bw * 1.02, -0.2 * s, -bodyLen * 0.9),
  ]);
  tailGroup.add(mesh(new THREE.TubeGeometry(curve, 30, 0.07 * s, 12, false), black));
  tailGroup.add(mesh(new THREE.SphereGeometry(0.085 * s, 14, 12).scale(1, 1, 1.5), white, bw * 1.02, -0.2 * s, -bodyLen * 0.9));
  g.userData.deckTop = 0.78 * s;
  g.userData.head = head;
  g.userData.animate = t => {
    tailGroup.rotation.y = Math.sin(t * 2.4) * 0.08;
    tailGroup.rotation.x = Math.sin(t * 1.7) * 0.05;
    const blink = (t % 3.6) < 0.12 ? 0.1 : 1;
    for (const e of eyes) e.scale.y = blink;
  };
  return g;
}

// ---------------------------------------------------------------------
//  A big, round dog cushion: a plaid bolster around a fleecy pillow
//  with paw prints, plus a chew bone
// ---------------------------------------------------------------------
let plaidTex = null, pawTex = null;
function buildDogBed({ length: L, width: W }) {
  plaidTex ??= makeTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#c9333f'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(25,35,80,0.55)';
    for (const p of [0, 64]) { c.fillRect(p + 8, 0, 22, h); c.fillRect(0, p + 8, w, 22); }
    c.fillStyle = 'rgba(255,255,255,0.5)';
    for (const p of [0, 64]) { c.fillRect(p + 44, 0, 3, h); c.fillRect(0, p + 44, w, 3); }
    c.fillStyle = 'rgba(255,210,63,0.5)';
    for (const p of [0, 64]) { c.fillRect(p + 18, 0, 2, h); c.fillRect(0, p + 18, w, 2); }
  }, 6, 1.5);
  pawTex ??= makeTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#f3e6d3'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    const pawPrint = (x, y, r) => {
      c.fillStyle = '#b98d64';
      c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); c.fill();
      for (const [dx, dy] of [[-1.1, -1.1], [-0.4, -1.6], [0.4, -1.6], [1.1, -1.1]]) { c.beginPath(); c.arc(x + dx * r, y + dy * r, r * 0.38, 0, Math.PI * 2); c.fill(); }
    };
    pawPrint(34, 44, 10);
    pawPrint(92, 100, 10);
  }, 3, 3);
  const g = new THREE.Group();
  const rx = W * 0.85 + 0.16, rz = L * 0.55;
  const tube = 0.17;
  // the soft bolster: a thick tube running around an oval, a bit lower at the front
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const front = Math.max(0, -Math.cos(a)); // 1 at the front (-z)
    pts.push(new THREE.Vector3(Math.sin(a) * rx, tube - front * 0.06, -Math.cos(a) * rz));
  }
  const bolster = new THREE.CatmullRomCurve3(pts, true);
  g.add(mesh(new THREE.TubeGeometry(bolster, 96, tube, 14, true), toon(0xffffff, { map: plaidTex, outlineColor: 0x4a0f18 })));
  // seam lines along the top of the bolster
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.clone().setY(p.y + tube * 0.98)), true), 96, 0.008, 4, true), toon(0xf7e8c4, { outline: false })));
  // the fleecy pillow in the middle
  const pillow = mesh(new THREE.SphereGeometry(1, 32, 16).scale(rx * 0.92, 0.1, rz * 0.92), toon(0xffffff, { map: pawTex, outlineColor: 0x8a6a50 }), 0, 0.08, 0);
  g.add(pillow);
  // a chew bone resting on the bolster
  const bone = new THREE.Group();
  const boneMat = toon(0xfff3dc, { outlineColor: 0x8a6a50 });
  bone.add(mesh(new THREE.CapsuleGeometry(0.03, 0.18, 4, 8).rotateZ(Math.PI / 2), boneMat));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bone.add(mesh(new THREE.SphereGeometry(0.04, 10, 8), boneMat, sx * 0.12, 0, sz * 0.03));
  bone.position.set(-rx * 0.72, tube * 2 + 0.02, rz * 0.55);
  bone.rotation.y = 0.7;
  g.add(bone);
  g.userData.deckTop = 0.17;
  return g;
}
