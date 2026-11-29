import './style.css';
import { createScene } from './game/scene.js';
import { createStall } from './game/stall.js';
import { CustomerManager } from './game/customers.js';
import { Game } from './game/game.js';
import { setupInput } from './game/input.js';
import { sfx } from './game/sfx.js';
import { loadVoices, playVoice, stopVoice, setVoicesEnabled, onVoiceStatus, PRIORITY } from './game/voices.js';
import { HUD } from './ui/hud.js';
import { OrderBubbles } from './ui/orderBubbles.js';
import { FuzzyPanel } from './ui/fuzzyPanel.js';
import { Sandbox } from './ui/sandbox.js';
import { CharacterRoster } from './ui/characters.js';
import { allVoiceFiles } from './game/personas.js';
import { cendolConfig, evaluateSatisfaction } from './fuzzy/cendolFIS.js';

const $ = (id) => document.getElementById(id);

// ---------- 3D world ----------
const world = createScene($('stage'));
const stall = createStall(world.scene);
const hud = new HUD();

let game; // assigned below (bubbles need a select callback that references it)
const bubbles = new OrderBubbles($('bubbles'), world.camera, (c) => game.select(c));
const customers = new CustomerManager(world.scene, {
  onArriveAtCounter: (c) => {
    bubbles.add(c);
    sfx.arrive(); // "ding-dong" + curious chirp
    // then the character says their order, e.g. Akif "Bang, cendol durian satu!"
    playVoice(c.orderLine?.file, PRIORITY.order, { muted: sfx.isMuted(), delay: 600 });
  },
  onWalkAway: (c) => {
    bubbles.walkAway(c);
    sfx.walkaway();
  },
});

// ---------- screens ----------
const screens = {
  start: $('screen-start'),
  sandbox: $('screen-sandbox'),
  characters: $('screen-characters'),
  pause: $('screen-pause'),
  end: $('screen-end'),
  fuzzy: $('fuzzy-modal'),
};
const showScreen = (name) => {
  for (const [k, el] of Object.entries(screens)) el.classList.toggle('hidden', k !== name);
  // A focused button would also "click" on Space/Enter, which are game keys.
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
};

const fuzzyPanel = new FuzzyPanel($('fuzzy-panel'), cendolConfig);
const sandbox = new Sandbox(screens.sandbox, cendolConfig, evaluateSatisfaction);

const prefs = { autoPanel: true };
const syncAutoPanel = (v) => {
  prefs.autoPanel = v;
  $('opt-autopanel').checked = v;
  $('opt-autopanel-2').checked = v;
};
$('opt-autopanel').addEventListener('change', (e) => syncAutoPanel(e.target.checked));
$('opt-autopanel-2').addEventListener('change', (e) => syncAutoPanel(e.target.checked));

// recorded customer voices (public/voices/, listed by `npm run voices`)
$('opt-voices').addEventListener('change', (e) => setVoicesEnabled(e.target.checked));
onVoiceStatus(({ recorded }) => {
  $('voice-status').textContent = recorded
    ? `${recorded} of ${allVoiceFiles().length} voice clips recorded`
    : 'No voice clips yet: customers chirp instead. Add recordings to public/voices and run npm run voices.';
});
loadVoices();

let paused = false;
let mode = 'menu'; // menu | sandbox | playing | ended

function setPaused(p, screen = 'pause') {
  paused = p;
  if (p) {
    if (screen === 'pause') stopVoice(); // let a reaction finish under the fuzzy panel
    input.releaseAll();
    game.stopPouring();
    showScreen(screen);
  } else {
    showScreen(null);
  }
}

function openFuzzy() {
  const r = game.lastResult;
  $('fuzzy-panel').classList.toggle('hidden', !r);
  $('fuzzy-empty').classList.toggle('hidden', !!r);
  if (mode === 'playing') setPaused(true, 'fuzzy');
  else showScreen('fuzzy');
  if (r) {
    const i = r.inputs;
    requestAnimationFrame(() =>
      fuzzyPanel.update(
        r.trace,
        `Customer #${r.customer} · ordered gula ${r.order.gula} ml / santan ${r.order.santan} ml · ` +
          `poured gula ${r.poured.gula.toFixed(1)} ml / santan ${r.poured.santan.toFixed(1)} ml · ` +
          `condiments asked ${r.order.condiments.join(', ') || 'none'} / added ${r.added.join(', ') || 'none'} · ` +
          `waitTime ${i.waitTime.toFixed(1)} s · gulaAccuracy ${i.gulaAccuracy.toFixed(1)} % · ` +
          `santanAccuracy ${i.santanAccuracy.toFixed(1)} % · iceTemp ${i.iceTemp.toFixed(2)} °C · condimentMatch ${i.condimentMatch === null ? 'n/a (no request)' : i.condimentMatch.toFixed(0) + ' %'}`,
      ),
    );
  }
}

function closeFuzzy() {
  if (mode === 'playing') setPaused(false);
  else if (mode === 'ended') showScreen('end');
  else showScreen('start');
}

function startDay() {
  sfx.unlock();
  mode = 'playing';
  paused = false;
  showScreen(null);
  hud.show(true);
  hud.setLast('');
  game.start();
}

function toMenu() {
  if (mode === 'characters') roster.hide(); // stops any voice still playing
  mode = 'menu';
  paused = false;
  game.stop();
  game.reset();
  hud.show(false);
  showScreen('start');
}

function renderStars(stars) {
  let s = '';
  for (let i = 1; i <= 5; i++) {
    if (stars >= i) s += '★';
    else if (stars >= i - 0.5) s += '<span style="position:relative">☆<span style="position:absolute;left:0;width:50%;overflow:hidden">★</span></span>';
    else s += '<span class="dim">★</span>';
  }
  return s;
}

game = new Game({
  stall,
  customers,
  bubbles,
  hud,
  onServed: () => {
    if (prefs.autoPanel) setTimeout(() => mode === 'playing' && !paused && openFuzzy(), 650);
  },
  onEnd: (s) => {
    mode = 'ended';
    hud.show(false);
    bubbles.clear();
    $('end-stars').innerHTML = renderStars(s.stars);
    $('end-stats').innerHTML = `
      <div><b>RM ${s.money.toFixed(2)}</b><span>Total earnings (tips RM ${s.tips.toFixed(2)})</span></div>
      <div><b>${s.avg === null ? '–' : s.avg.toFixed(1)}</b><span>Average satisfaction (FIS)</span></div>
      <div><b>${s.served}</b><span>Customers served</span></div>
      <div><b>${s.walkAways}</b><span>Walked away (queue full)</span></div>`;
    showScreen('end');
  },
});

// ---------- input ----------
const input = setupInput({
  dom: world.renderer.domElement,
  camera: world.camera,
  pickables: () => (mode === 'playing' && !paused ? [...stall.pickables, ...customers.pickables()] : []),
  onHover: (o) => stall.setHover(o && o.userData.action ? o : null),
  onAction: (action, down, payload) => {
    if (down) sfx.unlock();
    // global keys
    if (down && action === 'mute') {
      const muted = sfx.toggleMute();
      if (muted) stopVoice();
      return hud.toast(muted ? 'Sound off 🔇' : 'Sound on 🔊');
    }
    if (down && action === 'fuzzy') {
      if (!screens.fuzzy.classList.contains('hidden')) return closeFuzzy();
      if (mode === 'playing' || mode === 'ended') return openFuzzy();
      return;
    }
    if (down && (action === 'escape' || action === 'enter')) {
      if (!screens.fuzzy.classList.contains('hidden')) return closeFuzzy();
      if (action === 'escape' && mode === 'playing') return setPaused(!paused);
      if (action === 'escape' && (mode === 'sandbox' || mode === 'characters')) return toMenu();
      return;
    }
    if (down && action === 'pause') {
      if (mode === 'playing' && screens.fuzzy.classList.contains('hidden')) setPaused(!paused);
      return;
    }
    if (mode !== 'playing' || paused) return;
    if (action === 'selectCustomer') return game.select(payload);
    game.action(action, down);
  },
});

// ---------- buttons ----------
$('btn-play').addEventListener('click', startDay);
$('btn-again').addEventListener('click', startDay);
$('btn-menu').addEventListener('click', toMenu);
$('btn-quit').addEventListener('click', toMenu);
$('btn-resume').addEventListener('click', () => setPaused(false));
$('btn-pause').addEventListener('click', () => setPaused(true));
$('btn-fuzzy').addEventListener('click', openFuzzy);
$('btn-close-fuzzy').addEventListener('click', closeFuzzy);
$('btn-sandbox').addEventListener('click', () => {
  mode = 'sandbox';
  showScreen('sandbox');
  sandbox.show();
});
sandbox.onBack = toMenu;

// character roster: 3D avatars + their recorded voices
const roster = new CharacterRoster(screens.characters, { isMuted: () => sfx.isMuted(), onBack: toMenu });
$('btn-characters').addEventListener('click', () => {
  sfx.unlock();
  mode = 'characters';
  showScreen('characters');
  roster.show();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'playing' && !paused) setPaused(true);
});

// ---------- main loop ----------
let last = performance.now();
let t = 0;
function frame() {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.05); // clamp big frame gaps
  last = now;
  t += dt;
  if (mode === 'playing' && !paused) game.update(dt, t);
  else if (mode === 'playing') bubbles.update(game.time, game.selected);
  stall.update(dt, t);
  world.update(dt, t);
  if (mode === 'characters') roster.update(dt, t);
  world.render();
  requestAnimationFrame(frame);
}
showScreen('start');
frame();

// Handy for demos: window.cendol.fis.evaluate({...}) in the console
window.cendol = { fis: { config: cendolConfig, evaluate: evaluateSatisfaction }, game, world, roster };
