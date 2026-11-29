import { useCallback, useEffect, useRef, useState } from 'react';
import { parseThemeSpec, type ThemeDTO, type ThemesDTO } from '@sushi/shared';
import { apiGet } from '../lib/api';

const CHANGED = 'sr:themes-changed';

/** checked again here: these colours go straight into the page's styles */
const readable = (list: ThemeDTO[]) => list.filter((t) => !('error' in parseThemeSpec(t.spec)));

/** Tell every list of themes to load again (after saving or deleting one). */
export const themesChanged = () => window.dispatchEvent(new Event(CHANGED));

/**
 * The themes on the server: yours and the shared ones. `null` until they arrive, and again while
 * they reload after a change, so nothing acts on an outdated list.
 */
export function useThemes(identityId: string | undefined): ThemesDTO | null {
  const [themes, setThemes] = useState<ThemesDTO | null>(null);
  /** only the newest request may answer */
  const latest = useRef(0);

  const load = useCallback(() => {
    const request = ++latest.current;
    setThemes(null);
    apiGet<ThemesDTO>('/api/themes')
      .then((data) => {
        if (latest.current !== request) return;
        if (!Array.isArray(data?.mine) || !Array.isArray(data.shared)) return;
        setThemes({ mine: readable(data.mine), shared: readable(data.shared) });
      })
      // the built-in worlds work without the server
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (identityId === undefined) return;
    load();
    window.addEventListener(CHANGED, load);
    const current = latest;
    return () => {
      current.current += 1;
      window.removeEventListener(CHANGED, load);
    };
  }, [identityId, load]);

  return themes;
}
