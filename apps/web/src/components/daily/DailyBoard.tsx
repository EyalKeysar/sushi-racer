import { useState } from 'react';
import { Link } from 'react-router';
import type { DailyBoardDTO, DailyBoardRow } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { formatAcc, formatWpm } from '../../lib/format';
import { Sushi } from '../sushi/Sushi';
import { Card } from '../ui/Card';
import { Tabs } from '../ui/Tabs';
import { LoadState } from '../ui/LoadState';

type Day = 'today' | 'yesterday';

const DAYS: { value: Day; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
];

const TH = 'px-3 py-2 font-medium';

function Row({ row, you }: { row: DailyBoardRow; you: boolean }) {
  return (
    <tr className={`border-b border-border last:border-0 ${you ? 'bg-surface-2' : ''}`}>
      <td className="px-3 py-2">{row.rank}</td>
      <td className="px-3 py-2">
        <span className="flex items-center gap-2">
          <Sushi kind={row.sushi} size={24} decorative />
          <Link to={`/u/${row.username}`} className="text-link underline">
            {row.username}
          </Link>
          {you && <span className="text-muted">(you)</span>}
        </span>
      </td>
      <td className="px-3 py-2 text-right font-semibold">{formatWpm(row.wpm)}</td>
      <td className="px-3 py-2 text-right">{formatAcc(row.accuracy)}</td>
    </tr>
  );
}

function Table({ day }: { day: Day }) {
  const { data, error, reload } = useApi<DailyBoardDTO>(`/api/daily/board?day=${day}`);
  if (error) return <LoadState state="error" message={error.message} onRetry={reload} />;
  if (!data) return <LoadState state="loading" />;
  if (data.rows.length === 0) {
    return <LoadState state="empty">No one with an account has finished this one yet.</LoadState>;
  }
  const { rows, you } = data;
  const outside = you && !rows.some((r) => r.rank === you.rank);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">Daily Special leaderboard for {data.date}</caption>
        <thead className="text-left text-xs tracking-wide text-muted uppercase">
          <tr className="border-b border-border">
            <th scope="col" className={TH}>
              #
            </th>
            <th scope="col" className={TH}>
              Racer
            </th>
            <th scope="col" className={`${TH} text-right`}>
              WPM
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Acc
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <Row key={r.rank} row={r} you={you?.rank === r.rank} />
          ))}
          {outside && <Row row={you} you />}
        </tbody>
      </table>
    </div>
  );
}

/** Today's and yesterday's fastest accounts. */
export function DailyBoard() {
  const [day, setDay] = useState<Day>('today');
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto font-display text-xl font-semibold">Board</h2>
        <Tabs label="Board day" options={DAYS} value={day} onChange={setDay} />
      </div>
      <Table key={day} day={day} />
    </Card>
  );
}
