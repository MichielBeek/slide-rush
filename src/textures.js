// Ground and track patterns for each world.
//
// Ground and track textures for the worlds, with several layers of detail each
// (big shapes, then smaller marks, then tiny grains). The colors are light,
// because each world tints them (the track color and the low/high ground colors).
//
// The track texture covers the whole width of the track (about 14 m) and repeats
// every ~14 m along it, so round things stay round.
import { makeTexture } from './props.js';

const R = (a, b) => a + Math.random() * (b - a);
const TRACK = (draw) => makeTexture(512, 512, draw, 1, 0.43);
// draw something again shifted by a whole tile, so the texture repeats without seams
const wrap = (s, fn) => { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) fn(ox, oy); };

function grains(g, s, n, colors, a = 1, b = 2.5) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; const r = R(a, b); g.fillRect(Math.random() * s, Math.random() * s, r, r); }
}
// a soft round blob (light or dark), for drifts, stains and patches
function blob(g, x, y, rx, ry, color) {
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, color); gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
  g.restore();
}
// a small stone with a shadow and a highlight
function pebble(g, x, y, r, base, dark = 'rgba(0,0,0,0.3)', light = 'rgba(255,255,255,0.55)') {
  g.fillStyle = dark; g.beginPath(); g.ellipse(x + r * 0.35, y + r * 0.45, r, r * 0.72, 0, 0, 7); g.fill();
  g.fillStyle = base; g.beginPath(); g.ellipse(x, y, r, r * 0.72, 0, 0, 7); g.fill();
  g.fillStyle = light; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.25, r * 0.4, r * 0.25, 0, 0, 7); g.fill();
}
// grooves running across the track (like a groomed slope or a raked path)
function grooves(g, s, step, dark, light, wobble = 0) {
  for (let y = 0; y < s; y += step) {
    const ph = Math.random() * 6;
    for (const [c, dy, w] of [[dark, 0, step * 0.35], [light, step * 0.4, step * 0.25]]) {
      g.strokeStyle = c; g.lineWidth = w; g.beginPath();
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + dy + Math.sin(x / s * Math.PI * 2 + ph) * wobble);
      g.stroke();
    }
  }
}
// a pair of tracks running along the track (sleds, tires, rover)
function trackPair(g, s, x, gap, width, color, tread = 0) {
  for (const dx of [0, gap]) {
    const ph = Math.random() * 6;
    for (let y = -8; y < s + 8; y += 4) {
      const xx = x + dx + Math.sin(y / s * Math.PI * 2 + ph) * 6;
      g.fillStyle = color;
      if (tread && Math.floor(y / tread) % 2) continue;
      g.fillRect(xx, y, width, 4);
    }
  }
}

// ---------- Snowy Mountain ----------
export function snowPisteTexture() {
  return TRACK((g, s) => {
    g.fillStyle = '#f6faff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 10; i++) wrap(s, (ox, oy) => blob(g, R(0, s) + ox, R(0, s) + oy, R(40, 110), R(25, 70), 'rgba(205,222,245,0.45)'));
    grooves(g, s, 7, 'rgba(170,195,228,0.16)', 'rgba(255,255,255,0.6)', 1.5);   // corduroy from the snow groomer
    trackPair(g, s, s * 0.28, 22, 3, 'rgba(140,165,205,0.35)');                 // old sled tracks
    trackPair(g, s, s * 0.62, 18, 3, 'rgba(140,165,205,0.28)');
    for (let i = 0; i < 26; i++) { const x = R(20, s - 20), y = R(0, s), r = R(3, 7); wrap(s, (ox, oy) => pebble(g, x + ox, y + oy, r, '#ffffff', 'rgba(120,150,200,0.35)', 'rgba(255,255,255,1)')); }
    grains(g, s, 1400, ['rgba(255,255,255,0.9)', 'rgba(170,195,230,0.35)'], 1, 2.2);
    // the edges are a bit rougher (loose snow pushed aside)
    for (const x0 of [0, s - 26]) for (let y = 0; y < s; y += 6) blob(g, x0 + 13 + R(-6, 6), y, R(8, 14), R(5, 9), 'rgba(185,205,235,0.4)');
  });
}
export function snowGroundTexture() {
  return makeTexture(256, 256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 14; i++) { const x = R(0, s), y = R(0, s), rx = R(20, 60); wrap(s, (ox, oy) => blob(g, x + ox, y + oy, rx, rx * 0.5, 'rgba(200,218,242,0.55)')); }
    for (let i = 0; i < 40; i++) { // wind ripples
      const x = R(0, s), y = R(0, s), L = R(20, 50);
      wrap(s, (ox, oy) => {
        g.strokeStyle = 'rgba(170,195,230,0.45)'; g.lineWidth = 2; g.beginPath();
        g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + L / 2, y + oy - 5, x + ox + L, y + oy); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.9)'; g.beginPath();
        g.moveTo(x + ox, y + oy - 2); g.quadraticCurveTo(x + ox + L / 2, y + oy - 7, x + ox + L, y + oy - 2); g.stroke();
      });
    }
    for (let i = 0; i < 6; i++) { const x = R(0, s), y = R(0, s); wrap(s, (ox, oy) => { // little twigs poking out
      g.strokeStyle = 'rgba(110,80,60,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + 7, y + oy - 3); g.lineTo(x + ox + 10, y + oy - 6); g.moveTo(x + ox + 7, y + oy - 3); g.lineTo(x + ox + 9, y + oy + 1); g.stroke();
    }); }
    grains(g, s, 900, ['rgba(255,255,255,1)', 'rgba(160,185,225,0.35)'], 1, 2.5);
  }, 26, 26);
}

// ---------- Sandy Dunes ----------
export function sandPisteTexture() {
  return TRACK((g, s) => {
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 12; i++) wrap(s, (ox, oy) => blob(g, R(0, s) + ox, R(0, s) + oy, R(40, 120), R(30, 80), Math.random() < 0.5 ? 'rgba(220,170,110,0.25)' : 'rgba(255,255,255,0.4)'));
    grooves(g, s, 14, 'rgba(190,130,70,0.3)', 'rgba(255,245,225,0.7)', 7);          // wind ripples
    for (let i = 0; i < 14; i++) { // footprints of a little desert critter, in a line
      const x0 = R(60, s - 60), y0 = R(0, s);
      for (let k = 0; k < 6; k++) wrap(s, (ox, oy) => blob(g, x0 + (k % 2 ? 6 : -6) + ox, y0 + k * 12 + oy, 3.5, 2.5, 'rgba(160,100,50,0.4)'));
    }
    for (let i = 0; i < 40; i++) { const x = R(10, s - 10), y = R(0, s), r = R(2, 5); wrap(s, (ox, oy) => pebble(g, x + ox, y + oy, r, Math.random() < 0.5 ? '#c99a6a' : '#e8c79a')); }
    grains(g, s, 2600, ['rgba(255,250,235,0.8)', 'rgba(170,110,55,0.35)', 'rgba(210,160,100,0.4)'], 1, 2);
  });
}
export function sandGroundTexture() {
  return makeTexture(256, 256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 10; i++) wrap(s, (ox, oy) => blob(g, R(0, s) + ox, R(0, s) + oy, R(30, 70), R(20, 50), 'rgba(215,160,95,0.3)'));
    for (let y = 4; y < s; y += 11) {
      const ph = Math.random() * 6;
      for (const [c, dy] of [['rgba(175,115,55,0.32)', 0], ['rgba(255,248,230,0.8)', -2]]) {
        g.strokeStyle = c; g.lineWidth = 2; g.beginPath();
        for (let x = 0; x <= s; x += 6) g.lineTo(x, y + dy + Math.sin(x / s * Math.PI * 4 + ph) * 4);
        g.stroke();
      }
    }
    for (let i = 0; i < 18; i++) { const x = R(0, s), y = R(0, s), r = R(2, 4.5); wrap(s, (ox, oy) => pebble(g, x + ox, y + oy, r, '#c9935e')); }
    grains(g, s, 1500, ['rgba(255,250,235,0.8)', 'rgba(160,100,50,0.3)'], 1, 2);
  }, 24, 24);
}

// ---------- Junkyard ----------
export function dirtPisteTexture() {
  return TRACK((g, s) => {
    g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) wrap(s, (ox, oy) => blob(g, R(0, s) + ox, R(0, s) + oy, R(30, 100), R(20, 70), Math.random() < 0.6 ? 'rgba(120,95,70,0.22)' : 'rgba(255,255,255,0.35)'));
    // tire tracks with tread marks, two cars' worth
    for (const [x, gap] of [[s * 0.2, 150], [s * 0.42, 150]]) trackPair(g, s, x, gap, 14, 'rgba(90,70,50,0.28)', 8);
    // oil stains with a rainbow sheen
    for (let i = 0; i < 4; i++) {
      const x = R(60, s - 60), y = R(0, s), r = R(18, 34);
      wrap(s, (ox, oy) => {
        blob(g, x + ox, y + oy, r, r * 0.7, 'rgba(30,25,35,0.4)');
        g.strokeStyle = 'rgba(120,200,255,0.25)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x + ox, y + oy, r * 0.55, r * 0.36, 0.3, 0, 4); g.stroke();
        g.strokeStyle = 'rgba(255,120,220,0.2)'; g.beginPath(); g.ellipse(x + ox, y + oy, r * 0.4, r * 0.25, 0.3, 1, 5); g.stroke();
      });
    }
    // a puddle
    { const x = R(80, s - 80), y = R(0, s); wrap(s, (ox, oy) => { blob(g, x + ox, y + oy, 30, 16, 'rgba(110,130,160,0.45)'); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + ox - 14, y + oy - 4, 12, 2); }); }
    // gravel, a few bolts and bottle caps
    for (let i = 0; i < 160; i++) { const x = R(0, s), y = R(0, s), r = R(1.5, 4.5); wrap(s, (ox, oy) => pebble(g, x + ox, y + oy, r, Math.random() < 0.5 ? '#a8957c' : '#d9ccb6')); }
    for (let i = 0; i < 10; i++) { const x = R(20, s - 20), y = R(0, s); wrap(s, (ox, oy) => {
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(x + ox + 1, y + oy + 1, 4, 0, 7); g.fill();
      g.fillStyle = Math.random() < 0.5 ? '#c0392b' : '#b8b8c0'; g.beginPath(); g.arc(x + ox, y + oy, 4, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(x + ox - 1, y + oy - 1, 1.5, 0, 7); g.fill();
    }); }
    grains(g, s, 2200, ['rgba(255,255,255,0.45)', 'rgba(60,45,30,0.35)'], 1, 2.5);
  });
}
export function dirtGroundTexture() {
  return makeTexture(256, 256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 12; i++) wrap(s, (ox, oy) => blob(g, R(0, s) + ox, R(0, s) + oy, R(20, 55), R(15, 40), 'rgba(100,80,60,0.28)'));
    for (let i = 0; i < 14; i++) { // dry grass tufts
      const x = R(0, s), y = R(0, s);
      wrap(s, (ox, oy) => { g.strokeStyle = 'rgba(120,130,60,0.6)'; g.lineWidth = 1.4; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + k * 2.5, y + oy - R(5, 9)); g.stroke(); } });
    }
    for (let i = 0; i < 90; i++) { const x = R(0, s), y = R(0, s), r = R(1.5, 4); wrap(s, (ox, oy) => pebble(g, x + ox, y + oy, r, '#a99880')); }
    grains(g, s, 1400, ['rgba(255,255,255,0.35)', 'rgba(60,45,30,0.35)'], 1, 3);
  }, 24, 24);
}

// ---------- Volcano ----------
export function ashPisteTexture() {
  return TRACK((g, s) => {
    g.fillStyle = '#f4f0f0'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 14; i++) wrap(s, (ox, oy) => blob(g, R(0, s) + ox, R(0, s) + oy, R(40, 110), R(30, 80), Math.random() < 0.6 ? 'rgba(60,40,50,0.25)' : 'rgba(255,255,255,0.3)'));
    grooves(g, s, 22, 'rgba(70,50,60,0.08)', 'rgba(255,255,255,0.14)', 6);
    // hairline cracks with a hot glow inside
    for (let i = 0; i < 14; i++) {
      const pts = [[R(30, s - 30), R(0, s)]];
      for (let k = 0; k < 5; k++) { const [x, y] = pts[pts.length - 1]; pts.push([x + R(-26, 26), y + R(-26, 26)]); }
      wrap(s, (ox, oy) => {
        for (const [c, w] of [['rgba(255,80,10,0.3)', 10], ['rgba(255,120,30,0.7)', 4.5], ['rgba(255,220,120,1)', 1.6]]) {
          g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo : g.moveTo).call(g, x + ox, y + oy)); g.stroke();
        }
      });
    }
    for (let i = 0; i < 120; i++) { const x = R(0, s), y = R(0, s), r = R(1.5, 4.5); wrap(s, (ox, oy) => pebble(g, x + ox, y + oy, r, Math.random() < 0.7 ? '#6a5a60' : '#a89aa0', 'rgba(0,0,0,0.4)', 'rgba(255,255,255,0.35)')); }
    for (let i = 0; i < 40; i++) { const x = R(0, s), y = R(0, s); wrap(s, (ox, oy) => blob(g, x + ox, y + oy, 4, 4, 'rgba(255,140,40,0.8)')); } // embers
    grains(g, s, 2000, ['rgba(255,255,255,0.3)', 'rgba(30,15,25,0.4)'], 1, 2.5);
  });
}

// ---------- Moon ----------
export function moonPisteTexture() {
  return TRACK((g, s) => {
    g.fillStyle = '#fbfbff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 12; i++) wrap(s, (ox, oy) => blob(g, R(0, s) + ox, R(0, s) + oy, R(40, 110), R(30, 80), Math.random() < 0.6 ? 'rgba(90,92,120,0.22)' : 'rgba(255,255,255,0.4)'));
    trackPair(g, s, s * 0.16, 70, 22, 'rgba(80,80,110,0.3)', 6);   // rover tracks with treads
    trackPair(g, s, s * 0.6, 70, 22, 'rgba(80,80,110,0.22)', 6);
    // astronaut boot prints
    for (let k = 0; k < 18; k++) {
      const x = s * 0.45 + (k % 2 ? 14 : -14), y = k * (s / 18);
      g.fillStyle = 'rgba(70,72,100,0.35)'; g.beginPath(); g.roundRect(x - 7, y, 14, 22, 6); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; for (let t = 0; t < 4; t++) g.fillRect(x - 5, y + 3 + t * 5, 10, 1.5);
    }
    for (let i = 0; i < 22; i++) { // little craters
      const x = R(20, s - 20), y = R(0, s), r = R(5, 16);
      wrap(s, (ox, oy) => {
        g.fillStyle = 'rgba(60,60,90,0.25)'; g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.beginPath(); g.arc(x + ox, y + oy, r, 2.4, 5.6); g.stroke();
      });
    }
    for (let i = 0; i < 80; i++) { const x = R(0, s), y = R(0, s), r = R(1.5, 4); wrap(s, (ox, oy) => pebble(g, x + ox, y + oy, r, '#b8bac8')); }
    grains(g, s, 2400, ['rgba(255,255,255,0.6)', 'rgba(50,50,80,0.3)'], 1, 2);
  });
}
