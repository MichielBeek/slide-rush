// Puts Dad and Emmy in a pose, with bending knees and elbows.
//
// Puts Papa or Emmy in a pose. Used by the menu moves, the start shows, the title screen and the sled.
// Feet and hands can be told where to go: the knees and elbows then bend by themselves
// (this is called IK, "inverse kinematics").
import * as THREE from 'three';

export const lerp = THREE.MathUtils.lerp;
export const clamp = THREE.MathUtils.clamp;
export const ramp = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }; // 0 → 1, smoothly
export const hump = (a, b, t) => (t > a && t < b ? Math.sin((t - a) / (b - a) * Math.PI) : 0);            // up and down again

const V = () => new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

// ---------- two bones with a joint in the middle (arm or leg) ----------
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
const u1 = V(), v1 = V(), w1 = V(), u2 = V(), v2 = V(), w2 = V();
/**
 * Turns the top joint and bends the middle one so the end lands on `to` (seen from the top joint).
 * The bones hang down (-y). `pole` is where the middle joint should point.
 * way: 1 = a knee (the shin goes back), -1 = an elbow (the forearm comes forward).
 * Returns how far the middle joint bends, and writes the top joint's turn into `quat`.
 */
function twoBone(to, pole, a, b, way, quat) {
  const d = clamp(to.length(), Math.abs(a - b) + 1e-4, a + b - 1e-5);
  const bend = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  // how it lies before turning
  u1.set(0, -a - b * Math.cos(bend), -way * b * Math.sin(bend)).normalize();
  // square to that line, on the side of the middle joint. (This must not flip when a deeply bent
  // arm brings the hand back above the elbow's height, or the arm snaps half a turn.)
  v1.set(0, way * u1.z, -way * u1.y);
  // how it should lie
  u2.copy(to).normalize();
  v2.copy(pole).addScaledVector(u2, -pole.dot(u2));
  if (v2.lengthSq() < 1e-8) v2.set(1, 0, 0).addScaledVector(u2, -u2.x);
  v2.normalize();
  m1.makeBasis(u1, v1, w1.crossVectors(u1, v1)).transpose();
  m2.makeBasis(u2, v2, w2.crossVectors(u2, v2)).multiply(m1);
  quat.setFromRotationMatrix(m2);
  return way * bend;
}

const qArm = new THREE.Quaternion(), to = V(), pole = V();
function armIK(u, side, target, elbowAt, weight) {
  const L = side < 0 ? 'L' : 'R', B = u.bones, arm = u['arm' + L], elbow = u['elbow' + L];
  const bend = twoBone(target, elbowAt, B.upper, B.fore + B.hand, -1, qArm);
  arm.quaternion.slerp(qArm, weight);
  elbow.rotation.x = lerp(elbow.rotation.x, bend, weight);
}

const wanted = V(), aim = V(), got = V();
/**
 * Puts a hand on a point in the world (side -1 = left arm), after applyPose.
 * elbow = [out, up, forward]: where the elbow points.
 */
export function reachFor(model, side, point, weight = 1, elbow = [0.6, -0.7, -0.4]) {
  if (weight <= 0) return;
  const u = model.userData, L = side < 0 ? 'L' : 'R', arm = u['arm' + L], forearm = u['elbow' + L], wrist = u['wrist' + L];
  const before = arm.quaternion.clone(), bendBefore = forearm.rotation.x;
  model.updateWorldMatrix(true, true);
  wanted.copy(point);
  aim.copy(point);
  for (let i = 0; i < 4; i++) { // a bent wrist moves the hand, so aim again until the hand is where it should be
    u.chest.worldToLocal(to.copy(aim)).sub(arm.position);
    armIK(u, side, to, pole.set(side * elbow[0], elbow[1], elbow[2]), 1);
    arm.updateWorldMatrix(false, true);
    aim.add(wanted).sub(wrist.localToWorld(got.set(0, -u.bones.hand, 0)));
  }
  arm.quaternion.slerp(before, 1 - weight);
  forearm.rotation.x = lerp(bendBefore, forearm.rotation.x, weight);
}

// A hand to a place (side 'L' or 'R'): [outward, up, forward] from the shoulder, and where the elbow points
export const hand = (side, [o, u, f], elbow) => ({
  ['ik' + side]: 1, [`h${side}o`]: o, [`h${side}u`]: u, [`h${side}f`]: f,
  ...(elbow && { [`e${side}o`]: elbow[0], [`e${side}u`]: elbow[1], [`e${side}f`]: elbow[2] }),
});
export const hands = (at, elbow) => ({ ...hand('L', at, elbow), ...hand('R', at, elbow) });

// How the arms are held on a sled: elbows bent, hands at the rope
export const SIT_ARMS = { armLx: -0.5, armRx: -0.5, armLz: -0.2, armRz: 0.2, elbowL: 0.7, elbowR: 0.7 };

// ---------- the pose ----------
const body0 = new THREE.Quaternion(), inv = new THREE.Quaternion(), qHip = new THREE.Quaternion(), qFK = new THREE.Quaternion();
const qAnkle = new THREE.Quaternion(), qFoot = new THREE.Quaternion(), qTmp = new THREE.Quaternion();
const eBody = new THREE.Euler(0, 0, 0, 'YXZ'), eTmp = new THREE.Euler();
const hips = V(), joint = V(), off = V();
const feet = [{ at: V() }, { at: V() }];
const TOE = 1.0; // how far the heel comes up on tiptoe

/**
 * Everything in `p` may be left out. Angles are radians; "of the hip height" means 1 = as high as the hips.
 *
 * Whole body: x, hop (meters, feet come along), air (how high the model itself is), big (size), roll (lean sideways), bow (lean forward),
 *   flip (somersault), hipYaw (turn the hips), hipX, hipZ (move the hips, of the hip height).
 * Legs: down (hips sink, knees bend; of the hip height), crouch (the same, as a leg angle), tip (on tiptoe, 0–1; tipL, tipR for one foot),
 *   footLx/y/z, footRx/y/z (move a foot, of the hip height), footLyaw, footRyaw (turn a foot), footLp, footRp (toes down),
 *   kneeOutL, kneeOutR (knees pointing outward), legs (running swing), legsZ (legs apart).
 * Legs by hand (not standing on the ground): fk (0–1), legLx, legRx (negative = forward), kneeL, kneeR (bend), tuck (knees to the chest), sit, spread.
 * Chest and head: twist, chestX (forward), chestZ, headX, headY, headZ.
 * Arms: armLx (negative = forward and up), armLz (sideways), armLy (turn around its own length), elbowL (0 = straight), wristLx/y/z. Same with R.
 * Hands to a place: ikL (0–1), hLo, hLu, hLf (outward, up, forward from the shoulder, 1 = a straight arm), eLo, eLu, eLf (where the elbow points).
 * Mouth: open (0 = shut, 1 = the normal smile, 1.6 = shouting), wide, round (1 = an "O").
 */
export function applyPose(model, p) {
  const u = model.userData, H = u.hipY, B = u.bones, legLength = B.thigh + B.shin;
  const sit = p.sit ?? 0, hop = p.hop ?? 0, size = p.big ?? 1, x = p.x ?? 0;
  const flip = p.flip ?? 0, tuck = p.tuck ?? 0;
  const loose = clamp(Math.max(sit, p.fk ?? 0, tuck, Math.abs(Math.sin(flip / 2)) * 4), 0, 1); // legs not on the ground
  const spreadZ = p.legsZ ?? 0, swing = p.legs ?? 0;

  // ----- where the feet should be -----
  let rise = Infinity;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, L = i ? 'R' : 'L', f = feet[i];
    f.yaw = (p[`foot${L}yaw`] ?? 0) + s * (p['kneeOut' + L] ?? 0) * 0.7;
    f.lift = (p[`foot${L}y`] ?? 0) * H + legLength * (1 - Math.cos(swing));
    f.tip = clamp((p.tip ?? 0) + (p['tip' + L] ?? 0), 0, 1) * TOE;
    f.pitch = p[`foot${L}p`] ?? 0;
    f.ground = clamp(1 - (hop + (p.air ?? 0) + f.lift) / 0.04, 0, 1);
    // turning around the ball of the foot lifts the heel
    const up = u.ankleY - u.toeY, c = Math.cos(f.tip), sn = Math.sin(f.tip);
    off.set(0, up * c + u.toeZ * sn - up, up * sn - u.toeZ * c + u.toeZ).applyAxisAngle(Y, f.yaw);
    f.at.set(
      x + s * (u.legX + legLength * Math.sin(spreadZ)) + (p[`foot${L}x`] ?? 0) * H + off.x,
      u.ankleY + hop + f.lift + off.y,
      s * legLength * Math.sin(swing) + (p[`foot${L}z`] ?? 0) * H + off.z,
    );
    rise = Math.min(rise, off.y * f.ground);
  }

  // ----- the hips (the whole upper body hangs on them) -----
  eBody.set((p.bow ?? 0) + flip, p.hipYaw ?? 0, p.roll ?? 0);
  body0.setFromEuler(eBody);
  inv.copy(body0).invert();
  const down = (p.down ?? 0) + (1 - Math.cos(p.crouch ?? 0));
  hips.set(x + (p.hipX ?? 0) * H, lerp(H * size + hop + rise - down * H, u.legRadius + hop, sit), (p.hipZ ?? 0) * H);
  // sink as far as needed for both feet to stay where they are
  let drop = 0;
  for (let i = 0; i < 2; i++) {
    joint.set((i ? 1 : -1) * u.legX * size, 0, 0).applyQuaternion(body0).add(hips);
    const flat = Math.hypot(joint.x - feet[i].at.x, joint.z - feet[i].at.z), reach = legLength * size;
    drop = Math.max(drop, joint.y - feet[i].at.y - Math.sqrt(Math.max(0, reach * reach - flat * flat)));
  }
  hips.y -= drop * (1 - loose) * (1 - sit);
  u.body.quaternion.copy(body0);
  u.body.scale.setScalar(size);
  u.body.position.set(0, H * size, 0).applyQuaternion(body0).negate().add(hips);

  // ----- legs -----
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, L = i ? 'R' : 'L', f = feet[i];
    const hip = u['leg' + L], knee = u['knee' + L], ankle = u['ankle' + L], toes = u['toes' + L];
    joint.set(s * u.legX * size, 0, 0).applyQuaternion(body0).add(hips);
    to.copy(f.at).sub(joint).applyQuaternion(inv).divideScalar(size);
    pole.set(0, 0, 1).applyAxisAngle(Y, (p.hipYaw ?? 0) * 0.5 + s * (p['kneeOut' + L] ?? 0) + (p[`foot${L}yaw`] ?? 0)).applyQuaternion(inv);
    let bend = twoBone(to, pole, B.thigh, B.shin, 1, qHip);

    // the legs by hand: sitting, tucked in, or kicking in the air
    const thigh = lerp(-1.9 * tuck - s * swing + (p[`leg${L}x`] ?? 0), -Math.PI / 2 - 0.17, sit);
    qFK.setFromEuler(eTmp.set(thigh, 0, s * (spreadZ + (p.spread ?? 0) - 0.04 * sit)));
    hip.quaternion.copy(qHip).slerp(qFK, loose);
    knee.rotation.set(lerp(bend, lerp(2.3 * tuck + (p['knee' + L] ?? 0), 0.35, sit), loose), 0, 0);

    // the foot stays flat on the ground, whatever the leg does
    qFoot.setFromAxisAngle(Y, f.yaw).multiply(qTmp.setFromAxisAngle(X, f.tip + f.pitch));
    qAnkle.copy(body0).multiply(hip.quaternion).multiply(knee.quaternion).invert().multiply(qFoot);
    ankle.quaternion.copy(qAnkle).slerp(qFK.setFromAxisAngle(X, lerp(f.tip * 0.6 + f.pitch, 0, sit)), loose);
    toes.rotation.set(-f.tip * f.ground * (1 - loose), 0, 0);
  }

  // ----- chest and head -----
  u.chest.rotation.set(p.chestX ?? 0, p.twist ?? 0, p.chestZ ?? 0);
  u.head.rotation.set(p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);

  // ----- arms -----
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, L = i ? 'R' : 'L';
    u['arm' + L].rotation.set(p[`arm${L}x`] ?? 0, p[`arm${L}y`] ?? 0, p[`arm${L}z`] ?? s * 0.12);
    u['elbow' + L].rotation.set(-(p['elbow' + L] ?? 0), 0, 0);
    u['wrist' + L].rotation.set(p[`wrist${L}x`] ?? 0, p[`wrist${L}y`] ?? 0, p[`wrist${L}z`] ?? 0);
    const ik = p['ik' + L] ?? 0;
    if (ik <= 0) continue;
    const reach = B.upper + B.fore + B.hand;
    to.set(s * (p[`h${L}o`] ?? 0.2), p[`h${L}u`] ?? -1, p[`h${L}f`] ?? 0).multiplyScalar(reach);
    pole.set(s * (p[`e${L}o`] ?? 0.6), p[`e${L}u`] ?? -0.6, p[`e${L}f`] ?? -0.5);
    armIK(u, s, to, pole, ik);
  }
  u.mouth.pose(p.open, p.wide, p.round);
}

// ---------- helpers for writing moves ----------
const REST = { big: 1, open: 1, wide: 1, armLz: -0.12, armRz: 0.12 }; // what these are when nothing happens
export const rest = key => REST[key] ?? 0;
// Places to go to: only used together with ikL / ikR, so they are never faded from zero
export const PLACE = /^[he][LR][ouf]$/;

/**
 * A row of poses: [[time, pose], ...]. In between it moves smoothly from one to the next.
 * snap = how much of the time between two poses is spent moving (1 = all of it, 0.3 = quick and then hold).
 */
export function timeline(t, frames, snap = 1) {
  let i = 0;
  while (i < frames.length - 1 && t >= frames[i + 1][0]) i++;
  const [t0, a] = frames[i], [t1, b] = frames[Math.min(i + 1, frames.length - 1)];
  const k = t1 > t0 ? ramp(t1 - (t1 - t0) * snap, t1, t) : 0;
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const place = PLACE.test(key);
    out[key] = lerp(a[key] ?? (place ? b[key] : rest(key)), b[key] ?? (place ? a[key] : rest(key)), k);
  }
  return out;
}

/** A real jump: bend the knees, spring off, stretch with pointed toes, and land softly. */
export function jump(t, start, end, height, bend = 0.2) {
  const ready = ramp(start - 0.28, start - 0.1, t) - ramp(start - 0.07, start + 0.05, t);
  const land = ramp(end - 0.04, end + 0.07, t) - ramp(end + 0.1, end + 0.34, t);
  const k = clamp((t - start) / (end - start), 0, 1);
  return {
    hop: height * 4 * k * (1 - k),
    down: bend * ready + bend * 0.9 * land,
    tip: ramp(start - 0.1, start, t) - ramp(end, end + 0.1, t),
  };
}
