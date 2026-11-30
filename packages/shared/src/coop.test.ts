import { describe, expect, it } from 'vitest';
import { raidHp, raidPhase, raidWords } from './coop';
import { WORDS } from './words';

describe('raid rules', () => {
  it('sizes the chef to the team, within limits', () => {
    expect(raidHp([40])).toBe(400);
    expect(raidHp([40, 60])).toBe(1000);
    expect(raidHp([1, 999])).toBe((15 + 150) * 10);
    expect(raidHp([])).toBe(0);
  });

  it('has three phases', () => {
    expect([100, 67, 66, 34, 33, 0].map((hp) => raidPhase(hp, 100))).toEqual([1, 1, 2, 2, 3, 3]);
    expect(raidPhase(0, 0)).toBe(1);
  });

  it('writes each player their own words, the same every time', () => {
    const chunk = raidWords(5, 0, 0, WORDS);
    expect(chunk).toBe(raidWords(5, 0, 0, WORDS));
    expect(chunk.length).toBeGreaterThanOrEqual(200);
    expect(chunk.length).toBeLessThan(215);
    expect(chunk.endsWith(' ')).toBe(true);
    expect(raidWords(5, 1, 0, WORDS)).not.toBe(chunk);
    expect(raidWords(5, 0, 1, WORDS)).not.toBe(chunk);
  });
});
