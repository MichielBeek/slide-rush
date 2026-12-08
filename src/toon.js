// Cartoon ("toon") materials: light falls on them in a few clear steps instead of a
// smooth gradient, and each one gets a matching dark outline. This is what gives
// mobile runner games their bright, clean cartoon look.
import * as THREE from 'three';

// The "steps" of light: shadow side, middle, fully lit.
const gradientMap = (() => {
  const tex = new THREE.DataTexture(new Uint8Array([105, 175, 230, 255]), 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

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
  cache.set(key, m);
  return m;
}
