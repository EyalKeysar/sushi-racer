import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IdleTimers } from './idleTimers';

describe('IdleTimers', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('fires once after the delay and forgets the key', () => {
    const idle = new IdleTimers<string>();
    const fn = vi.fn();
    idle.arm('ABC234', 1000, fn);
    expect(idle.armed('ABC234')).toBe(true);
    vi.advanceTimersByTime(999);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(idle.size).toBe(0);
  });

  it('keeps the first arm: arming again does not restart the clock', () => {
    const idle = new IdleTimers<string>();
    const fn = vi.fn();
    idle.arm('k', 1000, fn);
    vi.advanceTimersByTime(600);
    idle.arm('k', 1000, fn);
    vi.advanceTimersByTime(400);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('disarms one key or all of them', () => {
    const idle = new IdleTimers<string>();
    const fn = vi.fn();
    idle.arm('a', 1000, fn);
    idle.arm('b', 1000, fn);
    idle.disarm('a');
    expect(idle.size).toBe(1);
    idle.clearAll();
    vi.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
    expect(idle.size).toBe(0);
  });

  it('reports an error from the callback instead of throwing', () => {
    const onError = vi.fn();
    const idle = new IdleTimers<string>(onError);
    idle.arm('k', 10, () => {
      throw new Error('boom');
    });
    vi.advanceTimersByTime(10);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'boom' }));
  });
});
