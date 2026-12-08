// Menu (mode, world, sled and riders) and switching to the ride.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { createDad, createEmmy } from './characters.js';
import { toon } from './toon.js';
import { createRide, nextMilestone, previousMilestone, LEVEL_EVERY, SLED_SIZES } from './ride.js';
import { createNameplate, PLATE_FONT } from './nameplate.js';
import { WORLD_LIST, worldById, skyTexture } from './worlds.js';
import { SLEDS, sledById, ABILITIES, pips, fit } from './sleds.js';

const $ = id => document.getElementById(id);
const load = (key, fallback) => { try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return { ...fallback }; } };
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

// ---------- renderer, scene, camera ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping; // keep colors bright and punchy, cartoon style

// Draws a dark outline around every object, like a cartoon drawing
const outline = new OutlineEffect(renderer, { defaultThickness: 0.0035, defaultColor: [0.08, 0.08, 0.12] });

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd6eeff, 14, 48);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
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

const FLAKES = 1400;
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) flakePos.set([(Math.random() - 0.5) * 30, Math.random() * 14, (Math.random() - 0.5) * 30], i * 3);
const flakeGeo = new THREE.BufferGeometry();
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.9, depthWrite: false }));
flakes.material.userData.outlineParameters = { visible: false };
scene.add(flakes);

function buildBackdrop(W) {
  if (backdrop) {
    scene.remove(backdrop);
    backdrop.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); });
  }
  backdrop = new THREE.Group();
  scene.background = skyTexture(W);
  scene.fog.color.set(W.fog);
  hemi.color.set(W.hemi[0]); hemi.groundColor.set(W.hemi[1]);
  sun.color.set(W.sun);
  podium.material = toon(PODIUM[W.id], { outlineColor: new THREE.Color(PODIUM[W.id]).multiplyScalar(0.55).getHex(), thickness: 0.003 });

  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), toon(W.ground.high, { outline: false }));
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
  scene.add(backdrop);
  flakes.material.color.set(W.particles.color);
  flakes.material.size = W.particles.size * 0.5;
}

// ---------- the characters ----------
const dad = createDad();
dad.position.set(-0.55, 0.12, -0.2);
dad.rotation.y = 0.15;
const emmy = createEmmy();
emmy.position.set(0.55, 0.12, -0.05);
emmy.rotation.y = -0.2;
scene.add(dad, emmy);
const characters = { dad, emmy };

const RIDER_COLORS = { dad: '#2f6bff', emmy: '#ff4fa3' };
const plates = {};
for (const id of ['dad', 'emmy']) {
  plates[id] = createNameplate(RIDER_COLORS[id]);
  scene.add(plates[id].group);
}

// A glowing, pulsing ring under each rider who is going to ride
const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.15)');
  grad.addColorStop(0.8, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();
const rings = {};
for (const id of ['dad', 'emmy']) {
  const mat = new THREE.MeshBasicMaterial({ map: glowTex, color: RIDER_COLORS[id], transparent: true, depthWrite: false });
  mat.userData.outlineParameters = { visible: false };
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(characters[id].position.x, 0.125, characters[id].position.z);
  scene.add(ring);
  rings[id] = ring;
}

// ---------- saved choices ----------
const NAMES_KEY = 'slideRush.names', BEST_KEY = 'slideRush.best', SLEDS_KEY = 'slideRush.sleds', PREFS_KEY = 'slideRush.prefs', WALLET_KEY = 'slideRush.gifts';
const defaultNames = { dad: 'Papa', emmy: 'Emmy' };
const names = load(NAMES_KEY, defaultNames);
const nameOf = id => names[id] || defaultNames[id];
const best = load(BEST_KEY, {});
const sledChoice = load(SLEDS_KEY, { dad: 'classic', emmy: 'classic', together: 'classic' });
const prefs = load(PREFS_KEY, { world: 'snow', mode: 'solo', rider: 'dad' });
let wallet = Number(localStorage.getItem(WALLET_KEY) || 0);

let mode = prefs.mode;
let selectedRider = prefs.rider;
let worldId = prefs.world;
let duoTarget = 'dad'; // in Duo: whose sled the picker changes
const savePrefs = () => save(PREFS_KEY, { world: worldId, mode, rider: selectedRider });

// Best distance: per world, and per solo rider or team mode
const bestKey = () => {
  const base = mode === 'solo' ? selectedRider : mode;
  return worldId === 'snow' ? base : `${worldId}.${base}`;
};
const bestFor = (w, who) => best[w === 'snow' ? who : `${w}.${who}`] || 0;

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
    const m = def.build(SLED_SIZES[who]);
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
  refreshSledPicker();
}
const actions = { dad: 0, emmy: 0 }; // time left in the hello-animation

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
    if (e.target !== input) actions[id] = 1.6; // wave hello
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
const MODES = {
  solo: {
    title: 'Single player',
    desc: 'One rider, one sled. Pick who rides and dodge everything on the way down.',
    keys: {
      dad: `${K('WASD')}<span class="sep">or</span>${K('Arrows')}<span class="sep">·</span>${K('Space')} jump`,
      emmy: `${K('WASD')}<span class="sep">or</span>${K('Arrows')}<span class="sep">·</span>${K('Space')} jump`,
    },
  },
  duo: {
    title: 'Duo',
    desc: 'Two sleds side by side, never more than 8 m apart. You share 3 lives.',
    keys: {
      dad: `${K('W')}${K('A')}${K('S')}${K('D')}<span class="sep">+</span>${K('Space')} jump`,
      emmy: `${K('←')}${K('↑')}${K('↓')}${K('→')}<span class="sep">+</span>${K('Num 0')} jump`,
    },
  },
  together: {
    title: 'Together',
    desc: 'One big sled for two. Player 1 steers and sets the speed, Player 2 leans and jumps.',
    keys: {
      dad: `${K('A')}${K('D')} steer<span class="sep">·</span>${K('W')}${K('S')} speed`,
      emmy: `${K('←')}${K('→')} lean<span class="sep">·</span>${K('Num 0')} jump`,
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
    c.querySelector('.badge').textContent = mode === 'solo' ? (on ? 'Riding' : 'Tap to ride') : (id === 'dad' ? 'Player 1' : 'Player 2');
    const who = mode === 'together' ? 'together' : id;
    const s = sledById(sledChoice[who]);
    c.querySelector('.card-sled').innerHTML = on ? `<img src="${sledThumbs[s.id]}" alt="">${s.name}` : '';
    const b = mode === 'solo' ? bestFor(worldId, id) : bestFor(worldId, mode);
    c.querySelector('.card-best').innerHTML = b ? `🏆 <b>${b}</b> m` : '';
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
function setMode(m) {
  mode = m;
  savePrefs();
  document.body.dataset.mode = m;
  document.querySelectorAll('.mode').forEach(b => b.classList.toggle('selected', b.dataset.mode === m));
  $('mode-title').textContent = MODES[m].title;
  $('mode-desc').textContent = MODES[m].desc;
  moveIndicator();
  refreshCards();
  refreshSledPicker();
  refreshWorldTiles();
  showSledPreviews();
}
document.querySelectorAll('.mode').forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.mode)));

// ---------- tabs: World / Sled ----------
function setTab(t) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('selected', b.dataset.tab === t));
  document.querySelectorAll('.tab-page').forEach(p => { p.hidden = p.dataset.page !== t; });
  moveIndicator();
}
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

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
};
function buildWorldTiles() {
  $('worlds').innerHTML = WORLD_LIST.map(W => `
    <button class="world-tile" data-world="${W.id}" style="--w1:${W.colors[0]};--w2:${W.colors[1]};--w3:${W.colors[2]}">
      <span class="art">${WORLD_ART[W.id]}</span>
      <span class="info">
        <b>${W.name}</b>
        <small>${W.tagline}</small>
        <em class="world-best"></em>
      </span>
      <span class="check" aria-hidden="true">✓</span>
    </button>`).join('');
  document.querySelectorAll('.world-tile').forEach(t => t.addEventListener('click', () => setWorld(t.dataset.world)));
}
function refreshWorldTiles() {
  document.querySelectorAll('.world-tile').forEach(t => {
    const W = worldById(t.dataset.world);
    t.classList.toggle('selected', W.id === worldId);
    const who = mode === 'solo' ? selectedRider : mode;
    const b = bestFor(W.id, who);
    // which sleds are great here
    const great = SLEDS.filter(s => fit(s.surface[W.surface]) === 3).map(s => `<img src="${sledThumbs[s.id]}" title="${s.name}" alt="">`).join('');
    t.querySelector('.world-best').innerHTML = `<span class="rec">${b ? `🏆 ${b} m` : 'No record yet'}</span><span class="great">Best sleds ${great}</span>`;
  });
}
function setWorld(id) {
  worldId = worldById(id).id;
  savePrefs();
  document.body.dataset.world = worldId;
  const W = worldById(worldId);
  buildBackdrop(W);
  $('start-sub').textContent = `${W.emoji} ${W.name}`;
  refreshWorldTiles();
  refreshCards();
  refreshSledPicker();
}

// ---------- sled picker ----------
const STAR = n => `${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i>`;
const SURFACE_ICON = { snow: '❄️', sand: '🏜️', junk: '⚙️' };
const sledTarget = () => (mode === 'together' ? 'together' : mode === 'solo' ? selectedRider : duoTarget);
function buildSledTiles() {
  $('sleds').innerHTML = SLEDS.map(s => `
    <button class="sled-tile" data-sled="${s.id}" title="${s.name}">
      <img src="${sledThumbs[s.id]}" alt="">
      <span>${s.name}</span>
      ${s.ability ? `<i class="ability" title="${ABILITIES[s.ability].label}">${ABILITIES[s.ability].icon}</i>` : ''}
      <em class="fit"></em>
    </button>`).join('');
  document.querySelectorAll('.sled-tile').forEach(t => t.addEventListener('click', () => {
    sledChoice[sledTarget()] = t.dataset.sled;
    save(SLEDS_KEY, sledChoice);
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
    ? `<span>Sled for</span>${['dad', 'emmy'].map(id => `<button class="for-chip ${id}${duoTarget === id ? ' on' : ''}" data-for="${id}">${nameOf(id)}</button>`).join('')}`
    : `<span>Sled for</span><b class="for-name ${mode === 'together' ? 'both' : target}">${mode === 'together' ? `${nameOf('dad')} & ${nameOf('emmy')}` : nameOf(target)}</b>`;
  $('sled-for').querySelectorAll('.for-chip').forEach(b => b.addEventListener('click', () => { duoTarget = b.dataset.for; refreshSledPicker(); }));
  document.querySelectorAll('.sled-tile').forEach(t => {
    const s = sledById(t.dataset.sled);
    t.classList.toggle('selected', s.id === current.id);
    const f = fit(s.surface[W.surface]);
    const el = t.querySelector('.fit');
    el.className = `fit f${f}`;
    el.title = f === 3 ? `Great on ${W.surface}` : f === 2 ? `Good on ${W.surface}` : `Slow on ${W.surface}`;
  });
  const bar = (label, m) => `<li><span>${label}</span><b data-v="${pips(m)}"><i></i><i></i><i></i><i></i><i></i></b></li>`;
  const ab = current.ability ? ABILITIES[current.ability] : null;
  $('sled-detail').innerHTML = `
    <div class="sd-head"><img src="${sledThumbs[current.id]}" alt=""><div><b>${current.name}</b><p>${current.desc}</p></div></div>
    <ul class="stats sled-stats">${bar('Speed', current.speed)}${bar('Steering', current.steer)}${bar('Jump', current.jump)}</ul>
    <div class="surfaces">${['snow', 'sand', 'junk'].map(k => `<span class="surf${k === W.surface ? ' here' : ''}">${SURFACE_ICON[k]} ${STAR(fit(current.surface[k]))}</span>`).join('')}</div>
    ${ab ? `<div class="ability-badge">${ab.icon} ${ab.label}</div>` : ''}`;
}

// ---------- the ride ----------
const ui = {
  dist: $('dist'), speed: $('speed'), gauge: document.querySelector('.gauge'), gaugeArc: $('gauge-arc'),
  next: $('next'), nextFill: $('nextfill'), speedLines: $('speedlines'), toasts: $('toasts'), confetti: $('confetti'),
  best: $('best'), lives: $('lives'), gifts: $('gifts'), giftChip: $('gift-chip'), level: $('level'), levelRing: $('level-ring'),
  levelBadge: document.querySelector('.level-badge'), shield: $('shield-chip'), patch: $('patch-warning'), flash: $('flash'),
  countdown: $('countdown'), pause: $('pause'), hint: $('ride-hint'),
  gameover: $('gameover'), goDist: $('go-dist'), goBest: $('go-best'), goSpeed: $('go-speed'), goJumps: $('go-jumps'),
  goGifts: $('go-gifts'), goLevel: $('go-level'), goTitle: $('go-title'), goWhere: $('go-where'), medal: $('medal'), medalLabel: $('medal-label'),
};
let ride = null;
let paused = false;
let shownLives = -1;
let hintTimer = 0;
let lastMilestone = 0;
let lastLevel = 1;
let recordShown = false;
let runBest = 0;

function setPaused(v) {
  paused = v;
  ui.pause.hidden = !v;
}

function rideHint() {
  const g = (...parts) => `<span class="grp">${parts.join('')}</span>`;
  const who = id => `<span class="who ${id}">${nameOf(id)}</span>`;
  if (mode === 'duo') return g(who('dad'), K('W'), K('A'), K('S'), K('D'), '+', K('Space')) + g(who('emmy'), K('←'), K('↑'), K('↓'), K('→'), '+', K('Num 0')) + g(K('P'), 'pause');
  if (mode === 'together') return g(who('dad'), K('A'), K('D'), 'steer', K('W'), K('S'), 'speed') + g(who('emmy'), K('←'), K('→'), 'lean', K('Num 0'), 'jump') + g(K('P'), 'pause');
  return g('Steer', K('A'), K('D'), '/', K('←'), K('→')) + g('Speed', K('W'), K('S')) + g('Jump', K('Space'), '/', K('Num 0')) + g(K('P'), 'pause', K('Esc'), 'menu');
}

const HEART = '<path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3 4 6.8 4c2.2 0 3.8 1.3 5.2 3 1.4-1.7 3-3 5.2-3C21 4 23.1 8 21.6 11.6 19.5 16.4 12 21 12 21z" fill="url(#hg)"/><path d="M6.5 6.5c-1.5.3-2.6 1.7-2.5 3.3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".7"/>';
const HEART_DEFS = '<defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b8e"/><stop offset="1" stop-color="#e0194f"/></linearGradient></defs>';
function renderLives(n, max) {
  if (n === shownLives) return;
  shownLives = n;
  ui.lives.innerHTML = Array.from({ length: max }, (_, i) =>
    `<svg class="heart${i >= n ? ' lost' : ''}${i === n ? ' lost-now' : ''}" viewBox="0 0 24 24">${HEART_DEFS}${HEART}</svg>`).join('');
}

// Pop-ups in the middle of the screen
const CHEERS = { 50: 'Warming up!', 100: 'Nice!', 250: 'On fire!', 500: 'Unstoppable!', 750: 'Pro rider!', 1000: 'LEGEND!' };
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
  const m = previousMilestone(d);
  if (m > lastMilestone) {
    lastMilestone = m;
    showToast(`${m} m`, CHEERS[m] || (m >= 5000 ? 'Mountain master!' : 'Keep going!'));
  }
  const lvl = ride.level;
  if (lvl > lastLevel) {
    lastLevel = lvl;
    showToast(`Level ${lvl}`, 'Faster!', 'level');
    restartAnim(ui.levelBadge, 'bump');
    restartAnim(ui.flash, 'go');
  }
  if (!recordShown && runBest > 0 && d > runBest) {
    recordShown = true;
    showToast('New record!', `beat ${runBest} m`, 'record');
    confetti(70);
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

const MEDALS = [[1200, 'diamond', 'Diamond', 'Legendary!'], [600, 'gold', 'Gold', 'Amazing run!'], [300, 'silver', 'Silver', 'Great run!'], [100, 'bronze', 'Bronze', 'Nice run!']];
function countUp(el, to, ms = 900) {
  const t0 = performance.now();
  const step = now => {
    const t = Math.min(1, (now - t0) / ms);
    el.textContent = Math.round(to * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function startRide() {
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
  lastMilestone = 0;
  lastLevel = 1;
  recordShown = false;
  runBest = best[bestKey()] || 0;
  ride = createRide({
    mode,
    riderId: selectedRider,
    worldId,
    sleds: { ...sledChoice },
    names: { dad: nameOf('dad'), emmy: nameOf('emmy') },
    colors: RIDER_COLORS,
    onCountdown: n => {
      ui.countdown.innerHTML = n == null ? '' : `<span>${n}</span>`;
      ui.countdown.classList.toggle('go', n === 'Go!');
      if (n != null) restartAnim(ui.countdown, 'pop');
    },
    onEvent: (type, data) => {
      if (type === 'gift') { ui.gifts.textContent = data.count; restartAnim(ui.giftChip, 'bump'); }
      if (type === 'shield') { showToast('Shield!', 'the bathtub saved you', 'shield'); restartAnim(ui.flash, 'go'); }
    },
    onGameOver: ({ distance, topSpeed, jumps, gifts, level }) => {
      const key = bestKey();
      const isRecord = distance > (best[key] || 0);
      if (isRecord) { best[key] = distance; save(BEST_KEY, best); }
      wallet += gifts;
      localStorage.setItem(WALLET_KEY, String(wallet));
      const medal = MEDALS.find(([min]) => distance >= min);
      ui.medal.className = `medal ${medal ? medal[1] : 'none'}`;
      ui.medalLabel.textContent = medal ? medal[2] : '';
      ui.goTitle.textContent = medal ? medal[3] : 'Wipeout!';
      ui.goWhere.textContent = `${W.name} · ${[...new Set(ride.sleds.map(s => s.name))].join(' & ')}`;
      countUp(ui.goDist, distance);
      ui.goBest.textContent = isRecord ? '🏆 New record!' : `Best: ${best[key]} m`;
      ui.goBest.classList.toggle('record', isRecord);
      ui.goSpeed.textContent = topSpeed;
      ui.goJumps.textContent = jumps;
      ui.goGifts.textContent = gifts;
      ui.goLevel.textContent = level;
      ui.gameover.hidden = false;
      if (isRecord || medal) confetti(isRecord ? 140 : 60);
    },
  });
  ui.gifts.textContent = 0;
  ui.lives.hidden = ride.maxLives <= 1;
  // the sled(s) in the corner of the screen
  const ab = ride.sleds.map(s => s.ability).find(Boolean);
  document.querySelector('.sled-chip').innerHTML = ride.sleds.map(s => `<img src="${sledThumbs[s.id]}" alt="">`).join('')
    + `<div><b>${[...new Set(ride.sleds.map(s => s.name))].join(' & ')}</b><small>${ab ? `${ABILITIES[ab].icon} ${ABILITIES[ab].label}` : `${W.emoji} ${W.name}`}</small></div>`;
  resize();
}

function toMenu() {
  if (ride) { ride.dispose(); ride = null; }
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
const clock = new THREE.Clock();

function animateCharacter(ch, id, t, dt) {
  const { body, head, armL, armR, ponySegments } = ch.userData;
  const phase = id === 'dad' ? 0 : 1.3;
  // Idle: gentle breathing and looking around
  body.scale.y = 1 + Math.sin(t * 2 + phase) * 0.008;
  head.rotation.y = Math.sin(t * 0.6 + phase) * 0.25;
  head.rotation.z = Math.sin(t * 0.9 + phase) * 0.03;
  armL.rotation.x = Math.sin(t * 1.5 + phase) * 0.06;
  armR.rotation.x = -Math.sin(t * 1.5 + phase) * 0.06;
  armR.rotation.z = 0.12;
  body.position.y = 0;
  // Hello animation: a little hop and a wave
  if (actions[id] > 0) {
    actions[id] = Math.max(0, actions[id] - dt);
    const p = 1.6 - actions[id];
    if (p < 0.45) body.position.y = Math.sin((p / 0.45) * Math.PI) * (id === 'emmy' ? 0.22 : 0.14);
    armR.rotation.z = 2.6 + Math.sin(p * 14) * 0.35; // arm up, waving
    head.rotation.y *= 0.3;
  }
  // Blink every few seconds (the two characters blink at different moments)
  const blinkCycle = (t + phase * 2.1) % (id === 'dad' ? 4.2 : 3.4);
  ch.userData.eyes.forEach(e => { e.scale.y = blinkCycle < 0.12 ? 0.1 : 1; });
  if (ponySegments) ponySegments.forEach((seg, i) => { seg.rotation.z = Math.sin(t * 2.2 - i * 0.6) * (0.08 + i * 0.05); });
  // Keep the spinning nameplate above the head (it hops along)
  tagPoint.set(0, ch.userData.headTop + 0.26 + body.position.y, 0);
  ch.localToWorld(tagPoint);
  plates[id].group.position.copy(tagPoint);
  plates[id].update(t + (id === 'emmy' ? 1.1 : 0));
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (ride) { ride.camera.aspect = w / h; ride.camera.updateProjectionMatrix(); }
}
window.addEventListener('resize', () => { resize(); moveIndicator(); });

function updateHud(dt) {
  const d = ride.distance, kmh = ride.speedKmh;
  ui.dist.textContent = d;
  ui.speed.textContent = kmh;
  ui.gaugeArc.style.strokeDasharray = `${Math.min(1, kmh / 160) * 226} 302`;
  ui.gauge.classList.toggle('hot', kmh > 110);
  const from = previousMilestone(d), to = nextMilestone(d);
  ui.next.textContent = to;
  ui.nextFill.style.width = `${((d - from) / (to - from)) * 100}%`;
  ui.level.textContent = ride.level;
  ui.levelRing.style.strokeDasharray = `${((d % LEVEL_EVERY) / LEVEL_EVERY) * 169.6} 170`;
  ui.speedLines.style.opacity = paused ? 0 : Math.max(0, Math.min(0.8, (kmh - 75) / 50));
  ui.shield.hidden = ride.shields === 0;
  const patchOn = ride.onPatch;
  if (patchOn !== ui.patch.classList.contains('on')) {
    ui.patch.textContent = { ice: '❄️ Slippery ice!', quicksand: '🏜️ Quicksand! Slowing down…', oil: '🛢️ Oil slick!' }[ride.world.patchName];
    ui.patch.classList.toggle('on', patchOn);
  }
  if (ride.maxLives > 1) renderLives(ride.lives, ride.maxLives);
  hintTimer += dt;
  if (hintTimer > 8) ui.hint.classList.add('faded');
  if (ui.gameover.hidden) checkProgress(d);
}

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (ride) {
    if (!paused) ride.update(dt);
    updateHud(dt);
    outline.render(ride.scene, ride.camera);
    requestAnimationFrame(loop);
    return;
  }

  // Particles in the menu: snow falls, sand blows sideways, dust drifts
  const P = worldById(worldId).particles;
  const p = flakeGeo.attributes.position.array;
  for (let i = 0; i < FLAKES; i++) {
    p[i * 3 + 1] -= dt * (P.fall * 0.5 + (i % 5) * 0.12);
    p[i * 3] += (P.drift > 2 ? P.drift * 0.6 : Math.sin(t + i) * 0.1) * dt;
    if (p[i * 3 + 1] < 0) p[i * 3 + 1] = 14;
    if (p[i * 3] > 15) p[i * 3] = -15;
  }
  flakeGeo.attributes.position.needsUpdate = true;

  controls.update();
  animateCharacter(dad, 'dad', t, dt);
  animateCharacter(emmy, 'emmy', t, dt);
  for (const id of ['dad', 'emmy']) {
    const on = mode !== 'solo' || id === selectedRider;
    const ring = rings[id];
    ring.visible = on;
    ring.scale.setScalar(1 + Math.sin(t * 3 + (id === 'emmy' ? 1 : 0)) * 0.06);
    ring.material.opacity = 0.8 + Math.sin(t * 3) * 0.2;
    ring.rotation.z = t * 0.5;
  }
  // sled previews pop in and sway gently
  for (const pv of Object.values(previews)) {
    pv.pop = Math.min(1, pv.pop + dt * 2.2);
    const e = pv.pop;
    const s = e >= 1 ? 1 : 1 + Math.sin(e * Math.PI * 2.5) * (1 - e) * 0.35 - (1 - e) * 0.6;
    pv.group.scale.setScalar(Math.max(0.05, s));
    pv.group.rotation.y = pv.group.userData.baseRot + Math.sin(t * 0.8) * 0.12;
  }
  outline.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------- start ----------
buildWorldTiles();
buildSledTiles();
setWorld(worldId);
setMode(mode);
showName('dad');
showName('emmy');
$('wallet').textContent = wallet;
resize();
loop();
document.fonts?.ready.then(moveIndicator);

// Stop the slow camera spin while the player is dragging
controls.addEventListener('start', () => { controls.autoRotate = false; });

// Expose for quick debugging in the browser console
window.slideRush = { scene, camera, controls, characters, get ride() { return ride; }, setPaused, setMode, setWorld, setTab };
