// Cracks in the track that you jump over.
//
// Cracks in the track that you have to jump over.
//
// How a crack is drawn (a little trick, because the track itself has no holes):
//  1. an invisible "lid" on the snow marks the opening on screen (in the stencil buffer),
//  2. the inside of a deep box is painted only inside that marked area, so it looks
//     like you are looking down into a hole,
//  3. riders are drawn after that, so you can see them fall in.
import * as THREE from 'three';
import { toon } from './toon.js';

// Colors of the walls, floor and edge per world
const STYLES = {
  snow:    { top: 0x4f86c0, bottom: 0x0b1f3d, floor: 0x061226, lip: 0xe2f4ff, rock: 0xbfdcf2 },
  dunes:   { top: 0xa86c34, bottom: 0x3a1f0e, floor: 0x24130a, lip: 0xf6dca8, rock: 0xc48a4c },
  junk:    { top: 0x7a6f62, bottom: 0x14100d, floor: 0x0c0a08, lip: 0xb3a692, rock: 0x6d655c },
  volcano: { top: 0x6e2412, bottom: 0xff5a14, floor: 0xffb02e, lip: 0xff8a3d, rock: 0x3a2b27, lava: true },
  candy:   { top: 0x9a5530, bottom: 0x2c1006, floor: 0xff5fae, lip: 0xffd6ec, rock: 0xff9fd0 },
  moon:    { top: 0x6c717d, bottom: 0x101219, floor: 0x07080c, lip: 0xe4e7ef, rock: 0x8d919c },
};

// Rock layers on the walls (light texture, tinted by the colors above)
let strataTex = null;
function strata() {
  if (strataTex) return strataTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 9; i++) {
    const y = 6 + i * 14 + Math.random() * 5;
    g.strokeStyle = `rgba(0,0,0,${0.12 + Math.random() * 0.16})`;
    g.lineWidth = 1.5 + Math.random() * 3;
    g.beginPath();
    for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + Math.sin(x * 0.09 + i) * 2.5 + Math.random() * 1.5);
    g.stroke();
  }
  for (let i = 0; i < 160; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.18)';
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  strataTex = new THREE.CanvasTexture(c);
  strataTex.colorSpace = THREE.SRGBColorSpace;
  strataTex.wrapS = strataTex.wrapT = THREE.RepeatWrapping;
  strataTex.repeat.set(5, 1.5);
  return strataTex;
}

const noOutline = m => { m.userData.outlineParameters = { visible: false }; m.userData.own = true; return m; };

/**
 * Build one crack.
 * @param spans   [{ x0, x1, tipL, tipR }] pieces of the crack (world x), tip = narrows to a point there
 * @param zc, g   center (z) and half the gap length
 * @param ref     stencil number for this crack (1..250)
 * @param ground  groundHeight(x, z)
 * @returns { group, spans (with jagged edge columns), near, far }
 */
export function buildCrack({ spans, zc, g, ref, ground, worldId, bridges = [] }) {
  const S = STYLES[worldId] || STYLES.snow;
  const group = new THREE.Group();
  const STEP = 0.3;
  let near = -Infinity, far = Infinity;

  const lidMat = noOutline(new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    stencilWrite: true, stencilRef: ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  }));
  const pitMat = noOutline(new THREE.MeshBasicMaterial({
    vertexColors: true, map: strata(), side: THREE.BackSide, depthFunc: THREE.AlwaysDepth, depthWrite: true, // (with depthTest off, WebGL would not write depth)
    stencilWrite: true, stencilRef: ref, stencilFunc: THREE.EqualStencilFunc,
    stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp,
  }));
  const rockMat = toon(S.rock);

  const outSpans = spans.map(sp => {
    const len = sp.x1 - sp.x0;
    const n = Math.max(2, Math.ceil(len / STEP));
    const ph1 = Math.random() * 9, ph2 = Math.random() * 9;
    const cols = [];
    for (let i = 0; i <= n; i++) {
      const x = sp.x0 + (i / n) * len;
      const dl = Math.max(0, x - sp.x0), dr = Math.max(0, sp.x1 - x); // (never a tiny negative number)
      // narrow to a point at a tip, like a real crack
      let w = 1;
      if (sp.tipL) w = Math.min(w, Math.pow(Math.min(1, dl / 1.8), 0.7));
      if (sp.tipR) w = Math.min(w, Math.pow(Math.min(1, dr / 1.8), 0.7));
      w = Math.max(w, 0.06);
      const j1 = Math.sin(x * 2.3 + ph1) * 0.13 + Math.sin(x * 5.1 + ph2) * 0.07 + (Math.random() - 0.5) * 0.12;
      const j2 = Math.sin(x * 2.1 + ph2) * 0.13 + Math.sin(x * 4.7 + ph1) * 0.07 + (Math.random() - 0.5) * 0.12;
      const zn = zc + g * w + j1 * w, zf = zc - g * w - j2 * w;
      cols.push({ x, zn, zf });
      near = Math.max(near, zn); far = Math.min(far, zf);
    }

    // 1. the lid: a strip between the two jagged edges, following the snow
    const lidPos = [], lidIdx = [];
    cols.forEach(({ x, zn, zf }, i) => {
      const zm = (zn + zf) / 2;
      for (const z of [zn, zm, zf]) lidPos.push(x, ground(x, z) + 0.06, z);
      if (i > 0) {
        const a = (i - 1) * 3, b = i * 3;
        lidIdx.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
      }
    });
    const lidGeo = new THREE.BufferGeometry();
    lidGeo.setAttribute('position', new THREE.Float32BufferAttribute(lidPos, 3));
    lidGeo.setIndex(lidIdx);
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.renderOrder = 10;
    group.add(lid);

    // 2. the deep box we look into
    let gMin = Infinity, gMax = -Infinity, zMin = Infinity, zMax = -Infinity;
    for (const c of cols) {
      for (const z of [c.zn, c.zf]) { const h = ground(c.x, z); gMin = Math.min(gMin, h); gMax = Math.max(gMax, h); }
      zMin = Math.min(zMin, c.zf); zMax = Math.max(zMax, c.zn);
    }
    const depth = 2.6;
    const top = gMax + 0.6, bottom = gMin - depth;
    const boxGeo = new THREE.BoxGeometry(len + 0.2, top - bottom, zMax - zMin + 0.2, Math.ceil(len / 0.6), 14, 2);
    const col = [], cTop = new THREE.Color(S.top), cBot = new THREE.Color(S.bottom), cFloor = new THREE.Color(S.floor), tmp = new THREE.Color();
    const p = boxGeo.attributes.position, nrm = boxGeo.attributes.normal;
    const bx = (sp.x0 + sp.x1) / 2, by = (top + bottom) / 2, bz = (zMin + zMax) / 2;
    for (let i = 0; i < p.count; i++) {
      // how far below the snow surface this point of the wall is: the color gets dark quickly
      const below = ground(bx + p.getX(i), bz + p.getZ(i)) - (by + p.getY(i));
      const k = Math.min(1, Math.max(0, below / (S.lava ? 0.8 : 0.9)));
      if (nrm.getY(i) > 0.5) tmp.copy(cFloor);             // the floor
      else tmp.lerpColors(cTop, cBot, Math.pow(k, S.lava ? 0.8 : 0.55));
      col.push(tmp.r, tmp.g, tmp.b);
    }
    boxGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const box = new THREE.Mesh(boxGeo, pitMat);
    box.position.set(bx, by, bz);
    box.renderOrder = 11;
    group.add(box);

    // 3. edges: a dark cartoon outline right at the hole, then a bright lip of snow
    //    (makes the opening easy to see from far away)
    const edgeStrip = (side, from, to, color) => {
      const pos = [], idx = [];
      const out = side === 'zn' ? 1 : -1;
      cols.forEach((c, i) => {
        const open = Math.min(1, (c.zn - c.zf) / 0.8);
        const z0 = c[side] + out * from * open, z1 = c[side] + out * to * open;
        pos.push(c.x, ground(c.x, z0) + 0.065, z0, c.x, ground(c.x, z1) + 0.065, z1);
        if (i > 0) { const a = (i - 1) * 2, b = i * 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      const m = new THREE.Mesh(geo, noOutline(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })));
      m.renderOrder = 12;
      group.add(m);
    };
    for (const side of ['zn', 'zf']) {
      edgeStrip(side, 0, 0.11, 0x1b2233);
      edgeStrip(side, 0.11, 0.26, S.lip);
    }

    // a few chunks of broken-off snow/rock next to the edges
    const chunks = Math.round(len / 2.2);
    for (let i = 0; i < chunks; i++) {
      const c = cols[Math.floor(Math.random() * cols.length)];
      const side = Math.random() < 0.5 ? 1 : -1;
      const z = (side > 0 ? c.zn : c.zf) + side * (0.25 + Math.random() * 0.6);
      const r = 0.07 + Math.random() * 0.1;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
      m.position.set(c.x + (Math.random() - 0.5) * 0.3, ground(c.x, z) + r * 0.4, z);
      m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      m.castShadow = true;
      m.renderOrder = 12;
      group.add(m);
    }
    return { ...sp, cols, step: len / n };
  });

  // wooden planks across the gap (the "bridge" variant)
  if (bridges.length) {
    const wood = toon(0xa8713f), rope = toon(0x6b4a2a);
    for (const b of bridges) {
      for (let i = 0; i < 4; i++) {
        const x = b.x - b.w / 2 + 0.25 + i * ((b.w - 0.5) / 3);
        const L = g * 2 + 1.2;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, L), wood);
        const yN = ground(x, zc + L / 2), yF = ground(x, zc - L / 2);
        plank.position.set(x, (yN + yF) / 2 + 0.07, zc);
        plank.rotation.x = Math.atan2(yN - yF, L);
        plank.castShadow = plank.receiveShadow = true;
        plank.renderOrder = 12;
        group.add(plank);
      }
      for (const s of [-1, 1]) { // little posts at the corners
        for (const dz of [g + 0.5, -g - 0.5]) {
          const x = b.x + s * (b.w / 2 + 0.05);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.6, 6), rope);
          post.position.set(x, ground(x, zc + dz) + 0.3, zc + dz);
          post.renderOrder = 12;
          group.add(post);
        }
      }
    }
  }

  // Lava glows a little brighter and dimmer
  if (S.lava) {
    group.userData.animate = t => { pitMat.color.setScalar(0.85 + Math.sin(t * 2.2) * 0.15); };
  }
  return { group, spans: outSpans, near, far };
}

// A striped warning flag at the side of the track before a crack
let flagParts = null;
export function buildWarningFlag() {
  if (!flagParts) {
    const c = document.createElement('canvas'); c.width = 16; c.height = 64;
    const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff3b30'; g.fillRect(0, i * 8, 16, 8); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.55, -0.18); tri.lineTo(0, -0.36); tri.closePath();
    flagParts = {
      pole: new THREE.CylinderGeometry(0.045, 0.05, 1.7, 8), poleMat: toon(0xffffff, { map: tex }),
      flag: new THREE.ShapeGeometry(tri), flagMat: toon(0xff6a00, { side: THREE.DoubleSide, emissive: 0x662200 }),
    };
  }
  const P = flagParts;
  const g = new THREE.Group();
  const pole = new THREE.Mesh(P.pole, P.poleMat); pole.position.y = 0.85; pole.castShadow = true; g.add(pole);
  const flag = new THREE.Mesh(P.flag, P.flagMat); flag.position.set(0.04, 1.68, 0); g.add(flag);
  g.userData.flag = flag;
  return g;
}
