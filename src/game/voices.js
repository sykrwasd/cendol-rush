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

/** Is this clip recorded? */
export const hasVoice = (file) => available.has(file);

/** Call fn(status) now and whenever the clip list is (re)loaded. */
export function onVoiceStatus(fn) {
  listeners.add(fn);
  fn(voiceStatus());
}

export function setVoicesEnabled(on) {
  enabled = on;
  if (!on) stopVoice();
}

/** A line is talking, or about to (queued with a short delay, e.g. an order after the door chime). */
const active = (c) => !!c && (c.pending || (!c.audio.ended && !c.audio.paused));

/** Is someone saying (or about to say) a line that outranks one of this priority? */
export function voiceBusy(priority) {
  return active(current) && current.priority >= priority;
}

export function stopVoice() {
  if (current) {
    current.audio.pause();
    current = null;
  }
}

/**
 * Play a clip by file name (without .mp3).
 * @param opts.force  play even when in-game voices are switched off (e.g. the character roster)
 * @param opts.onEnd  called when the clip finishes or is cut off
 * @returns the playing Audio, or null if it is missing, muted or outranked by a line already playing
 */
export function playVoice(file, priority = PRIORITY.order, { muted = false, delay = 0, force = false, onEnd } = {}) {
  if ((!enabled && !force) || muted || !file || !available.has(file)) return null;
  if (active(current) && current.priority > priority) return null;
  stopVoice();
  const audio = new Audio(`voices/${file}.mp3`);
  audio.volume = 1;
  if (onEnd) {
    let done = false;
    const finish = () => { if (!done) { done = true; onEnd(); } }; // browsers fire both at the end
    audio.addEventListener('ended', finish);
    audio.addEventListener('pause', finish); // also when another line cuts it off
  }
  const entry = { audio, priority, pending: delay > 0 };
  current = entry;
  const start = () => {
    entry.pending = false;
    audio.play().catch(() => {}); // autoplay may be blocked before the first click
  };
  if (delay) setTimeout(() => current === entry && start(), delay);
  else start();
  return audio;
}
