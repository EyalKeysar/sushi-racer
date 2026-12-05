import { focusAfterCommandLine, isCommandLineOpen } from './commandLineStore';
import type { Choice, Command } from './types';

/**
 * Pieces for page commands. A page registers a command only while it can run (an empty list
 * otherwise), so two screens of one page never claim the same word at once.
 */

/** `quit`: leave a solo game for the Play page; the game is abandoned as when leaving its page */
export const quitCommand: Command = {
  id: 'quit',
  words: ['quit'],
  summary: 'Leave this game for the Play page',
  group: 'page',
  run: (_args, ctx) => ctx.navigate('/play'),
};

/** A page command with no arguments that calls the same function as its button. */
export function action(
  words: string[],
  summary: string,
  run: () => unknown,
  extra: Partial<Command> = {},
): Command {
  return {
    id: words[0]!,
    words,
    summary,
    group: 'page',
    run: async () => {
      await run();
    },
    ...extra,
  };
}

/** `1`, `2`… for a list, each with what it stands for */
export const numbered = (labels: readonly string[]): Choice[] =>
  labels.map((summary, i) => ({ value: String(i + 1), summary }));

/** Scrolls a part of the page into view and moves focus to it (it needs `tabIndex={-1}`). */
export function reveal(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView?.({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  if (isCommandLineOpen()) focusAfterCommandLine(el);
  else el.focus({ preventScroll: true });
}
