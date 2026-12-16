// Objects in the Candy Land world.
//
// Candy Land world: frosting hills, lollipops, gumdrops, gingerbread, donuts and sticky syrup.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';
import { mesh, rand, pick, makeTexture } from './props.js';

const o = c => new THREE.Color(c).multiplyScalar(0.42).getHex();
const T = (c, opts = {}) => toon(c, { outlineColor: o(c), ...opts });

export const CANDY = { low: 0xf49cc8, high: 0xfff0f7, piste: 0xfff4e4, mound: 0xffd0e8 };
const BRIGHT = [0xff4f7b, 0x45b3ff, 0x22c38e, 0xffb020, 0xa070ff, 0xff7ac0];

// A swirl picture for lollipops
const swirlTex = (a, b) => makeTexture(128, 128, (c, w, h) => {
  c.fillStyle = a; c.fillRect(0, 0, w, h);
  c.strokeStyle = b; c.lineWidth = 9; c.lineCap = 'round';
  c.beginPath();
  for (let t = 0; t < 26; t += 0.1) { const r = t * 2.4; c.lineTo(w / 2 + Math.cos(t) * r, h / 2 + Math.sin(t) * r); }
  c.stroke();
});
const swirls = [['#ff4f7b', '#ffffff'], ['#45b3ff', '#ffffff'], ['#ffb020', '#ff4f7b'], ['#a070ff', '#ffd0f0'], ['#22c38e', '#fff3a0']];
let swirlMats = null;
const swirlMat = () => pick(swirlMats ??= swirls.map(([a, b]) => toon(0xffffff, { map: swirlTex(a, b), outlineColor: 0x5a1a3a })));
const stripeTex = makeTexture(64, 64, (c, w, h) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ff3b5c';
  for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * 24, 0); c.lineTo(i * 24 + 12, 0); c.lineTo(i * 24 + 12 + 32, h); c.lineTo(i * 24 + 32, h); c.fill(); }
}, 1, 4);
const stripeMat = toon(0xffffff, { map: stripeTex, outlineColor: 0x8a1a2a });

// ---------------------------------------------------------------------
//  Scenery
// ---------------------------------------------------------------------
export function buildLollipop(h = rand(1.6, 2.6)) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 8), T(0xfff6e8), 0, h / 2, 0));
  const r = rand(0.45, 0.7);
  const disc = mesh(new THREE.CylinderGeometry(r, r, 0.16, 28), swirlMat(), 0, h + r * 0.8, 0);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  // a little bow
  const bow = T(pick(BRIGHT));
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.09, 8, 6).scale(1.4, 0.8, 0.6), bow, s * 0.11, h - 0.05, 0));
  return g;
}

export function buildCandyCane() {
  const g = new THREE.Group();
  const h = rand(1.6, 2.4);
  const path = new THREE.CurvePath();
  path.add(new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0)));
  path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, h, 0), new THREE.Vector3(0, h + 0.55, 0.0), new THREE.Vector3(0.45, h + 0.4, 0)));
  path.add(new THREE.LineCurve3(new THREE.Vector3(0.45, h + 0.4, 0), new THREE.Vector3(0.5, h + 0.1, 0)));
  g.add(mesh(new THREE.TubeGeometry(path, 40, 0.1, 10, false), stripeMat));
  g.rotation.y = Math.random() * 6;
  return g;
}

export function buildGumdropTree() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.8, 8), T(0x8a4a2a), 0, 0.4, 0));
  const col = pick(BRIGHT);
  const mat = T(col);
  const sugar = toon(0xffffff, { outline: false });
  [[0.75, 0.9], [0.55, 1.5], [0.36, 2.0]].forEach(([r, y]) => {
    g.add(mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1), mat, 0, y - 0.2, 0));
    for (let i = 0; i < 6; i++) { const a = rand(0, 6.3); g.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), sugar, Math.cos(a) * r * 0.7, y + r * 0.25, Math.sin(a) * r * 0.7)); }
  });
  g.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), T(0xff3b5c), 0, 2.25, 0)); // cherry on top
  return g;
}

export function buildSweetBush() {
  const g = new THREE.Group();
  const geos = [];
  for (let i = 0; i < 6; i++) geos.push(new THREE.SphereGeometry(rand(0.2, 0.34), 10, 8).translate(rand(-0.4, 0.4), rand(0.15, 0.35), rand(-0.3, 0.3)));
  g.add(mesh(mergeGeometries(geos), T(pick([0xffc2e0, 0xd2f5e6, 0xfff0b0, 0xd8ccff]))));
  return g;
}

// ---------------------------------------------------------------------
//  Obstacles
// ---------------------------------------------------------------------
export function buildGingerbread(variant = 0) {
  const g = new THREE.Group();
  const dough = T(0xc0763a, { outlineColor: 0x4a2408 });
  const icing = toon(0xffffff, { outline: false });
  const bodyShape = new THREE.Shape();
  bodyShape.absarc(0, 0, 0.32, 0, Math.PI * 2);
  const ext = (shape, d = 0.16) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 18 }).translate(0, 0, -d / 2);
  g.add(mesh(ext(bodyShape), dough, 0, 1.55, 0)); // head
  g.add(mesh(new RoundedBoxGeometry(0.7, 0.8, 0.2, 3, 0.12), dough, 0, 0.95, 0)); // body
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.CapsuleGeometry(0.13, 0.35, 4, 8), dough, s * 0.5, 1.08, 0);
    arm.rotation.z = s * (variant === 1 ? -0.6 : 1.1);
    g.add(arm);
    const leg = mesh(new THREE.CapsuleGeometry(0.15, 0.4, 4, 8), dough, s * 0.2, 0.32, 0);
    leg.rotation.z = s * 0.2;
    g.add(leg);
    g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(0x1b1238, { outline: false }), s * 0.11, 1.6, 0.13)); // eyes
    g.add(mesh(new THREE.TorusGeometry(0.1, 0.02, 4, 10, Math.PI), icing, s * 0.5 + s * 0.12, 0.95, 0.12).rotateZ(s * 1.2));
  }
  g.add(mesh(new THREE.TorusGeometry(0.12, 0.022, 4, 14, Math.PI), icing, 0, 1.48, 0.14).rotateZ(Math.PI)); // smile
  const buttons = [0xff4f7b, 0x22c38e, 0x45b3ff];
  buttons.forEach((c, i) => g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), T(c), 0, 1.15 - i * 0.18, 0.12)));
  g.scale.setScalar(1.15);
  return g;
}

export function buildGumdrops(cluster = false) {
  const g = new THREE.Group();
  const pieces = cluster ? [[-0.42, 0, 0.42], [0.45, 0.1, 0.38], [0, -0.35, 0.3]] : [[0, 0, 0.5]];
  for (const [x, z, r] of pieces) {
    const m = mesh(new THREE.SphereGeometry(r, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), T(pick(BRIGHT)), x, 0, z);
    m.scale.y = 1.15;
    g.add(m);
    const sugar = toon(0xffffff, { outline: false });
    for (let i = 0; i < 8; i++) { const a = rand(0, 6.3), b = rand(0.2, 1.2); g.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), sugar, x + Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r * 1.15, z + Math.sin(a) * Math.cos(b) * r)); }
  }
  return g;
}

export function buildChocolate(double = false) {
  const g = new THREE.Group();
  const choc = T(0x6b3a1e, { outlineColor: 0x2a1208 });
  const light = toon(0x8a4e2a, { outline: false });
  const wrap = T(pick([0xff4f7b, 0x45b3ff, 0xffb020]));
  const layers = double ? [[0, 0.22, -0.23], [0, 0.22, 0.23], [0, 0.6, 0]] : [[0, 0.22, 0]];
  for (const [, y, z] of layers) {
    g.add(mesh(new RoundedBoxGeometry(2.4, 0.4, 0.44, 2, 0.06), choc, 0, y, z));
    for (let i = 0; i < 6; i++) g.add(mesh(new RoundedBoxGeometry(0.34, 0.05, 0.36, 1, 0.02), light, -0.95 + i * 0.38, y + 0.21, z)); // squares
    g.add(mesh(new RoundedBoxGeometry(0.55, 0.44, 0.48, 2, 0.04), wrap, 1.05, y, z)); // the wrapper
  }
  return g;
}

export function buildMarshmallows(count = 1) {
  const g = new THREE.Group();
  const cols = [0xfff6fb, 0xffd0e8, 0xd8f5ff];
  for (let i = 0; i < count; i++) {
    const m = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.58, 20), T(pick(cols), { outlineColor: 0xb07090 }), 0, 0.3 + i * 0.62, 0);
    m.rotation.y = rand(0, 2);
    g.add(m);
  }
  return g;
}

export function buildCaneFence() {
  const g = new THREE.Group();
  for (const x of [-1.15, -0.38, 0.38, 1.15]) {
    const c = new THREE.Group();
    const path = new THREE.CurvePath();
    path.add(new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.55, 0)));
    path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(0, 0.78, 0), new THREE.Vector3(0.18, 0.72, 0)));
    c.add(mesh(new THREE.TubeGeometry(path, 20, 0.05, 8, false), stripeMat));
    c.position.x = x;
    g.add(c);
  }
  g.add(mesh(new RoundedBoxGeometry(2.5, 0.08, 0.06, 2, 0.03), T(0x22c38e), 0, 0.35, 0.04));
  return g;
}

export function buildCupcake() {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.95, 0], [1.2, 0.9], [1.25, 0.95]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(pts, 18), T(0xff8fc8))); // paper cup
  const ridges = toon(0xff6fb0, { outline: false });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = mesh(new THREE.BoxGeometry(0.06, 0.92, 0.04), ridges, Math.cos(a) * 1.09, 0.46, Math.sin(a) * 1.09);
    r.rotation.y = -a; r.rotation.z = 0; r.rotation.x = 0;
    r.lookAt(0, 0.46, 0);
    r.rotateX(-0.25);
    g.add(r);
  }
  const frost = T(0xfff0f7, { outlineColor: 0xb07090 });
  [[1.25, 1.15], [0.95, 1.6], [0.6, 2.0], [0.28, 2.3]].forEach(([r, y]) => g.add(mesh(new THREE.TorusGeometry(r * 0.75, r * 0.35, 10, 24).rotateX(Math.PI / 2), frost, 0, y, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.25, 14, 10), T(0xff3b5c), 0, 2.6, 0)); // cherry
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 5), T(0x3a8a3a), 0.06, 2.85, 0).rotateZ(-0.3));
  const spr = BRIGHT.map(c => toon(c, { outline: false }));
  for (let i = 0; i < 26; i++) {
    const a = rand(0, 6.3), y = rand(1.2, 2.2), rr = 1.25 - (y - 1.1) * 0.85;
    const s = mesh(new THREE.CapsuleGeometry(0.025, 0.08, 2, 4), pick(spr), Math.cos(a) * rr, y, Math.sin(a) * rr);
    s.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    g.add(s);
  }
  return g;
}

export function buildDonut() {
  const g = new THREE.Group();
  const ball = new THREE.Group();
  ball.name = 'ball';
  ball.position.y = 0.5;
  g.add(ball);
  ball.add(mesh(new THREE.TorusGeometry(0.34, 0.17, 14, 28), T(0xe0a060)));
  const icing = mesh(new THREE.TorusGeometry(0.34, 0.15, 12, 28, Math.PI * 2), T(pick([0xff7ac0, 0x7a4a2a, 0xfff0f7, 0x8fd0ff])), 0, 0, 0.05);
  icing.scale.set(1.02, 1.02, 0.7);
  ball.add(icing);
  const spr = BRIGHT.map(c => toon(c, { outline: false }));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rand(-0.1, 0.1), r = 0.34 + rand(-0.08, 0.08);
    const s = mesh(new THREE.CapsuleGeometry(0.018, 0.06, 2, 4), pick(spr), Math.cos(a) * r, Math.sin(a) * r, 0.17);
    s.rotation.z = rand(0, 3);
    ball.add(s);
  }
  return g;
}

export function buildGummyBear() {
  const g = new THREE.Group();
  const col = pick([0xff3b5c, 0x22c38e, 0xffb020, 0x45b3ff]);
  const mat = toon(col, { outlineColor: o(col), emissive: new THREE.Color(col).multiplyScalar(0.2).getHex() });
  g.add(mesh(new THREE.SphereGeometry(0.24, 14, 10).scale(1, 1.2, 0.85), mat, 0, 0.32, 0));
  g.add(mesh(new THREE.SphereGeometry(0.19, 14, 10), mat, 0, 0.68, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), mat, s * 0.14, 0.84, 0));
    g.add(mesh(new THREE.SphereGeometry(0.08, 8, 6).scale(0.8, 1.2, 0.8), mat, s * 0.22, 0.42, 0.06));
    g.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), mat, s * 0.12, 0.08, 0.04));
    g.add(mesh(new THREE.SphereGeometry(0.025, 6, 5), toon(0x1b1238, { outline: false }), s * 0.07, 0.72, 0.17));
  }
  g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), mat, 0, 0.64, 0.18)); // snout
  return g;
}

export function buildGingerHouse() {
  const g = new THREE.Group();
  const wall = T(0xc0763a, { outlineColor: 0x4a2408 });
  const icing = T(0xffffff, { outlineColor: 0xb07090 });
  g.add(mesh(new RoundedBoxGeometry(3.0, 2.0, 2.4, 3, 0.12), wall, 0, 1.0, 0));
  for (const s of [-1, 1]) {
    const roof = mesh(new RoundedBoxGeometry(3.4, 0.2, 1.8, 2, 0.08), icing, 0, 2.45, s * 0.62);
    roof.rotation.x = s * 0.75;
    g.add(roof);
  }
  const gum = BRIGHT.map(c => T(c));
  for (let i = 0; i < 7; i++) g.add(mesh(new THREE.SphereGeometry(0.13, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), pick(gum), -1.35 + i * 0.45, 2.98, 0));
  g.add(mesh(new RoundedBoxGeometry(0.7, 1.2, 0.1, 2, 0.05), T(0xff4f7b), 0, 0.6, 1.22));
  const glow = toon(0xffe08a, { emissive: 0xc98a10, outline: false });
  for (const x of [-0.95, 0.95]) g.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.06), glow, x, 1.2, 1.22));
  g.add(mesh(new THREE.BoxGeometry(3.05, 0.1, 0.1), icing, 0, 2.0, 1.22));
  return g;
}

// Ice-cream mountains and a giant cake on the horizon
export function buildCandyHorizon() {
  const g = new THREE.Group();
  const nofog = c => { const m = toon(c, { outline: false }).clone(); m.fog = false; return m; };
  const hills = [0xffb6dc, 0xc9b5ff, 0xa9f0d8, 0xffe08a].map(nofog);
  const cream = nofog(0xfff6fb);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
    const r = 210 + Math.random() * 90;
    const sx = rand(40, 75), sy = rand(30, 70);
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), hills[i % 4]);
    m.scale.set(sx, sy, sx);
    m.position.set(Math.cos(a) * r, -2, Math.sin(a) * r);
    g.add(m);
    // a creamy cap that drips down
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.01, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.18), cream);
    m.add(cap);
  }
  return g;
}

let syrupTex = null;
export function syrupMaterial() {
  syrupTex ??= makeTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#d98a1a'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,220,120,0.7)';
    for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 14, 4 + Math.random() * 5, Math.random() * 3, 0, Math.PI * 2); c.fill(); }
  });
  return toon(0xffffff, { map: syrupTex, outline: false, emissive: 0x3a1a00 });
}

// Whipped frosting: piped rosettes, drizzle, sprinkles in two sizes and sugar pearls
const SPRINKLES = ['#ff4f7b', '#45b3ff', '#22c38e', '#ffb020', '#a070ff', '#ffffff'];
function sprinkle(g, x, y, len, wid, color) {
  g.save(); g.translate(x, y); g.rotate(Math.random() * Math.PI);
  g.fillStyle = 'rgba(120,30,70,0.25)'; g.beginPath(); g.roundRect(-len / 2 + 0.8, -wid / 2 + 0.8, len, wid, wid / 2); g.fill();
  g.fillStyle = color; g.beginPath(); g.roundRect(-len / 2, -wid / 2, len, wid, wid / 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(-len / 2 + wid / 2, -wid / 2 + 0.4, len - wid, wid * 0.3);
  g.restore();
}
function pearl(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.6, '#f3e6f0'); gr.addColorStop(1, '#c89ab4');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
export function candyGroundTexture() {
  return makeTexture(256, 256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    const W = fn => { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) fn(ox, oy); };
    // piped rosettes: swirls with a light top edge and a soft pink shadow
    for (let i = 0; i < 9; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = rand(12, 22);
      W((ox, oy) => {
        for (let k = 0; k < 3; k++) {
          const rr = r * (1 - k * 0.3);
          g.lineWidth = 3;
          g.strokeStyle = 'rgba(200,70,130,0.22)'; g.beginPath(); g.arc(x + ox + 1.5, y + oy + 2, rr, 0.3 + k, 0.3 + k + 4.6); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x + ox, y + oy, rr, 0.3 + k, 0.3 + k + 4.6); g.stroke();
        }
      });
    }
    // white drizzle lines
    for (let i = 0; i < 5; i++) {
      const y0 = Math.random() * s, amp = rand(6, 14), f = rand(2, 4);
      W((ox, oy) => {
        g.strokeStyle = 'rgba(190,60,120,0.2)'; g.lineWidth = 4; g.beginPath();
        for (let x = -10; x <= s + 10; x += 6) g.lineTo(x + ox, y0 + oy + 2 + Math.sin(x / s * Math.PI * 2 * f) * amp);
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2.5; g.beginPath();
        for (let x = -10; x <= s + 10; x += 6) g.lineTo(x + ox, y0 + oy + Math.sin(x / s * Math.PI * 2 * f) * amp);
        g.stroke();
      });
    }
    // sprinkles (big and small) and sugar pearls
    for (let i = 0; i < 70; i++) { const x = Math.random() * s, y = Math.random() * s, c = pick(SPRINKLES); W((ox, oy) => sprinkle(g, x + ox, y + oy, 9, 3, c)); }
    for (let i = 0; i < 120; i++) { const x = Math.random() * s, y = Math.random() * s, c = pick(SPRINKLES); W((ox, oy) => sprinkle(g, x + ox, y + oy, 4.5, 1.6, c)); }
    for (let i = 0; i < 14; i++) { const x = Math.random() * s, y = Math.random() * s, r = rand(2.5, 4.5); W((ox, oy) => pearl(g, x + ox, y + oy, r)); }
  }, 30, 30);
}
// The candy road: candy-cane borders, piped frosting waves, chocolate drizzle and sprinkles
export function candyPisteTexture() {
  return makeTexture(256, 256, (g, s) => {
    g.fillStyle = '#fff6fb'; g.fillRect(0, 0, s, s);
    // soft pastel bands across the road
    const bands = ['rgba(255,170,210,0.32)', 'rgba(170,225,255,0.3)', 'rgba(255,230,160,0.3)', 'rgba(190,255,220,0.3)'];
    for (let i = 0; i < 4; i++) { g.fillStyle = bands[i]; g.fillRect(0, i * 64 + 6, s, 40); }
    // piped frosting scallops along each band
    for (let i = 0; i < 4; i++) {
      const y = i * 64 + 46;
      for (let x = 0; x < s; x += 16) {
        g.strokeStyle = 'rgba(210,90,150,0.25)'; g.lineWidth = 3; g.beginPath(); g.arc(x + 8 + 1, y + 2, 8, Math.PI, 0); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3; g.beginPath(); g.arc(x + 8, y, 8, Math.PI, 0); g.stroke();
      }
    }
    // chocolate drizzle running down the road
    for (const u of [0.36, 0.64]) {
      const x0 = u * s;
      g.strokeStyle = 'rgba(120,60,30,0.28)'; g.lineWidth = 2;
      g.beginPath(); for (let y = 0; y <= s; y += 8) g.lineTo(x0 + Math.sin(y / s * Math.PI * 4 + u * 9) * 7, y); g.stroke();
      g.strokeStyle = 'rgba(200,130,90,0.5)'; g.lineWidth = 1;
      g.beginPath(); for (let y = 0; y <= s; y += 8) g.lineTo(x0 - 1 + Math.sin(y / s * Math.PI * 4 + u * 9) * 7, y); g.stroke();
    }
    // candy-cane borders on both sides
    for (const x0 of [0, s - 18]) {
      g.fillStyle = '#ffffff'; g.fillRect(x0, 0, 18, s);
      g.fillStyle = '#ff3d6e';
      for (let y = -18; y < s + 18; y += 18) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + 18, y + 9); g.lineTo(x0 + 18, y + 17); g.lineTo(x0, y + 8); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x0 + 4, 0, 3, s);
    }
    for (let i = 0; i < 60; i++) sprinkle(g, rand(22, s - 22), Math.random() * s, 6, 2, pick(SPRINKLES));
    for (let i = 0; i < 8; i++) pearl(g, rand(24, s - 24), Math.random() * s, rand(2.5, 3.5));
  }, 1, 0.43); // the road is ~14 m wide and one tile is 6 m long: this keeps round things round
}
