/**
 * Tiny WebAudio sound effects (synthesised, no audio files).
 */
let ctx = null;
let muted = false;
let pourNode = null;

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
    sfx.pour(false);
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
  pour: (on) => {
    if (on && !pourNode && !muted) {
      pourNode = noise(8, 900, 0.07);
      if (pourNode) pourNode.src.loop = true;
    } else if (!on && pourNode) {
      try { pourNode.src.stop(); } catch { /* already stopped */ }
      pourNode = null;
    }
  },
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
