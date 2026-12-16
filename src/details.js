// Small things beside the track, like pebbles and twigs.
//
// Little things scattered beside the track (pebbles, twigs, gumdrops, bolts...).
// Each cluster is ONE mesh (all its pieces merged, colored per vertex), and a ride
// only builds a handful of clusters per world and reuses them, so this stays cheap.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from './toon.js';

const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

// Basic shapes, each sitting on the ground (y = 0 at the bottom)
const SHAPES = {
  pebble: () => new THREE.DodecahedronGeometry(1, 0).scale(1, 0.55, 0.85).translate(0, 0.3, 0),
  lump: () => new THREE.SphereGeometry(1, 8, 6).scale(1, 0.45, 0.8).translate(0, 0.12, 0),
  twig: () => new THREE.CylinderGeometry(0.12, 0.16, 6, 5).rotateZ(Math.PI / 2).translate(0, 0.1, 0),
  cone: () => new THREE.ConeGeometry(1, 2, 6).translate(0, 1, 0),
  blade: () => new THREE.ConeGeometry(0.18, 2.4, 4).translate(0, 1.2, 0),
  drop: () => new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  can: () => new THREE.CylinderGeometry(0.5, 0.5, 1.3, 8).rotateZ(Math.PI / 2).translate(0, 0.5, 0),
  crystal: () => new THREE.ConeGeometry(0.5, 2.6, 5).translate(0, 1.2, 0),
};
const geoCache = {};
const shape = k => (geoCache[k] ??= SHAPES[k]());

// What each world scatters: [shape, size range, colors, how often]
const SETS = {
  snow: [
    ['lump', [0.12, 0.3], ['#ffffff', '#eef5ff'], 4],
    ['pebble', [0.06, 0.14], ['#8b93a3', '#a7aebb', '#6f7686'], 3],
    ['twig', [0.08, 0.12], ['#6b4a33', '#7d5a3e'], 2],
    ['cone', [0.04, 0.06], ['#7a5232', '#8e6440'], 1],              // pinecones
  ],
  dunes: [
    ['pebble', [0.06, 0.16], ['#c08a55', '#a87444', '#d8ac78'], 4],
    ['blade', [0.1, 0.16], ['#b9b25a', '#a39a48', '#c9c27a'], 3],   // dry grass
    ['lump', [0.15, 0.3], ['#e8c48a', '#f0d29e'], 2],
  ],
  junk: [
    ['pebble', [0.06, 0.15], ['#857563', '#9c8b77', '#6e6152'], 4],
    ['can', [0.08, 0.12], ['#c0392b', '#2f80ed', '#b8b8c0', '#27ae60'], 2],
    ['blade', [0.1, 0.15], ['#7d8a3a', '#96a04a'], 2],
    ['twig', [0.06, 0.1], ['#5a4a3a'], 1],
  ],
  volcano: [
    ['pebble', [0.08, 0.2], ['#3a2f34', '#4c4045', '#2c2428'], 5],
    ['pebble', [0.05, 0.1], ['#ff7a1a', '#ffb02e', '#ff5a14'], 2],  // glowing embers
    ['crystal', [0.06, 0.1], ['#ff8a3d', '#ffb347'], 1],
  ],
  candy: [
    ['drop', [0.1, 0.18], ['#ff4f7b', '#45b3ff', '#22c38e', '#ffb020', '#a070ff'], 4], // gumdrops
    ['can', [0.05, 0.07], ['#ff4f7b', '#45b3ff', '#ffd23f', '#ffffff'], 3],          // big sprinkles
    ['lump', [0.12, 0.25], ['#ffffff', '#ffe6f2'], 2],                                // whipped cream
  ],
  moon: [
    ['pebble', [0.06, 0.2], ['#8d909c', '#a7aab6', '#6f7280'], 5],
    ['crystal', [0.05, 0.09], ['#8ff3ff', '#bdf7ff'], 1],
  ],
};

function cluster(set) {
  const parts = [];
  const n = 5 + Math.floor(Math.random() * 6);
  const weighted = set.flatMap(e => Array(e[3]).fill(e));
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [k, [a, b], colors] = pick(weighted);
    const g = shape(k).clone();
    const sc = R(a, b);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(R(-1.6, 1.6), 0, R(-1.6, 1.6)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(k === 'pebble' ? R(-0.3, 0.3) : 0, R(0, Math.PI * 2), k === 'blade' ? R(-0.4, 0.4) : 0)),
      new THREE.Vector3(sc, sc * (k === 'blade' ? R(0.8, 1.3) : 1), sc),
    );
    g.applyMatrix4(m);
    col.set(pick(colors));
    const c = new Float32Array(g.attributes.position.count * 3);
    for (let v = 0; v < c.length; v += 3) { c[v] = col.r; c[v + 1] = col.g; c[v + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(name)) g.deleteAttribute(name);
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  return mergeGeometries(parts);
}

let material = null;
/** A few ready-made clusters for this world; call .make() for a new mesh (shares geometry). */
export function detailKit(worldId) {
  const set = SETS[worldId] || SETS.snow;
  if (!material) {
    material = toon(0xffffff, { outline: false }).clone();
    material.vertexColors = true;
    material.userData.outlineParameters = { visible: false };
  }
  const geos = Array.from({ length: 8 }, () => cluster(set));
  return {
    make() {
      const m = new THREE.Mesh(pick(geos), material);
      m.rotation.y = Math.random() * Math.PI * 2;
      m.receiveShadow = true;
      return m;
    },
  };
}
