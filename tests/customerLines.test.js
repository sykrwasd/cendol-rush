import { describe, it, expect } from 'vitest';
import { listWords, reactionLine } from '../src/game/customerLines.js';

const first = () => 0; // always pick the first line, so results are deterministic

describe('customer reaction lines', () => {
  it('lists condiments naturally', () => {
    expect(listWords(['durian'])).toBe('durian');
    expect(listWords(['durian', 'sagu'])).toBe('durian and sagu');
    expect(listWords(['durian', 'sagu', 'pulut'])).toBe('durian, sagu and pulut');
  });

  it('happy customers say thank you', () => {
    expect(reactionLine('happy', {}, first)).toBe('Thank you!');
    const ctx = { order: { condiments: ['sagu'] }, added: ['sagu'] };
    expect(reactionLine('happy', ctx, first)).toBe('Yay, sagu! Thank you!');
  });

  it('forgotten condiments are named', () => {
    const ctx = { order: { condiments: ['durian', 'sagu'] }, added: ['sagu'] };
    expect(reactionLine('angry', ctx, first)).toBe("Hey, where's my durian?");
    expect(reactionLine('neutral', ctx, first)).toBe('No durian? Hmm, okay, thanks.');
    expect(reactionLine('happy', ctx, first)).toBe('Thank you! But no durian?'); // happy overall, still noticed
  });

  it('angry lines point at the obvious problem', () => {
    expect(reactionLine('angry', { inputs: { iceTemp: 8, waitTime: 20 } }, first)).toBe("It's all melted!");
    expect(reactionLine('angry', { inputs: { iceTemp: 1, waitTime: 200 } }, first)).toBe('That took forever!');
    expect(reactionLine('angry', { inputs: { iceTemp: 1, waitTime: 20, gulaAccuracy: 30, santanAccuracy: 90 } }, first)).toBe(
      "That's not what I ordered!",
    );
  });

  it('neutral customers are lukewarm', () => {
    expect(reactionLine('neutral', {}, first)).toBe("It's okay, I guess.");
  });
});
