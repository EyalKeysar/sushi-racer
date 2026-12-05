import { useSyncExternalStore } from 'react';
import { useCommandLineOpen } from '../commands/commandLineStore';

const subscribe = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
};
const hidden = () => document.visibilityState === 'hidden';

/**
 * True while a solo game must stand still: the tab is hidden or the command line is open
 * (docs/COMMAND_LINE_PLAN.md §2.3). Both take the same path: pause, then a countdown on return.
 */
export function usePauseSignal(): boolean {
  const isHidden = useSyncExternalStore(subscribe, hidden, () => false);
  return useCommandLineOpen() || isHidden;
}
