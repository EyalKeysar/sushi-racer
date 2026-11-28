import { describe, expect, it } from 'vitest';
import { raceStorage } from './raceStorage';

describe('raceStorage', () => {
  it('round-trips the current race and engine snapshot', () => {
    raceStorage.setCurrent({ raceId: 'r', channelId: 'c', mode: 'PUBLIC', roomCode: null });
    expect(raceStorage.getCurrent()?.channelId).toBe('c');
    raceStorage.saveEngine('r', { committed: 5, totalKeystrokes: 7, correctKeystrokes: 6 });
    expect(raceStorage.loadEngine('r')).toEqual({
      committed: 5,
      totalKeystrokes: 7,
      correctKeystrokes: 6,
    });
    raceStorage.clearEngine('r');
    raceStorage.clearCurrent();
    expect(raceStorage.loadEngine('r')).toBeNull();
    expect(raceStorage.getCurrent()).toBeNull();
  });

  it('ignores corrupt data', () => {
    sessionStorage.setItem('sr.currentRace', '{nope');
    expect(raceStorage.getCurrent()).toBeNull();
  });
});
