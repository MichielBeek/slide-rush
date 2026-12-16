// Music and sound effects.
//
// All sounds and music in Slide Rush are made in code with the browser's Web Audio API,
// so there are no sound files to download. Browsers only allow sound after the first
// click or key press, so the engine starts itself then.
const PREF_KEY = 'slideRush.sound';
const prefs = (() => {
  try { return { sfx: true, music: true, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') }; } catch { return { sfx: true, music: true }; }
})();
const savePrefs = () => localStorage.setItem(PREF_KEY, JSON.stringify(prefs));

let ctx = null, master, sfxBus, musicBus, noiseBuf;

function init() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  // a gentle limiter so many sounds at once never get harsh
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  master.connect(comp).connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = prefs.sfx ? 1 : 0; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = prefs.music ? 0.32 : 0; musicBus.connect(master);
  // two seconds of white noise, reused for wind, snow hiss, crashes and drums
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function unlock() {
  init();
  if (ctx && ctx.state === 'suspended') ctx.resume();
  if (pendingMusic !== undefined) { const p = pendingMusic; pendingMusic = undefined; music(p); }
}
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

// ---------- building blocks ----------
function tone({ type = 'sine', f = 440, to = null, dur = 0.2, vol = 0.2, attack = 0.005, at = 0, bus = sfxBus, vibrato = 0, filter = null }) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = o.connect(g);
  if (filter) {
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass'; fl.frequency.value = filter;
    out = g.connect(fl);
  }
  if (vibrato) {
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 7; lg.gain.value = vibrato;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t); lfo.stop(t + dur + 0.05);
  }
  out.connect(bus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ dur = 0.3, vol = 0.2, type = 'lowpass', f = 1000, to = null, q = 1, at = 0, bus = sfxBus, attack = 0.005 }) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const fl = ctx.createBiquadFilter();
  fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t);
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl).connect(g).connect(bus);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
}

const note = n => 440 * 2 ** ((n - 69) / 12); // MIDI note number -> frequency

// ---------- the sound effects ----------
let giftCombo = 0, lastGift = 0;
const SFX = {
  hover: () => tone({ type: 'sine', f: 1400, to: 1700, dur: 0.05, vol: 0.04 }),
  click: () => { tone({ type: 'square', f: 520, to: 880, dur: 0.08, vol: 0.09 }); tone({ type: 'sine', f: 1320, dur: 0.12, vol: 0.06, at: 0.03 }); },
  select: () => { tone({ type: 'triangle', f: note(76), dur: 0.12, vol: 0.16 }); tone({ type: 'triangle', f: note(83), dur: 0.2, vol: 0.16, at: 0.07 }); },
  tab: () => noise({ dur: 0.14, vol: 0.12, type: 'bandpass', f: 900, to: 3000, q: 2 }),
  start: () => {
    noise({ dur: 0.6, vol: 0.25, type: 'bandpass', f: 300, to: 3500, q: 1.2, attack: 0.15 });
    [72, 76, 79, 84].forEach((n, i) => tone({ type: 'square', f: note(n), dur: 0.16, vol: 0.08, at: 0.1 + i * 0.07, filter: 3000 }));
  },
  count: () => tone({ type: 'square', f: note(69), dur: 0.22, vol: 0.12, filter: 2400 }),
  tick: ({ last = 5 } = {}) => tone({ type: 'square', f: note(88 - last), dur: 0.12, vol: 0.13, filter: 3000 }),
  timeUp: () => { tone({ type: 'sawtooth', f: 180, to: 110, dur: 0.9, vol: 0.18, filter: 1400 }); tone({ type: 'square', f: 120, to: 80, dur: 0.9, vol: 0.12, filter: 900 }); },
  titleGo: () => { noise({ dur: 1.6, vol: 0.35, type: 'bandpass', f: 250, to: 3800, q: 1, attack: 0.9 }); tone({ type: 'sawtooth', f: 55, to: 240, dur: 1.5, vol: 0.14, attack: 0.5, filter: 1400 }); },
  slowmo: () => { tone({ type: 'sine', f: 900, to: 160, dur: 1.1, vol: 0.12, vibrato: 10 }); noise({ dur: 1.2, vol: 0.12, type: 'bandpass', f: 1600, to: 200, q: 2 }); },
  boom: () => { noise({ dur: 1.1, vol: 0.6, f: 1600, to: 60 }); tone({ type: 'sine', f: 120, to: 28, dur: 0.9, vol: 0.5 }); },
  firework: () => { noise({ dur: 0.25, vol: 0.16, f: 1800, to: 200 }); noise({ dur: 0.7, vol: 0.06, type: 'highpass', f: 5000, at: 0.12 }); },
  go: () => [81, 85, 88].forEach(n => tone({ type: 'sawtooth', f: note(n), dur: 0.55, vol: 0.07, filter: 3500 })),
  jump: () => { tone({ type: 'triangle', f: 180, to: 720, dur: 0.22, vol: 0.22 }); tone({ type: 'sine', f: 360, to: 1100, dur: 0.16, vol: 0.06, at: 0.02 }); },
  land: ({ hard = 0.5 } = {}) => {
    noise({ dur: 0.18 + hard * 0.2, vol: 0.1 + hard * 0.25, f: 900, to: 120 });
    tone({ type: 'sine', f: 140, to: 45, dur: 0.18, vol: 0.12 + hard * 0.25 });
  },
  launch: () => {
    tone({ type: 'triangle', f: 120, to: 980, dur: 0.38, vol: 0.2, vibrato: 18 });
    noise({ dur: 0.5, vol: 0.18, type: 'bandpass', f: 500, to: 4000, q: 1 });
  },
  crash: () => {
    noise({ dur: 0.6, vol: 0.5, f: 2400, to: 160 });
    tone({ type: 'square', f: 200, to: 38, dur: 0.4, vol: 0.22, filter: 1200 });
    tone({ type: 'sine', f: 880, to: 260, dur: 0.16, vol: 0.2, at: 0.02 }); // bonk!
    [0.25, 0.42, 0.57].forEach((at, i) => tone({ type: 'sine', f: 1600 - i * 200, to: 2200 - i * 200, dur: 0.1, vol: 0.05, at })); // little stars
  },
  gift: () => {
    const now = performance.now();
    giftCombo = now - lastGift < 1600 ? Math.min(giftCombo + 1, 10) : 0;
    lastGift = now;
    const base = 79 + giftCombo; // each gift in a row sounds a bit higher
    [0, 4, 7, 12].forEach((s, i) => tone({ type: i % 2 ? 'sine' : 'triangle', f: note(base + s), dur: 0.14, vol: 0.12, at: i * 0.035 }));
  },
  milestone: () => [72, 76, 79, 84, 79, 84].forEach((n, i) => tone({ type: 'square', f: note(n), dur: i === 5 ? 0.4 : 0.12, vol: 0.08, at: i * 0.085, filter: 3200 })),
  level: () => {
    tone({ type: 'sawtooth', f: 160, to: 1400, dur: 0.6, vol: 0.12, filter: 2600 });
    [76, 80, 83, 88].forEach((n, i) => tone({ type: 'square', f: note(n), dur: 0.35, vol: 0.06, at: 0.45 + i * 0.03, filter: 3500 }));
    noise({ dur: 0.5, vol: 0.15, type: 'highpass', f: 3000, at: 0.45 });
  },
  record: () => {
    [67, 72, 76, 79, 84].forEach((n, i) => tone({ type: 'square', f: note(n), dur: 0.14, vol: 0.09, at: i * 0.08, filter: 3500 }));
    [84, 88, 91].forEach(n => tone({ type: 'sawtooth', f: note(n), dur: 0.9, vol: 0.05, at: 0.42, vibrato: 6, filter: 4000 }));
  },
  shield: () => { [1250, 1870, 2490].forEach((f, i) => tone({ type: 'square', f, dur: 0.5, vol: 0.05, at: i * 0.01, filter: 5000 })); noise({ dur: 0.25, vol: 0.2, type: 'highpass', f: 2500 }); },
  life: () => [72, 76, 79, 84].forEach((n, i) => tone({ type: 'triangle', f: note(n), dur: 0.25, vol: 0.14, at: i * 0.07 })),
  heart: () => tone({ type: 'square', f: 660, to: 220, dur: 0.35, vol: 0.1, filter: 2000 }),
  wipeout: () => [[55, 0.28], [54, 0.28], [53, 0.28], [52, 0.9]].reduce((at, [n, d]) => {
    tone({ type: 'sawtooth', f: note(n), dur: d, vol: 0.12, at, vibrato: d > 0.5 ? 6 : 0, filter: 1100 });
    return at + d * 0.95;
  }, 0.1),
  medal: ({ tier = 1 } = {}) => {
    const notes = [72, 76, 79, 84, 88].slice(0, tier + 1);
    notes.forEach((n, i) => { tone({ type: 'triangle', f: note(n), dur: 0.5, vol: 0.14, at: i * 0.11 }); tone({ type: 'sine', f: note(n + 12), dur: 0.6, vol: 0.05, at: i * 0.11 }); });
    noise({ dur: 0.8, vol: 0.06, type: 'highpass', f: 6000, at: notes.length * 0.11 });
  },
  hello: () => { tone({ type: 'sine', f: note(79), to: note(86), dur: 0.16, vol: 0.13 }); tone({ type: 'sine', f: note(86), to: note(83), dur: 0.26, vol: 0.13, at: 0.18 }); }, // a happy whistle
  clap: () => { noise({ dur: 0.09, vol: 0.5, type: 'bandpass', f: 1800, to: 1200, q: 0.8 }); [84, 88, 91].forEach((n, i) => tone({ type: 'triangle', f: note(n), dur: 0.3, vol: 0.1, at: 0.04 + i * 0.05 })); },
  flex: () => { tone({ type: 'sawtooth', f: 110, to: 165, dur: 0.22, vol: 0.12, filter: 900 }); tone({ type: 'sine', f: note(91), dur: 0.2, vol: 0.06, at: 0.12 }); },
  bounce: () => { tone({ type: 'sine', f: 180, to: 760, dur: 0.22, vol: 0.22 }); tone({ type: 'triangle', f: 240, to: 980, dur: 0.16, vol: 0.1, at: 0.05 }); },
  tick: () => tone({ type: 'square', f: 1800, dur: 0.025, vol: 0.025 }),
  pause: () => tone({ type: 'triangle', f: 660, to: 330, dur: 0.15, vol: 0.1 }),
};

function play(name, data) {
  init();
  if (!ctx || !prefs.sfx) return;
  SFX[name]?.(data);
}

// ---------- the sliding sound: wind plus the sled scraping the ground ----------
let rideNodes = null;
const SURFACE_TONE = { snow: [2600, 0.7], sand: [1100, 0.9], junk: [520, 1.2] };
function startRide(surface = 'snow') {
  init();
  if (!ctx) return;
  stopRide();
  const mk = (type, f, q) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(fl).connect(g).connect(sfxBus);
    src.start();
    return { src, fl, g };
  };
  const [f, q] = SURFACE_TONE[surface] || SURFACE_TONE.snow;
  rideNodes = { wind: mk('bandpass', 500, 0.8), scrape: mk('bandpass', f, q), baseF: f };
}
function updateRide(speed01, grounded) {
  if (!rideNodes || !ctx) return;
  const t = ctx.currentTime;
  const { wind, scrape, baseF } = rideNodes;
  wind.g.gain.setTargetAtTime(0.015 + speed01 * 0.11, t, 0.15);
  wind.fl.frequency.setTargetAtTime(350 + speed01 * 1500, t, 0.2);
  scrape.g.gain.setTargetAtTime(grounded ? 0.02 + speed01 * 0.09 : 0, t, 0.05);
  scrape.fl.frequency.setTargetAtTime(baseF * (0.8 + speed01 * 0.5), t, 0.1);
}
function stopRide() {
  if (!rideNodes) return;
  for (const n of [rideNodes.wind, rideNodes.scrape]) { try { n.src.stop(); } catch { /* already stopped */ } n.g.disconnect(); }
  rideNodes = null;
}

// ---------- background music: a small tune machine ----------
// Each world has its own key, speed and instrument colour. The tune is made from
// a chord pattern and a melody that is "randomly" generated, but always the same for a world.
const STYLES = {
  menu:  { bpm: 104, root: 60, scale: [0, 2, 4, 7, 9], chords: [0, 5, 3, 4], lead: 'triangle', swing: 0.12, drums: 1 },
  snow:  { bpm: 132, root: 62, scale: [0, 2, 4, 7, 9], chords: [0, 4, 5, 3], lead: 'triangle', swing: 0, drums: 2 },
  dunes: { bpm: 124, root: 57, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 0, 6, 5], lead: 'square', swing: 0.08, drums: 2 },
  junk:  { bpm: 140, root: 55, scale: [0, 3, 5, 6, 7, 10], chords: [0, 0, 3, 4], lead: 'sawtooth', swing: 0.1, drums: 3 },
  volcano: { bpm: 146, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 4], lead: 'sawtooth', swing: 0, drums: 3 },
  candy: { bpm: 128, root: 65, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 3, 4, 0], lead: 'triangle', swing: 0.15, drums: 1 },
  moon:  { bpm: 96, root: 57, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 1, 0, 6], lead: 'sine', swing: 0, drums: 1 },
};
const CHORD_STEPS = [0, 2, 4, 5, 7, 9, 11];
let musicTimer = null, musicStyle = null, nextStepTime = 0, step = 0, tempoBoost = 1, pendingMusic;
let melody = [];

function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function music(name) {
  if (!ctx) { pendingMusic = name; return; }
  if (musicStyle === name && musicTimer) return;
  clearInterval(musicTimer); musicTimer = null;
  musicStyle = name;
  if (!name) return;
  const S = STYLES[name] || STYLES.menu;
  const r = seeded([...name].reduce((a, c) => a + c.charCodeAt(0) * 97, 11));
  melody = Array.from({ length: 64 }, (_, i) => (r() < (i % 4 === 0 ? 0.85 : 0.45) ? Math.floor(r() * S.scale.length) + (r() < 0.25 ? S.scale.length : 0) : -1));
  step = 0;
  nextStepTime = ctx.currentTime + 0.08;
  musicTimer = setInterval(() => schedule(S), 25);
}

function schedule(S) {
  const sixteenth = 60 / (S.bpm * tempoBoost) / 4;
  while (nextStepTime < ctx.currentTime + 0.12) {
    const at = nextStepTime - ctx.currentTime;
    const bar = Math.floor(step / 16) % S.chords.length;
    const chordRoot = S.root + CHORD_STEPS[S.chords[bar] % 7] - (S.chords[bar] > 4 ? 12 : 0);
    const s = step % 16;
    const D = S.drums;
    // drums
    if (s % 4 === 0 && (D > 1 || s % 8 === 0)) tone({ type: 'sine', f: 150, to: 40, dur: 0.16, vol: 0.5, at, bus: musicBus });
    if (s % 8 === 4) noise({ dur: 0.12, vol: D > 1 ? 0.22 : 0.12, type: 'bandpass', f: 1800, q: 0.8, at, bus: musicBus });
    if (s % 2 === 0 || D > 2) noise({ dur: 0.035, vol: 0.06, type: 'highpass', f: 7000, at, bus: musicBus });
    // bass
    if (s % 4 === 0 || (D > 1 && s % 4 === 3)) tone({ type: 'triangle', f: note(chordRoot - 24 + (s % 8 === 3 ? 7 : 0)), dur: sixteenth * 2.2, vol: 0.32, at, bus: musicBus });
    // chord stabs
    if (s === 0 || s === 6 || s === 10) [0, 4, 7].forEach(i => tone({ type: 'sine', f: note(chordRoot + i), dur: sixteenth * 3, vol: 0.05, at, bus: musicBus }));
    // melody
    const m = melody[step % 64];
    if (m >= 0) {
      const deg = S.scale[m % S.scale.length] + (m >= S.scale.length ? 12 : 0);
      tone({ type: S.lead, f: note(S.root + 12 + deg), dur: sixteenth * 1.8, vol: S.lead === 'sine' ? 0.12 : 0.05, at: at + (s % 2 ? S.swing * sixteenth : 0), bus: musicBus, filter: 2600 });
    }
    nextStepTime += sixteenth;
    step++;
  }
}

function setTempo(boost) { tempoBoost = boost; }

function toggle(kind) {
  prefs[kind] = !prefs[kind];
  savePrefs();
  init();
  if (ctx) {
    if (kind === 'sfx') sfxBus.gain.setTargetAtTime(prefs.sfx ? 1 : 0, ctx.currentTime, 0.05);
    if (kind === 'music') musicBus.gain.setTargetAtTime(prefs.music ? 0.32 : 0, ctx.currentTime, 0.1);
  }
  return prefs[kind];
}

export const sound = { play, startRide, updateRide, stopRide, music, setTempo, toggle, prefs, unlock };
