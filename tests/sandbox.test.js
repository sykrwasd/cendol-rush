import { describe, it, expect } from 'vitest';
import { termCentre } from '../src/ui/sandbox.js';
import { cendolConfig } from '../src/fuzzy/cendolFIS.js';
import { dominantTerm } from '../src/fuzzy/engine.js';

describe('sandbox category buttons', () => {
  it('jump to the centre of each category', () => {
    const t = cendolConfig.inputs;
    expect(termCentre(t.waitTime.terms.short)).toBe(15); // trapezoid (0,0,30,90): middle of 0..30
    expect(termCentre(t.waitTime.terms.okay)).toBe(120); // triangle peak
    expect(termCentre(t.waitTime.terms.long)).toBe(255);
    expect(termCentre(t.iceTemp.terms.icy, 0.1)).toBeCloseTo(1);
    expect(termCentre(t.iceTemp.terms.melted, 0.1)).toBeCloseTo(9);
  });

  it('every button lands fully inside its own category', () => {
    for (const [name, v] of Object.entries(cendolConfig.inputs)) {
      const step = v.range[1] - v.range[0] > 50 ? 1 : 0.1;
      for (const [term, mf] of Object.entries(v.terms)) {
        expect(dominantTerm(v, termCentre(mf, step)), `${name}.${term}`).toBe(term);
      }
    }
  });
});
