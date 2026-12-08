import { Link } from 'react-router';
import type { GameBoardRow, GameKind } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { Sushi } from '../sushi/Sushi';
import { Card } from '../ui/Card';
import { LoadState } from '../ui/LoadState';

export interface GameBoardProps {
  game: GameKind;
  /** heading of the score column */
  scoreLabel: string;
  formatScore: (row: GameBoardRow) => string;
}

const TH = 'px-3 py-2 font-medium';

function Row({ row, you, value }: { row: GameBoardRow; you: boolean; value: string }) {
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
      <td className="px-3 py-2 text-right font-semibold">{value}</td>
    </tr>
  );
}

/** Each account's best result in one game. Remount (change `key`) to reload. */
export function GameBoard({ game, scoreLabel, formatScore }: GameBoardProps) {
  const { data, error, reload } = useApi<{ rows: GameBoardRow[]; you: GameBoardRow | null }>(
    `/api/games/${game}/board`,
  );
  const you = data?.you ?? null;
  const outside = you && !data?.rows.some((r) => r.rank === you.rank);

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-xl font-semibold">Best of the house</h2>
      {error ? (
        <LoadState state="error" message={error.message} onRetry={reload} />
      ) : !data ? (
        <LoadState state="loading" />
      ) : data.rows.length === 0 ? (
        <LoadState state="empty">No one with an account has played yet.</LoadState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <caption className="sr-only">Leaderboard</caption>
            <thead className="text-left text-xs tracking-wide text-muted uppercase">
              <tr className="border-b border-border">
                <th scope="col" className={TH}>
                  #
                </th>
                <th scope="col" className={TH}>
                  Racer
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  {scoreLabel}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <Row key={r.rank} row={r} you={you?.rank === r.rank} value={formatScore(r)} />
              ))}
              {outside && <Row row={you} you value={formatScore(you)} />}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
