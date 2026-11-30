import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import type { RaidSnapshot } from '@sushi/shared';
import { Button, buttonClasses } from '../ui/Button';
import { Card } from '../ui/Card';

const TH = 'px-3 py-2 text-left font-medium';
const TD = 'px-3 py-2';

/** Win or loss, and what each player did. */
export function RaidResult({
  snapshot: snap,
  onAgain,
}: {
  snapshot: RaidSnapshot;
  onAgain: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const host = !!snap.players.find((p) => p.playerId === snap.you)?.isHost;
  const rows = [...snap.players].sort((a, b) => b.damage - a.damage);

  return (
    <Card className="flex flex-col items-start gap-4">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-display text-[1.75rem] leading-9 font-semibold"
      >
        {snap.status === 'WON' ? 'Order up! The chef is full.' : 'The chef is still hungry.'}
      </h2>
      <div className="w-full overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <caption className="sr-only">What each player did</caption>
          <thead className="border-b border-border text-xs text-muted uppercase">
            <tr>
              {['Player', 'Damage', 'Saves', 'Revives'].map((h) => (
                <th key={h} scope="col" className={TH}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.playerId} className="border-b border-border last:border-0">
                <th scope="row" className={`${TD} text-left font-medium`}>
                  {p.displayName}
                  {p.playerId === snap.you && ' (you)'}
                </th>
                <td className={TD}>{p.damage}</td>
                <td className={TD}>{p.saves}</td>
                <td className={TD}>{p.revives}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        {host ? (
          <Button onClick={onAgain}>Fight again</Button>
        ) : (
          <Button disabled>Waiting for host…</Button>
        )}
        <Link to="/" className={buttonClasses('secondary')}>
          Home
        </Link>
      </div>
    </Card>
  );
}
