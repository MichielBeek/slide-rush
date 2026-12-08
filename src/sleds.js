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
  { id: 'hamster', name: 'Hamster', desc: 'A giant fluffy friend. Pulls in gifts like a magnet!', speed: 0.97, steer: 1.05, jump: 1.1, surface: { snow: 1.0, sand: 1.0, junk: 1.0 }, ability: 'magnet', build: buildHamster },
  { id: 'unicorn', name: 'Pool Unicorn', desc: 'Bouncy! Floats long in the air.', speed: 0.98, steer: 1.0, jump: 1.14, surface: { snow: 0.98, sand: 1.04, junk: 0.95 }, ability: 'float', build: buildUnicorn },
  { id: 'cardoor', name: 'Car Door', desc: 'Built for the junkyard. Solid steel.', speed: 1.04, steer: 0.92, jump: 0.92, surface: { snow: 0.95, sand: 0.95, junk: 1.12 }, build: buildCarDoor },
  { id: 'lid', name: 'Trash Can Lid', desc: 'Tiny and twitchy: the sharpest steering of all.', speed: 0.95, steer: 1.25, jump: 1.0, surface: { snow: 1.02, sand: 0.95, junk: 1.06 }, build: buildLid },
  { id: 'duck', name: 'Rubber Duck', desc: 'Never slips: ice, oil and quicksand can’t stop it.', speed: 1.0, steer: 1.0, jump: 1.0, surface: { snow: 1.0, sand: 1.0, junk: 1.0 }, ability: 'grip', build: buildDuck },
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

// ---------------------------------------------------------------------
//  Magic carpet: a wavy rug with golden tassels
// ---------------------------------------------------------------------
let carpetTex = null;
function buildCarpet({ length: L, width: W }) {
  carpetTex ??= makeTexture(128, 256, (c, w, h) => {
    c.fillStyle = '#b8323a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f2c14e'; c.lineWidth = 10; c.strokeRect(8, 8, w - 16, h - 16);
    c.strokeStyle = '#1f4e8c'; c.lineWidth = 5; c.strokeRect(22, 22, w - 44, h - 44);
    const diamond = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.7, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.7, y); c.fill(); };
    for (let y = 58; y < h - 40; y += 48) { diamond(w / 2, y, 22, '#f2c14e'); diamond(w / 2, y, 11, '#1f4e8c'); }
    c.fillStyle = '#f7e1a1';
    for (let y = 40; y < h - 30; y += 24) { c.fillRect(32, y, 5, 5); c.fillRect(w - 37, y, 5, 5); }
  });
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(W * 1.35, L * 1.05, 6, 24);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const curl = z < -L * 0.38 ? (-L * 0.38 - z) * 0.55 : 0; // the front curls up
    pos.setY(i, 0.025 * Math.sin(z * 5 + pos.getX(i) * 2) + curl * curl * 2.2);
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, toon(0xffffff, { map: carpetTex, side: DS, outlineColor: 0x4a0f14 }), 0, 0.12, 0));
  const gold = toon(0xf2c14e, { outline: false });
  for (let i = 0; i <= 6; i++) {
    const x = -W * 0.62 + (i / 6) * W * 1.24;
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.1, 5), gold, x, 0.11, L * 0.55));
  }
  g.userData.deckTop = 0.14;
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
  // chubby feet poking out underneath, and tiny hands tucked under the chin
  const footMat = toon(0xf5b8c4, { outlineColor: 0x8c3a50 });
  for (const side of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.1 * s, 12, 10).scale(1, 0.5, 1.4), footMat, side * bw * 0.6, 0.06, bodyLen * 0.6));
    g.add(mesh(new THREE.SphereGeometry(0.07 * s, 12, 10).scale(1, 0.7, 1.1), footMat, side * bw * 0.35, 0.32 * s, -bodyLen * 0.86));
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
//  A car door lying flat, window and mirror included
// ---------------------------------------------------------------------
function buildCarDoor({ length: L, width: W }) {
  const g = new THREE.Group();
  const paint = toon(0x2bb3a0, { outlineColor: 0x0d4a42 });
  const dw = W * 1.35, dl = L * 1.05;
  g.add(mesh(new RoundedBoxGeometry(dw, 0.12, dl * 0.62, 3, 0.04), paint, 0, 0.08, dl * 0.19));
  // window frame and glass toward the front
  const chrome = toon(0xd9e2ec, { outlineColor: 0x4b5566 });
  const frameL = dl * 0.38;
  for (const s of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(0.05, 0.06, frameL, 2, 0.02), chrome, s * (dw / 2 - 0.03), 0.06, -dl * 0.31));
  g.add(mesh(new RoundedBoxGeometry(dw, 0.06, 0.05, 2, 0.02), chrome, 0, 0.06, -dl / 2 + 0.02));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(dw - 0.1, 0.02, frameL - 0.05), toon(0xa8dcff, { opacity: 0.7, emissive: 0x16344a }));
  glass.position.set(0, 0.05, -dl * 0.31);
  g.add(glass);
  g.add(mesh(new RoundedBoxGeometry(0.22, 0.04, 0.06, 2, 0.02), chrome, dw * 0.25, 0.16, dl * 0.05)); // handle
  const mirror = mesh(new RoundedBoxGeometry(0.22, 0.12, 0.08, 2, 0.04), paint, dw / 2 + 0.1, 0.12, -dl * 0.1);
  g.add(mirror);
  g.add(mesh(new THREE.PlaneGeometry(0.17, 0.08).rotateY(Math.PI / 2), toon(0xcfe8ff, { outline: false }), dw / 2 + 0.215, 0.12, -dl * 0.1));
  // rust spots
  const rust = toon(0xa0522d, { outline: false });
  for (const [x, z, r] of [[-0.15, 0.35, 0.07], [0.12, 0.5, 0.05], [-0.05, 0.1, 0.04]]) {
    g.add(mesh(new THREE.CircleGeometry(r * Math.max(1, W * 1.8), 10).rotateX(-Math.PI / 2), rust, x * dw, 0.142, z * dl));
  }
  g.userData.deckTop = 0.15;
  return g;
}

// ---------------------------------------------------------------------
//  Trash can lid, upside down like a saucer
// ---------------------------------------------------------------------
function buildLid({ length: L, width: W }) {
  const g = new THREE.Group();
  const R = Math.max(L * 0.52, W * 0.85);
  const metal = toon(0xaeb8c4, { outlineColor: 0x3b4450 });
  const pts = [new THREE.Vector2(0, 0.04), new THREE.Vector2(R * 0.6, 0.06), new THREE.Vector2(R * 0.92, 0.12), new THREE.Vector2(R, 0.18), new THREE.Vector2(R * 1.03, 0.17)];
  g.add(mesh(new THREE.LatheGeometry(pts, 40), toon(0xaeb8c4, { outlineColor: 0x3b4450, side: DS })));
  for (const r of [0.35, 0.7]) {
    const ring = mesh(new THREE.TorusGeometry(R * r, 0.015, 6, 48), metal, 0, 0.05 + r * 0.03, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  // dents and a sticker
  g.add(mesh(new THREE.CircleGeometry(R * 0.2, 20).rotateX(-Math.PI / 2), toon(0xffd23f, { outline: false }), R * 0.3, 0.065, R * 0.25));
  g.userData.deckTop = 0.08;
  return g;
}

// ---------------------------------------------------------------------
//  Giant rubber duck
// ---------------------------------------------------------------------
function buildDuck({ length: L, width: W }) {
  const g = new THREE.Group();
  const s = Math.min(1.15, Math.max(0.8, L / 1.6));
  const yellow = toon(0xffd23f, { outlineColor: 0x8a5a00 });
  const orange = toon(0xff8a1f, { outlineColor: 0x7a3300 });
  const bodyLen = L * 0.6;
  g.add(mesh(new THREE.SphereGeometry(1, 28, 20).scale(W * 0.95 + 0.12, 0.42 * s, bodyLen), yellow, 0, 0.4 * s, 0.05));
  // tail sticking up at the back
  const tail = mesh(new THREE.ConeGeometry(0.22 * s, 0.4 * s, 16), yellow, 0, 0.62 * s, bodyLen * 0.95);
  tail.rotation.x = 0.9;
  g.add(tail);
  // wings
  for (const side of [-1, 1]) {
    const wing = mesh(new THREE.SphereGeometry(1, 16, 12).scale(0.08, 0.2 * s, bodyLen * 0.55), yellow, side * (W * 0.95 + 0.1), 0.5 * s, 0.1);
    wing.rotation.x = -0.2;
    g.add(wing);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.95 * s, -bodyLen - 0.05);
  g.add(head);
  const hs = 0.32 * s;
  head.add(mesh(new THREE.SphereGeometry(hs, 24, 18), yellow));
  const beak = mesh(new THREE.SphereGeometry(hs * 0.55, 16, 12).scale(1.2, 0.45, 1.1), orange, 0, -hs * 0.2, -hs * 0.9);
  g.add(mesh(new THREE.CylinderGeometry(hs * 0.7, hs * 0.85, 0.3 * s, 16), yellow, 0, 0.72 * s, -bodyLen + 0.05)); // neck
  head.add(beak);
  for (const side of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(hs * 0.2, 12, 10), toon(0xffffff, { outlineColor: 0x333333 }), side * hs * 0.45, hs * 0.25, -hs * 0.75));
    head.add(mesh(new THREE.SphereGeometry(hs * 0.11, 10, 8), toon(0x111111, { outline: false }), side * hs * 0.47, hs * 0.27, -hs * 0.92));
  }
  g.userData.deckTop = 0.78 * s;
  return g;
}
