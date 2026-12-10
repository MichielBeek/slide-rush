// The little show before every ride: Papa and Emmy greet you, climb on the sled,
// and the camera swings around behind them. There are ten versions.
import * as THREE from 'three';

const lerp = THREE.MathUtils.lerp;
const ramp = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }; // 0 → 1, smoothly
const hop = (a, b, t) => (t > a && t < b ? Math.sin((t - a) / (b - a) * Math.PI) : 0);                         // up and down again
const FRONT = Math.PI; // turned towards the camera (which is downhill)

const SPEED = 1.5; // how fast the show plays

// ---------- mouths ----------
// e = how much of it (0 = the normal smile). open: 0 = shut, 1.5 = shouting. round: 1 = an "O".
const mouth = (e, open, wide = 1, round = 0) => ({ open: lerp(1, open, e), wide: lerp(1, wide, e), round: round * e });
const shout = e => mouth(e, 1.5, 1.05);
const whoa = e => mouth(e, 1.4, 0.7, 0.95);
const shut = e => mouth(e, 0.15);
const talk = (e, t) => mouth(e, 0.35 + Math.abs(Math.sin(t * 9)) * 0.95, 0.9, Math.max(0, Math.sin(t * 4.5)) * 0.5);
const laugh = (e, t) => mouth(e, 0.6 + Math.abs(Math.sin(t * 14)) * 0.8);

// ---------- the acts ----------
// pose(t, a) says how a character stands at time t. `a.who` is 'dad' or 'emmy', `a.side` -1 (Papa) or 1 (Emmy).
// mouth(t, a) says what the mouth does meanwhile.
// Arms: x = forwards (negative is up), z = sideways. bow = bending forward, flip = a somersault. `board` = when each one gets on.
const ACTS = [
  { // 1. Waving at you
    board: { dad: [2.3, 0.65, 0.8, 0], emmy: [2.55, 0.65, 0.9, 1] }, // [start, how long, how high, turns in the air]
    sounds: [[0.3, 'hello'], [1.3, 'hello']],
    mouth: t => talk(ramp(0.25, 0.4, t), t), // hello!
    pose(t, a) {
      const up = ramp(0.3, 0.6, t), swing = Math.sin(t * 13 + a.side) * 0.38;
      const p = {
        hop: hop(0.3, 0.75, t) * (a.who === 'emmy' ? 0.28 : 0.16) + hop(1.3, 1.7, t) * (a.who === 'emmy' ? 0.28 : 0),
        roll: Math.sin(t * 4 + a.side) * 0.05 * up, headZ: Math.sin(t * 4 + a.side) * 0.12 * up,
        armRz: lerp(0.12, 2.55 + swing, up),
      };
      if (a.who === 'emmy') p.armLz = lerp(-0.12, -2.55 + swing, ramp(1.1, 1.35, t)); // Emmy ends up waving with both arms
      return p;
    },
  },
  { // 2. A high five
    board: { dad: [2.5, 0.65, 0.8, 0], emmy: [2.75, 0.65, 0.9, 0] },
    sounds: [[0.15, 'hello'], [1.2, 'jump'], [1.5, 'clap']],
    mouth: t => (t < 0.6 ? talk(hop(0.05, 0.6, t), t) : t < 1.25 ? shut(ramp(0.8, 1.15, t)) : shout(ramp(1.35, 1.48, t) - ramp(2.2, 2.45, t))), // ...and YES!
    pose(t, a) {
      const dad = a.who === 'dad';
      const turn = ramp(0.6, 0.95, t) - ramp(1.8, 2.1, t);
      const wind = ramp(0.95, 1.2, t) - ramp(1.25, 1.4, t);      // swing the arm back...
      const hit = ramp(1.25, 1.48, t) - ramp(1.6, 1.85, t);      // ...and slap!
      const cheer = ramp(1.9, 2.1, t);
      const arm = wind * 0.7 + hit * (dad ? -1.8 : -1.9);
      const p = {
        x: a.side * lerp(0.6, 0.41, turn), z: dad ? 0 : -0.18 * turn,
        yaw: FRONT + a.side * turn * Math.PI / 2,
        hop: dad ? hop(1.9, 2.25, t) * 0.12 : hop(1.2, 1.8, t) * 0.86 + hop(1.95, 2.3, t) * 0.22,
        armLz: lerp(-0.12, -2.5, cheer), armRz: lerp(0.12, 2.5, cheer),
      };
      if (t < 0.6) p.armRz = lerp(0.12, 2.5 + Math.sin(t * 16) * 0.3, hop(0.05, 0.6, t));
      p[dad ? 'armRx' : 'armLx'] = arm;
      return p;
    },
  },
  { // 3. Showing off: Emmy spins through the air, Papa flexes his muscles
    board: { emmy: [2.1, 0.65, 0.9, 0], dad: [2.85, 0.65, 0.45, 1] },
    sounds: [[0.25, 'jump'], [1.2, 'flex'], [1.6, 'flex'], [2.85, 'jump']],
    mouth(t, a) {
      if (a.who === 'emmy') return t < 1.0 ? whoa(hop(0.2, 1.0, t)) : shout(ramp(1.0, 1.2, t) - ramp(1.8, 2.1, t)); // whee... ta-daa!
      if (t > 2.3) return shout(ramp(2.35, 2.5, t));
      const pump = Math.max(0, Math.sin((t - 1.1) * 8));
      return mouth(ramp(0.9, 1.15, t) - ramp(2.1, 2.3, t), 0.75 - pump * 0.45, 1 + pump * 0.15); // gritting his teeth
    },
    pose(t, a) {
      if (a.who === 'emmy') {
        const air = ramp(0.25, 1.0, t), ta = ramp(1.0, 1.2, t);
        return {
          hop: hop(0.25, 1.0, t) * 0.75, yaw: FRONT + air * Math.PI * 4,
          armLz: -0.12 - 1.6 * hop(0.25, 1.0, t) - 2.3 * ta, armRz: 0.12 + 1.6 * hop(0.25, 1.0, t) + 2.3 * ta,
          legs: hop(0.25, 1.0, t) * 0.5, headZ: ta * Math.sin(t * 8) * 0.1,
        };
      }
      const forward = ramp(0.1, 0.8, t), dash = Math.min(1, Math.max(0, (t - 2.35) / 0.5)), turned = ramp(2.2, 2.4, t);
      const flex = ramp(0.9, 1.15, t) - ramp(2.1, 2.3, t), pump = Math.max(0, Math.sin((t - 1.1) * 8)) * flex;
      const running = dash > 0 ? 1 : 0, walking = hop(0.1, 0.8, t);
      return {
        z: -0.4 * forward * (1 - dash * dash), yaw: FRONT + turned * Math.PI,
        legs: Math.sin(t * (running ? 26 : 14)) * (running ? 0.9 : walking * 0.5),
        armLz: -0.12 - flex * (1.65 + pump * 0.55), armRz: 0.12 + flex * (1.65 + pump * 0.55),
        armLx: running ? Math.sin(t * 26) * 0.9 : 0, armRx: running ? -Math.sin(t * 26) * 0.9 : 0,
        roll: Math.sin((t - 1.1) * 4) * 0.1 * flex, headY: Math.sin((t - 1.1) * 4) * 0.4 * flex,
        hop: pump * 0.05, big: 1 + pump * 0.05,
      };
    },
  },
  { // 4. Disco
    board: { dad: [2.2, 0.65, 0.8, 0], emmy: [2.4, 0.65, 0.9, 1] },
    sounds: [[0.2, 'hello'], [0.8, 'tick'], [1.2, 'tick'], [1.5, 'jump']],
    mouth: t => mouth(ramp(0.1, 0.3, t) - ramp(1.95, 2.15, t), 0.35 + Math.abs(Math.sin(t * 8)) * 0.95, 0.85 - 0.2 * Math.sin(t * 4), 0.45 + 0.45 * Math.sin(t * 4)), // singing
    pose(t, a) {
      const on = ramp(0.1, 0.3, t) - ramp(1.95, 2.15, t), s = Math.sin(t * 8);
      return {
        x: a.side * 0.6 + s * 0.16 * on, hop: Math.abs(s) * 0.08 * on, roll: -s * 0.14 * on, headZ: s * 0.2 * on,
        yaw: FRONT + ramp(1.5, 2.0, t) * Math.PI * 2,
        armRz: 0.12 + on * (1.2 + s * 1.2), armLz: -0.12 - on * (1.2 - s * 1.2), // point left, point right
        legs: s * 0.25 * on,
      };
    },
  },
  { // 5. A bow, like real artists
    board: { dad: [2.1, 0.65, 0.8, 0], emmy: [2.3, 0.65, 0.9, 1] },
    sounds: [[0.3, 'hello'], [1.4, 'life']],
    mouth: t => (t < 1.35 ? shut(ramp(0.25, 0.5, t) - ramp(1.1, 1.3, t)) : shout(hop(1.35, 2.0, t))),
    pose(t, a) {
      const bow = ramp(0.25, 0.65, t) - ramp(1.0, 1.3, t), cheer = ramp(1.35, 1.5, t);
      return {
        bow: bow * (a.who === 'dad' ? 1.0 : 1.15),
        armRx: -bow * 0.7, armLx: bow * 0.9, armLz: -0.12 - bow * 0.5 - cheer * 2.2, armRz: 0.12 - bow * 0.5 + cheer * 2.2,
        hop: hop(1.35, 1.8, t) * (a.who === 'dad' ? 0.15 : 0.3),
      };
    },
  },
  { // 6. Emmy does a backflip. Papa tries it too...
    board: { emmy: [2.75, 0.65, 0.9, 0], dad: [2.95, 0.65, 0.7, 0] },
    sounds: [[0.3, 'jump'], [1.3, 'jump'], [1.75, 'land', { hard: 1 }], [1.8, 'bounce']],
    mouth(t, a) {
      if (a.who === 'emmy') return t < 0.95 ? whoa(hop(0.2, 0.95, t)) : t < 1.75 ? shout(ramp(0.95, 1.1, t) - ramp(1.55, 1.75, t)) : laugh(ramp(1.8, 2.0, t) - ramp(2.5, 2.7, t), t);
      if (t < 1.3) return mouth(ramp(1.0, 1.2, t), 0.35, 0.5, 1);                                  // deep breath...
      if (t < 1.75) return whoa(1);                                                               // whoooaa!
      return mouth(1 - ramp(2.4, 2.7, t), 0.25 + Math.abs(Math.sin(t * 9)) * 0.2, 1.1);            // ouch
    },
    pose(t, a) {
      if (a.who === 'emmy') {
        const ta = ramp(0.95, 1.1, t) - ramp(1.6, 1.75, t), laugh = ramp(1.85, 2.0, t) - ramp(2.5, 2.7, t);
        return {
          hop: hop(0.3, 0.95, t) * 0.8 + laugh * Math.abs(Math.sin(t * 14)) * 0.07, flip: -ramp(0.3, 0.95, t) * Math.PI * 2,
          armLz: -0.12 - ta * 2.3, armRz: 0.12 + ta * 2.3, armLx: -laugh * 0.9, armRx: -laugh * 0.9,
          headY: -laugh * 0.5, headZ: laugh * Math.sin(t * 18) * 0.12,
        };
      }
      const down = ramp(1.5, 1.78, t) - ramp(2.35, 2.65, t), wind = ramp(1.0, 1.25, t) - ramp(1.3, 1.45, t);
      return {
        hop: hop(1.3, 1.85, t) * 0.45 - down * 0.62, flip: -down * 1.15, // flat on his back, along the slope
        headY: (ramp(0.3, 0.5, t) - ramp(0.9, 1.1, t)) * 0.5, headZ: down * Math.sin(t * 9) * 0.25,
        armLx: wind * 0.8, armRx: wind * 0.8, armLz: -0.12 - down * 1.4, armRz: 0.12 + down * 1.4,
        legs: down * Math.sin(t * 14) * 0.3,
      };
    },
  },
  { // 7. Warming up with jumping jacks
    board: { dad: [2.3, 0.65, 0.8, 0], emmy: [2.5, 0.65, 0.9, 0] },
    sounds: [[0.2, 'tick'], [0.75, 'tick'], [1.3, 'tick'], [1.85, 'tick'], [2.1, 'flex']],
    mouth(t, a) { // puffing
      const late = a.who === 'dad' ? 0.1 : 0, n = Math.min(3, Math.max(0, (t - 0.2 - late) / 0.6)), o = (1 - Math.cos(n * Math.PI * 2)) / 2;
      return mouth(n > 0 && n < 3 ? 1 : 0, 0.3 + o * 0.6, 1 - o * 0.5, o);
    },
    pose(t, a) {
      const late = a.who === 'dad' ? 0.1 : 0; // Papa can't quite keep up
      const n = Math.min(3, Math.max(0, (t - 0.2 - late) / 0.6)), o = (1 - Math.cos(n * Math.PI * 2)) / 2;
      return { legsZ: o * 0.45, armLz: -0.12 - o * 2.6, armRz: 0.12 + o * 2.6, hop: Math.abs(Math.sin(n * Math.PI * 2)) * (a.who === 'dad' ? 0.1 : 0.18) };
    },
  },
  { // 8. Emmy is an aeroplane, flying rounds about Papa
    board: { dad: [2.4, 0.65, 0.8, 0], emmy: [2.45, 0.7, 1.0, 0] },
    sounds: [[0.25, 'launch'], [1.2, 'launch']],
    mouth: (t, a) => (a.who === 'emmy' ? mouth(ramp(0.1, 0.35, t) - ramp(2.1, 2.35, t), 0.9 + Math.sin(t * 18) * 0.25, 0.75, 0.7) : laugh(ramp(0.2, 0.4, t) - ramp(2.1, 2.3, t), t)), // nyeeeow!
    pose(t, a) {
      const th = ramp(0.2, 2.2, t) * Math.PI * 4, fly = ramp(0.1, 0.35, t) - ramp(2.1, 2.35, t);
      if (a.who === 'emmy') {
        return {
          x: lerp(0.6, 1.1, ramp(0, 0.25, t)) * Math.cos(th), z: -Math.sin(th) * (Math.sin(th) > 0 ? 0.75 : 0.5),
          yaw: FRONT + th, roll: fly * 0.35, armLz: -0.12 - fly * 1.45, armRz: 0.12 + fly * 1.45,
          legs: Math.sin(t * 24) * 0.75 * fly, hop: fly * 0.06,
        };
      }
      return { x: -0.6 * (1 - ramp(0, 0.4, t)), headY: Math.cos(th) * 0.6 * fly, headZ: Math.sin(th) * 0.12, armRz: 0.12 + fly * (2.3 + Math.sin(t * 14) * 0.3), hop: Math.abs(Math.sin(t * 8)) * 0.04 * fly };
    },
  },
  { // 9. Papa throws Emmy up into the air
    board: { dad: [2.5, 0.65, 0.8, 0], emmy: [2.7, 0.65, 0.9, 1] },
    sounds: [[0.5, 'jump'], [0.85, 'launch'], [1.6, 'bounce'], [2.1, 'life']],
    mouth(t, a) {
      if (t > 2.05) return shout(ramp(2.05, 2.25, t));
      if (a.who === 'emmy') return whoa(hop(0.75, 1.75, t));
      return t < 0.95 ? mouth(ramp(0.5, 0.75, t), 0.35, 1.1) : shout(ramp(0.95, 1.1, t) - ramp(1.5, 1.7, t)); // heave... ho!
    },
    pose(t, a) {
      const there = ramp(0.1, 0.5, t) - ramp(2.1, 2.4, t), lift = ramp(0.5, 0.8, t) - ramp(1.7, 2.05, t);
      const air = hop(0.85, 1.6, t), cheer = ramp(2.1, 2.3, t);
      if (a.who === 'emmy') {
        return {
          x: 0.6 * (1 - there), z: -0.42 * there, hop: lift * 0.7 + air * 0.8, yaw: FRONT + ramp(0.85, 1.6, t) * Math.PI * 2,
          armLz: -0.12 - air * 1.6 - cheer * 2.3, armRz: 0.12 + air * 1.6 + cheer * 2.3, legs: air * Math.sin(t * 22) * 0.5 + (there < 1 && t < 0.5 ? Math.sin(t * 24) * 0.5 : 0),
        };
      }
      const push = ramp(0.8, 0.95, t) - ramp(1.5, 1.7, t);
      return { x: -0.6 * (1 - there), armLx: -lift * 2.1 - push * 0.7, armRx: -lift * 2.1 - push * 0.7, armLz: -0.12 - cheer * 2, armRz: 0.12 + cheer * 2 };
    },
  },
  { // 10. Rock, paper, scissors! Emmy wins
    board: { emmy: [2.55, 0.65, 1.0, 1], dad: [2.85, 0.65, 0.6, 0] },
    sounds: [[0.7, 'tick'], [1.0, 'tick'], [1.3, 'tick'], [1.7, 'life']],
    mouth(t, a) {
      if (t < 1.6) return talk(t > 0.5 && t < 1.5 ? 1 : 0, t);                                     // rock, paper, scissors
      return a.who === 'emmy' ? shout(ramp(1.7, 1.9, t)) : mouth(ramp(1.7, 1.95, t), 0.35, 0.45, 0.8); // yeah! / aww
    },
    pose(t, a) {
      const dad = a.who === 'dad', turn = ramp(0.15, 0.45, t) - ramp(1.65, 1.9, t), after = ramp(1.75, 1.95, t);
      const shake = t > 0.55 && t < 1.45 ? Math.abs(Math.sin((t - 0.55) / 0.3 * Math.PI)) : 0; // three times
      const p = { x: a.side * lerp(0.6, 0.55, turn), yaw: FRONT + a.side * turn * Math.PI / 2 };
      p[dad ? 'armRx' : 'armLx'] = -turn * (1.0 + shake * 0.6 + (t > 1.45 ? 0.35 : 0));
      if (dad) Object.assign(p, { headX: after * 0.45, headZ: after * Math.sin(t * 6) * 0.12, bow: after * 0.18 }); // aww
      else Object.assign(p, { hop: after * Math.abs(Math.sin((t - 1.75) * 8)) * 0.25, armRz: 0.12 + after * 2.4, armLz: -0.12 - after * 2.4 });
      return p;
    },
  },
];

let bag = []; // you get to see all of them before one comes back
let lastAct = -1;
function pickAct() {
  if (!bag.length) {
    bag = ACTS.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    if (bag[bag.length - 1] === lastAct) bag.reverse(); // not twice in a row either
  }
  return (lastAct = bag.pop());
}

/**
 * @param world         the tilted group everything lies in
 * @param slope         how far it is tilted
 * @param ground        ground(x, z): height of the snow
 * @param players       the sleds with their riders
 * @param guests        [{ who, model }]: characters that don't ride (solo), they wave goodbye
 * @param seat          seat(player, rider): puts a rider on the sled
 * @param onSound       called with the name of a sound
 */
export function createIntro({ world, slope, ground, players, guests, centerX, seat, onSound, act = pickAct() }) {
  const A = ACTS[act];
  let t = 0, over = false;
  const played = new Set();

  // They stand right in front of the sled(s)
  let front = 0;
  const box = new THREE.Box3(), m4 = new THREE.Matrix4();
  for (const pl of players) {
    pl.sled.updateWorldMatrix(true, true);
    const inv = pl.sledGroup.matrixWorld.clone().invert();
    pl.sled.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      front = Math.min(front, box.copy(o.geometry.boundingBox).applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)).min.z);
    });
  }
  const homeZ = front - 0.75;

  const actors = [];
  const add = (who, model, pl, rider) => {
    const side = who === 'dad' ? -1 : 1;
    model.rotation.order = 'XYZ'; // first turn, then lean back against the slope
    world.add(model);
    actors.push({ who, model, pl, rider, side, seated: false });
    if (rider) rider.acting = true;
  };
  for (const pl of players) for (const r of pl.riders) add(r.who, r.model, pl, r);
  for (const g of guests) add(g.who, g.model);

  function apply(a, p, sitting = 0) {
    const u = a.model.userData;
    const tip = (p.bow ?? 0) + (p.flip ?? 0); // these turn around the hips instead of the feet
    u.body.rotation.set(tip, 0, p.roll ?? 0);
    u.body.position.set(0, (u.legRadius - u.hipY) * sitting + u.hipY * (1 - Math.cos(tip)), -u.hipY * Math.sin(tip));
    u.body.scale.setScalar(p.big ?? 1);
    u.head.rotation.set(p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);
    const legs = (p.legs ?? 0) * (1 - sitting), s = (-Math.PI / 2 + 0.08) * sitting;
    u.legL.rotation.set(s + legs - (p.bow ?? 0), 0, -(p.legsZ ?? 0));
    u.legR.rotation.set(s - legs - (p.bow ?? 0), 0, p.legsZ ?? 0);
    u.armL.rotation.set(lerp(p.armLx ?? 0, -0.95, sitting), 0, lerp(p.armLz ?? -0.12, -0.18, sitting));
    u.armR.rotation.set(lerp(p.armRx ?? 0, -0.95, sitting), 0, lerp(p.armRz ?? 0.12, 0.18, sitting));
    u.mouth.pose(p.open, p.wide, p.round);
  }
  const where = (a, p) => {
    const x = centerX + (p.x ?? a.side * 0.6), z = homeZ + (p.z ?? 0);
    return new THREE.Vector3(x, ground(x, z) + (p.hop ?? 0), z);
  };
  function sitDown(a, quiet) {
    if (a.seated) return;
    a.seated = true;
    const u = a.model.userData;
    u.body.scale.setScalar(1);
    u.body.position.set(0, 0, 0);
    u.head.rotation.set(0, 0, 0);
    u.mouth.pose();
    a.model.rotation.order = 'YXZ';
    a.pl.sledGroup.add(a.model);
    seat(a.pl, a.rider);
    a.rider.acting = false;
    if (!quiet) { a.pl.squash = a.who === 'dad' ? 0.4 : 0.25; onSound?.('land', { hard: a.who === 'dad' ? 0.7 : 0.35 }); } // the sled bounces
  }

  const v = new THREE.Vector3();
  function moveActor(a) {
    const [start, long, high, turns] = A.board[a.who];
    if (t < start) {
      const p = A.pose(t, a);
      apply(a, { ...p, ...A.mouth(t, a) });
      a.model.position.copy(where(a, p));
      a.model.rotation.set(-slope, p.yaw ?? FRONT, 0);
      return;
    }
    const p = A.pose(start, a), from = where(a, p);
    if (a.rider) { // jump onto the sled
      const k = (t - start) / long;
      if (k >= 1) { sitDown(a); return; }
      const e = k * k * (3 - 2 * k);
      a.pl.sledGroup.updateMatrix();
      v.set(0, a.pl.sled.userData.deckTop, a.rider.seatZ).applyMatrix4(a.pl.sledGroup.matrix);
      a.model.position.lerpVectors(from, v, e);
      a.model.position.y += Math.sin(k * Math.PI) * high;
      const yaw = p.yaw ?? FRONT, end = FRONT + Math.PI * 2 * (Math.round((yaw - FRONT) / (Math.PI * 2)) + turns);
      a.model.rotation.set(-slope * (1 - e), lerp(yaw, end, e), 0);
      apply(a, { ...shout(Math.sin(k * Math.PI)), armLz: -0.12 - Math.sin(k * Math.PI) * 1.8, armRz: 0.12 + Math.sin(k * Math.PI) * 1.8 }, ramp(0.35, 1, k));
    } else { // not riding: step aside and wave goodbye
      const k = ramp(start, start + 0.9, t), done = k >= 1;
      const x = lerp(from.x, centerX + a.side * 2.6, k), z = lerp(from.z, homeZ - 0.6, k);
      a.model.position.set(x, ground(x, z) + (done ? Math.abs(Math.sin(t * 6)) * 0.08 : 0), z);
      const yaw = FRONT + Math.atan2(Math.sin((p.yaw ?? FRONT) - FRONT), Math.cos((p.yaw ?? FRONT) - FRONT)); // without the extra spins
      const face = lerp(lerp(yaw, a.side * Math.PI / 2, ramp(start, start + 0.2, t)), -a.side * 0.35, ramp(start + 0.8, start + 1.1, t));
      a.model.rotation.set(-slope, face, 0);
      const up = ramp(start + 0.9, start + 1.2, t);
      apply(a, { ...talk(up * 0.8, t), legs: done ? 0 : Math.sin(t * 16) * 0.55, armRz: lerp(0.12, 2.55 + Math.sin(t * 13) * 0.38, up), headZ: Math.sin(t * 5) * 0.1 * up });
    }
  }

  // ---------- the camera ----------
  const swingStart = Math.max(...actors.filter(a => a.rider).map(a => A.board[a.who][0])) + 0.35; // when the last one is in the air
  const lastSeat = Math.max(...actors.filter(a => a.rider).map(a => A.board[a.who][0] + A.board[a.who][1]));
  const end = Math.max(swingStart + 1.5, lastSeat + 0.1);
  const wide = players.length > 1 ? 2.7 : 2.0; // how much must fit in the picture, left and right of the middle
  const pivot = new THREE.Vector3(), look = new THREE.Vector3(), pos = new THREE.Vector3();
  /** Moves the camera. `pos1` and `look1` are where the normal ride camera wants to be. */
  function aim(camera, pos1, look1) {
    const e = ramp(swingStart, end, t);
    const fov = 42, tan = Math.tan(fov / 2 * Math.PI / 180);
    const dist = Math.max(4.4, wide / (tan * camera.aspect)) - 0.5 * ramp(0, swingStart, t); // slowly moves closer
    world.localToWorld(look.set(centerX, ground(centerX, homeZ), homeZ));
    look.y += 1.15;
    pos.set(look.x, look.y - 0.45, look.z - dist);
    // go round the sled in half a circle instead of straight through it
    world.localToWorld(pivot.set(centerX, ground(centerX, 0), 0));
    const r0 = pivot.z - pos.z, r1 = Math.hypot(pos1.x - pivot.x, pos1.z - pivot.z);
    const a0 = Math.PI, a1 = Math.atan2(pos1.x - pivot.x, pos1.z - pivot.z);
    const ang = lerp(a0, a1, e), r = lerp(r0, r1, e);
    camera.position.set(pivot.x + Math.sin(ang) * r, lerp(pos.y, pos1.y, e), pivot.z + Math.cos(ang) * r);
    look.lerp(look1, e * e * e);
    camera.lookAt(look);
    camera.fov = lerp(fov, 60, e);
    camera.updateProjectionMatrix();
  }

  function finish(quiet = true) { // also used for skipping
    for (const a of actors) if (a.rider) sitDown(a, quiet);
    if (quiet) t = Math.max(t, end + 1);
    over = true;
  }

  return {
    act,
    get over() { return over; },
    get time() { return t; },
    aim,
    /** 0 = camera in front, 1 = camera behind the sled */
    get swing() { return ramp(swingStart, end, t); },
    skip() { if (!over) finish(); },
    /** Keeps running after the show, for the one who waves goodbye. */
    update(dt) {
      t += over ? dt : dt * SPEED;
      if (!over) for (const s of A.sounds) if (t >= s[0] && !played.has(s)) { played.add(s); onSound?.(s[1], s[2]); }
      for (const a of actors) {
        if (a.seated || !a.model.parent) continue;
        moveActor(a);
        if (over && !a.rider && players[0].z < a.model.position.z - 60) world.remove(a.model); // out of sight
      }
      if (!over && t >= end) finish(false);
    },
  };
}
