import { afterEach, describe, expect, it } from 'vitest';
import { countRace, readBest, writeBest } from './personalBest';

describe('personal best (R38)', () => {
  afterEach(() => localStorage.clear());

  it('sets a first best without cheering', () => {
    expect(countRace(null, 'r1', 60)).toEqual({
      next: { best: 60, lastRaceId: 'r1', before: null },
      previous: null,
      isNew: false,
    });
  });

  it('cheers only when the old best is beaten, not tied', () => {
    const first = countRace(null, 'r1', 60).next;
    expect(countRace(first, 'r2', 60).isNew).toBe(false);
    const beaten = countRace(first, 'r2', 72.5);
    expect(beaten).toMatchObject({ previous: 60, isNew: true, next: { best: 72.5 } });
    expect(countRace(beaten.next, 'r3', 50)).toMatchObject({ isNew: false, next: { best: 72.5 } });
  });

  it('counts the same race once, however often it is shown', () => {
    const beaten = countRace(countRace(null, 'r1', 60).next, 'r2', 70).next;
    expect(countRace(beaten, 'r2', 70)).toMatchObject({ previous: 60, isNew: true });
  });

  it('keeps a best per racer and ignores broken storage', () => {
    writeBest('g:a', { best: 40, lastRaceId: 'r1', before: null });
    expect(readBest('g:a')?.best).toBe(40);
    expect(readBest('g:b')).toBeNull();
    localStorage.setItem('sr.best.g:c', '{"best":"fast"}');
    expect(readBest('g:c')).toBeNull();
    localStorage.setItem('sr.best.g:d', '{nope');
    expect(readBest('g:d')).toBeNull();
  });
});
