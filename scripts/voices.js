// Prepares the recorded customer voices for the game.
//
//   npm run voices
//
// 1. Put recordings in voices-raw/ (any format: mp3, m4a, wav, ogg, aac, …), named as in the
//    voice script, e.g. akif_angry_1.m4a. Sub-folders (voices-raw/akif/…), letter case and
//    double extensions from phones (thaqif_order_1.m4a.mp4, akif_order_1.mp3.mpeg) are all fine.
// 2. Each one is trimmed (silence at both ends), volume-levelled and saved as
//    public/voices/<name>.mp3. Needs ffmpeg on PATH.
// 3. public/voices/manifest.json lists the clips that exist; the game only plays those.
// MP3s already in public/voices/ are kept as they are.
import { readdirSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PERSONAS, PERSONA_IDS, allVoiceFiles } from '../src/game/personas.js';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const RAW = join(root, 'voices-raw');
const OUT = join(root, 'public', 'voices');
const AUDIO = new Set(['.mp3', '.mpeg', '.mpga', '.mp2', '.caf', '.aif', '.aiff', '.m4a', '.wav', '.ogg', '.oga', '.opus', '.aac', '.webm', '.mp4', '.3gp', '.amr', '.flac', '.wma']);
mkdirSync(RAW, { recursive: true });
mkdirSync(OUT, { recursive: true });

const expected = allVoiceFiles();
const wanted = new Set(expected);
/** Audio files in a folder and its sub-folders, as paths relative to that folder. */
const list = (dir, sub = '') =>
  readdirSync(join(dir, sub), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? list(dir, join(sub, e.name)) : AUDIO.has(extname(e.name).toLowerCase()) ? [join(sub, e.name)] : []);
/** "azhad/Thaqif_Order_1.m4a.mp4" -> "thaqif_order_1" (strips every audio extension). */
const keyOf = (f) => {
  let name = basename(f);
  while (AUDIO.has(extname(name).toLowerCase())) name = name.slice(0, -extname(name).length);
  return name.toLowerCase().trim().replace(/[\s-]+/g, '_');
};

// trim leading/trailing silence, level the loudness, mono 44.1 kHz MP3
const FILTER = [
  'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05',
  'areverse',
  'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12',
  'areverse',
  'loudnorm=I=-16:TP=-1.5:LRA=11',
].join(',');

let converted = 0;
const unknown = [];
for (const f of list(RAW)) {
  const key = keyOf(f);
  if (!wanted.has(key)) { unknown.push(`voices-raw/${f}`); continue; }
  const src = join(RAW, f);
  const dst = join(OUT, `${key}.mp3`);
  if (existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs) continue; // up to date
  const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', src, '-af', FILTER, '-ac', '1', '-ar', '44100', '-b:a', '128k', dst], { encoding: 'utf8' });
  if (r.error) { console.error('ffmpeg not found: install it, or put ready-made MP3s straight into public/voices/'); process.exit(1); }
  if (r.status !== 0) { console.error(`! could not convert ${f}: ${r.stderr.trim()}`); continue; }
  converted++;
}
for (const f of list(OUT)) if (!wanted.has(keyOf(f))) unknown.push(`public/voices/${f}`);

const have = expected.filter((name) => existsSync(join(OUT, `${name}.mp3`)));
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ files: have }, null, 2) + '\n');

console.log(`Converted ${converted} new recording(s). ${have.length} of ${expected.length} clips ready.\n`);
const haveSet = new Set(have);
for (const id of PERSONA_IDS) {
  const mine = expected.filter((n) => n.startsWith(`${id}_`));
  const missing = mine.filter((n) => !haveSet.has(n));
  const p = PERSONAS[id];
  console.log(`${missing.length ? '…' : '✓'} ${p.name.padEnd(7)} ${String(mine.length - missing.length).padStart(2)}/${mine.length}${missing.length ? '  missing: ' + missing.map((n) => n.slice(id.length + 1)).join(', ') : ''}`);
}
if (unknown.length) {
  console.log('\nThese files do not match any line in the script (check the name):');
  unknown.forEach((f) => console.log('  ' + f));
}
