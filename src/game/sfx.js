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

export const sfx = {
  unlock: () => ac(),
  toggleMute: () => {
    muted = !muted;
    sfx.pour(false);
    return muted;
  },
  click: () => tone(660, 0.06, 'triangle', 0.08),
  error: () => tone(180, 0.15, 'square', 0.05),
  shave: () => noise(1.1, 3500, 0.1),
  plop: () => { tone(420, 0.1, 'sine', 0.15, 0, -200); tone(320, 0.1, 'sine', 0.1, 0.08, -150); },
  pour: (on) => {
    if (on && !pourNode && !muted) {
      pourNode = noise(8, 900, 0.07);
      if (pourNode) pourNode.src.loop = true;
    } else if (!on && pourNode) {
      try { pourNode.src.stop(); } catch { /* already stopped */ }
      pourNode = null;
    }
  },
  arrive: () => { tone(880, 0.08, 'triangle', 0.06); tone(1175, 0.1, 'triangle', 0.06, 0.08); },
  happy: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'triangle', 0.1, i * 0.07)); },
  neutral: () => { tone(440, 0.15, 'triangle', 0.1); tone(440, 0.15, 'triangle', 0.08, 0.15); },
  angry: () => { tone(220, 0.25, 'sawtooth', 0.06, 0, -80); tone(160, 0.3, 'sawtooth', 0.06, 0.2, -60); },
  cash: () => { tone(1568, 0.08, 'square', 0.04); tone(2093, 0.18, 'square', 0.04, 0.07); },
  end: () => { [784, 659, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.12)); },
};
