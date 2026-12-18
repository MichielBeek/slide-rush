// Builds Dad and Emmy.
//
// Builds Dad and Emmy as cartoon characters (toon shading + outlines).
// All sizes are in meters: Dad is 1.90 m tall, Emmy 1.20 m.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';

// ---------- shape helpers ----------
function part(geometry, material, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.scale.set(...scale);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// How far forward a ball (stretched by rx, ry, rz; middle at height cy, depth cz) comes at the spot x, y
const ballZ = (x, y, rx, ry, rz, cy = 0, cz = 0) => cz + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - ((y - cy) / ry) ** 2));

// A mouth that lies on the round face and can move. w, h = half its width, its height; curl = how far the corners turn up.
// inside: the things in the mouth, as { geo, color, w, h, dy (below the lip), tooth }.
// pose(open, wide, round): 1, 1, 0 is the normal smile. open 0 = shut, 1.6 = shouting; wide = narrower or wider; round 1 = an "O".
function movingMouth({ faceZ, y: lip, w, h, curl, color, inside }) {
  const group = new THREE.Group();
  const pieces = [{ geo: new THREE.RingGeometry(0.001, 1, 40, 8, Math.PI, Math.PI), color, lift: 0.003 }, ...inside.map((p, i) => ({ ...p, lift: 0.005 + i * 0.001 }))];
  for (const p of pieces) {
    p.base = p.geo.attributes.position.array.slice(); // the shape at rest, to start from every time
    p.mesh = part(p.geo, toon(p.color, { outline: false }));
    p.mesh.frustumCulled = false;
    group.add(p.mesh);
  }
  let now = '';
  function pose(open = 1, wide = 1, round = 0) {
    const key = `${open.toFixed(3)}|${wide.toFixed(3)}|${round.toFixed(3)}`;
    if (key === now) return; // nothing changed
    now = key;
    const W = w * wide, H = Math.max(0.004, h * open), arch = H * 0.7 * round; // arch: how far the upper lip bulges up
    for (const p of pieces) {
      const at = p.geo.attributes.position;
      const tooth = p.tooth ? Math.min(1, open * 1.3) * (1 - round) : Math.min(1, open * 1.2);
      p.mesh.visible = !p.w || tooth > 0.3;
      for (let i = 0; i < at.count; i++) {
        const bx = p.base[i * 3], by = p.base[i * 3 + 1];
        let x, y;
        if (p.w) { x = bx * p.w * wide; y = p.dy * tooth + by * p.h * tooth; y += p.tooth ? arch * 0.75 : -(H - h) * 0.8; } // the tongue goes down with the lower lip
        else {
          const edge = Math.sqrt(Math.max(0, 1 - bx * bx)), down = edge > 0.001 ? Math.min(1, -by / edge) : 0; // 0 = upper lip, 1 = lower lip
          x = bx * W; y = edge * (arch * (1 - down) - H * down);
        }
        y += lip + curl * (1 - round) * (x / w) ** 2;
        at.setXYZ(i, x, y, faceZ(x, y) + p.lift);
      }
      at.needsUpdate = true;
      p.geo.computeVertexNormals();
    }
  }
  pose();
  return { group, pose };
}

const sphere = (r, w = 48, h = 34) => new THREE.SphereGeometry(r, w, h);
const roundBox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r);

// A capsule that is thicker at the top than at the bottom (arms, legs, ponytail).
function taper(rTop, rBottom, length, radial = 48) {
  const pts = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) { // bottom round end
    const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(rBottom * Math.cos(a), 0.0001), -length / 2 + rBottom * Math.sin(a)));
  }
  for (let i = 0; i <= steps; i++) { // top round end
    const a = (i / steps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(rTop * Math.cos(a), 0.0001), length / 2 + rTop * Math.sin(a)));
  }
  return new THREE.LatheGeometry(pts, radial);
}

// A body shape made by spinning an outline (list of [radius, height]) around the vertical axis.
function lathe(profile, radial = 64, phiStart = 0, phiLength = Math.PI * 2) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), radial, phiStart, phiLength);
}

// Linear interpolation through a list of [y, r] keys
function profileAt(keys, y) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [y0, r0] = keys[i], [y1, r1] = keys[i + 1];
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / (y1 - y0);
      const s = t * t * (3 - 2 * t); // smooth curve
      return r0 + (r1 - r0) * s;
    }
  }
  return keys[keys.length - 1][1];
}

// A cartoon eye: white, colored iris, black pupil, two sparkles. Returned group can blink.
function eye(x, y, z, size, { iris = 0x6b4226, big = false, lashes = false, side = 1 } = {}) {
  const g = new THREE.Group();
  const white = toon(0xffffff, { outline: true, thickness: 0.0025, outlineColor: 0x2a1a12 });
  g.add(part(sphere(size, 24, 18), white, { scale: [0.9, big ? 1.12 : 1.0, 0.45] }));
  g.add(part(sphere(size * 0.68, 20, 14), toon(iris, { outline: false }), { pos: [0, -size * 0.05, size * 0.3], scale: [0.95, 1.05, 0.35] }));
  g.add(part(sphere(size * 0.38, 16, 12), toon(0x120c08, { outline: false }), { pos: [0, -size * 0.05, size * 0.38], scale: [1, 1, 0.3] }));
  const shine = toon(0xffffff, { outline: false, emissive: 0xffffff });
  g.add(part(sphere(size * 0.2, 10, 8), shine, { pos: [size * 0.25, size * 0.28, size * 0.45] }));
  if (big) g.add(part(sphere(size * 0.1, 8, 6), shine, { pos: [-size * 0.22, -size * 0.3, size * 0.45] }));
  if (lashes) {
    const lash = toon(0x1a1210, { outline: false });
    for (let i = 0; i < 3; i++) {
      g.add(part(new THREE.CapsuleGeometry(size * 0.06, size * 0.28, 4, 8), lash, {
        pos: [side * size * (0.45 + i * 0.2), size * (0.85 - i * 0.18), size * 0.1],
        rot: [0, 0, -side * (0.5 + i * 0.35)],
      }));
    }
  }
  g.position.set(x, y, z);
  return g;
}

// A mitten-style cartoon hand with a thumb
function hand(side, y, r, skin) {
  const g = new THREE.Group();
  g.add(part(sphere(r), skin, { scale: [0.85, 1.05, 0.65] }));
  g.add(part(new THREE.CapsuleGeometry(r * 0.32, r * 0.55, 10, 24), skin, { pos: [-side * r * 0.6, r * 0.15, r * 0.35], rot: [0.4, 0, side * 0.7] }));
  g.position.y = y;
  return g;
}

// An arm hanging from a shoulder "pivot": shoulder → elbow → wrist.
// The sleeve is two pieces that are equally thick at the elbow, so a straight arm looks like one piece.
function arm(side, shoulder, { r, len, sleeve, cuff, skin, handR }) {
  const pivot = new THREE.Group();
  pivot.position.set(...shoulder);
  pivot.rotation.order = 'XZY'; // y turns the arm around its own length
  const elbowY = -len / 2 - r * 0.2, wristY = -len - r * 0.2 - r * 0.6, midR = r * 0.925;
  pivot.add(part(sphere(r * 1.08), sleeve)); // round shoulder
  pivot.add(part(taper(r, midR, len / 2), sleeve, { pos: [0, -len / 4 - r * 0.2, 0] }));
  const elbow = new THREE.Group();
  elbow.position.y = elbowY;
  pivot.add(elbow);
  elbow.add(part(taper(midR, r * 0.85, len / 2), sleeve, { pos: [0, -len / 4, 0] }));
  elbow.add(part(new THREE.TorusGeometry(r * 0.8, r * 0.28, 20, 48), cuff, { pos: [0, wristY + r * 0.15 - elbowY, 0], rot: [Math.PI / 2, 0, 0] }));
  const wrist = new THREE.Group();
  wrist.position.y = wristY - elbowY;
  wrist.rotation.order = 'XZY';
  elbow.add(wrist);
  wrist.add(hand(side, -handR * 0.75, handR, skin));
  pivot.rotation.z = side * 0.12;
  const bones = { upper: -elbowY, fore: elbowY - wristY, hand: handR * 0.75 };
  return { pivot, elbow, wrist, bones };
}

// One leg as a chain: hip → knee → ankle → toes. toeZ, toeY = the ball of the foot, where the shoe bends.
// put(level, mesh) takes a mesh placed as if standing, and hangs it on that joint.
function leg(body, x, { hipY, kneeY, ankleY, toeY, toeZ }) {
  const at = { hip: [x, hipY, 0], knee: [x, kneeY, 0], ankle: [x, ankleY, 0], toes: [x, toeY, toeZ] };
  const joints = {};
  let parent = body, from = [0, 0, 0];
  for (const name of ['hip', 'knee', 'ankle', 'toes']) {
    const g = joints[name] = new THREE.Group();
    g.position.set(at[name][0] - from[0], at[name][1] - from[1], at[name][2] - from[2]);
    parent.add(g);
    parent = g; from = at[name];
  }
  const put = (level, mesh) => {
    mesh.position.x -= at[level][0]; mesh.position.y -= at[level][1]; mesh.position.z -= at[level][2];
    joints[level].add(mesh);
  };
  return { ...joints, put };
}

// The upper body gets its own "chest" group, so it can turn and lean apart from the hips.
function makeChest(body, parts, waistY) {
  const chest = new THREE.Group();
  chest.position.y = waistY;
  chest.rotation.order = 'YXZ';
  for (const m of parts) { m.position.y -= waistY; chest.add(m); } // add() also removes it from body
  body.add(chest);
  return chest;
}

// The hips: the bottom of a flattened ball (r wide, halfH = half its height, around y = cy) up to `cut`,
// and from there a narrower top. The top is hidden inside the clothes above and must stay inside them
// when the chest leans, or it shows through as a stripe.
function hipsProfile(r, halfH, cy, cut, top) {
  const end = Math.acos((cy - cut) / halfH), lower = [];
  for (let i = 0; i <= 8; i++) { const a = end * i / 8; lower.push([Math.max(0.001, r * Math.sin(a)), cy - halfH * Math.cos(a)]); }
  return [...lower, ...top];
}

// All the joints by name, for posing (L = x below zero)
function jointNames(arms, legs) {
  const out = {};
  for (const [i, side] of ['L', 'R'].entries()) {
    Object.assign(out, {
      ['arm' + side]: arms[i].pivot, ['elbow' + side]: arms[i].elbow, ['wrist' + side]: arms[i].wrist,
      ['leg' + side]: legs[i].hip, ['knee' + side]: legs[i].knee, ['ankle' + side]: legs[i].ankle, ['toes' + side]: legs[i].toes,
    });
  }
  return out;
}

// Short stubble hairs on the front half of a ball. top = how high up it grows (0 = bottom, 1 = top).
function stubbleTexture(top, seed, skinColor) {
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 512;
  const g = c.getContext('2d');
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // how thick the stubble is at (u, v): soft along the edges
  const soft = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const thick = (u, v) => {
    const side = Math.abs(u - 0.25) / 0.25;                           // 0 = nose, 1 = ear
    if (side > 1.04) return 0;
    const edge = top - 0.075 * Math.sin(Math.min(1, side * 1.25) * Math.PI); // lower on the cheeks, higher at the lip and sideburns
    return soft(edge + 0.02, edge - 0.035, v) * soft(1.04, 0.9, side);
  };
  const base = [skinColor >> 16, (skinColor >> 8) & 255, skinColor & 255], shadow = [34, 22, 15];
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // skin, with a dark shadow under the hairs
    const k = (y * W + x) * 4, a = 0.36 * thick(x / W, 1 - y / H);
    for (let j = 0; j < 3; j++) img.data[k + j] = base[j] + (shadow[j] - base[j]) * a;
    img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 5500; i++) {
    const x = rnd() * W * 0.53, y = H * (0.3 + rnd() * 0.7);
    if (rnd() > thick(x / W, 1 - y / H)) continue;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(24,14,8,0.85)' : 'rgba(42,26,16,0.8)';
    g.lineWidth = 0.8 + rnd() * 0.7;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 2.5, y + 2 + rnd() * 3); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// =====================================================================
//  DAD — 1.90 m, bald, almost black stubble, black hooded puffer vest,
//        grey sweatpants, black shoes
// =====================================================================
export function createDad() {
  const root = new THREE.Group();
  root.name = 'dad';

  const skin = toon(0xf3c29e);
  const browM = toon(0x5c3b22);
  const sweat = toon(0x9a9ea4);
  const sweatDark = toon(0x80848a);
  const hoodie = toon(0x232327, { outlineColor: 0x000000 });
  const vest = toon(0x17171b, { outlineColor: 0x000000 });
  const shoe = toon(0x141417, { outlineColor: 0x000000 });
  const sole = toon(0x3a3a40);
  const lace = toon(0x4a4a52, { outline: false });
  const metal = toon(0xb8bcc4, { outline: false });

  const body = new THREE.Group();
  root.add(body);

  const legs = [-1, 1].map(s => leg(body, s * 0.12, { hipY: 0.9, kneeY: 0.5, ankleY: 0.13, toeY: 0.02, toeZ: 0.11 }));
  legs.forEach((L, i) => {
    const x = (i ? 1 : -1) * 0.12;
    // ----- Black shoes (rounded, with sole and laces): a back and a front part that overlap, so they can bend -----
    L.put('ankle', part(roundBox(0.16, 0.11, 0.26, 0.05), shoe, { pos: [x, 0.08, 0.025] }));
    L.put('toes', part(roundBox(0.16, 0.11, 0.145, 0.05), shoe, { pos: [x, 0.08, 0.1225] }));
    L.put('ankle', part(roundBox(0.17, 0.04, 0.24, 0.018), sole, { pos: [x, 0.022, 0.01] }));
    L.put('toes', part(roundBox(0.17, 0.04, 0.115, 0.018), sole, { pos: [x, 0.022, 0.1425] }));
    for (let j = 0; j < 3; j++) L.put('ankle', part(new THREE.BoxGeometry(0.07, 0.008, 0.012), lace, { pos: [x, 0.137 - j * 0.004, 0.06 + j * 0.035], rot: [-0.25, 0, 0] }));
    // ----- Grey sweatpants: thigh and shin, bunched fabric, elastic cuffs -----
    L.put('hip', part(taper(0.114, 0.101, 0.37), sweat, { pos: [x, 0.685, 0] }));
    L.put('knee', part(taper(0.101, 0.092, 0.25), sweat, { pos: [x, 0.375, 0] }));
    L.put('knee', part(new THREE.TorusGeometry(0.088, 0.03, 20, 48), sweatDark, { pos: [x, 0.17, 0], rot: [Math.PI / 2, 0, 0] }));
    L.put('knee', part(new THREE.TorusGeometry(0.095, 0.021, 20, 48), sweat, { pos: [x, 0.245, 0], rot: [Math.PI / 2, 0, 0] }));
  });
  body.add(part(lathe(hipsProfile(0.245, 0.1225, 0.95, 0.9, [[0.222, 0.93], [0.205, 0.96], [0.17, 0.985], [0.001, 1]]), 48), sweat, { scale: [1, 1, 0.7] })); // hips

  // ----- Black hoodie hem peeking out below the vest -----
  body.add(part(new THREE.CylinderGeometry(0.236, 0.23, 0.08, 40), hoodie, { pos: [0, 0.94, 0], scale: [1.1, 1, 0.78] }));
  // ...and it goes on inside the vest, so there is no hole when he leans back or sideways
  body.add(part(new THREE.CylinderGeometry(0.2, 0.225, 0.12, 40), hoodie, { pos: [0, 1.01, 0], scale: [1.1, 1, 0.78] }));

  const firstUpper = body.children.length; // from here on it belongs to the chest

  // ----- Black puffer vest: quilted "puffs" are bumps in the body outline -----
  // A V-shape: slim waist, broad chest and shoulders (he works out)
  const vestKeys = [[0.96, 0.232], [1.05, 0.238], [1.2, 0.262], [1.38, 0.288], [1.5, 0.27]];
  const puff = y => 0.013 * Math.abs(Math.sin(((y - 0.96) / 0.135) * Math.PI));
  const vestProfile = [];
  for (let y = 0.96; y <= 1.5001; y += 0.01) vestProfile.push([profileAt(vestKeys, y) + puff(y), y]);
  vestProfile.push([0.245, 1.53], [0.19, 1.56], [0.11, 1.58], [0.001, 1.585]);
  body.add(part(lathe(vestProfile, 48), vest, { scale: [1.1, 1, 0.78] }));

  // Zipper: little metal teeth that follow the vest's front
  for (let y = 0.98; y <= 1.53; y += 0.022) {
    const r = y <= 1.5 ? profileAt(vestKeys, y) + puff(y) : 0.24;
    body.add(part(new THREE.BoxGeometry(0.018, 0.012, 0.01), metal, { pos: [0, y, r * 0.78 + 0.003] }));
  }
  body.add(part(new THREE.BoxGeometry(0.022, 0.045, 0.012), metal, { pos: [0, 1.5, 0.222] })); // zipper pull
  // Small collar, low enough to keep his chin free
  body.add(part(new THREE.TorusGeometry(0.1, 0.028, 14, 32), vest, { pos: [0, 1.575, 0.005], rot: [Math.PI / 2, 0, 0], scale: [1.12, 0.95, 1] }));

  // Hood lying on the back + hoodie drawstrings
  body.add(part(new THREE.TorusGeometry(0.15, 0.07, 24, 56, Math.PI), hoodie, { pos: [0, 1.6, -0.08], rot: [-Math.PI / 2 + 0.3, 0, 0], scale: [1.2, 1, 1] }));
  body.add(part(sphere(0.13), hoodie, { pos: [0, 1.52, -0.21], scale: [1.35, 0.75, 0.6] }));
  for (const s of [-1, 1]) {
    body.add(part(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 6), toon(0x55555c), { pos: [s * 0.05, 1.5, 0.232], rot: [-0.08, 0, s * 0.05] }));
    body.add(part(new THREE.CylinderGeometry(0.009, 0.009, 0.025, 8), toon(0x77777e), { pos: [s * 0.054, 1.41, 0.236] }));
  }

  // ----- Arms in black hoodie sleeves -----
  const armOpts = { r: 0.092, len: 0.44, sleeve: hoodie, cuff: hoodie, skin, handR: 0.078 };
  const arms = [arm(-1, [-0.34, 1.52, 0], armOpts), arm(1, [0.34, 1.52, 0], armOpts)];
  body.add(arms[0].pivot, arms[1].pivot);

  body.add(part(new THREE.CylinderGeometry(0.075, 0.08, 0.12, 20), skin, { pos: [0, 1.67, 0] })); // neck

  // ----- Head -----
  const head = new THREE.Group();
  head.position.set(0, 1.775, 0);
  body.add(head);
  // The stubble is drawn on the skin itself, so the head and the jaw flow together without dark overlaps
  const stubbly = (top, seed) => toon(0xffffff, { map: stubbleTexture(top, seed, 0xf3c29e), outlineColor: new THREE.Color(0xf3c29e).multiplyScalar(0.28).getHex() });
  head.add(part(sphere(0.17, 72, 54), stubbly(0.475, 3), { scale: [0.95, 1.08, 1.0] }));
  head.add(part(sphere(0.13, 48, 36), stubbly(0.66, 7), { pos: [0, -0.07, 0.02], scale: [1.05, 0.8, 1.0] })); // strong jaw
  for (const s of [-1, 1]) {
    head.add(part(sphere(0.048), skin, { pos: [s * 0.16, 0.0, -0.005], scale: [0.45, 1, 0.75] })); // ears
    head.add(part(sphere(0.022), toon(0xe0a888, { outline: false }), { pos: [s * 0.172, 0.0, 0.0], scale: [0.4, 1, 0.7] }));
  }
  // Shine on the bald head
  head.add(part(sphere(0.045), toon(0xffffff, { opacity: 0.35, emissive: 0xffffff }), { pos: [0.045, 0.155, 0.06], scale: [1.3, 0.45, 0.9], rot: [0.5, 0, -0.3] }));

  const eyes = [
    eye(-0.06, 0.035, 0.148, 0.03, { iris: 0x4a90d9 }),
    eye(0.06, 0.035, 0.148, 0.03, { iris: 0x4a90d9 }),
  ];
  head.add(...eyes);
  for (const s of [-1, 1]) { // thick friendly eyebrows
    head.add(part(taper(0.016, 0.012, 0.045), browM, { pos: [s * 0.062, 0.088, 0.152], rot: [0.1, 0, Math.PI / 2 - s * 0.12 + Math.PI * (s > 0 ? 1 : 0)] }));
  }
  head.add(part(sphere(0.036), skin, { pos: [0, 0.0, 0.172], scale: [0.95, 1, 0.9] })); // nose

  // A big wide smile with teeth
  const mouth = movingMouth({
    faceZ: (x, y) => Math.max(ballZ(x, y, 0.1615, 0.1836, 0.17), ballZ(x, y, 0.1365, 0.104, 0.13, -0.07, 0.02)), // the head or the jaw
    y: -0.074, w: 0.088, h: 0.048, curl: 0.016, color: 0x5a1e22,
    inside: [{ geo: new THREE.PlaneGeometry(1, 1, 24, 2), color: 0xffffff, w: 0.15, h: 0.015, dy: -0.0095, tooth: true }],
  });
  head.add(mouth.group);

  const chest = makeChest(body, body.children.slice(firstUpper), 0.98);

  root.userData = {
    body, chest, head, ...jointNames(arms, legs), eyes, mouth, hipY: 0.9, legRadius: 0.114, height: 1.9, headTop: 1.97,
    bones: { thigh: 0.4, shin: 0.37, ...arms[0].bones }, legX: 0.12, ankleY: 0.13, toeY: 0.02, toeZ: 0.11,
  };
  return root;
}

// =====================================================================
//  EMMY — 1.20 m, cute face, long brown ponytail, black headband,
//         pink long-sleeved top, beige waistcoat, light blue jeans,
//         pink sneakers
// =====================================================================
export function createEmmy() {
  const root = new THREE.Group();
  root.name = 'emmy';

  const skin = toon(0xf8d3b8);
  const hair = toon(0x5e3620);
  const hairIn = toon(0x5e3620, { side: THREE.DoubleSide, outline: false });
  const jeans = toon(0x9cc6ee);
  const jeansCuff = toon(0xbcdaf6);
  const pink = toon(0xf47fb4);
  const pinkCuff = toon(0xf895c2);
  const vest = toon(0xddc6a2);
  const vestInside = toon(0xc7ae88, { side: THREE.BackSide, outline: false });
  const vestTrim = toon(0xc4aa80);
  const sneaker = toon(0xff7fb8);
  const white = toon(0xffffff, { outlineColor: 0x8a6070 });
  const black = toon(0x17171a, { outlineColor: 0x000000 });

  const body = new THREE.Group();
  root.add(body);

  const legs = [-1, 1].map(s => leg(body, s * 0.068, { hipY: 0.45, kneeY: 0.27, ankleY: 0.09, toeY: 0.015, toeZ: 0.07 }));
  legs.forEach((L, i) => {
    const x = (i ? 1 : -1) * 0.068;
    // ----- Pink sneakers with white soles and laces: a back and a front part that overlap, so they can bend -----
    L.put('ankle', part(roundBox(0.094, 0.075, 0.165, 0.034), sneaker, { pos: [x, 0.055, 0.0175] }));
    L.put('toes', part(roundBox(0.094, 0.075, 0.095, 0.034), sneaker, { pos: [x, 0.055, 0.0775] }));
    L.put('ankle', part(roundBox(0.1, 0.03, 0.155, 0.013), white, { pos: [x, 0.016, 0.0075] }));
    L.put('toes', part(roundBox(0.1, 0.03, 0.075, 0.013), white, { pos: [x, 0.016, 0.0925] }));
    L.put('toes', part(roundBox(0.084, 0.04, 0.05, 0.018), white, { pos: [x, 0.04, 0.105] })); // toe cap
    for (let j = 0; j < 2; j++) L.put('ankle', part(new THREE.BoxGeometry(0.045, 0.006, 0.01), toon(0xffffff, { outline: false }), { pos: [x, 0.094, 0.035 + j * 0.03], rot: [-0.3, 0, 0] }));
    // ----- Light blue jeans with rolled-up cuffs -----
    L.put('hip', part(taper(0.06, 0.056, 0.135), jeans, { pos: [x, 0.3375, 0] }));
    L.put('knee', part(taper(0.056, 0.052, 0.135), jeans, { pos: [x, 0.2025, 0] }));
    L.put('knee', part(new THREE.TorusGeometry(0.052, 0.018, 20, 48), jeansCuff, { pos: [x, 0.105, 0], rot: [Math.PI / 2, 0, 0] }));
  });
  body.add(part(lathe(hipsProfile(0.135, 0.07425, 0.475, 0.445, [[0.121, 0.456], [0.114, 0.47], [0.098, 0.49], [0.001, 0.5]]), 48), jeans, { scale: [1, 1, 0.75] })); // hips

  const firstUpper = body.children.length; // from here on it belongs to the chest

  // ----- Pink long-sleeved top -----
  body.add(part(lathe([[0.001, 0.45], [0.126, 0.46], [0.12, 0.55], [0.126, 0.65], [0.122, 0.72], [0.092, 0.765], [0.05, 0.785], [0.001, 0.79]], 40), pink, { scale: [1.05, 1, 0.8] }));

  // ----- Beige waistcoat: open at the front, with trim and pockets -----
  const vestProfile = [[0.139, 0.5], [0.134, 0.58], [0.138, 0.68], [0.13, 0.735], [0.105, 0.765]];
  const open = 0.55; // how far the front is open
  body.add(part(lathe(vestProfile, 40, open, Math.PI * 2 - open * 2), vest, { scale: [1.05, 1, 0.82] }));
  body.add(part(lathe(vestProfile.map(([r, y]) => [r - 0.004, y]), 40, open, Math.PI * 2 - open * 2), vestInside, { scale: [1.05, 1, 0.82] }));
  for (const s of [-1, 1]) {
    body.add(part(new THREE.CapsuleGeometry(0.008, 0.22, 4, 8), vestTrim, { pos: [s * 0.137 * Math.sin(open) * 1.05, 0.62, 0.137 * Math.cos(open) * 0.82], rot: [-0.06, 0, 0] }));
    body.add(part(roundBox(0.05, 0.04, 0.012, 0.005), vestTrim, { pos: [s * 0.09, 0.55, 0.088], rot: [0, s * 0.6, 0] }));
  }

  // ----- Arms in pink sleeves -----
  const armOpts = { r: 0.049, len: 0.19, sleeve: pink, cuff: pinkCuff, skin, handR: 0.045 };
  const arms = [arm(-1, [-0.158, 0.72, 0], armOpts), arm(1, [0.158, 0.72, 0], armOpts)];
  body.add(arms[0].pivot, arms[1].pivot);

  body.add(part(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 40), skin, { pos: [0, 0.79, 0] })); // neck

  // ----- Head (big for a cute look) -----
  const head = new THREE.Group();
  head.position.set(0, 0.965, 0);
  body.add(head);
  head.add(part(sphere(0.17, 72, 54), skin, { scale: [1.02, 0.97, 0.96] }));
  for (const s of [-1, 1]) head.add(part(sphere(0.036), skin, { pos: [s * 0.17, -0.015, 0], scale: [0.45, 1, 0.75] }));

  // Big sparkly eyes with lashes
  const eyes = [
    eye(-0.064, -0.008, 0.142, 0.042, { iris: 0x4a90d9, big: true, lashes: true, side: -1 }),
    eye(0.064, -0.008, 0.142, 0.042, { iris: 0x4a90d9, big: true, lashes: true, side: 1 }),
  ];
  head.add(...eyes);
  for (const s of [-1, 1]) {
    head.add(part(taper(0.007, 0.005, 0.032), hair, { pos: [s * 0.066, 0.058, 0.152], rot: [0.15, 0, Math.PI / 2 + s * 0.15] })); // eyebrows
    head.add(part(sphere(0.032), toon(0xff8fb0, { opacity: 0.55 }), { pos: [s * 0.105, -0.055, 0.128], scale: [1, 0.6, 0.35] })); // blush
  }
  head.add(part(sphere(0.016), skin, { pos: [0, -0.035, 0.166] })); // button nose

  // Happy open smile with a little tongue
  const mouth = movingMouth({
    faceZ: (x, y) => ballZ(x, y, 0.1734, 0.1649, 0.1632),
    y: -0.072, w: 0.03, h: 0.03, curl: 0, color: 0x7a2232,
    inside: [{ geo: new THREE.CircleGeometry(1, 16, Math.PI, Math.PI), color: 0xff7f9a, w: 0.0176, h: 0.0128, dy: -0.012 }],
  });
  head.add(mouth.group);

  // Hair: cap on top, the back of the head, and a soft side-swept fringe
  head.add(part(new THREE.SphereGeometry(0.18, 72, 32, 0, Math.PI * 2, 0, Math.PI * 0.37), hair, { scale: [1.01, 0.98, 0.97] }));
  head.add(part(new THREE.SphereGeometry(0.178, 60, 36, Math.PI, Math.PI, 0, Math.PI * 0.74), hairIn, { scale: [1.02, 0.98, 0.99] }));
  head.add(part(sphere(0.07), hair, { pos: [0.045, 0.1, 0.125], scale: [1.45, 0.42, 0.7], rot: [0.35, 0, -0.35] }));
  head.add(part(sphere(0.055), hair, { pos: [-0.075, 0.095, 0.115], scale: [1.3, 0.42, 0.7], rot: [0.35, 0, 0.45] }));

  // Black headband over the top of the head, from ear to ear
  head.add(part(new THREE.TorusGeometry(0.187, 0.02, 20, 72, Math.PI), black, { rot: [0.42, 0, 0], scale: [1, 1, 2] })); // tipped forward: sits just behind the fringe

  // Long ponytail: a chain of tapered segments so it can swing while riding
  const pony = new THREE.Group();
  pony.position.set(0, 0.095, -0.155);
  head.add(pony);
  pony.add(part(new THREE.TorusGeometry(0.034, 0.014, 10, 20), black, { rot: [0.4, 0, 0] })); // hair tie
  const ponySegments = [];
  let parent = pony;
  const segs = [[0.046, 0.056, 0.09, 0.9], [0.056, 0.046, 0.1, -0.45], [0.046, 0.032, 0.1, -0.25], [0.032, 0.012, 0.07, -0.15]];
  for (const [rTop, rBottom, len, bend] of segs) {
    const pivot = new THREE.Group();
    pivot.rotation.x = bend;
    parent.add(pivot);
    pivot.add(part(taper(rTop, rBottom, len), hair, { pos: [0, -len / 2, 0] }));
    const next = new THREE.Group();
    next.position.y = -len;
    pivot.add(next);
    ponySegments.push(pivot);
    parent = next;
  }

  const chest = makeChest(body, body.children.slice(firstUpper), 0.48);

  root.userData = {
    body, chest, head, ...jointNames(arms, legs), eyes, ponySegments, mouth, hipY: 0.45, legRadius: 0.06, height: 1.2, headTop: 1.2,
    bones: { thigh: 0.18, shin: 0.18, ...arms[0].bones }, legX: 0.068, ankleY: 0.09, toeY: 0.015, toeZ: 0.07,
  };
  return root;
}
