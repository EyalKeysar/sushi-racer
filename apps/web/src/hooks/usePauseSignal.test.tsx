import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  closeCommandLine,
  openCommandLine,
  resetCommandLineForTests,
  useCommandLineBlocked,
} from '../commands/commandLineStore';
import { usePauseSignal } from './usePauseSignal';

afterEach(() => {
  resetCommandLineForTests();
  vi.restoreAllMocks();
});

const setHidden = (hidden: boolean) =>
  act(() => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(hidden ? 'hidden' : 'visible');
    document.dispatchEvent(new Event('visibilitychange'));
  });

it('is on while the tab is hidden or the command line is open', () => {
  const { result } = renderHook(() => usePauseSignal());
  expect(result.current).toBe(false);
  act(() => void openCommandLine());
  expect(result.current).toBe(true);
  act(() => closeCommandLine());
  expect(result.current).toBe(false);
  setHidden(true);
  expect(result.current).toBe(true);
  setHidden(false);
  expect(result.current).toBe(false);
});

it('stays off when the command line is blocked', () => {
  const { result } = renderHook(() => {
    useCommandLineBlocked('Not now');
    return usePauseSignal();
  });
  act(() => void openCommandLine());
  expect(result.current).toBe(false);
});
