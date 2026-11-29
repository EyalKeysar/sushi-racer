import { describe, expect, it } from 'vitest';
import { FOG_LEVELS } from '@sushi/shared';
import { isWordHidden } from './fog';

/** which of words 0…9 are hidden while typing word 2 */
const hidden = (level: (typeof FOG_LEVELS)[number], ms: number | null) =>
  Array.from({ length: 10 }, (_, i) => i).filter((i) => isWordHidden(level, i, 2, ms));

describe('isWordHidden', () => {
  it('hides every word not yet typed before GO', () => {
    for (const level of FOG_LEVELS) expect(hidden(level, null)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('Mist shows the current word and three more', () => {
    expect(hidden('MIST', 0)).toEqual([6, 7, 8, 9]);
    expect(hidden('MIST', 60_000)).toEqual([6, 7, 8, 9]);
  });

  it('Fog shows only the current word', () => {
    expect(hidden('FOG', 0)).toEqual([3, 4, 5, 6, 7, 8, 9]);
  });

  it('Whiteout shows everything for 5000 ms, then nothing', () => {
    expect(hidden('WHITEOUT', 0)).toEqual([]);
    expect(hidden('WHITEOUT', 4999)).toEqual([]);
    expect(hidden('WHITEOUT', 5000)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('never hides a typed word', () => {
    for (const level of FOG_LEVELS) {
      expect(isWordHidden(level, 1, 2, 99_999)).toBe(false);
      expect(isWordHidden(level, 0, 1, null)).toBe(false);
    }
  });
});
