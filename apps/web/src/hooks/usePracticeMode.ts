import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { DIFFICULTY_LEVELS, FOG_LEVELS, type FogLevel, type RaceRules } from '@sushi/shared';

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

  const asDifficulty = Number(params.get('difficulty'));
  const difficulty = DIFFICULTY_LEVELS.find((n) => n === asDifficulty) ?? null;

  /** writes the address; the chosen difficulty survives a change of mode */
  const write = useCallback(
    (next: PracticeMode, fog: FogLevel, level: number | null) => {
      const query: Record<string, string> = {};
      if (next !== 'classic') query.mode = next;
      if (next === 'fog') query.fog = fog.toLowerCase();
      if (level !== null) query.difficulty = String(level);
      setParams(query, { replace: true });
    },
    [setParams],
  );
  const go = useCallback(
    (next: PracticeMode, fog: FogLevel) => write(next, fog, difficulty),
    [write, difficulty],
  );
  const setDifficulty = useCallback(
    (level: number | null) => write(mode, fogLevel, level),
    [write, mode, fogLevel],
  );
  const setMode = useCallback((next: PracticeMode) => go(next, fogLevel), [go, fogLevel]);
  const setFogLevel = useCallback((fog: FogLevel) => go('fog', fog), [go]);

  const rules: RaceRules = useMemo(
    () => ({
      suddenDeath: mode === 'sudden',
      fog: mode === 'fog' ? fogLevel : null,
      language: null,
    }),
    [mode, fogLevel],
  );

  return { mode, setMode, fogLevel, setFogLevel, difficulty, setDifficulty, rules };
}
