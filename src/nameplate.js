// A shiny 3D nameplate that floats above a character's head and spins around.
// The name is drawn on a canvas and used as a picture (texture) on both sides of the plate.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from './toon.js';

export const PLATE_FONT = '400 108px "Luckiest Guy", "Fredoka", sans-serif';
const PLATE_H = 0.24; // height of the plate in meters

function lighten(hex, amt) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
}

function drawName(name, color) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = PLATE_FONT;
  const w = Math.max(300, Math.ceil(g.measureText(name).width) + 130);
  const h = 170;
  c.width = w; c.height = h;
  const r = 46;
  const shape = () => { g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, r); };

  // background: a bright gradient in the rider's color
  // thick cartoon outline around the plate
  shape();
  g.lineWidth = 8;
  g.strokeStyle = '#1b1238';
  g.stroke();
  shape();
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, lighten(color, 0.14));
  grad.addColorStop(1, lighten(color, -0.12));
  g.fillStyle = grad;
  g.fill();
  // glossy shine over the top half
  g.save();
  shape();
  g.clip();
  const gloss = g.createLinearGradient(0, 0, 0, h);
  gloss.addColorStop(0, 'rgba(255,255,255,0.45)');
  gloss.addColorStop(0.48, 'rgba(255,255,255,0.12)');
  gloss.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.fillStyle = gloss;
  g.fillRect(0, 0, w, h);
  // a diagonal light streak
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.moveTo(w * 0.62, 0); g.lineTo(w * 0.74, 0); g.lineTo(w * 0.58, h); g.lineTo(w * 0.46, h);
  g.fill();
  g.restore();

  // the name, white with a soft dark edge
  g.font = PLATE_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 20;
  g.strokeStyle = '#1b1238';
  g.strokeText(name, w / 2, h / 2 + 16);
  g.strokeText(name, w / 2, h / 2 + 10);
  g.fillStyle = '#ffffff';
  g.fillText(name, w / 2, h / 2 + 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, aspect: w / h };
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

  // Little golden sparkles circling the plate
  const sparkles = [];
  const sparkMat = toon(0xfff1a8, { emissive: 0xc9a227, outline: false });
  const sparkGeo = new THREE.OctahedronGeometry(0.03);
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(sparkGeo, sparkMat);
    s.userData = { a: (i / 8) * Math.PI * 2, r: 0.42 + (i % 3) * 0.08, y: ((i % 4) - 1.5) * 0.07, speed: 1.4 + (i % 3) * 0.5 };
    group.add(s);
    sparkles.push(s);
  }

  let parts = [];
  function setName(name) {
    for (const p of parts) {
      spin.remove(p);
      p.geometry.dispose();
      if (p.material.userData.own) { p.material.map.dispose(); p.material.dispose(); }
    }
    const { tex, aspect } = drawName(name, color);
    const W = PLATE_H * aspect;
    const frame = new THREE.Mesh(new RoundedBoxGeometry(W + 0.05, PLATE_H + 0.05, 0.05, 3, 0.022), gold);
    const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    faceMat.userData.outlineParameters = { visible: false };
    faceMat.userData.own = true;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W, PLATE_H), faceMat);
    front.position.z = 0.0265;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, PLATE_H), faceMat);
    back.position.z = -0.0265;
    back.rotation.y = Math.PI;
    parts = [frame, front, back];
    spin.add(...parts);
    // sparkles orbit a bit wider around longer names
    for (const s of sparkles) s.userData.rx = W / 2 + 0.12;
  }

  function update(t) {
    spin.rotation.y = t * 1.5;
    spin.position.y = Math.sin(t * 2.3) * 0.025;
    spin.rotation.z = Math.sin(t * 1.7) * 0.04;
    for (const s of sparkles) {
      const u = s.userData;
      const a = u.a + t * u.speed;
      s.position.set(Math.cos(a) * (u.rx ?? u.r), u.y + Math.sin(t * 3 + u.a) * 0.03, Math.sin(a) * 0.16);
      s.rotation.y = t * 4;
      s.scale.setScalar(0.6 + 0.5 * Math.abs(Math.sin(t * 3 + u.a * 2)));
    }
  }

  return { group, setName, update };
}
