// The ride: an endless, winding, hilly track in one of the worlds.
// Modes: 'solo' (one rider), 'duo' (two sleds, one camera), 'together' (one big sled).
import * as THREE from 'three';
import { createDad, createEmmy } from './characters.js';
import { toon } from './toon.js';
import { buildClouds, buildDistanceSign, buildGift, buildHeart } from './props.js';
import { createIntro } from './intro.js';
import { buildArch } from './arches.js';
import { worldById, skyTexture, makeMover } from './worlds.js';
import { sledById } from './sleds.js';
import { buildCrack, buildWarningFlag } from './cracks.js';
import { enhanceSurface, surfaceTime } from './surface.js';
import { detailKit } from './details.js';
import { buildValley } from './valley.js';

// ---------------------------------------------------------------------
//  Tuning: change these numbers to make the game easier or harder
// ---------------------------------------------------------------------
const SLOPE = -0.42;         // how steep the mountain is (radians): -0.42 is a 45% slope
const VALLEY_DEPTH = 120;    // how far below you the valley in the distance lies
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

// Sled sizes for each setup (the menu uses these for its 3D preview)
export const SLED_SIZES = { dad: RIDERS.dad.sled, emmy: RIDERS.emmy.sled, together: RIDERS.together.sled };

// Which keys control which sled in each mode
const KEYS = {
  solo: { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], fast: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], jump: ['Space', 'Numpad0', 'ControlRight'] },
  p1: { left: ['KeyA'], right: ['KeyD'], fast: ['KeyW'], brake: ['KeyS'], jump: ['Space'] },
  p2: { left: ['ArrowLeft'], right: ['ArrowRight'], fast: ['ArrowUp'], brake: ['ArrowDown'], jump: ['Numpad0', 'ControlRight'] },
};
// Together: the one in front sets the speed and leans (which steers a little);
// the one in the back does the real steering. Both can jump.
const togetherKeys = front => {
  const f = front === 'dad' ? KEYS.p1 : KEYS.p2, b = front === 'dad' ? KEYS.p2 : KEYS.p1;
  return { left: b.left, right: b.right, fast: f.fast, brake: f.brake, jump: [...f.jump, ...b.jump], leanLeft: f.left, leanRight: f.right };
};
const LEAN_STEER = 0.175; // how much leaning steers, compared to real steering
const ALL_GAME_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Numpad0', 'ControlRight'];

// The track winds left and right. It gets curvier the further you go.
export function trackCenter(z) {
  const d = Math.max(0, -z);
  const grow = Math.min(1, d / 700);
  return Math.sin(d / 75) * 7 * (0.35 + grow * 0.65) + Math.sin(d / 31 + 1.3) * 2.6 * grow;
}

// Height of the snow: small rolling hills on the track, banks and bigger hills beside it.
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// ---------- bumps, drops and crests in the track itself ----------
// Every 76 m of track has 44 m of something bumpy and then 32 m of calmer track
// (that is where the cracks go, so you always get a fair run-up).
const PERIOD = 76, BUMPY = 44, FIRST = 62;
const FEATURES = ['rollers', 'drop', 'moguls', 'crest', 'halfpipe', 'steps', 'twist'];
let terrainSeed = 0;                              // different every ride
const hash = k => { const v = Math.sin(k * 127.1 + terrainSeed * 3.7) * 43758.5453; return v - Math.floor(v); };
function trackFeature(d, v, u) {                  // v = meters right of the middle, u = |v|
  if (d < FIRST) return 0;
  const k = Math.floor((d - FIRST) / PERIOD), t = d - FIRST - k * PERIOD;
  if (t > BUMPY) return 0;
  const kind = FEATURES[Math.floor(hash(k) * FEATURES.length)];
  const grow = 0.75 + 0.25 * Math.min(1, d / 600);
  const env = smooth(0, 8, t) * smooth(BUMPY, BUMPY - 8, t); // fades in and out
  const side = hash(k + 0.5) < 0.5 ? -1 : 1;
  let h = 0;
  switch (kind) {
    case 'rollers': h = env * 1.15 * (0.5 - 0.5 * Math.cos(t / 11 * Math.PI * 2)); break;             // a row of waves
    case 'drop': h = 2.8 * smooth(2, 28, t) * smooth(38, 29.5, t); break;                             // up to an edge, and down you go
    case 'crest': h = 3.3 * Math.sin(Math.PI * t / BUMPY) ** 2; break;                                // one big hilltop
    case 'moguls': h = env * 0.9 * (0.5 + 0.5 * Math.sin(t * 0.8) * Math.sin(v * 1.05 + t * 0.12)); break; // lots of little hills
    case 'halfpipe': h = env * 1.9 * Math.min(1.3, (u / HALF_WIDTH) ** 2) - env * 0.3; break;         // a gully with high sides
    case 'steps': h = 1.15 * (smooth(3, 13, t) * smooth(18, 14, t) + smooth(18, 28, t) * smooth(33, 29, t) + smooth(33, 39, t) * smooth(BUMPY, 40, t)); break; // jump, jump, jump
    case 'twist': h = env * side * v * 0.17 * Math.sin(t / BUMPY * Math.PI * 2); break;               // tilts left, then right
  }
  return h * grow * (1 - 0.75 * smooth(HALF_WIDTH + 1, HALF_WIDTH + 9, u));
}
/** Meters into the calm stretch at distance d (below 0: still in the bumpy part) */
const calmAt = d => ((((d - FIRST) % PERIOD) + PERIOD) % PERIOD) - BUMPY;

let TERRAIN = { hill: 1.25, bump: 0.42, hump: 1.1, bank: 1 }; // set by each world
export function groundHeight(x, z) {
  const d = Math.max(0, -z);
  const u = Math.abs(x - trackCenter(z));
  const T = TERRAIN;
  let h = T.hill * Math.sin(d / 11 + Math.sin(x * 0.07)) * Math.sin(d / 27 + 0.6)  // rolling hills
        + T.bump * Math.sin(d / 5.7 + x * 0.15)                                    // small bumps
        + T.hump * Math.sin(d / 47 + 0.4) * Math.sin(x / 13 + d / 90);             // big, slow humps
  h = h * 1.25 * smooth(15, 70, d); // the start area is flat
  h += trackFeature(d, x - trackCenter(z), u);
  const bank = smooth(HALF_WIDTH - 0.5, HALF_WIDTH + 10, u);
  h += bank * T.bank * (1.7 + 1.5 * Math.sin(x / 9 + d / 14) + 1.1 * Math.sin(d / 33 - x / 21));
  // You ride down a ridge: beyond the banks the mountain falls away on both sides
  h -= 34 * smooth(15, 85, u);
  return h;
}

// The game keeps speeding up the further you get (it never stops, it just slows its growth).
export function cruiseSpeed(d) {
  return 11.5 + 21 * (1 - Math.exp(-d / 1600)) + d / 450;
}
// A new "level" every 200 m: shown in the interface
export const LEVEL_EVERY = 200;
export const levelAt = d => 1 + Math.floor(Math.max(0, d) / LEVEL_EVERY);

// Checkpoints: an arch every 250 m. Reach the next one before the clock runs out!
export const CHECKPOINT_EVERY = 250;
export const nextMilestone = d => Math.max(0, Math.floor(d / CHECKPOINT_EVERY) + 1) * CHECKPOINT_EVERY;
export const previousMilestone = d => Math.max(0, Math.floor(d / CHECKPOINT_EVERY)) * CHECKPOINT_EVERY;
const isMilestone = m => m % CHECKPOINT_EVERY === 0;

// ---------------------------------------------------------------------
//  Textures drawn in code
// ---------------------------------------------------------------------
// A soft round dot, for snowflakes and snow spray
const dotTex = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// Free the memory of one-off objects (signs, arches and ice are built new each time;
// everything else is a copy that shares its shapes with a prototype)
function disposeOwn(obj) {
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    if (o.material.userData.own) { o.material.map?.dispose(); o.material.dispose(); }
  });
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
 * @param {'dad'|'emmy'} opts.front                   who sits in front in Together mode
 * @param {(result) => void} opts.onGameOver           called once the last crash animation is done
 * @param {(n:number|string|null) => void} opts.onCountdown  shows 3, 2, 1, "Go!" or hides it (null)
 */
export function createRide({
  mode = 'solo', riderId = 'dad', worldId = 'snow', sleds = {}, names = {}, colors = {}, front = 'emmy',
  onGameOver, onCountdown, onEvent, onIntro, introAct,
}) {
  const W = worldById(worldId);
  TERRAIN = W.terrain;
  terrainSeed = Math.random() * 100;
  const G = GRAVITY * (W.gravity ?? 1); // the Moon has low gravity
  const scene = new THREE.Scene();
  scene.background = skyTexture(W);
  scene.fog = new THREE.Fog(W.fog, 55, 175);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1000);

  // Light
  scene.add(new THREE.HemisphereLight(W.hemi[0], W.hemi[1], 1.3));
  const rim = new THREE.DirectionalLight(0xcfe6ff, 1.2);
  rim.position.set(-3, 4, 6);
  scene.add(rim);
  const sun = new THREE.DirectionalLight(W.sun, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  const mountains = W.horizon();
  mountains.scale.set(1.9, 0.95, 1.9); // far away, on the other side of the valley
  const sky = new THREE.Group(); // the sun and the Earth: scaled evenly, so they stay round
  sky.scale.setScalar(1.9);
  for (const o of [...mountains.children]) if (o.isMesh && o.position.y > 80) { o.position.y *= 0.75; sky.add(o); }
  scene.add(sky);
  scene.add(mountains);
  const valley = buildValley(W);
  scene.add(valley);
  const clouds = buildClouds(W.clouds, W.cloudColor);
  scene.add(clouds);

  // Everything on the mountain lives in a tilted group, so "forward" is downhill.
  const world = new THREE.Group();
  world.rotation.x = SLOPE;
  scene.add(world);

  // ---------- ground with hills (moves along with the riders in steps) ----------
  const GROUND = 240, GSEG = 120;
  const groundGeo = new THREE.PlaneGeometry(GROUND, GROUND, GSEG, GSEG);
  // Vertex colors shade the snow: dips are a little bluer, hilltops whiter (gives depth)
  groundGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(groundGeo.attributes.position.count * 3), 3));
  const groundMat = toon(0xffffff, { outline: false, map: W.ground.texture() }).clone();
  groundMat.vertexColors = true;
  enhanceSurface(groundMat, W.id); // extra detail: soft patches, fine grains, glints
  const ground = new THREE.Mesh(groundGeo, groundMat);
  const lowSnow = new THREE.Color(W.ground.low), highSnow = new THREE.Color(W.ground.high), tmpColor = new THREE.Color();
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);
  let groundKey = '';
  function updateGround(cx, cz) {
    const gx = Math.round(cx / 10) * 10, gz = Math.round(cz / 10) * 10 - 65; // mostly in front of the riders
    const key = gx + ',' + gz;
    if (key === groundKey) return;
    groundKey = key;
    ground.position.set(gx, 0, gz);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // plane is rotated: its local y points along -z of the world
      const h = groundHeight(gx + pos.getX(i), gz - pos.getY(i));
      // (a bit lower right under the track, so it never pokes through it)
      const px = gx + pos.getX(i), pz = gz - pos.getY(i);
      pos.setZ(i, h - 0.03 - 0.4 * smooth(HALF_WIDTH + 0.2, HALF_WIDTH - 2, Math.abs(px - trackCenter(pz))));
      tmpColor.lerpColors(lowSnow, highSnow, Math.min(1, Math.max(0, (h + 1.2) / 5)));
      groundGeo.attributes.color.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
    }
    pos.needsUpdate = true;
    groundGeo.attributes.color.needsUpdate = true;
    groundGeo.computeVertexNormals();
    groundGeo.computeBoundingSphere();
  }

  // ---------- groomed piste: a ribbon that follows the winding, bumpy track ----------
  const SEG = 205, STEP = 1, ACROSS = 13;
  const pistePos = new Float32Array((SEG + 1) * ACROSS * 3);
  const pisteUv = new Float32Array((SEG + 1) * ACROSS * 2);
  const pisteIdx = [];
  for (let i = 0; i < SEG; i++) {
    for (let j = 0; j < ACROSS - 1; j++) {
      const a = i * ACROSS + j, b = a + 1, c = a + ACROSS, d = c + 1;
      pisteIdx.push(a, b, c, b, d, c); // counter-clockwise seen from above, so the track faces up
    }
  }
  const pisteGeo = new THREE.BufferGeometry();
  pisteGeo.setAttribute('position', new THREE.BufferAttribute(pistePos, 3));
  pisteGeo.setAttribute('uv', new THREE.BufferAttribute(pisteUv, 2));
  const pisteCol = new Float32Array((SEG + 1) * ACROSS * 3).fill(1); // light and shade on the bumps
  pisteGeo.setAttribute('color', new THREE.BufferAttribute(pisteCol, 3));
  pisteGeo.setIndex(pisteIdx);
  const pisteMat = toon(W.piste.color, { outline: false, map: W.piste.texture() }).clone();
  pisteMat.vertexColors = true;
  // hollows take on a deeper shade of the ground's own color
  const shadeTint = new THREE.Color(W.ground.low);
  shadeTint.multiplyScalar(0.62 / Math.max(shadeTint.r, shadeTint.g, shadeTint.b));
  const piste = new THREE.Mesh(pisteGeo, enhanceSurface(pisteMat, W.id, { track: true }));
  piste.receiveShadow = true;
  piste.frustumCulled = false;
  world.add(piste);

  function updatePiste(frontZ, backZ) {
    const start = Math.ceil((backZ + 16) / STEP) * STEP;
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
    // slopes facing you catch the light, slopes facing away (and hollows) fall in the shade
    const at = (i, j) => pistePos[(Math.min(SEG, Math.max(0, i)) * ACROSS + Math.min(ACROSS - 1, Math.max(0, j))) * 3 + 1];
    for (let i = 0; i <= SEG; i++) for (let j = 0; j < ACROSS; j++) {
      const along = (at(i + 1, j) - at(i - 1, j)) / 2, over = (at(i, j + 1) - at(i, j - 1)) / 2.4;
      const dip = (at(i + 3, j) + at(i - 3, j)) / 2 - at(i, j);
      const k = Math.min(1, Math.max(0, 0.12 - along * 1.5 - over * 0.8 + dip * 0.5));
      const q = (i * ACROSS + j) * 3;
      pisteCol[q] = 1 + (shadeTint.r - 1) * k; pisteCol[q + 1] = 1 + (shadeTint.g - 1) * k; pisteCol[q + 2] = 1 + (shadeTint.b - 1) * k;
    }
    pisteGeo.attributes.color.needsUpdate = true;
    pisteGeo.attributes.position.needsUpdate = true;
    pisteGeo.attributes.uv.needsUpdate = true;
    pisteGeo.computeVertexNormals();
  }

  // Which way the track points at z (so signs and arches stand straight across it)
  const trackYaw = z => -Math.atan(trackCenter(z - 1) - trackCenter(z));

  // ---------- scenery beside the track ----------
  const decor = [];
  let nextDecorZ = 20;
  const fenceRun = { '-1': 0, '1': 0 }; // how many fence pieces are still to come on each side
  const details = detailKit(W.id);       // pebbles, twigs, gumdrops... beside the track
  // Things stand straight up, like real trees on a real mountain: you see them leaning
  // against the slope, which shows how steep it is. (stand: 1 = upright, 0 = flat on the slope)
  function addDecor(obj, x, z, sink = 0, stand = 1) {
    obj.userData.frozen = false; // (copies inherit this note from their original)
    obj.rotation.x = -SLOPE * stand;
    obj.position.set(x, groundHeight(x, z) - sink, z);
    world.add(obj);
    decor.push(obj);
    return obj;
  }
  function spawnDecor(z) {
    const cx = trackCenter(z);
    const yaw = trackYaw(z);
    for (const s of [-1, 1]) {
      // trees: one or two rows, all kinds mixed
      // (now and then an open stretch, where you look out over the valley)
      const open = Math.sin(z / 23 + s * 1.7) + Math.sin(z / 9.7) * 0.4 > 0.35;
      const rows = open ? (Math.random() < 0.15 ? 1 : 0) : Math.random() < 0.6 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        const off = HALF_WIDTH + 2.4 + r * rand(3, 9) + rand(0, 1.5);
        const t = addDecor(W.tree(), cx + s * off, z + rand(0, 2));
        t.scale.setScalar(rand(1, 2.2));
        t.rotation.y = Math.random() * Math.PI;
      }
      // a wooden fence along the edge, for a few pieces in a row
      if (fenceRun[s] === 0 && Math.random() < 0.035) fenceRun[s] = 3 + Math.floor(Math.random() * 4);
      if (fenceRun[s] > 0) {
        fenceRun[s]--;
        const f = addDecor(W.sideFence(), cx + s * (HALF_WIDTH + 1.3), z, 0.05, 0);
        f.rotation.y = Math.PI / 2 + yaw;
      } else if (Math.random() < 0.3) {
        // soft snow mounds
        const m = addDecor(W.mound(), cx + s * (HALF_WIDTH + rand(1.6, 4)), z + rand(0, 3), 0, 0);
        m.scale.set(rand(0.7, 1.4), rand(0.6, 1.3), rand(0.7, 1.4));
      }
      // now and then a cosy cabin a bit further away, facing the track
      if (Math.random() < 0.022) {
        const c = addDecor(W.house(), cx + s * (HALF_WIDTH + rand(12, 17)), z, 1.0, 0.8);
        c.rotation.y = -s * Math.PI / 2 + rand(-0.3, 0.3);
      }
      // and a penguin watching you go by
      if (Math.random() < 0.025) {
        const p = addDecor(W.watcher(), cx + s * (HALF_WIDTH + rand(1.8, 3.5)), z);
        p.rotation.y = -s * Math.PI / 2 + rand(-0.5, 0.5);
      }
    }
    // little details on the banks (never on the track itself, so they can't be mistaken for obstacles)
    for (const s of [-1, 1]) {
      if (Math.random() < 0.75) addDecor(details.make(), cx + s * (HALF_WIDTH + rand(1.4, 7)), z + rand(0, 3), 0.02, 0);
    }
    if (Math.round(z) % 12 === 0 || Math.random() < 0.15) {
      for (const s of [-1, 1]) addDecor(W.marker(), cx + s * (HALF_WIDTH + 0.5), z);
    }
  }

  // ---------- distance signs (every 50 m) and checkpoint arches ----------
  let nextSignM = 50;
  function spawnSign(m) {
    const z = -m, cx = trackCenter(z), yaw = trackYaw(z);
    if (isMilestone(m)) {
      const arch = buildArch(W.id, m, HALF_WIDTH * 2 + 2.6);
      arch.userData.own = true;
      arch.rotation.y = yaw;
      addDecor(arch, cx, z, 0.1);
    } else {
      const sign = buildDistanceSign(m);
      sign.userData.own = true;
      sign.rotation.y = yaw;
      addDecor(sign, cx + HALF_WIDTH + 1.1, z);
    }
  }

  // ---------- obstacles ----------
  // Every world has the same obstacle *roles*; the world decides what they look like.
  // r = round (radius), hw/hd = box (half width / half depth), h = how high (99: can't jump over)
  const obstacles = [];
  let nextObstacleZ = -START_CLEAR;
  const WIDE = new Set(['log', 'fence', 'big', 'mover']); // at most one of these per row
  function pickType(d) {
    const weights = [
      ['tree', 0.2], ['statue', 0.2], ['rock', 0.18],
      ['kicker', d > 40 ? 0.07 : 0], ['ramp', 0.08],
      ['patch', d > 100 ? 0.1 : 0], ['crates', d > 120 ? 0.1 : 0], ['log', d > 150 ? 0.1 : 0],
      ['mover', d > 300 ? 0.3 : d > 70 ? 0.22 : 0], ['big', d > 300 ? 0.06 : 0], ['fence', d > 400 ? 0.08 : 0],
    ];
    const total = weights.reduce((a, [, w]) => a + w, 0);
    let r = Math.random() * total;
    for (const [type, w] of weights) { if ((r -= w) < 0) return type; }
    return 'rock';
  }
  // Make one obstacle: its model plus its collision shape
  function makeObstacle(type, d, x, z) {
    const O = W.obstacles;
    switch (type) {
      case 'log': return O.log(d > 600 && Math.random() < 0.35);       // a stack: needs a big jump
      case 'crates': {
        const o = O.crates(d > 500 && Math.random() < 0.3);              // two high: go around
        o.mesh.rotation.y = rand(-0.3, 0.3);
        return o;
      }
      case 'mover': {
        const o = { ...makeMover(W), mover: true, phase: Math.random() * 6 };
        const r = Math.random();
        if (r < 0.4) Object.assign(o, { amp: rand(1.2, 2.2), freq: rand(0.8, 1.4) });                      // side to side
        else if (r < 0.75) Object.assign(o, { amp: rand(2.8, 4), freq: rand(0.6, 1) });                    // far from side to side
        else Object.assign(o, { amp: rand(1.4, 2), freq: rand(1, 1.5), ampZ: rand(1.5, 2.5) });            // in circles
        return o;
      }
      case 'kicker': return { ...O.kicker(), launch: speed => 4.5 + speed * 0.05 };
      case 'ramp': return { ...O.ramp(), launch: speed => 7 + speed * 0.08 };
      case 'patch': { const o = O.patch(x, z, groundHeight); o.mesh.userData.own = true; return { ...o, patch: true }; }
      case 'rock': { const o = O.rock(); o.mesh.rotation.y = Math.random() * Math.PI; return o; }
      default: return O[type]();
    }
  }
  const STAND = { tree: 1, statue: 0.7, big: 0.35, mover: 0.7 }; // how upright things stand on the slope
  const halfSize = o => (o.hw ?? o.r) + (o.amp || 0);

  // Difficulty grows very slowly: rows come closer together, and later
  // rows hold 2 and then 3 obstacles. There is always a way through.
  const rowGap = d => Math.max(4.2, 15.5 / (1 + d / 1100)) + Math.random() * Math.max(1.5, 5 - d / 600);
  function rowCount(d) {
    const p3 = Math.min(0.3, Math.max(0, (d - 1500) / 4000));
    const p2 = Math.min(0.55, Math.max(0, (d - 250) / 1800));
    const r = Math.random();
    return r < p3 ? 3 : r < p3 + p2 ? 2 : 1;
  }
  // How high things really are, so you can land on top of them (trees stay too tall for that)
  const box = new THREE.Box3();
  function setHeight(o, type) {
    if (type === 'tree' || o.patch || o.launch || !(o.h > 90)) return;
    o.h = Math.min(2.4, box.setFromObject(o.mesh).max.y * 0.85);
  }
  function spawnRow(z) {
    const d = -z;
    // keep the checkpoint arches clear
    if (Math.abs(d - previousMilestone(d + 6)) < 6) return;
    const cx = trackCenter(z);
    // sometimes something runs or rolls right across the track as you get close
    if (d > 130 && Math.random() < 0.14) { spawnCrosser(z); return; }
    const count = rowCount(d);
    const used = [];
    let hasWide = false;
    for (let i = 0; i < count; i++) {
      let type = pickType(d);
      if (WIDE.has(type) && (hasWide || count > 2)) type = 'rock';
      if (WIDE.has(type)) hasWide = true;
      // size first (the patch needs its position to be built, so it uses a known size)
      const half = type === 'patch' ? 2.2 : null;
      let x, ok = false, o = type === 'patch' ? null : makeObstacle(type, d);
      const h = half ?? halfSize(o);
      for (let tries = 0; tries < 12 && !ok; tries++) {
        x = cx + (Math.random() * 2 - 1) * (HALF_WIDTH - h - 0.4);
        ok = used.every(u => Math.abs(u.x - x) > Math.max(3.8, u.half + h + 1.9));
      }
      if (!ok) continue;
      used.push({ x, half: h });
      const oz = z + (Math.random() - 0.5) * 2;
      if (type === 'patch') o = makeObstacle(type, d, x, oz);
      setHeight(o, type);
      Object.assign(o, { type, x, z: oz, x0: x, z0: oz });
      o.mesh.position.set(x, groundHeight(x, oz), oz);
      const pitch = Math.atan((groundHeight(x, oz + 0.7) - groundHeight(x, oz - 0.7)) / -1.4);
      if (!STAND[type] && type !== 'patch') o.mesh.rotation.x = pitch; // lies flat on the bumps
      if (STAND[type]) { o.mesh.rotation.x = -SLOPE * STAND[type]; o.mesh.position.y -= STAND[type] * 0.12; }
      world.add(o.mesh);
      obstacles.push(o);
    }
  }

  // Waits on the bank, then crosses the whole track
  const BANK = HALF_WIDTH + 1.5;
  function spawnCrosser(z) {
    const o = { ...makeMover(W), mover: true, crosser: true, type: 'mover', phase: Math.random() * 6, lead: rand(1.5, 2.8) };
    setHeight(o, 'mover');
    o.side = Math.random() < 0.5 ? -1 : 1;
    o.off = -o.side * BANK;
    o.x = o.x0 = trackCenter(z) + o.off; o.z = o.z0 = z;
    o.mesh.rotation.x = -SLOPE * STAND.mover;
    o.mesh.position.set(o.x, groundHeight(o.x, z), z);
    world.add(o.mesh);
    obstacles.push(o);
  }

  // ---------- cracks to jump over ----------
  // They always fit the slowest jump of this ride (with room to spare), come with
  // warning flags, and keep a clear stretch of track before and after them.
  const cracks = [];
  let nextCrackD = 115;      // the first crack shows up around here
  let crackRef = 0;
  let crackSeen = false;     // first crack of the ride: show a tip
  function jumpReach(d) {    // how far the weakest rider flies with one jump at cruise speed
    let reach = Infinity;
    for (const pl of players) {
      const air = 2 * pl.cfg.jump * pl.mods.jump / G;
      reach = Math.min(reach, air * cruiseSpeed(d) * pl.cfg.topSpeed * pl.mods.speed);
    }
    return reach;
  }
  function addCrack(zc, g, spansU, bridgesU = []) {
    const cx = trackCenter(zc);
    crackRef = crackRef % 250 + 1;
    const c = buildCrack({
      zc, g, ref: crackRef, ground: groundHeight, worldId: W.id,
      spans: spansU.map(s => ({ x0: cx + s[0], x1: cx + s[1], tipL: !!s[2], tipR: !!s[3] })),
      bridges: bridgesU.map(b => ({ x: cx + b.u, w: b.w })),
    });
    world.add(c.group);
    Object.assign(c, { zc, g, cleared: new Set(), jumped: new Set() });
    cracks.push(c);
    return c;
  }
  function addFlags(z) {
    const cx = trackCenter(z), yaw = trackYaw(z);
    for (const s of [-1, 1]) {
      const f = buildWarningFlag();
      f.rotation.y = yaw + (s < 0 ? Math.PI : 0);
      addDecor(f, cx + s * (HALF_WIDTH + 0.45), z);
    }
  }
  // Picks a kind of crack (more kinds the further you get) and returns how much track it uses
  function spawnCracks(z) {
    const d = -z;
    const reach = jumpReach(d);
    const E = HALF_WIDTH + 1.4;                 // full width: a bit into the banks
    const gap = (lo, hi) => Math.min(rand(lo, hi) + d / 2500, 0.42 * reach, 4.2) / 2; // half gap
    const kinds = ['full', 'full', 'side'];
    if (d > 280) kinds.push('middle', 'bridge');
    if (d > 480) kinds.push('zigzag');
    if (d > 600) kinds.push('double');
    if (d > 800) kinds.push('wide', 'double');
    const kind = crackSeen ? pick(kinds) : 'full';
    crackSeen = true;
    let len;
    if (kind === 'full' || kind === 'wide') {
      const g = kind === 'wide' ? Math.min(0.5 * reach, 4.8) / 2 : gap(1.5, 2.4);
      addCrack(z - g, g, [[-E, E]]);
      len = 2 * g;
    } else if (kind === 'side') {             // a big part of the width, from one side: jump or steer around
      const s = Math.random() < 0.5 ? -1 : 1, L = rand(0.62, 0.78) * 2 * HALF_WIDTH;
      const g = gap(1.6, 2.6);
      addCrack(z - g, g, [s < 0 ? [-E, -HALF_WIDTH + L, 0, 1] : [HALF_WIDTH - L, E, 1, 0]]);
      len = 2 * g;
    } else if (kind === 'middle') {           // in the middle, with a lane on both sides
      const a = rand(3.4, 4.2), off = rand(-0.6, 0.6), g = gap(1.6, 2.6);
      addCrack(z - g, g, [[off - a, off + a, 1, 1]]);
      len = 2 * g;
    } else if (kind === 'bridge') {           // full width, but with a narrow wooden bridge
      const u = rand(-3.6, 3.6), w = 1.9, g = gap(1.8, 2.8);
      addCrack(z - g, g, [[-E, u - w / 2], [u + w / 2, E]], [{ u, w }]);
      len = 2 * g;
    } else if (kind === 'double') {           // two close together: one long jump or two hops
      const g1 = gap(1.3, 1.8), g2 = gap(1.3, 1.8);
      const strip = Math.max(2.4, Math.min(rand(3, 4.6), 0.6 * reach - 2 * (g1 + g2))); // short enough for one jump
      addCrack(z - g1, g1, [[-E, E]]);
      addCrack(z - 2 * g1 - strip - g2, g2, [[-E, E]]);
      len = 2 * g1 + strip + 2 * g2;
    } else {                                  // zigzag: one from the left, then one from the right
      const s = Math.random() < 0.5 ? -1 : 1, L = rand(0.6, 0.72) * 2 * HALF_WIDTH;
      // far enough apart that a jump over the first one lands before the second one
      const g1 = gap(1.5, 2.2), g2 = gap(1.5, 2.2), between = Math.max(rand(9, 13), reach * 0.9 + 3);
      const span = side => side < 0 ? [-E, -HALF_WIDTH + L, 0, 1] : [HALF_WIDTH - L, E, 1, 0];
      addCrack(z - g1, g1, [span(s)]);
      addCrack(z - 2 * g1 - between - g2, g2, [span(-s)]);
      len = 2 * g1 + between + 2 * g2;
    }
    addFlags(z + 5);
    return len;
  }
  // Is (x, z) above the open part of a crack? (a small margin at the edges is forgiven)
  function crackAt(x, z) {
    for (const c of cracks) {
      if (z > c.near || z < c.far) continue;
      for (const sp of c.spans) {
        if (x < sp.x0 + 0.15 || x > sp.x1 - 0.15) continue;
        const f = Math.min(sp.cols.length - 2, Math.floor((x - sp.x0) / sp.step));
        const a = sp.cols[f], b = sp.cols[f + 1], k = (x - a.x) / (b.x - a.x);
        const zn = a.zn + (b.zn - a.zn) * k, zf = a.zf + (b.zf - a.zf) * k;
        if (zn - zf > 0.75 && z < zn - 0.32 && z > zf + 0.32) return { crack: c, farZ: zf };
      }
    }
    return null;
  }

  // ---------- gifts to collect ----------
  const gifts = [];
  const popping = [];
  let nextGiftZ = -30;
  let giftCount = 0;
  // Gifts come one or two at a time. The lanes are dealt like cards, so they end up evenly spread over the track.
  const GIFT_LANES = [-0.9, -0.45, 0, 0.45, 0.9];
  let laneDeck = [];
  function spawnGifts(z) {
    if (!laneDeck.length) laneDeck = GIFT_LANES.slice().sort(() => Math.random() - 0.5);
    const first = laneDeck.pop(), n = Math.random() < 0.5 ? 1 : 2;
    const lanes = [first, ...GIFT_LANES.filter(l => l !== first)]; // if an obstacle is in the way: the next lane
    for (let i = 0; i < n; i++) {
      const gz = z - i * 2.3;
      for (const lane of lanes) {
        const gx = trackCenter(gz) + lane * (HALF_WIDTH - 1.4);
        if (obstacles.some(o => Math.abs(o.z - gz) < 2 && Math.abs(o.x - gx) < halfSize(o) + 0.9)) continue;
        const g = buildGift();
        const overCrack = cracks.some(c => gz < c.near + 1 && gz > c.far - 1);
        g.position.set(gx, groundHeight(gx, gz) + (overCrack ? 1.5 : 0.6), gz);
        g.userData.phase = Math.random() * 6;
        world.add(g);
        gifts.push(g);
        break;
      }
    }
  }
  // Hearts: an extra life in Duo, now and then
  let nextHeartD = rand(65, 110);
  function spawnHeart(d) {
    const z = -d;
    if (cracks.some(c => z < c.near + 5 && z > c.far - 5)) return false;
    for (let tries = 0; tries < 12; tries++) {
      const x = trackCenter(z) + rand(-1, 1) * (HALF_WIDTH - 1.4);
      if (obstacles.some(o => Math.abs(o.z - z) < 5 && (o.crosser || Math.abs(o.x - x) < halfSize(o) + 1.4))) continue;
      if (gifts.some(g => Math.hypot(g.position.x - x, g.position.z - z) < 1.6)) continue;
      const h = buildHeart();
      h.position.set(x, groundHeight(x, z) + 0.75, z);
      h.userData.phase = Math.random() * 6;
      world.add(h);
      gifts.push(h); // floats, sparkles and gets picked up just like a gift
      return true;
    }
    return false;
  }
  function collectGift(i, pl) {
    const g = gifts[i];
    gifts.splice(i, 1);
    g.userData.pop = 0;
    popping.push(g);
    if (g.userData.kind === 'heart') {
      if (isOver()) return; // too late!
      lives++;
      onEvent?.('heart', { by: pl.id, lives });
      return;
    }
    giftCount++;
    onEvent?.('gift', { count: giftCount, by: pl.id });
  }
  function updateGifts(dt) {
    for (let i = gifts.length - 1; i >= 0; i--) {
      const g = gifts[i];
      const bob = Math.sin(time * 3 + g.userData.phase) * 0.12;
      const sp = g.getObjectByName('spin');
      sp.rotation.y += dt * 2.4;
      sp.position.y = bob;
      g.getObjectByName('bubble').position.y = bob;
      const tw = g.getObjectByName('twinkle');
      const blink = Math.max(0, Math.sin(time * 4 + g.userData.phase * 2));
      tw.scale.set(0.5 * blink + 0.05, 1.4 * blink + 0.05, 0.5 * blink + 0.05);
      tw.rotation.y = time * 3;
      tw.position.y = 0.28 + bob;
      for (const pl of players) {
        if (pl.crashed) continue;
        const dx = g.position.x - pl.x, dz = g.position.z - pl.z;
        const dist = Math.hypot(dx, dz);
        // the hamster pulls in gifts that are close by
        if (pl.ability === 'magnet' && dist < 3.5 && dz < 2) {
          const k = Math.min(1, dt * (6 - dist / 2));
          g.position.x -= dx * k; g.position.z -= dz * k;
          g.position.y += (pl.alt + 0.6 - g.position.y) * k;
        }
        if (dist < 1.05 && pl.y < 1.6) { collectGift(i, pl); break; }
      }
    }
    for (let i = popping.length - 1; i >= 0; i--) {
      const g = popping[i];
      g.userData.pop += dt;
      const t = g.userData.pop / 0.3;
      g.scale.setScalar(1 + t * 0.8);
      g.position.y += dt * 3;
      if (t >= 1) { world.remove(g); popping.splice(i, 1); }
      else g.traverse(m => { if (m.isMesh) m.visible = t < 0.85 || Math.floor(time * 40) % 2 === 0; });
    }
  }

  // ---------- snow spray behind the sleds ----------
  const SPRAY = 240;
  const sprayPos = new Float32Array(SPRAY * 3).fill(-999);
  const sprayVel = new Float32Array(SPRAY * 3);
  const sprayLife = new Float32Array(SPRAY);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const dot = dotTex();
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: W.spray, size: 0.16, map: dot, transparent: true, opacity: 0.95, depthWrite: false }));
  spray.material.userData.outlineParameters = { visible: false };
  spray.frustumCulled = false;
  world.add(spray);
  let sprayNext = 0;

  // ---------- weather around the camera: snowfall, blowing sand or drifting dust ----------
  const P = W.particles;
  const FLAKES = 450, BOX = { x: 44, y: 22, z: 50 };
  const flakePos = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES; i++) flakePos.set([rand(-1, 1) * BOX.x / 2, rand(-1, 1) * BOX.y / 2, rand(-1, 1) * BOX.z / 2], i * 3);
  const flakeGeo = new THREE.BufferGeometry();
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  const snowfall = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: P.color, size: P.size, map: dot, transparent: true, opacity: P.opacity, depthWrite: false }));
  snowfall.material.userData.outlineParameters = { visible: false };
  snowfall.frustumCulled = false;
  scene.add(snowfall);
  function updateSnowfall(dt) {
    const c = camera.position;
    const wrap = (v, cv, size) => { const r = v - cv; return r < -size / 2 ? v + size : r > size / 2 ? v - size : v; };
    for (let i = 0; i < FLAKES; i++) {
      const k = i * 3;
      const wind = P.drift > 2 ? P.drift * (0.7 + (i % 3) * 0.2) : Math.sin(time * 0.7 + i) * P.drift;
      flakePos[k] = wrap(flakePos[k] + wind * dt, c.x, BOX.x);
      flakePos[k + 1] = wrap(flakePos[k + 1] - (P.fall + (i % 5) * P.fall * 0.2) * dt, c.y, BOX.y);
      flakePos[k + 2] = wrap(flakePos[k + 2], c.z - 10, BOX.z);
    }
    flakeGeo.attributes.position.needsUpdate = true;
  }
  function emitSpray(pl, n, strength) {
    for (let i = 0; i < n; i++) {
      const k = sprayNext; sprayNext = (sprayNext + 1) % SPRAY;
      const side = Math.random() < 0.5 ? -1 : 1;
      sprayPos.set([pl.x + side * pl.cfg.sled.width * 0.45, pl.alt + 0.08, pl.z + pl.length * 0.45], k * 3);
      sprayVel.set([side * (0.5 + Math.random()) * strength - pl.vx * 0.3, 1 + Math.random() * 2 * strength, 1 + Math.random() * 2], k * 3);
      sprayLife[k] = 0.4 + Math.random() * 0.4;
    }
  }

  // ---------- tracks in the snow behind each sled ----------
  // A strip of the last few meters the sled slid over: two thin grooves that fade out.
  const TRAIL_N = 90;
  const trailColor = new THREE.Color(W.trail ?? 0x5d7aa8);
  function makeTrail(width) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(TRAIL_N * 4 * 3), col = new Float32Array(TRAIL_N * 4 * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const idx = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < TRAIL_N - 1; i++) {
      const a = (r * TRAIL_N + i) * 2, b = a + 2;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    mat.userData.outlineParameters = { visible: false };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    world.add(mesh);
    return { mesh, pts: [], sep: width * 0.36 };
  }
  function updateTrail(pl) {
    const T = pl.trail;
    const onGround = !pl.airborne && !pl.crashed;
    // pts[0] follows the sled; a new point is left behind every 35 cm (or when it lifts off / lands)
    const prev = T.pts[1];
    if (!T.pts.length || !prev || Math.hypot(T.pts[0].x - prev.x, T.pts[0].z - prev.z) > 0.35 || prev.on !== onGround) {
      T.pts.unshift({ x: pl.x, z: pl.z, on: onGround });
      if (T.pts.length > TRAIL_N) T.pts.pop();
    }
    Object.assign(T.pts[0], { x: pl.x, z: pl.z, on: onGround });
    const pos = T.mesh.geometry.attributes.position.array, col = T.mesh.geometry.attributes.color.array;
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < TRAIL_N; i++) {
        const p = T.pts[Math.min(i, T.pts.length - 1)] || { x: pl.x, z: pl.z, on: false };
        const q = T.pts[Math.min(i + 1, T.pts.length - 1)] || p;
        let dx = p.x - q.x, dz = p.z - q.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        const off = (r ? 1 : -1) * T.sep, w = 0.045;
        const fade = (i < T.pts.length && p.on ? 1 : 0) * (1 - i / TRAIL_N) * Math.min(1, i / 2);
        for (let k = 0; k < 2; k++) {
          const side = off + (k ? w : -w);
          const x = p.x - dz * side, z = p.z + dx * side;
          const v = ((r * TRAIL_N + i) * 2 + k);
          pos[v * 3] = x; pos[v * 3 + 1] = groundHeight(x, z) + 0.05; pos[v * 3 + 2] = z;
          col[v * 4] = trailColor.r; col[v * 4 + 1] = trailColor.g; col[v * 4 + 2] = trailColor.b; col[v * 4 + 3] = fade * 0.45;
        }
      }
    }
    T.mesh.geometry.attributes.position.needsUpdate = true;
    T.mesh.geometry.attributes.color.needsUpdate = true;
  }

  // ---------- players ----------
  function makePlayer(id, cfg, controls, seats, startX) {
    const sledGroup = new THREE.Group();
    sledGroup.rotation.order = 'YXZ';
    const sledDef = sledById(sleds[id]);
    const sled = sledDef.build(cfg.sled);
    sledGroup.add(sled);
    const riders = seats.map(seat => {
      const model = seat.create();
      sledGroup.add(model);
      return { model, ...seat };
    });
    sledGroup.traverse(o => { o.renderOrder = 20; }); // drawn after the cracks, so you can see them fall in
    world.add(sledGroup);
    const pl = {
      id, cfg, controls, sledGroup, sled, riders, sledDef,
      length: sled.userData.length ?? cfg.sled.length,
      // the sled changes speed (also per surface), steering and jumping
      mods: { speed: sledDef.speed * (sledDef.surface[W.surface] ?? 1), steer: sledDef.steer, jump: sledDef.jump },
      ability: sledDef.ability, shield: sledDef.ability === 'shield',
      x: startX, z: 0, alt: 0, vy: 0, groundVy: 0, y: 0, speed: 0, vx: 0, lean: 0,
      airborne: false, crashed: false, crashTime: 0, squash: 0, invuln: 0, jumpQueued: 0, pit: null,
    };
    pl.trail = makeTrail(cfg.sled.width);
    resetRiders(pl);
    return pl;
  }
  function resetRiders(pl) {
    for (const r of pl.riders) seatRider(pl, r);
  }
  function seatRider(pl, r) {
    sit(r.model, r.spread || 0);
    r.model.rotation.set(0, Math.PI, 0); // face downhill
    r.model.position.set(0, pl.sled.userData.deckTop, r.seatZ);
  }

  const players = [];
  const c0 = trackCenter(0);
  if (mode === 'duo') {
    players.push(makePlayer('dad', RIDERS.dad, KEYS.p1, [{ who: 'dad', create: createDad, seatZ: RIDERS.dad.seatZ }], c0 - 1.8));
    players.push(makePlayer('emmy', RIDERS.emmy, KEYS.p2, [{ who: 'emmy', create: createEmmy, seatZ: RIDERS.emmy.seatZ }], c0 + 1.8));
  } else if (mode === 'together') {
    players.push(makePlayer('together', RIDERS.together, togetherKeys(front), front === 'dad' ? [
      { who: 'emmy', create: createEmmy, seatZ: 0.8, spread: 0.45 },                // Emmy in the back
      { who: 'dad', create: createDad, seatZ: 0.12, front: true },                  // Dad in the front
    ] : [
      { who: 'dad', create: createDad, seatZ: 0.62, spread: 0.3 },                  // Dad in the back
      { who: 'emmy', create: createEmmy, seatZ: -0.32, front: true },               // Emmy in the front
    ], c0));
  } else {
    const cfg = RIDERS[riderId];
    players.push(makePlayer(riderId, cfg, KEYS.solo, [{ who: riderId, create: cfg.create, seatZ: cfg.seatZ }], c0));
  }
  // The show before the ride starts
  let introOn = true;
  const intro = createIntro({
    world, slope: SLOPE, ground: groundHeight, players, centerX: c0, act: introAct,
    guests: mode === 'solo' ? [riderId === 'dad' ? { who: 'emmy', model: createEmmy() } : { who: 'dad', model: createDad() }] : [],
    seat: seatRider,
    onSound: (name, data) => onEvent?.('introSound', { name, data }),
  });
  function skipIntro() { intro.skip(); if (introOn) { introOn = false; camera.fov = 60; placeCamera(0, true); onIntro?.(false); } }
  function onSkipClick(e) { if (introOn && intro.time > 0.3 && !e.target.closest?.('button')) skipIntro(); }
  window.addEventListener('pointerdown', onSkipClick);

  let lives = mode === 'duo' ? DUO_LIVES : 1;
  const maxLives = lives;

  // ---------- keyboard ----------
  const keys = new Set();
  function onKeyDown(e) {
    if (e.target instanceof HTMLInputElement) return;
    if (ALL_GAME_KEYS.includes(e.code)) e.preventDefault();
    if (introOn) { // any key skips the show (but P pauses and Esc goes to the menu)
      if (!e.repeat && intro.time > 0.3 && e.code !== 'KeyP' && e.code !== 'Escape') skipIntro();
      return;
    }
    if (!keys.has(e.code)) {
      for (const pl of players) if (pl.controls.jump.includes(e.code)) pl.jumpQueued = 0.16; // still counts if pressed just before landing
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
  let jumps = 0, bounces = 0;
  let warnedOnce = false;

  // ---------- the clock ----------
  // Each stretch gets about 25% more time than these sleds need at normal speed (and at least 3 seconds extra).
  const pace = Math.min(...players.map(p => p.cfg.topSpeed * p.mods.speed));
  function legTime(from) {
    let t = from === 0 ? 1.5 : 0; // getting up to speed
    for (let d = from; d < from + CHECKPOINT_EVERY; d += 10) t += 10 / (cruiseSpeed(d) * pace);
    return Math.ceil(Math.max(t * 1.25, t + 3));
  }
  let nextCheckpoint = CHECKPOINT_EVERY;
  let timeLeft = legTime(0);
  let timeUp = null; // seconds since the clock ran out
  const isOver = () => lives <= 0 || timeUp !== null;
  function updateClock(dt) {
    if (timeUp !== null) { timeUp += dt; return; }
    if (lives <= 0) return;
    const d = -Math.min(...players.map(p => p.z));
    timeLeft = Math.max(0, timeLeft - dt);
    if (d >= nextCheckpoint) {
      timeLeft = legTime(nextCheckpoint);
      onEvent?.('checkpoint', { meters: nextCheckpoint, seconds: timeLeft });
      nextCheckpoint += CHECKPOINT_EVERY;
    } else if (timeLeft <= 0) {
      timeUp = 0;
      finalDistance = Math.floor(d);
      onEvent?.('timeUp', {});
    }
  }

  function crash(pl, pit = null) {
    if (pl.crashed || pl.invuln > 0) return;
    if (pl.shield) { // the bathtub shrugs off one crash
      pl.shield = false;
      pl.invuln = 1.6;
      if (pit) { pl.vy = 7; pl.airborne = true; } // ...and bounces out of a crack
      shake = 0.35;
      emitSpray(pl, 40, 2);
      onEvent?.('shield', { by: pl.id });
      return;
    }
    pl.crashed = true;
    pl.crashTime = 0;
    pl.pit = pit;
    lives = Math.max(0, lives - 1);
    if (lives === 0) finalDistance = Math.floor(-Math.min(...players.map(p => p.z)));
    shake = 0.5;
    emitSpray(pl, 60, 2.2);
    onEvent?.('crash', { by: pl.id, livesLeft: lives });
  }

  // Boing! Off the top of an obstacle (press jump at that moment to go even higher)
  function bounce(pl, o) {
    const extra = pl.jumpQueued > 0 ? 1.8 : 0;
    pl.alt = Math.max(pl.alt, groundHeight(pl.x, pl.z) + o.h);
    pl.vy = (Math.min(7.2, 4.9 + Math.abs(Math.min(0, pl.vy)) * 0.3) + extra) * Math.sqrt(W.gravity ?? 1);
    pl.airborne = true;
    pl.jumpQueued = 0;
    pl.bouncedOn = o; pl.bounceTime = 0.35; // it can't hurt you while you bounce away
    pl.squash = 0.25;
    o.squish = 0.35;                        // the object dents for a moment
    bounces++;
    emitSpray(pl, 24, 1.6);
    onEvent?.('bounce', { by: pl.id });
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
    pl.crashed = false; pl.crashTime = 0; pl.pit = null;
    pl.trail.pts.length = 0; // start fresh tracks
    pl.invuln = 2;
    resetRiders(pl);
    emitSpray(pl, 30, 1.5);
  }

  // Fill the world in front of the riders and clean up behind them
  function populate(frontZ, backZ) {
    while (nextDecorZ > frontZ - 155) { spawnDecor(nextDecorZ); nextDecorZ -= 3.5; }
    const d = -frontZ;
    while (nextObstacleZ > frontZ - 130) {
      const od = -nextObstacleZ;
      if (od >= nextCrackD && Math.abs(od + 14 - nextMilestone(od)) > 14) {
        // only in a calm stretch of track: wait for it, then go to its start (after a clear run-up)
        const calm = calmAt(od + 12), skip = calm < 1 ? 1 - calm : 0;
        if (calm < 12 && skip < 22 && Math.abs(od + skip + 14 - nextMilestone(od + skip)) > 14) {
          const start = nextObstacleZ - skip - 12;
          const len = spawnCracks(start);
          nextObstacleZ = start - len - 14;                      // ...and room to land
          nextCrackD = -nextObstacleZ + rand(35, 100) * Math.max(0.5, 1 - od / 4000);
          continue;
        }
      }
      spawnRow(nextObstacleZ);
      nextObstacleZ -= rowGap(Math.max(d, -nextObstacleZ));
    }
    while (-nextSignM > frontZ - 170) { spawnSign(nextSignM); nextSignM += 50; }
    while (nextGiftZ > frontZ - 120) { spawnGifts(nextGiftZ); nextGiftZ -= rand(23, 28); }
    while (mode === 'duo' && nextHeartD < d + 115) nextHeartD += spawnHeart(nextHeartD) ? rand(110, 180) : 6;
    // Scenery never moves: work out its place once, instead of every frame (saves a lot of time)
    for (let i = decor.length - 1; i >= 0 && !decor[i].userData.frozen; i--) {
      decor[i].userData.frozen = true;
      decor[i].updateMatrixWorld(true);
      decor[i].traverse(o => { o.matrixAutoUpdate = false; });
    }
    for (let i = gifts.length - 1; i >= 0; i--) {
      if (gifts[i].position.z > backZ + 15) { world.remove(gifts[i]); gifts.splice(i, 1); }
    }
    for (let i = decor.length - 1; i >= 0; i--) {
      if (decor[i].position.z > backZ + 25) {
        world.remove(decor[i]);
        if (decor[i].userData.own) disposeOwn(decor[i]);
        decor.splice(i, 1);
      }
    }
    for (let i = cracks.length - 1; i >= 0; i--) {
      if (cracks[i].far > backZ + 25) { world.remove(cracks[i].group); disposeOwn(cracks[i].group); cracks.splice(i, 1); }
    }
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (obstacles[i].z > backZ + 25) {
        world.remove(obstacles[i].mesh);
        if (obstacles[i].mesh.userData.own) disposeOwn(obstacles[i].mesh);
        obstacles.splice(i, 1);
      }
    }
  }

  // One rider (or one sled) moving for one frame
  function stepPlayer(pl, dt, d, bias) {
    const c = pl.cfg, k = pl.controls, m = pl.mods;

    // Ice and oil make you slide, quicksand slows you down (the rubber duck doesn't care)
    let slip = 1, slow = 1;
    if (!pl.airborne && pl.ability !== 'grip') {
      for (const o of obstacles) {
        if (!o.patch) continue;
        const ex = (pl.x - o.x) / o.hw, ez = (pl.z - o.z) / o.hd;
        if (ex * ex + ez * ez < 1) { slip = o.slip ?? 1; slow = o.slow ?? 1; }
      }
    }
    pl.onPatch = slip < 1 || slow < 1;

    // Speed: keeps going up the further you get. Faster / brake keys.
    const boost = held(k.fast), brake = held(k.brake);
    const base = cruiseSpeed(d) * c.topSpeed * m.speed * slow;
    const target = Math.max(5, base + (boost ? 6 : 0) - (brake ? 8 : 0) + bias);
    pl.speed += (target - pl.speed) * Math.min(1, dt * (brake || slow < 1 ? 2.5 : pl.speed < 4 ? 3 : 1.1));
    const onIce = slip < 1;
    // steering gets a little sharper as the game gets faster, so it stays fair
    const steerMax = c.steerMax * m.steer * (1 + Math.min(0.3, d / 5000));

    // Steering (in Together mode the lean of the one in front helps a little)
    let dir = (held(k.right) ? 1 : 0) - (held(k.left) ? 1 : 0);
    pl.lean = k.leanLeft ? (held(k.leanRight) ? 1 : 0) - (held(k.leanLeft) ? 1 : 0) : 0;
    dir = THREE.MathUtils.clamp(dir + pl.lean * LEAN_STEER, -1.25, 1.25);
    const accel = c.steerAccel * m.steer * (onIce ? slip : 1) * (pl.airborne ? 0.55 : 1);
    const dv = dir * steerMax - pl.vx;
    pl.vx += THREE.MathUtils.clamp(dv, -accel * dt, accel * dt);
    pl.x += pl.vx * dt;
    pl.z -= pl.speed * dt;

    // Follow the hills: how fast the snow under us goes up or down
    const gh = groundHeight(pl.x, pl.z);
    const ahead = groundHeight(pl.x + pl.vx * 0.05, pl.z - pl.speed * 0.05);
    const gvy = (ahead - gh) / 0.05;
    if (!pl.airborne) {
      // Over a sharp hilltop the snow drops away faster than gravity: you fly a bit!
      if (pl.speed > 12 && (gvy - pl.groundVy) / Math.max(dt, 0.001) < -G * 1.1) {
        pl.airborne = true;
        pl.vy = Math.min(pl.groundVy, 4.5); // (never absurdly high)
        pl.hop = 0.35; // a natural hop: you can still jump for a moment
      } else {
        pl.alt = gh;
      }
    }
    pl.groundVy = gvy;

    // Jump
    pl.hop = Math.max(0, (pl.hop || 0) - dt);
    if (pl.jumpQueued > 0 && (!pl.airborne || pl.hop > 0)) {
      pl.hop = 0;
      pl.vy = THREE.MathUtils.clamp(gvy, 0, 3) + c.jump * m.jump;
      pl.airborne = true;
      pl.jumpQueued = 0;
      jumps++;
      onEvent?.('jump', { by: pl.id });
    } else {
      pl.jumpQueued = Math.max(0, pl.jumpQueued - dt);
    }

    if (pl.airborne) {
      pl.vy -= G * (pl.ability === 'float' && pl.vy < 0 ? 0.62 : 1) * dt; // floaty sleds sink slowly
      pl.alt += pl.vy * dt;
      if (pl.alt <= gh) {
        onEvent?.('land', { by: pl.id, hard: Math.min(1, -pl.vy / 12) });
        pl.alt = gh; pl.vy = 0; pl.airborne = false; pl.squash = 0.25;
        emitSpray(pl, 14, 1.2);
        if (pl.jumpQueued > 0) { // jump pressed just before landing: bounce right off again
          pl.vy = THREE.MathUtils.clamp(gvy, 0, 3) + c.jump * m.jump; pl.airborne = true; pl.alt += 0.01; pl.jumpQueued = 0;
          jumps++;
          onEvent?.('jump', { by: pl.id });
        }
      }
    }
    pl.bounceTime = Math.max(0, (pl.bounceTime || 0) - dt);
    if (!pl.bounceTime) pl.bouncedOn = null;
    pl.y = pl.alt - gh; // height above the snow (used for collisions)

    // Collisions
    for (const o of obstacles) {
      const dz = o.z - pl.z;
      if (Math.abs(dz) > 4) continue;
      const dx = o.x - pl.x;
      if (o.launch) { // ramp or snow kicker
        if (!pl.airborne && Math.abs(dx) < o.hw && Math.abs(dz) < o.hd) {
          pl.vy = o.launch(pl.speed); pl.airborne = true; pl.alt += 0.05;
          onEvent?.('launch', { by: pl.id });
          emitSpray(pl, 20, 1.5);
        }
      } else if (o.patch) {
        // handled above
      } else if (pl.y < o.h && o !== pl.bouncedOn) {
        const hit = o.hw ? Math.abs(dx) < o.hw + 0.3 && Math.abs(dz) < o.hd + pl.length * 0.4 // log, fence, crates: a box
                         : Math.hypot(dx, dz) < o.r + 0.38;
        if (!hit) continue;
        // Coming down on top of it? Then you bounce off. Hitting its side is a crash.
        const onTop = pl.airborne && o.h < 90 && pl.y > o.h * (pl.vy <= 0.5 ? 0.45 : 0.72);
        if (onTop) bounce(pl, o); else crash(pl);
      }
    }

    // Cracks: riding into one = falling in. Clearing one gets a cheer.
    if (!pl.airborne) {
      const hole = crackAt(pl.x, pl.z);
      if (hole) crash(pl, hole);
    }
    for (const cr of cracks) {
      if (pl.airborne && pl.z < cr.near && pl.z > cr.far) cr.jumped.add(pl); // flying over it
      if (!cr.cleared.has(pl) && pl.z < cr.far - 0.4 && pl.z > cr.far - 6) {
        cr.cleared.add(pl);
        if (!pl.crashed && cr.jumped.has(pl)) onEvent?.('crackClear', { by: pl.id });
      }
      if (!cr.warned && cr.near > pl.z - 45 && cr.near < pl.z) { cr.warned = true; onEvent?.('crackAhead', { first: !warnedOnce }); warnedOnce = true; }
    }

    // Leaving the track = crashing into the deep snow and trees
    if (Math.abs(pl.x - trackCenter(pl.z)) > HALF_WIDTH + 0.3) crash(pl);

    if (!pl.airborne && Math.random() < dt * 40) emitSpray(pl, 1 + Math.round(pl.speed / 12), 0.6 + Math.abs(pl.vx) * 0.12);
    topSpeed = Math.max(topSpeed, pl.speed);
  }

  function stepCrashed(pl, dt) {
    pl.crashTime += dt;
    if (pl.pit) { // tumbling down into the crack
      pl.speed *= Math.exp(-dt * 5);
      pl.z = Math.max(pl.z - pl.speed * dt, pl.pit.farZ + 0.5); // the far wall stops you
      pl.vx *= Math.exp(-dt * 5);
      pl.x += pl.vx * dt;
      pl.airborne = false;
      pl.alt = groundHeight(pl.x, pl.z) - Math.min(0.95, 0.5 * G * pl.crashTime * pl.crashTime);
      return;
    }
    pl.speed *= Math.exp(-dt * 3);
    pl.z -= pl.speed * dt;
    pl.vx *= Math.exp(-dt * 3);
    pl.x += pl.vx * dt;
    const gh = groundHeight(pl.x, pl.z);
    if (pl.airborne) {
      pl.vy -= G * dt; pl.alt += pl.vy * dt;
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
  let camAlt = 0, camDip = 0;
  function placeCamera(dt, snap = false) {
    const active = players.filter(p => !p.crashed);
    const focus = active.length ? active : players;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, alt = 0, speed = 0;
    for (const p of focus) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
      alt += p.pit ? groundHeight(p.x, p.z) - 0.2 : p.alt; speed = Math.max(speed, p.speed);
    }
    alt /= focus.length;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const spreadX = maxX - minX, spreadZ = maxZ - minZ;
    const k = snap ? 1 : 1 - Math.exp(-dt * 5);
    camX += (cx - camX) * k;
    camAlt += (alt - camAlt) * (snap ? 1 : 1 - Math.exp(-dt * 6));
    const tall = mode === 'together' && front !== 'dad'; // look over Dad's shoulder so Emmy stays visible
    const back = 5.8 + spreadX * 0.42 + spreadZ * 0.35 + (tall ? 0.6 : 0);
    const up = 2.7 + spreadX * 0.18 + spreadZ * 0.12 + (tall ? 1.4 : 0);
    const airY = Math.max(0, ...focus.map(p => p.y));
    world.localToWorld(tmp.set(camX + (tall ? 1.4 : 0), camAlt + up + airY * 0.4, maxZ + back));
    if (snap) camPos.copy(tmp); else camPos.lerp(tmp, 1 - Math.exp(-dt * 10));
    // Look out over the valley instead of straight at the snow: the track drops away in front of you
    const lx = trackCenter(cz - 14);
    const dip = groundHeight(lx, cz - 14) - groundHeight(cx, cz); // is there a hill or a drop ahead?
    camDip += (dip - camDip) * (snap ? 1 : 1 - Math.exp(-dt * 3));
    world.localToWorld(camLook.set(camX * 0.5 + cx * 0.5, camAlt + up - 0.45 - (up - 2.7) * 0.75 + airY * 0.3 + camDip * 0.45, cz - 9));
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
    sun.position.copy(tmp).add(new THREE.Vector3(8, 18, introOn ? THREE.MathUtils.lerp(-16, 6, intro.swing) : 6)); // (in the show it shines on their faces)
    if (introOn) intro.aim(camera, camPos, camLook);
    mountains.position.set(camera.position.x, camera.position.y - VALLEY_DEPTH, camera.position.z);
    valley.position.copy(mountains.position);
    sky.position.copy(mountains.position);
    valley.userData.scroll(cx * 0.5, cz * 0.5);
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
    // animal sleds nod their heads as they go
    pl.sled.userData.animate?.(time); // rippling carpet, wagging tail...
    const sh = pl.sled.userData.head;
    if (sh) sh.rotation.x = Math.sin(time * 9) * 0.06 + (pl.airborne ? -0.25 : 0);
    pl.sledGroup.scale.set(1 + pl.squash * 0.3, 1 - pl.squash * 0.5, 1);

    // Blinking while protected after coming back
    pl.invuln = Math.max(0, pl.invuln - dt);
    pl.sledGroup.visible = pl.invuln > 0 ? Math.floor(time * 12) % 2 === 0 : true;

    pl.riders.forEach((r, i) => {
      const u = r.model.userData;
      if (r.acting) { /* busy with the show: intro.js moves them */ } else if (!pl.crashed) {
        const steer = pl.vx / c.steerMax;
        const myLean = r.front ? pl.lean : steer;
        u.head.rotation.y = -steer * 0.35;
        u.body.rotation.z = myLean * (r.front ? 0.3 : 0.18);
        const armX = pl.airborne ? -2.6 : -0.95;
        u.armL.rotation.x += (armX - u.armL.rotation.x) * Math.min(1, dt * 8);
        u.armR.rotation.x += (armX - u.armR.rotation.x) * Math.min(1, dt * 8);
      } else {
        // Tumble off the sled
        const t = Math.min(1, Math.max(0, pl.crashTime - i * 0.08) / 0.7);
        const pit = !!pl.pit; // in a crack: a small hop and then down, not over the far edge
        r.model.position.y = pl.sled.userData.deckTop + Math.sin(t * Math.PI) * (pit ? 0.6 : 0.9) - (pit ? t * 0.3 : 0);
        r.model.position.z = r.seatZ - t * (pit ? 0.5 : 2.2);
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
    surfaceTime.value = time;

    // ----- countdown -----
    intro.update(dt);
    if (introOn && intro.over) { introOn = false; onIntro?.(false); }
    if (countdown > 0 && !introOn) {
      countdown -= dt;
      const n = countdown > 2.6 ? 3 : countdown > 1.6 ? 2 : countdown > 0.6 ? 1 : 'Go!';
      if (n !== lastCount) { lastCount = n; onCountdown?.(n); }
      if (countdown <= 0) onCountdown?.(null);
    }
    const started = countdown <= 0.6;
    const frontZ = Math.min(...players.map(p => p.z));
    const dist = Math.max(0, -frontZ);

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
        else if (!isOver()) stepPlayer(pl, dt, dist, bias.get(pl) || 0);
        else { // game over: glide to a stop (and come down first, if it was in the air)
          pl.speed *= Math.exp(-dt * 2.5); pl.z -= pl.speed * dt;
          const gh = groundHeight(pl.x, pl.z);
          if (pl.airborne) { pl.vy -= GRAVITY * dt; pl.alt += pl.vy * dt; }
          if (!pl.airborne || pl.alt <= gh) { pl.alt = gh; pl.airborne = false; }
        }
      }
      // Hard limit: never more than DUO_MAX_GAP apart
      if (mode === 'duo' && active.length === 2) {
        const [a, b] = active[0].z < active[1].z ? active : [active[1], active[0]];
        if (b.z - a.z > DUO_MAX_GAP) a.z = b.z - DUO_MAX_GAP;
        // Sleds bump each other instead of driving through
        const dx = a.x - b.x;
        if (Math.abs(dx) < 0.75 && Math.abs(a.z - b.z) < Math.max(1.3, (a.length + b.length) * 0.45)) {
          const push = (0.75 - Math.abs(dx)) * (dx >= 0 ? 1 : -1);
          a.x += push * 0.5; b.x -= push * 0.5;
          a.vx += push * 4; b.vx -= push * 4;
        }
      }
      for (const pl of players) {
        if (pl.crashed && !isOver() && pl.crashTime > 1.3) respawn(pl);
      }
      updateClock(dt);
      if (!gameOverReported && (timeUp > 1.6 || (lives <= 0 && players.some(p => p.crashed && p.crashTime > 1.5)))) {
        gameOverReported = true;
        const distance = finalDistance ?? Math.floor(-Math.min(...players.map(p => p.z)));
        onGameOver?.({ distance, topSpeed: Math.round(topSpeed * 3.6), jumps, gifts: giftCount, level: levelAt(distance), timeUp: timeUp !== null });
      }
    }

    const fz = Math.min(...players.map(p => p.z));
    const bz = Math.max(...players.map(p => p.z));
    populate(fz, bz);
    updateGround((Math.min(...players.map(p => p.x)) + Math.max(...players.map(p => p.x))) / 2, (fz + bz) / 2);
    updatePiste(fz, bz);

    for (const pl of players) { animatePlayer(pl, dt); updateTrail(pl); }
    animateObstacles(dt);
    for (const cr of cracks) cr.group.userData.animate?.(time);
    updateGifts(dt);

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
    updateSnowfall(dt);
    clouds.position.set(camera.position.x, camera.position.y - 60, camera.position.z);
    for (const c of clouds.children) c.rotation.y += dt * 0.01 * c.userData.speed;
    clouds.rotation.y += dt * 0.004;
  }

  // Movers: side to side, in circles, or (crossers) straight across as you get close
  function animateObstacles(dt) {
    for (const o of obstacles) {
      if (o.squish > 0) { // dented by a bounce: springs back
        o.squish = Math.max(0, o.squish - dt);
        o.baseScale ??= o.mesh.scale.y;
        o.mesh.scale.y = o.baseScale * (1 - 0.45 * Math.sin(o.squish / 0.35 * Math.PI) * (o.squish / 0.35));
      }
      if (!o.mover) continue;
      let nx;
      if (o.crosser) {
        const pl = players.reduce((a, p) => (Math.abs(p.z - o.z) < Math.abs(a.z - o.z) ? p : a));
        if (pl.z - o.z < Math.max(22, pl.speed * o.lead)) o.going = true;
        if (o.going && Math.abs(o.off) <= BANK) o.off += o.side * Math.min(6.5, 4 + -o.z / 1200) * dt;
        nx = trackCenter(o.z) + o.off;
      } else {
        const t = time * o.freq + o.phase;
        nx = o.x0 + Math.sin(t) * o.amp;
        if (o.ampZ) o.z = o.z0 + Math.cos(t) * o.ampZ;
      }
      const dx = nx - o.x;
      o.x = nx;
      o.mesh.position.set(o.x, groundHeight(o.x, o.z), o.z);
      (o.animate || W.animateMover)(o, time, dt, dx);
    }
  }

  const headPos = new THREE.Vector3();
  // First frame: build the world and place the camera
  populate(0, 0);
  updateGround(players[0].x, 0);
  updatePiste(0, 0);
  for (const pl of players) { pl.alt = groundHeight(pl.x, pl.z); animatePlayer(pl, 0); }
  intro.update(0);
  placeCamera(0, true);
  onIntro?.(true);

  return {
    scene,
    camera,
    update,
    mode,
    get distance() { return finalDistance ?? Math.max(0, Math.floor(-Math.min(...players.map(p => p.z)))); },
    get speedKmh() { return Math.round(Math.max(...players.map(p => p.speed)) * 3.6); },
    get lives() { return lives; },
    maxLives,
    world: W,
    get gifts() { return giftCount; },
    get level() { return levelAt(this.distance); },
    get shields() { return players.filter(p => p.shield).length; },
    get onPatch() { return players.some(p => p.onPatch && !p.crashed); },
    get grounded() { return players.some(p => !p.airborne && !p.crashed); },
    get running() { return countdown <= 0 && !isOver(); },
    get timeLeft() { return timeLeft; },
    sleds: players.map(p => p.sledDef),
    skipIntro,
    get introAct() { return introOn ? intro.act : null; },
    debug: { players, cracks, obstacles, gifts }, // for testing in the browser console
    dispose() {
      for (const o of decor) if (o.userData.own) disposeOwn(o);
      for (const o of obstacles) if (o.mesh.userData.own) disposeOwn(o.mesh);
      for (const c of cracks) disposeOwn(c.group);
      valley.userData.dispose();
      for (const pl of players) { pl.trail.mesh.geometry.dispose(); pl.trail.mesh.material.dispose(); }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onSkipClick);
      window.removeEventListener('blur', onBlur);
    },
  };
}
