import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  triangle,
  trapezoid,
  fuzzyAnd,
  fuzzyOr,
  fuzzify,
  evaluateRule,
  aggregate,
  centroid,
  infer,
  universe,
  validateFIS,
  ruleToString,
} from '../src/fuzzy/engine.js';
import {
  cendolConfig,
  evaluateSatisfaction,
  pourAccuracy,
  iceTemperature,
  condimentMatch,
  NO_CONDIMENT_REQUEST,
} from '../src/fuzzy/cendolFIS.js';

const strengths = (trace) => Object.fromEntries(trace.rules.map((r) => [r.id, r.strength]));
// The original cases have no condiment request: condimentMatch = null (not applicable).
const ev = (inputs) => evaluateSatisfaction({ condimentMatch: NO_CONDIMENT_REQUEST, ...inputs });
const firedRules = (trace) => trace.rules.filter((r) => r.strength > 0).map((r) => r.id);

describe('triangle membership function', () => {
  const p = [60, 120, 180];
  it('is 0 at and beyond the feet', () => {
    expect(triangle(60, p)).toBe(0);
    expect(triangle(180, p)).toBe(0);
    expect(triangle(0, p)).toBe(0);
    expect(triangle(300, p)).toBe(0);
  });
  it('is 1 at the peak', () => {
    expect(triangle(120, p)).toBe(1);
  });
  it('is linear on both slopes', () => {
    expect(triangle(90, p)).toBeCloseTo(0.5);
    expect(triangle(150, p)).toBeCloseTo(0.5);
    expect(triangle(100, p)).toBeCloseTo(40 / 60);
  });
});

describe('trapezoid membership function', () => {
  it('handles a normal trapezoid', () => {
    const p = [10, 20, 30, 40];
    expect(trapezoid(10, p)).toBe(0);
    expect(trapezoid(15, p)).toBeCloseTo(0.5);
    expect(trapezoid(20, p)).toBe(1);
    expect(trapezoid(25, p)).toBe(1);
    expect(trapezoid(30, p)).toBe(1);
    expect(trapezoid(35, p)).toBeCloseTo(0.5);
    expect(trapezoid(40, p)).toBe(0);
  });
  it('handles a left shoulder (a === b): waitTime.short = (0,0,30,90)', () => {
    const p = [0, 0, 30, 90];
    expect(trapezoid(0, p)).toBe(1);
    expect(trapezoid(30, p)).toBe(1);
    expect(trapezoid(60, p)).toBeCloseTo(0.5);
    expect(trapezoid(90, p)).toBe(0);
  });
  it('handles a right shoulder (c === d): accuracy.perfect = (80,95,100,100)', () => {
    const p = [80, 95, 100, 100];
    expect(trapezoid(80, p)).toBe(0);
    expect(trapezoid(87.5, p)).toBeCloseTo(0.5);
    expect(trapezoid(95, p)).toBe(1);
    expect(trapezoid(100, p)).toBe(1);
  });
});

describe('fuzzy operators', () => {
  it('AND is min', () => {
    expect(fuzzyAnd(0.3, 0.8)).toBe(0.3);
    expect(fuzzyAnd(1, 0.6, 0.9)).toBe(0.6);
    expect(fuzzyAnd(0, 1)).toBe(0);
  });
  it('OR is max', () => {
    expect(fuzzyOr(0.3, 0.8)).toBe(0.8);
    expect(fuzzyOr(0, 0.2, 0.1)).toBe(0.2);
    expect(fuzzyOr(0, 0)).toBe(0);
  });
  it('rule evaluation uses the right operator', () => {
    const fz = { a: { x: 0.4 }, b: { y: 0.7 } };
    const ante = [
      { variable: 'a', term: 'x' },
      { variable: 'b', term: 'y' },
    ];
    expect(evaluateRule({ operator: 'AND', antecedents: ante }, fz)).toBe(0.4);
    expect(evaluateRule({ operator: 'OR', antecedents: ante }, fz)).toBe(0.7);
  });
});

describe('fuzzification of the cendol variables', () => {
  it('waitTime = 100 s', () => {
    const d = fuzzify(cendolConfig.inputs.waitTime, 100);
    expect(d.short).toBe(0);
    expect(d.okay).toBeCloseTo(2 / 3);
    expect(d.long).toBe(0);
  });
  it('accuracy = 85 % is partly close and partly perfect', () => {
    const d = fuzzify(cendolConfig.inputs.gulaAccuracy, 85);
    expect(d.off).toBe(0);
    expect(d.close).toBeCloseTo(0.25);
    expect(d.perfect).toBeCloseTo(1 / 3);
  });
  it('iceTemp = 3.5 °C overlaps icy and cool', () => {
    const d = fuzzify(cendolConfig.inputs.iceTemp, 3.5);
    expect(d.icy).toBeCloseTo(0.25);
    expect(d.cool).toBeCloseTo(0.25);
    expect(d.melted).toBe(0);
  });
});

describe('implication, aggregation and centroid', () => {
  it('samples the output universe at 1-unit steps', () => {
    const xs = universe([0, 100], 1);
    expect(xs.length).toBe(101);
    expect(xs[0]).toBe(0);
    expect(xs[100]).toBe(100);
  });
  it('clips the consequent at the firing strength (min implication)', () => {
    const { xs, ys } = aggregate(
      cendolConfig.output,
      [{ strength: 0.5, consequent: { term: 'neutral' } }],
      1,
    );
    expect(ys[50]).toBe(0.5); // peak of neutral is clipped to 0.5
    expect(ys[40]).toBe(0.5); // neutral(40) = 0.5
    expect(ys[35]).toBeCloseTo(0.25);
    expect(ys[90]).toBe(0);
    expect(centroid(xs, ys)).toBeCloseTo(50, 10); // symmetric shape
  });
  it('aggregates overlapping consequents with max', () => {
    const { ys } = aggregate(
      cendolConfig.output,
      [
        { strength: 0.3, consequent: { term: 'neutral' } },
        { strength: 0.8, consequent: { term: 'happy' } },
      ],
      1,
    );
    expect(ys[50]).toBeCloseTo(0.3);
    expect(ys[62]).toBeCloseTo(0.3); // max(min(.3, neutral=.4), min(.8, happy=.1)) = 0.3
    expect(ys[70]).toBeCloseTo(0.5); // max(min(.3, 0), min(.8, happy=.5)) = 0.5
    expect(ys[90]).toBeCloseTo(0.8); // happy plateau clipped at 0.8
  });
  it('returns null centroid when nothing fired', () => {
    expect(centroid([0, 1, 2], [0, 0, 0])).toBeNull();
  });
});

describe('full inference – hand-checked cases', () => {
  it('case 1: wait 20 s, gula 95 %, santan 95 %, ice 1 °C  ->  clearly happy', () => {
    const t = ev({ waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1 });
    // Fuzzification
    expect(t.fuzzified.waitTime).toEqual({ short: 1, okay: 0, long: 0 });
    expect(t.fuzzified.gulaAccuracy).toEqual({ off: 0, close: 0, perfect: 1 });
    expect(t.fuzzified.iceTemp).toEqual({ icy: 1, cool: 0, melted: 0 });
    // Only R2 and R5 fire, both fully
    expect(firedRules(t)).toEqual(['R2', 'R5']);
    expect(strengths(t).R2).toBe(1);
    expect(strengths(t).R5).toBe(1);
    // Aggregated set = happy trapezoid (60,80,100,100) unclipped.
    // sum(mu)   = sum_{k=1..19} k/20 + 21          = 9.5 + 21 = 30.5
    // sum(x*mu) = sum_{k=1..19} (60+k)k/20 + sum_{80..100} x = 693.5 + 1890 = 2583.5
    // centroid  = 2583.5 / 30.5 = 84.7049...
    expect(t.fired).toBe(true);
    expect(t.output).toBeCloseTo(2583.5 / 30.5, 6);
    expect(t.output).toBeCloseTo(84.70, 2);
  });

  it('case 2: wait 250 s, gula 30 %, santan 40 %, ice 9 °C  ->  clearly angry', () => {
    const t = ev({ waitTime: 250, gulaAccuracy: 30, santanAccuracy: 40, iceTemp: 9 });
    expect(t.fuzzified.waitTime.long).toBe(1);
    expect(t.fuzzified.gulaAccuracy.off).toBe(1);
    expect(t.fuzzified.santanAccuracy.off).toBe(1); // 40 is the end of the plateau
    expect(t.fuzzified.iceTemp.melted).toBe(1);
    // R1 (long AND melted) and R4 (off OR off) fire fully
    expect(firedRules(t)).toEqual(['R1', 'R4']);
    expect(strengths(t).R1).toBe(1);
    expect(strengths(t).R4).toBe(1);
    // Aggregated set = angry trapezoid (0,0,20,40) unclipped.
    // sum(mu)   = 21 + 9.5 = 30.5
    // sum(x*mu) = sum_{0..20} x + sum_{j=1..19} (40-j)j/20 = 210 + 256.5 = 466.5
    // centroid  = 466.5 / 30.5 = 15.2951...
    expect(t.output).toBeCloseTo(466.5 / 30.5, 6);
    expect(t.output).toBeCloseTo(15.30, 2);
  });

  it('case 3: partial memberships – wait 100 s, gula 75 %, santan 70 %, ice 5 °C -> neutral 50', () => {
    const t = ev({ waitTime: 100, gulaAccuracy: 75, santanAccuracy: 70, iceTemp: 5 });
    const s = strengths(t);
    expect(s.R3).toBeCloseTo(2 / 3); // min(close=0.75, okay=0.667)
    expect(s.R6).toBe(1); // min(cool=1, close=1)
    expect(s.R16).toBeCloseTo(0.75); // min(gula close=0.75, santan close=1)
    expect(firedRules(t)).toEqual(['R3', 'R6', 'R14', 'R16', 'R17', 'R18']); // all neutral
    expect(t.termActivation).toEqual({ angry: 0, neutral: 1, happy: 0 });
    expect(t.output).toBeCloseTo(50, 10);
  });

  it('case 4: mixed consequents – fast but melted ice blends happy and neutral', () => {
    const t = ev({ waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 9 });
    const s = strengths(t);
    expect(s.R5).toBe(1); // short AND gula perfect -> happy
    expect(s.R8).toBe(1); // melted AND gula perfect -> neutral
    expect(s.R13).toBe(1); // melted AND santan perfect -> neutral
    expect(s.R2).toBe(0); // ice is not icy
    expect(firedRules(t)).toEqual(['R5', 'R8', 'R13']);
    // Independent brute-force centroid of max(neutral, happy)
    let num = 0;
    let den = 0;
    for (let x = 0; x <= 100; x++) {
      const mu = Math.max(triangle(x, [30, 50, 70]), trapezoid(x, [60, 80, 100, 100]));
      num += x * mu;
      den += mu;
    }
    expect(t.output).toBeCloseTo(num / den, 10);
    expect(t.output).toBeGreaterThan(50);
    expect(t.output).toBeLessThan(84.7);
  });

  it('the former rule-base gap is now covered: perfect syrups, okay wait, cool ice', () => {
    // With only R1–R9 no rule fired here. R14 (okay AND cool -> neutral) and
    // R19 (okay AND perfect AND perfect -> happy) now cover it.
    const t = ev({ waitTime: 120, gulaAccuracy: 100, santanAccuracy: 100, iceTemp: 5 });
    expect(t.fired).toBe(true);
    expect(firedRules(t)).toEqual(['R14', 'R19']);
    expect(t.output).toBeGreaterThan(50);
    expect(t.output).toBeLessThan(84.7);
  });

  it('engine returns the universe midpoint with fired=false when no rule fires', () => {
    const tiny = {
      inputs: { x: { range: [0, 10], terms: { low: { type: 'triangle', params: [0, 0, 5] }, high: { type: 'triangle', params: [5, 10, 10] } } } },
      output: { name: 'y', range: [0, 100], terms: { a: { type: 'triangle', params: [0, 0, 100] } } },
      rules: [{ id: 'R1', operator: 'AND', antecedents: [{ variable: 'x', term: 'low' }], consequent: { variable: 'y', term: 'a' } }],
    };
    const t = infer(tiny, { x: 8 });
    expect(t.fired).toBe(false);
    expect(t.output).toBe(50);
  });

  it('rule base is complete: every combination of input terms fires at least one rule', () => {
    // Core point of each term (where its membership is 1)
    const core = {
      waitTime: { short: 15, okay: 120, long: 255 },
      gulaAccuracy: { off: 20, close: 70, perfect: 97 },
      santanAccuracy: { off: 20, close: 70, perfect: 97 },
      iceTemp: { icy: 1, cool: 5, melted: 9 },
    };
    const uncovered = [];
    for (const [w, wv] of Object.entries(core.waitTime))
      for (const [g, gv] of Object.entries(core.gulaAccuracy))
        for (const [s, sv] of Object.entries(core.santanAccuracy))
          for (const [i, iv] of Object.entries(core.iceTemp)) {
            const t = ev({ waitTime: wv, gulaAccuracy: gv, santanAccuracy: sv, iceTemp: iv });
            if (!t.fired) uncovered.push(`${w}/${g}/${s}/${i}`);
          }
    expect(uncovered).toEqual([]); // all 81 combinations covered
  });

  // ~21k points; the 81-combination test above is the actual proof, this is a spot check.
  it('no point on a grid over the whole input space leaves the output empty', { timeout: 30000 }, () => {
    let empty = 0;
    for (let w = 0; w <= 300; w += 20)
      for (let g = 0; g <= 100; g += 10)
        for (let s = 0; s <= 100; s += 10)
          for (let i = 0; i <= 10; i += 1)
            if (!ev({ waitTime: w, gulaAccuracy: g, santanAccuracy: s, iceTemp: i }).fired) empty++;
    expect(empty).toBe(0);
  });

  it('R24: requested condiments added -> happy, hand-checked against the angry case', () => {
    // Same bad bowl as case 2, but every requested condiment was added (condimentMatch = 100).
    const t = ev({ waitTime: 250, gulaAccuracy: 30, santanAccuracy: 40, iceTemp: 9, condimentMatch: 100 });
    expect(t.fuzzified.condimentMatch).toEqual({ none: 0, partial: 0, full: 1 });
    // R27 (full AND long) and R28 (full AND melted) add neutral: right condiments, poor service
    expect(firedRules(t)).toEqual(['R1', 'R4', 'R24', 'R27', 'R28']);
    expect(t.termActivation).toEqual({ angry: 1, neutral: 1, happy: 1 });
    // angry (0,0,20,40) and happy (60,80,100,100) are mirror images about x = 50 and neutral
    // (30,50,70) is symmetric about 50, so with all three at strength 1 the centroid is exactly 50.
    expect(t.output).toBeCloseTo(50, 10);
  });

  it('R25: requested condiments missing -> angry, hand-checked against the happy case', () => {
    // Same perfect bowl as case 1, but the customer's condiments were left out (condimentMatch = 0).
    const t = ev({ waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1, condimentMatch: 0 });
    expect(t.fuzzified.condimentMatch).toEqual({ none: 1, partial: 0, full: 0 });
    // R29 (none AND both syrups perfect -> neutral) also fires: "good bowl, but where's my durian?"
    expect(firedRules(t)).toEqual(['R2', 'R5', 'R25', 'R29']);
    // happy (R2, R5) and angry (R25) at strength 1 mirror each other, and neutral is symmetric
    // about 50 too, so the centroid stays at exactly 50.
    expect(t.output).toBeCloseTo(50, 10);
  });

  it('no condiment request (null = not applicable) fires none of R24–R26', () => {
    const t = ev({ waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1, condimentMatch: NO_CONDIMENT_REQUEST });
    expect(t.crisp.condimentMatch).toBeNull();
    expect(t.fuzzified.condimentMatch).toEqual({ none: 0, partial: 0, full: 0 });
    expect(strengths(t).R24).toBe(0);
    expect(strengths(t).R25).toBe(0);
    expect(strengths(t).R26).toBe(0);
    expect(t.output).toBeCloseTo(2583.5 / 30.5, 6); // unchanged from case 1
  });

  it('R26: half the requested condiments -> neutral, blended with the happy case', () => {
    const t = ev({ waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1, condimentMatch: 50 });
    expect(t.fuzzified.condimentMatch).toEqual({ none: 0, partial: 1, full: 0 });
    expect(firedRules(t)).toEqual(['R2', 'R5', 'R26', 'R30']); // R30: partial AND short -> happy
    // Aggregated set = max(neutral, happy) at full strength: brute-force centroid
    let num = 0;
    let den = 0;
    for (let x = 0; x <= 100; x++) {
      const mu = Math.max(triangle(x, [30, 50, 70]), trapezoid(x, [60, 80, 100, 100]));
      num += x * mu;
      den += mu;
    }
    expect(t.output).toBeCloseTo(num / den, 10);
    // sits between "forgot them all" (R25, 50) and "all added" (R24, 84.7)
    expect(t.output).toBeGreaterThan(50);
    expect(t.output).toBeLessThan(84.7);
  });

  it('R27: condiments right but a long wait -> blend of happy and neutral', () => {
    // Long wait, perfect syrups, icy ice, all condiments added
    const t = ev({ waitTime: 250, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1, condimentMatch: 100 });
    expect(firedRules(t)).toEqual(['R2', 'R15', 'R20', 'R24', 'R27']);
    expect(t.termActivation).toEqual({ angry: 0, neutral: 1, happy: 1 });
    // Aggregated set = max(neutral, happy): same shape as case 4
    let num = 0;
    let den = 0;
    for (let x = 0; x <= 100; x++) {
      const mu = Math.max(triangle(x, [30, 50, 70]), trapezoid(x, [60, 80, 100, 100]));
      num += x * mu;
      den += mu;
    }
    expect(t.output).toBeCloseTo(num / den, 10); // 71.11
  });

  it('R31: half the condiments on melted ice -> angry pulls the score down', () => {
    const base = { waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 9 };
    const none = ev({ ...base, condimentMatch: null });
    const half = ev({ ...base, condimentMatch: 50 });
    expect(strengths(half).R31).toBe(1);
    expect(half.output).toBeLessThan(none.output);
  });

  it('R24 lifts a good bowl but only fires when the request is fully met', () => {
    const base = { waitTime: 100, gulaAccuracy: 75, santanAccuracy: 70, iceTemp: 5 }; // neutral 50 (case 3)
    const half = ev({ ...base, condimentMatch: 50 }); // partial = 1, full = 0
    expect(half.rules.find((r) => r.id === 'R24').strength).toBe(0);
    expect(half.rules.find((r) => r.id === 'R26').strength).toBe(1); // neutral, so still 50
    expect(half.output).toBeCloseTo(50, 10);
    const missing = ev({ ...base, condimentMatch: 0 }); // none = 1 -> R25 pulls it down
    expect(missing.output).toBeLessThan(50);
    const most = ev({ ...base, condimentMatch: 70 }); // full = 0.5
    expect(most.rules.find((r) => r.id === 'R24').strength).toBeCloseTo(0.5);
    expect(most.output).toBeGreaterThan(50);
  });

  it('only inputs marked optional may be null (not applicable)', () => {
    expect(cendolConfig.inputs.condimentMatch.optional).toBe(true);
    expect(() => ev({ waitTime: null, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1 })).toThrow(/waitTime/);
  });

  it('clamps crisp inputs to their universes', () => {
    const t = infer(cendolConfig, { waitTime: 999, gulaAccuracy: -5, santanAccuracy: 120, iceTemp: 3, condimentMatch: 150 });
    expect(t.crisp).toEqual({ waitTime: 300, gulaAccuracy: 0, santanAccuracy: 100, iceTemp: 3, condimentMatch: 100 });
  });
});

describe('config and helpers', () => {
  it('cendol config is valid and has 31 uniquely numbered rules', () => {
    expect(() => validateFIS(cendolConfig)).not.toThrow();
    expect(cendolConfig.rules.length).toBeGreaterThanOrEqual(20);
    expect(cendolConfig.rules.map((r) => r.id)).toEqual(Array.from({ length: 31 }, (_, i) => `R${i + 1}`));
    expect(ruleToString(cendolConfig.rules[3])).toBe(
      'IF gulaAccuracy is off OR santanAccuracy is off THEN satisfaction is angry',
    );
  });
  it('no rule is redundant (subsumed by a more general rule with the same consequent)', () => {
    // AND rule A is redundant if another rule B with the same consequent needs only a subset of
    // A's conditions: min over more conditions can never beat min over fewer, so B >= A always.
    // An OR rule B makes A redundant if A needs any one of B's conditions.
    const key = (a) => `${a.variable}.${a.term}`;
    const redundant = [];
    for (const a of cendolConfig.rules) {
      if (a.operator !== 'AND') continue;
      const aSet = new Set(a.antecedents.map(key));
      for (const b of cendolConfig.rules) {
        if (a === b || a.consequent.term !== b.consequent.term) continue;
        const bKeys = b.antecedents.map(key);
        const subsumes = b.operator === 'AND' ? bKeys.every((k) => aSet.has(k)) : bKeys.some((k) => aSet.has(k));
        if (subsumes) redundant.push(`${a.id} is covered by ${b.id}`);
      }
    }
    expect(redundant).toEqual([]);
  });
  it('rejects a rule that references an unknown term', () => {
    const bad = structuredClone(cendolConfig);
    bad.rules[0].antecedents[0].term = 'eternal';
    expect(() => validateFIS(bad)).toThrow(/no term "eternal"/);
  });
  it('condimentMatch scores requested condiments that were added', () => {
    expect(condimentMatch([], [])).toBeNull(); // nothing requested -> not applicable
    expect(condimentMatch([], ['durian'])).toBe(NO_CONDIMENT_REQUEST);
    expect(condimentMatch(['durian', 'sagu'], [])).toBe(0); // forgot them all -> R25
    expect(condimentMatch(['durian'], ['durian'])).toBe(100);
    expect(condimentMatch(['durian', 'sagu'], ['durian'])).toBe(50);
    expect(condimentMatch(['durian', 'sagu'], ['sagu', 'durian'])).toBe(100);
    expect(condimentMatch(['durian', 'sagu'], ['durian', 'sagu', 'pulut'])).toBe(50); // extra one costs
    expect(condimentMatch(['pulut'], ['durian'])).toBe(0);
  });
  it('pourAccuracy follows 100 - |poured - ordered| / 50 * 100', () => {
    expect(pourAccuracy(50, 50)).toBe(100);
    expect(pourAccuracy(55, 50)).toBe(90);
    expect(pourAccuracy(40, 50)).toBe(80);
    expect(pourAccuracy(0, 60)).toBe(0); // clamped
  });
  it('ice warms 0.04 °C per second', () => {
    expect(iceTemperature(0)).toBe(0);
    expect(iceTemperature(100)).toBeCloseTo(4);
    expect(iceTemperature(1000)).toBe(10);
  });
  it('fis-config.json is in sync with the source config', () => {
    const json = JSON.parse(readFileSync(new URL('../fis-config.json', import.meta.url), 'utf8'));
    expect(json).toEqual(JSON.parse(JSON.stringify(cendolConfig)));
  });
});
