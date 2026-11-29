import { THEME_TOKENS, type ThemeSpec } from '@sushi/shared';
import css from '../styles/tokens.css?raw';

/** The classic colours of one scheme, read from the stylesheet so they are written down once. */
function colorsOf(selector: ':root' | '.dark'): ThemeSpec['colors'] {
  const block = css.split(`${selector} {`)[1]?.split('}')[0] ?? '';
  return Object.fromEntries(
    THEME_TOKENS.map((token) => [
      token,
      new RegExp(`--sr-${token}: (#[0-9a-fA-F]{6});`).exec(block)?.[1] ?? '#000000',
    ]),
  ) as ThemeSpec['colors'];
}

const classic = (scheme: 'light' | 'dark'): ThemeSpec => ({
  id: `classic-${scheme}`,
  name: `Classic ${scheme}`,
  scheme,
  belt: 'slats',
  scenery: 'none',
  particles: 'none',
  colors: colorsOf(scheme === 'light' ? ':root' : '.dark'),
});

export const CLASSIC_THEMES: readonly ThemeSpec[] = [classic('light'), classic('dark')];
