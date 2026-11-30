/**
 * Sandbox mode: four sliders drive the FIS live, with the explanation panel
 * underneath, so the fuzzy logic can be tested without playing.
 */
import { FuzzyPanel } from './fuzzyPanel.js';
import { dominantTerm } from '../fuzzy/engine.js';
import { TERM_COLORS } from './mfChart.js';

/**
 * A typical value for a fuzzy term: the peak of a triangle, or the middle of a
 * trapezoid's flat top (e.g. waitTime short (0,0,30,90) -> 15 s).
 */
export function termCentre({ type, params }, step = 1) {
  const x = type === 'triangle' ? params[1] : (params[1] + params[2]) / 2;
  return Math.round(x / step) * step;
}

const PRESETS = [
  { name: 'Test 1 · clearly happy', v: { waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1, condimentMatch: null } },
  { name: 'Test 2 · clearly angry', v: { waitTime: 250, gulaAccuracy: 30, santanAccuracy: 40, iceTemp: 9, condimentMatch: null } },
  { name: 'Angry bowl + condiments right (R24)', v: { waitTime: 250, gulaAccuracy: 30, santanAccuracy: 40, iceTemp: 9, condimentMatch: 100 } },
  { name: 'Perfect bowl, condiments forgotten (R25)', v: { waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1, condimentMatch: 0 } },
  { name: 'Perfect bowl, half the condiments (R26)', v: { waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1, condimentMatch: 50 } },
  { name: 'Partial · neutral', v: { waitTime: 100, gulaAccuracy: 75, santanAccuracy: 70, iceTemp: 5, condimentMatch: null } },
  { name: 'Fast but melted', v: { waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 9, condimentMatch: null } },
  { name: 'Okay wait · cool ice', v: { waitTime: 120, gulaAccuracy: 100, santanAccuracy: 100, iceTemp: 5, condimentMatch: null } },
];

export class Sandbox {
  constructor(root, config, evaluate) {
    this.root = root;
    this.config = config;
    this.evaluate = evaluate;
    this.values = { ...PRESETS[0].v };

    root.innerHTML = `
      <div class="sb-wrap">
        <header class="sb-header">
          <div>
            <h1>Fuzzy Logic Sandbox</h1>
            <p>Move the sliders to run the Mamdani inference live. Every number below comes straight from the engine.</p>
          </div>
          <button class="btn ghost" data-act="back">← Back to menu</button>
        </header>
        <div class="sb-controls"></div>
        <div class="sb-presets"></div>
        <div class="sb-panel"></div>
      </div>`;

    const controls = root.querySelector('.sb-controls');
    this.inputs = {};
    this.lastNumber = {}; // remembers an optional input's value while it is "n/a"
    for (const [name, v] of Object.entries(config.inputs)) {
      const step = v.range[1] - v.range[0] > 50 ? 1 : 0.1;
      const row = document.createElement('div');
      row.className = 'sb-row';
      row.innerHTML = `
        <span class="sb-name">${v.label} <code>${name}</code>
          ${v.optional ? '<label class="sb-na"><input type="checkbox"> not applicable (no request)</label>' : ''}</span>
        <input type="range" min="${v.range[0]}" max="${v.range[1]}" step="${step}">
        <span class="sb-val"><input type="number" min="${v.range[0]}" max="${v.range[1]}" step="${step}"> ${v.unit}</span>`;
      const na = row.querySelector('.sb-na input');
      const range = row.querySelector('input[type=range]');
      const num = row.querySelector('input[type=number]');
      this.lastNumber[name] = (v.range[0] + v.range[1]) / 2;
      const set = (val) => {
        this.values[name] = Math.min(v.range[1], Math.max(v.range[0], Number(val) || 0));
        this.lastNumber[name] = this.values[name];
        this.refresh();
      };
      range.addEventListener('input', () => set(range.value));
      num.addEventListener('change', () => set(num.value));
      na?.addEventListener('change', () => {
        this.values[name] = na.checked ? null : this.lastNumber[name];
        this.refresh();
      });
      // one quick button per fuzzy category (short / okay / long ...) that jumps to its centre
      const cats = document.createElement('div');
      cats.className = 'sb-cats';
      const catButtons = {};
      for (const [term, mf] of Object.entries(v.terms)) {
        const at = +termCentre(mf, step).toFixed(1);
        const b = document.createElement('button');
        b.className = 'sb-cat';
        b.style.setProperty('--c', TERM_COLORS[term] ?? '#6b3a1e');
        b.innerHTML = '<b></b><small></small>';
        b.querySelector('b').textContent = term[0].toUpperCase() + term.slice(1);
        b.querySelector('small').textContent = `${at}${v.unit === '%' ? '%' : ' ' + v.unit}`;
        b.title = `Set ${name} to ${at} ${v.unit} (the centre of "${term}")`;
        b.addEventListener('click', () => set(at)); // also switches an "n/a" input back on
        cats.appendChild(b);
        catButtons[term] = b;
      }
      row.appendChild(cats);
      this.inputs[name] = { range, num, na, catButtons, variable: v };
      controls.appendChild(row);
    }

    const presets = root.querySelector('.sb-presets');
    for (const p of PRESETS) {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = p.name;
      b.addEventListener('click', () => {
        this.values = { ...p.v };
        this.refresh();
      });
      presets.appendChild(b);
    }

    this.panel = new FuzzyPanel(root.querySelector('.sb-panel'), config);
    root.querySelector('[data-act="back"]').addEventListener('click', () => this.onBack?.());
  }

  refresh() {
    for (const [name, { range, num, na, catButtons, variable }] of Object.entries(this.inputs)) {
      const off = this.values[name] === null;
      if (!off) this.lastNumber[name] = this.values[name];
      range.value = off ? this.lastNumber[name] : this.values[name];
      num.value = off ? '' : this.values[name];
      range.disabled = num.disabled = off;
      if (na) na.checked = off;
      // highlight the category the current value belongs to most
      const current = off ? null : dominantTerm(variable, this.values[name]);
      for (const [term, b] of Object.entries(catButtons)) b.classList.toggle('on', term === current);
    }
    const trace = this.evaluate(this.values);
    const v = this.values;
    this.panel.update(
      trace,
      `Sandbox · waitTime=${v.waitTime}s, gulaAccuracy=${v.gulaAccuracy}%, santanAccuracy=${v.santanAccuracy}%, iceTemp=${v.iceTemp}°C, condimentMatch=${v.condimentMatch === null ? 'n/a (no request)' : v.condimentMatch + '%'}`,
    );
  }

  show() {
    this.root.classList.remove('hidden');
    requestAnimationFrame(() => this.refresh());
  }

  hide() {
    this.root.classList.add('hidden');
  }
}
