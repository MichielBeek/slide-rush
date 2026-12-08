// The ride: an endless, winding Snowy Mountain track for one rider on a wooden sled.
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

// Each rider has their own strengths (matching the stats on the cards).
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
};

// The track winds left and right. It gets curvier the further you go.
export function trackCenter(z) {
  const d = Math.max(0, -z);
  const grow = Math.min(1, d / 700);
  return Math.sin(d / 75) * 7 * (0.35 + grow * 0.65) + Math.sin(d / 31 + 1.3) * 2.6 * grow;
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
  for (const z of [-L * 0.32, L * 0.32]) {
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
    for (const z of [-L * 0.32, 0, L * 0.32]) {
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
  const trunk = new THREE.CylinderGeometry(0.12, 0.16, 0.6, 8).translate(0, 0.3, 0);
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
  const snow = mesh(new RoundedBoxGeometry(2.2, 0.08, 0.26, 2, 0.035), toon(0xf4f9ff, { outlineColor: 0x9db4d6 }), 0, 0.44, 0);
  g.add(snow);
  return g;
}

function buildRamp() {
  // A wedge that rises toward the front (-z)
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3, 0), new THREE.Vector2(3, 0.8)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: false });
  geo.rotateY(Math.PI / 2);
  geo.translate(-1.2, 0, 1.5);
  const g = new THREE.Group();
  g.add(mesh(geo, toon(0x8fd0ff, { outlineColor: 0x2a6aa8 })));
  for (const s of [-1, 1]) { // little flags on the corners
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), toon(0xffffff), s * 1.3, 1.3, -1.5));
    const flag = mesh(new THREE.BoxGeometry(0.02, 0.22, 0.32), toon(0xff5a5a), s * 1.3, 1.68, -1.34);
    g.add(flag);
  }
  return g;
}

function buildIce() {
  const g = new THREE.Group();
  const ice = mesh(new THREE.CircleGeometry(1, 32), toon(0xa6e2ff, { opacity: 0.85, emissive: 0x1a3a50 }), 0, 0.03, 0);
  ice.rotation.x = -Math.PI / 2;
  ice.scale.set(2.2, 3.4, 1);
  ice.castShadow = false;
  g.add(ice);
  for (let i = 0; i < 4; i++) { // shiny streaks
    const s = mesh(new THREE.PlaneGeometry(0.08, 1.2), toon(0xffffff, { outline: false, emissive: 0xffffff, opacity: 0.7 }), -0.9 + i * 0.6, 0.035, -0.4 + (i % 2) * 0.8);
    s.rotation.set(-Math.PI / 2, 0, 0.5);
    s.castShadow = false;
    g.add(s);
  }
  return g;
}

function buildMarker() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), toon(0xff7a1a), 0, 0.6, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.18, 8), toon(0x222226), 0, 0.85, 0));
  return g;
}

// ---------------------------------------------------------------------
//  Put a character in a sitting pose on the sled
// ---------------------------------------------------------------------
function sit(rider) {
  const u = rider.userData;
  u.legL.rotation.x = -Math.PI / 2 + 0.08;
  u.legR.rotation.x = -Math.PI / 2 + 0.08;
  u.legL.rotation.z = 0.04;
  u.legR.rotation.z = -0.04;
  u.body.position.y = u.legRadius - u.hipY;
  u.armL.rotation.set(-0.95, 0, -0.18);
  u.armR.rotation.set(-0.95, 0, 0.18);
}

// ---------------------------------------------------------------------
//  The ride itself
// ---------------------------------------------------------------------
/**
 * @param {object} opts
 * @param {'dad'|'emmy'} opts.riderId
 * @param {(result:{distance:number}) => void} opts.onCrash  called once the crash animation is done
 * @param {(n:number|string|null) => void} opts.onCountdown  shows 3, 2, 1, "Go!" or hides it (null)
 */
export function createRide({ riderId, onCrash, onCountdown }) {
  const cfg = RIDERS[riderId];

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

  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 300);

  // Light
  scene.add(new THREE.HemisphereLight(0xe8f4ff, 0xb8c8e0, 1.3));
  const rim = new THREE.DirectionalLight(0xcfe6ff, 1.2);
  rim.position.set(-3, 4, 6);
  scene.add(rim);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  // Everything on the mountain lives in a tilted group, so "forward" is downhill.
  const world = new THREE.Group();
  world.rotation.x = SLOPE;
  scene.add(world);

  // Ground (deep snow) — moves along with the player in steps so it looks endless
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), toon(0xc4d4ea, { outline: false, map: snowTex() }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  // Groomed piste: a ribbon that follows the winding track
  const SEG = 150, STEP = 2;
  const pistePos = new Float32Array((SEG + 1) * 2 * 3);
  const pisteUv = new Float32Array((SEG + 1) * 2 * 2);
  const pisteIdx = [];
  for (let i = 0; i < SEG; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    pisteIdx.push(a, c, b, b, c, d);
  }
  const pisteGeo = new THREE.BufferGeometry();
  pisteGeo.setAttribute('position', new THREE.BufferAttribute(pistePos, 3));
  pisteGeo.setAttribute('uv', new THREE.BufferAttribute(pisteUv, 2));
  pisteGeo.setIndex(pisteIdx);
  const piste = new THREE.Mesh(pisteGeo, toon(0xe6eef9, { outline: false, map: pisteTex() }));
  piste.receiveShadow = true;
  piste.frustumCulled = false;
  world.add(piste);

  function updatePiste(pz) {
    const start = Math.ceil((pz + 30) / STEP) * STEP;
    for (let i = 0; i <= SEG; i++) {
      const z = start - i * STEP;
      const cx = trackCenter(z);
      const w = HALF_WIDTH + 0.6;
      pistePos.set([cx - w, 0.02, z, cx + w, 0.02, z], i * 6);
      pisteUv.set([0, -z / 6, 1, -z / 6], i * 4);
    }
    pisteGeo.attributes.position.needsUpdate = true;
    pisteGeo.attributes.uv.needsUpdate = true;
    pisteGeo.computeVertexNormals();
    pisteGeo.computeBoundingSphere();
  }

  // Prototypes we copy for obstacles and scenery
  const proto = {
    tree: buildTreePrototype(),
    snowman: buildSnowman(),
    rock: buildRock(),
    log: buildLog(),
    ramp: buildRamp(),
    ice: buildIce(),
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
        t.position.set(cx + s * off, 0, z + Math.random() * 2);
        t.scale.setScalar(1 + Math.random() * 1.2);
        t.rotation.y = Math.random() * Math.PI;
        world.add(t);
        decor.push(t);
      }
    }
    if (Math.round(z) % 12 === 0 || Math.random() < 0.15) {
      for (const s of [-1, 1]) {
        const m = proto.marker.clone();
        m.position.set(cx + s * (HALF_WIDTH + 0.5), 0, z);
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
    const o = { type, x, z, ...TYPES[type], mesh: proto[type].clone() };
    o.mesh.position.set(x, 0, z);
    if (type === 'tree') o.mesh.scale.setScalar(1.1 + Math.random() * 0.5);
    if (type === 'rock') o.mesh.rotation.y = Math.random() * Math.PI;
    world.add(o.mesh);
    obstacles.push(o);
  }
  function spawnRow(z) {
    const d = -z;
    const cx = trackCenter(z);
    const count = d > 400 && Math.random() < 0.45 ? 2 : 1;
    const used = [];
    for (let i = 0; i < count; i++) {
      const type = pickType(d);
      const margin = (TYPES[type].hw ?? TYPES[type].r) + 0.4;
      let x;
      for (let tries = 0; tries < 8; tries++) {
        x = cx + (Math.random() * 2 - 1) * (HALF_WIDTH - margin);
        if (used.every(u => Math.abs(u - x) > 4)) break;
      }
      used.push(x);
      spawnObstacle(z + (Math.random() - 0.5) * 2, x, type);
    }
  }

  // ---------- player ----------
  const sledGroup = new THREE.Group();
  sledGroup.rotation.order = 'YXZ';
  const sled = buildSled(cfg.sled);
  sledGroup.add(sled);
  const rider = cfg.create();
  sit(rider);
  rider.rotation.y = Math.PI; // face downhill
  rider.position.set(0, sled.userData.deckTop, cfg.seatZ);
  sledGroup.add(rider);
  world.add(sledGroup);

  const p = {
    x: trackCenter(0), z: 0, y: 0, vx: 0, vy: 0, speed: 0,
    airborne: false, crashed: false, crashTime: 0, squash: 0,
  };

  // Snow spray behind the sled
  const SPRAY = 160;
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

  function emitSpray(n, strength) {
    for (let i = 0; i < n; i++) {
      const k = sprayNext; sprayNext = (sprayNext + 1) % SPRAY;
      const side = Math.random() < 0.5 ? -1 : 1;
      sprayPos.set([p.x + side * cfg.sled.width * 0.45, 0.08, p.z + cfg.sled.length * 0.45], k * 3);
      sprayVel.set([side * (0.5 + Math.random()) * strength - p.vx * 0.3, 1 + Math.random() * 2 * strength, 1 + Math.random() * 2], k * 3);
      sprayLife[k] = 0.4 + Math.random() * 0.4;
    }
  }

  // ---------- keyboard ----------
  // In single player both key sets work: WASD + Space and the arrow keys + Numpad 0.
  const keys = new Set();
  const GAME_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Numpad0', 'ControlRight'];
  let jumpQueued = false;
  function onKeyDown(e) {
    if (e.target instanceof HTMLInputElement) return;
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!keys.has(e.code) && (e.code === 'Space' || e.code === 'Numpad0' || e.code === 'ControlRight')) jumpQueued = true;
    keys.add(e.code);
  }
  function onKeyUp(e) { keys.delete(e.code); }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  const held = (...codes) => codes.some(c => keys.has(c));

  // ---------- camera follow ----------
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let camX = p.x, shake = 0;
  function placeCamera(dt, snap = false) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 5);
    camX += (p.x - camX) * k;
    world.localToWorld(tmp.set(camX, 2.7 + p.y * 0.4, p.z + 5.8));
    if (snap) camPos.copy(tmp); else camPos.lerp(tmp, 1 - Math.exp(-dt * 10));
    world.localToWorld(camLook.set(camX * 0.5 + p.x * 0.5, 0.9 + p.y * 0.3, p.z - 9));
    camera.position.copy(camPos);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      shake = Math.max(0, shake - dt * 1.5);
    }
    camera.lookAt(camLook);
    const fov = 60 + Math.min(18, p.speed * 0.55);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * k; camera.updateProjectionMatrix(); }
    // The sun (and its shadows) follow the player
    world.localToWorld(tmp.set(p.x, 0, p.z - 6));
    sun.target.position.copy(tmp);
    sun.position.copy(tmp).add(new THREE.Vector3(8, 18, 6));
  }

  // ---------- state ----------
  let countdown = 3.6;  // "3, 2, 1, Go!"
  let lastCount = null;
  let crashReported = false;
  let time = 0;

  function crash() {
    if (p.crashed) return;
    p.crashed = true;
    p.crashTime = 0;
    shake = 0.5;
    emitSpray(60, 2.2);
  }

  // Fill the world in front of the player
  function populate() {
    while (nextDecorZ > p.z - 140) { spawnDecor(nextDecorZ); nextDecorZ -= 3.5; }
    const d = -p.z;
    const difficulty = Math.min(1, d / 2500);
    while (nextObstacleZ > p.z - 130) {
      spawnRow(nextObstacleZ);
      nextObstacleZ -= THREE.MathUtils.lerp(15, 7, difficulty) + Math.random() * 5;
    }
    // Remove things far behind us
    for (let i = decor.length - 1; i >= 0; i--) {
      if (decor[i].position.z > p.z + 25) { world.remove(decor[i]); decor.splice(i, 1); }
    }
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (obstacles[i].z > p.z + 25) { world.remove(obstacles[i].mesh); obstacles.splice(i, 1); }
    }
    ground.position.set(Math.round(p.x / 10) * 10, 0, Math.round(p.z / 10) * 10);
    updatePiste(p.z);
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
    const racing = countdown <= 0.6 && !p.crashed;

    if (racing) {
      const d = -p.z;
      const difficulty = Math.min(1, d / 2500);

      // Speed: goes up the further you get. W/↑ = faster, S/↓ = brake.
      const boost = held('KeyW', 'ArrowUp'), brake = held('KeyS', 'ArrowDown');
      const base = (11 + 17 * difficulty) * cfg.topSpeed;
      const target = Math.max(5, base + (boost ? 6 : 0) - (brake ? 8 : 0));
      p.speed += (target - p.speed) * Math.min(1, dt * (brake ? 2.5 : p.speed < 4 ? 3 : 1.1));

      // Ice makes you slide
      let onIce = false;
      for (const o of obstacles) {
        if (o.ice && !p.airborne) {
          const ex = (p.x - o.x) / o.hw, ez = (p.z - o.z) / o.hd;
          if (ex * ex + ez * ez < 1) onIce = true;
        }
      }

      // Steering: A/← left, D/→ right
      const dir = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
      const accel = cfg.steerAccel * (onIce ? 0.18 : 1) * (p.airborne ? 0.4 : 1);
      const dv = dir * cfg.steerMax - p.vx;
      p.vx += THREE.MathUtils.clamp(dv, -accel * dt, accel * dt);
      p.x += p.vx * dt;
      p.z -= p.speed * dt;

      // Jump: Space or Numpad 0 (Right Ctrl works too for laptops)
      if (jumpQueued && !p.airborne) { p.vy = cfg.jump; p.airborne = true; }
      jumpQueued = false;

      if (p.airborne) {
        p.vy -= GRAVITY * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) { p.y = 0; p.vy = 0; p.airborne = false; p.squash = 0.25; emitSpray(14, 1.2); }
      }

      // Collisions
      for (const o of obstacles) {
        const dz = o.z - p.z;
        if (Math.abs(dz) > 4) continue;
        const dx = o.x - p.x;
        if (o.ramp) {
          if (!p.airborne && Math.abs(dx) < o.hw && Math.abs(dz) < o.hd) {
            p.vy = 7 + p.speed * 0.08; p.airborne = true; p.y = 0.05;
            emitSpray(20, 1.5);
          }
        } else if (o.ice) {
          // handled above
        } else if (o.hw) { // log: a long box across the track
          if (Math.abs(dx) < o.hw + 0.3 && Math.abs(dz) < o.hd + cfg.sled.length * 0.4 && p.y < o.h) crash();
        } else if (Math.hypot(dx, dz) < o.r + 0.38 && p.y < o.h) {
          crash();
        }
      }

      // Leaving the track = crashing into the deep snow and trees
      if (Math.abs(p.x - trackCenter(p.z)) > HALF_WIDTH + 0.3) crash();

      if (!p.airborne && Math.random() < dt * 40) emitSpray(1 + Math.round(p.speed / 12), 0.6 + Math.abs(p.vx) * 0.12);
    } else if (p.crashed) {
      p.crashTime += dt;
      p.speed *= Math.exp(-dt * 3);
      p.z -= p.speed * dt;
      p.vx *= Math.exp(-dt * 3);
      p.x += p.vx * dt;
      if (p.airborne) {
        p.vy -= GRAVITY * dt; p.y += p.vy * dt;
        if (p.y <= 0) { p.y = 0; p.airborne = false; }
      }
      if (p.crashTime > 1.5 && !crashReported) {
        crashReported = true;
        onCrash?.({ distance: Math.floor(-p.z) });
      }
    }

    populate();

    // ----- sled & rider visuals -----
    sledGroup.position.set(p.x, p.y, p.z);
    const yaw = -Math.atan2(p.vx, Math.max(4, p.speed));
    sledGroup.rotation.y += (yaw - sledGroup.rotation.y) * Math.min(1, dt * 10);
    const lean = -(p.vx / cfg.steerMax) * 0.22;
    sledGroup.rotation.z += (lean - sledGroup.rotation.z) * Math.min(1, dt * 8);
    sledGroup.rotation.x = p.airborne ? THREE.MathUtils.clamp(p.vy * 0.03, -0.25, 0.25) : 0;
    p.squash = Math.max(0, p.squash - dt);
    sledGroup.scale.set(1 + p.squash * 0.3, 1 - p.squash * 0.5, 1);

    const u = rider.userData;
    if (!p.crashed) {
      u.head.rotation.y = -(p.vx / cfg.steerMax) * 0.35;
      u.body.rotation.z = (p.vx / cfg.steerMax) * 0.18; // lean into the turn
      // Arms up when flying!
      const armX = p.airborne ? -2.6 : -0.95;
      u.armL.rotation.x += (armX - u.armL.rotation.x) * Math.min(1, dt * 8);
      u.armR.rotation.x += (armX - u.armR.rotation.x) * Math.min(1, dt * 8);
    } else {
      // Tumble off the sled
      const t = Math.min(1, p.crashTime / 0.7);
      rider.position.y = sled.userData.deckTop + Math.sin(t * Math.PI) * 0.9;
      rider.position.z = cfg.seatZ - t * 2.2;
      rider.rotation.x = -t * Math.PI * 1.6;
      u.armL.rotation.x = -2.8; u.armR.rotation.x = -2.8;
      u.legL.rotation.x = -1.2; u.legR.rotation.x = -1.9;
    }
    // Blinking
    const blink = (time % 3.7) < 0.12 ? 0.1 : 1;
    u.eyes.forEach(e => { e.scale.y = blink; });
    // Ponytail flies behind in the wind
    if (u.ponySegments) {
      const wind = Math.min(1, p.speed / 25);
      u.ponySegments.forEach((seg, i) => {
        seg.rotation.z = Math.sin(time * (6 + i) - i * 0.7) * (0.08 + i * 0.05) * (0.4 + wind);
      });
      u.ponySegments[0].rotation.x = 0.9 + wind * 0.6;
    }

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

  populate();
  placeCamera(0, true);

  return {
    scene,
    camera,
    update,
    get distance() { return Math.max(0, Math.floor(-p.z)); },
    get speedKmh() { return Math.round(p.speed * 3.6); },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
