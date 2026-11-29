import { useEffect } from 'react';

/**
 * Calls `onEnter` for Enter anywhere on the page except on buttons, links and selects, which
 * handle it themselves. For "press Enter to go again" screens, where a focused button would also
 * react to a space typed in full flow.
 */
export function useEnterKey(onEnter: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat) return;
      if ((e.target as Element | null)?.closest?.('button, a, select')) return;
      e.preventDefault();
      onEnter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEnter]);
}
