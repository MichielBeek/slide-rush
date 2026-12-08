// The seven worlds. Each one says how its sky, ground, weather, scenery and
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
import {
  LAVA, buildLavaRock, buildCharredTree, buildLavaVent, buildCrystals, buildBasalt, buildIdol, buildMagmaRock,
  buildCharredLog, buildObsidian, buildLavaWall, buildMiniVolcano, buildBoulder, buildLizard, buildForgeHut,
  buildVolcanoHorizon, lavaCrustMaterial, volcanoGroundTexture, volcanoPisteTexture,
} from './props-volcano.js';
import {
  CANDY, buildLollipop, buildCandyCane, buildGumdropTree, buildSweetBush, buildGingerbread, buildGumdrops,
  buildChocolate, buildMarshmallows, buildCaneFence, buildCupcake, buildDonut, buildGummyBear, buildGingerHouse,
  buildCandyHorizon, syrupMaterial, candyGroundTexture, candyPisteTexture,
} from './props-candy.js';
import {
  CITY, buildAntenna, buildDish, buildPlantPot, buildSkylight, buildChimney, buildVent, buildRoofDomes,
  buildCopperPipe, buildACUnits, buildRailing, buildWaterTank, buildPigeon, buildCat, buildRoofShed,
  buildSkyline, puddleMaterial, roofGroundTexture, roofPisteTexture,
} from './props-city.js';
import {
  MOON, buildMoonRock, buildCrater, buildMoonFlag, buildCrystalSpire, buildRocket, buildSolarPanel,
  buildSupplyCrates, buildLaserFence, buildLander, buildAlien, buildMoonBase, buildMoonHorizon,
  moonIceMaterial, moonGroundTexture, moonPisteTexture,
} from './props-moon.js';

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
  patchText: '❄️ Slippery ice!',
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
  patchText: '🏜️ Quicksand! Slowing down…',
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
  patchText: '🛢️ Oil slick!',
  animateMover(o, t, dt, dx) {
    const ball = o.mesh.getObjectByName('ball');
    ball.rotation.z -= dx / 0.62;
    ball.position.y = 0.62 + Math.abs(Math.sin(t * 5 + o.phase)) * 0.08;
  },
};

// A rolling ball (boulder, donut): spins as it moves sideways
const rollBall = (radius, bounce = 0, speed = 5) => (o, t, dt, dx) => {
  const ball = o.mesh.getObjectByName('ball');
  ball.rotation.z -= dx / radius;
  ball.position.y = radius + Math.abs(Math.sin(t * speed + o.phase)) * bounce;
};

// ---------------------------------------------------------------------
//  Volcano
// ---------------------------------------------------------------------
const lavaRocks = variants(() => buildLavaRock(), 6);
const charred = variants(() => buildCharredTree(), 4);
const vents = variants(() => buildLavaVent(), 2);
const crystals = variants(() => buildCrystals(), 3);
const basalt = variants(() => buildBasalt(), 3);
const idols = variants(v => buildIdol(v), 3);
const magma = [variants(() => buildMagmaRock(false), 3), variants(() => buildMagmaRock(true), 2)];
const charLogs = [variants(() => buildCharredLog(false), 1), variants(() => buildCharredLog(true), 1)];
const obsidian = [variants(() => buildObsidian(1), 1), variants(() => buildObsidian(2), 1)];
const lavaWall = variants(() => buildLavaWall(), 2);
const miniVolcano = variants(() => buildMiniVolcano(), 1);
const boulder = variants(() => buildBoulder(), 2);
const lizard = variants(() => buildLizard(), 1);
const ashKicker = variants(() => buildKicker(0x7a6a70), 1);
const stoneRamp = variants(() => buildRamp({ color: 0x5a4c52, outline: 0x1a1014, stripe: 0xff7a1a, flag: 0xff3b1a }), 1);

const VOLCANO = {
  id: 'volcano',
  isNew: true,
  name: 'Volcano',
  tagline: 'Glowing lava cracks, ash in the air and rolling boulders.',
  surface: 'junk',
  emoji: '🌋',
  colors: ['#2a1630', '#b2452f', '#ffb36b'],
  fog: 0x8a4a3e,
  hemi: [0xffc9a0, 0x5a2a28],
  sun: 0xffa060,
  podium: 0x6a5a5e,
  ground: { low: LAVA.low, high: LAVA.high, texture: volcanoGroundTexture },
  piste: { color: LAVA.piste, texture: volcanoPisteTexture },
  terrain: { hill: 1.35, bump: 0.5, hump: 1.3, bank: 1.05 },
  particles: { color: 0xffa040, size: 0.11, fall: -1.4, drift: 0.7, opacity: 0.95 },
  spray: 0x8a7d80,
  clouds: 8,
  cloudColor: 0x5a4448,
  horizon: buildVolcanoHorizon,
  tree: weighted([[0.35, lavaRocks], [0.3, charred], [0.15, vents], [0.2, crystals]]),
  marker: variants(() => buildMarker(0xff5a1f, 0x1a1014), 1),
  sideFence: variants(() => buildSideFence({ color: 0x4a3a40, snow: false }), 1),
  mound: variants(() => buildMound(LAVA.mound), 1),
  house: variants(() => buildForgeHut(), 1),
  watcher: lizard,
  obstacles: {
    tree: () => { const m = basalt(); m.rotation.y = Math.random() * 6; return { mesh: m, r: 0.62, h: 99 }; },
    statue: () => { const m = idols(); m.rotation.y = (Math.random() - 0.5) * 0.6; return { mesh: m, r: 0.55, h: 99 }; },
    rock: () => (Math.random() < 0.35 ? { mesh: magma[1](), r: 0.9, h: 0.55 } : { mesh: magma[0](), r: 0.62, h: 0.5 }),
    log: double => ({ mesh: charLogs[double ? 1 : 0](), hw: 1.3, hd: double ? 0.48 : 0.25, h: double ? 0.85 : 0.48 }),
    crates: two => ({ mesh: obsidian[two ? 1 : 0](), hw: 0.36, hd: 0.36, h: two ? 1.25 : 0.62 }),
    fence: () => ({ mesh: lavaWall(), hw: 1.3, hd: 0.15, h: 0.5 }),
    big: () => ({ mesh: miniVolcano(), r: 1.35, h: 99 }),
    mover: () => ({ mesh: boulder(), r: 0.5, h: 99 }),
    kicker: () => ({ mesh: ashKicker(), hw: 1.2, hd: 1.0 }),
    ramp: () => ({ mesh: stoneRamp(), hw: 1.2, hd: 1.5 }),
    patch: (x, z, heightAt) => ({ mesh: buildIce(x, z, heightAt, lavaCrustMaterial()), hw: 2.2, hd: 3.4, slow: 0.6 }),
  },
  patchName: 'lava',
  patchText: '🔥 Sticky lava crust! Slowing down…',
  animateMover: rollBall(0.5, 0.05, 6),
};

// ---------------------------------------------------------------------
//  Candy Land
// ---------------------------------------------------------------------
const lollipops = variants(() => buildLollipop(), 6);
const canes = variants(() => buildCandyCane(), 4);
const gumTrees = variants(() => buildGumdropTree(), 5);
const sweetBushes = variants(() => buildSweetBush(), 4);
const bigLollipops = variants(() => buildLollipop(2.2), 4);
const gingers = variants(v => buildGingerbread(v % 2), 2);
const gumdrops = [variants(() => buildGumdrops(false), 4), variants(() => buildGumdrops(true), 3)];
const chocolate = [variants(() => buildChocolate(false), 3), variants(() => buildChocolate(true), 2)];
const marshmallows = [variants(() => buildMarshmallows(1), 2), variants(() => buildMarshmallows(2), 2)];
const caneFence = variants(() => buildCaneFence(), 1);
const cupcake = variants(() => buildCupcake(), 1);
const donut = variants(() => buildDonut(), 4);
const gummy = variants(() => buildGummyBear(), 4);
const frostKicker = variants(() => buildKicker(0xffe0ef), 1);
const pinkRamp = variants(() => buildRamp({ color: 0xff8fc8, outline: 0x8c2a60, stripe: 0xffffff, flag: 0x45b3ff }), 1);

const CANDYLAND = {
  id: 'candy',
  isNew: true,
  name: 'Candy Land',
  tagline: 'Frosting slopes, lollipops, gumdrops and sticky syrup.',
  surface: 'snow',
  emoji: '🍭',
  colors: ['#ff8fd0', '#ffc8ea', '#fff4fb'],
  fog: 0xffd9ef,
  hemi: [0xfff0f8, 0xd99ac0],
  sun: 0xfff0e0,
  podium: 0xffc2e0,
  ground: { low: CANDY.low, high: CANDY.high, texture: candyGroundTexture },
  piste: { color: CANDY.piste, texture: candyPisteTexture },
  terrain: { hill: 1.3, bump: 0.35, hump: 1.4, bank: 1.1 },
  particles: { color: 0xffffff, size: 0.1, fall: 0.9, drift: 0.5, opacity: 0.9 },
  spray: 0xfff0f7,
  clouds: 14,
  cloudColor: 0xffe6f4,
  horizon: buildCandyHorizon,
  tree: weighted([[0.3, lollipops], [0.2, canes], [0.3, gumTrees], [0.2, sweetBushes]]),
  marker: variants(() => buildMarker(0xff4fa3, 0xffffff), 1),
  sideFence: variants(() => buildCaneFence(), 1),
  mound: variants(() => buildMound(CANDY.mound), 1),
  house: variants(() => buildGingerHouse(), 1),
  watcher: gummy,
  obstacles: {
    tree: () => { const m = bigLollipops(); m.rotation.y = (Math.random() - 0.5) * 0.8; return { mesh: m, r: 0.55, h: 99 }; },
    statue: () => { const m = gingers(); m.rotation.y = (Math.random() - 0.5) * 0.6; return { mesh: m, r: 0.55, h: 99 }; },
    rock: () => (Math.random() < 0.35 ? { mesh: gumdrops[1](), r: 0.9, h: 0.55 } : { mesh: gumdrops[0](), r: 0.62, h: 0.55 }),
    log: double => ({ mesh: chocolate[double ? 1 : 0](), hw: 1.3, hd: double ? 0.48 : 0.25, h: double ? 0.85 : 0.48 }),
    crates: two => ({ mesh: marshmallows[two ? 1 : 0](), hw: 0.36, hd: 0.36, h: two ? 1.25 : 0.62 }),
    fence: () => ({ mesh: caneFence(), hw: 1.3, hd: 0.12, h: 0.55 }),
    big: () => ({ mesh: cupcake(), r: 1.3, h: 99 }),
    mover: () => ({ mesh: donut(), r: 0.5, h: 99 }),
    kicker: () => ({ mesh: frostKicker(), hw: 1.2, hd: 1.0 }),
    ramp: () => ({ mesh: pinkRamp(), hw: 1.2, hd: 1.5 }),
    patch: (x, z, heightAt) => ({ mesh: buildIce(x, z, heightAt, syrupMaterial()), hw: 2.2, hd: 3.4, slow: 0.55 }),
  },
  patchName: 'syrup',
  patchText: '🍯 Sticky syrup! Slowing down…',
  animateMover: rollBall(0.5, 0.25, 4),
};

// ---------------------------------------------------------------------
//  City Rooftops
// ---------------------------------------------------------------------
const antennas = variants(() => buildAntenna(), 3);
const dishes = variants(() => buildDish(), 2);
const plants = variants(() => buildPlantPot(), 4);
const skylights = variants(() => buildSkylight(), 1);
const acDecor = variants(() => buildACUnits(1), 1);
const chimneys = variants(() => buildChimney(), 3);
const ventsCity = variants(v => buildVent(v), 3);
const domes = [variants(() => buildRoofDomes(false), 1), variants(() => buildRoofDomes(true), 1)];
const copper = [variants(() => buildCopperPipe(false), 1), variants(() => buildCopperPipe(true), 1)];
const acUnits = [variants(() => buildACUnits(1), 2), variants(() => buildACUnits(2), 2)];
const railing = variants(() => buildRailing(), 1);
const tank = variants(() => buildWaterTank(), 1);
const pigeon = variants(() => buildPigeon(), 1);
const cat = variants(() => buildCat(), 4);
const plankRamp = variants(() => buildPlankKicker(), 1);
const roofRamp = variants(() => buildRamp({ color: 0x9aa3ad, outline: 0x2e343c, stripe: 0xff8a3d, flag: 0x45b3ff }), 1);

const CITY_ROOFS = {
  id: 'city',
  isNew: true,
  name: 'City Rooftops',
  tagline: 'Sunset slide over the roofs: chimneys, pigeons and puddles.',
  surface: 'junk',
  emoji: '🏙️',
  colors: ['#2b3a78', '#ff7a59', '#ffd28a'],
  fog: 0xf0a07a,
  hemi: [0xffe0c8, 0x6a4a5a],
  sun: 0xffb070,
  podium: 0x8a96a6,
  ground: { low: CITY.low, high: CITY.high, texture: roofGroundTexture },
  piste: { color: CITY.piste, texture: roofPisteTexture },
  terrain: { hill: 1.1, bump: 0.3, hump: 1.0, bank: 0.9 },
  particles: { color: 0xffe0c0, size: 0.07, fall: 0.35, drift: 1.4, opacity: 0.7 },
  spray: 0xd8dce4,
  clouds: 10,
  cloudColor: 0xffc0a0,
  horizon: buildSkyline,
  tree: weighted([[0.2, antennas], [0.15, dishes], [0.25, plants], [0.15, skylights], [0.25, acDecor]]),
  marker: variants(() => buildMarker(0xffc531, 0x2e343c), 1),
  sideFence: variants(() => buildSideFence({ color: 0x6f7c8c, snow: false }), 1),
  mound: variants(() => buildMound(CITY.mound), 1),
  house: variants(() => buildRoofShed(), 1),
  watcher: cat,
  obstacles: {
    tree: () => { const m = chimneys(); m.rotation.y = (Math.random() - 0.5) * 0.4; return { mesh: m, r: 0.6, h: 99 }; },
    statue: () => { const m = ventsCity(); return { mesh: m, r: 0.5, h: 99 }; },
    rock: () => (Math.random() < 0.35 ? { mesh: domes[1](), r: 0.9, h: 0.55 } : { mesh: domes[0](), r: 0.62, h: 0.55 }),
    log: double => ({ mesh: copper[double ? 1 : 0](), hw: 1.3, hd: double ? 0.48 : 0.25, h: double ? 0.85 : 0.48 }),
    crates: two => ({ mesh: acUnits[two ? 1 : 0](), hw: 0.38, hd: 0.34, h: two ? 1.25 : 0.62 }),
    fence: () => ({ mesh: railing(), hw: 1.3, hd: 0.12, h: 0.6 }),
    big: () => ({ mesh: tank(), r: 1.3, h: 99 }),
    mover: () => ({ mesh: pigeon(), r: 0.45, h: 99 }),
    kicker: () => ({ mesh: plankRamp(), hw: 1.0, hd: 1.0 }),
    ramp: () => ({ mesh: roofRamp(), hw: 1.2, hd: 1.5 }),
    patch: (x, z, heightAt) => ({ mesh: buildIce(x, z, heightAt, puddleMaterial()), hw: 2.2, hd: 3.4, slip: 0.2 }),
  },
  patchName: 'puddle',
  patchText: '💧 Slippery puddle!',
  animateMover(o, t, dt) {
    const goingRight = Math.cos(t * o.freq + o.phase) > 0;
    const face = goingRight ? Math.PI / 2 : -Math.PI / 2;
    o.mesh.rotation.y += (face - o.mesh.rotation.y) * Math.min(1, dt * 6);
    const body = o.mesh.getObjectByName('body');
    body.rotation.x = Math.sin(t * 14 + o.phase) * 0.12; // head-bobbing walk
    body.position.y = Math.abs(Math.sin(t * 14 + o.phase)) * 0.04;
    const flap = Math.sin(t * 22) > 0.6 ? 0.9 : 0.1;
    o.mesh.getObjectByName('wingL').rotation.z = flap;
    o.mesh.getObjectByName('wingR').rotation.z = -flap;
  },
};

// ---------------------------------------------------------------------
//  Moon
// ---------------------------------------------------------------------
const moonRocks = variants(() => buildMoonRock(), 6);
const craters = variants(() => buildCrater(), 4);
const flags = variants(() => buildMoonFlag(), 1);
const spiresDecor = variants(() => buildCrystalSpire(), 4);
const spires = variants(() => buildCrystalSpire(2.4), 3);
const rockets = variants(v => buildRocket(v), 3);
const panels = [variants(() => buildSolarPanel(false), 1), variants(() => buildSolarPanel(true), 1)];
const supplies = [variants(() => buildSupplyCrates(1), 2), variants(() => buildSupplyCrates(2), 2)];
const laser = variants(() => buildLaserFence(), 1);
const lander = variants(() => buildLander(), 1);
const alien = variants(() => buildAlien(), 1);
const dustKicker = variants(() => buildKicker(0xc9cbd6), 1);
const spaceRamp = variants(() => buildRamp({ color: 0xdfe3ee, outline: 0x3a3e5a, stripe: 0x45b3ff, flag: 0xff4fa3 }), 1);

const MOONWORLD = {
  id: 'moon',
  isNew: true,
  name: 'The Moon',
  tagline: 'Low gravity: jump extra high over craters, rockets and aliens!',
  surface: 'sand',
  emoji: '🌙',
  colors: ['#03041a', '#12173d', '#2a2f5e'],
  fog: 0x2a2f52,
  hemi: [0xd8deff, 0x4a4a6a],
  sun: 0xffffff,
  podium: 0xb8bbc8,
  gravity: 0.6,
  ground: { low: MOON.low, high: MOON.high, texture: moonGroundTexture },
  piste: { color: MOON.piste, texture: moonPisteTexture },
  terrain: { hill: 1.2, bump: 0.45, hump: 1.5, bank: 1.0 },
  particles: { color: 0xdde2ff, size: 0.07, fall: 0.15, drift: 0.25, opacity: 0.7 },
  spray: 0xd8dae4,
  clouds: 0,
  horizon: buildMoonHorizon,
  tree: weighted([[0.35, moonRocks], [0.2, craters], [0.1, flags], [0.35, spiresDecor]]),
  marker: variants(() => buildMarker(0x45b3ff, 0xffffff), 1),
  sideFence: variants(() => buildSideFence({ color: 0x9aa0b8, snow: false }), 1),
  mound: variants(() => buildMound(MOON.mound), 1),
  house: variants(() => buildMoonBase(), 1),
  watcher: alien,
  obstacles: {
    tree: () => { const m = spires(); m.rotation.y = Math.random() * 6; return { mesh: m, r: 0.55, h: 99 }; },
    statue: () => { const m = rockets(); m.rotation.y = Math.random() * 6; return { mesh: m, r: 0.55, h: 99 }; },
    rock: () => { const m = moonRocks(); return m.children.length > 3 ? { mesh: m, r: 0.9, h: 0.55 } : { mesh: m, r: 0.62, h: 0.5 }; },
    log: double => ({ mesh: panels[double ? 1 : 0](), hw: 1.3, hd: double ? 0.48 : 0.25, h: double ? 0.88 : 0.48 }),
    crates: two => ({ mesh: supplies[two ? 1 : 0](), hw: 0.36, hd: 0.36, h: two ? 1.25 : 0.62 }),
    fence: () => ({ mesh: laser(), hw: 1.3, hd: 0.12, h: 0.6 }),
    big: () => ({ mesh: lander(), r: 1.3, h: 99 }),
    mover: () => ({ mesh: alien(), r: 0.45, h: 99 }),
    kicker: () => ({ mesh: dustKicker(), hw: 1.2, hd: 1.0 }),
    ramp: () => ({ mesh: spaceRamp(), hw: 1.2, hd: 1.5 }),
    patch: (x, z, heightAt) => ({ mesh: buildIce(x, z, heightAt, moonIceMaterial()), hw: 2.2, hd: 3.4, slip: 0.2 }),
  },
  patchName: 'moonice',
  patchText: '🧊 Moon ice! Slippery!',
  animateMover(o, t) {
    const body = o.mesh.getObjectByName('body');
    const hop = Math.abs(Math.sin(t * 3.4 + o.phase));
    body.position.y = hop * 0.6;
    body.scale.set(1 + (1 - hop) * 0.15, 1 - (1 - hop) * 0.15, 1 + (1 - hop) * 0.15);
    o.mesh.rotation.y = Math.sin(t * 1.7 + o.phase) * 0.6;
  },
};

export const WORLDS = { snow: SNOW, dunes: DUNES, junk: JUNKYARD, volcano: VOLCANO, candy: CANDYLAND, city: CITY_ROOFS, moon: MOONWORLD };
export const WORLD_LIST = [SNOW, DUNES, JUNKYARD, VOLCANO, CANDYLAND, CITY_ROOFS, MOONWORLD];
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
