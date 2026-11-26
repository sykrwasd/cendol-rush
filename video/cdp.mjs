// Minimal Chrome DevTools Protocol client (Node 22 has a global WebSocket).
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Chrome is preferred: Edge on this PC throttles automated pages to ~1 fps after ~20 s
// (even a blank page), which freezes the recording. CENDOL_BROWSER overrides the choice.
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export const BROWSER = process.env.CENDOL_BROWSER ?? (existsSync(CHROME) ? CHROME : EDGE);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ port = 9333, width = 1280, height = 720, headless = true } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'cendol-browser-'));
  const args = [
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars',
    '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    // a headless window counts as "not visible": without these Edge throttles it and
    // requestAnimationFrame stops after ~20 s
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling',
    ...(process.env.CENDOL_GL ? [`--use-angle=${process.env.CENDOL_GL}`] : []),
    'about:blank',
  ];
  if (headless && process.env.CENDOL_HEADLESS !== '0') args.unshift('--headless=new');
  else args.unshift('--window-position=-3000,-3000'); // real window, parked off-screen
  const proc = spawn(BROWSER, args, { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 50; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (targets.find((t) => t.type === 'page')) break; } catch { /* not up yet */ }
    await sleep(200);
  }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id); pending.delete(m.id);
      m.error ? rej(new Error(m.error.message)) : res(m.result);
    } else if (m.method) (listeners.get(m.method) ?? []).forEach((fn) => fn(m.params));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const on = (method, fn) => { if (!listeners.has(method)) listeners.set(method, []); listeners.get(method).push(fn); };
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const close = () => { try { ws.close(); } catch {} proc.kill(); };
  return { send, on, evaluate, close };
}

/** Start a Vite dev server for the game on its own port and wait until it answers. */
export async function startServer(root, port = 5199) {
  const proc = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' });
  const url = `http://localhost:${port}/`;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) return { url, stop: () => proc.kill() }; } catch { /* not up yet */ }
    await sleep(200);
  }
  proc.kill();
  throw new Error('Vite dev server did not start');
}
