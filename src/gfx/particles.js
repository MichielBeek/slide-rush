// Powder snow, sparks, stars and confetti.
//
// Particles: puffs of powder snow, chunks, sparks, stars, confetti and streaks of wind.
// They are all drawn in one go, as little pictures that always face you.
import * as THREE from 'three';
import { env } from './env.js';

// The pictures: one sheet of 4 x 2
export const PIC = { puff: 0, dot: 1, chunk: 2, star: 3, ring: 4, streak: 5, confetti: 6, flake: 7 };
let sheet = null;
function pictures() {
  if (sheet) return sheet;
  const S = 128, c = document.createElement('canvas');
  c.width = S * 4; c.height = S * 2;
  const g = c.getContext('2d');
  // red = light or shadow side; alpha = the shape
  const cell = (n, draw) => { g.save(); g.translate((n % 4) * S + S / 2, Math.floor(n / 4) * S + S / 2); g.beginPath(); g.rect(-S / 2 + 1, -S / 2 + 1, S - 2, S - 2); g.clip(); draw(); g.restore(); };
  const ball = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  cell(0, () => { // a cartoon puff: shadow below, light on top
    const blobs = [[-20, 8, 26], [20, 10, 25], [0, -12, 30], [-2, 18, 26], [26, -10, 18], [-27, -10, 18]];
    blobs.forEach(([x, y, r]) => ball(x, y, r, 'rgb(90,90,90)'));
    blobs.forEach(([x, y, r]) => ball(x - 3, y - 6, r * 0.84, 'rgb(190,190,190)'));
    blobs.forEach(([x, y, r]) => ball(x - 6, y - 10, r * 0.6, 'rgb(255,255,255)'));
  });
  cell(1, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 60); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-64, -64, 128, 128); });
  cell(2, () => { // a chunk of snow or ice with facets
    const P = [[-38, 6], [-18, -36], [24, -34], [42, 4], [18, 38], [-22, 34]];
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.fill(); };
    poly(P, 'rgb(150,150,150)'); poly([P[0], P[1], P[2], [0, -4]], 'rgb(255,255,255)'); poly([P[2], P[3], [0, -4]], 'rgb(215,215,215)'); poly([P[3], P[4], [0, -4]], 'rgb(110,110,110)');
  });
  cell(3, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 58, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); ball(0, 0, 14, '#fff'); });
  cell(4, () => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 52, 0, 7); g.stroke(); g.lineWidth = 22; g.globalAlpha = 0.25; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.stroke(); });
  cell(5, () => { const gr = g.createLinearGradient(0, -62, 0, 62); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 14, 62, 0, 0, 7); g.fill(); });
  cell(6, () => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-26, -40, 52, 80, 8); g.fill(); g.fillStyle = 'rgb(190,190,190)'; g.beginPath(); g.roundRect(-26, 0, 52, 40, 8); g.fill(); });
  cell(7, () => { g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 8; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 50); g.moveTo(0, 30); g.lineTo(13, 44); g.moveTo(0, 30); g.lineTo(-13, 44); g.stroke(); } });
  sheet = new THREE.CanvasTexture(c);
  sheet.colorSpace = THREE.NoColorSpace;
  sheet.generateMipmaps = true;
  return sheet;
}

const QUAD = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const FRAG = `
  uniform sampler2D uPics; uniform vec3 uAmb, uShade;
  varying vec2 vUv; varying vec4 vCol; varying float vAdd;
  void main() {
    vec4 t = texture2D(uPics, vUv);
    vec3 c = mix(vCol.rgb * mix(uShade, vec3(1.0), t.r), vCol.rgb, min(1.0, vAdd));
    c *= mix(uAmb, vec3(1.0 + vAdd), min(1.0, vAdd));
    float a = t.a * vCol.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(c * a, a * (1.0 - min(1.0, vAdd)));
    #include <colorspace_fragment>
  }`;
const BLEND = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };

/** A pool of particles that live inside `parent`. shade: color of the shadow side of puffs */
export function createParticles(parent, max = 1600, shade = 0x8fabe6) {
  const geo = QUAD();
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const aDat = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); // size, turn, picture, glow
  const aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const aVel = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage); // only for streaks
  geo.setAttribute('aPos', aPos); geo.setAttribute('aDat', aDat); geo.setAttribute('aCol', aCol); geo.setAttribute('aVel', aVel);
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    ...BLEND,
    uniforms: { uPics: { value: pictures() }, uAmb: env.u.uAmb, uShade: { value: new THREE.Color(shade) } },
    vertexShader: `
      attribute vec3 aPos, aVel; attribute vec4 aDat, aCol;
      varying vec2 vUv; varying vec4 vCol; varying float vAdd;
      void main() {
        vCol = aCol; vAdd = aDat.w;
        vec2 cell = vec2(mod(aDat.z, 4.0), floor(aDat.z / 4.0));
        vUv = (cell + vec2(position.x + 0.5, 0.5 - position.y)) / vec2(4.0, 2.0);
        vUv.y = 1.0 - vUv.y;
        vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
        vec3 v = (modelViewMatrix * vec4(aVel, 0.0)).xyz;
        float L = length(v.xy);
        vec2 o;
        if (L > 0.001) { vec2 d = v.xy / L; o = d * position.y * (aDat.x + L) + vec2(-d.y, d.x) * position.x * aDat.x; }
        else { float s = sin(aDat.y), c = cos(aDat.y); o = mat2(c, s, -s, c) * position.xy * aDat.x; }
        mv.xy += o;
        vCol.a *= smoothstep(0.4, 1.4, -mv.z); // fades when it's right in your face
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: FRAG,
  });
  mat.userData.outlineParameters = { visible: false };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 30;
  mesh.layers.set(1); // drawn last of all, over the outlines
  parent.add(mesh);

  const live = [], col = new THREE.Color();
  return {
    mesh,
    /**
     * Add one. Positions are in the space of `parent`.
     * grow: end size compared to the start; drag: how fast it slows down; add: 0 = solid, 1 = glowing, 3 = very bright
     */
    add({ pic = PIC.puff, x, y, z, vx = 0, vy = 0, vz = 0, size = 0.3, grow = 1, life = 0.8, color = 0xffffff, alpha = 1, gravity = 0, drag = 0, turn = Math.random() * 6.28, spin = 0, add = 0, fadeIn = 0.06, floor = null, stretch = 0, flicker = 0 }) {
      if (live.length >= max) live.shift();
      col.set(color);
      live.push({ pic, x, y, z, vx, vy, vz, size, grow, life, max: life, r: col.r, g: col.g, b: col.b, alpha, gravity, drag, turn, spin, add, fadeIn, floor, stretch, flicker });
    },
    get count() { return live.length; },
    update(dt) {
      let n = 0;
      for (let i = 0; i < live.length; i++) {
        const p = live[i];
        p.life -= dt;
        if (p.life <= 0) continue;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.gravity * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.turn += p.spin * dt;
        if (p.floor && p.vy < 0) { const f = p.floor(p.x, p.z); if (p.y < f) { p.y = f; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.4; } }
        live[n] = p;
        const age = 1 - p.life / p.max;
        const size = p.size * (1 + (p.grow - 1) * (1 - (1 - age) * (1 - age)));
        let a = p.alpha * Math.min(1, (p.max - p.life) / p.fadeIn) * Math.min(1, p.life / p.max * 2.2);
        if (p.flicker) a *= 0.5 + 0.5 * Math.sin(p.life * p.flicker + i);
        aPos.array.set([p.x, p.y, p.z], n * 3);
        aDat.array.set([size, p.turn, p.pic, p.add], n * 4);
        aCol.array.set([p.r, p.g, p.b, a], n * 4);
        aVel.array.set(p.stretch ? [p.vx * p.stretch, p.vy * p.stretch, p.vz * p.stretch] : [0, 0, 0], n * 3);
        n++;
      }
      live.length = n;
      geo.instanceCount = n;
      for (const at of [aPos, aDat, aCol, aVel]) at.needsUpdate = true;
    },
    dispose() { parent.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}

/**
 * Weather all around the camera: snowflakes (or embers, dust...). Calculated by the graphics card, so there can be thousands.
 * The faster you go, the more the flakes turn into streaks.
 */
export function createWeather(scene, { count = 2000, color = 0xffffff, size = 0.1, fall = 1.2, drift = 0.4, opacity = 0.9, add = 0, flakes = false, box = [46, 24, 56] } = {}) {
  const geo = QUAD(), rnd = new Float32Array(count * 4);
  for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
  geo.instanceCount = count;
  const u = {
    uPics: { value: pictures() }, uAmb: env.u.uAmb, uShade: { value: new THREE.Color(0xffffff) }, uTime: { value: 0 },
    uBox: { value: new THREE.Vector3(...box) }, uMid: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() }, uCamVel: { value: new THREE.Vector3() },
    uCol: { value: new THREE.Color(color) }, uSize: { value: size }, uFall: { value: fall }, uAlpha: { value: opacity }, uAdd: { value: add }, uFlakes: { value: flakes ? 1 : 0 },
  };
  const mat = new THREE.ShaderMaterial({
    ...BLEND, uniforms: u,
    vertexShader: `
      attribute vec4 aRnd;
      uniform vec3 uBox, uMid, uWind, uCamVel, uCol; uniform float uTime, uSize, uFall, uAlpha, uAdd, uFlakes;
      varying vec2 vUv; varying vec4 vCol; varying float vAdd;
      void main() {
        vec3 p = aRnd.xyz * uBox;
        p += uWind;
        p.y -= uTime * uFall * (0.7 + aRnd.w * 0.8);
        p.x += sin(uTime * (0.5 + aRnd.w) + aRnd.x * 40.0) * 0.5;
        p = mod(p - uMid + uBox * 0.5, uBox) - uBox * 0.5; // always somewhere around you
        float edge = smoothstep(0.5, 0.36, max(abs(p.x / uBox.x), max(abs(p.y / uBox.y), abs(p.z / uBox.z))));
        vec4 mv = viewMatrix * vec4(p + uMid, 1.0);
        float big = uSize * (0.55 + pow(aRnd.w, 4.0) * 1.9);
        float pic = uFlakes > 0.5 && big > uSize * 1.5 && -mv.z < 14.0 ? 7.0 : 1.0; // the big ones close by are real little stars
        vec2 cell = vec2(mod(pic, 4.0), floor(pic / 4.0));
        vUv = (cell + vec2(position.x + 0.5, 0.5 - position.y)) / vec2(4.0, 2.0);
        vUv.y = 1.0 - vUv.y;
        vec3 v = (viewMatrix * vec4(-uCamVel * 0.016 - vec3(0.0, uFall * 0.02, 0.0), 0.0)).xyz;
        float L = length(v.xy), turn = uTime * (aRnd.w - 0.5) * 3.0 + aRnd.x * 6.28;
        vec2 o;
        if (L > big * 0.5) { vec2 d = v.xy / L; o = d * position.y * (big + L * 0.7) + vec2(-d.y, d.x) * position.x * big * 0.8; }
        else { float s = sin(turn), c = cos(turn); o = mat2(c, s, -s, c) * position.xy * big; }
        mv.xy += o;
        vCol = vec4(uCol, uAlpha * edge * smoothstep(0.3, 1.6, -mv.z) * (0.5 + 0.5 * aRnd.y));
        vAdd = uAdd;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: FRAG,
  });
  mat.userData.outlineParameters = { visible: false };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 31;
  mesh.layers.set(1);
  scene.add(mesh);
  const last = new THREE.Vector3(), vel = new THREE.Vector3();
  let first = true;
  return {
    mesh,
    update(dt, camera, time) {
      u.uTime.value = time;
      u.uMid.value.copy(camera.position).addScaledVector(camera.getWorldDirection(vel), 18);
      u.uWind.value.set(drift > 2 ? time * drift : Math.sin(time * 0.35) * drift * 2, 0, 0);
      if (first || dt <= 0) first = false;
      else { vel.copy(camera.position).sub(last).divideScalar(dt); if (vel.length() < 80) u.uCamVel.value.lerp(vel, Math.min(1, dt * 6)); }
      last.copy(camera.position);
    },
    set count(n) { geo.instanceCount = Math.min(count, n); },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
