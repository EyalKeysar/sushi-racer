import { describe, expect, it } from 'vitest';
import { makeRacer } from './racer';

describe('makeRacer', () => {
  const base = { racerId: 'me', displayName: 'Me', sushi: 'tamago' } as const;

  it('puts a racer at the start line', () => {
    expect(makeRacer(base)).toEqual({
      ...base,
      slot: 0,
      isBot: false,
      isHost: false,
      connected: true,
      status: 'WAITING',
      progressChars: 0,
      wpm: 0,
      accuracy: null,
      durationMs: null,
      place: null,
      eliminated: false,
    });
  });

  it('lets any field be overridden', () => {
    const r = makeRacer({ ...base, slot: 2, isBot: true, status: 'RACING', progressChars: 7 });
    expect(r).toMatchObject({ slot: 2, isBot: true, status: 'RACING', progressChars: 7 });
  });
});
