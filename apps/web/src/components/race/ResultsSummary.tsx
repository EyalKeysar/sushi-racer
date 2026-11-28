import { useEffect, useRef, type ReactNode } from 'react';
import { points } from '@sushi/shared';
import { formatAcc, formatDuration, formatWpm, ordinal } from '../../lib/format';
import { Card } from '../ui/Card';
import { PlaceBadge } from '../ui/Badge';
import { StatTile } from '../ui/StatTile';

export interface ResultsSummaryProps {
  /** null for practice / DNF */
  place: number | null;
  dnf?: boolean;
  wpm: number;
  accuracy: number | null;
  durationMs: number | null;
  passageLength: number;
  /** buttons; the first button is focused on mount */
  actions: ReactNode;
  /** extra line under the stats (e.g. save status) */
  footer?: ReactNode;
  practice?: boolean;
  /** re-focus the first enabled button when this changes */
  focusKey?: string;
}

export function resultHeadline(place: number | null, dnf: boolean, practice: boolean): string {
  if (dnf) return "Still rolling… you didn't finish this one.";
  if (practice || place === null) return 'Fresh off the belt!';
  if (place === 1) return 'Itadakimasu! First to the counter.';
  return `Fresh off the belt: you placed ${ordinal(place)}.`;
}

/** DESIGN §4.5 left summary card (also used for practice, §4.6). */
export function ResultsSummary({
  place,
  dnf = false,
  wpm,
  accuracy,
  durationMs,
  passageLength,
  actions,
  footer,
  practice = false,
  focusKey,
}: ResultsSummaryProps) {
  const actionsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    actionsRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [focusKey]);

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        {place !== null && <PlaceBadge place={place} size={64} />}
        <h2 className="font-display text-[1.75rem] leading-9 font-semibold">
          {resultHeadline(place, dnf, practice)}
        </h2>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatTile label="WPM" value={formatWpm(wpm)} />
        <StatTile label="Accuracy" value={accuracy === null ? '—' : formatAcc(accuracy)} />
        <StatTile label="Time" value={durationMs === null ? '—' : formatDuration(durationMs)} />
      </div>
      {!dnf && <p className="text-sm text-muted">points {points(passageLength, wpm)}</p>}
      {footer}
      <div ref={actionsRef} className="flex flex-wrap gap-2">
        {actions}
      </div>
    </Card>
  );
}
