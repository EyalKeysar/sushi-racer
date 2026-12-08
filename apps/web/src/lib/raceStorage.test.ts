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

  it.each([
    ['a number', 5],
    ['an array', ['r', 'c']],
    ['a missing field', { raceId: 'r', mode: 'PUBLIC', roomCode: null }],
    ['an unknown mode', { raceId: 'r', channelId: 'c', mode: 'SOLO', roomCode: null }],
    ['a numeric room code', { raceId: 'r', channelId: 'c', mode: 'PRIVATE', roomCode: 7 }],
  ])('reads a current race with %s as none', (_name, value) => {
    sessionStorage.setItem('sr.currentRace', JSON.stringify(value));
    expect(raceStorage.getCurrent()).toBeNull();
  });

  it.each([
    ['text counts', { committed: '5', totalKeystrokes: 7, correctKeystrokes: 6 }],
    ['a negative count', { committed: -1, totalKeystrokes: 7, correctKeystrokes: 6 }],
    ['a fraction', { committed: 1.5, totalKeystrokes: 7, correctKeystrokes: 6 }],
    ['more correct keys than keys', { committed: 5, totalKeystrokes: 3, correctKeystrokes: 6 }],
    ['null', null],
  ])('reads an engine snapshot with %s as none', (_name, value) => {
    sessionStorage.setItem('sr.engine.r', JSON.stringify(value));
    expect(raceStorage.loadEngine('r')).toBeNull();
  });
});
