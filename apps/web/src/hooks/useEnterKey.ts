import { useEffect } from 'react';
import { action } from '../commands/page';
import { useCommands } from '../commands/useCommands';
import { keysTaken } from '../lib/keyboard';

const AGAIN = { words: ['again'], summary: 'Go again' };

/**
 * Calls `onEnter` for Enter anywhere on the page except on buttons, links and selects, which
 * handle it themselves. For "press Enter to go again" screens, where a focused button would also
 * react to a space typed in full flow. The command line gets the same action as `again` (or
 * the words given).
 */
export function useEnterKey(onEnter: () => void, command = AGAIN) {
  useCommands([action(command.words, command.summary, onEnter)]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || keysTaken()) return;
      if ((e.target as Element | null)?.closest?.('button, a, select')) return;
      e.preventDefault();
      onEnter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEnter]);
}
