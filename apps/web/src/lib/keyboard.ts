import { useSyncExternalStore } from 'react';

/**
 * Who owns the keyboard. While something (the command line) has taken the keys, every page-level
 * `keydown` listener ignores them. Typing inputs need no check: they only get keys when focused.
 */

const holders = new Set<symbol>();
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

/**
 * Takes the keys until the returned function is called. Each call returns its own release, so two
 * owners never release each other, and releasing twice does nothing.
 */
export function takeKeys(owner: string): () => void {
  const token = Symbol(owner);
  holders.add(token);
  if (holders.size === 1) notify();
  return () => {
    if (!holders.delete(token)) return;
    if (holders.size === 0) notify();
  };
}

export function keysTaken(): boolean {
  return holders.size > 0;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useKeysTaken(): boolean {
  return useSyncExternalStore(subscribe, keysTaken, keysTaken);
}

/** For tests: forget every owner. */
export function resetKeysForTests() {
  if (holders.size === 0) return;
  holders.clear();
  notify();
}
