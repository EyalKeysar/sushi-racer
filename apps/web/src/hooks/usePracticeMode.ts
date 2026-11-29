import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { DEFAULT_RULES, type RaceRules } from '@sushi/shared';

export type PracticeMode = 'classic' | 'sudden';

export const PRACTICE_MODES: { value: PracticeMode; label: string }[] = [
  { value: 'classic', label: 'Classic' },
  { value: 'sudden', label: 'Sudden Death' },
];

/** The practice variant, kept in the address (`?mode=sudden`). */
export function usePracticeMode() {
  const [params, setParams] = useSearchParams();
  const mode: PracticeMode = params.get('mode') === 'sudden' ? 'sudden' : 'classic';

  const setMode = useCallback(
    (next: PracticeMode) => setParams(next === 'classic' ? {} : { mode: next }, { replace: true }),
    [setParams],
  );

  const rules: RaceRules = useMemo(
    () => ({ ...DEFAULT_RULES, suddenDeath: mode === 'sudden' }),
    [mode],
  );

  return { mode, setMode, rules };
}
