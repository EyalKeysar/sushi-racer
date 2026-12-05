import { useEffect, useSyncExternalStore } from 'react';

/**
 * Whether the command line is open, and what keeps it shut. Outside React, so the header button,
 * the shortcut and the games that pause (K05) all read the same state.
 */

let open = false;
const blockers = new Map<symbol, string>();
const notes = new Map<symbol, string>();
const listeners = new Set<() => void>();

const notify = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** why the command line cannot open now, or null */
export function commandLineBlocked(): string | null {
  return blockers.values().next().value ?? null;
}

export function isCommandLineOpen(): boolean {
  return open;
}

/** Opens the command line, unless something blocks it. Returns whether it is open. */
export function openCommandLine(): boolean {
  if (open || commandLineBlocked()) return open;
  open = true;
  notify();
  return true;
}

export function closeCommandLine() {
  if (!open) return;
  open = false;
  notify();
}

let focusNext: HTMLElement | null = null;

/**
 * Where the focus goes when the command line closes: a part of the page a command showed. The page
 * is inert behind the open line, so it cannot take the focus before.
 */
export function focusAfterCommandLine(el: HTMLElement) {
  focusNext = el;
}

/** the element `focusAfterCommandLine` asked for, once */
export function takeFocusAfterCommandLine(): HTMLElement | null {
  const el = focusNext;
  focusNext = null;
  return el;
}

export function useCommandLineOpen(): boolean {
  return useSyncExternalStore(subscribe, isCommandLineOpen, isCommandLineOpen);
}

export function useCommandLineBlockedReason(): string | null {
  return useSyncExternalStore(subscribe, commandLineBlocked, commandLineBlocked);
}

/** Keeps the command line shut while `active`, giving `reason` to anyone who asks. */
export function useCommandLineBlocked(reason: string, active = true) {
  useEffect(() => {
    if (!active) return;
    const token = Symbol(reason);
    blockers.set(token, reason);
    // something that must not be interrupted has started
    open = false;
    notify();
    return () => {
      blockers.delete(token);
      notify();
    };
  }, [reason, active]);
}

/** what the open command line should mention about the page behind it, or null */
export function commandLineNote(): string | null {
  return notes.values().next().value ?? null;
}

export function useCommandLineNoteText(): string | null {
  return useSyncExternalStore(subscribe, commandLineNote, commandLineNote);
}

/** Shows `note` in the command line while `active` (a shared race goes on behind it). */
export function useCommandLineNote(note: string, active = true) {
  useEffect(() => {
    if (!active) return;
    const token = Symbol(note);
    notes.set(token, note);
    notify();
    return () => {
      notes.delete(token);
      notify();
    };
  }, [note, active]);
}

/** For tests. */
export function resetCommandLineForTests() {
  open = false;
  blockers.clear();
  notes.clear();
  focusNext = null;
  notify();
}
