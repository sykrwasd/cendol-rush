/**
 * 2D canvas charts for membership functions and the aggregated output.
 * Drawn at devicePixelRatio (min 2) so screenshots stay crisp in a report.
 */
import { evaluateMF } from '../fuzzy/engine.js';

// Semantic colours per term: good = pandan green, middle = amber, bad = chilli red.
export const TERM_COLORS = {
  short: '#3f8f3a', icy: '#2f8fb8', perfect: '#3f8f3a', happy: '#3f8f3a',
  okay: '#d99a1e', close: '#d99a1e', cool: '#d99a1e', neutral: '#d99a1e',
  long: '#c2412d', off: '#c2412d', melted: '#c2412d', angry: '#c2412d',
  full: '#3f8f3a', partial: '#d99a1e', none: '#c2412d',
};
const colorFor = (term, i) => TERM_COLORS[term] ?? ['#c2412d', '#d99a1e', '#3f8f3a'][i % 3];

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const PAD = { l: 38, r: 14, t: 26, b: 30 };

function setup(canvas, cssW, cssH) {
  const dpr = Math.max(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, cssW, cssH);
  return ctx;
}

function axes(ctx, w, h, range, unit) {
  const [lo, hi] = range;
  const pw = w - PAD.l - PAD.r;
  const ph = h - PAD.t - PAD.b;
  const sx = (x) => PAD.l + ((x - lo) / (hi - lo)) * pw;
  const sy = (y) => PAD.t + (1 - y) * ph;

  ctx.strokeStyle = '#e7dfc9';
  ctx.lineWidth = 1;
  ctx.font = `10px ${FONT}`;
  ctx.fillStyle = '#6d5a48';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const y of [0, 0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(PAD.l, sy(y));
    ctx.lineTo(w - PAD.r, sy(y));
    ctx.stroke();
    ctx.fillText(y.toFixed(1), PAD.l - 5, sy(y));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const ticks = 5;
  for (let i = 0; i <= ticks; i++) {
    const x = lo + ((hi - lo) * i) / ticks;
    ctx.fillText(`${+x.toFixed(1)}`, sx(x), h - PAD.b + 5);
  }
  ctx.textAlign = 'right';
  ctx.fillText(unit ? `(${unit})` : '', w - PAD.r, h - 12);
  ctx.textAlign = 'left';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('μ', 6, 9);

  ctx.strokeStyle = '#8a7660';
  ctx.beginPath();
  ctx.moveTo(PAD.l, PAD.t);
  ctx.lineTo(PAD.l, sy(0));
  ctx.lineTo(w - PAD.r, sy(0));
  ctx.stroke();
  return { sx, sy, pw, ph };
}

function plotMF(ctx, mf, range, sx, sy, color, { fill = false, clipAt = 1, dashed = false, width = 2 } = {}) {
  const [lo, hi] = range;
  const step = (hi - lo) / 400;
  ctx.beginPath();
  ctx.moveTo(sx(lo), sy(0));
  for (let x = lo; x <= hi + 1e-9; x += step) {
    ctx.lineTo(sx(x), sy(Math.min(clipAt, evaluateMF(mf, x))));
  }
  ctx.lineTo(sx(hi), sy(0));
  if (fill) {
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.setLineDash(dashed ? [4, 3] : []);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.setLineDash([]);
}

function legend(ctx, terms, w, extra = {}) {
  ctx.font = `bold 11px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  let x = PAD.l;
  terms.forEach((term, i) => {
    const label = extra[term] !== undefined ? `${term} ${extra[term]}` : term;
    ctx.fillStyle = colorFor(term, i);
    ctx.fillRect(x, 9, 10, 10);
    ctx.fillStyle = '#3b2a1c';
    ctx.fillText(label, x + 14, 14);
    x += ctx.measureText(label).width + 30;
  });
  void w;
}

/**
 * Draw an input variable: every term's MF, a vertical line at the crisp value,
 * and a dot at the membership degree where the line crosses each term.
 */
export function drawInputChart(canvas, variable, crisp, degrees, cssW = 340, cssH = 170) {
  const ctx = setup(canvas, cssW, cssH);
  const { sx, sy } = axes(ctx, cssW, cssH, variable.range, variable.unit);
  const terms = Object.keys(variable.terms);

  terms.forEach((t, i) => plotMF(ctx, variable.terms[t], variable.range, sx, sy, colorFor(t, i), { fill: true }));
  legend(ctx, terms, cssW, Object.fromEntries(terms.map((t) => [t, `μ=${degrees[t].toFixed(2)}`])));

  if (crisp !== undefined && crisp !== null) {
    const x = sx(crisp);
    ctx.strokeStyle = '#2b1a0e';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(x, PAD.t - 4);
    ctx.lineTo(x, sy(0));
    ctx.stroke();
    ctx.setLineDash([]);

    terms.forEach((t, i) => {
      const d = degrees[t];
      if (d <= 0) return;
      ctx.strokeStyle = colorFor(t, i);
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD.l, sy(d));
      ctx.lineTo(x, sy(d));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = colorFor(t, i);
      ctx.beginPath();
      ctx.arc(x, sy(d), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    ctx.fillStyle = '#2b1a0e';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = x > cssW - 70 ? 'right' : 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${crisp.toFixed(1)}${variable.unit}`, x + (ctx.textAlign === 'left' ? 4 : -4), sy(0) - 2);
  }
}

/**
 * Draw the output: each term's MF as a dashed outline, the clipped consequents,
 * the aggregated (max) shape filled, and the centroid marked.
 */
export function drawOutputChart(canvas, output, trace, cssW = 700, cssH = 220) {
  const ctx = setup(canvas, cssW, cssH);
  const { sx, sy } = axes(ctx, cssW, cssH, output.range, output.unit);
  const terms = Object.keys(output.terms);

  // Original MFs (dashed) and clipped consequents
  terms.forEach((t, i) => {
    const c = colorFor(t, i);
    plotMF(ctx, output.terms[t], output.range, sx, sy, c, { dashed: true, width: 1.2 });
    const a = trace.termActivation[t];
    if (a > 0) plotMF(ctx, output.terms[t], output.range, sx, sy, c, { clipAt: a, width: 1.5 });
  });

  // Aggregated shape (from the engine's own samples)
  const { xs, ys } = trace.aggregated;
  ctx.beginPath();
  ctx.moveTo(sx(xs[0]), sy(0));
  xs.forEach((x, i) => ctx.lineTo(sx(x), sy(ys[i])));
  ctx.lineTo(sx(xs[xs.length - 1]), sy(0));
  ctx.closePath();
  ctx.fillStyle = 'rgba(107, 58, 30, 0.35)';
  ctx.fill();
  ctx.strokeStyle = '#6b3a1e';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  legend(ctx, terms, cssW, Object.fromEntries(terms.map((t) => [t, `clip=${trace.termActivation[t].toFixed(2)}`])));

  // Centroid
  const cx = sx(trace.output);
  ctx.strokeStyle = trace.fired ? '#1d4fa8' : '#888';
  ctx.lineWidth = 2.5;
  ctx.setLineDash(trace.fired ? [] : [6, 4]);
  ctx.beginPath();
  ctx.moveTo(cx, PAD.t - 6);
  ctx.lineTo(cx, sy(0) + 4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = trace.fired ? '#1d4fa8' : '#888';
  ctx.beginPath();
  ctx.moveTo(cx, sy(0) + 1);
  ctx.lineTo(cx - 6, sy(0) + 10);
  ctx.lineTo(cx + 6, sy(0) + 10);
  ctx.closePath();
  ctx.fill();
  // Label in a pill so it never collides with the aggregated outline
  ctx.font = `bold 12px ${FONT}`;
  const label = trace.fired ? `centroid = ${trace.output.toFixed(2)}` : `no rule fired → ${trace.output}`;
  const tw = ctx.measureText(label).width + 12;
  const right = cx > cssW - tw - 20;
  const lx = right ? cx - 8 - tw : cx + 8;
  const ly = PAD.t + 14;
  ctx.fillStyle = 'rgba(255,253,246,0.95)';
  ctx.strokeStyle = trace.fired ? '#1d4fa8' : '#888';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(lx, ly, tw, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = trace.fired ? '#1d4fa8' : '#666';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + 6, ly + 10.5);
}

