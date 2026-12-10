// How Papa and Emmy stand, and the little moves they make in the menu (one every 10 seconds).
import * as THREE from 'three';

export const lerp = THREE.MathUtils.lerp;
export const ramp = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }; // 0 → 1, smoothly
const hop = (a, b, t) => (t > a && t < b ? Math.sin((t - a) / (b - a) * Math.PI) : 0);                                // up and down again

/**
 * Puts a character in a pose. Arms: x = forwards (negative is up), z = sideways.
 * Mouth: open (0 = shut, 1 = the normal smile, 1.6 = shouting), wide, and round (1 = an "O").
 * bow = bending forward, flip = a somersault, crouch = squatting, sit = sitting on a sled (0 to 1).
 */
export function applyPose(model, p) {
  const u = model.userData, H = u.hipY, sit = p.sit ?? 0;
  const tip = (p.bow ?? 0) + (p.flip ?? 0), c = p.crouch ?? 0; // these turn around the hips instead of the feet
  u.body.rotation.set(tip, 0, p.roll ?? 0);
  u.body.position.set(
    p.x ?? 0,
    (p.hop ?? 0) + (u.legRadius - H) * sit + H * (Math.cos(c) - Math.cos(tip)),
    -H * (Math.sin(tip) + Math.sin(c)),
  );
  u.body.scale.setScalar(p.big ?? 1);
  u.head.rotation.set(p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);
  const legs = p.legs ?? 0, base = (-Math.PI / 2 + 0.08) * sit - (p.bow ?? 0) - c;
  u.legL.rotation.set(base + legs, 0, -(p.legsZ ?? 0));
  u.legR.rotation.set(base - legs, 0, p.legsZ ?? 0);
  u.armL.rotation.set(p.armLx ?? 0, 0, p.armLz ?? -0.12);
  u.armR.rotation.set(p.armRx ?? 0, 0, p.armRz ?? 0.12);
  u.mouth.pose(p.open, p.wide, p.round);
}

const both = (x, z) => ({ armLx: x, armRx: x, armLz: -z, armRz: z });
// Each move: how long it takes, and the pose at time t (small = Emmy, who jumps higher).
// The mouth joins in: shouting, yawning, puffing, singing...
// `turn` and `flip` are whole spins, so they end up back where they started.
const MOVES = {
  wave: [2.0, (t, small) => ({ open: 0.35 + Math.abs(Math.sin(t * 8)) * 0.95, round: Math.max(0, Math.sin(t * 4)) * 0.6, wide: 1 - Math.max(0, Math.sin(t * 4)) * 0.3, armRz: 2.55 + Math.sin(t * 13) * 0.38, headZ: Math.sin(t * 5) * 0.12, roll: Math.sin(t * 5) * 0.04, hop: hop(0.1, 0.5, t) * (small ? 0.22 : 0.13) })],
  squat: [2.4, t => { const c = (1 - Math.cos(t / 1.2 * Math.PI * 2)) / 2; return { open: 0.3 + c * 0.45, wide: 1 - c * 0.5, round: c, crouch: c * 1.1, bow: c * 0.45, ...both(-0.3 - c * 1.2, 0.12), headX: -c * 0.35 }; }],
  stretch: [2.6, t => { const s = Math.sin(t / 2.6 * Math.PI * 2); const y = ramp(0.2, 0.9, t) - ramp(1.8, 2.3, t); return { open: 0.4 + y * 1.25, wide: 1 - y * 0.35, round: y, ...both(0, 2.85), roll: -s * 0.2, headZ: -s * 0.2, headX: -0.2, legsZ: 0.14 }; }],
  dance: [2.6, t => { const s = Math.sin(t * 8); return { open: 0.35 + Math.abs(s) * 0.95, round: 0.45 + 0.45 * Math.sin(t * 4), wide: 0.85 - 0.2 * Math.sin(t * 4), x: s * 0.1, hop: Math.abs(s) * 0.07, roll: -s * 0.12, headZ: s * 0.2, legs: s * 0.25, armRz: 1.3 + s * 1.2, armLz: -1.3 + s * 1.2 }; }],
  cheer: [1.8, (t, small) => ({ open: 1.3 + Math.sin(t * 10) * 0.3, wide: 1.05, ...both(0, 2.5 + Math.sin(t * 14) * 0.2), hop: Math.abs(Math.sin(t / 1.8 * Math.PI * 3)) * (small ? 0.28 : 0.16), headX: -0.15 })],
  flex: [2.2, t => { const k = Math.max(0, Math.sin(t * 7)); return { open: 0.75 - k * 0.4, wide: 1 + k * 0.15, ...both(0, 1.75 + k * 0.55), big: 1 + k * 0.04, roll: Math.sin(t * 3.5) * 0.1, headY: Math.sin(t * 3.5) * 0.45, hop: k * 0.04 }; }],
  spin: [1.2, (t, small) => ({ open: 1.4, wide: 0.75, round: 0.8, turn: ramp(0.1, 1.05, t) * Math.PI * 2, hop: hop(0.15, 1.0, t) * (small ? 0.4 : 0.22), ...both(0, 1.5) })],
  jacks: [2.4, t => { const o = (1 - Math.cos(t / 0.8 * Math.PI * 2)) / 2; return { open: 0.3 + o * 0.6, wide: 1 - o * 0.5, round: o, legsZ: o * 0.4, ...both(0, 0.12 + o * 2.5), hop: Math.abs(Math.sin(t / 0.8 * Math.PI * 2)) * 0.1 }; }],
  bow: [2.0, (t, small) => { const b = ramp(0.2, 0.6, t) - ramp(1.2, 1.6, t); return { open: 1 - b * 0.85 + hop(1.5, 2.0, t) * 0.5, bow: b, armLx: b * 0.9, armRx: -b * 0.7, armLz: -0.12 - b * 0.5, armRz: 0.12 - b * 0.4, hop: hop(1.6, 1.95, t) * (small ? 0.2 : 0.1) }; }],
  flip: [1.3, (t, small) => { const o = ramp(0.1, 0.3, t) - ramp(0.95, 1.1, t); return { open: 1 + o * 0.4, wide: 1 - o * 0.35, round: o, flip: -ramp(0.25, 0.95, t) * Math.PI * 2, hop: hop(0.2, 1.0, t) * (small ? 0.6 : 0.5), ...both(-hop(0.1, 1.1, t) * 1.5, 0.4) }; }],
  robot: [2.4, t => { const e = Math.floor(t / 0.3) % 2 ? 1 : -1; return { open: e > 0 ? 0.15 : 0.9, wide: 0.75, armLx: e > 0 ? -1.57 : 0, armRx: e > 0 ? 0 : -1.57, armLz: -0.3, armRz: 0.3, headY: e * 0.55, roll: e * 0.05 }; }],
};
const REST = { big: 1, open: 1, wide: 1 }; // what these are when nothing happens
const EVERY = 10; // seconds from one move to the next

// Slides into the move and out again
function blend(base, p, long, time) {
  const e = ramp(0, 0.25, time) - ramp(long - 0.25, long, time), out = { ...base };
  for (const k in p) out[k] = k === 'turn' || k === 'flip' ? p[k] : lerp(base[k] ?? (REST[k] ?? 0), p[k], e);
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
