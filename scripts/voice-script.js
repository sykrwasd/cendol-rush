// Prints a voice-recording script (PDF) for one or more characters, straight from personas.js.
//
//   npm run voice-script -- afiqah            -> voice-scripts/afiqah.pdf
//   npm run voice-script -- umar azhad        -> voice-scripts/umar-azhad.pdf
//
// Same layout as the original team script: a cover page with who is who and recording tips,
// then one page per character with every line and the file name to save it as.
// Needs Google Chrome (or Microsoft Edge) to render the PDF.
import { writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { PERSONAS, PERSONA_IDS } from '../src/game/personas.js';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const ids = process.argv.slice(2).map((s) => s.toLowerCase());
const unknown = ids.filter((id) => !PERSONAS[id]);
if (!ids.length || unknown.length) {
  console.error(`Usage: npm run voice-script -- <character> [...]\nCharacters: ${PERSONA_IDS.join(', ')}${unknown.length ? `\nUnknown: ${unknown.join(', ')}` : ''}`);
  process.exit(1);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const GROUPS = [
  ['order', 'Order', false],
  ['wait', 'Waiting too long', true],
  ['happy', 'Happy', false],
  ['soso', 'So-so', true],
  ['angry', 'Angry', false],
];
const total = ids.length * 15;
let page = 1;
const footer = () => `<div class="foot">Cendol Rush voice script &nbsp;|&nbsp; page ${page++}</div>`;

const cover = `
<section>
  <h1>Cendol Rush: Customer Voice Script</h1>
  <p class="intro">${ids.length} customer${ids.length > 1 ? 's' : ''}, 15 lines each, ${total} lines total. One page per person.</p>
  <table class="who">
    <tr><th>Name</th><th>Character</th><th>Voice direction</th></tr>
    ${ids.map((id) => `<tr><td><b>${esc(PERSONAS[id].name)}</b></td><td>${esc(PERSONAS[id].role)}</td><td>${esc(PERSONAS[id].about)}</td></tr>`).join('')}
  </table>
  <h3>Recording tips</h3>
  <ul>
    <li>Record one file per line, using the file name shown next to it.</li>
    <li>Keep each clip short (1-3 seconds) with no silence at the start or end.</li>
    <li>Exaggerate the emotion, since game voices sound flat if read normally.</li>
    <li>Record somewhere quiet. Phone voice recorder is fine; export as .mp3.</li>
    <li>Tick the box once the line is recorded.</li>
  </ul>
  ${footer()}
</section>`;

const pages = ids.map((id) => {
  const p = PERSONAS[id];
  const rows = GROUPS.map(([kind, label, tint]) =>
    p[kind].map((l, i) => `
      <tr class="${tint ? 'tint' : ''}">
        ${i === 0 ? `<td class="ev" rowspan="${p[kind].length}">${label}</td>` : ''}
        <td>${esc(l.text)}</td><td class="file">${esc(l.file)}.mp3</td><td></td>
      </tr>`).join('')).join('');
  return `
<section>
  <h2>${esc(p.name)}</h2>
  <p class="sub">${esc(p.role)} — ${esc(p.about)}</p>
  <table class="lines">
    <tr><th>Event</th><th>Line</th><th>File name</th><th class="done">Done</th></tr>
    ${rows}
  </table>
  ${footer()}
</section>`;
});

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 0; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; }
  section { position: relative; width: 210mm; height: 297mm; box-sizing: border-box; padding: 22mm 18mm; page-break-after: always; }
  h1 { color: #2e7d32; text-align: center; font-size: 26pt; margin: 0 0 6mm; }
  h2 { color: #2e7d32; font-size: 20pt; margin: 0 0 1mm; }
  h3 { font-size: 11pt; margin: 8mm 0 2mm; }
  .intro { font-size: 11pt; margin: 0 0 4mm; }
  .sub { font-style: italic; color: #555; font-size: 10pt; margin: 0 0 4mm; }
  table { border-collapse: collapse; width: 100%; font-size: 10.5pt; }
  th, td { border: 1px solid #b0b0b0; padding: 2.6mm 3mm; text-align: left; vertical-align: middle; }
  th { background: #c8e6c9; }
  .who td:first-child { width: 22%; } .who td:nth-child(2) { width: 30%; }
  .lines .ev { font-weight: bold; width: 17%; }
  .lines .file { font-family: 'Courier New', monospace; font-size: 8.5pt; color: #555; width: 27%; }
  .lines .done { width: 8%; }
  .lines tr.tint td { background: #f1f8e9; }
  ul { margin: 0; padding-left: 5mm; font-size: 10.5pt; line-height: 1.5; }
  .foot { position: absolute; right: 18mm; bottom: 12mm; font-size: 8pt; color: #777; }
</style></head><body>${cover}${pages.join('')}</body></html>`;

const outDir = join(root, 'voice-scripts');
mkdirSync(outDir, { recursive: true });
const name = ids.join('-');
const tmpHtml = join(tmpdir(), `cendol-voice-script-${name}.html`);
writeFileSync(tmpHtml, html);
const pdf = join(outDir, `${name}.pdf`);

const browsers = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'google-chrome',
];
const browser = browsers.find((b) => !b.includes('/') || existsSync(b));
const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, `file:///${tmpHtml.replace(/\\/g, '/')}`], { encoding: 'utf8' });
rmSync(tmpHtml, { force: true });
if (r.error || !existsSync(pdf)) {
  console.error('Could not render the PDF (needs Chrome or Edge).', r.error?.message ?? r.stderr);
  process.exit(1);
}
console.log(`Wrote voice-scripts/${name}.pdf (${ids.length} character${ids.length > 1 ? 's' : ''}, ${total} lines)`);
