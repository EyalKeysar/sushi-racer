import { describe, expect, it } from 'vitest';
import { KEYSTAT_CAP, mergeStat, mergeStats, type KeyAggregate } from './keyStats';

const stat = (item: string, attempts: number, errors = 0, totalMs = 0, samples = 0) => ({
  item,
  attempts,
  errors,
  totalMs,
  samples,
});

describe('mergeStat', () => {
  it('adds the four numbers', () => {
    expect(mergeStat(null, stat('a', 3, 1, 600, 2))).toEqual(stat('a', 3, 1, 600, 2));
    expect(mergeStat(stat('a', 3, 1, 600, 2), stat('a', 2, 0, 100, 1))).toEqual(
      stat('a', 5, 1, 700, 3),
    );
  });

  it('does not fade at the cap', () => {
    expect(mergeStat(stat('a', KEYSTAT_CAP - 1), stat('a', 1)).attempts).toBe(KEYSTAT_CAP);
  });

  it('fades all four numbers until the attempts fit', () => {
    const m = mergeStat(stat('a', 500, 50, 50_000, 400), stat('a', 100, 10, 10_000, 80));
    // 600 attempts need two rounds of 0.9
    expect(m.attempts).toBeCloseTo(486);
    expect(m.errors).toBeCloseTo(48.6);
    expect(m.totalMs).toBeCloseTo(48_600);
    expect(m.samples).toBeCloseTo(388.8);
    const huge: KeyAggregate = stat('a', 1e6, 1e5, 1e8, 1e6);
    expect(mergeStat(null, huge).attempts).toBeLessThanOrEqual(KEYSTAT_CAP);
  });
});

describe('mergeStats', () => {
  it('keeps one entry per item', () => {
    const merged = mergeStats([stat('a', 1)], [stat('b', 2), stat('a', 3), stat('b', 1)]);
    expect(merged).toEqual([stat('a', 4), stat('b', 3)]);
  });
});
