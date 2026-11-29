import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { FOG_LEVELS, type FogLevel, type RaceRules } from '@sushi/shared';

export type PracticeMode = 'classic' | 'sudden' | 'fog';

export const PRACTICE_MODES: { value: PracticeMode; label: string }[] = [
  { value: 'classic', label: 'Classic' },
  { value: 'sudden', label: 'Sudden Death' },
  { value: 'fog', label: 'Fog of Rice' },
];

const DEFAULT_FOG: FogLevel = 'MIST';

/** The practice variant, kept in the address (`?mode=sudden`, `?mode=fog&fog=whiteout`). */
export function usePracticeMode() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('mode');
  const mode: PracticeMode = asked === 'sudden' || asked === 'fog' ? asked : 'classic';
  const level = params.get('fog')?.toUpperCase();
  const fogLevel = FOG_LEVELS.find((l) => l === level) ?? DEFAULT_FOG;

  const go = useCallback(
    (next: PracticeMode, fog: FogLevel) => {
      if (next === 'classic') setParams({}, { replace: true });
      else if (next === 'sudden') setParams({ mode: next }, { replace: true });
      else setParams({ mode: next, fog: fog.toLowerCase() }, { replace: true });
    },
    [setParams],
  );
  const setMode = useCallback((next: PracticeMode) => go(next, fogLevel), [go, fogLevel]);
  const setFogLevel = useCallback((fog: FogLevel) => go('fog', fog), [go]);

  const rules: RaceRules = useMemo(
    () => ({ suddenDeath: mode === 'sudden', fog: mode === 'fog' ? fogLevel : null }),
    [mode, fogLevel],
  );

  return { mode, setMode, fogLevel, setFogLevel, rules };
}
