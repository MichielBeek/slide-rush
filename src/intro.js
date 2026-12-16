// The short show before every ride.
//
// The little show before every ride: Papa and Emmy greet you, climb on the sled,
// and the camera swings around behind them. There are ten versions.
import * as THREE from 'three';

import { applyPose, reachFor, jump, timeline, hand, hands, lerp, ramp, hump, SIT_ARMS } from './pose.js';
import { movePose } from './idle.js';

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

// ---------- moving about ----------
const add = (...jumps) => jumps.reduce((a, j) => ({ hop: a.hop + j.hop, down: a.down + j.down, tip: a.tip + j.tip }), { hop: 0, down: 0, tip: 0 });

// Walking or running. u = how many steps of two feet have been made, amount 0–1, A = how far a foot goes (of the hip height)
function walk(u, amount, A = 0.34, lift = 0.16) {
  const p = {};
  for (const [L, shift] of [['L', 0], ['R', 0.5]]) {
    const k = (((u + shift) % 1) + 1) % 1, stance = k < 0.5;
    p[`foot${L}z`] = (stance ? 1 - 4 * k : 4 * k - 3) * A * amount;            // on the ground it goes back, in the air forward
    p[`foot${L}y`] = stance ? 0 : Math.sin((k - 0.5) * Math.PI * 2) * lift * amount;
    p['tip' + L] = (stance ? ramp(0.3, 0.5, k) : 1 - ramp(0.5, 0.7, k)) * 0.7 * amount; // push off with the toes
    p[`foot${L}p`] = (stance ? -(1 - ramp(0, 0.18, k)) : -ramp(0.85, 1, k)) * 0.35 * amount; // land on the heel
  }
  const swing = Math.cos(u * Math.PI * 2) * amount; // arms go the other way than the legs
  Object.assign(p, {
    armLx: swing * 0.55, armRx: -swing * 0.55, elbowL: (0.35 - swing * 0.2) * amount, elbowR: (0.35 + swing * 0.2) * amount,
    down: (0.035 + 0.02 * Math.cos(u * Math.PI * 4)) * amount, twist: swing * 0.1, hipYaw: -swing * 0.07,
  });
  return p;
}
// Waving with a bent elbow, the wrist leading
const waving = (L, t, w, small) => {
  const s = Math.sin(t * 13);
  return {
    ...hand(L, [0.55 + s * 0.22, small ? 0.48 : 0.52, 0.18], [1, -0.7, 0]), ['ik' + L]: w,
    [`wrist${L}z`]: Math.sin(t * 13 + 0.9) * (L === 'L' ? -0.45 : 0.45) * w,
  };
};
// Both arms up in a V, elbows a little bent
const armsUp = w => ({ armLz: -0.12 - 2.35 * w, armRz: 0.12 + 2.35 * w, elbowL: 0.25 * w, elbowR: 0.25 * w, wristLz: 0.2 * w, wristRz: -0.2 * w });

// ---------- the acts ----------
// pose(t, a) says how a character stands at time t. `a.who` is 'dad' or 'emmy', `a.side` -1 (Papa) or 1 (Emmy).
// The keys are those of pose.js, plus x, z (where they stand), hop and yaw (which way they look).
// mouth(t, a) says what the mouth does meanwhile. `board` = when each one gets on.
// after(t, a, stage) can put hands on real places, such as on each other.
const ACTS = [
  { // 1. Waving at you
    board: { dad: [2.3, 0.65, 0.8, 0], emmy: [2.55, 0.65, 0.9, 1] }, // [start, how long, how high, turns in the air]
    sounds: [[0.3, 'hello'], [1.3, 'hello']],
    mouth: t => talk(ramp(0.25, 0.4, t), t), // hello!
    pose(t, a) {
      const up = ramp(0.25, 0.65, t), sway = Math.sin(t * 4 + a.side) * up;
      if (a.who === 'dad') {
        return {
          ...waving('R', t, up), ...jump(t, 0.45, 0.82, 0.12),
          hipX: -0.09 * up + sway * 0.03, tipR: 0.5 * up, roll: 0.04 * up, headZ: 0.08 * up + sway * 0.05, armLz: -0.25 * up - 0.12, elbowL: 0.35 * up,
        };
      }
      const j = add(jump(t, 0.4, 0.82, 0.24), jump(t, 1.4, 1.82, 0.26)), both = ramp(1.1, 1.4, t); // Emmy ends up waving with both arms
      return { ...waving('R', t, up, true), ...waving('L', t + 0.24, both, true), ...j, tip: Math.min(1, j.tip + up * 0.9), roll: sway * 0.04, headZ: sway * 0.12 };
    },
  },
  { // 2. A high five
    board: { dad: [2.5, 0.65, 0.8, 0], emmy: [2.75, 0.65, 0.9, 0] },
    sounds: [[0.15, 'hello'], [1.2, 'jump'], [1.5, 'clap']],
    mouth: t => (t < 0.6 ? talk(hump(0.05, 0.6, t), t) : t < 1.25 ? shut(ramp(0.8, 1.15, t)) : shout(ramp(1.35, 1.48, t) - ramp(2.2, 2.45, t))), // ...and YES!
    pose(t, a) {
      const dad = a.who === 'dad', hi = dad ? 'R' : 'L', other = dad ? 'L' : 'R'; // the hands on your side
      const turn = ramp(0.6, 0.95, t) - ramp(1.85, 2.15, t);
      const wind = ramp(0.9, 1.22, t) - ramp(1.3, 1.48, t);        // swing the arm back over the shoulder...
      const lean = ramp(1.0, 1.4, t) - ramp(1.7, 2.0, t);
      const cheer = ramp(1.95, 2.15, t);
      const p = {
        x: a.side * lerp(0.6, dad ? 0.45 : 0.24, turn), z: dad ? 0 : -0.13 * turn,
        yaw: FRONT + a.side * turn * Math.PI / 2,
        ...waving(other, t, hump(0.05, 0.65, t), !dad),
        [`arm${hi}x`]: -2.7 * wind, ['elbow' + hi]: 1.7 * wind, [`wrist${hi}x`]: -0.5 * wind - 1.2 * (ramp(1.3, 1.48, t) - ramp(1.65, 1.85, t)),
        twist: (dad ? -1 : 1) * (0.35 * wind - 0.15 * hump(1.45, 1.75, t)),
      };
      if (dad) { // Papa leans down on a bent knee
        const j = jump(t, 2.1, 2.45, 0.1, 0.14);
        Object.assign(p, j, { down: j.down + 0.15 * lean, bow: 0.2 * lean, footRz: 0.3 * lean, footLz: -0.18 * lean, tipL: 0.6 * lean, headX: 0.1 * lean });
        if (cheer) Object.assign(p, hand('R', [0.3, 0.88, 0.2], [1, -0.4, 0.2]), { ikR: cheer, armLz: -0.12 - 0.3 * cheer, elbowL: 1.4 * cheer }); // fist in the air
      } else { // Emmy crouches and jumps
        const air = hump(1.24, 1.76, t);
        Object.assign(p, add(jump(t, 1.24, 1.76, 0.56, 0.28), jump(t, 2.15, 2.45, 0.2)), { footLz: -0.3 * air, footLy: 0.25 * air, footRy: 0.12 * air, headX: -0.2 * air });
        if (cheer) Object.assign(p, armsUp(cheer));
      }
      return p;
    },
    after(t, a, stage) {
      const dad = a.who === 'dad';
      const hit = ramp(1.3, 1.48, t) - ramp(1.65, 1.9, t), back = hump(1.52, 1.74, t) * 0.07; // slap, and bounce back
      const point = stage.at(0.13 + a.side * ((dad ? 0.035 : 0.025) + back), 1.4, -0.28);       // halfway between them
      reachFor(a.model, -a.side, point, hit, [1, -0.5, 0]);
    },
  },
  { // 3. Showing off: Emmy spins through the air, Papa flexes his muscles
    board: { emmy: [2.1, 0.65, 0.9, 0], dad: [2.85, 0.65, 0.45, 1] },
    sounds: [[0.25, 'jump'], [1.2, 'flex'], [1.6, 'flex'], [2.85, 'jump']],
    mouth(t, a) {
      if (a.who === 'emmy') return t < 1.0 ? whoa(hump(0.2, 1.0, t)) : shout(ramp(1.0, 1.2, t) - ramp(1.8, 2.1, t)); // whee... ta-daa!
      if (t > 2.3) return shout(ramp(2.35, 2.5, t));
      const pump = Math.max(0, Math.sin((t - 1.1) * 8));
      return mouth(ramp(0.9, 1.15, t) - ramp(2.1, 2.3, t), 0.75 - pump * 0.45, 1 + pump * 0.15); // gritting his teeth
    },
    pose(t, a) {
      if (a.who === 'emmy') {
        const fly = ramp(0.35, 0.55, t) - ramp(0.9, 1.1, t), ta = ramp(1.1, 1.3, t);
        return { // an arabesque: one leg stretched out behind her
          ...jump(t, 0.38, 1.08, 0.7, 0.28), yaw: FRONT + ramp(0.38, 1.08, t) * Math.PI * 4,
          footLz: -0.66 * fly, footLy: 0.36 * fly, bow: 0.3 * fly, headX: -0.3 * fly - 0.12 * ta,
          ...hand('R', [0.1, 0.25, 1], [0, -1, 0]), ikR: fly, ...hand('L', [1, 0.25, -0.15], [0, -1, 0]), ikL: fly,
          ...(ta ? armsUp(ta) : {}), footRz: 0.2 * ta, tipR: ta, kneeOutR: 0.3 * ta, hipX: -0.06 * ta, headZ: ta * Math.sin(t * 8) * 0.1,
        };
      }
      const forward = ramp(0.1, 0.8, t), run = ramp(2.35, 2.45, t), turned = ramp(2.2, 2.4, t);
      const dash = Math.min(1, Math.max(0, (t - 2.35) / 0.5));
      const flex = ramp(0.9, 1.15, t) - ramp(2.1, 2.3, t), pump = Math.max(0, Math.sin((t - 1.1) * 8)) * flex;
      const where = { z: -0.4 * forward * (1 - dash * dash), yaw: FRONT + turned * Math.PI };
      if (t < 0.85) return { ...where, ...walk(forward * 0.8, hump(0.08, 0.85, t) ** 0.4, 0.25, 0.14) };
      if (run > 0) { // sprint back to the sled
        const w = walk((t - 2.35) * 3.2, run, 0.36, 0.34);
        return { ...where, ...w, armLx: w.armLx * 1.8, armRx: w.armRx * 1.8, elbowL: 1.6 * run, elbowR: 1.6 * run, bow: 0.25 * run, hop: Math.abs(Math.sin((t - 2.35) * 20)) * 0.06 };
      }
      return {
        ...where, ...hands([0.36 - pump * 0.14, 0.46 - pump * 0.07, 0.04], [1, -0.25, 0]), ikL: flex, ikR: flex,
        wristLx: -0.5 * flex, wristRx: -0.5 * flex, footLx: -0.18 * flex, footRx: 0.18 * flex, down: 0.05 * flex + 0.07 * pump,
        roll: Math.sin((t - 1.1) * 4) * 0.08 * flex, twist: Math.sin((t - 1.1) * 4) * 0.2 * flex, headY: Math.sin((t - 1.1) * 4) * 0.4 * flex, big: 1 + pump * 0.05,
      };
    },
  },
  { // 4. Dancing together: disco, and then the Floss
    board: { dad: [2.75, 0.65, 0.8, 0], emmy: [2.95, 0.65, 0.9, 1] },
    sounds: [[0.2, 'hello'], [0.6, 'tick'], [1.0, 'tick'], [2.3, 'jump']],
    mouth: t => mouth(ramp(0.1, 0.3, t) - ramp(2.5, 2.7, t), 0.35 + Math.abs(Math.sin(t * 8)) * 0.95, 0.85 - 0.2 * Math.sin(t * 4), 0.45 + 0.45 * Math.sin(t * 4)), // singing
    pose(t, a) {
      const small = a.who === 'emmy', x = a.side * 0.62, yaw = FRONT + ramp(2.3, 2.72, t) * Math.PI * 2;
      const feet = { footLx: -0.14 * ramp(0.1, 0.35, t), footRx: 0.14 * ramp(0.1, 0.35, t) };
      if (t >= 1.35) { // a few beats of the Floss
        const swing = ramp(1.35, 1.55, t) - ramp(2.2, 2.4, t);
        return { x, yaw, ...movePose('dance', 0.3 + (t - 1.35) * 0.9, small), ikL: swing, ikR: swing, ...feet };
      }
      // disco: point up to the side, then down across your body, the other hand on your hip
      const hip = hand('L', [small ? 0.02 : -0.06, -0.72, 0.06], [1, 0, -0.2]);
      const up = { ...hip, ...hand('R', [0.75, 0.68, 0.2], [0.6, -1, 0]), hipX: -0.12, roll: 0.06, headY: 0.35, headX: -0.15, down: 0.04, tipL: 0.6 };
      const low = { ...hip, ...hand('R', [-0.62, -0.5, 0.65], [1, -0.4, 0]), hipX: 0.12, roll: -0.06, headY: -0.15, headX: 0.15, down: 0.1, tipR: 0.6 };
      const on = ramp(0.1, 0.35, t) - ramp(1.2, 1.35, t);
      return { x, yaw, ...timeline(t, [[0.15, low], [0.45, up], [0.75, low], [1.05, up], [1.35, low]], 0.65), ikL: on, ikR: on, ...feet };
    },
  },
  { // 5. A bow, like real artists
    board: { dad: [2.2, 0.65, 0.8, 0], emmy: [2.4, 0.65, 0.9, 1] },
    sounds: [[0.3, 'hello'], [1.4, 'life']],
    mouth: t => (t < 1.35 ? shut(ramp(0.25, 0.5, t) - ramp(1.1, 1.3, t)) : shout(hump(1.35, 2.1, t))),
    pose(t, a) {
      const small = a.who === 'emmy';
      if (t < 1.45) return movePose('bow', t * 2.1, small);
      const cheer = ramp(1.45, 1.65, t);
      return { ...jump(t, 1.62, 2.0, small ? 0.3 : 0.16), ...armsUp(cheer), headX: -0.15 * cheer };
    },
  },
  { // 6. Emmy does a backflip. Papa tries it too...
    board: { emmy: [2.75, 0.65, 0.9, 0], dad: [3.1, 0.65, 0.7, 0] },
    sounds: [[0.3, 'jump'], [1.3, 'jump'], [1.75, 'land', { hard: 1 }], [1.8, 'bounce']],
    mouth(t, a) {
      if (a.who === 'emmy') return t < 0.95 ? whoa(hump(0.2, 0.95, t)) : t < 1.75 ? shout(ramp(0.95, 1.1, t) - ramp(1.55, 1.75, t)) : laugh(ramp(1.8, 2.0, t) - ramp(2.5, 2.7, t), t);
      if (t < 1.3) return mouth(ramp(1.0, 1.2, t), 0.35, 0.5, 1);                                  // deep breath...
      if (t < 1.75) return whoa(1);                                                               // whoooaa!
      return mouth(1 - ramp(2.6, 2.9, t), 0.25 + Math.abs(Math.sin(t * 9)) * 0.2, 1.1);            // ouch
    },
    pose(t, a) {
      if (a.who === 'emmy') {
        const air = ramp(0.36, 0.52, t) - ramp(0.8, 0.96, t), ta = ramp(1.1, 1.25, t) - ramp(1.65, 1.8, t), laughs = ramp(1.85, 2.0, t) - ramp(2.5, 2.7, t);
        const swing = -hump(0.28, 0.8, t) * 2.6;
        const p = {
          ...jump(t, 0.36, 0.96, 0.78, 0.3), flip: -ramp(0.38, 0.93, t) * Math.PI * 2, tuck: air, ...armsUp(ta),
          armLx: swing, armRx: swing, elbowL: air + ta * 0.25, elbowR: air + ta * 0.25,
        };
        if (laughs) { // holding her tummy, shaking with laughter
          Object.assign(p, hand('L', [-0.5, -0.65, 0.6], [1, -0.2, 0]), hand('R', [-0.4, -0.15, 0.75], [1, -0.6, 0]), {
            ikL: laughs, ikR: laughs, bow: laughs * (0.28 + Math.sin(t * 14) * 0.08), down: laughs * (0.1 + Math.sin(t * 14) * 0.04),
            headY: -laughs * 0.5, headZ: laughs * Math.sin(t * 18) * 0.12,
          });
        }
        return p;
      }
      const fall = ramp(1.5, 1.78, t) - ramp(2.45, 2.75, t), wind = ramp(1.0, 1.25, t) - ramp(1.3, 1.45, t);
      const leap = Math.min(1, Math.max(0, (t - 1.3) / 0.55)), kick = Math.sin(t * 14) * 0.25 * fall;
      const knees = Math.min(1, fall * 2); // they stay bent while he gets up, so his feet don't sink in the snow
      const rub = ramp(1.95, 2.15, t) - ramp(2.4, 2.55, t), getUp = ramp(2.4, 2.65, t) - ramp(2.75, 3.0, t);
      return {
        hop: 4 * leap * (1 - leap) * 0.42, flip: -fall * 1.35,                // flat on his back, knees up
        fk: fall, legLx: -1.0 * knees + kick, legRx: -1.2 * knees - kick, kneeL: 1.7 * knees - kick, kneeR: 1.9 * knees + kick,
        down: 0.3 * wind + 0.32 * getUp + 0.75 * fall, bow: 0.3 * wind + 0.35 * getUp,
        armLx: wind * 0.9, armRx: wind * 0.9, armLz: -0.12 - fall * 1.2, armRz: 0.12 + fall * 1.2, elbowL: fall * 0.7, elbowR: fall * 0.7,
        headY: (ramp(0.3, 0.5, t) - ramp(0.9, 1.1, t)) * 0.5, headX: fall * 0.35, headZ: fall * Math.sin(t * 9) * 0.18,
        ...hand('R', [-0.3 + Math.sin(t * 15) * 0.07, 0.56, 0.25 + Math.cos(t * 15) * 0.07], [1, 0, 0.5]), ikR: rub, // ...rubbing his head
      };
    },
  },
  { // 7. Warming up with jumping jacks. Papa ends up out of breath
    board: { dad: [2.95, 0.65, 0.8, 0], emmy: [3.15, 0.65, 0.9, 0] },
    sounds: [[0.2, 'tick'], [0.75, 'tick'], [1.3, 'tick'], [1.85, 'tick'], [2.1, 'flex']],
    mouth(t, a) { // puffing
      const dad = a.who === 'dad', late = dad ? 0.1 : 0;
      if (t > 2.05) return dad ? mouth(1 - ramp(2.8, 3.0, t), 0.35 + Math.abs(Math.sin(t * 8)) * 0.8, 0.7, 0.7) : laugh(ramp(2.1, 2.3, t), t);
      const n = Math.min(3, Math.max(0, (t - 0.2 - late) / 0.6)), o = (1 - Math.cos(n * Math.PI * 2)) / 2;
      return mouth(n > 0 && n < 3 ? 1 : 0, 0.3 + o * 0.6, 1 - o * 0.5, o);
    },
    pose(t, a) {
      const dad = a.who === 'dad', late = dad ? 0.1 : 0; // Papa can't quite keep up
      const n = Math.min(3, Math.max(0, (t - 0.2 - late) / 0.6)), o = (1 - Math.cos(n * Math.PI * 2)) / 2;
      const air = Math.abs(Math.sin(n * Math.PI * 2)), busy = n > 0 && n < 3 ? 1 : 0;
      if (t < 2.0 + late) {
        return {
          footLx: -o * 0.34, footRx: o * 0.34, hop: air * (dad ? 0.1 : 0.17), tip: air, down: busy * (1 - air) * 0.08,
          armLz: -0.12 - o * 2.55, armRz: 0.12 + o * 2.55, elbowL: o * 0.45 + busy * 0.15, elbowR: o * 0.45 + busy * 0.15,
        };
      }
      if (dad) { // hands on his knees, puffing
        const bent = ramp(2.1, 2.4, t) - ramp(2.75, 2.95, t), puff = Math.sin(t * 9) * bent;
        return { bow: 0.6 * bent, chestX: 0.15 * bent + puff * 0.05, down: 0.14 * bent + puff * 0.015, footLx: -0.18 * bent, footRx: 0.18 * bent, headX: -0.25 * bent };
      }
      const point = ramp(2.1, 2.35, t) - ramp(2.5, 2.65, t); // Emmy has plenty left
      return {
        ...jump(t, 2.65, 2.98, 0.2), ...hand('R', [0.95, 0, 0.35], [0, -1, 0]), ...hand('L', [0.02, -0.72, 0.06], [1, 0, -0.2]),
        ikR: point, ikL: point, headY: 0.4 * point, hipX: -0.08 * point,
      };
    },
    after(t, a, stage) {
      if (a.who !== 'dad') return;
      const bent = ramp(2.15, 2.45, t) - ramp(2.75, 2.95, t);
      if (bent <= 0) return;
      for (const side of [-1, 1]) {
        const knee = a.model.userData[side < 0 ? 'kneeL' : 'kneeR'];
        a.model.updateWorldMatrix(true, true);
        reachFor(a.model, side, knee.localToWorld(stage.point.set(0, 0.06, 0.13)), bent, [1, 0, -0.2]);
      }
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
          ...walk(t * 3.4, fly, 0.5, 0.42),
          x: lerp(0.6, 1.1, ramp(0, 0.25, t)) * Math.cos(th), z: -Math.sin(th) * (Math.sin(th) > 0 ? 0.75 : 0.5),
          yaw: FRONT + th, roll: fly * 0.32, bow: fly * 0.22, headX: -fly * 0.28, hop: fly * Math.abs(Math.sin(t * 21)) * 0.07,
          armLx: 0, armRx: 0, armLz: -0.12 - fly * 1.45, armRz: 0.12 + fly * 1.45, elbowL: 0, elbowR: 0, wristLz: -fly * 0.25, wristRz: fly * 0.25,
        };
      }
      return {
        x: -0.6 * (1 - ramp(0, 0.4, t)), headY: Math.cos(th) * 0.6 * fly, headZ: Math.sin(th) * 0.12, twist: Math.cos(th) * 0.3 * fly,
        ...waving('R', t, fly), hipX: -Math.cos(th) * 0.07 * fly, down: (0.03 + Math.abs(Math.sin(t * 8)) * 0.05) * fly, armLz: -0.12 - 0.25 * fly, elbowL: 0.6 * fly,
      };
    },
  },
  { // 9. Papa throws Emmy up into the air, and catches her
    board: { dad: [2.55, 0.65, 0.8, 0], emmy: [2.75, 0.65, 0.9, 1] },
    sounds: [[0.5, 'jump'], [0.95, 'launch'], [1.65, 'bounce'], [2.2, 'life']],
    mouth(t, a) {
      if (t > 2.15) return shout(ramp(2.15, 2.35, t));
      if (a.who === 'emmy') return whoa(hump(0.8, 1.85, t));
      return t < 1.0 ? mouth(ramp(0.5, 0.75, t), 0.35, 1.1) : shout(ramp(1.0, 1.15, t) - ramp(1.55, 1.75, t)); // heave... ho!
    },
    pose(t, a) {
      const there = ramp(0.1, 0.5, t) - ramp(2.2, 2.5, t), cheer = ramp(2.2, 2.4, t);
      if (a.who === 'emmy') {
        // how high she is: lifted, a dip, thrown, caught, put down
        const { y } = timeline(t, [[0.55, { y: 0 }], [0.8, { y: 0.45 }], [0.92, { y: 0.32 }], [1.0, { y: 0.6 }], [1.3, { y: 1.45 }], [1.62, { y: 0.55 }], [1.76, { y: 0.34 }], [1.9, { y: 0.4 }], [2.12, { y: 0 }]]);
        const air = ramp(0.92, 1.1, t) - ramp(1.45, 1.62, t), held = ramp(0.55, 0.75, t) - ramp(2.05, 2.2, t);
        const run = there < 1 && t < 0.5 ? walk(t * 3, hump(0.05, 0.55, t), 0.3) : {};
        return {
          ...run, x: 0.6 * (1 - there), z: -0.42 * there, yaw: FRONT + ramp(0.98, 1.6, t) * Math.PI * 2,
          hop: y + jump(t, 2.3, 2.55, 0.2).hop, fk: Math.max(air, held), legLx: -0.3 * held - 0.5 * air, legRx: -0.1 * held + 0.35 * air, kneeL: 0.5 * held + 0.7 * air, kneeR: 0.8 * held,
          armLz: -0.12 - 0.75 * held - air * 1.2 - cheer * 2.3, armRz: 0.12 + 0.75 * held + air * 1.2 + cheer * 2.3, elbowL: held * 0.6, elbowR: held * 0.6,
        };
      }
      const { down, bow } = timeline(t, [
        [0.3, { down: 0, bow: 0 }], [0.52, { down: 0.3, bow: 0.42 }], [0.8, { down: 0.06, bow: 0 }], [0.92, { down: 0.22, bow: 0.05 }],
        [1.05, { down: 0, bow: -0.1 }], [1.45, { down: 0, bow: -0.08 }], [1.62, { down: 0.1, bow: 0 }], [1.78, { down: 0.24, bow: 0.08 }],
        [1.92, { down: 0.12, bow: 0.1 }], [2.12, { down: 0.3, bow: 0.42 }], [2.35, { down: 0, bow: 0 }],
      ]);
      const upThere = ramp(0.95, 1.08, t) - ramp(1.45, 1.6, t); // arms up, ready to catch
      return {
        x: -0.6 * (1 - there), down, bow, footLx: -0.2 * there, footRx: 0.2 * there, tip: hump(0.95, 1.25, t), headX: -0.45 * upThere,
        armLx: -1.2 * there * (1 - cheer), armRx: -1.2 * there * (1 - cheer), elbowL: 0.5 * there * (1 - cheer), elbowR: 0.5 * there * (1 - cheer),
        ...hands([0, 0.72, 0.65], [1, -0.5, 0]), ikL: upThere, ikR: upThere, ...(cheer ? armsUp(cheer) : {}),
      };
    },
    after(t, a, stage) {
      if (a.who !== 'dad') return;
      const grab = ramp(0.35, 0.52, t) - ramp(0.97, 1.08, t) + ramp(1.45, 1.62, t) - ramp(2.1, 2.3, t);
      const emmy = stage.model('emmy');
      if (grab <= 0 || !emmy) return;
      emmy.updateWorldMatrix(true, true);
      for (const side of [-1, 1]) { // under her arms
        reachFor(a.model, side, emmy.userData.chest.localToWorld(stage.point.set(-side * 0.15, 0.17, -0.02)), grab, [1, -0.5, 0]);
      }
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
      const dad = a.who === 'dad', L = dad ? 'R' : 'L', other = dad ? 'L' : 'R';
      const turn = ramp(0.15, 0.45, t) - ramp(1.65, 1.9, t), after = ramp(1.75, 1.95, t);
      const shake = t > 0.55 && t < 1.45 ? Math.abs(Math.sin((t - 0.55) / 0.3 * Math.PI)) : 0; // three times, from the elbow
      const show = ramp(1.45, 1.55, t) - ramp(1.65, 1.85, t);
      const p = {
        x: a.side * lerp(0.6, 0.55, turn), yaw: FRONT + a.side * turn * Math.PI / 2,
        [`arm${L}x`]: -0.45 * turn - 0.35 * show, ['elbow' + L]: turn * lerp(1.15 + shake * 0.85, 0.5, show),
        [`wrist${L}y`]: a.side * show * 1.5, [`wrist${L}x`]: shake * 0.3 * turn,
        ['elbow' + other]: 0.3 * turn, down: shake * 0.06 + 0.03 * turn, bow: 0.08 * turn,
      };
      if (!after) return p;
      if (dad) { // aww: his shoulders hang
        return { ...p, headX: after * 0.45, headZ: after * Math.sin(t * 6) * 0.14, bow: after * 0.14, chestX: after * 0.24, down: after * 0.09, armLx: -after * 0.35, armRx: -after * 0.35, elbowL: after * 0.12, elbowR: after * 0.12 };
      }
      const fly = hump(1.95, 2.25, t) + hump(2.35, 2.55, t);
      return {
        ...p, ...add(jump(t, 1.95, 2.25, 0.26, 0.22), jump(t, 2.35, 2.55, 0.18, 0.18)), ...armsUp(after), [`arm${L}x`]: 0, [`wrist${L}y`]: 0,
        fk: fly * 0.8, kneeL: fly * 1.5, kneeR: fly * 0.6, legLx: fly * 0.2, headZ: after * Math.sin(t * 9) * 0.12,
      };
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
  const join = (who, model, pl, rider) => {
    const side = who === 'dad' ? -1 : 1;
    model.rotation.order = 'XYZ'; // first turn, then lean back against the slope
    world.add(model);
    actors.push({ who, model, pl, rider, side, seated: false });
    if (rider) rider.acting = true;
  };
  for (const pl of players) for (const r of pl.riders) join(r.who, r.model, pl, r);
  for (const g of guests) join(g.who, g.model);

  // Here x and hop move the whole model (see where()), so the pose itself doesn't get them
  const apply = (a, p) => applyPose(a.model, { ...p, x: 0, hop: 0, air: Math.max(0, p.hop ?? 0) });
  // What the acts need to put their hands on real places
  const spot = new THREE.Vector3();
  const stage = {
    point: new THREE.Vector3(),
    at(x, y, z) { // y = straight up above the snow (the hill is tilted, they stand upright)
      world.localToWorld(spot.set(centerX + x, ground(centerX + x, homeZ + z), homeZ + z));
      spot.y += y;
      return spot;
    },
    model: who => actors.find(a => a.who === who && !a.seated)?.model,
  };
  const where = (a, p) => {
    const x = centerX + (p.x ?? a.side * 0.6), z = homeZ + (p.z ?? 0);
    return new THREE.Vector3(x, ground(x, z) + (p.hop ?? 0), z);
  };
  function sitDown(a, quiet) {
    if (a.seated) return;
    a.seated = true;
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
      const p = { ...A.pose(t, a), ...A.mouth(t, a) };
      const ready = a.rider ? ramp(start - 0.26, start, t) : 0; // bend the knees to jump on the sled
      if (ready) {
        p.down = lerp(p.down ?? 0, 0.28, ready); p.bow = lerp(p.bow ?? 0, 0.22, ready); p.tip = (p.tip ?? 0) * (1 - ready);
        p.armLx = lerp(p.armLx ?? 0, 0.8, ready); p.armRx = lerp(p.armRx ?? 0, 0.8, ready);
        p.armLz = lerp(p.armLz ?? -0.12, -0.2, ready); p.armRz = lerp(p.armRz ?? 0.12, 0.2, ready);
        p.ikL = (p.ikL ?? 0) * (1 - ready); p.ikR = (p.ikR ?? 0) * (1 - ready);
      }
      a.model.position.copy(where(a, p));
      a.model.rotation.set(-slope, p.yaw ?? FRONT, 0);
      apply(a, p);
      return;
    }
    const p = A.pose(start, a), from = where(a, p);
    if (a.rider) { // jump onto the sled: spring off, pull the knees up, and sit
      const k = (t - start) / long;
      if (k >= 1) { sitDown(a); return; }
      const e = k * k * (3 - 2 * k);
      a.pl.sledGroup.updateMatrix();
      v.set(0, a.pl.sled.userData.deckTop, a.rider.seatZ).applyMatrix4(a.pl.sledGroup.matrix);
      a.model.position.lerpVectors(from, v, e);
      a.model.position.y += Math.sin(k * Math.PI) * high;
      const yaw = p.yaw ?? FRONT, end = FRONT + Math.PI * 2 * (Math.round((yaw - FRONT) / (Math.PI * 2)) + turns);
      a.model.rotation.set(-slope * (1 - e), lerp(yaw, end, e), 0);
      const off = ramp(0, 0.2, k), sit = ramp(0.55, 1, k), up = ramp(0, 0.25, k) - ramp(0.55, 0.85, k);
      const swing = lerp(lerp(0.8, -2.3, off), SIT_ARMS.armLx, sit), out = 0.2 + up * 0.5, bend = lerp(0.2, SIT_ARMS.elbowL, sit);
      apply(a, {
        ...shout(Math.sin(k * Math.PI)), down: 0.28 * (1 - off), bow: 0.22 * (1 - off), tip: off - ramp(0.2, 0.45, k), hop: 1,
        tuck: up * 0.85, sit, armLx: swing, armRx: swing, armLz: -out, armRz: out, elbowL: bend, elbowR: bend,
      });
    } else { // not riding: walk aside and wave goodbye
      const took = 1.2, k = ramp(start, start + took, t);
      const toX = centerX + a.side * 2.6, toZ = homeZ - 0.6;
      const x = lerp(from.x, toX, k), z = lerp(from.z, toZ, k);
      a.model.position.set(x, ground(x, z), z);
      const yaw = FRONT + Math.atan2(Math.sin((p.yaw ?? FRONT) - FRONT), Math.cos((p.yaw ?? FRONT) - FRONT)); // without the extra spins
      const way = Math.atan2(toX - from.x, toZ - from.z), toWay = yaw + Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw));
      const face = lerp(lerp(yaw, toWay, ramp(start, start + 0.2, t)), -a.side * 0.35, ramp(start + took - 0.15, start + took + 0.2, t));
      a.model.rotation.set(-slope, face, 0);
      // as many steps as fit in the distance, so the feet don't slide
      const stride = 0.36, going = ramp(start, start + 0.15, t) - ramp(start + took - 0.25, start + took, t);
      const steps = k * Math.hypot(toX - from.x, toZ - from.z) / (4 * stride * a.model.userData.hipY);
      const up = ramp(start + took, start + took + 0.3, t), bounce = Math.abs(Math.sin(t * 6));
      apply(a, {
        ...walk(steps, going, stride), ...talk(up * 0.8, t),
        ...(up ? { ...waving('R', t, up, a.who === 'emmy'), headZ: Math.sin(t * 5) * 0.1 * up, hipX: -0.08 * up, down: bounce * 0.05 * up, tipR: 0.4 * up } : {}),
      });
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
    /** For testing: show one exact moment (only forwards). */
    seek(time) { t = time; this.update(0); },
    /** Keeps running after the show, for the one who waves goodbye. */
    update(dt) {
      t += over ? dt : dt * SPEED;
      if (!over) for (const s of A.sounds) if (t >= s[0] && !played.has(s)) { played.add(s); onSound?.(s[1], s[2]); }
      for (const a of actors) {
        if (a.seated || !a.model.parent) continue;
        moveActor(a);
        if (over && !a.rider && players[0].z < a.model.position.z - 60) world.remove(a.model); // out of sight
      }
      // after everyone stands right: hands on knees, on each other...
      if (A.after) for (const a of actors) if (!a.seated && a.model.parent && t < A.board[a.who][0]) A.after(t, a, stage);
      if (!over && t >= end) finish(false);
    },
  };
}
