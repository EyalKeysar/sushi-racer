import { useContext, useEffect, useRef } from 'react';
import { CommandsContextForHooks } from './CommandsContext';
import type { Command } from './types';

/**
 * Adds a page's commands to the command line while the page is open. The latest list is always
 * used, so the commands may close over the page's state freely. Outside a `CommandsProvider`
 * (tests of a single page) it does nothing.
 */
export function useCommands(commands: readonly Command[]) {
  const api = useContext(CommandsContextForHooks);
  const latest = useRef(commands);
  latest.current = commands;
  useEffect(() => api?.register(() => latest.current), [api]);
}
