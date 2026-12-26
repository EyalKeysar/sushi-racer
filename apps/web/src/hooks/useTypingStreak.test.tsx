import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createEngine, reduce, type EngineAction } from '@sushi/shared';
import { useState } from 'react';
import { streakLabel, useTypingStreak } from './useTypingStreak';

function typeWord(dispatch: (a: EngineAction) => void, word: string) {
  for (const char of word) dispatch({ type: 'insert', char });
}

describe('useTypingStreak', () => {
  it('increments streak on clean words and resets on typos', () => {
    const { result } = renderHook(() => {
      const [state, setState] = useState(() => createEngine('one two three four'));
      const streak = useTypingStreak(state);
      const dispatch = (a: EngineAction) => setState((s) => reduce(s, a));
      return { streak, dispatch };
    });

    act(() => typeWord(result.current.dispatch, 'one '));
    expect(result.current.streak.streak).toBe(1);
    expect(result.current.streak.wordPulse).toBe(1);

    act(() => typeWord(result.current.dispatch, 'two '));
    act(() => typeWord(result.current.dispatch, 'three '));
    expect(result.current.streak.streak).toBe(3);
    expect(result.current.streak.bestStreak).toBe(3);
    expect(streakLabel(result.current.streak.streak)).toBe('3× streak');

    // typo resets streak and increments errorPulse
    act(() => result.current.dispatch({ type: 'insert', char: 'z' }));
    expect(result.current.streak.streak).toBe(0);
    expect(result.current.streak.errorPulse).toBe(1);
    expect(result.current.streak.bestStreak).toBe(3);
  });

  it('formats milestone streak labels', () => {
    expect(streakLabel(2)).toBeNull();
    expect(streakLabel(3)).toBe('3× streak');
    expect(streakLabel(5)).toBe('5× Hot streak');
    expect(streakLabel(10)).toBe('10× On fire!');
    expect(streakLabel(15)).toBe('15× Master chef!');
  });
});
