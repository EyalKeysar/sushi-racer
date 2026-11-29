import { describe, expect, it } from 'vitest';
import { localDay, nextMidnight, pickDaily, previousDay, streak, longestStreak } from './daily';

const IDS = Array.from({ length: 40 }, (_, i) => `p${String(i).padStart(2, '0')}`);

describe('daily', () => {
  it('formats the local day and steps back over month and year ends', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(previousDay('2026-03-01')).toBe('2026-02-28');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
    expect(previousDay('2028-03-01')).toBe('2028-02-29');
  });

  it('finds the next local midnight', () => {
    expect(nextMidnight(new Date(2026, 11, 31, 22, 30))).toBe(new Date(2027, 0, 1).getTime());
    expect(nextMidnight(new Date(2026, 5, 1, 0, 0))).toBe(new Date(2026, 5, 2).getTime());
  });

  it('picks a stable passage from the hash of the day', () => {
    // FNV-1a("a") = 0xe40c292c
    expect(pickDaily('a', IDS)).toBe(IDS[0xe40c292c % IDS.length]);
    expect(pickDaily('2026-11-29', IDS)).toBe(pickDaily('2026-11-29', [...IDS]));
    const month = new Set(Array.from({ length: 28 }, (_, i) => pickDaily(`2026-02-${i + 1}`, IDS)));
    expect(month.size).toBeGreaterThan(10);
    expect(() => pickDaily('a', [])).toThrow();
  });

  it('counts consecutive finished days', () => {
    const today = '2026-03-02';
    expect(streak([], today)).toBe(0);
    expect(streak(['2026-03-02'], today)).toBe(1);
    expect(streak(['2026-02-28', '2026-03-01', '2026-03-02'], today)).toBe(3);
    expect(streak(['2026-02-28', '2026-03-01'], today)).toBe(2); // today still open
    expect(streak(['2026-02-28'], today)).toBe(0); // a day was missed
    expect(streak(['2026-02-27', '2026-03-02'], today)).toBe(1);
  });
});

describe('longestStreak', () => {
  it('finds the longest run of days in a row, in any order', () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(['2026-03-02', '2026-02-28', '2026-03-01', '2026-03-05'])).toBe(3);
    expect(longestStreak(['2026-01-01', '2026-01-01'])).toBe(1);
  });
});
