import { useEffect, useRef, useState } from 'react';
import type { EngineState } from '@sushi/shared';

export interface TypingStreak {
  /** consecutive words committed without an error */
  streak: number;
  /** highest streak reached in this passage */
  bestStreak: number;
  /** increments on every committed word or finish */
  wordPulse: number;
  /** increments when a typo starts or input is blocked */
  errorPulse: number;
}

/** Tracks clean-word streaks and discrete word/error pulses from a typing engine state. */
export function useTypingStreak(state: EngineState): TypingStreak {
  const [info, setInfo] = useState<TypingStreak>({
    streak: 0,
    bestStreak: 0,
    wordPulse: 0,
    errorPulse: 0,
  });
  const dirtyWord = useRef(false);
  const prevRef = useRef(state);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = state;

    if (state.text !== prev.text || (state.totalKeystrokes === 0 && prev.totalKeystrokes > 0)) {
      dirtyWord.current = false;
      setInfo({ streak: 0, bestStreak: 0, wordPulse: 0, errorPulse: 0 });
      return;
    }
    if (state === prev) return;

    if (state.lastEvent === 'error-start' || state.lastEvent === 'blocked') {
      dirtyWord.current = true;
      setInfo((cur) => ({ ...cur, streak: 0, errorPulse: cur.errorPulse + 1 }));
    } else if (state.lastEvent === 'commit' || state.lastEvent === 'finish') {
      const clean = !dirtyWord.current;
      dirtyWord.current = false;
      setInfo((cur) => {
        const nextStreak = clean ? cur.streak + 1 : 0;
        return {
          streak: nextStreak,
          bestStreak: Math.max(cur.bestStreak, nextStreak),
          wordPulse: cur.wordPulse + 1,
          errorPulse: cur.errorPulse,
        };
      });
    }
  }, [state]);

  return info;
}

export function streakLabel(streak: number): string | null {
  if (streak >= 15) return `${streak}× Master chef!`;
  if (streak >= 10) return `${streak}× On fire!`;
  if (streak >= 5) return `${streak}× Hot streak`;
  if (streak >= 3) return `${streak}× streak`;
  return null;
}
