import { parseThemeSpec, type ThemeSpec } from '@sushi/shared';

/** themes made here and not saved on the server */
export const LOCAL_PREFIX = 'custom-';
export const THEME_FILE_MAX_BYTES = 10_000;

const KEY = 'sr.customTheme';

export const localThemeId = () => `${LOCAL_PREFIX}${Math.random().toString(36).slice(2, 10)}`;

/** Reads a theme from a file's text. Returns the theme, or what is wrong. */
export function readTheme(text: string): ThemeSpec | { error: string } {
  if (text.length > THEME_FILE_MAX_BYTES) return { error: 'That file is too big for a theme.' };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { error: 'That file is not valid JSON.' };
  }
  return parseThemeSpec(value);
}

/** The custom theme in use, kept whole so it applies before anything loads. */
export function storedTheme(): ThemeSpec | null {
  const text = localStorage.getItem(KEY);
  if (text === null) return null;
  const spec = readTheme(text);
  return 'error' in spec ? null : spec;
}

export function storeTheme(spec: ThemeSpec) {
  localStorage.setItem(KEY, JSON.stringify(spec));
}
