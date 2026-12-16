// Title screen and opening show.
//
// The opening of the game: a title screen that waits for a key, and then a show of less than 5 seconds.
// Papa and Emmy race down the mountain, fly off a ramp, somersault in slow motion and land right in front of you.
import * as THREE from 'three';
import { createDad, createEmmy } from './characters.js';
import { buildRamp } from './props.js';
import { randomTree, forestTrees, buildMountainRange, buildFluffyClouds } from './gfx/nature.js';
import { buildSky } from './gfx/sky.js';
import { createParticles, PIC } from './gfx/particles.js';
import { enhanceSurface } from './surface.js';
import { env, applyMood, moodOf } from './gfx/env.js';
import { worldById } from './worlds.js';
import { sledById } from './sleds.js';
import { SLED_SIZES } from './ride.js';
import { toon } from './toon.js';
import { applyPose, lerp, ramp, hands, SIT_ARMS } from './pose.js';

const TAKEOFF = 1.5, LAND = 3.2, END = 4.9; // the moments of the show, in seconds
const TILT = 0.16;                          // how steep the hill is
const LIP = 1.95, TOUCH = 14;               // where the ramp ends, and where they come down (meters along the hill)

/**
 * @param onSound(name)  plays a sound
 * @param onSlam()       the moment they land: the big letters smash into the picture
 * @param onEnd()        the show is over
 */
export function createTitle({ onSound, onSlam, onEnd }) {
  const scene = new THREE.Scene();
  scene.add(buildSky());
  scene.fog = new THREE.Fog(0xe79ac0, 40, 150);
  const hemi = new THREE.HemisphereLight(0xffe0f0, 0xa99be0, 1.5);
  scene.add(hemi);
  // a warm evening: the sun hangs low behind them
  const C = h => new THREE.Color(h);
  const mood = {
    ...moodOf(worldById('snow'), 'golden'), band: [-0.06, 0.12, 0.6], el: 0.07, az: -0.3,
    top: C(0x2a1a86), mid: C(0xf0609c), low: C(0xffc070), fog: C(0xf2a6b8), mistCol: C(0xffb8a8), cloudLit: C(0xffd0b0), cloudShade: C(0x9a4fb0), stars: 0.5,
    sun: C(0xffdcc0), hemiSky: C(0xffe2f0), hemiGround: C(0xb49cf0), sunPow: 2.1, hemiPow: 1.5, light: C(0xfff4ec), dark: C(0xe0d4ff), rays: 0.4, vig: 0.25, flare: 0,
  };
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
  const snow = new THREE.Mesh(new THREE.PlaneGeometry(300, 240), enhanceSurface(toon(0xf1f0ff, { outline: false }).clone(), 'snow'));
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
  const range = buildMountainRange(), clouds = buildFluffyClouds(10);
  range.scale.set(1.2, 0.8, 1.2);
  scene.add(range, clouds);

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
  const parts = createParticles(hill, 1800);
  const R = (a, b) => a + Math.random() * (b - a);
  const BURSTS = [ // when, x, y, z, color
    [1.95, -7, 8, -6, 0xffd23f], [2.35, 6, 9, -10, 0xff4fa3], [2.75, -2, 11, -14, 0x45e0ff],
    [3.25, -10, 9, -12, 0xff7a3d], [3.3, 10, 9, -12, 0x7dff6b], [3.65, 0, 12, -16, 0xffd23f], [4.0, -7, 10, -10, 0xc58bff], [4.3, 8, 11, -12, 0x45e0ff],
  ];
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
        const arm = lerp(SIT_ARMS.armLx, 0, air), bend = lerp(SIT_ARMS.elbowL, 0.4 + Math.sin(t * 13 + a.side) * 0.3, air);
        applyPose(a.model, {
          sit: 1, armLx: arm, armRx: arm, armLz: SIT_ARMS.armLz - arms, armRz: SIT_ARMS.armRz + arms, elbowL: bend, elbowR: bend,
          headZ: t === 0 ? Math.sin(idle * 3 + a.side) * 0.12 : 0, headY: t === 0 ? -a.side * 0.15 : 0,
        });
      } else { // jump off and strike a pose
        if (a.model.parent !== hill) hill.add(a.model);
        v.set(o.x, o.y + a.deck, o.z);
        w.set(a.side * 0.72, 0, 17.6);
        const e = ramp(0, 1, k), p = Math.max(0, s - 0.4);
        a.model.position.lerpVectors(v, w, e);
        const bounce = Math.abs(Math.sin(p * 6.5)); // Emmy keeps jumping for joy
        a.model.position.y += Math.sin(k * Math.PI) * 1.0 + (small ? bounce * 0.2 : 0);
        a.model.rotation.set(-TILT * e, lerp(a.side * 0.9, 0, e) - (small ? (1 - e) * Math.PI * 2 : 0), 0);
        const pump = Math.max(0, Math.sin(p * 9)), air = Math.sin(k * Math.PI), landed = ramp(0.75, 1, k);
        const pose = small
          ? { // knees pulled up in the air, toes down; a soft landing each time
            armLz: -lerp(0.2, 2.5 + Math.sin(p * 14) * 0.2, e), armRz: lerp(0.2, 2.5 - Math.sin(p * 14) * 0.2, e),
            elbowL: 0.35 + Math.sin(p * 14) * 0.2 * e, elbowR: 0.35 - Math.sin(p * 14) * 0.2 * e,
            tip: Math.min(1, bounce * 2) * landed, down: Math.max(0, 0.45 - bounce) * 0.35 * landed,
            kneeL: air * 1.6, kneeR: air * 0.9, legLx: -air * 0.9, legRx: -air * 0.2, air: landed ? bounce * 0.2 : 1,
          }
          : { // Papa: double biceps
            ...hands([0.36 - pump * 0.12, 0.46 - pump * 0.06, 0.04], [1, -0.25, 0]), ikL: e, ikR: e, wristLx: -0.5 * e, wristRx: -0.5 * e,
            footLx: -0.2 * e, footRx: 0.2 * e, down: (0.06 + pump * 0.08) * landed, twist: Math.sin(p * 3) * 0.2 * e,
            tuck: air * 0.6, big: 1 + pump * 0.05 * e, air: 1 - landed,
          };
        applyPose(a.model, { ...pose, sit: 1 - e, fk: air, headZ: Math.sin(p * 6) * 0.1 * e });
      }
      const blink = ((t + idle + a.side + 3) % 2.9) < 0.12 ? 0.1 : 1;
      u.eyes.forEach(eye => { eye.scale.y = blink; });
      u.ponySegments?.forEach((seg, j) => { seg.rotation.z = Math.sin((t + idle) * 8 - j * 0.7) * (0.1 + j * 0.06); });
    }
  }

  // snow spray behind the sleds while they race down, the big splash, and the fireworks
  let burst = 0, splashed = false;
  function moveParticles(t, dt) {
    if (t > 0.05 && t < TAKEOFF) for (const a of actors) {
      const o = follow(a, t);
      for (let n = dt * 130; n > Math.random(); n--) parts.add({ pic: Math.random() < 0.25 ? PIC.chunk : PIC.puff, x: o.x + R(-0.4, 0.4), y: o.y + 0.1, z: o.z - 0.4, vx: R(-2.4, 2.4), vy: R(1, 3.6), vz: R(-5, 0), size: R(0.12, 0.34), grow: 2.4, life: R(0.5, 0.9), gravity: 5, drag: 0.8, spin: R(-4, 4) });
    }
    if (!splashed && t >= LAND) {
      splashed = true;
      for (let i = 0; i < 130; i++) {
        const w = R(0, 6.28), f = R(2.5, 8), chunk = i % 3 === 0;
        parts.add({ pic: chunk ? PIC.chunk : PIC.puff, x: (i % 2 ? 1 : -1) * 1.1, y: 0.1, z: TOUCH + 0.6, vx: Math.cos(w) * f, vz: Math.sin(w) * f + 2, vy: R(1.5, 8), size: chunk ? R(0.08, 0.22) : R(0.18, 0.42), grow: chunk ? 1 : 2, life: R(0.5, 1), gravity: 9, drag: 0.7, spin: R(-5, 5) });
      }
    }
    while (burst < BURSTS.length && t >= BURSTS[burst][0]) {
      const [, x, y, z, color] = BURSTS[burst++], d = new THREE.Vector3();
      parts.add({ pic: PIC.dot, x, y, z, size: 2.4, grow: 1.6, life: 0.35, color, add: 2.5, fadeIn: 0.01 });
      for (let i = 0; i < 120; i++) {
        d.randomDirection().multiplyScalar(R(9, 15));
        parts.add({ pic: i % 3 ? PIC.dot : PIC.star, x, y, z, vx: d.x, vy: d.y, vz: d.z, size: R(0.25, 0.6), grow: 0.5, life: R(0.9, 1.5), color: Math.random() < 0.25 ? 0xffffff : color, add: 2.2, drag: 1.9, gravity: 1.6, flicker: i % 4 ? 0 : 30, fadeIn: 0.01 });
      }
    }
    parts.update(dt);
  }

  let focus = 5;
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
    focus = v.distanceTo(q.set(0, y + 0.8, t > LAND + 0.2 ? 17.6 : z));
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
  function show(dt) { env.u.uTime.value = idle + t; moveActors(t, idle); moveParticles(t, dt); moveCamera(t, idle); }
  const light = () => applyMood(mood, { scene, hemi, sun });
  light();
  show(0);

  return {
    scene, camera, light,
    get focus() { return focus; }, // how far away Papa and Emmy are: there the picture is sharp
    get rush() { return t > 0.2 && t < TAKEOFF ? 0.9 : t > TAKEOFF && t < LAND ? 0.25 : 0; }, // how fast the edges streak past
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
      show(dt);
    },
    linger(dt) { idle += dt; t += dt; show(dt); }, // keeps moving while the menu fades in
    dispose() { scene.traverse(o => o.geometry?.dispose()); parts.dispose(); range.userData.dispose(); sun.shadow.map?.dispose(); },
  };
}
