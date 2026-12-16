// Dark cartoon outlines around everything.
//
// Draws a dark outline around everything, like a cartoon drawing: each thing is drawn a second time,
// slightly fatter and inside out, so only a thin dark edge sticks out around it.
// (Our own version: it can do painted meshes, swaying trees and forests, and lines get thinner far away.)
import * as THREE from 'three';
import { env } from './env.js';
import { SWAY_GLSL } from '../toon.js';

const nothing = new THREE.MeshBasicMaterial({ visible: false });

function makeMaterial(of) {
  const P = of.userData.outlineParameters, baked = !!of.userData.baked, sway = of.userData.sway || 0;
  const defines = {};
  if (baked) defines.BAKED = '';
  if (sway) defines.SWAY = sway.toFixed(4);
  return new THREE.ShaderMaterial({
    defines, fog: of.fog !== false, side: THREE.BackSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uThick: { value: P?.thickness ?? 0.0035 },
      uColor: { value: new THREE.Color().fromArray(P?.color ?? [0.08, 0.08, 0.12]) },
      uTime: env.u.uTime,
    },
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      uniform float uThick, uTime;
      uniform vec3 uColor;
      varying vec3 vLine;
      #ifdef BAKED
        attribute vec4 aLine;
      #endif
      void main() {
        vec3 transformed = position, n = normal;
        float thick = uThick;
        vLine = uColor;
        #ifdef BAKED
          thick = aLine.w; vLine = aLine.rgb;
        #endif
        #ifdef SWAY
          ${SWAY_GLSL}
        #endif
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          n = mat3(instanceMatrix) * n;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        float far = -mvPosition.z;
        // always about the same number of pixels, but finer in the distance
        float w = thick * mix(1.0, 0.4, smoothstep(22.0, 110.0, far)) * far / projectionMatrix[1][1];
        mvPosition.xyz += normalize(normalMatrix * n) * w;
        gl_Position = thick > 0.0 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      varying vec3 vLine;
      void main() {
        gl_FragColor = vec4(vLine, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
const made = new WeakMap();
function outlineOf(mat) {
  let m = made.get(mat);
  if (!m) {
    const P = mat.userData.outlineParameters;
    const hidden = P?.visible === false || mat.visible === false || mat.depthTest === false || mat.wireframe;
    m = hidden ? nothing : makeMaterial(mat);
    made.set(mat, m);
  }
  return m;
}

export function createOutline(renderer) {
  const swapped = [], before = [], hidden = [];
  return {
    render(scene, camera) {
      // Smoothing the edges of the picture is slow, and only needed once: after the last of the three passes
      const rt = renderer.getRenderTarget(), samples = rt?.samples;
      if (rt) rt.resolveDepthBuffer = false;
      renderer.render(scene, camera);
      if (rt) rt.samples = 0;

      swapped.length = before.length = hidden.length = 0;
      scene.traverseVisible(o => {
        if (o.isMesh) {
          if (Array.isArray(o.material)) return;
          swapped.push(o); before.push(o.material);
          o.material = o.geometry.attributes.normal ? outlineOf(o.material) : nothing;
        } else if (o.isPoints || o.isSprite || o.isLine) { swapped.push(o); before.push(o.material); o.material = nothing; }
      });
      const clear = renderer.autoClear, bg = scene.background, sh = renderer.shadowMap.enabled, auto = scene.matrixWorldAutoUpdate;
      renderer.autoClear = false; renderer.shadowMap.enabled = false; scene.background = null; scene.matrixWorldAutoUpdate = false;
      renderer.render(scene, camera);
      if (rt) { rt.samples = samples; rt.resolveDepthBuffer = true; }
      // particles and snowflakes come last, so no outlines shine through them
      const seen = camera.layers.mask;
      camera.layers.set(1);
      for (let i = 0; i < swapped.length; i++) swapped[i].material = before[i];
      renderer.render(scene, camera);
      camera.layers.mask = seen;
      renderer.autoClear = clear; renderer.shadowMap.enabled = sh; scene.background = bg; scene.matrixWorldAutoUpdate = auto;
    },
  };
}
