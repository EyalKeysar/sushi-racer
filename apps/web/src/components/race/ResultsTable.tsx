import { PLATE_RIMS, progressPct, sortRacersForResults, type RacerDTO } from '@sushi/shared';
import { formatAcc, formatDuration } from '../../lib/format';
import { Sushi } from '../sushi/Sushi';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

export interface ResultsTableProps {
  racers: RacerDTO[];
  you: string | null;
  passageLength: number;
}

/** DESIGN §4.5 right-hand results table, sorted per PRD §5.4. */
export function ResultsTable({ racers, you, passageLength }: ResultsTableProps) {
  const rows = sortRacersForResults(racers);
  return (
    <Card className="overflow-x-auto p-0 sm:p-0">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">Race results</caption>
        <thead className="text-left text-xs tracking-wide text-muted uppercase">
          <tr className="border-b border-border">
            <th scope="col" className="px-4 py-3 font-medium">
              #
            </th>
            <th scope="col" className="px-2 py-3 font-medium">
              Racer
            </th>
            <th scope="col" className="px-2 py-3 text-right font-medium">
              WPM
            </th>
            <th scope="col" className="px-2 py-3 text-right font-medium">
              Acc
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Time
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isYou = r.racerId === you;
            const finished = r.status === 'FINISHED';
            const dnf = r.status === 'DNF';
            const typing = !finished && !dnf;
            const rim = PLATE_RIMS[r.slot % PLATE_RIMS.length] ?? PLATE_RIMS[0];
            return (
              <tr
                key={r.racerId}
                data-testid={`row-${r.racerId}`}
                className={`border-b border-border last:border-0 ${isYou ? 'bg-surface-2' : ''}`}
              >
                <td className="px-4 py-2 font-semibold">{finished ? r.place : '—'}</td>
                <td className="px-2 py-2">
                  <span className="flex items-center gap-2">
                    <Sushi kind={r.sushi} rim={rim} cosmetics={r.cosmetics} size={24} decorative />
                    <span className={isYou ? 'font-semibold' : ''}>{r.displayName}</span>
                    {isYou && <Badge variant="you" />}
                    {r.isBot && <Badge variant="bot" />}
                  </span>
                </td>
                {typing ? (
                  <td colSpan={3} className="px-4 py-2 text-right text-muted italic">
                    typing…
                  </td>
                ) : (
                  <>
                    <td className="px-2 py-2 text-right">
                      {r.eliminated ? <Badge variant="eaten" /> : dnf ? 'DNF' : Math.round(r.wpm)}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {r.accuracy === null ? '—' : formatAcc(r.accuracy)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {finished && r.durationMs !== null
                        ? formatDuration(r.durationMs)
                        : `(${Math.floor(progressPct(r.progressChars, passageLength))}%)`}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
