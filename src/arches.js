// Distance arches across the track.
//
// The big distance arches (50 m, 100 m, 250 m...) across the track: a different one in every world.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';
import { mesh, makeTexture, buildPenguin } from './props.js';

const R = (a, b) => a + Math.random() * (b - a);
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const T = (c, o = {}) => toon(c, { outlineColor: new THREE.Color(c).multiplyScalar(0.35).getHex(), ...o });
const at = (geo, x, y, z = 0, rx = 0, ry = 0, rz = 0) => geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
// Many small shapes that share one color become ONE mesh (much cheaper to draw)
const merged = (geos, mat) => mesh(mergeGeometries(geos.map(g => (g.index ? g.toNonIndexed() : g)).map(g => {
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
  return g;
})), mat);
const box = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 2, r);
const tube = (pts, r, seg = 40, rad = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rad);

/** The number: big letters on both sides of the arch. draw(ctx, w, h) paints the sign's background. */
function sign(meters, w, h, { draw, fill, stroke, glow, font = '"Luckiest Guy"', y = 0.56, z = 0.12 }) {
  const tex = makeTexture(1024, Math.round(1024 * h / w), (c, W, H) => {
    draw?.(c, W, H);
    c.font = `400 ${H * 0.72}px ${font}, "Fredoka", sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const text = `${meters} M`;
    if (glow) { c.shadowColor = glow; c.shadowBlur = H * 0.22; }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = H * 0.13; c.strokeText(text, W / 2, H * y); }
    c.fillStyle = typeof fill === 'function' ? fill(c, W, H) : fill;
    c.fillText(text, W / 2, H * y);
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  mat.userData.outlineParameters = { visible: false };
  mat.userData.own = true;
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    p.position.z = s * z;
    if (s < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  return g;
}
const gradient = (...stops) => (c, W, H) => {
  const g = c.createLinearGradient(0, H * 0.15, 0, H * 0.85);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
};
const texCache = {}; // pictures that every arch of a kind can share
const cached = (key, make) => (texCache[key] ??= make());
function put(g, obj, x, y, z = 0) { obj.position.set(x, y, z); g.add(obj); return obj; }

// ---------- Snowy Mountain: an arch of ice blocks with icicles, and penguins on top ----------
function iceArch(m, w) {
  const g = new THREE.Group();
  const ice = [T(0xa9e0ff, { emissive: 0x0d3a5c, outlineColor: 0x2f6f9f }), T(0xc9efff, { emissive: 0x0d3a5c, outlineColor: 0x2f6f9f })];
  const snow = T(0xffffff, { outlineColor: 0x7f97bd });
  const blocks = [[], []], caps = [], icicles = [], hw = w / 2;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) blocks[i % 2].push(at(box(1.15 - i * 0.03, 0.72, 1.15, 0.12), s * hw, 0.3 + i * 0.7, 0, 0, R(-0.12, 0.12)));
    caps.push(at(new THREE.SphereGeometry(1.0, 14, 8).scale(1, 0.35, 1), s * hw, 0.05));
  }
  const n = 17;
  for (let i = 0; i < n; i++) { // the curved top
    const a = Math.PI * i / (n - 1), x = -Math.cos(a) * hw, y = 4.4 + Math.sin(a) * 1.9;
    blocks[i % 2].push(at(box(1.0, 0.95, 1.0, 0.12), x, y, 0, 0, 0, Math.atan2(Math.cos(a) * 1.9, Math.sin(a) * hw)));
    caps.push(at(new THREE.SphereGeometry(0.6, 12, 8).scale(1.1, 0.4, 0.95), x, y + 0.5));
    if (i > 0 && i < n - 1) for (let k = 0; k < 3; k++) { const L = R(0.25, 0.75); icicles.push(at(new THREE.ConeGeometry(0.09, L, 6), x + R(-0.4, 0.4), y - 0.45 - L / 2, R(-0.35, 0.35), Math.PI)); }
  }
  g.add(merged(blocks[0], ice[0]), merged(blocks[1], ice[1]), merged(caps, snow), merged(icicles, T(0xe4f8ff, { emissive: 0x2a6a90, outlineColor: 0x5fa0cc, thickness: 0.002 })));
  put(g, mesh(box(w * 0.56, 1.75, 0.5, 0.2), T(0x2f86d8, { outlineColor: 0x123a68 })), 0, 4.75);
  g.add(merged(Array.from({ length: 9 }, (_, i) => at(new THREE.SphereGeometry(0.42, 10, 8).scale(1.2, 0.45, 0.9), (i - 4) * w * 0.07, 5.65)), snow));
  put(g, sign(m, w * 0.54, 1.6, { fill: gradient('#ffffff', '#bfeaff'), stroke: '#12365f', z: 0.27 }), 0, 4.72);
  for (const s of [-1, 1]) { const p = buildPenguin(); p.scale.setScalar(1.1); p.rotation.y = -s * 0.35; put(g, p, s * w * 0.2, 5.85 + 0.1, 0); }
  return g;
}

// ---------- Sand Dunes: an ancient temple gate with golden beetle wings ----------
function templeGate(m, w) {
  const g = new THREE.Group();
  const stone = T(0xe3b673), dark = T(0xb98445), gold = T(0xffcf4a, { emissive: 0x6a4400, outlineColor: 0x6b4300 }), teal = T(0x22b3a6, { emissive: 0x06403c });
  const st = [], dk = [], gd = [], hw = w / 2;
  const hiero = cached('hiero', () => makeTexture(128, 512, (c, W, H) => {
    c.fillStyle = '#e3b673'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#8f5f2a'; c.fillStyle = '#8f5f2a'; c.lineWidth = 6; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const y = 40 + i * 70; c.beginPath();
      [() => { c.ellipse(64, y, 26, 14, 0, 0, 7); c.stroke(); c.beginPath(); c.arc(64, y, 7, 0, 7); c.fill(); },
        () => { for (let k = 0; k < 5; k++) c.lineTo(30 + k * 17, y + (k % 2 ? -10 : 10)); c.stroke(); },
        () => { c.arc(64, y - 12, 12, 0, 7); c.moveTo(64, y); c.lineTo(64, y + 26); c.moveTo(44, y + 8); c.lineTo(84, y + 8); c.stroke(); },
        () => { c.moveTo(36, y + 16); c.lineTo(64, y - 18); c.lineTo(92, y + 16); c.closePath(); c.stroke(); }][i % 4]();
    }
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(120,80,30,0.14)'; c.fillRect(R(0, W), R(0, H), R(2, 10), 2); }
  }));
  const carved = toon(0xffffff, { map: hiero, outlineColor: 0x5a3a18 });
  for (const s of [-1, 1]) {
    put(g, mesh(new THREE.CylinderGeometry(0.62, 0.85, 4.4, 4, 1).rotateY(Math.PI / 4), carved), s * hw, 2.0);
    st.push(at(box(1.9, 0.5, 1.9), s * hw, 0.15));
    dk.push(at(box(1.5, 0.3, 1.5), s * hw, 4.25));
    gd.push(at(new THREE.ConeGeometry(0.5, 0.7, 4).rotateY(Math.PI / 4), s * hw, 6.0 + 0.2));
    gd.push(at(new THREE.TorusGeometry(0.64, 0.07, 8, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 4), s * hw, 3.6));
    gd.push(at(new THREE.TorusGeometry(0.8, 0.07, 8, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 4), s * hw, 0.9));
    // torches with a flame
    dk.push(at(new THREE.CylinderGeometry(0.09, 0.05, 0.7, 8), s * (hw - 0.85), 2.6, 0.55, 0.3));
    put(g, mesh(new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1.6, 1), toon(0xff8a1f, { emissive: 0xff5a00, outline: false })), s * (hw - 0.85), 3.1, 0.68);
    put(g, mesh(new THREE.SphereGeometry(0.11, 8, 6).scale(1, 1.7, 1), toon(0xffe066, { emissive: 0xffc400, outline: false })), s * (hw - 0.85), 3.06, 0.8);
  }
  st.push(at(box(w + 2.2, 1.65, 1.1, 0.08), 0, 5.2));
  dk.push(at(box(w + 2.8, 0.28, 1.4, 0.06), 0, 6.08), at(box(w + 2.4, 0.2, 1.25, 0.06), 0, 4.36));
  // winged scarab on top
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) gd.push(at(new THREE.SphereGeometry(0.5, 10, 8).scale(1.9 - i * 0.22, 0.16, 0.16), s * (0.95 + i * 0.1), 6.62 + i * 0.2, 0, 0, 0, s * (0.12 + i * 0.16)));
  g.add(merged(st, stone), merged(dk, dark), merged(gd, gold));
  put(g, mesh(new THREE.SphereGeometry(0.42, 16, 12).scale(0.85, 1.15, 0.6), teal), 0, 6.75);
  put(g, mesh(new THREE.SphereGeometry(0.3, 16, 12), gold), 0, 7.4);
  put(g, sign(m, w * 0.62, 1.4, { fill: gradient('#fff3b0', '#ffc93c', '#e08f1a'), stroke: '#4a2c0c', z: 0.57 }), 0, 5.18);
  return g;
}

// ---------- Junkyard: two crane towers holding up a sheet-metal sign with light bulbs ----------
function scrapGantry(m, w) {
  const g = new THREE.Group();
  const yellow = T(0xf5b81f), steel = T(0x7f8994), rust = T(0xa5532f), rubber = T(0x2b2d33, { outlineColor: 0x000000 });
  const ye = [], st = [], rb = [], hw = w / 2;
  const bar = (list, a, b, r) => { const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1), d.clone().normalize()); list.push(new THREE.BoxGeometry(r, d.length(), r).applyQuaternion(q).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)); };
  for (const s of [-1, 1]) {
    const x = s * hw;
    for (const dx of [-0.42, 0.42]) for (const dz of [-0.42, 0.42]) bar(ye, V(x + dx, 0, dz), V(x + dx, 6.1, dz), 0.14);
    for (let y = 0.2; y < 5.6; y += 1.15) for (const dz of [-0.42, 0.42]) { bar(st, V(x - 0.42, y, dz), V(x + 0.42, y + 1.1, dz), 0.08); bar(st, V(x + 0.42, y, dz), V(x - 0.42, y + 1.1, dz), 0.08); }
    for (let i = 0; i < 3; i++) rb.push(at(new THREE.TorusGeometry(0.55, 0.22, 10, 22), x + R(-0.06, 0.06), 0.2 + i * 0.4, 0, Math.PI / 2)); // tires round the foot
    put(g, mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.25, 12), toon(0xff3b30, { emissive: 0xc01000 })), x, 6.35);
  }
  for (const y of [5.4, 6.1]) for (const dz of [-0.42, 0.42]) bar(ye, V(-hw - 0.5, y, dz), V(hw + 0.5, y, dz), 0.13);
  for (let x = -hw; x < hw; x += 0.9) bar(st, V(x, 5.4, 0.42), V(x + 0.9, 6.1, 0.42), 0.08);
  for (const x of [-w * 0.24, w * 0.24]) for (let y = 5.3; y > 4.9; y -= 0.16) st.push(at(new THREE.TorusGeometry(0.08, 0.028, 6, 10), x, y, 0, 0, Math.round(y * 10) % 2 ? Math.PI / 2 : 0)); // chains
  g.add(merged(ye, yellow), merged(st, steel), merged(rb, rubber));
  put(g, mesh(box(w * 0.66, 1.75, 0.22, 0.06), rust), 0, 4.0);
  put(g, sign(m, w * 0.64, 1.6, {
    draw: (c, W, H) => {
      c.fillStyle = '#4d565f'; c.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 26) { c.fillStyle = x % 52 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.10)'; c.fillRect(x, 0, 26, H); }
      for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(176,84,38,${R(0.15, 0.45)})`; c.beginPath(); c.ellipse(R(0, W), R(0, H), R(8, 46), R(6, 22), 0, 0, 7); c.fill(); }
      c.save(); c.lineWidth = 0; for (let x = -40; x < W + 40; x += 52) { c.fillStyle = (x / 52) % 2 ? '#1c1c20' : '#ffc21f'; for (const y of [0, H - 26]) { c.beginPath(); c.moveTo(x, y + 26); c.lineTo(x + 26, y); c.lineTo(x + 52, y); c.lineTo(x + 26, y + 26); c.fill(); } } c.restore();
    },
    fill: '#fff6d8', stroke: '#26201a', z: 0.13,
  }), 0, 4.0);
  const bulbs = [[], []]; // fairground bulbs round the edge
  for (let i = 0; i < 16; i++) for (const y of [3.06, 4.94]) bulbs[i % 2].push(at(new THREE.SphereGeometry(0.11, 8, 6), (i - 7.5) * w * 0.043, y, 0.14));
  g.add(merged(bulbs[0], toon(0xffe27a, { emissive: 0xffa800, outline: false })), merged(bulbs[1], toon(0xff7a5c, { emissive: 0xd83a10, outline: false })));
  return g;
}

// ---------- Volcano: a black rock arch with glowing lava cracks and stone monster faces ----------
function lavaArch(m, w) {
  const g = new THREE.Group();
  const rock = [T(0x3d3036, { outlineColor: 0x0c0608 }), T(0x54434a, { outlineColor: 0x0c0608 })], lava = toon(0xff7a1a, { emissive: 0xff4400, outline: false });
  const rk = [[], []], lv = [], hw = w / 2;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { // basalt columns
      const x = s * hw + (k - 1.5) * 0.46 + (i % 2) * 0.2, h = R(2.6, 5.2) - Math.abs(k - 1.5) * 0.7;
      rk[(i + k) % 2].push(at(new THREE.CylinderGeometry(0.3, 0.33, h, 6), x, h / 2 - 0.2, (i - 2) * 0.36));
    }
    lv.push(at(new THREE.SphereGeometry(1.5, 14, 8).scale(1, 0.08, 1), s * hw, 0.08));
    // a face with glowing eyes and mouth
    put(g, mesh(box(1.25, 1.7, 0.5, 0.15), rock[1]), s * hw, 2.3, 0.95);
    for (const e of [-1, 1]) lv.push(at(box(0.34, 0.2, 0.1, 0.03), s * hw + e * 0.3, 2.6, 1.22, 0, 0, e * 0.3));
    for (let k = 0; k < 4; k++) lv.push(at(new THREE.ConeGeometry(0.12, 0.34, 4), s * hw + (k - 1.5) * 0.24, 1.86, 1.22, k % 2 ? Math.PI : 0));
    put(g, mesh(new THREE.ConeGeometry(0.42, 1.2, 8), lava), s * hw, 5.5);
    put(g, mesh(new THREE.ConeGeometry(0.24, 0.8, 8), toon(0xffd23f, { emissive: 0xffa000, outline: false })), s * hw, 5.4, 0.3);
  }
  const n = 15;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = (t - 0.5) * w, y = 4.6 + Math.sin(Math.PI * t) * 1.1, s = R(0.75, 1.05);
    rk[i % 2].push(at(new THREE.DodecahedronGeometry(s, 0).scale(1, 0.95, 0.75), x, y, 0, R(0, 3), R(0, 3)));
    if (i % 2) lv.push(at(new THREE.ConeGeometry(0.1, R(0.4, 1.0), 6), x + R(-0.3, 0.3), y - 1.05, 0.2, Math.PI)); // dripping lava
  }
  g.add(merged(rk[0], rock[0]), merged(rk[1], rock[1]), merged(lv, lava));
  put(g, mesh(box(w * 0.58, 1.7, 1.3, 0.25), T(0x241a1e, { outlineColor: 0x000000 })), 0, 4.75);
  put(g, sign(m, w * 0.56, 1.55, {
    draw: (c, W, H) => { // molten veins
      for (let i = 0; i < 9; i++) { let x = R(0, W), y = R(0, H); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += R(-70, 70); y += R(-40, 40); c.lineTo(x, y); } c.strokeStyle = 'rgba(255,90,20,0.55)'; c.lineWidth = 4; c.stroke(); }
    },
    fill: gradient('#fff3a0', '#ffb52e', '#ff5a14'), glow: '#ff5a00', stroke: '#5a1500', z: 0.67,
  }), 0, 4.72);
  return g;
}

// ---------- Candy Land: giant candy canes, a frosting swag and a biscuit sign ----------
function candyArch(m, w) {
  const g = new THREE.Group();
  const hw = w / 2, COL = ['#ff4f7b', '#7a4dff', '#12c27e', '#2f9bff', '#ff9f1c'], main = COL[Math.floor(m / 50) % COL.length];
  const stripes = cached(main, () => makeTexture(64, 64, (c, W, H) => { // diagonal stripes, like the old arch but rounder and glossier
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = main;
    for (let k = -1; k < 2; k++) { c.beginPath(); c.moveTo(k * 64, H); c.lineTo(k * 64 + 32, H); c.lineTo(k * 64 + 96, 0); c.lineTo(k * 64 + 64, 0); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, 10, W, 9);
  }, 14, 3));
  const cane = toon(0xffffff, { map: stripes, outlineColor: 0x7a2048 });
  const cream = T(0xfff4fb, { outlineColor: 0xc98ab0 }), gum = ['#ff4f7b', '#45b3ff', '#ffd23f', '#22c38e', '#a070ff'].map(c => new THREE.Color(c).getHex());
  for (const s of [-1, 1]) { // a candy cane with its hook curling inward
    const pts = [V(s * hw, -0.3), V(s * hw, 2), V(s * hw, 4.2)];
    for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI * 1.15; pts.push(V(s * (hw - 1 + Math.cos(a)), 5.1 + Math.sin(a) * 1.05)); }
    put(g, mesh(tube(pts, 0.3, 60, 14), cane), 0, 0);
    put(g, mesh(new THREE.SphereGeometry(1.1, 16, 10).scale(1, 0.4, 1), cream), s * hw, 0.05); // blob of cream round the foot
    for (let i = 0; i < 5; i++) { const a = i * 1.26; put(g, mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, 7, 0, Math.PI / 2), T(gum[i], { emissive: new THREE.Color(gum[i]).multiplyScalar(0.2).getHex() })), s * hw + Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95); }
    // a bow
    const bow = T(0xff4fa3); for (const k of [-1, 1]) put(g, mesh(new THREE.SphereGeometry(0.34, 12, 8).scale(1.2, 0.75, 0.5), bow), s * hw + k * 0.36, 3.3, 0.32).rotation.z = k * 0.35;
    put(g, mesh(new THREE.SphereGeometry(0.17, 10, 8), T(0xffd23f)), s * hw, 3.3, 0.48);
  }
  // biscuit sign with icing and sprinkles
  const bw = w * 0.64;
  put(g, mesh(box(bw + 0.5, 2.0, 0.4, 0.28), T(0xd99a55)), 0, 4.75);
  put(g, mesh(box(bw + 0.1, 1.65, 0.5, 0.26), T(new THREE.Color(main).getHex(), { emissive: new THREE.Color(main).multiplyScalar(0.12).getHex() })), 0, 4.75);
  g.add(merged(Array.from({ length: 13 }, (_, i) => { const L = R(0.2, 0.55); return at(new THREE.CapsuleGeometry(0.22, L, 4, 10), (i - 6) * (bw + 0.1) / 13, 5.62 - L / 2, 0.06); }), cream)); // dripping icing
  put(g, sign(m, bw, 1.5, { fill: gradient('#ffffff', '#fff0c8'), stroke: '#5a1a48', z: 0.3, y: 0.6 }), 0, 4.62);
  const drops = [[], [], [], [], []]; // garland of candies between the canes
  for (let i = 0; i < 15; i++) { const x = (i - 7) * (w - 3) / 14; drops[i % 5].push(at(new THREE.SphereGeometry(0.2, 10, 8), x, 3.62 - Math.sin(Math.PI * (i / 14)) * 0.22, 0.12)); }
  drops.forEach((d, i) => g.add(merged(d, T(gum[i], { emissive: new THREE.Color(gum[i]).multiplyScalar(0.2).getHex() }))));
  put(g, mesh(new THREE.SphereGeometry(0.42, 16, 12), T(0xff3b5c, { emissive: 0x500010 })), 0, 6.15); // cherry on top
  put(g, mesh(new THREE.SphereGeometry(0.1, 8, 6), toon(0xffffff, { outline: false, emissive: 0xffffff })), 0.15, 6.32, 0.33);
  return g;
}

// ---------- The Moon: a space gate with neon rings and a hologram sign ----------
function spaceGate(m, w) {
  const g = new THREE.Group();
  const hull = T(0xe3e8f2, { outlineColor: 0x2a2f4e }), dark = T(0x3a4166, { outlineColor: 0x10142a }), cyan = toon(0x6ff3ff, { emissive: 0x18c8e8, outline: false }), pink = toon(0xff7ae0, { emissive: 0xe030b0, outline: false });
  const hu = [], dk = [], cy = [], pk = [], hw = w / 2;
  for (const s of [-1, 1]) {
    hu.push(at(new THREE.CylinderGeometry(0.42, 0.75, 1.1, 8), s * hw, 0.45), at(new THREE.CylinderGeometry(0.34, 0.42, 1.2, 8), s * hw, 2.2));
    dk.push(at(new THREE.CylinderGeometry(0.26, 0.26, 4.2, 8), s * hw, 2.2));
    for (const y of [1.2, 1.55, 2.95, 3.3]) cy.push(at(new THREE.TorusGeometry(0.42, 0.055, 8, 24), s * hw, y, 0, Math.PI / 2));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; dk.push(at(box(0.12, 0.9, 0.6, 0.04), s * hw + Math.cos(a) * 0.72, 0.4, Math.sin(a) * 0.72, 0, -a + Math.PI / 2)); }
    hu.push(at(new THREE.SphereGeometry(0.62, 18, 12), s * hw, 4.3));
    pk.push(at(new THREE.TorusGeometry(0.9, 0.06, 8, 32).scale(1, 1, 1), s * hw, 4.3, 0, 1.2, s * 0.4)); // planet ring
    dk.push(at(new THREE.CylinderGeometry(0.02, 0.03, 1.1, 6), s * hw, 5.4));
    pk.push(at(new THREE.SphereGeometry(0.11, 8, 6), s * hw, 6.0));
  }
  const curve = (y, r, list, z) => list.push(tube(Array.from({ length: 9 }, (_, i) => V((i / 8 - 0.5) * w, y + Math.sin(Math.PI * i / 8) * 1.5, z)), r, 50, 8));
  curve(4.35, 0.2, hu, 0); curve(4.35, 0.06, cy, 0.24); curve(4.35, 0.06, cy, -0.24); curve(4.75, 0.07, pk, 0);
  g.add(merged(hu, hull), merged(dk, dark), merged(cy, cyan), merged(pk, pink));
  // hologram: see-through, with scan lines
  put(g, sign(m, w * 0.62, 1.7, {
    draw: (c, W, H) => {
      c.fillStyle = 'rgba(40,140,255,0.32)'; c.beginPath(); c.roundRect(10, 10, W - 20, H - 20, 40); c.fill();
      c.strokeStyle = '#8ff6ff'; c.lineWidth = 7; c.stroke();
      c.fillStyle = 'rgba(160,250,255,0.16)'; for (let y = 16; y < H - 16; y += 14) c.fillRect(16, y, W - 32, 5);
      c.fillStyle = '#ff7ae0'; for (const x of [46, W - 46]) for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x, H * (0.3 + k * 0.2), 10, 0, 7); c.fill(); }
    },
    fill: '#eaffff', glow: '#3fe8ff', stroke: '#0b3a8a', z: 0.03,
  }), 0, 4.0);
  return g;
}

const BUILD = { snow: iceArch, dunes: templeGate, junk: scrapGantry, volcano: lavaArch, candy: candyArch, moon: spaceGate };
export function buildArch(worldId, meters, width) {
  return (BUILD[worldId] || iceArch)(meters, width);
}

// ---------- see-through when you get close ----------
// The top of an arch would block the view as you ride under it. So everything above the posts'
// lower part fades away: each mesh gets a "ghost" copy of its material for as long as that lasts.
const SOLID = 14 + 16, GONE = 14; // meters in front of the arch where the fading starts and ends
const LEFT = 0.12;                // how much you still see of the top
function ghostOf(material, fade, toArch) {
  const ghost = material.clone();
  ghost.transparent = true;
  ghost.userData = { ...ghost.userData, outlineParameters: { visible: false } }; // an outline would stay dark
  ghost.onBeforeCompile = (sh, renderer) => {
    material.onBeforeCompile(sh, renderer);
    sh.uniforms.uArchFade = fade;
    sh.uniforms.uToArch = toArch;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uToArch;\nvarying float vArchY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvArchY = (uToArch * modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uArchFade;\nvarying float vArchY;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= mix(1.0, uArchFade, smoothstep(2.2, 3.4, vArchY));');
  };
  ghost.customProgramCacheKey = () => `arch|${material.customProgramCacheKey()}`;
  return ghost;
}
/** Call every frame with the meters from the (last) rider to the arch. */
export function fadeArch(arch, distance) {
  const k = THREE.MathUtils.smoothstep(distance, GONE, SOLID);
  let F = arch.userData.ghosts;
  if (k >= 1 && !F) return;
  if (!F) {
    arch.updateWorldMatrix(true, true);
    F = arch.userData.ghosts = { fade: { value: 1 }, toArch: { value: arch.matrixWorld.clone().invert() }, meshes: [] };
    arch.traverse(o => { if (o.isMesh) F.meshes.push({ o, solid: o.material, ghost: ghostOf(o.material, F.fade, F.toArch) }); });
  }
  F.fade.value = THREE.MathUtils.lerp(LEFT, 1, k);
  for (const m of F.meshes) m.o.material = k < 1 ? m.ghost : m.solid;
}
/** Give every mesh its own material back and free the copies (before the arch is removed). */
export function disposeArchFade(arch) {
  for (const m of arch.userData.ghosts?.meshes ?? []) { m.o.material = m.solid; m.ghost.dispose(); }
  delete arch.userData.ghosts;
}
