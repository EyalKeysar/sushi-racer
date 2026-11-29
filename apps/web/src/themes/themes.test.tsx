import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { contrastProblems, parseThemeSpec, THEME_TOKENS, type ThemeSpec } from '@sushi/shared';
import { Header } from '../components/layout/Header';
import { renderRoutes } from '../test/utils';
import { applyTheme } from './applyTheme';
import { WORLDS } from './worlds';

const css = readFileSync(resolve(__dirname, '../styles/tokens.css'), 'utf8');

/** the colours of `:root` or `.dark` in tokens.css */
function classic(selector: string): ThemeSpec['colors'] {
  const block = css.split(`${selector} {`)[1]!.split('}')[0]!;
  return Object.fromEntries(
    THEME_TOKENS.map((t) => [t, new RegExp(`--sr-${t}: (#[0-9a-f]{6});`).exec(block)![1]!]),
  ) as ThemeSpec['colors'];
}

describe('built-in themes', () => {
  it.each([':root', '.dark'])('classic %s is readable', (selector) => {
    expect(contrastProblems(classic(selector))).toEqual([]);
  });

  it.each(WORLDS.map((w) => [w.name, w] as const))('%s is valid and readable', (_, world) => {
    expect(parseThemeSpec(world)).toEqual(world);
    expect(contrastProblems(world.colors)).toEqual([]);
  });

  it('has the six worlds, each with its own id', () => {
    expect(new Set(WORLDS.map((w) => w.id)).size).toBe(6);
  });
});

describe('switching worlds', () => {
  const root = document.documentElement;
  afterEach(() => {
    cleanup();
    applyTheme(null);
    root.classList.remove('dark');
    localStorage.clear();
  });

  it('leaves no inline styles after going back to classic', () => {
    applyTheme(WORLDS[0]!);
    expect(root.style.getPropertyValue('--sr-bg')).toBe(WORLDS[0]!.colors.bg);
    expect(root.dataset.belt).toBe('neon');
    expect(root).toHaveClass('dark');
    applyTheme(null);
    expect(root.getAttribute('style')).toBeNull();
    expect(root.dataset.belt).toBeUndefined();
  });

  it('picks a world in the header, fixing the scheme, and remembers it', async () => {
    localStorage.setItem('sr.theme', 'dark');
    renderRoutes([{ path: '/', element: <Header account={<span />} /> }], '/');
    const picker = screen.getByRole('combobox', { name: 'World' });
    await userEvent.selectOptions(picker, 'edo-woodblock');
    expect(localStorage.getItem('sr.world')).toBe('edo-woodblock');
    expect(root).not.toHaveClass('dark');
    expect(root.dataset.belt).toBe('bamboo');
    expect(screen.getByRole('button', { name: 'Theme is set by the world' })).toBeDisabled();

    await userEvent.selectOptions(picker, 'classic');
    expect(root.getAttribute('style')).toBeNull();
    expect(root).toHaveClass('dark'); // your own choice again
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeEnabled();
  });

  it('falls back to classic for an unknown stored world', () => {
    localStorage.setItem('sr.world', 'atlantis');
    renderRoutes([{ path: '/', element: <Header account={<span />} /> }], '/');
    expect(screen.getByRole('combobox', { name: 'World' })).toHaveValue('classic');
    expect(root.getAttribute('style')).toBeNull();
  });
});
