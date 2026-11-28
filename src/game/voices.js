/**
 * Plays the recorded customer voice clips from public/voices/.
 *
 * Which clips exist is listed in public/voices/manifest.json, written by `npm run voices`.
 * Clips that are not recorded yet are skipped silently, so recordings can be added a few
 * at a time. Only one customer talks at once; a higher-priority line interrupts a lower one.
 */
export const PRIORITY = { wait: 1, order: 2, reaction: 3 };

let available = new Set();
let enabled = true;
let current = null; // { audio, priority }
const listeners = new Set();

/** Load the list of recorded clips. Safe to call when there is none yet. */
export async function loadVoices() {
  try {
    const res = await fetch('voices/manifest.json', { cache: 'no-store' });
    const json = await res.json(); // the dev server answers missing files with HTML -> throws
    available = new Set(json.files ?? []);
  } catch {
    available = new Set();
  }
  listeners.forEach((fn) => fn(voiceStatus()));
  return available.size;
}

export const voiceStatus = () => ({ recorded: available.size, enabled });

/** Call fn(status) now and whenever the clip list is (re)loaded. */
export function onVoiceStatus(fn) {
  listeners.add(fn);
  fn(voiceStatus());
}

export function setVoicesEnabled(on) {
  enabled = on;
  if (!on) stopVoice();
}

export function stopVoice() {
  if (current) {
    current.audio.pause();
    current = null;
  }
}

/**
 * Play a clip by file name (without .mp3).
 * @returns true if it plays, false if it is missing, muted or outranked by a line already playing
 */
export function playVoice(file, priority = PRIORITY.order, { muted = false, delay = 0 } = {}) {
  if (!enabled || muted || !file || !available.has(file)) return false;
  if (current && !current.audio.ended && !current.audio.paused && current.priority > priority) return false;
  stopVoice();
  const audio = new Audio(`voices/${file}.mp3`);
  audio.volume = 1;
  current = { audio, priority };
  const start = () => audio.play().catch(() => {}); // autoplay may be blocked before the first click
  if (delay) setTimeout(() => current?.audio === audio && start(), delay);
  else start();
  return true;
}
