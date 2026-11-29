import { useEffect, useRef, useState } from 'react';
import { apiPost } from '../lib/api';
import type { SoloRun } from './useSoloRun';

export interface SuddenStreak {
  /** clean passages in a row */
  streak: number;
  best: number;
  /** what the last mistake ended */
  ended: number;
}

const STREAK_KEY = 'sr.suddenStreak';
const BEST_KEY = 'sr.suddenBest';
/** typing time spent on the current streak, for the leaderboard */
const TIME_KEY = 'sr.suddenMs';

function read(key: string): number {
  const n = Number(localStorage.getItem(key));
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/** Sudden Death in practice: the first mistake fails the run; clean passages build a streak. */
export function useSuddenStreak(run: SoloRun, enabled: boolean): SuddenStreak {
  const [value, setValue] = useState<SuddenStreak>(() => ({
    streak: read(STREAK_KEY),
    best: read(BEST_KEY),
    ended: 0,
  }));
  const counted = useRef<SoloRun['result']>(null);
  const { phase, result, fail } = run;
  // not the `error-start` event: see useElimination
  const { hasError } = run.engine;

  useEffect(() => {
    if (!enabled || phase !== 'racing' || !hasError) return;
    fail();
    const ended = read(STREAK_KEY);
    const durationMs = read(TIME_KEY);
    localStorage.setItem(STREAK_KEY, '0');
    localStorage.setItem(TIME_KEY, '0');
    setValue({ streak: 0, best: read(BEST_KEY), ended });
    if (ended > 0) {
      // the streak is also kept locally, so a failed upload only misses the leaderboard
      apiPost('/api/games/results', {
        game: 'SUDDEN_DEATH',
        score: ended,
        durationMs,
        meta: {},
      }).catch(() => {});
    }
  }, [enabled, phase, hasError, fail]);

  useEffect(() => {
    if (!enabled || !result || counted.current === result) return;
    counted.current = result;
    const streak = read(STREAK_KEY) + 1;
    const best = Math.max(streak, read(BEST_KEY));
    localStorage.setItem(STREAK_KEY, String(streak));
    localStorage.setItem(BEST_KEY, String(best));
    localStorage.setItem(TIME_KEY, String(read(TIME_KEY) + Math.round(result.durationMs)));
    setValue({ streak, best, ended: 0 });
  }, [enabled, result]);

  return value;
}
