// 3D nameplate above a character's head.
//
// A fancy 3D nameplate that floats above a character's head and turns around:
// a thick plate in the rider's color inside a golden frame, a gold star on top,
// jewels on both ends, 3D lettering, a shine that sweeps across and orbiting sparkles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';

export const PLATE_FONT = '400 108px "Luckiest Guy", "Fredoka", sans-serif';
const PLATE_H = 0.24; // height of the plate in meters
const DEPTH = 0.075;  // thickness of the plate

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
}

function drawName(name, color) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = PLATE_FONT;
  const w = Math.max(320, Math.ceil(g.measureText(name).width) + 150);
  const h = 180;
  c.width = w; c.height = h;
  const r = 50;
  const shape = (inset = 4, rr = r) => { g.beginPath(); g.roundRect(inset, inset, w - inset * 2, h - inset * 2, rr); };

  // background: a rich gradient in the rider's color
  shape();
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, shade(color, 0.16));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shade(color, -0.18));
  g.fillStyle = grad;
  g.fill();
  g.save();
  shape();
  g.clip();
  // fine diagonal pinstripes
  g.strokeStyle = 'rgba(255,255,255,0.09)';
  g.lineWidth = 6;
  for (let x = -h; x < w + h; x += 22) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
  // glossy top half
  const gloss = g.createLinearGradient(0, 0, 0, h);
  gloss.addColorStop(0, 'rgba(255,255,255,0.5)');
  gloss.addColorStop(0.46, 'rgba(255,255,255,0.12)');
  gloss.addColorStop(0.47, 'rgba(255,255,255,0)');
  g.fillStyle = gloss;
  g.fillRect(0, 0, w, h);
  // soft dark vignette at the bottom
  const low = g.createLinearGradient(0, h * 0.6, 0, h);
  low.addColorStop(0, 'rgba(20,10,50,0)');
  low.addColorStop(1, 'rgba(20,10,50,0.3)');
  g.fillStyle = low;
  g.fillRect(0, 0, w, h);
  g.restore();
  // a thin golden line inside the edge, with a dark line around it
  shape(16, r - 12);
  g.lineWidth = 7; g.strokeStyle = 'rgba(27,18,56,0.55)'; g.stroke();
  shape(16, r - 12);
  g.lineWidth = 3.5; g.strokeStyle = '#ffe07a'; g.stroke();
  // the outer cartoon outline
  shape();
  g.lineWidth = 8; g.strokeStyle = '#1b1238'; g.stroke();

  // 3D lettering: a dark extruded block below, an outline, then a white-to-gold fill
  g.font = PLATE_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const x = w / 2, y = h / 2 + 12;
  g.fillStyle = shade(color, -0.32);
  g.lineWidth = 18;
  g.strokeStyle = '#1b1238';
  for (let d = 12; d > 0; d -= 2) { g.strokeText(name, x, y + d); g.fillText(name, x, y + d); }
  g.strokeText(name, x, y);
  const tg = g.createLinearGradient(0, y - 45, 0, y + 40);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.55, '#ffffff');
  tg.addColorStop(0.56, '#fff1b8');
  tg.addColorStop(1, '#ffd255');
  g.fillStyle = tg;
  g.fillText(name, x, y);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  // a mask with the plate's rounded shape, so the moving shine stays inside it
  const m = document.createElement('canvas');
  m.width = w; m.height = h;
  const mg = m.getContext('2d');
  mg.fillStyle = '#fff';
  mg.beginPath(); mg.roundRect(10, 10, w - 20, h - 20, r - 6); mg.fill();
  const mask = new THREE.CanvasTexture(m);
  return { tex, mask, aspect: w / h };
}

// A diagonal white streak; sliding the texture moves the streak across the plate
const shineTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.38, 'rgba(255,255,255,0)');
  grad.addColorStop(0.47, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.53, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.setTransform(1, 0, -0.5, 1, 16, 0); // slant it
  g.fillRect(-64, 0, 384, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();

function starShape(outer, inner) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 ? inner : outer;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  return s;
}

/**
 * @param {string} color  the rider's color, e.g. '#2f6bff'
 * @returns {{ group: THREE.Group, setName(name: string): void, update(t: number): void }}
 */
export function createNameplate(color) {
  const group = new THREE.Group();   // the caller moves this above the head
  const spin = new THREE.Group();    // this part turns around
  group.add(spin);
  const gold = toon(0xffc83d, { outlineColor: 0x6b4500, emissive: 0x4a3300, thickness: 0.004 });
  const goldDark = toon(0xd99a1c, { outlineColor: 0x5a3800, thickness: 0.004 });
  const body = toon(new THREE.Color(color).multiplyScalar(0.7).getHex(), { outlineColor: 0x1b1238, thickness: 0.004 });
  const gem = toon(color === '#ff4fa3' ? 0xff7ad0 : 0x6fd8ff, { emissive: color === '#ff4fa3' ? 0x8a1060 : 0x0a4a8a, outlineColor: 0x1b1238 });
  const gemShine = toon(0xffffff, { emissive: 0xffffff, outline: false });

  // Gold star on top, a bit thick so it looks 3D
  const starGeo = new THREE.ExtrudeGeometry(starShape(0.075, 0.034), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
  starGeo.center();
  const star = new THREE.Mesh(starGeo, gold);
  spin.add(star);

  // Little golden sparkles circling the plate
  const sparkles = [];
  const sparkMat = toon(0xfff1a8, { emissive: 0xc9a227, outline: false });
  const sparkGeo = new THREE.OctahedronGeometry(0.03);
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Mesh(sparkGeo, sparkMat);
    s.userData = { a: (i / 10) * Math.PI * 2, r: 0.42 + (i % 3) * 0.08, y: ((i % 4) - 1.5) * 0.08, speed: 1.2 + (i % 3) * 0.5 };
    group.add(s);
    sparkles.push(s);
  }

  let parts = [];
  let shines = [];
  function setName(name) {
    for (const p of parts) {
      spin.remove(p);
      p.geometry.dispose();
      if (p.material.userData.own) { p.material.map?.dispose(); p.material.alphaMap?.dispose(); p.material.dispose(); }
    }
    const { tex, mask, aspect } = drawName(name, color);
    const W = PLATE_H * aspect;
    // golden frame and the colored plate body (its sides show when it turns)
    const frame = new THREE.Mesh(new RoundedBoxGeometry(W + 0.06, PLATE_H + 0.06, DEPTH - 0.02, 3, 0.026), gold);
    const core = new THREE.Mesh(new RoundedBoxGeometry(W + 0.01, PLATE_H + 0.01, DEPTH, 3, 0.03), body);
    const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    faceMat.userData.outlineParameters = { visible: false };
    faceMat.userData.own = true;
    const zf = DEPTH / 2 + 0.002;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W, PLATE_H), faceMat);
    front.position.z = zf;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, PLATE_H), faceMat);
    back.position.z = -zf;
    back.rotation.y = Math.PI;
    // the sweeping shine, one per side
    const st = shineTex.clone();
    st.wrapS = THREE.ClampToEdgeWrapping;
    const shineMat = new THREE.MeshBasicMaterial({ map: st, alphaMap: mask, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    shineMat.userData.outlineParameters = { visible: false };
    shineMat.userData.own = true;
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(W, PLATE_H), shineMat);
    sf.position.z = zf + 0.002;
    const sb = sf.clone();
    sb.position.z = -zf - 0.002;
    sb.rotation.y = Math.PI;
    shines = [st];
    // jewels with golden rings on both ends
    const ends = [];
    for (const side of [-1, 1]) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.018, 8, 20), goldDark);
      collar.position.set(side * (W / 2 + 0.035), 0, 0);
      collar.rotation.y = Math.PI / 2;
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), gem);
      jewel.position.copy(collar.position);
      jewel.scale.set(0.8, 1.15, 0.8);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), gemShine);
      glint.position.set(collar.position.x - side * 0.01, 0.022, 0.03);
      ends.push(collar, jewel, glint);
    }
    star.position.set(0, PLATE_H / 2 + 0.07, 0);
    parts = [frame, core, front, back, sf, sb, ...ends];
    spin.add(...parts);
    // sparkles orbit a bit wider around longer names
    for (const s of sparkles) s.userData.rx = W / 2 + 0.16;
  }

  function update(t) {
    // turn around, but linger a moment facing forward and backward so the name is easy to read
    const turn = t * 0.75;
    spin.rotation.y = (Math.floor(turn) + smoothstep(turn % 1)) * Math.PI;
    spin.position.y = Math.sin(t * 2.3) * 0.025;
    spin.rotation.z = Math.sin(t * 1.7) * 0.035;
    star.rotation.y = t * 2.5;
    star.scale.setScalar(1 + Math.max(0, Math.sin(t * 4)) * 0.12);
    // the shine sweeps across every 2.5 seconds
    for (const st of shines) st.offset.x = 0.9 - ((t * 0.4) % 1) * 2.4;
    for (const s of sparkles) {
      const u = s.userData;
      const a = u.a + t * u.speed;
      s.position.set(Math.cos(a) * (u.rx ?? u.r), u.y + Math.sin(t * 3 + u.a) * 0.03, Math.sin(a) * 0.18);
      s.rotation.y = t * 4;
      s.scale.setScalar(0.5 + 0.6 * Math.abs(Math.sin(t * 3 + u.a * 2)));
    }
  }

  return { group, setName, update };
}

// eases from 0 to 1 with a slow start and slow end
function smoothstep(x) {
  const e = Math.min(1, Math.max(0, (x - 0.25) / 0.5));
  return e * e * (3 - 2 * e);
}
