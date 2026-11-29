import type { CodeLanguage, FogLevel, RaceRules } from '@sushi/shared';

export const FOG_LABELS: Record<FogLevel, string> = {
  MIST: 'Mist',
  FOG: 'Fog',
  WHITEOUT: 'Whiteout',
};

export const LANGUAGE_LABELS: Record<CodeLanguage, string> = {
  python: 'Python',
  javascript: 'JavaScript',
  c: 'C',
};

/** The sentence describing a table's rules, or null for a plain race. */
export function rulesLine(rules: RaceRules): string | null {
  const parts = [
    rules.suddenDeath ? 'Sudden Death' : null,
    rules.fog ? `Fog (${FOG_LABELS[rules.fog]})` : null,
    rules.language ? `Code Kitchen (${LANGUAGE_LABELS[rules.language]})` : null,
  ].filter(Boolean);
  return parts.length ? `Rules: ${parts.join(' · ')}` : null;
}
