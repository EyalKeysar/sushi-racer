import { StrictMode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeCommandLine,
  openCommandLine,
  resetCommandLineForTests,
} from '../commands/commandLineStore';
import { useSoloRun, type SoloRunOptions } from './useSoloRun';

const TEXT = 'ab cd';

function setup(onFinish?: SoloRunOptions['onFinish'], pausable = false) {
  const hook = renderHook(() => useSoloRun({ countdownMs: 1000, onFinish, pausable }), {
    wrapper: StrictMode,
  });
  const run = () => hook.result.current;
  const start = (text = TEXT) => act(() => run().start(text));
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const type = (chars: string) =>
    act(() => {
      for (const char of chars) run().engine.dispatch({ type: 'insert', char });
    });
  return { hook, run, start, wait, type };
}

describe('useSoloRun', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => {
    vi.useRealTimers();
    resetCommandLineForTests();
  });

  it('starts no countdown after unmounting (a passage that arrives late)', () => {
    const { hook, run } = setup();
    const start = run().start;
    hook.unmount();
    start(TEXT);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears a running countdown on unmount', () => {
    const { hook, start } = setup();
    start();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    hook.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('starts idle and locked', () => {
    const { run, type } = setup();
    expect(run().phase).toBe('idle');
    type('a');
    expect(run().engine.progressChars).toBe(0);
  });

  it('counts down, then unlocks at GO', () => {
    const { run, start, wait, type } = setup();
    start();
    expect(run().phase).toBe('countdown');
    expect(run().goAt).toBe(1_001_000);
    expect(run().engine.state.text).toBe(TEXT);
    type('a');
    expect(run().engine.progressChars).toBe(0);
    wait(999);
    expect(run().phase).toBe('countdown');
    wait(1);
    expect(run().phase).toBe('racing');
    expect(run().perfGo).not.toBeNull();
    type('a');
    expect(run().engine.progressChars).toBe(1);
  });

  it('finishes with a result and calls onFinish once per run', () => {
    const onFinish = vi.fn();
    const { run, start, wait, type, hook } = setup(onFinish);
    start();
    wait(1000);
    wait(2000);
    type(TEXT);
    expect(run().phase).toBe('finished');
    expect(run().result).toMatchObject({ accuracy: 100, durationMs: 2000 });
    expect(run().result!.wpm).toBeCloseTo(30);
    hook.rerender();
    expect(onFinish).toHaveBeenCalledOnce();
    expect(onFinish.mock.calls[0]![1]).toMatchObject({ finished: true, totalKeystrokes: 5 });

    start('x');
    expect(run().result).toBeNull();
    wait(1000);
    type('x');
    expect(onFinish).toHaveBeenCalledTimes(2);
  });

  it('locks the input after fail', () => {
    const onFinish = vi.fn();
    const { run, start, wait, type } = setup(onFinish);
    start();
    act(() => run().fail());
    expect(run().phase).toBe('countdown'); // only a racing run can fail
    wait(1000);
    type('a');
    act(() => run().fail());
    expect(run().phase).toBe('failed');
    type('b cd');
    expect(run().engine.progressChars).toBe(1);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('stop goes back to idle and cancels the countdown', () => {
    const { run, start, wait } = setup();
    start();
    act(() => run().stop());
    expect(run()).toMatchObject({ phase: 'idle', goAt: null, perfGo: null, result: null });
    expect(vi.getTimerCount()).toBe(0);
    wait(5000);
    expect(run().phase).toBe('idle');
  });

  it('clears its timer on unmount', () => {
    const { hook, start } = setup();
    start();
    expect(vi.getTimerCount()).toBe(1);
    hook.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  describe('pausing', () => {
    const line = (open: boolean) => act(() => void (open ? openCommandLine() : closeCommandLine()));

    it('stops while the command line is open and leaves the paused time out', () => {
      const onFinish = vi.fn();
      const { run, start, wait, type } = setup(onFinish, true);
      start();
      wait(1000);
      wait(1000);
      type('ab');
      line(true);
      expect(run().phase).toBe('paused');
      type(' c');
      expect(run().engine.progressChars).toBe(2);
      wait(60_000);

      line(false);
      expect(run().phase).toBe('countdown');
      expect(run().goAt).toBe(Date.now() + 1000);
      wait(1000);
      expect(run().phase).toBe('racing');
      wait(1000);
      type(' cd');
      // two seconds of typing, as if there had been no pause
      expect(run().result).toMatchObject({ durationMs: 2000 });
      expect(run().result!.wpm).toBeCloseTo(30);
      expect(onFinish).toHaveBeenCalledOnce();
    });

    it('holds the countdown too, and starts it again on return', () => {
      const { run, start, wait } = setup(undefined, true);
      start();
      wait(500);
      line(true);
      expect(run().phase).toBe('paused');
      wait(5000);
      expect(run().phase).toBe('paused');
      line(false);
      wait(999);
      expect(run().phase).toBe('countdown');
      wait(1);
      expect(run().phase).toBe('racing');
    });

    it('keeps going when the run cannot pause (the daily try)', () => {
      const { run, start, wait } = setup();
      start();
      wait(1000);
      line(true);
      expect(run().phase).toBe('racing');
    });
  });
});
