import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';

export type Theme = 'light' | 'dark';

interface Prefs {
  theme: Theme;
  toggleTheme: () => void;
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
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [reduceMotion, setReduceMotionState] = useState(
    () => localStorage.getItem('sr.reduceMotion') === '1',
  );

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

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

  const setReduceMotion = useCallback((v: boolean) => {
    localStorage.setItem('sr.reduceMotion', v ? '1' : '0');
    setReduceMotionState(v);
  }, []);

  return (
    <PrefsContext.Provider value={{ theme, toggleTheme, reduceMotion, setReduceMotion }}>
      {children}
    </PrefsContext.Provider>
  );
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
