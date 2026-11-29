import { THEME_TOKENS, type ThemeSpec } from '@sushi/shared';

/**
 * Puts a theme on `<html>`, or with null takes every trace of one away (classic). In classic the
 * caller decides between light and dark.
 */
export function applyTheme(spec: ThemeSpec | null) {
  const root = document.documentElement;
  for (const token of THEME_TOKENS) {
    if (spec) root.style.setProperty(`--sr-${token}`, spec.colors[token]);
    else root.style.removeProperty(`--sr-${token}`);
  }
  if (spec) {
    root.classList.toggle('dark', spec.scheme === 'dark');
    root.dataset.belt = spec.belt;
  } else {
    delete root.dataset.belt;
    if (root.getAttribute('style') === '') root.removeAttribute('style');
  }
}
