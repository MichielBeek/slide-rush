// The 3, 2, 1, GO! before a ride.
//
// The big 3, 2, 1, GO! before a ride: thick glossy 3D letters, a light burst, a shockwave and flying gems.
// The letters are drawn as SVG (so they're razor sharp on every screen); style.css makes them move.

// top of the letter, middle, bottom, and the dark side of the block
const COLORS = {
  3: ['#ffe9a0', '#ff8a4a', '#ff2460', '#8c0d3f'],
  2: ['#fffde0', '#ffd93a', '#ff9210', '#9c4200'],
  1: ['#e9fcff', '#4fd0ff', '#2a68ff', '#15298f'],
  go: ['#f6ffd2', '#8cf04e', '#0fb457', '#05522f'],
};
const DEPTH = 26; // how thick the letters are

const STAR = 'M0 -1 C.08 -.2 .2 -.08 1 0 C.2 .08 .08 .2 0 1 C-.08 .2 -.2 .08 -1 0 C-.2 -.08 -.08 -.2 0 -1Z'; // a four-pointed sparkle

/** The HTML for one step of the countdown: `key` is 3, 2, 1 or 'go', `text` is what it says. */
export function countdownHTML(key, text) {
  const [hi, mid, lo, side] = COLORS[key];
  const fs = text.length > 2 ? 190 : 290, top = -0.38 * fs, bottom = 0.36 * fs;
  const at = (dy, attrs) => `<text y="${bottom + dy}" font-size="${fs}" ${attrs}>${text}</text>`;
  const block = (w, color) => Array.from({ length: DEPTH / 2 }, (_, i) => at(DEPTH - i * 2, `fill="${color}" stroke="${color}" stroke-width="${w}"`)).join('');
  const sparkle = (x, y, r, delay) => `<g transform="translate(${x} ${y}) scale(${r})"><path class="cd-spark" style="animation-delay:${delay}s" d="${STAR}" fill="#fff"/></g>`;
  const half = fs * 0.34 * text.length;
  const gems = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2 + Math.random() * 0.25, far = 11 + Math.random() * 9;
    return `<i class="cd-gem" style="--x:${(Math.cos(a) * far * 1.25).toFixed(1)}rem;--y:${(Math.sin(a) * far * 0.8).toFixed(1)}rem;--r:${Math.round(Math.random() * 540)}deg;--s:${(0.5 + Math.random() * 0.9).toFixed(2)};--c:${[hi, mid, lo, '#fff'][i % 4]}"></i>`;
  }).join('');
  return `<div class="cd" style="--hi:${hi};--mid:${mid};--lo:${lo}">
    <div class="cd-glow"></div><div class="cd-rays"></div><div class="cd-ring"></div><div class="cd-ring late"></div>${gems}
    <svg class="cd-word" viewBox="-300 -210 600 420" text-anchor="middle">
      <defs>
        <linearGradient id="cd-face" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${top}" y2="${bottom}">
          <stop offset="0" stop-color="${hi}"/><stop offset=".42" stop-color="${mid}"/><stop offset=".5" stop-color="${lo}"/><stop offset=".78" stop-color="${lo}"/><stop offset="1" stop-color="${mid}"/>
        </linearGradient>
        <linearGradient id="cd-rim" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${top - 10}" y2="${bottom + 10}">
          <stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff6d8"/><stop offset=".75" stop-color="${hi}"/><stop offset="1" stop-color="#fff"/>
        </linearGradient>
        <linearGradient id="cd-sweep"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <filter id="cd-bevel" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="soft"/>
          <feSpecularLighting in="soft" surfaceScale="7" specularConstant="1" specularExponent="24" lighting-color="#fff" result="shine"><feDistantLight azimuth="240" elevation="42"/></feSpecularLighting>
          <feComposite in="shine" in2="SourceAlpha" operator="in" result="shine"/>
          <feComposite in="SourceGraphic" in2="shine" operator="arithmetic" k1="0" k2="1" k3=".45" k4="0"/>
        </filter>
        <clipPath id="cd-clip">${at(0, '')}</clipPath>
      </defs>
      <g stroke-linejoin="round">
        ${block(46, '#1b1238')}${at(0, 'fill="#1b1238" stroke="#1b1238" stroke-width="46"')}
        ${block(26, side)}
        ${at(0, 'fill="url(#cd-rim)" stroke="url(#cd-rim)" stroke-width="26"')}
        ${at(0, `fill="${side}" stroke="${side}" stroke-width="7"`)}
        <g filter="url(#cd-bevel)">${at(0, 'fill="url(#cd-face)"')}</g>
        <g clip-path="url(#cd-clip)">
          <ellipse cx="0" cy="${top}" rx="${half * 1.5}" ry="${fs * 0.36}" fill="#fff" opacity=".2"/>
          <rect class="cd-sweep" x="-45" y="-220" width="90" height="440" fill="url(#cd-sweep)"/>
        </g>
      </g>
      ${sparkle(-half * 0.86, top * 0.92, 44, 0.18)}${sparkle(half * 0.9, top * 0.35, 30, 0.34)}${sparkle(half * 0.5, bottom * 1.0, 24, 0.46)}
    </svg>
  </div>`;
}
