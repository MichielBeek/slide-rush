// The opening of the game: a title screen that waits for a key, and then a show of less than 5 seconds.
// Papa and Emmy race down the mountain, fly off a ramp, somersault in slow motion and land right in front of you.
import * as THREE from 'three';
import { createDad, createEmmy } from './characters.js';
import { buildClouds, buildMountains, buildRamp, randomTree } from './props.js';
import { sledById } from './sleds.js';
import { SLED_SIZES } from './ride.js';
import { toon } from './toon.js';
import { applyPose, lerp, ramp } from './idle.js';

const TAKEOFF = 1.5, LAND = 3.2, END = 4.9; // the moments of the show, in seconds
const TILT = 0.16;                          // how steep the hill is
const LIP = 1.95, TOUCH = 14;               // where the ramp ends, and where they come down (meters along the hill)

function dot() { // a soft round dot for snow and sparks
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, '#fff'); grad.addColorStop(0.5, 'rgba(255,255,255,0.85)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function sunset() {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 256);
  [[0, '#1c1258'], [0.35, '#5a2a9c'], [0.62, '#e0559a'], [0.85, '#ffa25e'], [1, '#ffd98a']].forEach(s => grad.addColorStop(...s));
  g.fillStyle = grad; g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @param onSound(name)  plays a sound
 * @param onSlam()       the moment they land: the big letters smash into the picture
 * @param onEnd()        the show is over
 */
export function createTitle({ onSound, onSlam, onEnd }) {
  const scene = new THREE.Scene();
  scene.background = sunset();
  scene.fog = new THREE.Fog(0xe79ac0, 40, 150);
  scene.add(new THREE.HemisphereLight(0xffe0f0, 0xa99be0, 1.5));
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);

  // Everything stands on one tilted hill: +z is downhill, towards you
  const hill = new THREE.Group();
  hill.rotation.x = TILT;
  scene.add(hill);
  const snow = new THREE.Mesh(new THREE.PlaneGeometry(300, 240), toon(0xf1f0ff, { outline: false }));
  snow.rotation.x = -Math.PI / 2;
  snow.position.z = -60;
  snow.receiveShadow = true;
  hill.add(snow);
  for (let i = 0; i < 70; i++) {
    const t = randomTree(), s = i % 2 ? 1 : -1;
    t.position.set(s * (5.5 + Math.random() ** 1.6 * 34), 0, 16 - Math.random() * 110);
    if (t.position.z > -4) t.position.x += s * 6; // keep clear of the camera
    t.rotation.set(-TILT, Math.random() * 3, 0);
    t.scale.setScalar(1 + Math.random() * 1.4);
    hill.add(t);
  }
  const jump = buildRamp();
  jump.rotation.y = Math.PI;
  jump.scale.set(2.2, 1.6, 1.3);
  hill.add(jump);
  scene.add(buildMountains(), buildClouds(10, 0xffc4de));

  // ---------- Papa and Emmy on their sleds ----------
  const sled = sledById('classic');
  const actors = [['dad', createDad(), -1, 0.42], ['emmy', createEmmy(), 1, 0.26]].map(([who, model, side, seatZ]) => {
    const flyer = new THREE.Group(); // turns around the middle of sled and rider together
    const inner = new THREE.Group();
    inner.position.y = -0.6;
    flyer.rotation.order = 'YXZ';
    flyer.add(inner);
    const toy = sled.build(SLED_SIZES[who]);
    inner.add(toy);
    hill.add(flyer);
    for (const g of [flyer, model]) g.traverse(m => { m.castShadow = true; });
    return { who, model, side, seatZ, flyer, inner, deck: toy.userData.deckTop };
  });

  // ---------- particles: snow spray, the big splash and fireworks ----------
  const tex = dot();
  function points(n, size) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-999), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const mat = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, fog: false });
    mat.userData.outlineParameters = { visible: false };
    const p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    hill.add(p);
    return geo.attributes;
  }
  const R = (a, b) => a + Math.random() * (b - a);
  const SPRAY = 420, sprayAt = points(SPRAY, 0.22);
  const spray = Array.from({ length: SPRAY }, (_, i) => ({ born: R(0.1, TAKEOFF), a: actors[i % 2], vx: R(-2.2, 2.2), vy: R(1, 3.6), vz: R(0, 6) }));
  const SPLASH = 420, splashAt = points(SPLASH, 0.3);
  const splash = Array.from({ length: SPLASH }, (_, i) => { const w = R(0, 6.28), f = R(1, 6); return { x: (i % 2 ? 1 : -1) * 1.1, vx: Math.cos(w) * f, vz: Math.sin(w) * f + 2.5, vy: R(2, 8) }; });
  const BURSTS = [ // when, x, y, z, color
    [1.95, -7, 8, -6, 0xffd23f], [2.35, 6, 9, -10, 0xff4fa3], [2.75, -2, 11, -14, 0x45e0ff],
    [3.25, -10, 9, -12, 0xff7a3d], [3.3, 10, 9, -12, 0x7dff6b], [3.65, 0, 12, -16, 0xffd23f], [4.0, -7, 10, -10, 0xc58bff], [4.3, 8, 11, -12, 0x45e0ff],
  ];
  const PER = 90, boomAt = points(BURSTS.length * PER, 0.75);
  const sparks = BURSTS.flatMap(([at, x, y, z, color]) => Array.from({ length: PER }, () => ({
    at, x, y, z, d: new THREE.Vector3().randomDirection().multiplyScalar(R(7, 12)), c: new THREE.Color(Math.random() < 0.25 ? 0xffffff : color),
  })));

  sparks.forEach((p, i) => boomAt.color.setXYZ(i, p.c.r, p.c.g, p.c.b));

  // ---------- where everyone is at time t ----------
  function follow(a, t) {
    const { side } = a, o = { x: 0, y: 0, z: 0, yaw: Math.PI, pitch: 0, roll: 0 };
    if (t < TAKEOFF) { // racing down, crossing over each other
      const k = t / TAKEOFF;
      o.z = -30 + (30 + LIP) * k ** 1.3 - side * 1.5 * Math.sin(k * Math.PI);
      o.x = side * 1.1 * Math.cos(k * Math.PI * 2);
      o.roll = side * Math.sin(k * Math.PI * 2) * 0.3 * Math.sin(k * Math.PI);
      const up = Math.min(1, Math.max(0, (o.z + LIP) / (LIP * 2)));
      o.y = up * 1.04 + Math.abs(Math.sin(t * 22 + side)) * 0.05 * ramp(0, 0.3, t);
      o.pitch = up > 0 ? 0.26 : 0;
    } else if (t < LAND) { // through the air: fast, then slow motion, then fast again
      const u = (t - TAKEOFF) / (LAND - TAKEOFF), k = u + 0.11 * Math.sin(u * Math.PI * 2);
      o.x = side * 1.1;
      o.z = lerp(LIP, TOUCH, k);
      o.y = 1.04 * (1 - k) + 14.5 * k * (1 - k);
      const e = ramp(0.06, 0.94, k) * Math.PI * 2;
      o.pitch = 0.26 * (1 - k);
      if (a.who === 'dad') o.pitch += e;        // Papa: a backflip
      else { o.roll = e; o.yaw += e; }          // Emmy: a corkscrew
    } else { // down! and sliding sideways to a stop
      const s = t - LAND;
      o.x = side * (1.1 + 0.5 * ramp(0, 0.6, s));
      o.z = TOUCH + 2 * (1 - Math.exp(-4 * s));
      o.y = Math.abs(Math.sin(s * 11)) * 0.35 * Math.exp(-5 * s);
      o.yaw += side * 0.9 * ramp(0, 0.45, s);
    }
    return o;
  }

  const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Vector3();
  function moveActors(t, idle) {
    for (const a of actors) {
      const o = follow(a, t), u = a.model.userData, small = a.who === 'emmy';
      a.flyer.position.set(o.x, o.y + 0.6, o.z);
      a.flyer.rotation.set(o.pitch, o.yaw, o.roll);
      const s = t - LAND - 0.2, k = Math.min(1, Math.max(0, s / 0.4));
      if (s < 0) { // on the sled
        if (a.model.parent !== a.inner) a.inner.add(a.model);
        a.model.position.set(0, a.deck, a.seatZ);
        a.model.rotation.set(0, Math.PI, 0);
        const air = ramp(TAKEOFF, TAKEOFF + 0.3, t) - ramp(LAND - 0.25, LAND, t), arms = air * (2.1 + Math.sin(t * 16) * 0.25);
        applyPose(a.model, {
          sit: 1, armLx: lerp(-0.95, 0, air), armRx: lerp(-0.95, 0, air), armLz: -0.18 - arms, armRz: 0.18 + arms,
          headZ: t === 0 ? Math.sin(idle * 3 + a.side) * 0.12 : 0, headY: t === 0 ? -a.side * 0.15 : 0,
        });
      } else { // jump off and strike a pose
        if (a.model.parent !== hill) hill.add(a.model);
        v.set(o.x, o.y + a.deck, o.z);
        w.set(a.side * 0.72, 0, 17.6);
        const e = ramp(0, 1, k), p = Math.max(0, s - 0.4);
        a.model.position.lerpVectors(v, w, e);
        a.model.position.y += Math.sin(k * Math.PI) * 1.0 + (small ? Math.abs(Math.sin(p * 6.5)) * 0.2 : 0);
        a.model.rotation.set(-TILT * e, lerp(a.side * 0.9, 0, e) - (small ? (1 - e) * Math.PI * 2 : 0), 0);
        const pump = Math.max(0, Math.sin(p * 9)), arms = small ? 2.5 + Math.sin(p * 14) * 0.2 : 1.8 + pump * 0.5;
        applyPose(a.model, {
          sit: 1 - e, armLz: -lerp(0.12, arms, e), armRz: lerp(0.12, arms, e), legsZ: e * (small ? 0.08 : 0.16),
          big: small ? 1 : 1 + pump * 0.05 * e, headZ: Math.sin(p * 6) * 0.1 * e,
        });
      }
      const blink = ((t + idle + a.side + 3) % 2.9) < 0.12 ? 0.1 : 1;
      u.eyes.forEach(eye => { eye.scale.y = blink; });
      u.ponySegments?.forEach((seg, j) => { seg.rotation.z = Math.sin((t + idle) * 8 - j * 0.7) * (0.1 + j * 0.06); });
    }
  }

  function moveParticles(t) {
    spray.forEach((p, i) => {
      const s = t - p.born;
      if (s < 0 || s > 0.8) { sprayAt.position.setXYZ(i, 0, -999, 0); return; }
      const o = follow(p.a, p.born);
      sprayAt.position.setXYZ(i, o.x + p.vx * s, Math.max(0, o.y + p.vy * s - 4.5 * s * s), o.z - 0.4 - p.vz * s);
    });
    splash.forEach((p, i) => {
      const s = t - LAND;
      if (s < 0 || s > 1.7) { splashAt.position.setXYZ(i, 0, -999, 0); return; }
      splashAt.position.setXYZ(i, p.x + p.vx * s, p.vy * s - 5 * s * s + 0.05, TOUCH + 0.6 + p.vz * s);
    });
    sparks.forEach((p, i) => {
      const s = t - p.at;
      if (s < 0 || s > 1.3 || (s > 0.8 && Math.sin(s * 45 + i * 2) < 0)) { // gone, or twinkling
        boomAt.position.setXYZ(i, 0, -999, 0); return;
      }
      const far = (1 - Math.exp(-2.6 * s)) / 2.6 * 1.6;
      boomAt.position.setXYZ(i, p.x + p.d.x * far, p.y + p.d.y * far - 1.1 * s * s, p.z + p.d.z * far);
    });
    for (const at of [sprayAt, splashAt, boomAt]) at.position.needsUpdate = true;
  }

  function moveCamera(t, idle) {
    const o = follow(actors[0], t), o2 = follow(actors[1], t), z = (o.z + o2.z) / 2, y = (o.y + o2.y) / 2;
    let fov = 45, roll = 0;
    if (t < TAKEOFF) { // backing away in front of them, then around the ramp
      const k = ramp(0, TAKEOFF, t);
      v.set(4.2 * ramp(0.4, 1.15, t) + Math.sin(idle * 0.7) * 0.25 * (1 - k), lerp(1.15, 2.9, ramp(0.5, 1.4, t)), z + lerp(4.6, 3.4, k));
      w.set(0, 1.05 + y * 0.8, z);
      fov = lerp(45, 68, ramp(0.1, 1.2, t));
      roll = 0.12 * ramp(0.4, 1.3, t);
    } else if (t < LAND) { // flying around them
      const u = (t - TAKEOFF) / (LAND - TAKEOFF), e = ramp(0, 0.75, u), f = 1 - e, ahead = ramp(0.6, 1, u);
      const ang = 0.89 * f, r = lerp(5.4, 4.2, ramp(0, 0.3, u)); // a close circle around them, and on ahead to where they land
      v.set(Math.sin(ang) * r, y + lerp(1.8, 0.1, ramp(0, 0.4, u)), z + Math.cos(ang) * r).lerp(w.set(0, 1.25, 22.8), ahead);
      w.set(0, y + 0.8, z);
      fov = lerp(68, 48, ramp(0, 0.5, u));
      roll = 0.12 * f;
    } else { // they land right in front of you
      const s = t - LAND, shake = 0.3 * Math.exp(-5 * s), e = ramp(0, 0.35, s);
      v.set(Math.sin(s * 70) * shake, 1.25 + Math.cos(s * 83) * shake, 22.8 - 0.35 * s);
      w.set(0, lerp(y + 0.8, 1.95, e), lerp(z, 17.6, e));
      fov = 48;
    }
    camera.position.copy(hill.localToWorld(q.copy(v)));
    camera.lookAt(hill.localToWorld(q.copy(w)));
    camera.rotateZ(roll);
    camera.fov = Math.min(100, fov * Math.max(1, 1.2 / camera.aspect)); // narrow screen: look wider
    camera.updateProjectionMatrix();
    // the sunlight travels along
    hill.localToWorld(q.set(0, 0, z));
    sun.target.position.copy(q);
    sun.position.copy(q).add(v.set(5, 9, 7));
  }

  // ---------- the clock ----------
  const CUES = [[0, 'titleGo'], [TAKEOFF, 'launch'], [TAKEOFF + 0.25, 'slowmo'], [LAND, 'boom'], [LAND + 0.15, 'record'], ...BURSTS.map(b => [b[0], 'firework'])].sort((a, b) => a[0] - b[0]);
  let t = 0, idle = 0, playing = false, over = false, cue = 0, slammed = false;
  hill.updateMatrixWorld(true);
  function show() { moveActors(t, idle); moveParticles(t); moveCamera(t, idle); }
  show();

  return {
    scene, camera,
    get time() { return t; },
    get playing() { return playing; },
    start() { playing = true; },
    skip() { if (!over) { over = true; onEnd?.(); } },
    update(dt) {
      if (over) return;
      idle += dt;
      if (playing) {
        t += dt;
        while (cue < CUES.length && t >= CUES[cue][0]) onSound?.(CUES[cue++][1]);
        if (!slammed && t >= LAND) { slammed = true; onSlam?.(); }
        if (t >= END) { this.skip(); return; }
      }
      show();
    },
    dispose() { scene.traverse(o => o.geometry?.dispose()); tex.dispose(); scene.background.dispose(); sun.shadow.map?.dispose(); },
  };
}
