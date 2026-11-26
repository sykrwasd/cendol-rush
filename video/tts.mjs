// Text-to-speech with the built-in Windows voice (System.Speech), written to a WAV file.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

export function speakToWav(text, wavPath, { voice = 'Microsoft Zira Desktop', rate = 0 } = {}) {
  const txt = wavPath.replace(/\.wav$/, '.txt');
  writeFileSync(txt, text, 'utf8'); // pass text via a file: no quoting problems
  const ps = `
    Add-Type -AssemblyName System.Speech
    $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
    try { $s.SelectVoice('${voice}') } catch {}
    $s.Rate = ${rate}
    $s.SetOutputToWaveFile('${wavPath.replace(/'/g, "''")}')
    $s.Speak([IO.File]::ReadAllText('${txt.replace(/'/g, "''")}'))
    $s.Dispose()`;
  const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('TTS failed: ' + r.stderr);
}

export function mediaDuration(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return parseFloat(r.stdout);
}
