/**
 * Generic Mamdani Fuzzy Inference System (FIS)
 * ============================================
 *
 * Pure JavaScript, zero dependencies (no Three.js, no DOM) so it can be
 * unit-tested and explained on its own.
 *
 * Pipeline (Mamdani):
 *   1. Fuzzification     crisp input  -> degree of membership in each term
 *   2. Rule evaluation   AND = min, OR = max  -> firing strength of each rule
 *   3. Implication       min (clip each rule's consequent MF at its strength)
 *   4. Aggregation       max over all clipped consequents
 *   5. Defuzzification   centroid, sampling the output universe at `step` units
 *
 * Config format (plain objects, JSON-serialisable):
 *
 *   {
 *     name: 'My FIS',
 *     operators: { and: 'min', or: 'max', implication: 'min',
 *                  aggregation: 'max', defuzzification: 'centroid' },
 *     resolution: 1,
 *     inputs: {
 *       varName: {
 *         label: 'Human label', unit: 's', range: [min, max],
 *         terms: {
 *           termName: { type: 'trapezoid', params: [a, b, c, d] },
 *           termName: { type: 'triangle',  params: [a, b, c] },
 *         },
 *       },
 *     },
 *     output: { name: 'outVar', label, unit, range, terms: { ... } },
 *     rules: [
 *       { id: 'R1', operator: 'AND',
 *         antecedents: [{ variable: 'varName', term: 'termName' }, ...],
 *         consequent: { variable: 'outVar', term: 'termName' } },
 *     ],
 *   }
 */

// ---------------------------------------------------------------------------
// 1. Membership functions
// ---------------------------------------------------------------------------

/**
 * Triangular MF with feet at a and c and peak at b (a <= b <= c).
 *
 *            1 |      /\
 *              |     /  \
 *            0 |____/    \____
 *                   a  b  c
 */
export function triangle(x, [a, b, c]) {
  if (x === b) return 1;
  if (x <= a || x >= c) return 0;
  if (x < b) return (x - a) / (b - a);
  return (c - x) / (c - b);
}

/**
 * Trapezoidal MF with feet at a and d and a plateau of 1 between b and c
 * (a <= b <= c <= d). "Shoulder" shapes are written with a === b
 * (left shoulder, e.g. [0, 0, 30, 90]) or c === d (right shoulder).
 *
 *            1 |     ______
 *              |    /      \
 *            0 |___/        \___
 *                  a  b    c  d
 */
export function trapezoid(x, [a, b, c, d]) {
  if (x >= b && x <= c) return 1; // plateau (also covers shoulders where a===b or c===d)
  if (x <= a || x >= d) return 0;
  if (x < b) return (x - a) / (b - a);
  return (d - x) / (d - c);
}

const MF_FUNCTIONS = { triangle, trapezoid };
const MF_ARITY = { triangle: 3, trapezoid: 4 };

/** Evaluate a membership-function config object `{ type, params }` at x. */
export function evaluateMF(mf, x) {
  const fn = MF_FUNCTIONS[mf.type];
  if (!fn) throw new Error(`Unknown membership function type "${mf.type}"`);
  return fn(x, mf.params);
}

// ---------------------------------------------------------------------------
// 2. Fuzzy operators
// ---------------------------------------------------------------------------

/** Fuzzy AND (t-norm): minimum. */
export const fuzzyAnd = (...degrees) => Math.min(...degrees);
/** Fuzzy OR (s-norm): maximum. */
export const fuzzyOr = (...degrees) => Math.max(...degrees);
/** Mamdani implication: min (clips the consequent MF at the firing strength). */
export const implicationMin = (strength, mu) => Math.min(strength, mu);
/** Aggregation: maximum. */
export const aggregateMax = (...degrees) => Math.max(...degrees);

const OPERATORS = { AND: fuzzyAnd, OR: fuzzyOr };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

/** Sample points of a universe [min, max] at the given step (inclusive). */
export function universe([min, max], step = 1) {
  const xs = [];
  const n = Math.round((max - min) / step);
  for (let i = 0; i <= n; i++) xs.push(min + i * step);
  return xs;
}

/** Human-readable text for a rule, e.g. "IF waitTime is long AND iceTemp is melted THEN satisfaction is angry". */
export function ruleToString(rule) {
  const ante = rule.antecedents
    .map((a) => `${a.variable} is ${a.term}`)
    .join(` ${rule.operator} `);
  return `IF ${ante} THEN ${rule.consequent.variable} is ${rule.consequent.term}`;
}

/**
 * Validate a FIS config and throw a descriptive error if anything is wrong.
 * Returns the config unchanged so it can be used inline.
 */
export function validateFIS(fis) {
  const checkVar = (name, v) => {
    if (!Array.isArray(v.range) || v.range.length !== 2 || v.range[0] >= v.range[1]) {
      throw new Error(`Variable "${name}" has an invalid range`);
    }
    for (const [term, mf] of Object.entries(v.terms)) {
      if (!MF_FUNCTIONS[mf.type]) throw new Error(`${name}.${term}: unknown MF type "${mf.type}"`);
      if (mf.params.length !== MF_ARITY[mf.type]) {
        throw new Error(`${name}.${term}: ${mf.type} needs ${MF_ARITY[mf.type]} params`);
      }
      for (let i = 1; i < mf.params.length; i++) {
        if (mf.params[i] < mf.params[i - 1]) {
          throw new Error(`${name}.${term}: params must be non-decreasing`);
        }
      }
    }
  };
  for (const [name, v] of Object.entries(fis.inputs)) checkVar(name, v);
  checkVar(fis.output.name, fis.output);

  for (const rule of fis.rules) {
    if (!OPERATORS[rule.operator]) throw new Error(`${rule.id}: unknown operator "${rule.operator}"`);
    for (const a of rule.antecedents) {
      const v = fis.inputs[a.variable];
      if (!v) throw new Error(`${rule.id}: unknown input variable "${a.variable}"`);
      if (!v.terms[a.term]) throw new Error(`${rule.id}: "${a.variable}" has no term "${a.term}"`);
    }
    if (rule.consequent.variable !== fis.output.name) {
      throw new Error(`${rule.id}: consequent must use output "${fis.output.name}"`);
    }
    if (!fis.output.terms[rule.consequent.term]) {
      throw new Error(`${rule.id}: output has no term "${rule.consequent.term}"`);
    }
  }
  return fis;
}

// ---------------------------------------------------------------------------
// Pipeline steps
// ---------------------------------------------------------------------------

/** Step 1 – fuzzify one crisp value against every term of a variable. */
export function fuzzify(variable, x) {
  const degrees = {};
  for (const [term, mf] of Object.entries(variable.terms)) {
    degrees[term] = evaluateMF(mf, x);
  }
  return degrees;
}

/** Linguistic label for a crisp value: the term in which it has the highest membership. */
export function dominantTerm(variable, x) {
  const degrees = fuzzify(variable, x);
  return Object.keys(degrees).reduce((best, t) => (degrees[t] > degrees[best] ? t : best));
}

/** Step 2 – firing strength of one rule given all fuzzified inputs. */
export function evaluateRule(rule, fuzzified) {
  const degrees = rule.antecedents.map((a) => fuzzified[a.variable][a.term]);
  return OPERATORS[rule.operator](...degrees);
}

/**
 * Steps 3 + 4 – implication (min/clip) and aggregation (max) over the sampled
 * output universe. Returns the sample points and the aggregated membership.
 */
export function aggregate(output, ruleResults, step = 1) {
  const xs = universe(output.range, step);
  const ys = xs.map((x) => {
    let mu = 0;
    for (const r of ruleResults) {
      if (r.strength <= 0) continue;
      const clipped = implicationMin(r.strength, evaluateMF(output.terms[r.consequent.term], x));
      mu = aggregateMax(mu, clipped);
    }
    return mu;
  });
  return { xs, ys };
}

/**
 * Step 5 – centroid defuzzification: sum(x * mu(x)) / sum(mu(x)).
 * Returns null when the aggregated set is empty (no rule fired).
 */
export function centroid(xs, ys) {
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += xs[i] * ys[i];
    den += ys[i];
  }
  return den === 0 ? null : num / den;
}

// ---------------------------------------------------------------------------
// Full inference
// ---------------------------------------------------------------------------

/**
 * Run the whole Mamdani pipeline and return a full trace (every intermediate
 * value) so the UI can explain exactly how the answer was reached.
 *
 * If no rule fires, the output universe midpoint is returned and
 * `fired === false` so the caller can show that the rule base had no opinion.
 *
 * An input marked `optional: true` in the config may be given as `null`, meaning
 * "not applicable". Its membership is then 0 in every term, so any AND rule that
 * needs it cannot fire (min with 0) and it adds nothing to an OR (max with 0).
 */
export function infer(fis, crispInputs) {
  const step = fis.resolution ?? 1;

  // Clamp crisp inputs to their universes.
  const crisp = {};
  for (const [name, v] of Object.entries(fis.inputs)) {
    const raw = crispInputs[name];
    if (raw === null && v.optional) {
      crisp[name] = null;
      continue;
    }
    if (typeof raw !== 'number' || Number.isNaN(raw)) {
      throw new Error(`Missing numeric crisp input "${name}"`);
    }
    crisp[name] = clamp(raw, v.range[0], v.range[1]);
  }

  // 1. Fuzzification (a not-applicable input belongs to no term)
  const fuzzified = {};
  for (const [name, v] of Object.entries(fis.inputs)) {
    fuzzified[name] =
      crisp[name] === null
        ? Object.fromEntries(Object.keys(v.terms).map((t) => [t, 0]))
        : fuzzify(v, crisp[name]);
  }

  // 2. Rule evaluation
  const rules = fis.rules.map((rule) => ({
    id: rule.id,
    text: ruleToString(rule),
    operator: rule.operator,
    antecedents: rule.antecedents.map((a) => ({
      ...a,
      degree: fuzzified[a.variable][a.term],
    })),
    consequent: rule.consequent,
    strength: evaluateRule(rule, fuzzified),
  }));

  // Strongest activation reaching each output term (for plotting the clipped shapes).
  const termActivation = {};
  for (const term of Object.keys(fis.output.terms)) termActivation[term] = 0;
  for (const r of rules) {
    termActivation[r.consequent.term] = Math.max(termActivation[r.consequent.term], r.strength);
  }

  // 3 + 4. Implication + aggregation
  const aggregated = aggregate(fis.output, rules, step);

  // 5. Defuzzification
  const c = centroid(aggregated.xs, aggregated.ys);
  const fired = c !== null;
  const [lo, hi] = fis.output.range;
  const output = fired ? c : (lo + hi) / 2;

  return { crisp, fuzzified, rules, termActivation, aggregated, output, fired };
}

/** Convenience: build a reusable FIS object with an `evaluate(inputs)` method. */
export function createFIS(config) {
  validateFIS(config);
  return {
    config,
    evaluate: (inputs) => infer(config, inputs),
  };
}
