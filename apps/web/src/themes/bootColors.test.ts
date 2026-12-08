import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { BOOT_KEY, rememberBootColors } from './bootColors';

const bootScript = readFileSync('public/theme-boot.js', 'utf8');
/** runs public/theme-boot.js as the browser would, before the app */
const runBootScript = () => new Function(bootScript)() as void;

const root = document.documentElement;

describe('theme boot (R30)', () => {
  afterEach(() => {
    localStorage.clear();
    root.className = '';
    root.removeAttribute('style');
  });

  it('remembers the applied theme and drops the stand-in background', () => {
    root.classList.add('dark');
    root.style.backgroundColor = 'rgb(1, 2, 3)';
    rememberBootColors();
    expect(root.hasAttribute('style')).toBe(false);
    expect(JSON.parse(localStorage.getItem(BOOT_KEY) ?? '{}')).toMatchObject({ dark: true });
  });

  it('puts back the dark class and background before the app starts', () => {
    localStorage.setItem(BOOT_KEY, JSON.stringify({ dark: true, bg: 'rgb(16, 20, 32)' }));
    localStorage.setItem('sr.reduceMotion', '1');
    runBootScript();
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('reduce-motion')).toBe(true);
    expect(root.style.backgroundColor).toBe('rgb(16, 20, 32)');
  });

  it('ignores a background that is not a colour', () => {
    localStorage.setItem(BOOT_KEY, JSON.stringify({ dark: false, bg: 'url(x)' }));
    runBootScript();
    expect(root.classList.contains('dark')).toBe(false);
    expect(root.style.backgroundColor).toBe('');
  });

  it('survives broken stored data', () => {
    localStorage.setItem(BOOT_KEY, '{nope');
    expect(runBootScript).not.toThrow();
  });
});
