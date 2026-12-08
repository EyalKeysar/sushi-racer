import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import type { ThemeSpec } from '@sushi/shared';
import { applyTheme } from '../themes/applyTheme';
import { rememberBootColors } from '../themes/bootColors';
import { storedTheme, storeTheme } from '../themes/custom';
import { WORLDS } from '../themes/worlds';

export type Theme = 'light' | 'dark';

interface Prefs {
  /** light or dark, whichever is showing */
  theme: Theme;
  /** switches the classic look between light and dark */
  toggleTheme: () => void;
  /** 'classic', the id of one of `worlds`, or the id of `customTheme` */
  world: string;
  /** the chosen world's theme; null for classic */
  worldSpec: ThemeSpec | null;
  setWorld: (id: string) => void;
  worlds: readonly ThemeSpec[];
  /** the last player-made theme used, if any */
  customTheme: ThemeSpec | null;
  /** keeps a player-made theme in this browser and shows it */
  applyCustom: (spec: ThemeSpec) => void;
  reduceMotion: boolean;
  setReduceMotion: (v: boolean) => void;
}

const PrefsContext = createContext<Prefs | null>(null);

function initialTheme(): Theme {
  const stored = localStorage.getItem('sr.theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [classicTheme, setTheme] = useState<Theme>(initialTheme);
  const [storedWorld, setStoredWorld] = useState(
    () => localStorage.getItem('sr.world') ?? 'classic',
  );
  const [customTheme, setCustomTheme] = useState(storedTheme);
  // an unknown stored id means classic
  const spec =
    WORLDS.find((w) => w.id === storedWorld) ??
    (customTheme?.id === storedWorld ? customTheme : null);
  const world = spec?.id ?? 'classic';
  const theme = spec?.scheme ?? classicTheme;
  const [reduceMotion, setReduceMotionState] = useState(
    () => localStorage.getItem('sr.reduceMotion') === '1',
  );

  useLayoutEffect(() => {
    applyTheme(spec);
    if (!spec) document.documentElement.classList.toggle('dark', classicTheme === 'dark');
    rememberBootColors();
  }, [spec, classicTheme]);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      localStorage.setItem('sr.theme', next);
      return next;
    });
  }, []);

  const setWorld = useCallback((id: string) => {
    localStorage.setItem('sr.world', id);
    setStoredWorld(id);
  }, []);

  const applyCustom = useCallback(
    (next: ThemeSpec) => {
      storeTheme(next);
      setCustomTheme(next);
      setWorld(next.id);
    },
    [setWorld],
  );

  const setReduceMotion = useCallback((v: boolean) => {
    localStorage.setItem('sr.reduceMotion', v ? '1' : '0');
    setReduceMotionState(v);
  }, []);

  return (
    <PrefsContext.Provider
      value={{
        theme,
        toggleTheme,
        world,
        worldSpec: spec,
        setWorld,
        worlds: WORLDS,
        customTheme,
        applyCustom,
        reduceMotion,
        setReduceMotion,
      }}
    >
      {children}
    </PrefsContext.Provider>
  );
}

/** The world showing, if any; also usable without the provider. */
export function useWorldSpec(): ThemeSpec | null {
  return useContext(PrefsContext)?.worldSpec ?? null;
}

/** Theme without requiring the provider (falls back to the <html> class). */
export function useTheme(): Theme {
  const ctx = useContext(PrefsContext);
  if (ctx) return ctx.theme;
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used inside PrefsProvider');
  return ctx;
}
