import { describe, expect, it } from 'vitest';
import { FOG_LEVELS } from './constants';
import { decodeRules, DEFAULT_RULES, encodeRules, isRanked } from './rules';
import type { RaceRules } from './types';

const ALL: RaceRules[] = [false, true].flatMap((suddenDeath) =>
  [null, ...FOG_LEVELS].map((fog) => ({ suddenDeath, fog })),
);

describe('race rules', () => {
  it('round-trips all 8 combinations', () => {
    expect(ALL).toHaveLength(8);
    for (const rules of ALL) expect(decodeRules(encodeRules(rules))).toEqual(rules);
    expect(new Set(ALL.map(encodeRules)).size).toBe(8);
  });

  it('uses the documented strings', () => {
    expect(encodeRules(DEFAULT_RULES)).toBe('');
    expect(encodeRules({ suddenDeath: true, fog: null })).toBe('SD');
    expect(encodeRules({ suddenDeath: false, fog: 'MIST' })).toBe('FOG:MIST');
    expect(encodeRules({ suddenDeath: true, fog: 'WHITEOUT' })).toBe('SD,FOG:WHITEOUT');
  });

  it('ignores unknown parts', () => {
    expect(decodeRules('NEW,SD,FOG:SMOKE,,FOG:FOG')).toEqual({ suddenDeath: true, fog: 'FOG' });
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
