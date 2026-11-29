import { describe, expect, it } from 'vitest';
import {
  contrastProblems,
  contrastRatio,
  parseThemeSpec,
  THEME_TOKENS,
  type ThemeSpec,
} from './theme';

const colors = Object.fromEntries(THEME_TOKENS.map((t) => [t, '#000000'])) as ThemeSpec['colors'];
const good: ThemeSpec = {
  id: 'mine',
  name: 'Mine',
  scheme: 'dark',
  belt: 'slats',
  scenery: 'none',
  particles: 'none',
  colors,
};

describe('contrast', () => {
  it('follows WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
    expect(contrastRatio('#FFFFFF', '#767676')).toBeCloseTo(4.54, 2);
  });

  it('names each unreadable pair', () => {
    expect(contrastProblems(colors)).toHaveLength(8);
    const readable = {
      ...colors,
      bg: '#ffffff',
      surface: '#ffffff',
      primary: '#ffffff',
    };
    expect(contrastProblems(readable)).toEqual([]);
    expect(contrastProblems({ ...readable, link: '#999999' })).toEqual([
      'link on surface is 2.8:1, needs 4.5:1',
    ]);
    expect(contrastProblems({ ...readable, focus: '#949494' })).toEqual([]);
  });
});

describe('parseThemeSpec', () => {
  it('returns a copy of a good theme', () => {
    const parsed = parseThemeSpec(JSON.parse(JSON.stringify(good)));
    expect(parsed).toEqual(good);
  });

  it.each([
    ['not an object', 'nope'],
    ['an array', [good]],
    ['an extra field', { ...good, css: 'body{}' }],
    ['a missing field', { ...good, belt: undefined, id: undefined }],
    ['an extra colour', { ...good, colors: { ...colors, shadow: '#000000' } }],
    ['a missing colour', { ...good, colors: { bg: '#000000' } }],
    ['url()', { ...good, colors: { ...colors, bg: 'url(http://x/y.png)' } }],
    ['short hex', { ...good, colors: { ...colors, bg: '#000' } }],
    ['hex with a tail', { ...good, colors: { ...colors, bg: '#000000;x:y' } }],
    ['hex with a newline', { ...good, colors: { ...colors, bg: '#000000\n' } }],
    ['a colour that is not text', { ...good, colors: { ...colors, bg: 0 } }],
    ['a long name', { ...good, name: 'x'.repeat(31) }],
    ['an empty name', { ...good, name: '  ' }],
    ['markup in the name', { ...good, name: '<img>' }],
    ['an odd id', { ...good, id: '../x' }],
    ['an unknown scheme', { ...good, scheme: 'sepia' }],
    ['an unknown belt', { ...good, belt: 'lava' }],
    ['unknown scenery', { ...good, scenery: 'url(x)' }],
    ['unknown particles', { ...good, particles: 'confetti' }],
    ['a prototype key', JSON.parse('{"__proto__":{"a":1}}')],
  ])('rejects %s', (_, value) => {
    expect(parseThemeSpec(value)).toHaveProperty('error');
  });

  it('accepts a 30-character name', () => {
    expect(parseThemeSpec({ ...good, name: 'x'.repeat(30) })).not.toHaveProperty('error');
  });
});
