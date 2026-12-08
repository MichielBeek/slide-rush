// Menu (character select) and switching to the ride.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { createDad, createEmmy } from './characters.js';
import { toon } from './toon.js';
import { createRide } from './ride.js';

// ---------- renderer, scene, camera ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping; // keep colors bright and punchy, cartoon style

// Draws a dark outline around every object, like a cartoon drawing
const outline = new OutlineEffect(renderer, { defaultThickness: 0.0035, defaultColor: [0.08, 0.08, 0.12] });

const scene = new THREE.Scene();
// Sky: a soft gradient from deep blue at the top to pale blue at the horizon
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
scene.fog = new THREE.Fog(0xd6eeff, 14, 48);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
camera.position.set(0.3, 1.45, 5.6);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.62, 0);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 2;
controls.maxDistance = 8;
controls.maxPolarAngle = Math.PI * 0.49;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.6;

// ---------- light ----------
scene.add(new THREE.HemisphereLight(0xe8f4ff, 0xb8c8e0, 1.3));
// A light from behind makes a bright edge around the characters ("rim light")
const rim = new THREE.DirectionalLight(0xcfe6ff, 1.4);
rim.position.set(-3, 4, -6);
scene.add(rim);
const sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
sun.position.set(4, 8, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -4; sun.shadow.camera.right = 4;
sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -4;
sun.shadow.bias = -0.0005;
scene.add(sun);

// ---------- snowy world ----------
const snow = toon(0xe4eefa, { outline: false });
const snowOutlined = toon(0xeef4fc, { outlineColor: 0x9db4d6, thickness: 0.003 });
const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), snow);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Little snow podium the characters stand on
const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.12, 48), toon(0xd6e5f8, { outlineColor: 0x8aa6cf, thickness: 0.003 }));
podium.position.y = 0.06;
podium.receiveShadow = true;
scene.add(podium);

// Snowy pine trees and snow mounds around the edge
const trunkMat = toon(0x7a5232);
const leafMat = toon(0x2e8a5c, { outlineColor: 0x14402a });
function pineTree(x, z, s) {
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 8), trunkMat);
  trunk.position.y = 0.3;
  t.add(trunk);
  for (let i = 0; i < 3; i++) {
    const r = 1.0 - i * 0.25, h = 1.2 - i * 0.2, y = 0.8 + i * 0.6;
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), leafMat);
    leaves.position.y = y;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, h * 0.45, 8), snowOutlined);
    cap.position.y = y + h * 0.3;
    t.add(leaves, cap);
  }
  t.traverse(m => { m.castShadow = true; });
  t.position.set(x, 0, z);
  t.scale.setScalar(s);
  t.rotation.y = Math.random() * Math.PI;
  scene.add(t);
}
for (let i = 0; i < 34; i++) {
  const a = (i / 34) * Math.PI * 2 + Math.random() * 0.2;
  const d = 7 + Math.random() * 12;
  pineTree(Math.cos(a) * d, Math.sin(a) * d, 0.8 + Math.random() * 1.1);
}
for (let i = 0; i < 18; i++) {
  const a = Math.random() * Math.PI * 2, d = 3.5 + Math.random() * 8;
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), snow);
  mound.scale.set(0.6 + Math.random(), 0.25 + Math.random() * 0.3, 0.6 + Math.random());
  mound.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
  mound.receiveShadow = true;
  scene.add(mound);
}

// Falling snowflakes
const FLAKES = 1400;
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) {
  flakePos[i * 3] = (Math.random() - 0.5) * 30;
  flakePos[i * 3 + 1] = Math.random() * 14;
  flakePos[i * 3 + 2] = (Math.random() - 0.5) * 30;
}
const flakeGeo = new THREE.BufferGeometry();
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.9 }));
flakes.material.userData.outlineParameters = { visible: false };
scene.add(flakes);

// ---------- the characters ----------
const dad = createDad();
dad.position.set(-0.5, 0.12, 0);
dad.rotation.y = 0.15;
const emmy = createEmmy();
emmy.position.set(0.5, 0.12, 0.15);
emmy.rotation.y = -0.2;
scene.add(dad, emmy);
const characters = { dad, emmy };

// ---------- names (editable, remembered in the browser) ----------
const NAMES_KEY = 'slideRush.names';
const defaultNames = { dad: 'Papa', emmy: 'Emmy' };
let names = { ...defaultNames };
try { names = { ...names, ...JSON.parse(localStorage.getItem(NAMES_KEY) || '{}') }; } catch { /* ignore bad data */ }
const nameOf = id => names[id] || defaultNames[id];

const tagsLayer = document.getElementById('tags');
const tags = {};
for (const id of ['dad', 'emmy']) {
  const tag = document.createElement('div');
  tag.className = `tag ${id}`;
  tagsLayer.appendChild(tag);
  tags[id] = tag;
}

function showName(id) {
  tags[id].textContent = nameOf(id);
  const card = document.querySelector(`.card[data-character="${id}"]`);
  card.querySelector('.avatar').textContent = nameOf(id).charAt(0).toUpperCase();
}

const actions = { dad: 0, emmy: 0 }; // time left in the hello-animation

document.querySelectorAll('.card').forEach(card => {
  const id = card.dataset.character;
  const input = card.querySelector('.name');
  input.value = names[id];
  showName(id);

  input.addEventListener('input', () => {
    names[id] = input.value.trim();
    showName(id);
    localStorage.setItem(NAMES_KEY, JSON.stringify(names));
  });
  input.addEventListener('blur', () => { // an empty name falls back to the default
    if (!input.value.trim()) { input.value = defaultNames[id]; names[id] = defaultNames[id]; showName(id); localStorage.setItem(NAMES_KEY, JSON.stringify(names)); }
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });

  card.addEventListener('click', e => {
    if (mode === 'solo') selectRider(id);
    if (e.target !== input) actions[id] = 1.6; // wave hello
  });
});

// ---------- game modes ----------
const K = k => `<kbd>${k}</kbd>`;
const MODES = {
  solo: {
    title: 'Single player',
    desc: 'One rider, one sled. Pick who rides and dodge everything on the mountain.',
    keys: {
      dad: `${K('WASD')}<span class="sep">or</span>${K('Arrows')}<span class="sep">·</span>${K('Space')} jump`,
      emmy: `${K('WASD')}<span class="sep">or</span>${K('Arrows')}<span class="sep">·</span>${K('Space')} jump`,
    },
  },
  duo: {
    title: 'Duo',
    desc: 'Two sleds side by side. You can never be more than 8 m apart, and you share 3 lives.',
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
let mode = 'solo';
let selectedRider = 'dad';

function selectRider(id) {
  selectedRider = id;
  refreshCards();
}
function refreshCards() {
  document.querySelectorAll('.card').forEach(c => {
    const id = c.dataset.character;
    c.classList.toggle('selected', mode !== 'solo' || id === selectedRider);
    c.querySelector('.keys').innerHTML = MODES[mode].keys[id];
    c.querySelector('.badge').textContent = mode === 'solo' ? (id === selectedRider ? 'Riding' : 'Tap to ride') : (id === 'dad' ? 'Player 1' : 'Player 2');
  });
}
const modeIndicator = document.querySelector('.mode-indicator');
function moveIndicator() {
  const btn = document.querySelector(`.mode[data-mode="${mode}"]`);
  modeIndicator.style.width = `${btn.offsetWidth}px`;
  modeIndicator.style.transform = `translateX(${btn.offsetLeft}px)`;
}
function setMode(m) {
  mode = m;
  document.body.dataset.mode = m;
  document.querySelectorAll('.mode').forEach(b => b.classList.toggle('selected', b.dataset.mode === m));
  document.getElementById('mode-title').textContent = MODES[m].title;
  document.getElementById('mode-desc').textContent = MODES[m].desc;
  moveIndicator();
  refreshCards();
}
document.querySelectorAll('.mode').forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
setMode('solo');
document.fonts?.ready.then(moveIndicator);

// ---------- best distances (per solo rider, and per team mode) ----------
const BEST_KEY = 'slideRush.best';
let best = {};
try { best = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch { best = {}; }
const bestKey = () => (mode === 'solo' ? selectedRider : mode);

// ---------- switching between menu and ride ----------
const $ = id => document.getElementById(id);
const ui = {
  dist: $('dist'), speed: $('speed'), speedFill: $('speedfill'), best: $('best'), lives: $('lives'),
  countdown: $('countdown'), pause: $('pause'), hint: $('ride-hint'),
  gameover: $('gameover'), goDist: $('go-dist'), goBest: $('go-best'), goSpeed: $('go-speed'), goJumps: $('go-jumps'),
};
let ride = null;
let paused = false;
let shownLives = -1;
let hintTimer = 0;

function setPaused(v) {
  paused = v;
  ui.pause.hidden = !v;
}

function rideHint() {
  const g = (...parts) => `<span class="grp">${parts.join('')}</span>`;
  const who = id => `<span class="who ${id}">${nameOf(id)}</span>`;
  if (mode === 'duo') {
    return g(who('dad'), K('W'), K('A'), K('S'), K('D'), '+', K('Space')) + g(who('emmy'), K('←'), K('↑'), K('↓'), K('→'), '+', K('Num 0')) + g(K('P'), 'pause');
  }
  if (mode === 'together') {
    return g(who('dad'), K('A'), K('D'), 'steer', K('W'), K('S'), 'speed') + g(who('emmy'), K('←'), K('→'), 'lean', K('Num 0'), 'jump') + g(K('P'), 'pause');
  }
  return g('Steer', K('A'), K('D'), '/', K('←'), K('→')) + g('Speed', K('W'), K('S')) + g('Jump', K('Space'), '/', K('Num 0')) + g(K('P'), 'pause', K('Esc'), 'menu');
}

function renderLives(n, max) {
  if (n === shownLives) return;
  shownLives = n;
  ui.lives.innerHTML = Array.from({ length: max }, (_, i) => `<span class="heart${i >= n ? ' lost' : ''}">❤️</span>`).join('');
}

function startRide() {
  if (ride) ride.dispose();
  setPaused(false);
  ui.gameover.hidden = true;
  document.body.className = 'screen-ride';
  controls.enabled = false;
  ui.best.textContent = best[bestKey()] || 0;
  ui.hint.innerHTML = rideHint();
  ui.hint.classList.remove('faded');
  hintTimer = 0;
  shownLives = -1;
  ride = createRide({
    mode,
    riderId: selectedRider,
    onCountdown: n => {
      ui.countdown.textContent = n ?? '';
      ui.countdown.classList.toggle('go', n === 'Go!');
      ui.countdown.classList.remove('pop');
      void ui.countdown.offsetWidth; // restart the pop animation
      if (n != null) ui.countdown.classList.add('pop');
    },
    onGameOver: ({ distance, topSpeed, jumps }) => {
      const key = bestKey();
      const isRecord = distance > (best[key] || 0);
      if (isRecord) {
        best[key] = distance;
        localStorage.setItem(BEST_KEY, JSON.stringify(best));
      }
      ui.goDist.textContent = distance;
      ui.goBest.textContent = isRecord ? '🏆 New record!' : `Best: ${best[key]} m`;
      ui.goBest.classList.toggle('record', isRecord);
      ui.goSpeed.textContent = topSpeed;
      ui.goJumps.textContent = jumps;
      ui.gameover.hidden = false;
    },
  });
  ui.lives.hidden = ride.maxLives <= 1;
  for (const id of ['dad', 'emmy']) tags[id].hidden = mode !== 'duo';
  resize();
}

function toMenu() {
  if (ride) { ride.dispose(); ride = null; }
  setPaused(false);
  ui.gameover.hidden = true;
  ui.countdown.textContent = '';
  document.body.className = 'screen-menu';
  for (const id of ['dad', 'emmy']) tags[id].hidden = false;
  controls.enabled = true;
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

// Name tags above both riders in Duo mode
const tagVec = new THREE.Vector3();
function placeRideTags() {
  if (mode !== 'duo' || !ride) return;
  for (const a of ride.tagAnchors()) {
    const tag = tags[a.id];
    tagVec.copy(a.pos).project(ride.camera);
    tag.hidden = !a.visible || tagVec.z > 1;
    tag.style.left = `${(tagVec.x * 0.5 + 0.5) * window.innerWidth}px`;
    tag.style.top = `${(-tagVec.y * 0.5 + 0.5) * window.innerHeight}px`;
  }
}

// ---------- animation ----------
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
  const open = blinkCycle < 0.12 ? 0.1 : 1;
  ch.userData.eyes.forEach(e => { e.scale.y = open; });

  // Emmy's ponytail swings
  if (ponySegments) {
    ponySegments.forEach((seg, i) => {
      seg.rotation.z = Math.sin(t * 2.2 - i * 0.6) * (0.08 + i * 0.05);
    });
  }

  // Keep the name tag above the head
  tagPoint.set(0, ch.userData.headTop + 0.18 + body.position.y, 0);
  ch.localToWorld(tagPoint);
  tagPoint.project(camera);
  const tag = tags[id];
  tag.style.left = `${(tagPoint.x * 0.5 + 0.5) * window.innerWidth}px`;
  tag.style.top = `${(-tagPoint.y * 0.5 + 0.5) * window.innerHeight}px`;
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (ride) { ride.camera.aspect = w / h; ride.camera.updateProjectionMatrix(); }
}
window.addEventListener('resize', resize);
resize();

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (ride) {
    if (!paused) ride.update(dt);
    ui.dist.textContent = ride.distance;
    ui.speed.textContent = ride.speedKmh;
    ui.speedFill.style.width = `${Math.min(100, (ride.speedKmh / 120) * 100)}%`;
    if (ride.maxLives > 1) renderLives(ride.lives, ride.maxLives);
    hintTimer += dt;
    if (hintTimer > 8) ui.hint.classList.add('faded');
    placeRideTags();
    outline.render(ride.scene, ride.camera);
    requestAnimationFrame(loop);
    return;
  }

  // Snowflakes drift down and start again at the top
  const p = flakeGeo.attributes.position.array;
  for (let i = 0; i < FLAKES; i++) {
    p[i * 3 + 1] -= dt * (0.6 + (i % 5) * 0.12);
    p[i * 3] += Math.sin(t + i) * dt * 0.1;
    if (p[i * 3 + 1] < 0) p[i * 3 + 1] = 14;
  }
  flakeGeo.attributes.position.needsUpdate = true;

  controls.update();
  animateCharacter(dad, 'dad', t, dt);
  animateCharacter(emmy, 'emmy', t, dt);
  outline.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();

// Stop the slow camera spin while the player is dragging
controls.addEventListener('start', () => { controls.autoRotate = false; });

// Expose for quick debugging in the browser console
window.slideRush = { scene, camera, controls, characters, get ride() { return ride; }, setPaused, setMode };
