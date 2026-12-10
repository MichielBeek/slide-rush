// The little moves Papa and Emmy make in the menu (one every 10 seconds).
// How a pose works is written in pose.js.
import { applyPose, lerp, ramp, hump, clamp, jump, timeline, rest, PLACE } from './pose.js';

export { applyPose, lerp, ramp };

const TAU = Math.PI * 2;
// A hand to a place (side 'L' or 'R'): [outward, up, forward] from the shoulder, and where the elbow points
const hand = (side, [o, u, f], elbow) => ({
  ['ik' + side]: 1, [`h${side}o`]: o, [`h${side}u`]: u, [`h${side}f`]: f,
  ...(elbow && { [`e${side}o`]: elbow[0], [`e${side}u`]: elbow[1], [`e${side}f`]: elbow[2] }),
});
const hands = (at, elbow) => ({ ...hand('L', at, elbow), ...hand('R', at, elbow) });

// Each move: how long it takes, and the pose at time t (small = Emmy, who jumps higher and has short arms and a big head).
// The mouth joins in: shouting, yawning, puffing, singing...
// `turn` and `flip` are whole spins, so they end up back where they started.
const MOVES = {
  // Waving from a bent elbow, the wrist leading, weight on one leg. Emmy stands on tiptoe.
  wave: [3.5, (t, small) => {
    const up = ramp(0.15, 0.6, t) - ramp(2.9, 3.4, t), s = Math.sin((t - 0.6) * 9);
    return {
      ...hand('R', [lerp(0.15, 0.55 + s * 0.22, up), lerp(-0.95, small ? 0.45 : 0.5, up), lerp(0, 0.18, up)], [1, -0.7, 0]),
      ikR: ramp(0, 0.35, t),
      wristRz: Math.sin((t - 0.6) * 9 + 0.9) * 0.45 * up,
      armLz: -0.12 - 0.14 * up, elbowL: 0.35 * up,
      hipX: -0.09 * up, roll: 0.05 * up, chestZ: -0.03 * s * up, headZ: 0.1 * up + s * 0.04, headY: 0.12 * up,
      tip: small ? up * (0.85 + 0.15 * s) : 0, tipR: small ? 0 : 0.55 * up, down: small ? 0 : 0.02 * Math.abs(s) * up,
      open: 0.35 + Math.abs(Math.sin(t * 8)) * 0.95, round: Math.max(0, Math.sin(t * 4)) * 0.6, wide: 1 - Math.max(0, Math.sin(t * 4)) * 0.3,
    };
  }],
  // Two deep squats: heels down, knees a bit out, arms forward, chest up
  squat: [4.6, (t, small) => {
    const c = ramp(0.35, 1.2, t) - ramp(1.6, 2.2, t) + ramp(2.45, 3.2, t) - ramp(3.6, 4.25, t);
    const arms = ramp(0.25, 1.0, t) - ramp(3.9, 4.45, t);
    return {
      down: c * 0.42, hipZ: -c * 0.24, bow: c * 0.5, chestX: -c * 0.16, headX: -c * 0.3,
      footLx: -0.09, footRx: 0.09, kneeOutL: 0.3, kneeOutR: 0.3,
      armLx: -1.45 * arms - c * 0.35, armRx: -1.45 * arms - c * 0.35, armLz: -0.12 - (small ? 0.12 : 0), armRz: 0.12 + (small ? 0.12 : 0),
      elbowL: 0.35 * (arms - c), elbowR: 0.35 * (arms - c), wristLx: -0.3 * c, wristRx: -0.3 * c,
      open: 0.3 + c * 0.45, wide: 1 - c * 0.5, round: c,
    };
  }],
  // Reach for the sky on tiptoe, bend left and right, and let the arms down with a big yawn
  stretch: [5.2, (t, small) => {
    const up = ramp(0.3, 1.2, t) - ramp(3.3, 4.2, t), lean = Math.sin(clamp((t - 1.3) / 1.9, 0, 1) * TAU);
    const roll = hump(4.0, 4.9, t), on = ramp(0.1, 0.5, t) - ramp(4.1, 4.6, t);
    return {
      ...hands([lerp(0.15, small ? 0.34 : 0.14, up) + hump(3.3, 4.2, t) * 0.75, lerp(-0.95, 1, up), 0.05], [1, 0, -0.2]),
      ikL: on, ikR: on, wristLz: -0.5 * up, wristRz: 0.5 * up,
      tip: up, chestZ: lean * 0.3, roll: lean * 0.07, hipX: -lean * 0.08, headZ: lean * 0.16,
      headX: -0.28 * up + roll * 0.25, chestX: -0.08 * up + roll * 0.14, down: roll * 0.05,
      armLx: -roll * 0.5, armRx: -hump(4.15, 5.05, t) * 0.5, elbowL: roll * 0.8, elbowR: hump(4.15, 5.05, t) * 0.8,
      open: 0.4 + (ramp(2.6, 3.2, t) - ramp(3.9, 4.4, t)) * 1.25, wide: 1 - up * 0.35, round: up,
    };
  }],
  // The Floss: straight arms swing to one side, the hips to the other
  dance: [5.4, (t, small) => {
    const BEAT = 0.4, n = (t - 0.3) / BEAT, i = Math.max(0, Math.floor(n)), k = ramp(0, 0.75, n - i);
    const side = b => (b % 2 ? -1 : 1);                       // which way the arms are going
    const x = n < 0 ? ramp(-0.75, 0, n) : lerp(side(i), side(i + 1), k); // from this side to the other
    // each arm goes from in front to behind (or back) while it is out on its own side, so it never goes through the body
    const depth = (first, own) => {
      let d = first;
      for (let b = 0; b <= i; b++) if (side(b) === own) d = -d;
      const before = side(i) === own ? -d : d;
      return lerp(before, d, ramp(-0.05, 0.4, n - i));
    };
    const arm = (L, own, first) => hand(L, [own * x * 0.55 + (small ? 0.12 : 0.06), -0.74, depth(first, own) * (small ? 0.62 : 0.68)], [1, 0, 0]);
    const on = ramp(0.1, 0.45, t) - ramp(4.8, 5.3, t);
    return {
      ...arm('L', -1, 1), ...arm('R', 1, -1), ikL: on, ikR: on,
      hipX: -x * 0.17, down: 0.07 + 0.03 * Math.abs(Math.cos(n * Math.PI)), hipYaw: x * 0.14, twist: -x * 0.22, roll: x * 0.04,
      footLx: -0.12, footRx: 0.12, kneeOutL: 0.12, kneeOutR: 0.12, headZ: -x * 0.1, headY: x * 0.12,
      open: 0.5 + Math.abs(Math.sin(n * Math.PI)) * 0.7, wide: 0.9,
    };
  }],
  // Gangnam Style: galloping with the "reins", then swinging a lasso
  cheer: [5.6, (t, small) => {
    const n = t / 0.4, bounce = Math.abs(Math.sin(n * Math.PI));
    const lasso = ramp(2.6, 3.0, t), spin = t * 11;
    const step = Math.sin(n * Math.PI);                       // one foot, then the other
    const liftL = Math.max(0, step), liftR = Math.max(0, -step);
    const reins = side => hand(side, [-0.5, -0.66 + bounce * 0.12 + (side === 'L' ? 0.07 : -0.03), small ? 0.7 : 0.72], [1, -0.3, 0]);
    const p = {
      ...reins('L'), ...reins('R'),
      wristLx: 0.7, wristRx: 0.7,
      down: 0.14 - bounce * 0.07, bow: 0.12, headX: -0.1,
      footLx: -0.22, footRx: 0.22, kneeOutL: 0.35, kneeOutR: 0.35,
      footLy: liftL * lerp(0.14, 0.3, lasso), footRy: liftR * lerp(0.14, 0.3, lasso),
      footLz: liftL * lasso * 0.45, footRz: liftR * lasso * 0.45,
      footLp: liftL * 0.5, footRp: liftR * 0.5, tip: 0.35,
      hop: bounce * (small ? 0.05 : 0.04), hipX: (liftR - liftL) * 0.07,
      headZ: step * 0.08,
      open: 1.1 + Math.sin(t * 10) * 0.3, wide: 1.05,
    };
    if (lasso > 0) {
      const at = [lerp(-0.5, 0.35 + Math.cos(spin) * 0.22, lasso), lerp(-0.66, small ? 0.9 : 0.85, lasso), lerp(0.72, 0.12 + Math.sin(spin) * 0.25, lasso)];
      Object.assign(p, hand('R', at, [1, -0.2, 0.3]), { wristRx: Math.sin(spin + 1) * 0.6, wristRz: Math.cos(spin + 1) * 0.6 });
    }
    return p;
  }],
  // Muscle poses: double biceps, a side pose, and a dab
  flex: [5.4, (t, small) => {
    const biceps = { ...hands([small ? 0.46 : 0.36, 0.46, 0.04], [1, -0.25, 0]), wristLx: -0.5, wristRx: -0.5, footLx: -0.2, footRx: 0.2, down: 0.05 };
    const squeeze = { ...biceps, ...hands([small ? 0.34 : 0.22, small ? 0.42 : 0.38, 0.04], [1, -0.2, 0]), big: 1.05, down: 0.1, headY: 0.45, chestX: 0.06, open: 0.35, wide: 1.15 };
    const side = {
      ...hand('L', [-0.7, -0.5, 0.62], [0.7, -0.5, 0.5]), ...hand('R', [0.05, -0.56, 0.6], [1, -0.2, -0.4]),
      hipYaw: 0.55, twist: 0.2, headY: -0.55, footRz: 0.28, footLx: -0.06, tipR: 0.8, down: 0.08, big: 1.04, open: 0.4, wide: 1.15,
    };
    // the dab: face in the bent left elbow, the other arm stretched up to the same side
    const dab = {
      ...hand('L', [small ? -0.7 : -0.82, 0.3, small ? 0.72 : 0.55], [0.2, -0.1, 1]), ...hand('R', [0.8, 0.58, 0.08], [0.5, -1, 0]),
      headX: 0.36, headY: -0.3, headZ: -0.18, chestZ: -0.14, hipX: 0.1, footLx: -0.24, footRx: 0.14, down: 0.12, tipL: 0.7, open: 1.2,
    };
    const start = { ...hands([0.3, -0.9, 0.2], [1, -0.25, 0]), ikL: 0, ikR: 0 };
    return timeline(t, [
      [0, start], [0.25, { ...start, down: 0.14, chestX: 0.2 }], [0.75, biceps],
      [1.15, squeeze], [1.45, { ...biceps, headY: -0.45 }], [1.8, { ...squeeze, headY: -0.45 }], [2.1, biceps],
      [2.65, side], [3.4, side], [3.65, { ...biceps, down: 0.16, chestX: 0.15 }],
      [3.95, dab], [4.9, dab], [5.4, start],
    ], 0.85);
  }],
  // The moonwalk, a spin on the toes and a freeze
  spin: [5.6, (t, small) => {
    const walk = ramp(0.35, 0.6, t) - ramp(2.85, 3.1, t), n = Math.max(0, t - 0.5) / 0.55, i = Math.floor(n), k = ramp(0, 0.85, n - i);
    // one foot slides back flat while the other comes forward on its toes, then they swap
    const flat = i % 2 ? 'R' : 'L', onToes = i % 2 ? 'L' : 'R';
    const arm = (flat === 'L' ? lerp(-0.35, 0.35, k) : lerp(0.35, -0.35, k)) * walk;
    const p = {
      [`foot${flat}z`]: lerp(0.26, -0.26, k) * walk, [`foot${onToes}z`]: lerp(-0.26, 0.26, k) * walk,
      ['tip' + onToes]: walk * ramp(0, 0.12, n - i), ['tip' + flat]: 0,
      down: 0.09 * walk, chestX: 0.18 * walk, headX: 0.06 + Math.sin(n * TAU) * 0.07 * walk,
      armLx: arm, armRx: -arm, elbowL: 0.5 * walk, elbowR: 0.5 * walk, wristLx: -0.5 * walk, wristRx: -0.5 * walk,
      turn: ramp(0.05, 0.5, t) * Math.PI / 2 + ramp(3.05, 4.1, t) * Math.PI * 1.5,
      open: 1.2, wide: 0.8, round: 0.5,
    };
    const spin = hump(3.0, 4.15, t);
    if (spin > 0) Object.assign(p, { tip: spin, armLz: -0.12 - spin * 0.35, armRz: 0.12 + spin * 0.35, elbowL: spin * 1.9, elbowR: spin * 1.9 });
    const freeze = ramp(4.05, 4.3, t) - ramp(5.1, 5.5, t);
    if (freeze > 0) {
      Object.assign(p, hand('R', [small ? 0.2 : -0.1, small ? 0.9 : 0.6, 0.45], [1, -0.2, 0.4]), {
        ikR: freeze, armLz: -0.12 - freeze * 0.9, elbowL: freeze * 0.4, wristLz: -freeze * 0.7,
        tip: freeze, footRz: 0.16 * freeze, footRy: 0.07 * freeze, footLx: -0.04 * freeze, kneeOutR: -0.5 * freeze,
        down: 0.05 * freeze, headX: 0.25 * freeze, headZ: -0.1 * freeze, open: 0.8,
      });
    }
    return p;
  }],
  // The Macarena, then a quarter hop, and one back
  jacks: [7.0, (t, small) => {
    const C = 0.36, first = 0.2;
    const low = L => hand(L, [0.12, -0.96, 0.05], [1, -0.3, -0.3]);
    const out = (L, palmUp) => ({ ...hand(L, [0.04, -0.06, 0.99], [0.4, -1, 0]), [`wrist${L}y`]: palmUp ? 0 : Math.PI * (L === 'L' ? -1 : 1) });
    const shoulder = L => ({ ...hand(L, [small ? -0.68 : -0.74, -0.16, (small ? 0.58 : 0.5) + (L === 'R' ? 0.1 : 0)], [0.5, -1, 0.5]), [`wrist${L}y`]: 0 });
    const head = L => hand(L, small ? [0.3, 0.84, -0.12] : [-0.36, 0.56, -0.3], small ? [1, -0.4, 0] : [1, 0.3, 0.2]);
    const hip = L => hand(L, [small ? -0.64 : -0.7, -0.74, (small ? 0.54 : 0.55) + (L === 'R' ? 0.07 : 0)], [1, 0, 0.2]);
    const back = L => hand(L, [-0.1, -0.78, -0.4], [1, 0, -0.4]);
    const steps = [out('R'), out('L'), out('R', true), out('L', true), shoulder('R'), shoulder('L'), head('R'), head('L'), hip('R'), hip('L'), back('R'), back('L')];
    const start = { ...low('L'), ...low('R'), ikL: 0, ikR: 0 };
    let pose = start;
    const frames = [[0, start]];
    steps.forEach((step, i) => { pose = { ...pose, ...step }; frames.push([first + (i + 1) * C, pose]); });
    frames.push([6.5, pose], [7.0, start]);
    const p = timeline(t, frames, 0.6);
    const count = (t - first) / C, beat = Math.abs(Math.sin(count * Math.PI)), sway = Math.sin(count * Math.PI / 2);
    const wiggle = ramp(4.4, 4.65, t) - ramp(5.65, 5.85, t), w = Math.sin((t - 4.5) / C * Math.PI);
    const hop1 = jump(t, 5.95, 6.3, small ? 0.14 : 0.1, 0.12), hop2 = jump(t, 6.5, 6.82, small ? 0.1 : 0.07, 0.08);
    return {
      ...p,
      down: 0.04 + beat * 0.03 + wiggle * 0.12 + hop1.down + hop2.down, tip: hop1.tip + hop2.tip, hop: hop1.hop + hop2.hop,
      hipX: sway * 0.05 + w * wiggle * 0.14, roll: -w * wiggle * 0.09, chestZ: w * wiggle * 0.12,
      hipYaw: w * wiggle * 0.2, headZ: sway * 0.08,
      turn: (ramp(5.95, 6.3, t) - ramp(6.5, 6.82, t)) * Math.PI / 2,
      open: 0.45 + beat * 0.7,
    };
  }],
  // A deep bow: one leg back, one arm across the belly, the other one out to the side
  bow: [3.8, (t, small) => {
    const b = ramp(0.5, 1.2, t) - ramp(2.2, 2.85, t), foot = ramp(0.15, 0.65, t) - ramp(2.7, 3.2, t);
    const wind = hump(0.1, 0.7, t), after = jump(t, 3.2, 3.55, small ? 0.16 : 0.08, 0.1);
    return {
      footRz: -0.44 * foot, footRy: hump(0.15, 0.65, t) * 0.1 + hump(2.7, 3.2, t) * 0.1, tipR: 0.7 * foot,
      bow: 0.7 * b - wind * 0.1, chestX: 0.2 * b, down: 0.14 * b + after.down, hipZ: -0.12 * b, headX: 0.3 * b - wind * 0.15,
      ...hand('R', [-0.68, -0.62, small ? 0.6 : 0.64], [1, -0.2, 0]), ikR: ramp(0.3, 1.1, t) - ramp(2.35, 3.0, t),
      ...hand('L', [0.9, -0.3 + wind * 0.5, -0.24], [0, -0.3, -1]), ikL: ramp(0.15, 0.9, t) - ramp(2.5, 3.1, t),
      wristLz: -0.5 * b, hop: after.hop, tip: after.tip,
      open: 1 - b * 0.85 + hump(3.1, 3.8, t) * 0.5,
    };
  }],
  // A backflip with the knees pulled in
  flip: [3.4, (t, small) => {
    const j = jump(t, 0.7, 1.7, small ? 0.72 : 0.62, 0.3);
    const k = clamp((t - 0.76) / 0.86, 0, 1), air = ramp(0.7, 0.9, t) - ramp(1.45, 1.68, t);
    const wind = ramp(0.15, 0.5, t) - ramp(0.62, 0.78, t), taDa = ramp(1.8, 2.15, t) - ramp(2.9, 3.35, t);
    const swing = wind * 0.9 - hump(0.66, 1.3, t) * 2.7 - air * 0.9;
    return {
      ...j, flip: -lerp(k, k * k * (3 - 2 * k), 0.5) * TAU, tuck: air, bow: wind * 0.3,
      armLx: swing, armRx: swing,
      armLz: -0.12 - taDa * 2.55, armRz: 0.12 + taDa * 2.55, elbowL: air * 1.1 + taDa * 0.15, elbowR: air * 1.1 + taDa * 0.15,
      footLx: -0.06 * taDa, footRx: 0.06 * taDa, headX: -taDa * 0.15, chestX: -taDa * 0.08,
      open: 1 + (ramp(0.5, 0.7, t) - ramp(2.7, 3.1, t)) * 0.4, wide: 1 - air * 0.35, round: air,
    };
  }],
  // The Robot: sharp moves with hard stops, 90 degree elbows and a swinging forearm
  robot: [5.6, t => {
    const Q = Math.PI / 2;
    const still = { open: 0.15, wide: 0.75 };
    const front = { ...still, elbowL: Q, elbowR: Q };
    // upper arm straight out: the right forearm hanging down, the left one up
    const hang = { ...still, armRz: Q, armRy: Q, elbowR: Q, armLz: -Q, armLy: Q, elbowL: Q, headZ: 0.25, chestZ: 0.1 };
    const p = timeline(t, [
      [0, still], [0.4, front], [0.8, { ...front, headY: 0.7, twist: 0.35, open: 0.9 }],
      [1.2, { ...front, headY: -0.7, twist: -0.35 }], [1.6, { ...front, armLx: -Q, elbowL: 0, headY: -0.7, down: 0.08 }],
      [2.0, { ...front, armLx: -Q, elbowL: 0, wristLy: Q * 2, down: 0.08, open: 0.9 }],
      [2.4, hang], [4.0, hang],
      [4.4, { ...front, armLx: -Q, elbowL: 0, armRx: -Q * 0.5, bow: 0.22, headX: 0.3, down: 0.1 }],
      [4.8, { ...front, armRx: -Q, elbowR: 0, armLx: -Q * 0.5, headX: -0.2, headY: 0.6, wristRy: Q * 2, open: 0.9 }],
      [5.2, front], [5.6, still],
    ], 0.3);
    // the dangling forearm swings, slower and slower
    const dangle = ramp(2.4, 2.6, t) - ramp(3.9, 4.1, t);
    p.elbowR = (p.elbowR ?? 0) + Math.sin((t - 2.5) * 8.5) * 0.75 * dangle * (1 - ramp(2.8, 4.0, t) * 0.65);
    return p;
  }],
};
const EVERY = 10; // seconds from one move to the next

// Slides into the move and out again
function blend(base, p, long, time) {
  const e = ramp(0, 0.25, time) - ramp(long - 0.25, long, time), out = { ...base };
  for (const k in p) out[k] = k === 'turn' || k === 'flip' || PLACE.test(k) ? p[k] : lerp(base[k] ?? rest(k), p[k], e);
  return out;
}

/** Keeps one character busy. update() gives the pose for this moment. */
export function createIdler(small, firstAfter) {
  let wait = firstAfter, move = null, time = 0, bag = [], last = null;
  const start = name => { move = MOVES[name]; last = name; time = 0; wait = EVERY; };
  return {
    start,
    /** The pose of a move at an exact moment (for testing). */
    at(name, when, base) {
      if (!MOVES[name]) return base;
      const [long, pose] = MOVES[name];
      return blend(base, pose(Math.min(when, long), small), long, when);
    },
    moves: Object.keys(MOVES),
    lengths: Object.fromEntries(Object.entries(MOVES).map(([name, [long]]) => [name, long])),
    get current() { return move ? last : null; },
    update(dt, base) {
      wait -= dt;
      if (wait <= 0) {
        if (!bag.length) bag = Object.keys(MOVES).sort(() => Math.random() - 0.5);
        if (bag.at(-1) === last && bag.length > 1) bag.unshift(bag.pop()); // never the same one twice in a row
        start(bag.pop());
      }
      if (!move) return base;
      time += dt;
      const [long, pose] = move;
      if (time >= long) { move = null; return base; }
      return blend(base, pose(time, small), long, time);
    },
  };
}
