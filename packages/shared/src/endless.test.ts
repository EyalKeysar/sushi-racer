import { describe, expect, it } from 'vitest';
import { ENDLESS_MAX_GAP, ENDLESS_TICK_MS } from './constants';
import { chaserWpm, startChaser, stepChaser } from './endless';

describe('Endless Belt', () => {
  it('speeds up with time, up to the cap', () => {
    expect([0, 30, 120, 180].map((s) => chaserWpm(s * 1000))).toEqual([15, 30, 75, 105]);
    expect(chaserWpm(370_000)).toBe(200);
    expect(chaserWpm(10_000_000)).toBe(200);
  });

  it('starts 40 characters behind', () => {
    expect(startChaser()).toEqual({ elapsedMs: 0, chaser: -40, over: false });
  });

  it('catches an idle player between 20 and 35 seconds', () => {
    let s = startChaser();
    while (!s.over) s = stepChaser(s, ENDLESS_TICK_MS, 0);
    expect(s.elapsedMs).toBeGreaterThan(20_000);
    expect(s.elapsedMs).toBeLessThan(35_000);
    expect(stepChaser(s, 1000, 500)).toBe(s); // nothing moves after the end
  });

  it('never lets a fast typist lead by more than the maximum', () => {
    let s = startChaser();
    // 240 WPM = 2 characters per tick
    for (let progress = 0; progress < 2000; progress += 2) {
      s = stepChaser(s, ENDLESS_TICK_MS, progress);
      expect(progress - s.chaser).toBeLessThanOrEqual(ENDLESS_MAX_GAP);
      expect(s.over).toBe(false);
    }
  });

  it('is caught as soon as the chopsticks reach you', () => {
    const s = stepChaser({ elapsedMs: 0, chaser: 9.9, over: false }, 1000, 10);
    expect(s.over).toBe(true);
  });
});
