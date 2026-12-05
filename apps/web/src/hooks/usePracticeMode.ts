import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import {
  CODE_LANGUAGES,
  DIFFICULTY_LEVELS,
  FOG_LEVELS,
  type CodeLanguage,
  type FogLevel,
  type RaceRules,
} from '@sushi/shared';

export type PracticeMode = 'classic' | 'sudden' | 'fog' | 'code';

export const PRACTICE_MODES: { value: PracticeMode; label: string }[] = [
  { value: 'classic', label: 'Classic' },
  { value: 'sudden', label: 'Sudden Death' },
  { value: 'fog', label: 'Fog of Rice' },
  { value: 'code', label: 'Code Kitchen' },
];

export const DEFAULT_FOG: FogLevel = 'MIST';

export interface PracticeChoice {
  mode: PracticeMode;
  fog: FogLevel;
  language: CodeLanguage;
  difficulty: number | null;
}
type Choice = PracticeChoice;

/** The address's query for a practice variant; also used by the `play` command. */
export function practiceSearch(next: PracticeChoice): Record<string, string> {
  const query: Record<string, string> = {};
  if (next.mode !== 'classic') query.mode = next.mode;
  if (next.mode === 'fog') query.fog = next.fog.toLowerCase();
  if (next.mode === 'code') query.language = next.language;
  if (next.difficulty !== null) query.difficulty = String(next.difficulty);
  return query;
}

/** The practice variant, kept in the address (`?mode=fog&fog=whiteout`, `?mode=code&…`). */
export function usePracticeMode() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('mode');
  const mode: PracticeMode = PRACTICE_MODES.find((m) => m.value === asked)?.value ?? 'classic';
  const language = CODE_LANGUAGES.find((l) => l === params.get('language')) ?? CODE_LANGUAGES[0];
  const level = params.get('fog')?.toUpperCase();
  const fogLevel = FOG_LEVELS.find((l) => l === level) ?? DEFAULT_FOG;

  const asDifficulty = Number(params.get('difficulty'));
  const difficulty = DIFFICULTY_LEVELS.find((n) => n === asDifficulty) ?? null;

  /** writes the address; the chosen difficulty survives a change of mode */
  const write = useCallback(
    (next: Choice) => setParams(practiceSearch(next), { replace: true }),
    [setParams],
  );
  const choose = useCallback(
    (change: Partial<Choice>) => write({ mode, fog: fogLevel, language, difficulty, ...change }),
    [write, mode, fogLevel, language, difficulty],
  );
  const setMode = useCallback((next: PracticeMode) => choose({ mode: next }), [choose]);
  const setFogLevel = useCallback((fog: FogLevel) => choose({ mode: 'fog', fog }), [choose]);
  const setDifficulty = useCallback(
    (level: number | null) => choose({ difficulty: level }),
    [choose],
  );
  const setLanguage = useCallback(
    (next: CodeLanguage) => choose({ mode: 'code', language: next }),
    [choose],
  );

  const rules: RaceRules = useMemo(
    () => ({
      suddenDeath: mode === 'sudden',
      fog: mode === 'fog' ? fogLevel : null,
      language: mode === 'code' ? language : null,
    }),
    [mode, fogLevel, language],
  );

  /** what to ask the server for */
  const passageQuery =
    mode === 'code'
      ? `kind=code&language=${language}`
      : difficulty === null
        ? ''
        : `difficulty=${difficulty}`;

  return {
    mode,
    setMode,
    fogLevel,
    setFogLevel,
    language,
    setLanguage,
    difficulty,
    setDifficulty,
    rules,
    passageQuery,
  };
}
