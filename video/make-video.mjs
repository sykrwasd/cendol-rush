/**
 * Builds the project video: narration (Windows TTS) + recordings of the real game
 * (headless Chrome) + market slides, encoded with ffmpeg.
 *
 *   node video/make-video.mjs            -> video/out/cendol-rush-video.mp4 (+ .srt)
 *   node video/make-video.mjs --no-voice -> same video without narration (record your own voice over it)
 *
 * Needs: ffmpeg/ffprobe on PATH, Google Chrome (or Edge), Windows (for the System.Speech voice).
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, startServer } from './cdp.mjs';
import { speakToWav, mediaDuration } from './tts.mjs';
import { scenes } from './scenes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const BUILD = join(HERE, 'build');
const OUT = join(HERE, 'out');
const NO_VOICE = process.argv.includes('--no-voice');
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(','); // debug: render some scenes
const LEAD = 0.3; // seconds of silence before each scene's narration
const TAIL = 0.7; // seconds after it
const FPS = 30;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = (p) => p.replace(/\\/g, '/');

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + r.stderr);
}

mkdirSync(BUILD, { recursive: true });
mkdirSync(OUT, { recursive: true });
const todo = ONLY ? scenes.filter((s) => ONLY.includes(s.id)) : scenes;

// ---------------------------------------------------------------- 1. narration
console.log('1/4 narration');
for (const s of todo) {
  s.wav = join(BUILD, `${s.id}.wav`);
  const txt = s.wav.replace(/\.wav$/, '.txt');
  const cached = existsSync(s.wav) && existsSync(txt) && readFileSync(txt, 'utf8') === s.text;
  if (!cached) speakToWav(s.text, s.wav);
  s.speech = mediaDuration(s.wav);
  s.dur = LEAD + s.speech + TAIL;
  console.log(`   ${s.id.padEnd(9)} ${s.speech.toFixed(1)} s`);
}

// ---------------------------------------------------------------- 2. capture
console.log('2/4 capture (headless browser)');
const server = await startServer(ROOT, 5199);
const browser = await launch({ width: 1280, height: 720 });
process.on('exit', () => { browser.close(); server.stop(); }); // never leave Edge or Vite running
await browser.send('Page.enable');
await browser.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false });

let collector = null;
let totalFrames = 0;
browser.on('Page.screencastFrame', (p) => {
  totalFrames++;
  collector?.push({ ts: p.metadata.timestamp, data: p.data });
  browser.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
});
// Start the screencast once and never stop it: stopping and restarting it can leave the page
// waiting on an unacknowledged frame, which freezes rendering (requestAnimationFrame stops).
await browser.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1920, maxHeight: 1080 });

const HELPERS = `window.__v = {
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  key(code, down = true) { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code })); },
  press(code) { this.key(code); this.key(code, false); },
  async hold(code, ms) { this.key(code); await this.sleep(ms); this.key(code, false); },
  async until(fn, t = 60000) { const s = performance.now(); while (!fn()) { if (performance.now() - s > t) throw new Error('timeout'); await this.sleep(40); } },
  async scrollTo(sel, to, ms, relative = false) {           // smooth scroll of a container
    const el = document.querySelector(sel), from = el.scrollTop, target = relative ? from + to : to, s = performance.now();
    while (performance.now() - s < ms) { const k = (performance.now() - s) / ms; el.scrollTop = from + (target - from) * (0.5 - Math.cos(k * Math.PI) / 2); await this.sleep(16); }
    el.scrollTop = target;
  },
  async slide(name, from, to, ms) {                          // drag a sandbox slider
    const row = [...document.querySelectorAll('.sb-row')].find((r) => r.querySelector('code')?.textContent === name);
    const range = row.querySelector('input[type=range]'), s = performance.now();
    while (performance.now() - s < ms) { const k = (performance.now() - s) / ms; range.value = from + (to - from) * k; range.dispatchEvent(new Event('input')); await this.sleep(60); }
    range.value = to; range.dispatchEvent(new Event('input'));
  },
};`;

async function goto(url) {
  await browser.send('Page.navigate', { url });
  await sleep(2500); // scene, fonts and first frames
  await browser.evaluate(HELPERS);
}

async function screenshot(file) {
  const shot = await browser.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(file, Buffer.from(shot.data, 'base64'));
}

for (const s of todo) {
  const dir = join(BUILD, s.id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  process.stdout.write(`   ${s.id.padEnd(9)} `);

  if (s.type === 'slide') await goto(`${server.url}video/slides.html?s=${s.slide}`);
  else if (s.setup === 'app') await goto(server.url);
  else if (s.setup) {
    if (s.id === 'sandbox') await goto(server.url); // fresh page for the sandbox
    await browser.evaluate(s.setup);
    await sleep(500);
  }

  if (s.type !== 'live') {
    s.image = join(dir, 'still.png');
    await screenshot(s.image);
    console.log('still');
    continue;
  }

  // live: keep the frames the (always running) screencast sends while the scenario plays
  collector = [];
  const t0 = Date.now();
  const result = await browser.evaluate(s.run(s.speech));
  const elapsed = (Date.now() - t0) / 1000;
  await sleep(Math.max(0, s.dur - elapsed) * 1000 + 300);
  const frames = collector;
  collector = null;
  if (s.expect && !s.expect(result)) console.warn(`\n   ! ${s.id}: unexpected result ${JSON.stringify(result)} – narration may not match`);
  if (result) s.result = result;
  if (!frames.length) throw new Error(`no frames captured for ${s.id} (frames seen in total: ${totalFrames})`);

  // keep it at least as long as the recording, and the narration
  const span = frames[frames.length - 1].ts - frames[0].ts;
  s.dur = Math.max(s.dur, span + 0.1);
  const lines = [];
  frames.forEach((f, i) => {
    const name = `f${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(join(dir, name), Buffer.from(f.data, 'base64'));
    const next = frames[i + 1];
    const d = next ? next.ts - f.ts : Math.max(0.05, s.dur - (f.ts - frames[0].ts));
    lines.push(`file '${name}'`, `duration ${d.toFixed(4)}`);
  });
  lines.push(`file 'f${String(frames.length - 1).padStart(5, '0')}.jpg'`); // concat demuxer quirk
  s.list = join(dir, 'frames.txt');
  writeFileSync(s.list, lines.join('\n'));
  console.log(`${frames.length} frames over ${span.toFixed(1)} s${result ? ' · ' + JSON.stringify(result).slice(0, 90) : ''}`);
}
browser.close();
server.stop();

// ---------------------------------------------------------------- 3. encode scenes
console.log('3/4 encode');
const VF = `scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=${FPS},format=yuv420p`;
const AF = `adelay=${LEAD * 1000}|${LEAD * 1000},apad`;
for (const s of todo) {
  s.mp4 = join(BUILD, `${s.id}.mp4`);
  const video = s.type === 'live' ? ['-f', 'concat', '-safe', '0', '-i', s.list] : ['-loop', '1', '-framerate', String(FPS), '-i', s.image];
  const audio = NO_VOICE ? ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'] : ['-i', s.wav];
  ffmpeg([...video, ...audio, '-vf', VF, ...(NO_VOICE ? [] : ['-af', AF]), '-t', s.dur.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', String(FPS), '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', s.mp4]);
}

// ---------------------------------------------------------------- 4. join + subtitles
console.log('4/4 join');
const name = NO_VOICE ? 'cendol-rush-video-no-voice' : 'cendol-rush-video';
const listFile = join(BUILD, 'segments.txt');
writeFileSync(listFile, todo.map((s) => `file '${fwd(s.mp4)}'`).join('\n'));
const joined = join(BUILD, 'joined.mp4');
ffmpeg(['-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', joined]);

// subtitles: split each scene's narration into sentences, timed by length
const stamp = (t) => {
  const ms = Math.round(t * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
let t = 0;
let n = 1;
const srt = [];
for (const s of todo) {
  const parts = s.text.split(/(?<=[.!?])\s+/);
  const total = parts.reduce((a, p) => a + p.length, 0);
  let at = t + LEAD;
  for (const p of parts) {
    const d = (p.length / total) * s.speech;
    srt.push(String(n++), `${stamp(at)} --> ${stamp(at + d)}`, p, '');
    at += d;
  }
  t += mediaDuration(s.mp4);
}
const srtFile = join(OUT, `${name}.srt`);
writeFileSync(srtFile, srt.join('\n'));
const final = join(OUT, `${name}.mp4`);
ffmpeg(['-i', joined, '-i', srtFile, '-map', '0', '-map', '1', '-c', 'copy', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng', final]);
console.log(`\nDone: ${final} (${mediaDuration(final).toFixed(1)} s)\nSubtitles: ${srtFile}`);
