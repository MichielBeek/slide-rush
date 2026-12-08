// Menu (character select) and switching to the ride.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { createDad, createEmmy } from './characters.js';
import { toon } from './toon.js';
import { createRide, nextMilestone, previousMilestone } from './ride.js';
import { createNameplate, PLATE_FONT } from './nameplate.js';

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
camera.position.set(0.3, 1.6, 6.3);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.78, 0);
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

// Spinning 3D nameplates above their heads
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
  tag.hidden = true; // in the menu the 3D nameplates are used instead
  tags[id] = tag;
}

function showName(id) {
  tags[id].textContent = nameOf(id);
  plates[id].setName(nameOf(id));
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

// Redraw the nameplates once the display font has loaded
document.fonts?.load(PLATE_FONT).then(() => { plates.dad.setName(nameOf('dad')); plates.emmy.setName(nameOf('emmy')); });

// Cards tilt toward the mouse, with a shine that follows it
document.querySelectorAll('.card').forEach(card => {
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    card.style.setProperty('--ry', `${(px - 0.5) * 10}deg`);
    card.style.setProperty('--rx', `${(0.5 - py) * 10}deg`);
    card.style.setProperty('--mx', `${px * 100}%`);
    card.style.setProperty('--my', `${py * 100}%`);
  });
  card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
});

// ---------- best distances (per solo rider, and per team mode) ----------
const BEST_KEY = 'slideRush.best';
let best = {};
try { best = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch { best = {}; }
const bestKey = () => (mode === 'solo' ? selectedRider : mode);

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
    const b = mode === 'solo' ? best[id] : best[mode];
    c.querySelector('.card-best').innerHTML = b ? `🏆 Best ${mode === 'solo' ? '' : 'together '}<b>${b} m</b>` : '';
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


// ---------- switching between menu and ride ----------
const $ = id => document.getElementById(id);
const ui = {
  dist: $('dist'), speed: $('speed'), gauge: document.querySelector('.gauge'), gaugeArc: $('gauge-arc'),
  next: $('next'), nextFill: $('nextfill'), speedLines: $('speedlines'), toasts: $('toasts'), confetti: $('confetti'),
  best: $('best'), lives: $('lives'),
  countdown: $('countdown'), pause: $('pause'), hint: $('ride-hint'),
  gameover: $('gameover'), goDist: $('go-dist'), goBest: $('go-best'), goSpeed: $('go-speed'), goJumps: $('go-jumps'),
};
let ride = null;
let paused = false;
let shownLives = -1;
let hintTimer = 0;
let lastMilestone = 0;   // the last milestone a pop-up was shown for
let recordShown = false; // "New record!" pop-up shown this run
let runBest = 0;         // the record before this run started

// Pop-ups when you pass a milestone
const CHEERS = { 50: 'Warming up!', 100: 'Nice!', 250: 'On fire!', 500: 'Unstoppable!', 750: 'Snow pro!', 1000: 'LEGEND!' };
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
  setTimeout(() => t.remove(), 2700);
}
function checkMilestones(d) {
  const m = previousMilestone(d);
  if (m > lastMilestone) {
    lastMilestone = m;
    showToast(`${m} m`, CHEERS[m] || (m >= 5000 ? 'Mountain master!' : 'Keep going!'));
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
  const heart = '<path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3 4 6.8 4c2.2 0 3.8 1.3 5.2 3 1.4-1.7 3-3 5.2-3C21 4 23.1 8 21.6 11.6 19.5 16.4 12 21 12 21z" fill="url(#hg)"/><path d="M6.5 6.5c-1.5.3-2.6 1.7-2.5 3.3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".7"/>';
  const defs = '<defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b8e"/><stop offset="1" stop-color="#e0194f"/></linearGradient></defs>';
  ui.lives.innerHTML = Array.from({ length: max }, (_, i) =>
    `<svg class="heart${i >= n ? ' lost' : ''}${i === n ? ' lost-now' : ''}" viewBox="0 0 24 24">${defs}${heart}</svg>`).join('');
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
  lastMilestone = 0;
  recordShown = false;
  runBest = best[bestKey()] || 0;
  ui.toasts.innerHTML = '';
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
      if (isRecord) confetti(140);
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
  for (const id of ['dad', 'emmy']) tags[id].hidden = true;
  ui.speedLines.style.opacity = 0;
  controls.enabled = true;
  refreshCards(); // show new best distances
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
window.addEventListener('resize', resize);
resize();

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (ride) {
    if (!paused) ride.update(dt);
    const d = ride.distance, kmh = ride.speedKmh;
    ui.dist.textContent = d;
    ui.speed.textContent = kmh;
    ui.gaugeArc.style.strokeDasharray = `${Math.min(1, kmh / 130) * 226} 302`;
    ui.gauge.classList.toggle('hot', kmh > 95);
    const from = previousMilestone(d), to = nextMilestone(d);
    ui.next.textContent = to;
    ui.nextFill.style.width = `${((d - from) / (to - from)) * 100}%`;
    ui.speedLines.style.opacity = paused ? 0 : Math.max(0, Math.min(0.75, (kmh - 70) / 45));
    if (ui.gameover.hidden) checkMilestones(d);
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
  for (const id of ['dad', 'emmy']) {
    const on = mode !== 'solo' || id === selectedRider;
    const ring = rings[id];
    ring.visible = on;
    ring.scale.setScalar(1 + Math.sin(t * 3 + (id === 'emmy' ? 1 : 0)) * 0.06);
    ring.material.opacity = 0.8 + Math.sin(t * 3) * 0.2;
    ring.rotation.z = t * 0.5;
  }
  outline.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();

// Stop the slow camera spin while the player is dragging
controls.addEventListener('start', () => { controls.autoRotate = false; });

// Expose for quick debugging in the browser console
window.slideRush = { scene, camera, controls, characters, get ride() { return ride; }, setPaused, setMode };
