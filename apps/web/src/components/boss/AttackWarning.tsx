import type { ReactNode } from 'react';

/** The boss's drawing: it glows red while an attack is on the way. */
export function BossGlow({ warning, children }: { warning: boolean; children: ReactNode }) {
  return (
    <div className={`rounded-full ${warning ? 'boss-windup' : ''}`} data-warning={warning}>
      {children}
    </div>
  );
}

/**
 * The same warning where the typist is looking. It sits on the edge of a `relative` card, so
 * nothing moves when it appears. Screen readers get it from the screen's live region.
 */
export function AttackBadge() {
  return (
    <p
      aria-hidden="true"
      className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-error px-4 py-0.5 text-sm font-semibold whitespace-nowrap text-bg"
    >
      Attack incoming! Finish your word.
    </p>
  );
}
