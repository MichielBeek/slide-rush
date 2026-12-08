// Builds Dad and Emmy as cartoon "toy figure" characters out of simple 3D shapes.
// All sizes are in meters, so Dad is 1.90 m tall and Emmy 1.20 m.
import * as THREE from 'three';

// ---------- small helpers ----------
const materialCache = new Map();
function mat(color, { rough = 0.75, metal = 0, side = THREE.FrontSide, opacity = 1 } = {}) {
  const key = [color, rough, metal, side, opacity].join('|');
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: metal, side,
      transparent: opacity < 1, opacity,
    }));
  }
  return materialCache.get(key);
}

function part(geometry, material, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.scale.set(...scale);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const sphere = (r, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h);
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 8, 16);

// An eye: dark oval plus little white sparkles make it look alive.
function eye(x, y, z, size, big = false) {
  const g = new THREE.Group();
  g.add(part(sphere(size, 16, 12), mat(0x1b1410, { rough: 0.3 }), { scale: [0.85, big ? 1.15 : 1, 0.55] }));
  g.add(part(sphere(size * 0.33, 10, 8), mat(0xffffff, { rough: 0.2 }), { pos: [size * 0.35, size * 0.45, size * 0.45] }));
  if (big) g.add(part(sphere(size * 0.16, 8, 6), mat(0xffffff, { rough: 0.2 }), { pos: [-size * 0.3, -size * 0.35, size * 0.45] }));
  g.position.set(x, y, z);
  return g;
}

// An arm hanging from a shoulder "pivot", so we can swing it later (waving, steering).
function arm(side, shoulder, radius, length, sleeve, skin) {
  const pivot = new THREE.Group();
  pivot.position.set(...shoulder);
  pivot.add(part(sphere(radius * 1.05), sleeve)); // round shoulder
  pivot.add(part(capsule(radius, length), sleeve, { pos: [0, -length / 2 - radius * 0.3, 0] }));
  pivot.add(part(sphere(radius * 1.0), skin, { pos: [0, -length - radius * 1.2, 0.01] })); // hand
  pivot.rotation.z = side * 0.12; // arms slightly away from the body
  return pivot;
}

// =====================================================================
//  DAD — 1.90 m, bald, light brown beard, black hooded vest,
//        grey sweatpants, black shoes
// =====================================================================
export function createDad() {
  const root = new THREE.Group();
  root.name = 'dad';

  const skin = mat(0xf1c7a5, { rough: 0.55 });
  const headSkin = mat(0xf1c7a5, { rough: 0.38 }); // a bit shiny: bald head
  const beard = mat(0x8c6440, { rough: 1 });
  const sweat = mat(0x8e9297, { rough: 0.95 });
  const sweatDark = mat(0x777b80, { rough: 0.95 });
  const hoodie = mat(0x1c1c1f, { rough: 0.95 });
  const vest = mat(0x121215, { rough: 0.55 }); // puffer vest has a slight sheen
  const vestSeam = mat(0x050506, { rough: 0.5 });
  const shoe = mat(0x0e0e10, { rough: 0.5 });
  const sole = mat(0x2a2a2e, { rough: 0.8 });

  const body = new THREE.Group();
  root.add(body);

  // Shoes
  for (const s of [-1, 1]) {
    body.add(part(sphere(0.1), shoe, { pos: [s * 0.13, 0.06, 0.05], scale: [0.9, 0.6, 1.55] }));
    body.add(part(sphere(0.1), sole, { pos: [s * 0.13, 0.025, 0.05], scale: [0.95, 0.25, 1.6] }));
  }
  // Legs in grey sweatpants, with elastic cuffs at the ankles
  for (const s of [-1, 1]) {
    body.add(part(capsule(0.115, 0.6), sweat, { pos: [s * 0.13, 0.54, 0] }));
    body.add(part(new THREE.TorusGeometry(0.1, 0.03, 10, 20), sweatDark, { pos: [s * 0.13, 0.15, 0], rot: [Math.PI / 2, 0, 0] }));
  }
  body.add(part(sphere(0.27), sweat, { pos: [0, 0.94, 0], scale: [1, 0.55, 0.75] })); // hips

  // Torso: black hoodie underneath...
  body.add(part(capsule(0.25, 0.35), hoodie, { pos: [0, 1.25, 0], scale: [1.2, 1, 0.8] }));
  // ...with the puffer vest on top (horizontal quilted seams + zipper)
  body.add(part(capsule(0.265, 0.3), vest, { pos: [0, 1.22, 0], scale: [1.22, 1, 0.84] }));
  for (const y of [1.1, 1.22, 1.34]) {
    body.add(part(new THREE.TorusGeometry(0.266, 0.01, 6, 40), vestSeam, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], scale: [1.22, 0.84, 1] }));
  }
  body.add(part(new THREE.BoxGeometry(0.014, 0.52, 0.012), mat(0x9a9aa0, { rough: 0.3, metal: 0.6 }), { pos: [0, 1.2, 0.226] }));
  // Hood lying around the back of the neck
  body.add(part(new THREE.TorusGeometry(0.16, 0.065, 12, 24, Math.PI), hoodie, { pos: [0, 1.6, -0.04], rot: [-Math.PI / 2 + 0.25, 0, 0], scale: [1.25, 1, 1] }));

  // Arms (black hoodie sleeves)
  const armL = arm(-1, [-0.34, 1.53, 0], 0.085, 0.46, hoodie, skin);
  const armR = arm(1, [0.34, 1.53, 0], 0.085, 0.46, hoodie, skin);
  body.add(armL, armR);

  // Neck
  body.add(part(new THREE.CylinderGeometry(0.075, 0.08, 0.12, 16), skin, { pos: [0, 1.66, 0] }));

  // ----- Head -----
  const head = new THREE.Group();
  head.position.set(0, 1.76, 0);
  body.add(head);
  head.add(part(sphere(0.17, 32, 24), headSkin, { scale: [0.95, 1.05, 0.98] }));
  for (const s of [-1, 1]) head.add(part(sphere(0.045), skin, { pos: [s * 0.162, 0, -0.005], scale: [0.5, 1, 0.8] })); // ears

  head.add(eye(-0.058, 0.025, 0.152, 0.022));
  head.add(eye(0.058, 0.025, 0.152, 0.022));
  for (const s of [-1, 1]) { // eyebrows
    head.add(part(capsule(0.011, 0.045), beard, { pos: [s * 0.058, 0.07, 0.152], rot: [0, 0, Math.PI / 2 - s * 0.12] }));
  }
  head.add(part(sphere(0.03), skin, { pos: [0, -0.01, 0.17], scale: [1, 1, 0.9] })); // nose

  // Short light-brown beard: the lower front half of a slightly larger sphere
  head.add(part(new THREE.SphereGeometry(0.176, 32, 16, 0, Math.PI, Math.PI * 0.53, Math.PI * 0.47),
    mat(0x8c6440, { rough: 1, side: THREE.DoubleSide }), { scale: [0.97, 1.06, 1.0] }));
  head.add(part(capsule(0.016, 0.07), beard, { pos: [0, -0.045, 0.165], rot: [0, 0, Math.PI / 2] })); // moustache
  head.add(part(new THREE.TorusGeometry(0.028, 0.008, 8, 16, Math.PI), mat(0x6b2e2e), { pos: [0, -0.075, 0.172], rot: [0, 0, Math.PI] })); // smile

  root.userData = { body, head, armL, armR, height: 1.9, headTop: 1.95 };
  return root;
}

// =====================================================================
//  EMMY — 1.20 m, cute face, long brown ponytail, black headband,
//         pink long-sleeved top, beige waistcoat, light blue jeans,
//         pink sneakers
// =====================================================================
export function createEmmy() {
  const root = new THREE.Group();
  root.name = 'emmy';

  const skin = mat(0xf6d2b8, { rough: 0.55 });
  const hair = mat(0x5a3520, { rough: 0.7 });
  const hairSide = mat(0x5a3520, { rough: 0.7, side: THREE.DoubleSide });
  const jeans = mat(0x9cc4ea, { rough: 0.9 });
  const pink = mat(0xf27bb0, { rough: 0.85 });
  const vest = mat(0xd9c3a0, { rough: 0.9, side: THREE.DoubleSide });
  const sneaker = mat(0xff7eb6, { rough: 0.6 });
  const sole = mat(0xffffff, { rough: 0.6 });
  const black = mat(0x141416, { rough: 0.45 });

  const body = new THREE.Group();
  root.add(body);

  // Pink sneakers with white soles
  for (const s of [-1, 1]) {
    body.add(part(sphere(0.07), sneaker, { pos: [s * 0.075, 0.048, 0.03], scale: [0.85, 0.6, 1.45] }));
    body.add(part(sphere(0.072), sole, { pos: [s * 0.075, 0.022, 0.03], scale: [0.9, 0.28, 1.5] }));
  }
  // Light blue jeans
  for (const s of [-1, 1]) body.add(part(capsule(0.062, 0.3), jeans, { pos: [s * 0.075, 0.26, 0] }));
  body.add(part(sphere(0.15), jeans, { pos: [0, 0.47, 0], scale: [1, 0.55, 0.75] }));

  // Pink long-sleeved top
  body.add(part(capsule(0.13, 0.18), pink, { pos: [0, 0.62, 0], scale: [1.05, 1, 0.8] }));
  // Beige waistcoat: a tube that is open at the front
  body.add(part(new THREE.CylinderGeometry(0.142, 0.148, 0.25, 28, 1, true, 0.5, Math.PI * 2 - 1.0), vest,
    { pos: [0, 0.6, 0], scale: [1.05, 1, 0.82] }));
  for (const s of [-1, 1]) { // little pockets
    body.add(part(new THREE.BoxGeometry(0.05, 0.035, 0.01), mat(0xc4ab84, { rough: 0.9 }), { pos: [s * 0.09, 0.54, 0.098], rot: [0, s * 0.45, 0] }));
  }

  const armL = arm(-1, [-0.17, 0.72, 0], 0.05, 0.2, pink, skin);
  const armR = arm(1, [0.17, 0.72, 0], 0.05, 0.2, pink, skin);
  body.add(armL, armR);

  body.add(part(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 14), skin, { pos: [0, 0.77, 0] })); // neck

  // ----- Head (big for a cute look) -----
  const head = new THREE.Group();
  head.position.set(0, 0.96, 0);
  body.add(head);
  head.add(part(sphere(0.17, 32, 24), skin, { scale: [1, 0.97, 0.96] }));
  for (const s of [-1, 1]) head.add(part(sphere(0.035), skin, { pos: [s * 0.168, -0.01, 0], scale: [0.5, 1, 0.8] }));

  // Big sparkly eyes, rosy cheeks, tiny nose, little smile
  head.add(eye(-0.062, -0.005, 0.15, 0.03, true));
  head.add(eye(0.062, -0.005, 0.15, 0.03, true));
  for (const s of [-1, 1]) {
    head.add(part(capsule(0.006, 0.03), hair, { pos: [s * 0.062, 0.045, 0.155], rot: [0, 0, Math.PI / 2 + s * 0.2] })); // eyebrows
    head.add(part(sphere(0.03), mat(0xff9fb5, { rough: 0.9, opacity: 0.75 }), { pos: [s * 0.1, -0.05, 0.133], scale: [1, 0.6, 0.35] })); // cheeks
  }
  head.add(part(sphere(0.014), skin, { pos: [0, -0.033, 0.164] }));
  head.add(part(new THREE.TorusGeometry(0.028, 0.007, 8, 16, Math.PI), mat(0x9b3b4b), { pos: [0, -0.072, 0.15], rot: [0, 0, Math.PI] }));

  // Hair: a cap on top (with a fringe at the front) and the back of the head
  head.add(part(new THREE.SphereGeometry(0.178, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.4), hairSide, { scale: [1, 0.98, 0.97] }));
  head.add(part(new THREE.SphereGeometry(0.176, 32, 16, Math.PI, Math.PI, 0, Math.PI * 0.72), hairSide, { scale: [1.01, 0.98, 0.98] }));

  // Black headband over the top of the head, from ear to ear
  head.add(part(new THREE.TorusGeometry(0.183, 0.017, 10, 40, Math.PI), black, { rot: [-0.5, 0, 0], scale: [1.0, 0.98, 1] }));

  // Long ponytail: a chain of segments so it can swing while riding
  const pony = new THREE.Group();
  pony.position.set(0, 0.09, -0.155);
  head.add(pony);
  pony.add(part(new THREE.TorusGeometry(0.032, 0.013, 8, 16), black, { rot: [0.4, 0, 0] })); // hair tie
  const ponySegments = [];
  let parent = pony;
  const segs = [[0.048, 0.1, 0.9], [0.044, 0.11, -0.45], [0.036, 0.1, -0.25], [0.024, 0.06, -0.15]];
  for (const [r, len, bend] of segs) {
    const pivot = new THREE.Group();
    pivot.rotation.x = bend;
    parent.add(pivot);
    pivot.add(part(capsule(r, len), hair, { pos: [0, -len / 2, 0] }));
    const next = new THREE.Group();
    next.position.y = -len;
    pivot.add(next);
    ponySegments.push(pivot);
    parent = next;
  }

  root.userData = { body, head, armL, armR, ponySegments, height: 1.2, headTop: 1.2 };
  return root;
}
