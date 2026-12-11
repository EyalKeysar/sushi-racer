import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, earnedBy, NO_STATS } from './achievements';

describe('achievements', () => {
  it('has 34, with ids and rewards of their own', () => {
    expect(ACHIEVEMENTS).toHaveLength(34);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(34);
    expect(new Set(ACHIEVEMENTS.map((a) => a.reward)).size).toBe(34);
    for (const a of ACHIEVEMENTS) {
      expect(a.reward).toMatch(/^(plate|belt|skin|trail|accessory|emote):[a-z-]+$/);
    }
  });

  it('earns nothing from nothing', () => {
    expect(earnedBy({ ...NO_STATS })).toEqual([]);
  });

  it.each(ACHIEVEMENTS.map((a) => [a.id, a] as const))(
    '%s needs its number, no less',
    (id, { stat, atLeast }) => {
      expect(earnedBy({ ...NO_STATS, [stat]: atLeast })).toContain(id);
      expect(earnedBy({ ...NO_STATS, [stat]: atLeast - 1 })).not.toContain(id);
    },
  );
});
