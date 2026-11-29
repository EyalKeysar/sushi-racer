import { describe, expect, it } from 'vitest';
import {
  accuracy,
  points,
  progressPct,
  round2,
  sortRacersForResults,
  timeLimitMs,
  wpm,
} from './stats';
import type { RacerDTO } from './types';

describe('formulas', () => {
  it('wpm', () => {
    expect(wpm(250, 60000)).toBe(50);
    expect(wpm(10, 0)).toBe(0);
    expect(wpm(100, 30000)).toBe(40);
  });
  it('accuracy', () => {
    expect(accuracy(0, 0)).toBe(100);
    expect(accuracy(95, 100)).toBe(95);
  });
  it('progressPct', () => {
    expect(progressPct(50, 200)).toBe(25);
    expect(progressPct(0, 0)).toBe(0);
  });
  it('timeLimitMs', () => {
    expect(timeLimitMs(50)).toBe(60000);
    expect(timeLimitMs(300)).toBe(150000);
    expect(timeLimitMs(1000)).toBe(240000);
  });
  it('points and round2', () => {
    expect(points(300, 60)).toBe(60);
    expect(round2(97.3456)).toBe(97.35);
  });
});

function racer(p: Partial<RacerDTO> & { racerId: string; slot: number }): RacerDTO {
  return {
    displayName: p.racerId,
    sushi: 'tamago',
    isBot: false,
    isHost: false,
    eliminated: false,
    connected: true,
    status: 'RACING',
    progressChars: 0,
    wpm: 0,
    accuracy: null,
    durationMs: null,
    place: null,
    ...p,
  };
}

describe('sortRacersForResults', () => {
  it('orders finishers by place, then racing, then DNF by progress then slot', () => {
    const sorted = sortRacersForResults([
      racer({ racerId: 'dnfLow', slot: 0, status: 'DNF', progressChars: 10 }),
      racer({ racerId: 'second', slot: 1, status: 'FINISHED', place: 2 }),
      racer({ racerId: 'racing', slot: 2, status: 'RACING', progressChars: 5 }),
      racer({ racerId: 'first', slot: 3, status: 'FINISHED', place: 1 }),
      racer({ racerId: 'dnfHigh', slot: 4, status: 'DNF', progressChars: 40 }),
      racer({ racerId: 'dnfTie', slot: 5, status: 'DNF', progressChars: 10 }),
    ]);
    expect(sorted.map((r) => r.racerId)).toEqual([
      'first',
      'second',
      'racing',
      'dnfHigh',
      'dnfLow',
      'dnfTie',
    ]);
  });
});
