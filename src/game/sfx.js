/**
 * Tiny WebAudio sound effects (synthesised, no audio files).
 */
let ctx = null;
let muted = false;
const pours = {}; // which -> { src, gain, timer } while that syrup is pouring

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.12, type = 'sine', vol = 0.15, when = 0, slide = 0) {
  const a = ac();
  if (!a || muted) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, filterFreq, vol = 0.12) {
  const a = ac();
  if (!a || muted) return null;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = filterFreq;
  f.Q.value = 0.8;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
  return { src, g };
}

// ---------------------------------------------------------------------------
// Liquid pour: a soft, smooth stream (low-passed brown noise, not hissy white noise)
// plus little rising "bloop" bubbles. Gula is thick syrup: lower, slower glugs.
// Santan is thinner: lighter, quicker bubbles.
// ---------------------------------------------------------------------------

const POUR = {
  santan: { stream: 700, streamVol: 0.03, bubble: [330, 620], every: [80, 190], bubbleVol: 0.07, rise: 1.9 },
  gula: { stream: 380, streamVol: 0.04, bubble: [170, 330], every: [140, 300], bubbleVol: 0.09, rise: 1.6 },
};

let brown = null; // 2 s of brown noise, made once
function brownNoise(a) {
  if (brown) return brown;
  brown = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const d = brown.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // integrated noise: deep and soft
    d[i] = last * 3.5;
  }
  return brown;
}

/** One liquid "bloop": a short sine that slides up, like a bubble popping in syrup. */
function bubble(a, f, rise, vol) {
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  const dur = 0.05 + Math.random() * 0.05;
  o.type = 'sine';
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * rise, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol * (0.6 + Math.random() * 0.4), t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function startPour(which) {
  const a = ac();
  if (!a || muted || pours[which]) return;
  const p = POUR[which] ?? POUR.santan;
  const src = a.createBufferSource();
  src.buffer = brownNoise(a);
  src.loop = true;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = p.stream;
  lp.Q.value = 0.5;
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, a.currentTime);
  gain.gain.exponentialRampToValueAtTime(p.streamVol, a.currentTime + 0.12); // ease in
  src.connect(lp).connect(gain).connect(a.destination);
  src.start();
  const state = { src, gain, timer: null };
  pours[which] = state;
  const glug = () => {
    if (pours[which] !== state) return;
    bubble(a, p.bubble[0] + Math.random() * (p.bubble[1] - p.bubble[0]), p.rise, p.bubbleVol);
    state.timer = setTimeout(glug, p.every[0] + Math.random() * (p.every[1] - p.every[0]));
  };
  state.timer = setTimeout(glug, 60);
}

function stopPour(which) {
  const state = pours[which];
  if (!state) return;
  delete pours[which];
  clearTimeout(state.timer);
  const a = ac();
  const t = a.currentTime;
  state.gain.gain.cancelScheduledValues(t);
  state.gain.gain.setValueAtTime(Math.max(0.0001, state.gain.gain.value), t);
  state.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15); // ease out, no click
  try { state.src.stop(t + 0.16); } catch { /* already stopped */ }
}

// ---------------------------------------------------------------------------
// Cute sound effects (no speech). Customers "chatter" with quick chirps whose pitch
// contour follows their mood, plus a little jingle per moment.
// ---------------------------------------------------------------------------

// chirp contour per mood: [start Hz, step Hz per chirp]
const CHATTER = { arrive: [700, 60], happy: [760, 90], neutral: [560, 0], angry: [420, -45], walkaway: [520, -50] };

function chatter(mood) {
  const [f0, df] = CHATTER[mood] ?? CHATTER.neutral;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const f = f0 + df * i + (Math.random() - 0.5) * 80;
    tone(f, 0.055, 'triangle', 0.07, i * 0.075, f * 0.25);
  }
  return n * 0.075;
}

const TOPPING_PITCH = { durian: 330, sagu: 520, pulut: 420 };

export const sfx = {
  unlock: () => ac(),
  isMuted: () => muted,
  toggleMute: () => {
    muted = !muted;
    for (const w of Object.keys(pours)) stopPour(w);
    return muted;
  },
  click: () => tone(660, 0.06, 'triangle', 0.08),
  error: () => tone(180, 0.15, 'square', 0.05),
  shave: () => noise(1.1, 3500, 0.1),
  plop: () => { tone(420, 0.1, 'sine', 0.15, 0, -200); tone(320, 0.1, 'sine', 0.1, 0.08, -150); },
  /** Bubbly pop when a condiment goes in (rising) or comes out (falling). */
  topping: (name, added) => {
    const f = TOPPING_PITCH[name] ?? 400;
    tone(f, 0.09, 'sine', 0.14, 0, added ? f * 0.8 : -f * 0.4);
    tone(f * 1.5, 0.07, 'sine', 0.08, 0.06, added ? f : -f * 0.5);
  },
  /** Start or stop the pouring sound for 'santan' or 'gula'. */
  pour: (which, on) => (on ? startPour(which) : stopPour(which)),
  /** Customer reaches the counter: shop-door "ding-dong" and a curious chirp. */
  arrive: () => {
    tone(1319, 0.25, 'sine', 0.08);
    tone(1047, 0.35, 'sine', 0.08, 0.18);
    setTimeout(() => chatter('arrive'), 450);
  },
  /** Reaction after being served, chosen by the FIS output term. */
  react: (kind) => {
    const d = chatter(kind);
    if (kind === 'happy') {
      // sparkly rising arpeggio + a little "pop"
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, 'triangle', 0.09, d + i * 0.07));
      tone(2093, 0.25, 'sine', 0.05, d + 0.3);
    } else if (kind === 'neutral') {
      // shrug: "hmm-hm"
      tone(523, 0.18, 'triangle', 0.09, d);
      tone(494, 0.22, 'triangle', 0.08, d + 0.18);
    } else {
      // grumpy grumble: low wobbly buzz sliding down
      tone(200, 0.3, 'sawtooth', 0.05, d, -70);
      tone(150, 0.35, 'sawtooth', 0.05, d + 0.22, -50);
      tone(110, 0.12, 'square', 0.04, d + 0.5);
    }
  },
  /** Customer leaves because the queue is full: sad "wah-wah". */
  walkaway: () => {
    chatter('walkaway');
    tone(392, 0.3, 'triangle', 0.08, 0.35, -40);
    tone(349, 0.45, 'triangle', 0.08, 0.65, -80);
  },
  /** Countdown tick for the last seconds of the day. */
  tick: (urgent = false) => tone(urgent ? 1760 : 1320, 0.04, 'square', 0.035),
  cash: () => { tone(1568, 0.08, 'square', 0.04); tone(2093, 0.18, 'square', 0.04, 0.07); },
  end: () => { [784, 659, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.12)); },
};
