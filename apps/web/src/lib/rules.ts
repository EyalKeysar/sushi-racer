import type { RaceRules } from '@sushi/shared';

/** The sentence describing a table's rules, or null for a plain race. */
export function rulesLine(rules: RaceRules): string | null {
  const parts = [rules.suddenDeath ? 'Sudden Death' : null].filter(Boolean);
  return parts.length ? `Rules: ${parts.join(' · ')}` : null;
}
