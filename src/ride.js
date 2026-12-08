// The ride: an endless, winding Snowy Mountain track with small hills.
// Modes: 'solo' (one rider), 'duo' (two sleds, one camera), 'together' (one big sled).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createDad, createEmmy } from './characters.js';
import { toon } from './toon.js';

// ---------------------------------------------------------------------
//  Tuning: change these numbers to make the game easier or harder
// ---------------------------------------------------------------------
const SLOPE = -0.2;          // how steep the mountain is (radians)
const HALF_WIDTH = 6.5;      // half the width of the track (meters)
const GRAVITY = 17;
const START_CLEAR = 45;      // meters at the start without obstacles
const DUO_MAX_GAP = 8;       // Duo: riders are never further apart than this (meters)
const DUO_LIVES = 3;         // Duo: shared lives

// Each sled setup has its own strengths (matching the stats on the cards).
const RIDERS = {
  dad: {
    create: createDad,
    topSpeed: 1.08,   // heavier: faster downhill
    steerMax: 8,      // ...but turns more slowly
    steerAccel: 17,
    jump: 5.6,
    sled: { length: 1.6, width: 0.58 },
    seatZ: 0.42,
  },
  emmy: {
    create: createEmmy,
    topSpeed: 0.96,   // lighter: a bit slower
    steerMax: 10,     // ...but steers quickly
    steerAccel: 30,
    jump: 6.6,        // ...and jumps higher
    sled: { length: 1.15, width: 0.44 },
    seatZ: 0.26,
  },
  together: {         // both on one big sled
    topSpeed: 1.06,
    steerMax: 8.6,
    steerAccel: 20,
    jump: 5.9,
    sled: { length: 2.3, width: 0.66 },
  },
};

// Which keys control which sled in each mode
const KEYS = {
  solo: { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], fast: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], jump: ['Space', 'Numpad0', 'ControlRight'] },
  p1: { left: ['KeyA'], right: ['KeyD'], fast: ['KeyW'], brake: ['KeyS'], jump: ['Space'] },
  p2: { left: ['ArrowLeft'], right: ['ArrowRight'], fast: ['ArrowUp'], brake: ['ArrowDown'], jump: ['Numpad0', 'ControlRight'] },
  // Together: Player 1 steers and sets the speed, Player 2 leans (helps steering) and jumps
  together: { left: ['KeyA'], right: ['KeyD'], fast: ['KeyW'], brake: ['KeyS'], jump: ['Numpad0', 'ControlRight'], leanLeft: ['ArrowLeft'], leanRight: ['ArrowRight'] },
};
const ALL_GAME_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Numpad0', 'ControlRight'];

// The track winds left and right. It gets curvier the further you go.
export function trackCenter(z) {
  const d = Math.max(0, -z);
  const grow = Math.min(1, d / 700);
  return Math.sin(d / 75) * 7 * (0.35 + grow * 0.65) + Math.sin(d / 31 + 1.3) * 2.6 * grow;
}

// Height of the snow: small rolling hills on the track, banks and bigger hills beside it.
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function groundHeight(x, z) {
  const d = Math.max(0, -z);
  const u = Math.abs(x - trackCenter(z));
  let h = 0.8 * Math.sin(d / 11 + Math.sin(x * 0.07)) * Math.sin(d / 27 + 0.6)
        + 0.3 * Math.sin(d / 5.7 + x * 0.15);
  h *= smooth(15, 70, d); // the start area is flat
  const bank = smooth(HALF_WIDTH - 0.5, HALF_WIDTH + 10, u);
  h += bank * (2.4 + 1.8 * Math.sin(x / 9 + d / 14) + 1.2 * Math.sin(d / 33 - x / 21));
  return h;
}

// ---------------------------------------------------------------------
//  Textures drawn in code
// ---------------------------------------------------------------------
function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

const snowTex = () => canvasTexture(128, (g, s) => {
  g.fillStyle = '#e8f0fb'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#dbe6f6' : '#f6faff';
    g.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 3, 2 + Math.random() * 2);
  }
}, 24, 24);

// Groomed piste: fine lines across the track make the speed easy to feel
const pisteTex = () => canvasTexture(128, (g, s) => {
  g.fillStyle = '#f3f8ff'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#dfeaf8';
  for (let y = 0; y < s; y += 16) g.fillRect(0, y, s, 5);
  for (let i = 0; i < 120; i++) {
    g.fillStyle = '#ffffff';
    g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
});

// ---------------------------------------------------------------------
//  Models
// ---------------------------------------------------------------------
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// A classic wooden sled with red curled runners and a rope.
function buildSled({ length: L, width: W }) {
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

// Pine tree built from merged shapes (fewer pieces = faster to draw)
function buildTreePrototype() {
  const trunk = new THREE.CylinderGeometry(0.12, 0.16, 0.9, 8).translate(0, 0.15, 0);
  const leaves = [], caps = [];
  for (let i = 0; i < 3; i++) {
    const r = 1.0 - i * 0.25, h = 1.2 - i * 0.2, y = 0.8 + i * 0.6;
    leaves.push(new THREE.ConeGeometry(r, h, 8).translate(0, y, 0));
    caps.push(new THREE.ConeGeometry(r * 0.55, h * 0.45, 8).translate(0, y + h * 0.3, 0));
  }
  const g = new THREE.Group();
  g.add(mesh(trunk, toon(0x7a5232)));
  g.add(mesh(mergeGeometries(leaves), toon(0x2e8a5c, { outlineColor: 0x14402a })));
  g.add(mesh(mergeGeometries(caps), toon(0xeef4fc, { outlineColor: 0x9db4d6, thickness: 0.003 })));
  return g;
}

function buildSnowman() {
  const g = new THREE.Group();
  const snow = toon(0xf7fbff, { outlineColor: 0x7f97bd });
  const coal = toon(0x222226);
  g.add(mesh(new THREE.SphereGeometry(0.55, 24, 18), snow, 0, 0.48, 0));
  g.add(mesh(new THREE.SphereGeometry(0.4, 24, 18), snow, 0, 1.12, 0));
  g.add(mesh(new THREE.SphereGeometry(0.28, 24, 18), snow, 0, 1.6, 0));
  const carrot = mesh(new THREE.ConeGeometry(0.05, 0.28, 12), toon(0xff8a1f), 0, 1.6, 0.36);
  carrot.rotation.x = Math.PI / 2;
  g.add(carrot);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), coal, s * 0.1, 1.68, 0.24));
    const stick = mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.6, 6), toon(0x6b4423), s * 0.55, 1.25, 0);
    stick.rotation.z = s * -1.0;
    g.add(stick);
  }
  for (const y of [1.0, 1.15, 1.3]) g.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), coal, 0, y, 0.39 - Math.abs(y - 1.12) * 0.4));
  const scarf = mesh(new THREE.TorusGeometry(0.26, 0.06, 10, 24), toon(0xe23b3b), 0, 1.4, 0);
  scarf.rotation.x = Math.PI / 2;
  g.add(scarf);
  return g;
}

function buildRock() {
  const g = new THREE.Group();
  const rock = mesh(new THREE.IcosahedronGeometry(0.6, 0), toon(0x8a93a3, { outlineColor: 0x2c3340 }), 0, 0.22, 0);
  rock.scale.set(1.25, 0.65, 1);
  g.add(rock);
  const cap = mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), toon(0xf4f9ff, { outlineColor: 0x9db4d6 }), 0, 0.2, 0);
  cap.scale.set(1.2, 0.8, 0.95);
  g.add(cap);
  return g;
}

function buildLog() {
  const g = new THREE.Group();
  const log = mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.6, 16), toon(0x8a5a33), 0, 0.22, 0);
  log.rotation.z = Math.PI / 2;
  g.add(log);
  for (const s of [-1, 1]) {
    const end = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16), toon(0xd9b07a, { outline: false }), s * 1.305, 0.22, 0);
    end.rotation.z = Math.PI / 2;
    g.add(end);
  }
  g.add(mesh(new RoundedBoxGeometry(2.2, 0.08, 0.26, 2, 0.035), toon(0xf4f9ff, { outlineColor: 0x9db4d6 }), 0, 0.44, 0));
  return g;
}

function buildRamp() {
  // A wedge that rises toward the front (-z)
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3, 0), new THREE.Vector2(3, 0.8)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: false });
  geo.rotateY(Math.PI / 2);
  geo.translate(-1.2, -0.15, 1.5); // sink it a little so it sits nicely on small bumps
  const g = new THREE.Group();
  g.add(mesh(geo, toon(0x8fd0ff, { outlineColor: 0x2a6aa8 })));
  for (const s of [-1, 1]) { // little flags on the corners
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), toon(0xffffff), s * 1.3, 1.15, -1.5));
    g.add(mesh(new THREE.BoxGeometry(0.02, 0.22, 0.32), toon(0xff5a5a), s * 1.3, 1.53, -1.34));
  }
  return g;
}

// Ice patch: a flat oval that follows the bumps of the snow underneath it
const iceMat = toon(0xa6e2ff, { opacity: 0.85, emissive: 0x1a3a50 });
function buildIce(x0, z0) {
  const geo = new THREE.RingGeometry(0.001, 1, 28, 5);
  geo.rotateX(-Math.PI / 2);
  geo.scale(2.2, 1, 3.4);
  const pos = geo.attributes.position;
  const h0 = groundHeight(x0, z0);
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, groundHeight(x0 + pos.getX(i), z0 + pos.getZ(i)) - h0 + 0.05);
  }
  geo.computeVertexNormals();
  const m = mesh(geo, iceMat);
  m.castShadow = false;
  const g = new THREE.Group();
  g.add(m);
  return g;
}

function buildMarker() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), toon(0xff7a1a), 0, 0.6, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.18, 8), toon(0x222226), 0, 0.85, 0));
  return g;
}

// Big soft mountains on the horizon (not affected by fog, so they stay visible)
function buildMountains() {
  const g = new THREE.Group();
  const rock = toon(0x9fb9dc, { outline: false }).clone();
  const snow = toon(0xf2f7ff, { outline: false }).clone();
  rock.fog = false; snow.fog = false;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + Math.random() * 0.2;
    const r = 230 + Math.random() * 60;
    const h = 60 + Math.random() * 70, w = 55 + Math.random() * 45;
    const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 7), rock);
    m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    m.rotation.y = Math.random() * Math.PI;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.42, h * 0.42, 7), snow);
    cap.position.set(0, h * 0.29 + 0.5, 0);
    m.add(cap);
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------------
//  Put a character in a sitting pose on the sled
// ---------------------------------------------------------------------
function sit(rider, spread = 0) {
  const u = rider.userData;
  u.legL.rotation.x = -Math.PI / 2 + 0.08;
  u.legR.rotation.x = -Math.PI / 2 + 0.08;
  u.legL.rotation.z = 0.04 - spread;
  u.legR.rotation.z = -0.04 + spread;
  u.body.position.y = u.legRadius - u.hipY;
  u.body.rotation.set(0, 0, 0);
  u.armL.rotation.set(-0.95, 0, -0.18);
  u.armR.rotation.set(-0.95, 0, 0.18);
}

// ---------------------------------------------------------------------
//  The ride itself
// ---------------------------------------------------------------------
/**
 * @param {object} opts
 * @param {'solo'|'duo'|'together'} opts.mode
 * @param {'dad'|'emmy'} opts.riderId                 the rider in solo mode
 * @param {(result) => void} opts.onGameOver           called once the last crash animation is done
 * @param {(n:number|string|null) => void} opts.onCountdown  shows 3, 2, 1, "Go!" or hides it (null)
 */
export function createRide({ mode = 'solo', riderId = 'dad', onGameOver, onCountdown }) {
  const scene = new THREE.Scene();
  scene.background = (() => {
    const c = document.createElement('canvas');
    c.width = 2; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#4fa3f7');
    grad.addColorStop(0.55, '#9fd3ff');
    grad.addColorStop(1, '#e4f4ff');
    g.fillStyle = grad;
    g.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  scene.fog = new THREE.Fog(0xd8eefe, 35, 120);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 600);

  // Light
  scene.add(new THREE.HemisphereLight(0xe8f4ff, 0xb8c8e0, 1.3));
  const rim = new THREE.DirectionalLight(0xcfe6ff, 1.2);
  rim.position.set(-3, 4, 6);
  scene.add(rim);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  const mountains = buildMountains();
  scene.add(mountains);

  // Everything on the mountain lives in a tilted group, so "forward" is downhill.
  const world = new THREE.Group();
  world.rotation.x = SLOPE;
  scene.add(world);

  // ---------- ground with hills (moves along with the riders in steps) ----------
  const GROUND = 240, GSEG = 120;
  const groundGeo = new THREE.PlaneGeometry(GROUND, GROUND, GSEG, GSEG);
  const ground = new THREE.Mesh(groundGeo, toon(0xc4d4ea, { outline: false, map: snowTex() }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);
  let groundKey = '';
  function updateGround(cx, cz) {
    const gx = Math.round(cx / 10) * 10, gz = Math.round(cz / 10) * 10;
    const key = gx + ',' + gz;
    if (key === groundKey) return;
    groundKey = key;
    ground.position.set(gx, 0, gz);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // plane is rotated: its local y points along -z of the world
      pos.setZ(i, groundHeight(gx + pos.getX(i), gz - pos.getY(i)) - 0.03);
    }
    pos.needsUpdate = true;
    groundGeo.computeVertexNormals();
    groundGeo.computeBoundingSphere();
  }

  // ---------- groomed piste: a ribbon that follows the winding, bumpy track ----------
  const SEG = 150, STEP = 2, ACROSS = 10;
  const pistePos = new Float32Array((SEG + 1) * ACROSS * 3);
  const pisteUv = new Float32Array((SEG + 1) * ACROSS * 2);
  const pisteIdx = [];
  for (let i = 0; i < SEG; i++) {
    for (let j = 0; j < ACROSS - 1; j++) {
      const a = i * ACROSS + j, b = a + 1, c = a + ACROSS, d = c + 1;
      pisteIdx.push(a, c, b, b, c, d);
    }
  }
  const pisteGeo = new THREE.BufferGeometry();
  pisteGeo.setAttribute('position', new THREE.BufferAttribute(pistePos, 3));
  pisteGeo.setAttribute('uv', new THREE.BufferAttribute(pisteUv, 2));
  pisteGeo.setIndex(pisteIdx);
  const piste = new THREE.Mesh(pisteGeo, toon(0xe6eef9, { outline: false, map: pisteTex() }));
  piste.receiveShadow = true;
  piste.frustumCulled = false;
  world.add(piste);

  function updatePiste(frontZ, backZ) {
    const start = Math.ceil((backZ + 30) / STEP) * STEP;
    const w = HALF_WIDTH + 0.6;
    for (let i = 0; i <= SEG; i++) {
      const z = start - i * STEP;
      const cx = trackCenter(z);
      for (let j = 0; j < ACROSS; j++) {
        const t = j / (ACROSS - 1);
        const x = cx - w + t * 2 * w;
        const k = i * ACROSS + j;
        pistePos[k * 3] = x;
        pistePos[k * 3 + 1] = groundHeight(x, z) + 0.02;
        pistePos[k * 3 + 2] = z;
        pisteUv[k * 2] = t;
        pisteUv[k * 2 + 1] = -z / 6;
      }
    }
    pisteGeo.attributes.position.needsUpdate = true;
    pisteGeo.attributes.uv.needsUpdate = true;
    pisteGeo.computeVertexNormals();
  }

  // Prototypes we copy for obstacles and scenery
  const proto = {
    tree: buildTreePrototype(),
    snowman: buildSnowman(),
    rock: buildRock(),
    log: buildLog(),
    ramp: buildRamp(),
    marker: buildMarker(),
  };

  // ---------- scenery along the edges (trees + piste markers) ----------
  const decor = [];
  let nextDecorZ = 20;
  function spawnDecor(z) {
    const cx = trackCenter(z);
    for (const s of [-1, 1]) {
      const rows = Math.random() < 0.6 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        const t = proto.tree.clone();
        const off = HALF_WIDTH + 2.2 + r * (3 + Math.random() * 6) + Math.random() * 1.5;
        const x = cx + s * off, tz = z + Math.random() * 2;
        t.position.set(x, groundHeight(x, tz), tz);
        t.scale.setScalar(1 + Math.random() * 1.2);
        t.rotation.y = Math.random() * Math.PI;
        world.add(t);
        decor.push(t);
      }
    }
    if (Math.round(z) % 12 === 0 || Math.random() < 0.15) {
      for (const s of [-1, 1]) {
        const m = proto.marker.clone();
        const x = cx + s * (HALF_WIDTH + 0.5);
        m.position.set(x, groundHeight(x, z), z);
        world.add(m);
        decor.push(m);
      }
    }
  }

  // ---------- obstacles ----------
  const obstacles = [];
  let nextObstacleZ = -START_CLEAR;
  const TYPES = {
    tree:    { r: 0.65, h: 99 },
    snowman: { r: 0.55, h: 99 },
    rock:    { r: 0.62, h: 0.5 },
    log:     { hw: 1.3, hd: 0.25, h: 0.48 },
    ramp:    { hw: 1.2, hd: 1.5, ramp: true },
    ice:     { hw: 2.2, hd: 3.4, ice: true },
  };
  function pickType(d) {
    const weights = [
      ['tree', 0.22], ['snowman', 0.24], ['rock', 0.2],
      ['log', d > 150 ? 0.12 : 0], ['ramp', 0.1], ['ice', d > 100 ? 0.12 : 0],
    ];
    const total = weights.reduce((a, [, w]) => a + w, 0);
    let r = Math.random() * total;
    for (const [type, w] of weights) { if ((r -= w) < 0) return type; }
    return 'rock';
  }
  function spawnObstacle(z, x, type) {
    const o = { type, x, z, ...TYPES[type], mesh: type === 'ice' ? buildIce(x, z) : proto[type].clone() };
    o.mesh.position.set(x, groundHeight(x, z), z);
    if (type === 'tree') o.mesh.scale.setScalar(1.1 + Math.random() * 0.5);
    if (type === 'rock') o.mesh.rotation.y = Math.random() * Math.PI;
    world.add(o.mesh);
    obstacles.push(o);
  }

  // Difficulty grows very slowly: rows come closer together, and later
  // rows hold 2 and then 3 obstacles. There is always a way through.
  const rowGap = d => Math.max(4.2, 15.5 / (1 + d / 1100)) + Math.random() * Math.max(1.5, 5 - d / 600);
  function rowCount(d) {
    const p3 = Math.min(0.3, Math.max(0, (d - 1500) / 4000));
    const p2 = Math.min(0.55, Math.max(0, (d - 250) / 1800));
    const r = Math.random();
    return r < p3 ? 3 : r < p3 + p2 ? 2 : 1;
  }
  function spawnRow(z) {
    const d = -z;
    const cx = trackCenter(z);
    const count = rowCount(d);
    const used = [];
    let hasLog = false;
    for (let i = 0; i < count; i++) {
      let type = pickType(d);
      if (type === 'log' && (hasLog || count > 1)) type = 'rock';
      if (type === 'log') hasLog = true;
      const margin = (TYPES[type].hw ?? TYPES[type].r) + 0.4;
      let x, ok = false;
      for (let tries = 0; tries < 10 && !ok; tries++) {
        x = cx + (Math.random() * 2 - 1) * (HALF_WIDTH - margin);
        ok = used.every(u => Math.abs(u - x) > 3.8);
      }
      if (!ok) continue;
      used.push(x);
      spawnObstacle(z + (Math.random() - 0.5) * 2, x, type);
    }
  }

  // ---------- snow spray behind the sleds ----------
  const SPRAY = 240;
  const sprayPos = new Float32Array(SPRAY * 3).fill(-999);
  const sprayVel = new Float32Array(SPRAY * 3);
  const sprayLife = new Float32Array(SPRAY);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.9 }));
  spray.material.userData.outlineParameters = { visible: false };
  spray.frustumCulled = false;
  world.add(spray);
  let sprayNext = 0;
  function emitSpray(pl, n, strength) {
    for (let i = 0; i < n; i++) {
      const k = sprayNext; sprayNext = (sprayNext + 1) % SPRAY;
      const side = Math.random() < 0.5 ? -1 : 1;
      sprayPos.set([pl.x + side * pl.cfg.sled.width * 0.45, pl.alt + 0.08, pl.z + pl.cfg.sled.length * 0.45], k * 3);
      sprayVel.set([side * (0.5 + Math.random()) * strength - pl.vx * 0.3, 1 + Math.random() * 2 * strength, 1 + Math.random() * 2], k * 3);
      sprayLife[k] = 0.4 + Math.random() * 0.4;
    }
  }

  // ---------- players ----------
  function makePlayer(id, cfg, controls, seats, startX) {
    const sledGroup = new THREE.Group();
    sledGroup.rotation.order = 'YXZ';
    const sled = buildSled(cfg.sled);
    sledGroup.add(sled);
    const riders = seats.map(seat => {
      const model = seat.create();
      sledGroup.add(model);
      return { model, ...seat };
    });
    world.add(sledGroup);
    const pl = {
      id, cfg, controls, sledGroup, sled, riders,
      x: startX, z: 0, alt: 0, vy: 0, groundVy: 0, y: 0, speed: 0, vx: 0, lean: 0,
      airborne: false, crashed: false, crashTime: 0, squash: 0, invuln: 0, jumpQueued: false,
    };
    resetRiders(pl);
    return pl;
  }
  function resetRiders(pl) {
    for (const r of pl.riders) {
      sit(r.model, r.spread || 0);
      r.model.rotation.set(0, Math.PI, 0); // face downhill
      r.model.position.set(0, pl.sled.userData.deckTop, r.seatZ);
    }
  }

  const players = [];
  const c0 = trackCenter(0);
  if (mode === 'duo') {
    players.push(makePlayer('dad', RIDERS.dad, KEYS.p1, [{ create: createDad, seatZ: RIDERS.dad.seatZ }], c0 - 1.8));
    players.push(makePlayer('emmy', RIDERS.emmy, KEYS.p2, [{ create: createEmmy, seatZ: RIDERS.emmy.seatZ }], c0 + 1.8));
  } else if (mode === 'together') {
    players.push(makePlayer('together', RIDERS.together, KEYS.together, [
      { create: createDad, seatZ: 0.62, spread: 0.3 },  // Dad in the back
      { create: createEmmy, seatZ: -0.32 },              // Emmy in the front
    ], c0));
  } else {
    const cfg = RIDERS[riderId];
    players.push(makePlayer(riderId, cfg, KEYS.solo, [{ create: cfg.create, seatZ: cfg.seatZ }], c0));
  }
  let lives = mode === 'duo' ? DUO_LIVES : 1;
  const maxLives = lives;

  // ---------- keyboard ----------
  const keys = new Set();
  function onKeyDown(e) {
    if (e.target instanceof HTMLInputElement) return;
    if (ALL_GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) {
      for (const pl of players) if (pl.controls.jump.includes(e.code)) pl.jumpQueued = true;
    }
    keys.add(e.code);
  }
  function onKeyUp(e) { keys.delete(e.code); }
  function onBlur() { keys.clear(); }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  const held = codes => !!codes && codes.some(c => keys.has(c));

  // ---------- state ----------
  let countdown = 3.6;  // "3, 2, 1, Go!"
  let lastCount = null;
  let gameOverReported = false;
  let finalDistance = null; // set when the last life is lost
  let time = 0;
  let shake = 0;
  let topSpeed = 0;
  let jumps = 0;

  function crash(pl) {
    if (pl.crashed || pl.invuln > 0) return;
    pl.crashed = true;
    pl.crashTime = 0;
    lives = Math.max(0, lives - 1);
    if (lives === 0) finalDistance = Math.floor(-Math.min(...players.map(p => p.z)));
    shake = 0.5;
    emitSpray(pl, 60, 2.2);
  }

  // Duo: a crashed rider comes back next to the other one
  function respawn(pl) {
    const other = players.find(o => o !== pl && !o.crashed);
    const anchor = other || pl;
    pl.z = anchor.z + (other ? 1.0 : 0);
    const cx = trackCenter(pl.z);
    pl.x = other ? cx + (other.x > cx ? -1.8 : 1.8) : cx;
    pl.speed = other ? other.speed : 8;
    pl.vx = 0; pl.vy = 0; pl.airborne = false;
    pl.alt = groundHeight(pl.x, pl.z);
    pl.crashed = false; pl.crashTime = 0;
    pl.invuln = 2;
    resetRiders(pl);
    emitSpray(pl, 30, 1.5);
  }

  // Fill the world in front of the riders and clean up behind them
  function populate(frontZ, backZ) {
    while (nextDecorZ > frontZ - 140) { spawnDecor(nextDecorZ); nextDecorZ -= 3.5; }
    const d = -frontZ;
    while (nextObstacleZ > frontZ - 130) {
      spawnRow(nextObstacleZ);
      nextObstacleZ -= rowGap(Math.max(d, -nextObstacleZ));
    }
    for (let i = decor.length - 1; i >= 0; i--) {
      if (decor[i].position.z > backZ + 25) { world.remove(decor[i]); decor.splice(i, 1); }
    }
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (obstacles[i].z > backZ + 25) { world.remove(obstacles[i].mesh); obstacles.splice(i, 1); }
    }
  }

  // One rider (or one sled) moving for one frame
  function stepPlayer(pl, dt, difficulty, bias) {
    const c = pl.cfg, k = pl.controls;

    // Speed: goes up the further you get. Faster / brake keys.
    const boost = held(k.fast), brake = held(k.brake);
    const base = (11 + 17 * difficulty) * c.topSpeed;
    const target = Math.max(5, base + (boost ? 6 : 0) - (brake ? 8 : 0) + bias);
    pl.speed += (target - pl.speed) * Math.min(1, dt * (brake ? 2.5 : pl.speed < 4 ? 3 : 1.1));

    // Ice makes you slide
    let onIce = false;
    if (!pl.airborne) {
      for (const o of obstacles) {
        if (!o.ice) continue;
        const ex = (pl.x - o.x) / o.hw, ez = (pl.z - o.z) / o.hd;
        if (ex * ex + ez * ez < 1) onIce = true;
      }
    }

    // Steering (in Together mode Player 2's lean helps a little)
    let dir = (held(k.right) ? 1 : 0) - (held(k.left) ? 1 : 0);
    pl.lean = k.leanLeft ? (held(k.leanRight) ? 1 : 0) - (held(k.leanLeft) ? 1 : 0) : 0;
    dir = THREE.MathUtils.clamp(dir + pl.lean * 0.35, -1.25, 1.25);
    const accel = c.steerAccel * (onIce ? 0.18 : 1) * (pl.airborne ? 0.4 : 1);
    const dv = dir * c.steerMax - pl.vx;
    pl.vx += THREE.MathUtils.clamp(dv, -accel * dt, accel * dt);
    pl.x += pl.vx * dt;
    pl.z -= pl.speed * dt;

    // Follow the hills: how fast the snow under us goes up or down
    const gh = groundHeight(pl.x, pl.z);
    const ahead = groundHeight(pl.x + pl.vx * 0.05, pl.z - pl.speed * 0.05);
    const gvy = (ahead - gh) / 0.05;
    if (!pl.airborne) {
      // Over a sharp hilltop the snow drops away faster than gravity: you fly a bit!
      if (pl.speed > 12 && (gvy - pl.groundVy) / Math.max(dt, 0.001) < -GRAVITY * 1.1) {
        pl.airborne = true;
        pl.vy = pl.groundVy;
      } else {
        pl.alt = gh;
      }
    }
    pl.groundVy = gvy;

    // Jump
    if (pl.jumpQueued && !pl.airborne) {
      pl.vy = Math.max(0, gvy) + c.jump;
      pl.airborne = true;
      jumps++;
    }
    pl.jumpQueued = false;

    if (pl.airborne) {
      pl.vy -= GRAVITY * dt;
      pl.alt += pl.vy * dt;
      if (pl.alt <= gh) {
        pl.alt = gh; pl.vy = 0; pl.airborne = false; pl.squash = 0.25;
        emitSpray(pl, 14, 1.2);
      }
    }
    pl.y = pl.alt - gh; // height above the snow (used for collisions)

    // Collisions
    for (const o of obstacles) {
      const dz = o.z - pl.z;
      if (Math.abs(dz) > 4) continue;
      const dx = o.x - pl.x;
      if (o.ramp) {
        if (!pl.airborne && Math.abs(dx) < o.hw && Math.abs(dz) < o.hd) {
          pl.vy = 7 + pl.speed * 0.08; pl.airborne = true; pl.alt += 0.05;
          emitSpray(pl, 20, 1.5);
        }
      } else if (o.ice) {
        // handled above
      } else if (o.hw) { // log: a long box across the track
        if (Math.abs(dx) < o.hw + 0.3 && Math.abs(dz) < o.hd + c.sled.length * 0.4 && pl.y < o.h) crash(pl);
      } else if (Math.hypot(dx, dz) < o.r + 0.38 && pl.y < o.h) {
        crash(pl);
      }
    }

    // Leaving the track = crashing into the deep snow and trees
    if (Math.abs(pl.x - trackCenter(pl.z)) > HALF_WIDTH + 0.3) crash(pl);

    if (!pl.airborne && Math.random() < dt * 40) emitSpray(pl, 1 + Math.round(pl.speed / 12), 0.6 + Math.abs(pl.vx) * 0.12);
    topSpeed = Math.max(topSpeed, pl.speed);
  }

  function stepCrashed(pl, dt) {
    pl.crashTime += dt;
    pl.speed *= Math.exp(-dt * 3);
    pl.z -= pl.speed * dt;
    pl.vx *= Math.exp(-dt * 3);
    pl.x += pl.vx * dt;
    const gh = groundHeight(pl.x, pl.z);
    if (pl.airborne) {
      pl.vy -= GRAVITY * dt; pl.alt += pl.vy * dt;
      if (pl.alt <= gh) { pl.alt = gh; pl.airborne = false; }
    } else {
      pl.alt = gh;
    }
  }

  // ---------- camera follow (keeps every rider in view) ----------
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let camX = players.reduce((a, p) => a + p.x, 0) / players.length;
  let camAlt = 0;
  function placeCamera(dt, snap = false) {
    const active = players.filter(p => !p.crashed);
    const focus = active.length ? active : players;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, alt = 0, speed = 0;
    for (const p of focus) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
      alt += p.alt; speed = Math.max(speed, p.speed);
    }
    alt /= focus.length;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const spreadX = maxX - minX, spreadZ = maxZ - minZ;
    const k = snap ? 1 : 1 - Math.exp(-dt * 5);
    camX += (cx - camX) * k;
    camAlt += (alt - camAlt) * (snap ? 1 : 1 - Math.exp(-dt * 6));
    const tall = mode === 'together'; // look over Dad's shoulder so Emmy stays visible
    const back = 5.8 + spreadX * 0.42 + spreadZ * 0.35 + (tall ? 0.6 : 0);
    const up = 2.7 + spreadX * 0.18 + spreadZ * 0.12 + (tall ? 1.4 : 0);
    const airY = Math.max(0, ...focus.map(p => p.y));
    world.localToWorld(tmp.set(camX + (tall ? 1.4 : 0), camAlt + up + airY * 0.4, maxZ + back));
    if (snap) camPos.copy(tmp); else camPos.lerp(tmp, 1 - Math.exp(-dt * 10));
    world.localToWorld(camLook.set(camX * 0.5 + cx * 0.5, camAlt + 0.9 + airY * 0.3, cz - 9));
    camera.position.copy(camPos);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      shake = Math.max(0, shake - dt * 1.5);
    }
    camera.lookAt(camLook);
    const fov = 60 + Math.min(18, speed * 0.55);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * k; camera.updateProjectionMatrix(); }
    // The sun (and its shadows) follow the riders; mountains stay on the horizon
    world.localToWorld(tmp.set(cx, alt, cz - 6));
    sun.target.position.copy(tmp);
    sun.position.copy(tmp).add(new THREE.Vector3(8, 18, 6));
    mountains.position.set(camera.position.x, camera.position.y - 75, camera.position.z);
  }

  // ---------- visuals for one sled + its riders ----------
  function animatePlayer(pl, dt) {
    const c = pl.cfg;
    pl.sledGroup.position.set(pl.x, pl.alt, pl.z);
    const yaw = -Math.atan2(pl.vx, Math.max(4, pl.speed));
    pl.sledGroup.rotation.y += (yaw - pl.sledGroup.rotation.y) * Math.min(1, dt * 10);
    const lean = -(pl.vx / c.steerMax) * 0.22;
    pl.sledGroup.rotation.z += (lean - pl.sledGroup.rotation.z) * Math.min(1, dt * 8);
    const pitch = pl.airborne
      ? THREE.MathUtils.clamp(pl.vy * 0.03, -0.25, 0.25)
      : Math.atan(pl.groundVy / Math.max(6, pl.speed)) * 0.8; // follow the hills
    pl.sledGroup.rotation.x += (pitch - pl.sledGroup.rotation.x) * Math.min(1, dt * 12);
    pl.squash = Math.max(0, pl.squash - dt);
    pl.sledGroup.scale.set(1 + pl.squash * 0.3, 1 - pl.squash * 0.5, 1);

    // Blinking while protected after coming back
    pl.invuln = Math.max(0, pl.invuln - dt);
    pl.sledGroup.visible = pl.invuln > 0 ? Math.floor(time * 12) % 2 === 0 : true;

    pl.riders.forEach((r, i) => {
      const u = r.model.userData;
      if (!pl.crashed) {
        const steer = pl.vx / c.steerMax;
        const myLean = pl.riders.length > 1 && r.create === createEmmy ? pl.lean : steer;
        u.head.rotation.y = -steer * 0.35;
        u.body.rotation.z = myLean * (r.create === createEmmy && pl.riders.length > 1 ? 0.3 : 0.18);
        const armX = pl.airborne ? -2.6 : -0.95;
        u.armL.rotation.x += (armX - u.armL.rotation.x) * Math.min(1, dt * 8);
        u.armR.rotation.x += (armX - u.armR.rotation.x) * Math.min(1, dt * 8);
      } else {
        // Tumble off the sled
        const t = Math.min(1, Math.max(0, pl.crashTime - i * 0.08) / 0.7);
        r.model.position.y = pl.sled.userData.deckTop + Math.sin(t * Math.PI) * 0.9;
        r.model.position.z = r.seatZ - t * 2.2;
        r.model.rotation.x = -t * Math.PI * 1.6;
        u.armL.rotation.x = -2.8; u.armR.rotation.x = -2.8;
        u.legL.rotation.x = -1.2; u.legR.rotation.x = -1.9;
      }
      const blink = ((time + i * 1.3) % 3.7) < 0.12 ? 0.1 : 1;
      u.eyes.forEach(e => { e.scale.y = blink; });
      if (u.ponySegments) {
        const wind = Math.min(1, pl.speed / 25);
        u.ponySegments.forEach((seg, j) => {
          seg.rotation.z = Math.sin(time * (6 + j) - j * 0.7) * (0.08 + j * 0.05) * (0.4 + wind);
        });
        u.ponySegments[0].rotation.x = 0.9 + wind * 0.6;
      }
    });
  }

  function update(dt) {
    time += dt;

    // ----- countdown -----
    if (countdown > 0) {
      countdown -= dt;
      const n = countdown > 2.6 ? 3 : countdown > 1.6 ? 2 : countdown > 0.6 ? 1 : 'Go!';
      if (n !== lastCount) { lastCount = n; onCountdown?.(n); }
      if (countdown <= 0) onCountdown?.(null);
    }
    const started = countdown <= 0.6;
    const frontZ = Math.min(...players.map(p => p.z));
    const difficulty = Math.min(1, -frontZ / 2500);

    if (started) {
      // Duo rubber band: the leader is gently held back and the one behind gets a boost
      const active = players.filter(p => !p.crashed);
      const bias = new Map();
      if (mode === 'duo' && active.length === 2) {
        const [a, b] = active[0].z < active[1].z ? active : [active[1], active[0]];
        const gap = b.z - a.z;
        if (gap > 3) {
          bias.set(a, -(gap - 3) * 2.5);
          bias.set(b, (gap - 3) * 2.0);
        }
      }
      for (const pl of players) {
        if (pl.crashed) stepCrashed(pl, dt);
        else if (lives > 0) stepPlayer(pl, dt, difficulty, bias.get(pl) || 0);
        else { pl.speed *= Math.exp(-dt * 2.5); pl.z -= pl.speed * dt; pl.alt = groundHeight(pl.x, pl.z); } // game over: glide to a stop
      }
      // Hard limit: never more than DUO_MAX_GAP apart
      if (mode === 'duo' && active.length === 2) {
        const [a, b] = active[0].z < active[1].z ? active : [active[1], active[0]];
        if (b.z - a.z > DUO_MAX_GAP) a.z = b.z - DUO_MAX_GAP;
        // Sleds bump each other instead of driving through
        const dx = a.x - b.x;
        if (Math.abs(dx) < 0.75 && Math.abs(a.z - b.z) < 1.3) {
          const push = (0.75 - Math.abs(dx)) * (dx >= 0 ? 1 : -1);
          a.x += push * 0.5; b.x -= push * 0.5;
          a.vx += push * 4; b.vx -= push * 4;
        }
      }
      for (const pl of players) {
        if (pl.crashed && lives > 0 && pl.crashTime > 1.3) respawn(pl);
      }
      if (lives <= 0 && !gameOverReported && players.some(p => p.crashed && p.crashTime > 1.5)) {
        gameOverReported = true;
        onGameOver?.({ distance: finalDistance ?? Math.floor(-Math.min(...players.map(p => p.z))), topSpeed: Math.round(topSpeed * 3.6), jumps });
      }
    }

    const fz = Math.min(...players.map(p => p.z));
    const bz = Math.max(...players.map(p => p.z));
    populate(fz, bz);
    updateGround((Math.min(...players.map(p => p.x)) + Math.max(...players.map(p => p.x))) / 2, (fz + bz) / 2);
    updatePiste(fz, bz);

    for (const pl of players) animatePlayer(pl, dt);

    // Snow spray particles
    for (let i = 0; i < SPRAY; i++) {
      if (sprayLife[i] <= 0) continue;
      sprayLife[i] -= dt;
      sprayVel[i * 3 + 1] -= 9 * dt;
      sprayPos[i * 3] += sprayVel[i * 3] * dt;
      sprayPos[i * 3 + 1] += sprayVel[i * 3 + 1] * dt;
      sprayPos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt;
      if (sprayLife[i] <= 0) sprayPos[i * 3 + 1] = -999;
    }
    sprayGeo.attributes.position.needsUpdate = true;

    placeCamera(dt);
  }

  // First frame: build the world and place the camera
  populate(0, 0);
  updateGround(players[0].x, 0);
  updatePiste(0, 0);
  for (const pl of players) { pl.alt = groundHeight(pl.x, pl.z); animatePlayer(pl, 0); }
  placeCamera(0, true);

  const headPos = new THREE.Vector3();
  return {
    scene,
    camera,
    update,
    mode,
    get distance() { return finalDistance ?? Math.max(0, Math.floor(-Math.min(...players.map(p => p.z)))); },
    get speedKmh() { return Math.round(Math.max(...players.map(p => p.speed)) * 3.6); },
    get lives() { return lives; },
    maxLives,
    // World positions above each rider's head (for name tags in Duo mode)
    tagAnchors() {
      return players.map(pl => {
        const r = pl.riders[0];
        r.model.getWorldPosition(headPos);
        headPos.y += r.model.userData.height * 0.75 + 0.35;
        return { id: pl.id, pos: headPos.clone(), visible: pl.sledGroup.visible && !pl.crashed };
      });
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
