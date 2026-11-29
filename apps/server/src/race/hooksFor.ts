import type { RaceRules } from '@sushi/shared';
import type { RaceRule } from './rules';

/** The hooks that make a race follow a rule set. */
export function hooksFor(_rules: RaceRules): RaceRule[] {
  return [];
}
