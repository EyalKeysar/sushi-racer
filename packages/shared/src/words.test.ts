import { describe, expect, it } from 'vitest';
import { WORDS } from './words';

describe('WORDS', () => {
  it('has at least 500 unique words of 2–10 lowercase letters', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(500);
    expect(new Set(WORDS).size).toBe(WORDS.length);
    expect(WORDS.filter((w) => !/^[a-z]{2,10}$/.test(w))).toEqual([]);
  });

  it('uses every letter in at least 3 words', () => {
    const rare = [...'abcdefghijklmnopqrstuvwxyz'].filter(
      (letter) => WORDS.filter((w) => w.includes(letter)).length < 3,
    );
    expect(rare).toEqual([]);
  });

  it.each([
    [2, 4],
    [5, 6],
    [7, 10],
  ])('has %i–%i letter words with at least 15 different first letters', (min, max) => {
    const firsts = WORDS.filter((w) => w.length >= min && w.length <= max).map((w) => w[0]);
    expect(new Set(firsts).size).toBeGreaterThanOrEqual(15);
  });
});
