import type { RaceRules } from '@sushi/shared';
import type { RaceRule } from './rules';
import { suddenDeath } from './suddenDeath';

/** The hooks that make a race follow a rule set. */
export function hooksFor(rules: RaceRules): RaceRule[] {
  return rules.suddenDeath ? [suddenDeath] : [];
}
