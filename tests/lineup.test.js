import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ACTIVE_PERSONAS } from '../src/game/personas.js';

// a fake browser storage that survives "reloads" (re-imports) within a test
let store;
const fakeStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
};

async function freshLoad() {
  vi.resetModules();
  return import('../src/game/lineup.js');
}

beforeEach(() => {
  store = {};
  globalThis.localStorage = fakeStorage;
});

describe('lineup: switching characters on and off', () => {
  it('starts with the default lineup', async () => {
    const L = await freshLoad();
    expect(L.lineup()).toEqual(ACTIVE_PERSONAS);
    expect(L.lineupChanged()).toBe(false);
  });

  it('switching someone off removes them, and it is remembered after a reload', async () => {
    let L = await freshLoad();
    const who = ACTIVE_PERSONAS[0];
    expect(L.setInLineup(who, false)).toBe(true);
    expect(L.isInLineup(who)).toBe(false);
    expect(L.lineupChanged()).toBe(true);
    L = await freshLoad(); // page reload
    expect(L.isInLineup(who)).toBe(false);
    expect(L.lineup().length).toBe(ACTIVE_PERSONAS.length - 1);
  });

  it('the last character cannot be switched off', async () => {
    const L = await freshLoad();
    const [last, ...others] = ACTIVE_PERSONAS;
    for (const id of others) L.setInLineup(id, false);
    expect(L.lineup()).toEqual([last]);
    expect(L.setInLineup(last, false)).toBe(false);
    expect(L.lineup()).toEqual([last]);
  });

  it('reset brings back the default', async () => {
    const L = await freshLoad();
    L.setInLineup(ACTIVE_PERSONAS[0], false);
    L.resetLineup();
    expect(L.lineup()).toEqual(ACTIVE_PERSONAS);
  });

  it('ignores unknown or broken saved data', async () => {
    store['cendol-rush.lineup'] = '["nobody"]';
    expect((await freshLoad()).lineup()).toEqual(ACTIVE_PERSONAS);
    store['cendol-rush.lineup'] = '{not json';
    expect((await freshLoad()).lineup()).toEqual(ACTIVE_PERSONAS);
  });

  it('only switched-on characters come to the stall', async () => {
    vi.resetModules();
    const L = await import('../src/game/lineup.js');
    const { CustomerManager } = await import('../src/game/customers.js');
    const keep = ACTIVE_PERSONAS.slice(0, 2);
    for (const id of ACTIVE_PERSONAS) if (!keep.includes(id)) L.setInLineup(id, false);
    const m = new CustomerManager({ add() {}, remove() {} });
    for (let i = 0; i < 5; i++) m.spawn();
    const seen = [...m.all].map((c) => c.persona);
    expect(new Set(seen)).toEqual(new Set(keep));
  });
});
