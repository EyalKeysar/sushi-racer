import { describe, expect, it } from 'vitest';
import { CODE_LANGUAGES, FOG_LEVELS } from './constants';
import { decodeRules, DEFAULT_RULES, encodeRules, isRanked } from './rules';
import type { RaceRules } from './types';

const ALL: RaceRules[] = [false, true].flatMap((suddenDeath) =>
  [null, ...FOG_LEVELS].flatMap((fog) =>
    [null, ...CODE_LANGUAGES].map((language) => ({ suddenDeath, fog, language })),
  ),
);

describe('race rules', () => {
  it('round-trips every combination', () => {
    expect(ALL).toHaveLength(32);
    for (const rules of ALL) expect(decodeRules(encodeRules(rules))).toEqual(rules);
    expect(new Set(ALL.map(encodeRules)).size).toBe(32);
  });

  it('uses the documented strings', () => {
    expect(encodeRules(DEFAULT_RULES)).toBe('');
    expect(encodeRules({ suddenDeath: true, fog: null, language: null })).toBe('SD');
    expect(encodeRules({ suddenDeath: false, fog: 'MIST', language: null })).toBe('FOG:MIST');
    expect(encodeRules({ suddenDeath: true, fog: 'WHITEOUT', language: null })).toBe(
      'SD,FOG:WHITEOUT',
    );
  });

  it('names the code language', () => {
    const rules = { suddenDeath: false, fog: null, language: 'c' } as const;
    expect(encodeRules(rules)).toBe('CODE:c');
    expect(decodeRules('SD,CODE:javascript')).toMatchObject({ language: 'javascript' });
    expect(decodeRules('CODE:cobol')).toEqual(DEFAULT_RULES);
  });

  it('ignores unknown parts', () => {
    expect(decodeRules('NEW,SD,FOG:SMOKE,,FOG:FOG')).toEqual({
      suddenDeath: true,
      fog: 'FOG',
      language: null,
    });
    expect(decodeRules('FOG:SMOKE')).toEqual(DEFAULT_RULES);
  });

  it('never hands out the shared default object', () => {
    decodeRules('').suddenDeath = true;
    expect(DEFAULT_RULES.suddenDeath).toBe(false);
  });

  it('ranks only prose without fog', () => {
    for (const rules of ALL) {
      expect(isRanked(rules, 'prose')).toBe(rules.fog === null);
      expect(isRanked(rules, 'code')).toBe(false);
    }
  });
});
