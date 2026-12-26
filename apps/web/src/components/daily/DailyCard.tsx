import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { DailyStatusDTO } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { formatWpm } from '../../lib/format';
import { buttonClasses } from '../ui/Button';
import { Card } from '../ui/Card';

/** "Next in 5h 12m" */
export function timeUntil(target: number, now: number): string {
  const minutes = Math.max(0, Math.ceil((target - now) / 60_000));
  return `Next in ${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function statusLine(d: DailyStatusDTO): string {
  if (d.result) return `Rank #${d.result.rank} · ${formatWpm(d.result.wpm)} WPM`;
  return d.status === 'started' ? 'Try used up' : 'Not played yet';
}

/** Home page card for the Daily Special. */
export function DailyCard() {
  const { data, error } = useApi<DailyStatusDTO>('/api/daily');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <Card className="menu-card flex flex-col items-start">
      <div className="flex w-full items-center justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">Daily Special</h2>
        <svg aria-hidden="true" viewBox="0 0 32 32" width={28} height={28} className="menu-shimmer">
          <path
            d="M16 3 L19.6 10.6 L28 11.8 L22 17.6 L23.4 26 L16 22 L8.6 26 L10 17.6 L4 11.8 L12.4 10.6 Z"
            fill="#FFD600"
            stroke="#C78A00"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {error ? (
        <p className="mt-2 text-muted">Couldn&apos;t load today&apos;s special.</p>
      ) : !data ? (
        <p className="mt-2 text-muted">Loading…</p>
      ) : (
        <>
          <p className="mt-2 tabular-nums">{statusLine(data)}</p>
          <p className="text-sm text-muted tabular-nums">{timeUntil(data.resetsAt, now)}</p>
        </>
      )}
      <Link to="/daily" className={buttonClasses('secondary', 'md', 'mt-4')}>
        Open the special
      </Link>
    </Card>
  );
}
