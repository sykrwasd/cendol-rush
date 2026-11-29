import { describe, it, expect } from 'vitest';
import { PERSONAS, PERSONA_IDS, ACTIVE_PERSONAS, personaWaitLine, allVoiceFiles, personaOrder, personaReaction, servingTags } from '../src/game/personas.js';

const base = { gula: 55, santan: 55, condiments: ['sagu'] };
const orders = (id, n = 300) => Array.from({ length: n }, () => personaOrder(id, base));

describe('customer characters (voice script)', () => {
  it('has the 7 characters with 15 lines each, 105 unique file names', () => {
    expect(PERSONA_IDS).toEqual(['umar', 'azhad', 'thaqif', 'akif', 'afiq', 'farhan', 'afiqah']);
    const files = allVoiceFiles();
    expect(files.length).toBe(105);
    expect(new Set(files).size).toBe(105);
    for (const f of files) expect(f).toMatch(/^(umar|azhad|thaqif|akif|afiq|farhan|afiqah)_(order|wait|happy|soso|angry)_[1-4]$/);
  });

  it('orders match what the line says', () => {
    for (const { order, line } of orders('akif')) expect(order.condiments).toContain('durian'); // always durian
    for (const { order, line } of orders('afiq')) {
      if (line.file === 'afiq_order_1') expect(order.santan).toBeLessThanOrEqual(45); // santan kurang
      else expect(order.gula).toBeLessThanOrEqual(45); // gula kurang / less sugar
    }
    for (const { order, line } of orders('thaqif')) if (line.file === 'thaqif_order_3') expect(order.condiments).toEqual([]); // takyah letak apa-apa
    for (const { order, line } of orders('azhad')) if (line.file === 'azhad_order_3') expect(order.condiments).toContain('pulut');
    for (const { order, line } of orders('farhan')) if (line.file === 'farhan_order_3') expect(order.condiments).toContain('sagu');
    for (const { order, line } of orders('umar')) if (line.file === 'umar_order_3') expect(order.gula).toBeGreaterThanOrEqual(65);
    for (const { order, line } of orders('afiqah')) if (line.file === 'afiqah_order_4') expect(order.condiments).toEqual(['sagu', 'pulut']); // nak rasa semua
  });

  it('orders stay valid (30–80 ml, multiples of 5, at most 2 condiments)', () => {
    for (const id of PERSONA_IDS) {
      for (const { order } of orders(id, 100)) {
        for (const ml of [order.gula, order.santan]) {
          expect(ml).toBeGreaterThanOrEqual(30);
          expect(ml).toBeLessThanOrEqual(80);
          expect(ml % 5).toBe(0);
        }
        expect(order.condiments.length).toBeLessThanOrEqual(2);
      }
    }
  });

  it('reads what went wrong from a serving', () => {
    const tags = servingTags({
      order: { gula: 40, santan: 50, condiments: ['durian'] },
      added: ['sagu'],
      inputs: { iceTemp: 7, waitTime: 80, gulaAccuracy: 70, santanAccuracy: 90 },
      poured: { gula: 55, santan: 50 },
    });
    expect([...tags].sort()).toEqual(['extra:sagu', 'melted', 'missing', 'missing:durian', 'slow', 'tooSweet'].sort());
    expect(servingTags({ order: { condiments: ['durian'] }, added: ['durian'] }).has('has:durian')).toBe(true);
  });

  it('reactions fit the situation', () => {
    const first = () => 0;
    // Akif shouts about the durian only when it was forgotten
    const noDurian = { order: { condiments: ['durian'] }, added: [] };
    expect(personaReaction('akif', 'angry', noDurian, first).file).toBe('akif_angry_1');
    expect(personaReaction('akif', 'angry', { ...noDurian, added: ['sagu'] }, () => 0.99).file).toBe('akif_angry_3'); // "bukan sagu!"
    // Afiq complains about sweetness only if it was too sweet
    const sweet = { order: { gula: 35, santan: 50, condiments: [] }, poured: { gula: 60, santan: 50 } };
    expect(personaReaction('afiq', 'neutral', sweet, first).file).toBe('afiq_soso_1');
    expect(personaReaction('afiq', 'angry', sweet, first).file).toBe('afiq_angry_1');
    // Umar: melted ice
    expect(personaReaction('umar', 'angry', { inputs: { iceTemp: 8 } }, first).file).toBe('umar_angry_1');
    // generic lines when nothing specific applies
    expect(personaReaction('farhan', 'happy', {}, first).file).toBe('farhan_happy_1');
    expect(personaReaction('umar', 'neutral', {}, first).file).toBe('umar_soso_1');
  });

  it('Akif only praises durian that is actually in the bowl', () => {
    const withDurian = { order: { condiments: ['durian', 'sagu'] }, added: ['durian', 'sagu'] };
    const noDurian = { order: { condiments: ['durian', 'sagu'] }, added: ['sagu'] };
    expect(personaReaction('akif', 'happy', withDurian, () => 0).file).toBe('akif_happy_1');
    // happy overall (fast, accurate) but no durian -> his "boleh, tapi durian kurang" line instead
    expect(personaReaction('akif', 'happy', noDurian, () => 0).file).toBe('akif_soso_2');
    expect(personaReaction('akif', 'neutral', noDurian, () => 0).file).toBe('akif_soso_2');
    expect(personaReaction('akif', 'neutral', withDurian, () => 0).file).toBe('akif_soso_1');
  });

  it('returns null when none of the character\'s lines fit (caller uses a generic line)', () => {
    // Akif's angry lines are all about durian; angry for another reason -> no line
    expect(personaReaction('akif', 'angry', { order: { condiments: ['durian'] }, added: ['durian'], inputs: { iceTemp: 9 } })).toBeNull();
    // Afiq's so-so lines are about sugar/santan; neither too sweet nor too much santan -> no line
    expect(personaReaction('afiq', 'neutral', { order: { gula: 40, santan: 40 }, poured: { gula: 40, santan: 40 } })).toBeNull();
  });

  it('only known characters are active', () => {
    expect(ACTIVE_PERSONAS.length).toBeGreaterThan(0);
    for (const id of ACTIVE_PERSONAS) expect(PERSONA_IDS).toContain(id);
  });

  it('a second waiting complaint is never the same as the first', () => {
    for (let i = 0; i < 50; i++) {
      const first = personaWaitLine('umar');
      expect(personaWaitLine('umar', Math.random, first.file).file).not.toBe(first.file);
    }
  });

  it('every line has text', () => {
    for (const id of PERSONA_IDS) {
      for (const k of ['order', 'wait', 'happy', 'soso', 'angry']) {
        for (const l of PERSONAS[id][k]) expect(l.text.length).toBeGreaterThan(3);
      }
    }
  });
});
