// The menu, and starting a ride.
//
// Menu (mode, world, sled and riders) and switching to the ride.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { createDad, createEmmy } from './characters.js';
import { toon } from './toon.js';
import { createRide, nextMilestone, previousMilestone, LEVEL_EVERY, SLED_SIZES, DIFFICULTIES } from './ride.js';
import { createNameplate, PLATE_FONT } from './nameplate.js';
import { WORLD_LIST, worldById } from './worlds.js';
import { createPipeline, QUALITY } from './gfx/pipeline.js';
import { env, applyMood, moodOf } from './gfx/env.js';
import { buildSky } from './gfx/sky.js';
import { createWeather } from './gfx/particles.js';
import { enhanceSurface, surfaceTime } from './surface.js';
import { SLEDS, sledById, ABILITIES, pips, fit } from './sleds.js';
import { sound } from './sound.js';
import { createTitle } from './title.js';
import { countdownHTML } from './countdown.js';
import { applyPose, createIdler } from './idle.js';
import { t, list, lang, setLang, applyStatic, worldText, sledText, abilityLabel } from './i18n.js';

const $ = id => document.getElementById(id);
const load = (key, fallback) => { try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return { ...fallback }; } };
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

let title = null; // the title screen, while it's showing

// ---------- renderer, scene, camera ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true }); // stencil: used to draw the cracks
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping; // keep colors bright and punchy, cartoon style

// Turns the 3D scene into the finished picture: outlines, glow, sunbeams, colors...
const gfx = createPipeline(renderer);
const QUALITY_KEY = 'slideRush.quality';
gfx.setQuality(localStorage.getItem(QUALITY_KEY) || 'high');

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd6eeff, 18, 75);
scene.add(buildSky());

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 900);
camera.position.set(0.3, 1.75, 7.2);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.85, 0.4);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 3;
controls.maxDistance = 10;
controls.maxPolarAngle = Math.PI * 0.49;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.5;

// ---------- light ----------
const hemi = new THREE.HemisphereLight(0xe8f4ff, 0xb8c8e0, 1.3);
scene.add(hemi);
// A light from behind makes a bright edge around the characters ("rim light")
const rim = new THREE.DirectionalLight(0xcfe6ff, 1.4);
rim.position.set(-3, 4, -6);
scene.add(rim);
const sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
sun.position.set(4, 8, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
sun.shadow.bias = -0.0005;
scene.add(sun);

// ---------- the world around the podium (changes with the chosen world) ----------
const PODIUM = { snow: 0xd6e5f8, dunes: 0xe8c48a, junk: 0xa3a9b2 };
const podium = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.35, 0.12, 56), toon(0xd6e5f8, { outlineColor: 0x8aa6cf, thickness: 0.003 }));
podium.position.y = 0.06;
podium.receiveShadow = true;
scene.add(podium);
let backdrop = null;

// a second, wider step under the podium, with a glowing ring around it
const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.8, 0.07, 64), podium.material);
step2.position.y = 0.03;
step2.receiveShadow = true;
const glowRing = new THREE.Mesh(new THREE.TorusGeometry(2.37, 0.03, 8, 90), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(2) }));
glowRing.material.userData.outlineParameters = { visible: false };
glowRing.rotation.x = -Math.PI / 2;
glowRing.position.y = 0.075;
scene.add(step2, glowRing);

let weather = null, menuMood = null;
/** The colors of the light in the menu (called again when you come back from a ride) */
function menuLight() { if (!title && !ride) applyMood(menuMood, { scene, hemi, sun, rim }); }

function buildBackdrop(W) {
  if (backdrop) {
    scene.remove(backdrop);
    backdrop.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); o.userData.dispose?.(); if (o.isInstancedMesh) o.dispose(); });
  }
  backdrop = new THREE.Group();
  // here you look straight ahead (not down a mountain), so the sky starts at the horizon
  menuMood = { ...moodOf(W), band: [-0.02, 0.16, 0.5], flare: 0, el: 0.24, az: -0.6, rays: 0.12, bloom: 0.35, scatter: 0.1, mist: 0.3, sunPow: 2.2, hemiPow: 1.05, sat: 1.18 };
  applyMood(menuMood, { scene, hemi, sun, rim });
  const pc = PODIUM[W.id] ?? W.podium ?? W.ground.high;
  podium.material = toon(pc, { outlineColor: new THREE.Color(pc).multiplyScalar(0.55).getHex(), thickness: 0.003 });
  step2.material = podium.material;

  const ground = new THREE.Mesh(new THREE.CircleGeometry(170, 64), enhanceSurface(toon(W.ground.high, { outline: false }).clone(), W.id));
  ground.userData.own = true;
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  backdrop.add(ground);
  // trees (or cacti, or junk) in a ring around the podium
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + Math.random() * 0.2;
    const d = 7.5 + Math.random() * 12;
    const t = W.tree();
    t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    t.scale.setScalar(0.8 + Math.random() * 1.1);
    t.rotation.y = Math.random() * Math.PI;
    t.traverse(m => { m.castShadow = true; });
    backdrop.add(t);
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2, d = 4 + Math.random() * 8;
    const m = W.mound();
    m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    m.scale.set(0.6 + Math.random(), 0.5 + Math.random() * 0.4, 0.6 + Math.random());
    backdrop.add(m);
  }
  const house = W.house();
  house.position.set(-7.5, 0, -9);
  house.rotation.y = 0.5;
  backdrop.add(house);
  for (const [x, z, ry] of [[3.2, -1.6, -0.6], [-3.4, 1.4, 0.9]]) {
    const w = W.watcher();
    w.position.set(x, 0, z);
    w.rotation.y = ry;
    backdrop.add(w);
  }
  // mountains on the horizon
  const far = W.horizon();
  for (const o of [...far.children]) if (o.isMesh && o.position.y > 80) far.remove(o); // (the sky has its own sun)
  far.scale.set(1, 0.75, 1);
  backdrop.add(far);
  // a thick forest behind the first trees
  for (const proto of W.forest?.() ?? []) {
    const src = proto.children[0], n = 130, m = new THREE.InstancedMesh(src.geometry, src.material, n), o = new THREE.Object3D();
    m.userData.own = true;
    m.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, d = 19 + Math.random() ** 1.3 * 90;
      o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      o.rotation.y = a * 9;
      o.scale.setScalar(1.1 + Math.random() * 1.3);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    backdrop.add(m);
  }
  scene.add(backdrop);
  weather?.dispose();
  const P = W.particles;
  weather = createWeather(scene, { count: gfx.quality.weather * 0.4 | 0, color: P.color, size: P.size * 0.6, fall: P.fall * 0.5, drift: P.drift * 0.6, opacity: P.opacity ?? 0.9, flakes: W.id === 'snow', box: [34, 16, 40] });
}

// ---------- the characters ----------
const dad = createDad();
dad.position.set(-0.55, 0.12, -0.2);
dad.rotation.y = 0.15;
const emmy = createEmmy();
emmy.position.set(0.55, 0.12, -0.05);
emmy.rotation.y = -0.2;
// In the menu they don't get shadows on themselves (the shadow of a head on a shoulder looks like a stain)
for (const ch of [dad, emmy]) ch.traverse(m => { m.receiveShadow = false; });
scene.add(dad, emmy);
const characters = { dad, emmy };

const RIDER_COLORS = { dad: '#2f6bff', emmy: '#ff4fa3' };
const plates = {};
for (const id of ['dad', 'emmy']) {
  plates[id] = createNameplate(RIDER_COLORS[id]);
  plates[id].group.scale.setScalar(0.5);
  scene.add(plates[id].group);
}

// A layered "you're riding" circle under each chosen rider: a soft glow, a thick cartoon ring
// with a dark outline, a dashed outer ring turning the other way, and sparkles rising up.
function ringTexture(color, kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const C = 128;
  if (kind === 'glow') {
    const grad = g.createRadialGradient(C, C, 10, C, C, 128);
    grad.addColorStop(0, `${color}00`);
    grad.addColorStop(0.55, `${color}55`);
    grad.addColorStop(0.8, `${color}aa`);
    grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  } else if (kind === 'band') {
    const ring = (r, w, style) => { g.beginPath(); g.arc(C, C, r, 0, Math.PI * 2); g.lineWidth = w; g.strokeStyle = style; g.stroke(); };
    ring(96, 30, '#1b1238');              // dark outline
    ring(96, 22, color);                  // the colored band
    ring(102, 5, 'rgba(255,255,255,0.75)'); // light edge on the outside
    ring(90, 3, 'rgba(0,0,0,0.18)');      // shade on the inside
    // little white ticks around the band, like a dial
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(C + Math.cos(a) * 90, C + Math.sin(a) * 90);
      g.lineTo(C + Math.cos(a) * 101, C + Math.sin(a) * 101);
      g.stroke();
    }
  } else { // dashes on the outside, plus four arrow tips pointing inward
    g.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.arc(C, C, 120, a, a + 0.14);
      g.lineWidth = 10; g.strokeStyle = '#1b1238'; g.stroke();
      g.lineWidth = 5; g.strokeStyle = i % 2 ? '#ffffff' : color; g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      g.save();
      g.translate(C + Math.cos(a) * 108, C + Math.sin(a) * 108);
      g.rotate(a + Math.PI / 2);
      g.beginPath(); g.moveTo(-11, -6); g.lineTo(11, -6); g.lineTo(0, 9); g.closePath();
      g.fillStyle = '#ffd23f'; g.fill();
      g.lineWidth = 4; g.strokeStyle = '#1b1238'; g.stroke();
      g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
const rings = {};
for (const id of ['dad', 'emmy']) {
  const group = new THREE.Group();
  const layer = (kind, size, y) => {
    const mat = new THREE.MeshBasicMaterial({ map: ringTexture(RIDER_COLORS[id], kind), transparent: true, depthWrite: false });
    mat.userData.outlineParameters = { visible: false };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    group.add(m);
    return m;
  };
  const glow = layer('glow', 1.5, 0.002);
  const band = layer('band', 1.12, 0.006);
  const dash = layer('dash', 1.45, 0.004);
  // sparkles that float up from the ring
  const sparkMat = toon(0xffffff, { emissive: new THREE.Color(RIDER_COLORS[id]).multiplyScalar(0.6).getHex(), outline: false });
  const sparks = Array.from({ length: 7 }, (_, i) => {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), sparkMat);
    sp.userData = { a: (i / 7) * Math.PI * 2, off: i / 7 };
    group.add(sp);
    return sp;
  });
  group.position.set(characters[id].position.x, 0.123, characters[id].position.z);
  scene.add(group);
  rings[id] = { group, glow, band, dash, sparks, on: 0 };
}

// ---------- saved choices ----------
const GIFT_BEST_KEY = 'slideRush.giftBest2'; // a new list: there are far fewer gifts than before
localStorage.removeItem('slideRush.giftBest');
const NAMES_KEY = 'slideRush.names', BEST_KEY = 'slideRush.best', SLEDS_KEY = 'slideRush.sleds', PREFS_KEY = 'slideRush.prefs', WALLET_KEY = 'slideRush.gifts';
const defaultNames = { dad: 'Papa', emmy: 'Emmy' };
const names = load(NAMES_KEY, defaultNames);
const nameOf = id => names[id] || defaultNames[id];
const best = load(BEST_KEY, {});
// Everyone starts on the Wooden Sled each time the game opens (a choice lasts until the page closes)
const sledChoice = { dad: 'classic', emmy: 'classic', together: 'classic' };
localStorage.removeItem(SLEDS_KEY);
const prefs = load(PREFS_KEY, { world: 'snow', mode: 'solo', rider: 'dad', front: 'emmy' });
let wallet = Number(localStorage.getItem(WALLET_KEY) || 0);
const giftBest = load(GIFT_BEST_KEY, {}); // most gifts in one ride, per world and rider

let mode = 'duo'; // the game always opens in Duo
let selectedRider = prefs.rider;
let worldId = 'snow'; // the game always opens with the snow world
let frontRider = prefs.front === 'dad' ? 'dad' : 'emmy'; // Together: who sits in front
let duoTarget = 'dad'; // in Duo: whose sled the picker changes
let difficulty = 'medium'; // the game always opens on Medium
const savePrefs = () => save(PREFS_KEY, { world: worldId, mode, rider: selectedRider, front: frontRider });

// Best distance: per world, and per solo rider or team mode
// Every difficulty has its own records. Hard has no prefix, so records from before count as Hard.
const levelPrefix = () => (difficulty === 'hard' ? '' : `${difficulty}:`);
const distKey = (w, who) => levelPrefix() + (w === 'snow' ? who : `${w}.${who}`);
const bestKey = () => distKey(worldId, mode === 'solo' ? selectedRider : mode);
const bestFor = (w, who) => best[distKey(w, who)] || 0;
const giftKey = () => `${levelPrefix()}${worldId}.${mode === 'solo' ? selectedRider : mode}`;
const giftBestFor = (w, who) => giftBest[`${levelPrefix()}${w}.${who}`] || 0;

// ---------- sled pictures: each sled is drawn once in 3D and saved as a small image ----------
const sledThumbs = (() => {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(200, 140);
  const fx = new OutlineEffect(r, { defaultThickness: 0.006 });
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0xb8c8e0, 1.5));
  const d = new THREE.DirectionalLight(0xffffff, 2.2);
  d.position.set(-3, 5, -4);
  sc.add(d);
  const cam = new THREE.PerspectiveCamera(28, 200 / 140, 0.1, 50);
  const out = {};
  const size = new THREE.Vector3(), center = new THREE.Vector3();
  for (const s of SLEDS) {
    const m = s.build({ length: 1.4, width: 0.52 });
    const holder = new THREE.Group();
    holder.add(m);
    holder.rotation.y = 0.95;
    sc.add(holder);
    const box = new THREE.Box3().setFromObject(holder);
    box.getSize(size); box.getCenter(center);
    const dist = Math.max(size.x, size.z * 0.9, size.y * 1.4) * 1.65;
    cam.position.set(center.x - dist * 0.55, center.y + dist * 0.5, center.z - dist * 0.75);
    cam.lookAt(center);
    fx.render(sc, cam);
    out[s.id] = r.domElement.toDataURL();
    sc.remove(holder);
  }
  r.dispose();
  return out;
})();

// ---------- 3D sled preview in front of the riders ----------
const previews = {}; // who -> { group, id, pop }
function showSledPreviews() {
  const wanted = mode === 'together' ? ['together'] : mode === 'duo' ? ['dad', 'emmy'] : [selectedRider];
  for (const who of Object.keys(previews)) {
    if (!wanted.includes(who) || previews[who].id !== sledChoice[who] || previews[who].mode !== mode) {
      scene.remove(previews[who].group);
      previews[who].group.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
      delete previews[who];
    }
  }
  for (const who of wanted) {
    if (previews[who]) continue;
    const def = sledById(sledChoice[who]);
    const group = new THREE.Group();
    const m = def.build(SLED_SIZES[mode === 'duo' ? 'dad' : who]); // Duo: two sleds of the same size
    m.scale.setScalar(0.78); // a bit smaller, so it does not hide the riders
    m.traverse(o => { if (o.isMesh) o.castShadow = true; });
    group.add(m);
    const x = who === 'together' ? 0 : characters[who].position.x * (mode === 'solo' ? 0.4 : 1.15);
    group.position.set(x, 0.12, who === 'together' ? 1.35 : 1.25);
    group.userData.baseRot = Math.PI + (who === 'together' ? 0.9 : who === 'dad' ? 0.35 : -0.35) * (mode === 'solo' ? 0.4 : 1);
    group.rotation.y = group.userData.baseRot;
    scene.add(group);
    previews[who] = { group, id: def.id, mode, pop: 0 };
  }
}

// ---------- names (editable, remembered in the browser) ----------
function showName(id) {
  plates[id].setName(nameOf(id));
  document.querySelector(`.card[data-character="${id}"] .avatar`).textContent = nameOf(id).charAt(0).toUpperCase();
  refreshFront();
  refreshSledPicker();
}
const idlers = { dad: createIdler(false, 3), emmy: createIdler(true, 8) }; // they take turns making a little move

document.querySelectorAll('.card').forEach(card => {
  const id = card.dataset.character;
  const input = card.querySelector('.name');
  input.value = names[id];
  input.addEventListener('input', () => { names[id] = input.value.trim(); showName(id); save(NAMES_KEY, names); });
  input.addEventListener('blur', () => { // an empty name falls back to the default
    if (!input.value.trim()) { input.value = defaultNames[id]; names[id] = defaultNames[id]; showName(id); save(NAMES_KEY, names); }
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
  card.addEventListener('click', e => {
    if (mode === 'solo') selectRider(id);
    if (mode === 'duo') { duoTarget = id; refreshSledPicker(); }
    if (e.target !== input) { idlers[id].start('wave'); sound.play('click'); } // wave hello
  });
  // Cards tilt toward the mouse, with a shine that follows it
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    card.style.setProperty('--ry', `${(px - 0.5) * 8}deg`);
    card.style.setProperty('--rx', `${(0.5 - py) * 8}deg`);
    card.style.setProperty('--mx', `${px * 100}%`);
    card.style.setProperty('--my', `${py * 100}%`);
  });
  card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
});
document.fonts?.load(PLATE_FONT).then(() => { plates.dad.setName(nameOf('dad')); plates.emmy.setName(nameOf('emmy')); });

// ---------- game modes ----------
const K = k => `<kbd>${k}</kbd>`;
// left, right, faster, brake, jump
const TOGETHER_KEYS = { dad: ['A', 'D', 'W', 'S', 'Space'], emmy: ['←', '→', '↑', '↓', 'Num 0'] };
const MODES = {
  solo: {
    get title() { return t('soloTitle'); },
    get desc() { return t('soloDesc'); },
    get keys() {
      const k = `${K('WASD')}<span class="sep">${t('or')}</span>${K(t('arrows'))}<span class="sep">·</span>${K('Space')}/${K('Num 0')} ${t('jumpW')}`;
      return { dad: k, emmy: k };
    },
  },
  duo: {
    get title() { return t('duoTitle'); },
    get desc() { return t('duoDesc'); },
    get keys() {
      return {
        dad: `${K('W')}${K('A')}${K('S')}${K('D')}<span class="sep">+</span>${K('Space')} ${t('jumpW')}`,
        emmy: `${K('←')}${K('↑')}${K('↓')}${K('→')}<span class="sep">+</span>${K('Num 0')} ${t('jumpW')}`,
      };
    },
  },
  together: {
    get title() { return t('togetherTitle'); },
    get desc() { return t('togetherDesc'); },
    get keys() {
      const k = id => {
        const [l, r, up, down, jump] = TOGETHER_KEYS[id];
        return id === frontRider
          ? `${K(up)}${K(down)} ${t('speedW')}<span class="sep">·</span>${K(l)}${K(r)} ${t('lean')}<span class="sep">·</span>${K(jump)} ${t('jumpW')}`
          : `${K(l)}${K(r)} ${t('steerW')}<span class="sep">·</span>${K(jump)} ${t('jumpW')}`;
      };
      return { dad: k('dad'), emmy: k('emmy') };
    },
  },
};

function selectRider(id) {
  selectedRider = id;
  savePrefs();
  refreshCards();
  refreshSledPicker();
  refreshWorldTiles();
  showSledPreviews();
}
function refreshCards() {
  document.querySelectorAll('.card').forEach(c => {
    const id = c.dataset.character;
    const on = mode !== 'solo' || id === selectedRider;
    c.classList.toggle('selected', on);
    c.classList.toggle('dimmed', !on);
    c.querySelector('.keys').innerHTML = MODES[mode].keys[id];
    c.querySelector('.badge').textContent = mode === 'solo' ? (on ? t('riding') : t('tapToRide')) : mode === 'together' ? t(id === frontRider ? 'inFront' : 'inBack') : (id === 'dad' ? t('player1') : t('player2'));
    const who = mode === 'together' ? 'together' : id;
    const s = sledById(sledChoice[who]);
    c.querySelector('.card-sled').innerHTML = on ? `<img src="${sledThumbs[s.id]}" alt="">${sledText(s, 'name')}` : '';
    const b = mode === 'solo' ? bestFor(worldId, id) : bestFor(worldId, mode);
    const gb = mode === 'solo' ? giftBestFor(worldId, id) : giftBestFor(worldId, mode);
    c.querySelector('.card-best').innerHTML = (b ? `<span>🏆 <b>${b}</b> m</span>` : '') + (gb ? `<span>🎁 <b>${gb}</b></span>` : '');
  });
}
const modeIndicator = document.querySelector('.mode-indicator');
function moveIndicator() {
  const btn = document.querySelector(`.mode[data-mode="${mode}"]`);
  modeIndicator.style.width = `${btn.offsetWidth}px`;
  modeIndicator.style.transform = `translateX(${btn.offsetLeft}px)`;
  const tab = document.querySelector('.tab.selected');
  const ti = document.querySelector('.tab-indicator');
  ti.style.width = `${tab.offsetWidth}px`;
  ti.style.transform = `translateX(${tab.offsetLeft}px)`;
}
// Together: choose who sits in front
function refreshFront() {
  document.querySelectorAll('.front-btn').forEach(b => {
    b.textContent = nameOf(b.dataset.front);
    b.classList.toggle('selected', b.dataset.front === frontRider);
    b.setAttribute('aria-pressed', b.dataset.front === frontRider);
  });
}
document.querySelectorAll('.front-btn').forEach(b => b.addEventListener('click', () => {
  frontRider = b.dataset.front;
  sound.play('select');
  savePrefs();
  refreshFront();
  refreshCards();
}));
// Easy, Medium or Hard (the records on the screen change with it)
function setDifficulty(d) {
  difficulty = DIFFICULTIES[d] ? d : 'medium';
  document.querySelectorAll('.diff-btn').forEach(b => {
    b.classList.toggle('selected', b.dataset.diff === difficulty);
    b.setAttribute('aria-pressed', b.dataset.diff === difficulty);
  });
  refreshCards();
  refreshWorldTiles();
}
document.querySelectorAll('.diff-btn').forEach(b => b.addEventListener('click', () => { sound.play('select'); setDifficulty(b.dataset.diff); }));
function setMode(m) {
  mode = m;
  savePrefs();
  document.body.dataset.mode = m;
  document.querySelectorAll('.mode').forEach(b => b.classList.toggle('selected', b.dataset.mode === m));
  $('mode-title').textContent = MODES[m].title;
  $('mode-desc').textContent = MODES[m].desc;
  refreshFront();
  moveIndicator();
  refreshCards();
  refreshSledPicker();
  refreshWorldTiles();
  showSledPreviews();
}
document.querySelectorAll('.mode').forEach(btn => btn.addEventListener('click', () => { sound.play('select'); setMode(btn.dataset.mode); }));

// ---------- tabs: World / Sled ----------
function setTab(t) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('selected', b.dataset.tab === t));
  document.querySelectorAll('.tab-page').forEach(p => { p.hidden = p.dataset.page !== t; });
  moveIndicator();
}
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { sound.play('tab'); setTab(b.dataset.tab); }));

// ---------- world picker ----------
const WORLD_ART = {
  snow: `<svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMax slice">
    <path d="M0 64 L38 26 L60 44 L98 8 L140 50 L166 30 L200 58 V90 H0Z" fill="#cfe0f7"/>
    <path d="M98 8 L84 24 L93 21 L100 27 L108 20Z M38 26 L30 35 L37 33 L43 36Z M166 30 L158 39 L165 37 L172 40Z" fill="#fff"/>
    <path d="M0 78 Q60 62 120 72 T200 70 V90 H0Z" fill="#f4f9ff"/>
    <g fill="#2e8a5c"><path d="M22 76 l8 -20 l8 20z"/><path d="M34 80 l6 -15 l6 15z"/><path d="M160 74 l9 -22 l9 22z"/><path d="M178 78 l6 -14 l6 14z"/></g>
    <g fill="#fff"><path d="M27 64 l3 -8 l3 8z"/><path d="M166 61 l3 -9 l3 9z"/></g></svg>`,
  dunes: `<svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMax slice">
    <circle cx="150" cy="26" r="14" fill="#fff2b0"/>
    <path d="M0 60 Q40 36 90 58 T200 52 V90 H0Z" fill="#e9b26c"/>
    <rect x="22" y="44" width="34" height="22" fill="#c0643c"/><rect x="22" y="50" width="34" height="4" fill="#e0905e"/>
    <path d="M0 76 Q70 56 140 72 T200 70 V90 H0Z" fill="#f6d39a"/>
    <g fill="#3c9a5f"><rect x="150" y="48" width="8" height="28" rx="4"/><rect x="142" y="56" width="6" height="12" rx="3"/><rect x="160" y="52" width="6" height="12" rx="3"/><rect x="146" y="64" width="6" height="4"/><rect x="156" y="62" width="6" height="4"/></g></svg>`,
  junk: `<svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMax slice">
    <rect x="160" y="10" width="9" height="56" fill="#9a4a35"/>
    <path d="M0 70 L40 30 L80 68Z" fill="#8a7865"/><path d="M60 72 L110 22 L160 72Z" fill="#7a6b5e"/>
    <rect x="96" y="36" width="12" height="9" fill="#2f8fd6" transform="rotate(-12 100 40)"/><rect x="34" y="44" width="10" height="8" fill="#f2b632"/><rect x="120" y="50" width="11" height="8" fill="#d9533b"/>
    <path d="M0 80 Q100 66 200 78 V90 H0Z" fill="#b49c80"/>
    <circle cx="40" cy="74" r="9" fill="#2b2d33"/><circle cx="40" cy="74" r="4" fill="#5d636e"/></svg>`,
  volcano: `<svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMax slice">
    <g fill="#6a5458" opacity=".9"><circle cx="112" cy="12" r="9"/><circle cx="124" cy="6" r="11"/><circle cx="104" cy="4" r="7"/></g>
    <path d="M40 90 L92 26 L128 26 L180 90Z" fill="#4a3238"/>
    <path d="M92 26 L128 26 L122 33 L98 33Z" fill="#ffb040"/>
    <path d="M108 30 Q104 50 112 60 Q118 72 110 90 L118 90 Q126 70 120 58 Q114 48 116 30Z" fill="#ff6a1a"/>
    <path d="M0 80 Q60 70 120 80 T200 76 V90 H0Z" fill="#3b2f36"/>
    <g fill="#ffa040"><circle cx="30" cy="40" r="2"/><circle cx="60" cy="22" r="1.6"/><circle cx="160" cy="34" r="2"/><circle cx="176" cy="14" r="1.5"/></g></svg>`,
  candy: `<svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMax slice">
    <path d="M0 70 Q30 34 70 62 Q110 30 150 60 Q180 40 200 56 V90 H0Z" fill="#ffb6dc"/>
    <path d="M0 80 Q70 64 130 76 T200 74 V90 H0Z" fill="#fff0f7"/>
    <rect x="38" y="36" width="3" height="40" fill="#fff6e8"/><circle cx="39.5" cy="32" r="13" fill="#ff4f7b"/><path d="M39.5 32 m-8 0 a8 8 0 1 0 16 0 a5 5 0 1 0 -10 0" fill="none" stroke="#fff" stroke-width="3"/>
    <rect x="148" y="44" width="3" height="34" fill="#fff6e8"/><circle cx="149.5" cy="40" r="11" fill="#45b3ff"/><path d="M149.5 40 m-6 0 a6 6 0 1 0 12 0 a4 4 0 1 0 -8 0" fill="none" stroke="#fff" stroke-width="2.6"/>
    <path d="M92 80 a12 12 0 0 1 24 0Z" fill="#22c38e"/><path d="M114 82 a9 9 0 0 1 18 0Z" fill="#ffb020"/></svg>`,
  moon: `<svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMax slice">
    <g fill="#fff"><circle cx="20" cy="12" r="1.2"/><circle cx="60" cy="24" r="1"/><circle cx="96" cy="8" r="1.4"/><circle cx="130" cy="30" r="1"/><circle cx="178" cy="16" r="1.2"/><circle cx="40" cy="40" r="1"/></g>
    <circle cx="150" cy="26" r="15" fill="#2f7bff"/><path d="M140 20 q6 -4 10 2 q4 6 -2 10 q-6 0 -8 -12Z" fill="#3fbf5f"/>
    <path d="M0 66 Q50 54 100 64 T200 60 V90 H0Z" fill="#8a8d9c"/>
    <path d="M0 78 Q80 68 140 78 T200 76 V90 H0Z" fill="#cfd1dc"/>
    <ellipse cx="60" cy="80" rx="14" ry="3.5" fill="#9a9dac"/><ellipse cx="150" cy="82" rx="10" ry="2.5" fill="#9a9dac"/>
    <path d="M100 68 l5 -26 l5 26Z" fill="#fff"/><path d="M100 68 l-4 6 h18 l-4 -6Z" fill="#ff4f5c"/></svg>`,
};
function buildWorldTiles() {
  $('worlds').innerHTML = WORLD_LIST.map(W => `
    <button class="world-tile" data-world="${W.id}" title="${worldText(W, 'tagline')}" style="--w1:${W.colors[0]};--w2:${W.colors[1]};--w3:${W.colors[2]}">
      <span class="art">${WORLD_ART[W.id] || ''}</span>
      <span class="emoji">${W.emoji}</span>
      ${W.isNew ? `<span class="new-tag">${t('newTag')}</span>` : ''}
      <span class="info">
        <b>${worldText(W, 'name')}</b>
        <em class="world-best"></em>
      </span>
      <span class="check" aria-hidden="true">✓</span>
    </button>`).join('');
  document.querySelectorAll('.world-tile').forEach(tile => tile.addEventListener('click', () => { sound.play('select'); setWorld(tile.dataset.world); }));
}
function refreshWorldTiles() {
  document.querySelectorAll('.world-tile').forEach(tile => {
    const W = worldById(tile.dataset.world);
    tile.classList.toggle('selected', W.id === worldId);
    const who = mode === 'solo' ? selectedRider : mode;
    const b = bestFor(W.id, who), gb = giftBestFor(W.id, who);
    tile.querySelector('.world-best').innerHTML = b || gb
      ? `<span>🏆 <b>${b}</b>m</span>${gb ? `<span>🎁 <b>${gb}</b></span>` : ''}`
      : `<span class="rec-none">${t('noRecord')}</span>`;
  });
}
function setWorld(id) {
  worldId = worldById(id).id;
  savePrefs();
  document.body.dataset.world = worldId;
  const W = worldById(worldId);
  buildBackdrop(W);
  $('start-sub').textContent = `${W.emoji} ${worldText(W, 'name')}`;
  $('world-tagline').textContent = `${W.emoji} ${worldText(W, 'tagline')}`;
  refreshWorldTiles();
  refreshCards();
  refreshSledPicker();
}

// ---------- sled picker ----------
const STAR = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`; // one line: the column layout would split them
const SURFACE_ICON = { snow: '❄️', sand: '🏜️', junk: '⚙️' };
const SURFACE_NAME = { get snow() { return t('smooth'); }, get sand() { return t('soft'); }, get junk() { return t('rough'); } };
const sledTarget = () => (mode === 'together' ? 'together' : mode === 'solo' ? selectedRider : duoTarget);
function buildSledTiles() {
  $('sleds').innerHTML = SLEDS.map(s => `
    <button class="sled-tile" data-sled="${s.id}" title="${sledText(s, 'name')}">
      <img src="${sledThumbs[s.id]}" alt="">
      <span>${sledText(s, 'name')}</span>
      ${s.ability ? `<i class="ability" title="${abilityLabel(s.ability, ABILITIES[s.ability])}">${ABILITIES[s.ability].icon}</i>` : ''}
      <em class="fit"></em>
    </button>`).join('');
  document.querySelectorAll('.sled-tile').forEach(tile => tile.addEventListener('click', () => {
    sound.play('select');
    sledChoice[sledTarget()] = tile.dataset.sled;
    refreshSledPicker();
    refreshCards();
    showSledPreviews();
  }));
}
function refreshSledPicker() {
  if (!document.querySelector('.sled-tile')) return;
  const W = worldById(worldId);
  const target = sledTarget();
  const current = sledById(sledChoice[target]);
  $('sled-for').innerHTML = mode === 'duo'
    ? `<span>${t('sledFor')}</span>${['dad', 'emmy'].map(id => `<button class="for-chip ${id}${duoTarget === id ? ' on' : ''}" data-for="${id}">${nameOf(id)}</button>`).join('')}`
    : `<span>${t('sledFor')}</span><b class="for-name ${mode === 'together' ? 'both' : target}">${mode === 'together' ? `${nameOf('dad')} & ${nameOf('emmy')}` : nameOf(target)}</b>`;
  $('sled-for').querySelectorAll('.for-chip').forEach(b => b.addEventListener('click', () => { sound.play('click'); duoTarget = b.dataset.for; refreshSledPicker(); }));
  document.querySelectorAll('.sled-tile').forEach(tile => {
    const s = sledById(tile.dataset.sled);
    tile.classList.toggle('selected', s.id === current.id);
    const f = fit(s.surface[W.surface]);
    const el = tile.querySelector('.fit');
    el.className = `fit f${f}`;
    const g = SURFACE_NAME[W.surface].toLowerCase();
    el.title = t(f === 3 ? 'great' : f === 2 ? 'good' : 'slow', { g });
  });
  const bar = (label, m) => `<li><span>${label}</span><b data-v="${pips(m)}"><i></i><i></i><i></i><i></i><i></i></b></li>`;
  const ab = current.ability ? ABILITIES[current.ability] : null;
  $('sled-detail').innerHTML = `
    <div class="sd-head"><img src="${sledThumbs[current.id]}" alt=""><div><b>${sledText(current, 'name')}</b><p>${sledText(current, 'desc')}</p></div></div>
    <ul class="stats sled-stats">${bar(t('speed'), current.speed)}${bar(t('steering'), current.steer)}${bar(t('jump'), current.jump)}</ul>
    <div class="surfaces">${['snow', 'sand', 'junk'].map(k => `<span class="surf${k === W.surface ? ' here' : ''}"><small>${SURFACE_ICON[k]} ${SURFACE_NAME[k]}</small>${STAR(fit(current.surface[k]))}</span>`).join('')}</div>
    ${ab ? `<div class="ability-badge">${ab.icon} ${abilityLabel(current.ability, ab)}</div>` : ''}`;
}

// ---------- the ride ----------
const ui = {
  dist: $('dist'), speed: $('speed'), gauge: document.querySelector('.gauge'), gaugeArc: $('gauge-arc'),
  next: $('next'), nextFill: $('nextfill'), speedLines: $('speedlines'), toasts: $('toasts'), confetti: $('confetti'),
  best: $('best'), lives: $('lives'), gifts: $('gifts'), giftChip: $('gift-chip'), level: $('level'), levelRing: $('level-ring'),
  levelBadge: document.querySelector('.level-badge'), shield: $('shield-chip'), patch: $('patch-warning'), flash: $('flash'),
  countdown: $('countdown'), pause: $('pause'), hint: $('ride-hint'), timer: $('timer'), timerNum: $('timer-num'),
  gameover: $('gameover'), goDist: $('go-dist'), goBest: $('go-best'), goSpeed: $('go-speed'), goJumps: $('go-jumps'),
  goGifts: $('go-gifts'), goLevel: $('go-level'), goTitle: $('go-title'), medal: $('medal'), medalLabel: $('medal-label'),
};
let ride = null;
let paused = false;
let shownLives = -1;
let hintTimer = 0;
let lastTick = 0;
let lastLevel = 1;
let recordShown = false;
let runBest = 0;
let giftRecordShown = false;
let runGiftBest = 0;

function setPaused(v) {
  paused = v;
  ui.pause.hidden = !v;
  sound.play('pause');
  if (v) sound.updateRide(0, false);
}

function rideHint() {
  const g = (...parts) => `<span class="grp">${parts.join('')}</span>`;
  const who = id => `<span class="who ${id}">${nameOf(id)}</span>`;
  if (mode === 'duo') return g(who('dad'), K('W'), K('A'), K('S'), K('D'), '+', K('Space')) + g(who('emmy'), K('←'), K('↑'), K('↓'), K('→'), '+', K('Num 0')) + g(K('P'), t('pause'));
  if (mode === 'together') {
    const back = frontRider === 'dad' ? 'emmy' : 'dad';
    const f = TOGETHER_KEYS[frontRider], b = TOGETHER_KEYS[back];
    return g(who(frontRider), K(f[2]), K(f[3]), t('speedW'), K(f[0]), K(f[1]), t('lean'), K(f[4]), t('jumpW')) + g(who(back), K(b[0]), K(b[1]), t('steerW'), K(b[4]), t('jumpW')) + g(K('P'), t('pause'));
  }
  return g(t('steer'), K('A'), K('D'), '/', K('←'), K('→')) + g(t('speedKey'), K('W'), K('S')) + g(t('jumpKey'), K('Space'), '/', K('Num 0')) + g(K('P'), t('pause'), K('Esc'), t('menuKey'));
}

const HEART = '<path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3 4 6.8 4c2.2 0 3.8 1.3 5.2 3 1.4-1.7 3-3 5.2-3C21 4 23.1 8 21.6 11.6 19.5 16.4 12 21 12 21z" fill="url(#hg)"/><path d="M6.5 6.5c-1.5.3-2.6 1.7-2.5 3.3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".7"/>';
const HEART_DEFS = '<defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b8e"/><stop offset="1" stop-color="#e0194f"/></linearGradient></defs>';
// One big heart with the number of lives next to it
function renderLives(n) {
  if (n === shownLives) return;
  const anim = shownLives < 0 ? '' : n < shownLives ? 'lose' : 'gain';
  shownLives = n;
  ui.lives.innerHTML = `<svg class="heart${n <= 0 ? ' lost' : ''} ${anim}" viewBox="0 0 24 24">${HEART_DEFS}${HEART}</svg><b>${n}</b>`;
}

// Pop-ups in the middle of the screen
const TOAST_COLORS = [['#2f6bff', '#7a4dff'], ['#12c27e', '#0a9bd8'], ['#ff7a1a', '#ff3d6e'], ['#7a4dff', '#ff4fa3'], ['#0a9bd8', '#2f6bff']];
let toastCount = 0;
function showToast(big, small, cls = '') {
  const t = document.createElement('div');
  t.className = `toast ${cls}`;
  if (!cls) {
    const [a, b] = TOAST_COLORS[toastCount++ % TOAST_COLORS.length];
    t.style.setProperty('--t1', a); t.style.setProperty('--t2', b);
  }
  t.innerHTML = `<small>${small}</small><b>${big}</b>`;
  ui.toasts.appendChild(t);
  while (ui.toasts.children.length > 3) ui.toasts.firstChild.remove();
  setTimeout(() => t.remove(), 2700);
}
function restartAnim(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

function checkProgress(d) {
  const lvl = ride.level;
  if (lvl > lastLevel) {
    lastLevel = lvl;
    showToast(t('levelN', { n: lvl }), t('faster'), 'level');
    restartAnim(ui.levelBadge, 'bump');
    restartAnim(ui.flash, 'go');
    sound.play('level');
    sound.setTempo(Math.min(1.35, 1 + (lvl - 1) * 0.04)); // the music speeds up too
  }
  if (!recordShown && runBest > 0 && d > runBest) {
    recordShown = true;
    showToast(t('newRecord'), t('beat', { n: runBest }), 'record');
    confetti(70);
    sound.play('record');
  }
}

// Colorful paper bits falling down
function confetti(n = 120) {
  const colors = ['#2f6bff', '#ff4fa3', '#ffb020', '#12c27e', '#7a4dff', '#45b3ff'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = `${Math.random() * 100}vw`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 240}px`);
    p.style.setProperty('--rot', `${(Math.random() - 0.5) * 1440}deg`);
    p.style.setProperty('--dur', `${2 + Math.random() * 1.8}s`);
    p.style.animationDelay = `${Math.random() * 0.6}s`;
    p.style.width = `${6 + Math.random() * 8}px`;
    ui.confetti.appendChild(p);
    setTimeout(() => p.remove(), 4600);
  }
}

// [distance, class, tier, mark on the coin]; the names come from i18n.js
const MEDALS = [[1200, 'diamond', 4, '♦'], [600, 'gold', 3, '1'], [300, 'silver', 2, '2'], [100, 'bronze', 1, '3']];
function countUp(el, to, ms = 900) {
  // Make room for the final number first, so nothing around it moves while counting
  el.style.width = '';
  el.textContent = to;
  el.style.width = `${el.offsetWidth}px`;
  el.textContent = 0;
  const t0 = performance.now();
  const step = now => {
    const t = Math.min(1, (now - t0) / ms);
    el.textContent = Math.round(to * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function startRide() {
  endFade();
  if (ride) ride.dispose();
  setPaused(false);
  ui.gameover.hidden = true;
  document.body.className = 'screen-ride';
  controls.enabled = false;
  const W = worldById(worldId);
  ui.best.textContent = best[bestKey()] || 0;
  ui.hint.innerHTML = rideHint();
  $('pause-keys').innerHTML = rideHint();
  ui.hint.classList.remove('faded');
  ui.toasts.innerHTML = '';
  hintTimer = 0;
  shownLives = -1;
  lastTick = 0;
  ui.timer.className = 'timer';
  lastLevel = 1;
  recordShown = false;
  runBest = best[bestKey()] || 0;
  giftRecordShown = false;
  runGiftBest = giftBest[giftKey()] || 0;
  $('gift-best').textContent = runGiftBest;
  ui.giftChip.classList.remove('record');
  sound.play('start');
  sound.setTempo(1);
  sound.music(W.id);
  sound.startRide(W.surface);
  ride = createRide({
    gfx,
    mode,
    riderId: selectedRider,
    front: frontRider,
    worldId,
    difficulty,
    introAct: window.slideRush?.introAct, // for testing: which start show
    sleds: { ...sledChoice },
    names: { dad: nameOf('dad'), emmy: nameOf('emmy') },
    colors: RIDER_COLORS,
    onIntro: on => {
      document.body.classList.toggle('intro', on);
      if (on) ui.countdown.innerHTML = ''; // no leftover number from the last ride
      hintTimer = 0;
    },
    onCountdown: n => {
      if (n == null) { // GO! zooms past you
        const last = ui.countdown.firstElementChild;
        last?.classList.add('out');
        setTimeout(() => last?.remove(), 450);
        return;
      }
      ui.countdown.innerHTML = n === 'Go!' ? countdownHTML('go', t('go')) : countdownHTML(n, String(n));
      sound.play(n === 'Go!' ? 'go' : 'count');
    },
    onEvent: (type, data) => {
      if (type === 'introSound') sound.play(data.name, data.data);
      if (type === 'gift') {
        ui.gifts.textContent = data.count;
        restartAnim(ui.giftChip, 'bump');
        sound.play('gift');
        if (!giftRecordShown && runGiftBest > 0 && data.count > runGiftBest) {
          giftRecordShown = true;
          showToast(t('giftRecord'), t('moreThan', { n: runGiftBest }), 'gift');
          sound.play('record');
          ui.giftChip.classList.add('record');
        }
        if (data.count > runGiftBest) $('gift-best').textContent = data.count;
      }
      if (type === 'checkpoint') {
        const C = list('cheers'), m = data.meters;
        showToast(t('checkpoint'), `${m} m · ${C[m] || (m >= 5000 ? C.master : C.keep)}`);
        sound.play('milestone');
        restartAnim(ui.timer, 'bump');
      }
      if (type === 'timeUp') { sound.play('timeUp'); showToast(t('timeUp'), '', 'timeup'); restartAnim(ui.flash, 'hit'); }
      if (type === 'heart') { sound.play('life'); showToast('+1 ❤', t('extraLife'), 'gift'); restartAnim(ui.flash, 'go'); }
      if (type === 'shield') { showToast(t('shieldToast'), t('bathtubSaved'), 'shield'); restartAnim(ui.flash, 'go'); sound.play('shield'); }
      if (type === 'crash') {
        sound.play('crash');
        if (ride && ride.maxLives > 1) sound.play('heart');
        restartAnim(ui.flash, 'hit');
      }
      if (type === 'crackAhead' && data.first) showToast(t('crackTitle'), t('crackSub'), 'level');
      if (type === 'jump') sound.play('jump');
      if (type === 'bounce') sound.play('bounce');
      if (type === 'launch') sound.play('launch');
      if (type === 'land' && data.hard > 0.25) sound.play('land', data);
    },
    onGameOver: ({ distance, topSpeed, jumps, gifts, level, timeUp }) => {
      const key = bestKey();
      const isRecord = distance > (best[key] || 0);
      if (isRecord) { best[key] = distance; save(BEST_KEY, best); }
      const gKey = giftKey();
      const isGiftRecord = gifts > 0 && gifts > (giftBest[gKey] || 0);
      if (isGiftRecord) { giftBest[gKey] = gifts; save(GIFT_BEST_KEY, giftBest); }
      wallet += gifts;
      localStorage.setItem(WALLET_KEY, String(wallet));
      const medal = MEDALS.find(([min]) => distance >= min);
      ui.medal.className = `medal ${medal ? medal[1] : 'none'}`;
      const mName = medal ? list('medals')[medal[1]] : null;
      ui.medalLabel.textContent = medal ? mName[0] : t('oops');
      $('medal-mark').textContent = medal ? medal[3] : '💫';
      ui.goTitle.textContent = timeUp ? t('timeUp') : medal ? mName[1] : t('wipeout');
      ui.goTitle.classList.toggle('good', !!medal && !timeUp);
      sound.stopRide();
      sound.music(null);
      setTimeout(() => sound.play(medal ? 'medal' : 'wipeout', { tier: medal ? medal[2] : 0 }), 350);
      const recTile = (id, isNew, key, newKey) => {
        $(id).classList.toggle('new', isNew);
        $(id).querySelector('span').textContent = t(isNew ? newKey : key);
      };
      recTile('go-rec-dist', isRecord, 'recDist', 'newRecord');
      recTile('go-rec-gifts', isGiftRecord, 'recGifts', 'giftRecord');
      $('go-gift-best').textContent = giftBest[gKey] || 0;
      $('go-world').textContent = W.emoji;
      ui.goBest.textContent = best[key] || 0;
      ui.goSpeed.textContent = topSpeed;
      ui.goJumps.textContent = jumps;
      $('go-gift-chip').classList.toggle('record', isGiftRecord);
      ui.goLevel.textContent = level;
      ui.gameover.hidden = false;
      countUp(ui.goDist, distance); // only now: hidden things have no size
      countUp(ui.goGifts, gifts, 700);
      if (isRecord || medal) confetti(isRecord ? 140 : 60);
    },
  });
  ui.gifts.textContent = 0;
  ui.lives.hidden = ride.maxLives <= 1;
  // the sled(s) in the corner of the screen
  const ab = ride.sleds.map(s => s.ability).find(Boolean);
  document.querySelector('.sled-chip').innerHTML = ride.sleds.map(s => `<img src="${sledThumbs[s.id]}" alt="">`).join('')
    + `<div><b>${[...new Set(ride.sleds.map(s => sledText(s, 'name')))].join(' & ')}</b><small>${ab ? `${ABILITIES[ab].icon} ${abilityLabel(ab, ABILITIES[ab])}` : `${W.emoji} ${worldText(W, 'name')}`}</small></div>`;
  resize();
}

function toMenu() {
  if (ride) { ride.dispose(); ride = null; }
  menuLight();
  sound.stopRide();
  sound.setTempo(1);
  sound.music('menu');
  setPaused(false);
  ui.gameover.hidden = true;
  ui.countdown.textContent = '';
  document.body.className = 'screen-menu';
  ui.speedLines.style.opacity = 0;
  controls.enabled = true;
  $('wallet').textContent = wallet;
  refreshCards();
  refreshWorldTiles();
  moveIndicator();
}

// ---------- sound buttons, and little click/hover sounds on everything you can press ----------
function showSoundButtons() {
  $('toggle-sfx').classList.toggle('off', !sound.prefs.sfx);
  $('toggle-music').classList.toggle('off', !sound.prefs.music);
}
$('toggle-sfx').addEventListener('click', () => { sound.toggle('sfx'); sound.play('click'); showSoundButtons(); });
$('toggle-music').addEventListener('click', () => { sound.toggle('music'); sound.play('click'); showSoundButtons(); if (!ride) sound.music('menu'); });
showSoundButtons();
// Language button: switches between Dutch and English and redraws all the text
function showLanguage() {
  applyStatic();
  showQuality();
  $('lang-code').textContent = lang.toUpperCase();
  buildWorldTiles();
  buildSledTiles();
  setWorld(worldId);
  setMode(mode);
  fitStartLabel();
}
$('toggle-lang').addEventListener('click', () => { sound.play('click'); setLang(lang === 'nl' ? 'en' : 'nl'); showLanguage(); });
applyStatic();
$('lang-code').textContent = lang.toUpperCase();
const PRESSABLE = '.btn, #start, .mode, .tab, .world-tile, .sled-tile, .card, .for-chip, .diff-btn, .round-btn, .set-row';
document.addEventListener('pointerover', e => {
  const el = e.target.closest?.(PRESSABLE);
  if (el && !el.contains(e.relatedTarget)) sound.play('hover');
});
document.addEventListener('click', e => {
  if (e.target.closest?.('.btn, #start')) sound.play('click');
  // Let go of the keyboard focus, so Enter starts the ride instead of pressing this button again
  const b = e.target.closest?.('button');
  if (b) b.blur();
});

$('start').addEventListener('click', startRide);
$('again').addEventListener('click', startRide);
$('to-menu').addEventListener('click', toMenu);
window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    if (!ride || !ui.gameover.hidden) startRide();
  } else if (e.code === 'Escape' && ride) {
    toMenu();
  } else if (e.code === 'KeyP' && ride && ui.gameover.hidden) {
    setPaused(!paused);
  }
});

// ---------- menu animation ----------
const tagPoint = new THREE.Vector3();
const facing = { dad: 0.15, emmy: -0.2 }; // which way they stand
const clock = new THREE.Clock();

function animateCharacter(ch, id, t, dt) {
  const { body, ponySegments } = ch.userData;
  const phase = id === 'dad' ? 0 : 1.3;
  // For testing: slideRush.freeze = { dad: ['dance', 1.2, yaw] } shows one exact moment
  const f = window.slideRush?.freeze?.[id], now = f ? 0 : t;
  // Standing still: looking around a little. On top of that: a move every few seconds
  const base = {
    headY: Math.sin(now * 0.6 + phase) * 0.12, headZ: Math.sin(now * 0.9 + phase) * 0.03,
    armLx: Math.sin(now * 1.5 + phase) * 0.06, armRx: -Math.sin(now * 1.5 + phase) * 0.06, armLz: -0.12, armRz: 0.12,
  };
  const p = f ? idlers[id].at(f[0], f[1], base) : idlers[id].update(dt, base);
  applyPose(ch, p);
  ch.rotation.y = f?.[2] ?? facing[id] + (p.turn ?? 0);
  body.scale.y *= 1 + Math.sin(t * 2 + phase) * 0.008; // breathing
  // Blink every few seconds (the two characters blink at different moments)
  const blinkCycle = (t + phase * 2.1) % (id === 'dad' ? 4.2 : 3.4);
  ch.userData.eyes.forEach(e => { e.scale.y = blinkCycle < 0.12 ? 0.1 : 1; });
  if (ponySegments) ponySegments.forEach((seg, i) => { seg.rotation.z = Math.sin(t * 2.2 - i * 0.6) * (0.08 + i * 0.05); });
  // Keep the spinning nameplate above the head (it hops along)
  tagPoint.set(0, ch.userData.headTop + 0.16 + body.position.y, 0);
  ch.localToWorld(tagPoint);
  plates[id].group.position.copy(tagPoint);
  plates[id].update(t + (id === 'emmy' ? 1.1 : 0));
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  gfx.resize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (title) title.camera.aspect = w / h;
  if (ride) { ride.camera.aspect = w / h; ride.camera.updateProjectionMatrix(); }
}
// Shrink the start button's big text until it fits (Dutch is longer than English)
function fitStartLabel() {
  const el = document.querySelector('.start-label');
  el.style.fontSize = '';
  let fs = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 1 && fs > 12) { fs -= 1; el.style.fontSize = `${fs}px`; }
}
window.addEventListener('resize', () => { resize(); moveIndicator(); fitStartLabel(); });

function updateHud(dt) {
  const d = ride.distance, kmh = ride.speedKmh;
  ui.dist.textContent = d;
  ui.speed.textContent = kmh;
  ui.gaugeArc.style.strokeDasharray = `${Math.min(1, kmh / 160) * 226} 302`;
  ui.gauge.classList.toggle('hot', kmh > 110);
  const from = previousMilestone(d), to = nextMilestone(d);
  ui.next.textContent = to;
  ui.nextFill.style.width = `${((d - from) / (to - from)) * 100}%`;
  // the checkpoint clock: red and beeping in the last 5 seconds
  const secs = Math.ceil(ride.timeLeft);
  ui.timerNum.textContent = secs;
  const low = secs <= 5 && ui.gameover.hidden;
  ui.timer.classList.toggle('low', low);
  if (low && ride.running && secs > 0 && secs !== lastTick) sound.play('tick', { last: secs });
  lastTick = secs;
  ui.level.textContent = ride.level;
  ui.levelRing.style.strokeDasharray = `${((d % LEVEL_EVERY) / LEVEL_EVERY) * 169.6} 170`;
  ui.speedLines.style.opacity = paused ? 0 : Math.max(0, Math.min(0.8, (kmh - 75) / 50));
  ui.shield.hidden = ride.shields === 0;
  const patchOn = ride.onPatch;
  if (patchOn !== ui.patch.classList.contains('on')) {
    ui.patch.textContent = worldText(ride.world, 'patchText');
    ui.patch.classList.toggle('on', patchOn);
  }
  if (ride.maxLives > 1) renderLives(ride.lives);
  if (!paused && ride.running) sound.updateRide(Math.min(1, kmh / 140), ride.grounded);
  else sound.updateRide(0, false);
  hintTimer += dt;
  if (hintTimer > 8) ui.hint.classList.add('faded');
  if (ui.gameover.hidden) checkProgress(d);
}

// In the menu: only the podium is sharp
function menuDof() {
  const d = camera.position.distanceTo(controls.target);
  return { near: d - 1.6, nearLen: d * 0.35, far: d + 1, farLen: 24, farMax: 0.45, size: 0.013 };
}
// On the track: everything you have to steer around stays sharp, the mountains are soft
const RIDE_DOF = { near: 4, nearLen: 2.8, far: 48, farLen: 110, size: 0.0075 };

function drawRide(dt) {
  const over = !ui.gameover.hidden;
  const speed = paused || over || ride.intro ? 0 : Math.max(0, Math.min(1, (ride.speed - 13) / 17));
  gfx.render(ride.scene, ride.camera, { dt, speed, dof: ride.intro ? { near: 2, nearLen: 1.5, far: 8, farLen: 20, farMax: 0.5, size: 0.0065 } : RIDE_DOF, blur: over ? 0.55 : paused ? 0.4 : 0 });
}

// If the computer can't keep up, take the graphics down a step (unless you chose a setting yourself)
let slowFor = 0;
function watchSpeed(dt) {
  if (dt > 0.25 || localStorage.getItem(QUALITY_KEY)) return;
  slowFor = dt > 1 / 24 ? slowFor + dt : Math.max(0, slowFor - dt * 2);
  if (slowFor < 5) return;
  slowFor = 0;
  const next = { high: 'normal' }[gfx.qualityName];
  if (next) changeQuality(next);
}
function changeQuality(name) {
  gfx.setQuality(name);
  resize();
  showQuality();
}
function showQuality() {
  const name = t('gfx_' + gfx.qualityName);
  $('gfx-code').textContent = gfx.qualityName === 'high' ? '★★' : '★';
  $('toggle-gfx').title = `${t('gfxTitle')}: ${name}`;
  $('gfx-name').textContent = name;
}

let lastFrame = 0, fading = null;
function loop(now = 0) {
  // On fast screens (120 or 144 pictures a second) skip some: looks the same, and the computer stays cool and quiet
  if (now - lastFrame < 12) { requestAnimationFrame(loop); return; }
  lastFrame = now;
  const real = clock.getDelta(), dt = Math.min(real, 0.05);
  watchSpeed(real);
  const t = clock.elapsedTime;

  if (title) {
    title.update(dt);
    if (title) gfx.render(title.scene, title.camera, { dt, speed: title.rush, dof: titleDof(title) });
    requestAnimationFrame(loop);
    return;
  }
  if (ride) {
    if (!paused) ride.update(dt);
    updateHud(dt);
    drawRide(dt);
    requestAnimationFrame(loop);
    return;
  }

  if (fading) drawFade(dt);
  env.u.uTime.value = surfaceTime.value = t;
  weather.update(dt, camera, t);
  controls.update();
  animateCharacter(dad, 'dad', t, dt);
  animateCharacter(emmy, 'emmy', t, dt);
  for (const id of ['dad', 'emmy']) {
    const want = mode !== 'solo' || id === selectedRider;
    const R = rings[id];
    R.on += ((want ? 1 : 0) - R.on) * Math.min(1, dt * 10); // grows in and shrinks away smoothly
    R.group.visible = R.on > 0.02;
    const ph = id === 'emmy' ? 1 : 0;
    const pop = R.on * (1 + Math.sin(t * 3 + ph) * 0.035);
    R.group.scale.setScalar(pop);
    R.band.rotation.z = t * 0.35;
    R.dash.rotation.z = -t * 0.6;
    R.glow.material.opacity = 0.65 + Math.sin(t * 3 + ph) * 0.3;
    for (const sp of R.sparks) {
      const u = (t * 0.45 + sp.userData.off) % 1; // 0 → 1: rises, then starts again at the ring
      const a = sp.userData.a + t * 0.8;
      sp.position.set(Math.cos(a) * 0.56, u * 1.1, Math.sin(a) * 0.56);
      sp.scale.setScalar(Math.sin(u * Math.PI) * 1.2);
      sp.rotation.y = t * 3;
    }
  }
  // sled previews pop in and sway gently
  for (const pv of Object.values(previews)) {
    pv.pop = Math.min(1, pv.pop + dt * 2.2);
    const e = pv.pop;
    const s = e >= 1 ? 1 : 1 + Math.sin(e * Math.PI * 2.5) * (1 - e) * 0.35 - (1 - e) * 0.6;
    pv.group.scale.setScalar(Math.max(0.05, s));
    pv.group.rotation.y = pv.group.userData.baseRot + Math.sin(t * 0.8) * 0.12;
    pv.group.children[0].userData.animate?.(t);
  }
  // sharp on the riders, soft in the distance
  gfx.render(scene, camera, { dt, dof: menuDof() });
  requestAnimationFrame(loop);
}

// ---------- full screen ----------
// Browsers only allow this after a click or a key press, so it happens on the title screen.
function goFullscreen() {
  if (document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
    .then(() => navigator.keyboard?.lock?.(['Escape'])) // Esc stays the game's menu key (hold it to leave full screen)
    .catch(() => {});                                     // not allowed here: just play in the window
}
$('toggle-full').addEventListener('click', () => { sound.play('click'); if (document.fullscreenElement) document.exitFullscreen(); else goFullscreen(); });

// ---------- graphics quality button ----------
$('toggle-gfx').addEventListener('click', () => {
  sound.play('click');
  const names = Object.keys(QUALITY), next = names[(names.indexOf(gfx.qualityName) + 1) % names.length];
  localStorage.setItem(QUALITY_KEY, next);
  changeQuality(next);
});

// ---------- the settings menu (the button with the screwdriver) ----------
function openSettings(open) {
  $('settings-menu').hidden = !open;
  $('toggle-settings').classList.toggle('open', open);
  $('toggle-settings').setAttribute('aria-expanded', open);
}
$('toggle-settings').addEventListener('click', () => { sound.play('click'); openSettings($('settings-menu').hidden); });
document.addEventListener('click', e => { if (!e.target.closest?.('.settings')) openSettings(false); });

// ---------- the title screen ----------
const FADE = 3; // seconds
const titleDof = s => ({ near: s.focus - 2, nearLen: s.focus * 0.35, far: s.focus + 3, farLen: 14, farMax: 0.45, size: 0.0065 });
function drawFade(dt) {
  const { title: s, picture } = fading;
  if ((fading.left -= dt) <= 0) { endFade(); return; }
  s.light();
  s.linger(dt);
  gfx.render(s.scene, s.camera, { dt, speed: s.rush, dof: titleDof(s) });
  const from = renderer.domElement;
  if (picture.width !== from.width || picture.height !== from.height) { picture.width = from.width; picture.height = from.height; }
  picture.getContext('2d').drawImage(from, 0, 0);
  menuLight();
}
function endFade() {
  if (!fading) return;
  fading.title.dispose();
  fading = null;
  $('title').remove();
}
function endTitle() {
  if (!title) return;
  // The title screen keeps playing on top, and slowly melts away into the menu
  const picture = document.createElement('canvas');
  picture.className = 't-picture';
  fading = { title, picture, left: FADE };
  title = null;
  menuLight();
  window.removeEventListener('keydown', titleKey, true);
  $('title').prepend(picture);
  $('title').style.setProperty('--fade', `${FADE}s`);
  $('title').classList.add('fade');
  document.body.classList.remove('titling');
  sound.music('menu');
  resize(); moveIndicator(); fitStartLabel();
}
function titlePress() {
  if (!title) return;
  if (!title.playing) {
    goFullscreen();
    $('title').className = 'play';
    title.start();
  } else if (title.time > 0.5) title.skip();
}
function titleKey(e) {
  if (/^F\d+$/.test(e.key) || ['Control', 'Alt', 'Shift', 'Meta', 'Tab'].includes(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  e.stopPropagation(); // this key is only for the title screen
  if (!e.repeat) titlePress();
}
function slam() { // the landing: letters smash in, snow splats against the screen
  $('title').classList.add('slam');
  for (let i = 0; i < 16; i++) {
    const s = document.createElement('i'), left = Math.random() < 0.5;
    s.style.left = `${left ? Math.random() * 28 : 72 + Math.random() * 28}%`;
    s.style.top = `${30 + Math.random() * 65}%`;
    s.style.setProperty('--s', `${4 + Math.random() * 9}vmin`);
    s.style.animationDelay = `${Math.random() * 0.15}s`;
    $('title').querySelector('.t-splats').appendChild(s);
  }
}
$('title').querySelectorAll('.t-logo span').forEach(w => {
  w.innerHTML = [...w.textContent].map((c, i) => `<b style="--i:${i + Number(w.dataset.from)}">${c}</b>`).join('');
});
title = createTitle({ onSound: n => sound.play(n), onSlam: slam, onEnd: endTitle });
window.addEventListener('keydown', titleKey, true);
$('title').addEventListener('click', titlePress);

// ---------- start ----------
buildWorldTiles();
buildSledTiles();
setWorld(worldId);
title.light();
setMode(mode);
showQuality();
showName('dad');
showName('emmy');
$('wallet').textContent = wallet;
resize();
requestAnimationFrame(loop);
document.fonts?.ready.then(() => { moveIndicator(); fitStartLabel(); });

// Stop the slow camera spin once the player drags
controls.addEventListener('start', () => { controls.autoRotate = false; });

// Expose for quick debugging in the browser console.
// step(n) moves the game n frames forward by hand (handy when the page runs in a hidden tab).
function debugStep(n = 1, dt = 1 / 60) {
  for (let i = 0; i < n; i++) { if (ride) { if (!paused) ride.update(dt); updateHud(dt); } }
  if (ride) drawRide(dt); else gfx.render(scene, camera, { dt, dof: menuDof() });
}
window.slideRush = { scene, camera, controls, characters, get ride() { return ride; }, get title() { return title; }, idlers, setPaused, setMode, setWorld, setTab, setDifficulty, step: debugStep, renderer, gfx, env };
