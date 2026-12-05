import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  closeCommandLine,
  openCommandLine,
  resetCommandLineForTests,
} from '../commands/commandLineStore';
import { useTimedDrill } from './useTimedDrill';

beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => {
  vi.useRealTimers();
  resetCommandLineForTests();
});

it('stops the clock while the command line is open, then counts down again', () => {
  const { result } = renderHook(() =>
    useTimedDrill({ durationMs: 10_000, countdownMs: 1000, write: () => 'ab '.repeat(200) }),
  );
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  wait(1000);
  expect(result.current.phase).toBe('running');
  wait(4000);
  expect(result.current.remainingMs).toBe(6000);

  act(() => void openCommandLine());
  expect(result.current.phase).toBe('paused');
  wait(60_000);
  expect(result.current.remainingMs).toBe(6000);
  act(() => result.current.engine.dispatch({ type: 'insert', char: 'a' }));
  expect(result.current.engine.progressChars).toBe(0);

  act(() => closeCommandLine());
  expect(result.current.phase).toBe('countdown');
  expect(result.current.goAt).toBe(Date.now() + 1000);
  wait(1000);
  expect(result.current.phase).toBe('running');
  wait(2000);
  expect(result.current.remainingMs).toBe(4000);
  wait(4000);
  expect(result.current.phase).toBe('done');
});
