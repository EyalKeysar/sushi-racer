import type { SushiKind, ThemeSpec, ThemesDTO } from '@sushi/shared';
import type { Theme } from '../../context/PrefsContext';

/** What the global commands may use, gathered by `useGlobalCommands` (and faked in tests). */
export interface GlobalDeps {
  /** browser back */
  back: () => void;
  /** a new private room; resolves to its code, throws with the reason */
  createRoom: () => Promise<string>;
  /** the signed-in player's name; null for a guest */
  username: string | null;
  /** false until the identity has arrived */
  hasIdentity: boolean;
  setSushi: (kind: SushiKind) => Promise<void>;
  logout: () => Promise<void>;
  theme: Theme;
  toggleTheme: () => void;
  world: string;
  worldSpec: ThemeSpec | null;
  setWorld: (id: string) => void;
  worlds: readonly ThemeSpec[];
  customTheme: ThemeSpec | null;
  applyCustom: (spec: ThemeSpec) => void;
  /** the server's themes, once they have loaded */
  themes: ThemesDTO | null;
  reduceMotion: boolean;
  setReduceMotion: (on: boolean) => void;
}
