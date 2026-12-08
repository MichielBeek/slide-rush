// The three worlds. Each one says how its sky, ground, weather, scenery and
// obstacles look. The obstacle *roles* are the same everywhere (something tall,
// something low you can jump, a wide thing, a thing that moves...), so the
// gameplay stays fair while each world looks different.
import * as THREE from 'three';
import {
  pick, makeTexture, randomTree, trackTree, buildSnowman, buildRock, buildLog, buildCrates, buildFence,
  buildIgloo, buildPenguin, buildKicker, buildRamp, buildIce, buildMarker, buildMound, buildCabin,
  buildSideFence, buildMountains,
} from './props.js';
import {
  SAND, buildPalm, buildCactus, buildDesertBush, buildSandRock, buildSandcastle, buildPalmLog, buildPots,
  buildCamel, buildTumbleweed, buildMeerkat, buildAdobe, buildDuneHorizon, quicksandMaterial,
  sandGroundTexture, sandPisteTexture,
} from './props-dunes.js';
import {
  JUNK, buildBarrel, buildTireStack, buildCarWreck, buildCrushedCubes, buildJunkRobot, buildFlatTire,
  buildPipe, buildBarrier, buildRollingTire, buildPlankKicker, buildRaccoon, buildCaravan, buildCone,
  buildJunkFence, buildJunkPile, buildWeeds, buildJunkHorizon, oilMaterial, dirtGroundTexture, dirtPisteTexture,
} from './props-junk.js';

/** Build `n` versions once, then hand out copies (copies are cheap to draw). */
function variants(build, n) {
  let list = null;
  return () => {
    list ??= Array.from({ length: n }, (_, i) => build(i));
    return pick(list).clone();
  };
}
/** Pick a builder by weight: [[weight, fn], ...] */
function weighted(entries) {
  const total = entries.reduce((a, [w]) => a + w, 0);
  return () => {
    let r = Math.random() * total;
    for (const [w, fn] of entries) if ((r -= w) < 0) return fn();
    return entries[0][1]();
  };
}
const roundOrCluster = (make, small, big) => () => {
  const m = make();
  return m.children.length > 2 ? { mesh: m, ...big } : { mesh: m, ...small };
};

// ---------------------------------------------------------------------
//  Snowy Mountain
// ---------------------------------------------------------------------
const snowRock = variants(() => buildRock(), 6);
const snowmen = variants(v => buildSnowman(v % 3), 3);
const igloo = variants(() => buildIgloo(), 1);
const penguin = variants(() => buildPenguin(), 1);
const snowLogs = [variants(() => buildLog(false), 1), variants(() => buildLog(true), 1)];
const snowCrates = [variants(() => buildCrates(1), 1), variants(() => buildCrates(2), 1)];
const snowFence = variants(() => buildFence(), 1);
const snowKicker = variants(() => buildKicker(), 1);
const snowRamp = variants(() => buildRamp(), 1);

const SNOW = {
  id: 'snow',
  name: 'Snowy Mountain',
  tagline: 'Fresh powder, pine trees and penguins.',
  surface: 'snow',
  emoji: '❄️',
  colors: ['#4fa3f7', '#9fd3ff', '#e4f4ff'],
  fog: 0xd8eefe,
  hemi: [0xe8f4ff, 0xb8c8e0],
  sun: 0xfff2dc,
  ground: { low: 0xa9bddc, high: 0xe2ebf8, texture: () => makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < 0.5 ? '#dbe6f6' : '#f6faff'; g.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 3, 2 + Math.random() * 2); }
  }, 24, 24) },
  piste: { color: 0xe6eef9, texture: () => makeTexture(128, 128, (g, s) => {
    g.fillStyle = '#f3f8ff'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#dfeaf8';
    for (let y = 0; y < s; y += 16) g.fillRect(0, y, s, 5);
    for (let i = 0; i < 120; i++) { g.fillStyle = '#ffffff'; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  }) },
  terrain: { hill: 1.25, bump: 0.42, hump: 1.1, bank: 1 },
  particles: { color: 0xffffff, size: 0.13, fall: 1.2, drift: 0.4, opacity: 0.85 },
  spray: 0xffffff,
  clouds: 14,
  horizon: () => buildMountains(),
  tree: randomTree,
  marker: variants(() => buildMarker(), 1),
  sideFence: variants(() => buildSideFence(), 1),
  mound: variants(() => buildMound(), 1),
  house: variants(() => buildCabin(), 1),
  watcher: penguin,
  obstacles: {
    tree: () => { const m = trackTree(); m.scale.setScalar(1.1 + Math.random() * 0.5); m.rotation.y = Math.random() * 6; return { mesh: m, r: 0.65, h: 99 }; },
    statue: () => { const m = snowmen(); m.rotation.y = (Math.random() - 0.5) * 0.8; return { mesh: m, r: 0.55, h: 99 }; },
    rock: roundOrCluster(snowRock, { r: 0.62, h: 0.5 }, { r: 0.9, h: 0.55 }),
    log: double => ({ mesh: snowLogs[double ? 1 : 0](), hw: 1.3, hd: double ? 0.48 : 0.25, h: double ? 0.85 : 0.48 }),
    crates: two => ({ mesh: snowCrates[two ? 1 : 0](), hw: 0.36, hd: 0.36, h: two ? 1.25 : 0.62 }),
    fence: () => ({ mesh: snowFence(), hw: 1.3, hd: 0.12, h: 0.5 }),
    big: () => ({ mesh: igloo(), r: 1.35, h: 99 }),
    mover: () => ({ mesh: penguin(), r: 0.45, h: 99 }),
    kicker: () => ({ mesh: snowKicker(), hw: 1.2, hd: 1.0 }),
    ramp: () => ({ mesh: snowRamp(), hw: 1.2, hd: 1.5 }),
    patch: (x, z, heightAt) => ({ mesh: buildIce(x, z, heightAt), hw: 2.2, hd: 3.4, slip: 0.18 }),
  },
  patchName: 'ice',
  animateMover(o, t, dt) {
    const goingRight = Math.cos(t * o.freq + o.phase) > 0;
    const face = goingRight ? Math.PI / 2 : -Math.PI / 2;
    o.mesh.rotation.y += (face - o.mesh.rotation.y) * Math.min(1, dt * 6);
    const body = o.mesh.getObjectByName('body');
    body.rotation.z = Math.sin(t * 11 + o.phase) * 0.16;
    body.position.y = Math.abs(Math.sin(t * 11 + o.phase)) * 0.05;
    o.mesh.getObjectByName('flipperL').rotation.z = -0.3 - Math.abs(Math.sin(t * 11)) * 0.5;
    o.mesh.getObjectByName('flipperR').rotation.z = 0.3 + Math.abs(Math.sin(t * 11)) * 0.5;
  },
};

// ---------------------------------------------------------------------
//  Sand Dunes
// ---------------------------------------------------------------------
const palms = variants(() => buildPalm(), 5);
const cacti = variants(i => buildCactus(i % 3), 6);
const bushes = variants(() => buildDesertBush(), 4);
const sandRocks = variants(() => buildSandRock(), 6);
const castles = variants(v => buildSandcastle(v), 3);
const palmLogs = [variants(() => buildPalmLog(false), 1), variants(() => buildPalmLog(true), 1)];
const pots = [variants(() => buildPots(1), 1), variants(() => buildPots(2), 1)];
const ropeFence = variants(() => buildFence({ color: 0xb9895a, snow: false }), 1);
const camel = variants(() => buildCamel(), 1);
const tumbleweed = variants(() => buildTumbleweed(), 3);
const meerkat = variants(() => buildMeerkat(), 1);
const sandKicker = variants(() => buildKicker(0xf1cf8f), 1);
const woodRamp = variants(() => buildRamp({ color: 0xd9a35b, outline: 0x6b3e12, stripe: 0xfff1cf, flag: 0x2bb3a0 }), 1);

const DUNES = {
  id: 'dunes',
  name: 'Sand Dunes',
  tagline: 'Hot sand, big dunes and rolling tumbleweeds.',
  surface: 'sand',
  emoji: '🏜️',
  colors: ['#3d8fe0', '#8fc9f0', '#ffe7b8'],
  fog: 0xf7e2bb,
  hemi: [0xfff4dc, 0xd9b27a],
  sun: 0xffe2b0,
  ground: { low: SAND.low, high: SAND.high, texture: sandGroundTexture },
  piste: { color: SAND.piste, texture: sandPisteTexture },
  terrain: { hill: 1.5, bump: 0.22, hump: 1.9, bank: 1.15 },
  particles: { color: 0xf0d3a0, size: 0.08, fall: 0.25, drift: 5, opacity: 0.7 },
  spray: 0xf1d29b,
  clouds: 5,
  horizon: buildDuneHorizon,
  tree: weighted([[0.3, palms], [0.32, cacti], [0.22, bushes], [0.16, sandRocks]]),
  marker: variants(() => buildMarker(0x2bb3a0, 0xffffff), 1),
  sideFence: variants(() => buildSideFence({ color: 0xb9895a, snow: false }), 1),
  mound: variants(() => buildMound(SAND.mound), 1),
  house: variants(() => buildAdobe(), 1),
  watcher: meerkat,
  obstacles: {
    tree: () => { const m = cacti(); m.scale.setScalar(1 + Math.random() * 0.3); m.rotation.y = Math.random() * 6; return { mesh: m, r: 0.6, h: 99 }; },
    statue: () => { const m = castles(); m.rotation.y = (Math.random() - 0.5) * 0.6; return { mesh: m, r: 0.72, h: 99 }; },
    rock: roundOrCluster(sandRocks, { r: 0.62, h: 0.5 }, { r: 0.9, h: 0.55 }),
    log: double => ({ mesh: palmLogs[double ? 1 : 0](), hw: 1.3, hd: double ? 0.48 : 0.25, h: double ? 0.85 : 0.48 }),
    crates: two => ({ mesh: pots[two ? 1 : 0](), hw: 0.34, hd: 0.34, h: two ? 1.25 : 0.62 }),
    fence: () => ({ mesh: ropeFence(), hw: 1.3, hd: 0.12, h: 0.5 }),
    big: () => ({ mesh: camel(), r: 1.3, h: 99 }),
    mover: () => ({ mesh: tumbleweed(), r: 0.45, h: 99 }),
    kicker: () => ({ mesh: sandKicker(), hw: 1.2, hd: 1.0 }),
    ramp: () => ({ mesh: woodRamp(), hw: 1.2, hd: 1.5 }),
    patch: (x, z, heightAt) => ({ mesh: buildIce(x, z, heightAt, quicksandMaterial()), hw: 2.2, hd: 3.4, slow: 0.55 }),
  },
  patchName: 'quicksand',
  animateMover(o, t, dt, dx) {
    const ball = o.mesh.getObjectByName('ball');
    ball.rotation.z -= dx / 0.45;
    ball.position.y = 0.45 + Math.abs(Math.sin(t * 3.2 + o.phase)) * 0.4;
  },
};

// ---------------------------------------------------------------------
//  Junkyard
// ---------------------------------------------------------------------
const piles = variants(() => buildJunkPile(), 5);
const tireStacks = variants(i => buildTireStack(2 + (i % 3)), 3);
const wrecks = variants(() => buildCarWreck(), 4);
const barrels = variants(() => buildBarrel(), 4);
const cubes = variants(i => buildCrushedCubes(2 + (i % 2)), 4);
const weeds = variants(() => buildWeeds(), 3);
const robots = variants(v => buildJunkRobot(v), 3);
const flatTires = [variants(() => buildFlatTire(false), 1), variants(() => buildFlatTire(true), 1)];
const pipes = [variants(() => buildPipe(false), 1), variants(() => buildPipe(true), 1)];
const junkCrates = [variants(() => buildCrates(1, { snow: false }), 1), variants(() => buildCrates(2, { snow: false }), 1)];
const barrier = variants(() => buildBarrier(), 1);
const rollingTire = variants(() => buildRollingTire(), 1);
const plankKicker = variants(() => buildPlankKicker(), 1);
const raccoon = variants(() => buildRaccoon(), 1);
const metalRamp = variants(() => buildRamp({ color: 0x9aa3ad, outline: 0x2e343c, stripe: 0xffc531, flag: 0xffc531 }), 1);
const barrelGroup = () => {
  const g = new THREE.Group();
  const n = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) { const b = barrels(); b.position.set((i - (n - 1) / 2) * 0.62, 0, (Math.random() - 0.5) * 0.3); g.add(b); }
  return g;
};

const JUNKYARD = {
  id: 'junk',
  name: 'Junkyard',
  tagline: 'Scrap heaps, rolling tires and oil slicks.',
  surface: 'junk',
  emoji: '⚙️',
  colors: ['#5b86b8', '#b9b3a6', '#f3d3a1'],
  fog: 0xdcc8a8,
  hemi: [0xf3e6d0, 0x8c7a66],
  sun: 0xffd9a8,
  ground: { low: JUNK.low, high: JUNK.high, texture: dirtGroundTexture },
  piste: { color: JUNK.piste, texture: dirtPisteTexture },
  terrain: { hill: 1.0, bump: 0.62, hump: 0.9, bank: 0.95 },
  particles: { color: 0xc8b090, size: 0.1, fall: 0.7, drift: 1.2, opacity: 0.75 },
  spray: 0xb39b7c,
  clouds: 9,
  horizon: buildJunkHorizon,
  tree: weighted([[0.25, piles], [0.15, tireStacks], [0.12, wrecks], [0.18, barrelGroup], [0.12, cubes], [0.18, weeds]]),
  marker: variants(() => buildCone(), 1),
  sideFence: variants(() => buildJunkFence(), 2),
  mound: variants(() => buildMound(JUNK.mound), 1),
  house: variants(() => buildCaravan(), 1),
  watcher: raccoon,
  obstacles: {
    tree: () => { const m = cubes(); m.rotation.y = Math.random() * 6; return { mesh: m, r: 0.62, h: 99 }; },
    statue: () => { const m = robots(); m.rotation.y = (Math.random() - 0.5) * 0.6; return { mesh: m, r: 0.55, h: 99 }; },
    rock: () => (Math.random() < 0.35 ? { mesh: flatTires[1](), r: 0.95, h: 0.5 } : { mesh: flatTires[0](), r: 0.6, h: 0.5 }),
    log: double => ({ mesh: pipes[double ? 1 : 0](), hw: 1.3, hd: double ? 0.55 : 0.3, h: double ? 0.95 : 0.55 }),
    crates: two => ({ mesh: junkCrates[two ? 1 : 0](), hw: 0.36, hd: 0.36, h: two ? 1.25 : 0.62 }),
    fence: () => ({ mesh: barrier(), hw: 1.3, hd: 0.15, h: 0.55 }),
    big: () => ({ mesh: wrecks(), hw: 1.3, hd: 0.65, h: 99 }),
    mover: () => ({ mesh: rollingTire(), r: 0.5, h: 99 }),
    kicker: () => ({ mesh: plankKicker(), hw: 1.0, hd: 1.0 }),
    ramp: () => ({ mesh: metalRamp(), hw: 1.2, hd: 1.5 }),
    patch: (x, z, heightAt) => ({ mesh: buildIce(x, z, heightAt, oilMaterial()), hw: 2.2, hd: 3.4, slip: 0.15 }),
  },
  patchName: 'oil',
  animateMover(o, t, dt, dx) {
    const ball = o.mesh.getObjectByName('ball');
    ball.rotation.z -= dx / 0.62;
    ball.position.y = 0.62 + Math.abs(Math.sin(t * 5 + o.phase)) * 0.08;
  },
};

export const WORLDS = { snow: SNOW, dunes: DUNES, junk: JUNKYARD };
export const WORLD_LIST = [SNOW, DUNES, JUNKYARD];
export const worldById = id => WORLDS[id] || SNOW;

/** Sky gradient texture for a world */
export function skyTexture(world) {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, world.colors[0]);
  grad.addColorStop(0.55, world.colors[1]);
  grad.addColorStop(1, world.colors[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
