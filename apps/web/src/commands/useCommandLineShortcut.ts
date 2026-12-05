import { useEffect } from 'react';
import {
  closeCommandLine,
  commandLineBlocked,
  isCommandLineOpen,
  openCommandLine,
} from './commandLineStore';

const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * Ctrl+K (⌘K) opens and closes the command line anywhere; `/` opens it when no text field has the
 * focus, so it is still a character in a passage. Runs before every other key listener.
 */
export function useCommandLineShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const command = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
      if (command && e.key.toLowerCase() === 'k') {
        // the browser's own Ctrl+K (search) never opens, even while blocked
        e.preventDefault();
        e.stopPropagation();
        if (isCommandLineOpen()) closeCommandLine();
        else openCommandLine();
        return;
      }
      const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!slash || isCommandLineOpen() || commandLineBlocked() || isTextField(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      openCommandLine();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}
