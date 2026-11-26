/**
 * Fuzzy explanation panel ("logic transparency").
 * Renders a full inference trace from the engine:
 *   1. every input's MF graph with the crisp value and its degrees
 *   2. all rules with antecedent degrees, operator working and firing strength
 *   3. the aggregated output shape with the centroid
 */
import { drawInputChart, drawOutputChart, TERM_COLORS } from './mfChart.js';
import { dominantTerm } from '../fuzzy/engine.js';

const fmt = (n, d = 2) => (Number.isInteger(n) ? String(n) : n.toFixed(d));
const outputLabel = (config, value) => dominantTerm(config.output, value);

export class FuzzyPanel {
  /**
   * @param {HTMLElement} root  element to render into
   * @param {object} config     FIS config (inputs, output, rules)
   */
  constructor(root, config) {
    this.root = root;
    this.config = config;
    this.root.classList.add('fz');
    this.root.innerHTML = `
      <div class="fz-head">
        <div>
          <h2>Fuzzy inference explanation</h2>
          <div class="fz-sub"></div>
        </div>
        <div class="fz-result"></div>
      </div>
      <section>
        <h3><span class="fz-step">1</span> Fuzzification <small>crisp input → degree of membership μ</small></h3>
        <div class="fz-inputs"></div>
      </section>
      <section>
        <h3><span class="fz-step">2</span> Rule evaluation <small>AND = min · OR = max</small></h3>
        <table class="fz-rules">
          <thead><tr><th>Rule</th><th>Antecedent (IF)</th><th>Consequent (THEN)</th><th>Working</th><th>Strength</th></tr></thead>
          <tbody></tbody>
        </table>
      </section>
      <section>
        <h3><span class="fz-step">3</span> Implication, aggregation &amp; defuzzification
          <small>clip (min) · combine (max) · centroid, sampled every 1 unit</small></h3>
        <canvas class="fz-out"></canvas>
        <div class="fz-note"></div>
      </section>`;

    this.sub = root.querySelector('.fz-sub');
    this.result = root.querySelector('.fz-result');
    this.inputsEl = root.querySelector('.fz-inputs');
    this.tbody = root.querySelector('.fz-rules tbody');
    this.outCanvas = root.querySelector('.fz-out');
    this.note = root.querySelector('.fz-note');

    this.inputCanvases = {};
    this.inputCaptions = {};
    for (const [name, v] of Object.entries(config.inputs)) {
      const card = document.createElement('figure');
      card.className = 'fz-card';
      card.innerHTML = `<figcaption><b>${v.label}</b> <code>${name}</code> <span></span></figcaption><canvas></canvas>`;
      this.inputsEl.appendChild(card);
      this.inputCanvases[name] = card.querySelector('canvas');
      this.inputCaptions[name] = card.querySelector('figcaption span');
    }

    // Redraw the canvases at the new size when the window changes.
    let pending = 0;
    window.addEventListener('resize', () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        if (this.last && this.root.offsetParent !== null) this.update(...this.last);
      });
    });
  }

  /** @param {object} trace result of infer(); @param {string} subtitle context line */
  update(trace, subtitle = '') {
    const { config } = this;
    this.last = [trace, subtitle];
    this.sub.textContent = subtitle;

    // Result badge
    const label = outputLabel(config, trace.output);
    this.result.innerHTML = `
      <div class="fz-score" style="--c:${TERM_COLORS[label]}">${trace.output.toFixed(1)}</div>
      <div><div class="fz-score-label">${config.output.label}</div>
      <div class="fz-score-term" style="color:${TERM_COLORS[label]}">${label}</div></div>`;

    // 1. Inputs
    // Size charts to their containers (fallbacks for when the panel is not laid out yet)
    for (const [name, v] of Object.entries(config.inputs)) {
      const x = trace.crisp[name];
      const d = trace.fuzzified[name];
      const cw = this.inputCanvases[name].parentElement.clientWidth - 18;
      drawInputChart(this.inputCanvases[name], v, x, d, cw > 200 ? cw : 340, 170);
      this.inputCaptions[name].textContent = x === null ? '= n/a (not applicable, μ = 0 for every term)' : `= ${fmt(x, 1)} ${v.unit}`;
    }

    // 2. Rules
    this.tbody.innerHTML = '';
    for (const r of trace.rules) {
      const tr = document.createElement('tr');
      const fired = r.strength > 0;
      if (fired) tr.className = 'fired';
      const ante = r.antecedents
        .map((a) => `<span class="${a.degree > 0 ? 'on' : ''}">${a.variable} is <b>${a.term}</b></span>`)
        .join(` <em>${r.operator}</em> `);
      const op = r.operator === 'AND' ? 'min' : 'max';
      const working = `${op}(${r.antecedents.map((a) => fmt(a.degree)).join(', ')})`;
      tr.innerHTML = `
        <td><b>${r.id}</b></td>
        <td>${ante}</td>
        <td><span class="term" style="--c:${TERM_COLORS[r.consequent.term]}">${r.consequent.term}</span></td>
        <td><code>${working}</code></td>
        <td class="num"><div class="bar"><i style="width:${r.strength * 100}%"></i></div>${r.strength.toFixed(2)}</td>`;
      this.tbody.appendChild(tr);
    }

    // 3. Output
    const ow = this.outCanvas.parentElement.clientWidth - 4;
    drawOutputChart(this.outCanvas, config.output, trace, ow > 200 ? ow : 700, 230);
    const firedCount = trace.rules.filter((r) => r.strength > 0).length;
    const act = Object.entries(trace.termActivation)
      .map(([t, a]) => `${t} ${a.toFixed(2)}`)
      .join(' · ');
    this.note.innerHTML = trace.fired
      ? `${firedCount} of ${trace.rules.length} rules fired. Consequents clipped at: ${act}.
         Centroid = Σ x·μ(x) / Σ μ(x) over x = 0, 1, …, 100 → <b>${trace.output.toFixed(2)}</b> (${label}).`
      : `<b>No rule fired</b> for this input combination, so the aggregated set is empty.
         The engine falls back to the universe midpoint (${trace.output}). This exposes a gap in the rule base.`;
  }
}
