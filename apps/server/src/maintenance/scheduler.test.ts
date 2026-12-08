import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startJobs } from './scheduler';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('startJobs', () => {
  it('runs a job after its delay, then again, even after a failure', async () => {
    let runs = 0;
    const stop = startJobs([
      {
        name: 'test',
        firstAfterMs: 1000,
        everyMs: 5000,
        run: () => {
          runs++;
          return runs === 1 ? Promise.reject(new Error('first fails')) : Promise.resolve();
        },
      },
    ]);
    await vi.advanceTimersByTimeAsync(999);
    expect(runs).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(runs).toBe(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(runs).toBe(2);
    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(runs).toBe(2);
  });
});
