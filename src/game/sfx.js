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
// Cute customer voices: a little chirpy "babble" plus a spoken Malay line using the
// browser's built-in speech synthesis (high pitch = cute). No audio files needed.
// ---------------------------------------------------------------------------

const LINES = {
  arrive: ['Satu cendol!', 'Cendol satu, ya!', 'Hai! Nak cendol!', 'Satu, tak nak lambat ya!'],
  happy: ['Terima kasih!', 'Sedapnya!', 'Best gila! Terima kasih!', 'Wah, sedap!', 'Terima kasih banyak!'],
  neutral: ['Okay lah.', 'Boleh lah.', 'Hmm, terima kasih.', 'Bolehlah, okay.'],
  angry: ['Lambatnya!', 'Tak sedap lah!', 'Hmph!', 'Alamak, cair dah!'],
  walkaway: ['Panjangnya beratur!', 'Tak apa lah, lain kali.'],
  end: ['Tutup kedai! Terima kasih semua!'],
};
// babble pitch contour per mood: [start Hz, step Hz] for each syllable
const BABBLE = { arrive: [700, 60], happy: [760, 90], neutral: [560, 0], angry: [420, -45], walkaway: [480, -30], end: [700, 70] };

// Only Malay voices are used, falling back to Indonesian (same spelling, close pronunciation).
// An English voice reading Malay sounds wrong, so without one of these the customers only chirp.
//  - Microsoft Edge: "Microsoft Yasmin/Osman Online (Natural) - Malay (Malaysia)", no install needed
//  - Chrome: "Google Bahasa Indonesia"
//  - Windows: install the Indonesian speech pack ("Microsoft Andika")
let voice = null;
let voicesLoaded = false;
const voiceListeners = new Set();

function voiceScore(v) {
  const malay = /^ms/i.test(v.lang);
  const indo = /^id/i.test(v.lang);
  if (!malay && !indo) return -1;
  let score = malay ? 100 : 50;
  if (/natural|online|google/i.test(v.name)) score += 20; // nicer neural/online voices
  if (/yasmin/i.test(v.name)) score += 5; // female voice suits the high, cute pitch
  return score;
}

function pickVoice() {
  const synth = window.speechSynthesis;
  if (!synth) return;
  const vs = synth.getVoices();
  if (!vs.length) return;
  voicesLoaded = true;
  const best = vs.map((v) => [voiceScore(v), v]).filter(([sc]) => sc >= 0).sort((a, b) => b[0] - a[0])[0];
  voice = best ? best[1] : null;
  voiceListeners.forEach((fn) => fn(voiceInfo()));
}

/** Which voice the customers speak with, for the start-screen status line. */
function voiceInfo() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return { supported: false, voice: null };
  return { supported: true, loaded: voicesLoaded, voice: voice ? { name: voice.name, lang: voice.lang } : null };
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  pickVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
  // some browsers fill the list late without firing the event
  setTimeout(pickVoice, 1000);
}

function babble(mood) {
  const [f0, df] = BABBLE[mood] ?? BABBLE.neutral;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const f = f0 + df * i + (Math.random() - 0.5) * 80;
    tone(f, 0.055, 'triangle', 0.07, i * 0.075, f * 0.25);
  }
}

let voicesOn = true;

function say(mood, { interrupt = true } = {}) {
  if (muted) return;
  babble(mood);
  const synth = window.speechSynthesis;
  if (!synth || !voicesOn) return;
  if (!voicesLoaded) pickVoice();
  if (!voice) return; // no Malay/Indonesian voice: chirp only, never an English accent
  if (synth.speaking && !interrupt) return; // don't talk over a more important line
  if (interrupt) synth.cancel();
  const lines = LINES[mood] ?? LINES.neutral;
  const u = new SpeechSynthesisUtterance(lines[Math.floor(Math.random() * lines.length)]);
  u.voice = voice;
  u.lang = voice.lang;
  u.pitch = mood === 'angry' ? 1.4 : 1.9; // high and squeaky = cute
  u.rate = mood === 'angry' ? 1.25 : 1.1;
  u.volume = 0.9;
  setTimeout(() => synth.speak(u), 250); // after the babble
}

export const sfx = {
  unlock: () => ac(),
  toggleMute: () => {
    muted = !muted;
    sfx.pour(false);
    if (muted) window.speechSynthesis?.cancel();
    return muted;
  },
  /** Customer voice line for a mood: arrive | happy | neutral | angry | walkaway | end */
  say,
  setVoices: (on) => {
    voicesOn = on;
    if (!on) window.speechSynthesis?.cancel();
  },
  hush: () => window.speechSynthesis?.cancel(),
  voiceInfo,
  /** Call fn(voiceInfo) now and whenever the voice list changes. */
  onVoiceChange: (fn) => {
    voiceListeners.add(fn);
    fn(voiceInfo());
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
