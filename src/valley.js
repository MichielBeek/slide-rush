// The deep valley far below the mountain.
//
// The deep valley far below, seen beyond the end of the slope. This is what makes
// it look like you are high up on a steep mountain: you look DOWN on the land.
import * as THREE from 'three';
import { env } from './gfx/env.js';

const R = (a, b) => a + Math.random() * (b - a);

// base color, patches (fields/forests), river, dots (trees/houses)
const LOOK = {
  snow:    { base: '#a9c98a', patches: ['#8fb873', '#bcd79a', '#d9e7c4', '#7aa564'], trees: ['#2f6b4a', '#3d7d55'], river: '#5aa9e0', dots: ['#e8684a', '#fff3d6', '#c9543a'] },
  dunes:   { base: '#e0b06a', patches: ['#d19a52', '#ecc588', '#c98b46', '#f3d7a2'], trees: ['#5d8f4a', '#79a857'], river: '#3fb0b5', dots: ['#fff1d0', '#b96a3a'] },
  junk:    { base: '#9a8768', patches: ['#87755a', '#ad9a7a', '#766650', '#a3986a'], trees: ['#6f7a3e', '#5d6836'], river: '#6b7f86', dots: ['#d9533b', '#2f8fd6', '#f2b632', '#4a4a50'] },
  volcano: { base: '#4a343a', patches: ['#3c2a30', '#5a4046', '#33242a', '#644a4a'], trees: ['#241a1e'], river: '#ff6a1a', dots: ['#ffb02e', '#ff7a1a'] },
  candy:   { base: '#ffc4e2', patches: ['#ffb0d8', '#d9c4ff', '#bff3e0', '#fff0b8'], trees: ['#ff6fae', '#a070ff', '#45b3ff'], river: '#8a4a2a', dots: ['#ffffff', '#ff4f7b', '#ffd23f'] },
  moon:    { base: '#5a5d6e', patches: ['#4c4f60', '#6a6d7e', '#434656'], trees: ['#3a3d4c'], river: null, dots: ['#8ff3ff', '#c8ccdd'], craters: true },
};

function valleyTexture(id) {
  const L = LOOK[id] || LOOK.snow;
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  // everything is drawn nine times, so the picture repeats without a seam
  const tiled = draw => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(ox, oy); draw(); g.restore(); } };
  g.fillStyle = L.base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) { // fields
    const x = R(0, S), y = R(0, S), rx = R(25, 90), ry = R(20, 60), a = R(0, 3), col = L.patches[i % L.patches.length];
    tiled(() => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); });
  }
  if (L.craters) for (let i = 0; i < 45; i++) {
    const x = R(0, S), y = R(0, S), r = R(10, 55);
    tiled(() => { g.fillStyle = '#3e4150'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#8b8fa2'; g.lineWidth = r * 0.14; g.stroke(); });
  }
  if (L.river) for (let k = 0; k < 2; k++) { // winding rivers
    const x0 = S * (0.25 + k * 0.5), a1 = R(50, 100), p = R(0, 6);
    const path = () => { g.beginPath(); for (let y = -20; y <= S + 20; y += 12) g.lineTo(x0 + Math.sin(y / S * Math.PI * 2 + p) * a1 + Math.sin(y / S * Math.PI * 6) * 26, y); };
    tiled(() => {
      g.lineJoin = 'round';
      path(); g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 30; g.stroke();
      path(); g.strokeStyle = L.river; g.lineWidth = 20; g.stroke();
      path(); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 4; g.stroke();
    });
  }
  for (let i = 0; i < 60; i++) { // woods: clumps of little dots
    const x = R(0, S), y = R(0, S), n = 8 + Math.floor(R(0, 18)), col = L.trees[i % L.trees.length];
    for (let j = 0; j < n; j++) { const px = x + R(-38, 38), py = y + R(-28, 28), r = R(3, 8); tiled(() => { g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); }); }
  }
  for (let i = 0; i < 26; i++) { // villages
    const x = R(40, S - 40), y = R(40, S - 40);
    for (let j = 0; j < 7; j++) { g.fillStyle = L.dots[Math.floor(R(0, L.dots.length))]; g.fillRect(x + R(-22, 22), y + R(-18, 18), R(4, 9), R(4, 9)); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function buildValley(world) {
  const tex = valleyTexture(world.id);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { map: { value: tex }, haze: { value: new THREE.Color(world.fog) }, move: { value: new THREE.Vector2() }, uAmb: env.u.uAmb },
    vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // close by it melts into the mist at the end of the slope; far away it fades into the sky
    fragmentShader: `uniform sampler2D map; uniform vec3 haze, uAmb; uniform vec2 move; varying vec2 vP;
      void main() {
        float r = length(vP);
        vec3 col = texture2D(map, (vP + move) / 420.0).rgb * uAmb;
        float h = max(smoothstep(250.0, 170.0, r) * 0.9, smoothstep(300.0, 800.0, r) * 0.85);
        gl_FragColor = vec4(mix(col, haze, 0.1 + 0.9 * h), smoothstep(860.0, 560.0, r));
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.outlineParameters = { visible: false };
  const m = new THREE.Mesh(new THREE.CircleGeometry(880, 48), mat);
  m.rotation.x = -Math.PI / 2;
  m.frustumCulled = false;
  m.userData.scroll = (x, z) => mat.uniforms.move.value.set(x, -z);
  m.userData.haze = mat.uniforms.haze.value; // the color of the mist (changes with the time of day)
  m.userData.dispose = () => { tex.dispose(); mat.dispose(); m.geometry.dispose(); };
  return m;
}
