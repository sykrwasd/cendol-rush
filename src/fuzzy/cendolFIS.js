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
