import { CODE_LANGUAGES, FOG_LEVELS } from './constants';
import type { FogLevel, RaceRules, TextKind } from './types';

export const DEFAULT_RULES: RaceRules = { suddenDeath: false, fog: null, language: null };

/** The stored form of a rule set: '', 'SD', 'FOG:MIST' or 'SD,FOG:WHITEOUT,CODE:python'. */
export function encodeRules(r: RaceRules): string {
  return [
    r.suddenDeath ? 'SD' : null,
    r.fog ? `FOG:${r.fog}` : null,
    r.language ? `CODE:${r.language}` : null,
  ]
    .filter(Boolean)
    .join(',');
}

const isFogLevel = (s: string): s is FogLevel => (FOG_LEVELS as readonly string[]).includes(s);

/** The reverse of `encodeRules`; unknown parts are ignored. */
export function decodeRules(s: string): RaceRules {
  const rules: RaceRules = { ...DEFAULT_RULES };
  for (const part of s.split(',')) {
    if (part === 'SD') rules.suddenDeath = true;
    else if (part.startsWith('FOG:')) {
      const level = part.slice('FOG:'.length);
      if (isFogLevel(level)) rules.fog = level;
    } else if (part.startsWith('CODE:')) {
      const asked = part.slice('CODE:'.length);
      rules.language = CODE_LANGUAGES.find((l) => l === asked) ?? rules.language;
    }
  }
  return rules;
}

/** A ranked result counts toward WPM statistics: prose, typed with the text visible. */
export function isRanked(rules: RaceRules, textKind: TextKind): boolean {
  return textKind === 'prose' && rules.fog === null;
}
