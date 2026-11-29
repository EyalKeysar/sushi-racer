import type { FogLevel, RaceRules } from '@sushi/shared';

export const FOG_LABELS: Record<FogLevel, string> = {
  MIST: 'Mist',
  FOG: 'Fog',
  WHITEOUT: 'Whiteout',
};

/** The sentence describing a table's rules, or null for a plain race. */
export function rulesLine(rules: RaceRules): string | null {
  const parts = [
    rules.suddenDeath ? 'Sudden Death' : null,
    rules.fog ? `Fog (${FOG_LABELS[rules.fog]})` : null,
  ].filter(Boolean);
  return parts.length ? `Rules: ${parts.join(' · ')}` : null;
}
