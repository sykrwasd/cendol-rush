import { describe, it, expect } from 'vitest';
import { CustomerManager } from '../src/game/customers.js';
import { ACTIVE_PERSONAS } from '../src/game/personas.js';

const fakeScene = { add() {}, remove() {} };
const present = (m) => [...m.all].map((c) => c.persona);

describe('who comes to the stall', () => {
  it('never has the same character twice at once', () => {
    const m = new CustomerManager(fakeScene);
    for (let i = 0; i < ACTIVE_PERSONAS.length; i++) {
      expect(m.spawn()).toBe(true);
      m.update(0.01, 0, 0); // like the game: free counter spots are filled from the queue
    }
    const here = present(m);
    expect(new Set(here).size).toBe(here.length); // all different
    expect(new Set(here)).toEqual(new Set(ACTIVE_PERSONAS)); // everyone is here
    // everyone is already here: the next arrival waits instead of duplicating someone
    expect(m.spawn()).toBe('busy');
    expect(present(m).length).toBe(ACTIVE_PERSONAS.length);
  });

  it('the person who just left is the only one who can come back', () => {
    const m = new CustomerManager(fakeScene);
    for (let i = 0; i < ACTIVE_PERSONAS.length; i++) m.spawn();
    const leaving = [...m.all][0];
    m.remove(leaving);
    m.queue = m.queue.filter((c) => c !== leaving);
    expect(m.spawn()).toBe(true);
    expect(present(m).filter((p) => p === leaving.persona).length).toBe(1);
  });

  it('everyone gets a fair turn over a day', () => {
    const m = new CustomerManager(fakeScene);
    const counts = {};
    for (let round = 0; round < 200; round++) {
      // keep two people at the stall, letting the earliest leave each time
      while (m.all.size < Math.min(2, ACTIVE_PERSONAS.length)) {
        m.spawn();
        const c = [...m.all].pop();
        counts[c.persona] = (counts[c.persona] ?? 0) + 1;
      }
      const first = [...m.all][0];
      m.remove(first);
      m.queue = m.queue.filter((c) => c !== first);
      expect(new Set(present(m)).size).toBe(m.all.size); // still no duplicates
    }
    const n = Object.values(counts);
    expect(Object.keys(counts).sort()).toEqual([...ACTIVE_PERSONAS].sort());
    expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1); // evenly spread
  });

  it('a new day starts the turn counts again', () => {
    const m = new CustomerManager(fakeScene);
    m.spawn();
    m.reset();
    expect(m.appearances).toEqual({});
    expect(m.all.size).toBe(0);
  });
});
