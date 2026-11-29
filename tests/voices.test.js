import { describe, it, expect, beforeEach, vi } from 'vitest';

// A fake <audio>: "plays" until we call finish() on it.
class FakeAudio {
  constructor(src) {
    this.src = src;
    this.paused = true;
    this.ended = false;
    this.listeners = {};
    FakeAudio.made.push(this);
  }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; (this.listeners.pause ?? []).forEach((f) => f()); }
  addEventListener(t, f) { (this.listeners[t] ??= []).push(f); }
  finish() { this.ended = true; this.paused = true; (this.listeners.ended ?? []).forEach((f) => f()); }
}
FakeAudio.made = [];

let V;
beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  FakeAudio.made = [];
  globalThis.Audio = FakeAudio;
  globalThis.fetch = async () => ({ json: async () => ({ files: ['a_order', 'b_wait', 'c_wait', 'd_happy'] }) });
  V = await import('../src/game/voices.js');
  await V.loadVoices();
});

const playing = () => FakeAudio.made.filter((a) => !a.paused).map((a) => a.src.replace(/^voices\/|\.mp3$/g, ''));

describe('customer voice queue', () => {
  it('skips clips that are not recorded', () => {
    expect(V.playVoice('nobody_order', V.PRIORITY.order)).toBeNull();
    expect(V.playVoice('a_order', V.PRIORITY.order)).not.toBeNull();
  });

  it('a waiting line cannot cut off an order that is about to start', () => {
    V.playVoice('a_order', V.PRIORITY.order, { delay: 600 }); // after the door chime
    expect(V.voiceBusy(V.PRIORITY.wait)).toBe(true); // queued counts as talking
    expect(V.playVoice('b_wait', V.PRIORITY.wait)).toBeNull();
    vi.advanceTimersByTime(600);
    expect(playing()).toEqual(['a_order']);
  });

  it('a waiting line waits for another waiting line to finish', () => {
    V.playVoice('b_wait', V.PRIORITY.wait);
    expect(V.voiceBusy(V.PRIORITY.wait)).toBe(true);
    FakeAudio.made[0].finish();
    expect(V.voiceBusy(V.PRIORITY.wait)).toBe(false);
    expect(V.playVoice('c_wait', V.PRIORITY.wait)).not.toBeNull();
  });

  it('a reaction interrupts a waiting line', () => {
    V.playVoice('b_wait', V.PRIORITY.wait);
    V.playVoice('d_happy', V.PRIORITY.reaction);
    expect(playing()).toEqual(['d_happy']);
  });

  it('respects mute and the voices switch (except when forced, e.g. the roster)', () => {
    expect(V.playVoice('a_order', V.PRIORITY.order, { muted: true })).toBeNull();
    V.setVoicesEnabled(false);
    expect(V.playVoice('a_order', V.PRIORITY.order)).toBeNull();
    expect(V.playVoice('a_order', V.PRIORITY.order, { force: true })).not.toBeNull();
  });
});
