/**
 * Cendol Rush – customer satisfaction FIS
 * =======================================
 *
 * Plain config objects only. The generic engine in ./engine.js does the maths.
 * Also exports the helpers that turn gameplay events into crisp inputs.
 */
import { createFIS, clamp } from './engine.js';

const trap = (a, b, c, d) => ({ type: 'trapezoid', params: [a, b, c, d] });
const tri = (a, b, c) => ({ type: 'triangle', params: [a, b, c] });

const accuracyTerms = () => ({
  off: trap(0, 0, 40, 60),
  close: tri(50, 70, 90),
  perfect: trap(80, 95, 100, 100),
});

const rule = (id, operator, antecedents, term) => ({
  id,
  operator,
  antecedents: antecedents.map(([variable, t]) => ({ variable, term: t })),
  consequent: { variable: 'satisfaction', term },
});

export const cendolConfig = {
  name: 'Cendol Rush – Customer Satisfaction',
  type: 'mamdani',
  operators: {
    and: 'min',
    or: 'max',
    implication: 'min',
    aggregation: 'max',
    defuzzification: 'centroid',
  },
  resolution: 1, // output universe sampled at 1-unit steps for the centroid

  inputs: {
    waitTime: {
      label: 'Wait time',
      unit: 's',
      range: [0, 300],
      terms: {
        short: trap(0, 0, 30, 90),
        okay: tri(60, 120, 180),
        long: trap(150, 210, 300, 300),
      },
    },
    gulaAccuracy: {
      label: 'Gula melaka accuracy',
      unit: '%',
      range: [0, 100],
      terms: accuracyTerms(),
    },
    santanAccuracy: {
      label: 'Santan accuracy',
      unit: '%',
      range: [0, 100],
      terms: accuracyTerms(),
    },
    iceTemp: {
      label: 'Ice temperature',
      unit: '°C',
      range: [0, 10],
      terms: {
        icy: trap(0, 0, 2, 4),
        cool: tri(3, 5, 7),
        melted: trap(6, 8, 10, 10),
      },
    },
    // How much of the customer's requested condiments (durian, sagu, pulut) was added.
    // 0 = requested but none added, 100 = all added. Nothing requested = null
    // ("not applicable"): every term is 0, so R24–R26 cannot fire.
    condimentMatch: {
      label: 'Condiments added on request',
      unit: '%',
      range: [0, 100],
      optional: true,
      terms: {
        none: trap(0, 0, 20, 40),
        partial: tri(20, 50, 80),
        full: trap(60, 80, 100, 100),
      },
    },
  },

  output: {
    name: 'satisfaction',
    label: 'Satisfaction',
    unit: '',
    range: [0, 100],
    terms: {
      angry: trap(0, 0, 20, 40),
      neutral: tri(30, 50, 70),
      happy: trap(60, 80, 100, 100),
    },
  },

  rules: [
    rule('R1', 'AND', [['waitTime', 'long'], ['iceTemp', 'melted']], 'angry'),
    rule('R2', 'AND', [['gulaAccuracy', 'perfect'], ['santanAccuracy', 'perfect'], ['iceTemp', 'icy']], 'happy'),
    rule('R3', 'AND', [['gulaAccuracy', 'close'], ['waitTime', 'okay']], 'neutral'),
    rule('R4', 'OR', [['gulaAccuracy', 'off'], ['santanAccuracy', 'off']], 'angry'),
    rule('R5', 'AND', [['waitTime', 'short'], ['gulaAccuracy', 'perfect']], 'happy'),
    rule('R6', 'AND', [['iceTemp', 'cool'], ['santanAccuracy', 'close']], 'neutral'),
    rule('R7', 'AND', [['waitTime', 'long'], ['gulaAccuracy', 'close']], 'neutral'),
    rule('R8', 'AND', [['iceTemp', 'melted'], ['gulaAccuracy', 'perfect']], 'neutral'),
    rule('R9', 'AND', [['waitTime', 'short'], ['iceTemp', 'icy'], ['santanAccuracy', 'close']], 'happy'),

    // R10–R23 extend the original base so that every input combination fires at
    // least one rule (no empty aggregated set). See the coverage test.
    // Slow service / warming ice
    rule('R10', 'AND', [['waitTime', 'long'], ['iceTemp', 'cool']], 'angry'),
    rule('R11', 'AND', [['iceTemp', 'melted'], ['santanAccuracy', 'close']], 'angry'),
    rule('R12', 'AND', [['iceTemp', 'melted'], ['gulaAccuracy', 'close']], 'angry'),
    rule('R13', 'AND', [['iceTemp', 'melted'], ['santanAccuracy', 'perfect']], 'neutral'),
    rule('R14', 'AND', [['waitTime', 'okay'], ['iceTemp', 'cool']], 'neutral'),
    rule('R15', 'AND', [['waitTime', 'long'], ['iceTemp', 'icy']], 'neutral'),
    // Syrup accuracy
    rule('R16', 'AND', [['gulaAccuracy', 'close'], ['santanAccuracy', 'close']], 'neutral'),
    rule('R17', 'AND', [['iceTemp', 'cool'], ['gulaAccuracy', 'close']], 'neutral'),
    rule('R18', 'AND', [['waitTime', 'okay'], ['santanAccuracy', 'close']], 'neutral'),
    // Good bowls at different speeds
    rule('R19', 'AND', [['waitTime', 'okay'], ['gulaAccuracy', 'perfect'], ['santanAccuracy', 'perfect']], 'happy'),
    rule('R20', 'AND', [['waitTime', 'long'], ['gulaAccuracy', 'perfect'], ['santanAccuracy', 'perfect']], 'neutral'),
    // (R21 used to need short+cool+gula perfect+santan perfect, which R5 always covered;
    //  it now rewards perfect santan when service is fast but the ice has started to warm.)
    rule('R21', 'AND', [['waitTime', 'short'], ['iceTemp', 'cool'], ['santanAccuracy', 'perfect']], 'happy'),
    rule('R22', 'AND', [['waitTime', 'short'], ['iceTemp', 'icy'], ['gulaAccuracy', 'close'], ['santanAccuracy', 'perfect']], 'happy'),
    rule('R23', 'AND', [['iceTemp', 'icy'], ['gulaAccuracy', 'perfect'], ['santanAccuracy', 'close']], 'happy'),
    // Condiments (durian, sagu, pulut)
    rule('R24', 'AND', [['condimentMatch', 'full']], 'happy'),
    rule('R25', 'AND', [['condimentMatch', 'none']], 'angry'),
    rule('R26', 'AND', [['condimentMatch', 'partial']], 'neutral'),
    // Condiments combined with service quality
    rule('R27', 'AND', [['condimentMatch', 'full'], ['waitTime', 'long']], 'neutral'),
    rule('R28', 'AND', [['condimentMatch', 'full'], ['iceTemp', 'melted']], 'neutral'),
    rule('R29', 'AND', [['condimentMatch', 'none'], ['gulaAccuracy', 'perfect'], ['santanAccuracy', 'perfect']], 'neutral'),
    rule('R30', 'AND', [['condimentMatch', 'partial'], ['waitTime', 'short']], 'happy'),
    rule('R31', 'AND', [['condimentMatch', 'partial'], ['iceTemp', 'melted']], 'angry'),
  ],
};

export const cendolFIS = createFIS(cendolConfig);

/** Run the cendol FIS on crisp inputs and return the full trace. */
export const evaluateSatisfaction = (inputs) => cendolFIS.evaluate(inputs);

// ---------------------------------------------------------------------------
// Crisp-input helpers (gameplay -> FIS inputs)
// ---------------------------------------------------------------------------

/** Orders ask for between 30 and 80 ml of each syrup. */
export const ORDER_MIN_ML = 30;
export const ORDER_MAX_ML = 80;
/** ordered_max_range in the accuracy formula = 80 - 30 = 50 ml. */
export const ORDER_RANGE_ML = ORDER_MAX_ML - ORDER_MIN_ML;
/** Shaved ice warms by this many °C per second until served. */
export const ICE_WARMING_RATE = 0.04;

/**
 * accuracy = 100 - (|poured - ordered| / ordered_max_range) * 100, clamped to 0..100.
 * e.g. ordered 50 ml, poured 55 ml -> 100 - 5/50*100 = 90 %.
 */
export function pourAccuracy(poured, ordered, range = ORDER_RANGE_ML) {
  return clamp(100 - (Math.abs(poured - ordered) / range) * 100, 0, 100);
}

/** Ice temperature (°C) after `secondsSinceShaved`, capped at 10 °C. */
export function iceTemperature(secondsSinceShaved, rate = ICE_WARMING_RATE) {
  return clamp(secondsSinceShaved * rate, 0, 10);
}

/** Condiments a customer can ask for on top of their cendol. */
export const CONDIMENTS = ['durian', 'sagu', 'pulut'];

/**
 * condimentMatch = 100 × (requested ones added − unrequested ones added) / number requested,
 * clamped to 0..100.
 * e.g. asked for durian + sagu: added nothing -> 0 % (R25 angry); durian only -> 50 %
 *      (R26 neutral); both -> 100 % (R24 happy); both plus pulut -> 50 % (R26 neutral).
 * Nothing requested -> NO_CONDIMENT_REQUEST (null = not applicable), so the condiment
 * rules stay out of it.
 */
export const NO_CONDIMENT_REQUEST = null;

export function condimentMatch(requested, added) {
  if (!requested.length) return NO_CONDIMENT_REQUEST;
  const correct = requested.filter((c) => added.includes(c)).length;
  const wrong = added.filter((c) => !requested.includes(c)).length;
  return clamp((100 * (correct - wrong)) / requested.length, 0, 100);
}
