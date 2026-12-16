// Cartoon look of all materials.
//
// Cartoon ("toon") materials: light falls on them in a few clear steps instead of a
// smooth gradient, and each one gets a matching dark outline. This is what gives
// mobile runner games their bright, clean cartoon look.
//
// Version 2 adds: a bright edge of sky light ("rim light"), leaves that sway in the wind, things that
// glow, and "baking": gluing all the plain parts of a model into one painted mesh (much cheaper to draw,
// which leaves room for a lot more detail).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { env } from './gfx/env.js';

// The "steps" of light: shadow side, middle, fully lit.
const gradientMap = (() => {
  const N = 256, steps = [105, 175, 230, 255], data = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const x = (i / N) * 4, k = Math.min(3, Math.floor(x + 0.14)), t = Math.min(1, Math.max(0, (x - k + 0.14) / 0.28));
    data[i] = k === 0 ? steps[0] : steps[k - 1] + (steps[k] - steps[k - 1]) * t * t * (3 - 2 * t); // soft edges, so they don't look jagged
  }
  const tex = new THREE.DataTexture(data, N, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

// How far a point of a tree moves in the wind: nothing at the foot, the most at the top.
// (the outline has to move along, so it uses the same formula)
export const SWAY_GLSL = `
  {
    vec3 foot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    #ifdef USE_INSTANCING
      foot += instanceMatrix[3].xyz;
    #endif
    float up = max(0.0, position.y);
    float bend = up * up * SWAY;
    transformed.x += (sin(uTime * 1.6 + foot.x * 0.35 + foot.z * 0.25) + 0.4 * sin(uTime * 3.7 + foot.x + up * 1.5)) * bend;
    transformed.z += (cos(uTime * 1.3 + foot.z * 0.3) * 0.7 + 0.3 * sin(uTime * 4.3 + foot.z + up)) * bend;
  }`;

/** Add the extra light effects to a toon material. sway: how much it moves in the wind. baked: see bake() */
function polish(m, { sway = 0, baked = false } = {}) {
  if (sway) m.defines = { ...m.defines, SWAY: sway.toFixed(4) };
  m.userData.sway = sway;
  m.userData.baked = baked;
  m.onBeforeCompile = sh => {
    for (const k of ['uTime', 'uGlow', 'uRimCol', 'uRimAmt', 'uSunDir']) sh.uniforms[k] = env.u[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uTime;
${baked ? 'attribute vec3 aGlow; varying vec3 vGlow;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
${baked ? 'vGlow = aGlow;' : ''}
${sway ? SWAY_GLSL : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uGlow, uRimAmt;
uniform vec3 uRimCol, uSunDir;
${baked ? 'varying vec3 vGlow;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${baked ? 'totalEmissiveRadiance = vGlow;' : ''}
totalEmissiveRadiance *= uGlow;`)
      .replace('#include <opaque_fragment>', `{
  // a soft edge of sky light, strongest on top and on the side of the sun
  vec3 toEye = normalize(vViewPosition);
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  float edge = 1.0 - saturate(dot(normal, toEye));
  float sunny = 0.5 + 0.5 * dot(wn, uSunDir);
  float rim = smoothstep(0.5, 0.95, edge) * (0.25 + 0.75 * sunny) * saturate(wn.y * 0.6 + 0.6);
  outgoingLight += uRimCol * rim * uRimAmt * (0.25 + diffuseColor.rgb * 0.75);
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `toon2|${sway}|${baked}`;
  return m;
}

const cache = new Map();

/**
 * Make (or reuse) a toon material.
 * @param {number} color  hex color, e.g. 0xff7eb6
 * @param {object} opts   side, opacity, outline (true/false), thickness, outlineColor, map (texture)
 */
export function toon(color, { side = THREE.FrontSide, opacity = 1, outline = true, thickness = 0.0035, outlineColor, emissive = 0x000000, map = null } = {}) {
  const key = [color, side, opacity, outline, thickness, outlineColor, emissive, map?.uuid].join('|');
  if (cache.has(key)) return cache.get(key);

  const m = new THREE.MeshToonMaterial({
    color, side, gradientMap, emissive, map,
    transparent: opacity < 1, opacity,
    depthWrite: opacity >= 1,
  });
  // The outline is a darker version of the material's own color (softer than pure black).
  const oc = new THREE.Color(outlineColor ?? color).multiplyScalar(outlineColor != null ? 1 : 0.28);
  m.userData.outlineParameters = {
    thickness,
    color: [oc.r, oc.g, oc.b],
    alpha: 1,
    visible: outline && opacity >= 1,
    keepAlive: true,
  };
  m.userData.bakeable = opacity >= 1 && !map && side === THREE.FrontSide;
  polish(m);
  cache.set(key, m);
  return m;
}

// ---------------------------------------------------------------------
//  Baking: one painted mesh instead of many loose ones
// ---------------------------------------------------------------------
const bakedMats = new Map();
/** The material for painted meshes: every point has its own color, glow and outline. */
export function bakedMaterial(sway = 0) {
  if (!bakedMats.has(sway)) {
    const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap });
    m.userData.outlineParameters = { visible: true, thickness: 0.0035, color: [0.08, 0.08, 0.12] };
    bakedMats.set(sway, polish(m, { sway, baked: true }));
  }
  return bakedMats.get(sway);
}

const tmpColor = new THREE.Color();
/**
 * Paint a shape: gives it the attributes that bakedMaterial needs.
 * @param color     hex, or a function (x, y, z, index) => THREE.Color
 * @param outline   [hex color, thickness], or null for no outline
 */
export function paint(geo, color, { glow = 0x000000, outline = null } = {}) {
  const n = geo.attributes.position.count, p = geo.attributes.position;
  const col = new Float32Array(n * 3), gl = new Float32Array(n * 3), line = new Float32Array(n * 4);
  const g = new THREE.Color(glow), o = outline ? new THREE.Color(outline[0]) : null;
  for (let i = 0; i < n; i++) {
    const c = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i), i) : tmpColor.set(color);
    col.set([c.r, c.g, c.b], i * 3);
    gl.set([g.r, g.g, g.b], i * 3);
    if (o) line.set([o.r, o.g, o.b, outline[1]], i * 4);
  }
  for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(gl, 3));
  geo.setAttribute('aLine', new THREE.BufferAttribute(line, 4));
  return geo;
}
/** Glue painted shapes together into one mesh */
export function paintedMesh(geos, sway = 0) {
  const m = new THREE.Mesh(mergeGeometries(geos), bakedMaterial(sway));
  m.castShadow = m.receiveShadow = true;
  return m;
}

function bakeGeometry(o, matrix) {
  const P = o.material.userData.outlineParameters, g = o.geometry.clone();
  if (matrix) g.applyMatrix4(matrix);
  const c = o.material.color, e = o.material.emissive;
  return paint(g, c.getHex(), {
    glow: e.getHex(),
    outline: P.visible ? [new THREE.Color().setRGB(...P.color).getHex(), P.thickness] : null,
  });
}
const canBake = o => o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.material.userData.bakeable && o.geometry.attributes.normal;

/**
 * Glue all plain parts of a model together. Parts that have a name (those move by themselves, like a
 * penguin's flippers) stay loose, but the things that belong to them are glued together as well.
 */
export function bake(model, sway = 0) {
  let moves = false, mirrored = false;
  model.updateMatrixWorld(true);
  model.traverse(o => {
    if (o.name) moves = true;
    if (o.isMesh && o.matrixWorld.determinant() < 0) mirrored = true;
  });
  if (mirrored) return model;
  if (moves) { // only glue the direct children of each part together
    const parents = [];
    model.traverse(o => parents.push(o));
    for (const p of parents) {
      const parts = p.children.filter(o => canBake(o) && !o.name && !o.children.length);
      if (parts.length < 2) continue;
      parts.forEach(o => o.updateMatrix());
      const m = paintedMesh(parts.map(o => bakeGeometry(o, o.matrix)), sway);
      m.castShadow = parts.some(o => o.castShadow);
      p.remove(...parts);
      p.add(m);
    }
    return model;
  }
  const out = new THREE.Group(), painted = [], loose = [];
  out.userData = { ...model.userData };
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), own = new THREE.Matrix4();
  model.traverse(o => {
    if (o.isMesh && canBake(o)) painted.push(bakeGeometry(o, own.multiplyMatrices(inv, o.matrixWorld)));
    else if (o.isMesh || o.isPoints || o.isSprite) loose.push(o);
  });
  for (const o of loose) {
    const c = o.clone(false);
    own.multiplyMatrices(inv, o.matrixWorld).decompose(c.position, c.quaternion, c.scale);
    out.add(c);
  }
  if (painted.length) out.add(paintedMesh(painted, sway));
  out.position.copy(model.position); out.rotation.copy(model.rotation); out.scale.copy(model.scale);
  return out;
}
