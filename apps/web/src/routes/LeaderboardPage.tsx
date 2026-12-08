import { Link, useSearchParams } from 'react-router';
import { CODE_LANGUAGES, type CodeLanguage, type LeaderboardRow } from '@sushi/shared';
import { LanguageSelect } from '../components/ui/LanguageSelect';
import { Sushi } from '../components/sushi/Sushi';
import { PlaceBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Tabs } from '../components/ui/Tabs';
import { useIdentity } from '../context/IdentityContext';
import { useApi } from '../hooks/useApi';
import { leaderboardCommands } from '../commands/pages/boards';
import { useCommands } from '../commands/useCommands';
import { formatAcc, formatWpm } from '../lib/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type Board = 'best' | 'avg';
type Period = 'all' | 'week';

const TH = 'px-3 py-3 font-medium';

function Row({ row, you }: { row: LeaderboardRow; you: boolean }) {
  return (
    <tr
      data-testid={you ? 'own-row' : undefined}
      className={`border-b border-border last:border-0 ${you ? 'bg-surface-2' : ''}`}
    >
      <td className="px-3 py-2">
        {row.rank <= 3 ? <PlaceBadge place={row.rank} size={20} /> : row.rank}
      </td>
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
      <td className="px-3 py-2 text-right">
        {row.accuracy === null ? '—' : formatAcc(row.accuracy)}
      </td>
      <td className="px-3 py-2 text-right">{row.races}</td>
    </tr>
  );
}

function Skeleton() {
  return (
    <div className="flex flex-col gap-2 p-4" role="status" aria-label="Loading leaderboard">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="h-8 animate-pulse rounded-md bg-surface-2" />
      ))}
    </div>
  );
}

/** /leaderboard (DESIGN §4.10, PRD US-07) – the selection lives in the URL. */
export function LeaderboardPage() {
  useDocumentTitle('Leaderboard');
  const [search, setSearch] = useSearchParams();
  const board: Board = search.get('board') === 'avg' ? 'avg' : 'best';
  const period: Period = search.get('period') === 'week' ? 'week' : 'all';
  const language = CODE_LANGUAGES.find((l) => l === search.get('language')) ?? null;
  const code = language ? `&language=${language}` : '';
  const { identity } = useIdentity();
  // the viewer is part of the key so logging in or out refetches "your" row
  const viewer = identity?.kind === 'user' ? identity.id : 'guest';
  const { data, error, loading, reload } = useApi<{
    rows: LeaderboardRow[];
    you: LeaderboardRow | null;
  }>(`/api/leaderboard?board=${board}&period=${period}${code}&v=${viewer}`);

  const select = (next: { board?: Board; period?: Period; language?: CodeLanguage | null }) => {
    const chosen = { board, period, language, ...next };
    setSearch(
      {
        board: chosen.board,
        period: chosen.period,
        ...(chosen.language ? { language: chosen.language } : {}),
      },
      { replace: true },
    );
  };
  useCommands(leaderboardCommands(select));

  const myName = identity?.kind === 'user' ? identity.displayName : null;
  const outside = data?.you && !data.rows.some((r) => r.username === data.you?.username);

  return (
    <div className="flex flex-col gap-6">
      <h1 tabIndex={-1} className="font-display text-[2.5rem] leading-[3rem] font-bold">
        Leaderboard
      </h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="Ranking"
          value={board}
          onChange={(v) => select({ board: v })}
          options={[
            { value: 'best', label: 'Best race' },
            { value: 'avg', label: 'Average (last 10)' },
          ]}
        />
        <LanguageSelect
          label="Language"
          none="Prose"
          value={language}
          onChange={(next) => select({ language: next })}
        />
        <Tabs
          label="Period"
          value={period}
          onChange={(v) => select({ period: v })}
          options={[
            { value: 'all', label: 'All time' },
            { value: 'week', label: 'Last 7 days' },
          ]}
        />
      </div>

      <Card className="p-0 sm:p-0">
        {loading ? (
          <Skeleton />
        ) : !data ? (
          <div role="alert" className="flex items-center justify-between gap-4 p-4">
            <p>{error?.message ?? 'Could not load the leaderboard'}</p>
            <Button onClick={reload}>Try again</Button>
          </div>
        ) : data.rows.length === 0 ? (
          <p className="p-6 text-center text-muted">
            The counter is empty. Be the first to get served!
          </p>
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
                    WPM
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Acc
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Races
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <Row key={r.username} row={r} you={r.username === myName} />
                ))}
              </tbody>
              {outside && data.you && (
                <tfoot className="sticky bottom-0 border-t-2 border-border">
                  <Row row={data.you} you />
                </tfoot>
              )}
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
