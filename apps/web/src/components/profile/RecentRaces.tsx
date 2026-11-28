import type { ProfileDTO } from '@sushi/shared';
import { formatAcc, formatDateTime, formatWpm, MODE_LABELS } from '../../lib/format';
import { Card } from '../ui/Card';

const TH = 'px-3 py-2 font-medium';
const TD = 'px-3 py-2 whitespace-nowrap';

/** DESIGN §4.9 – the newest 20 results. */
export function RecentRaces({ rows }: { rows: ProfileDTO['recent'] }) {
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-xl font-semibold">Recent races</h2>
      {rows.length === 0 ? (
        <p className="text-muted">No races yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-left text-xs tracking-wide text-muted uppercase">
              <tr className="border-b border-border">
                <th scope="col" className={TH}>
                  Date
                </th>
                <th scope="col" className={TH}>
                  Mode
                </th>
                <th scope="col" className={TH}>
                  Place
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  WPM
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  Acc
                </th>
                <th scope="col" className={TH}>
                  Passage
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.raceId} className="border-b border-border last:border-0">
                  <td className={TD}>{formatDateTime(r.createdAt)}</td>
                  <td className={TD}>{MODE_LABELS[r.mode]}</td>
                  <td className={TD}>
                    {!r.finished
                      ? 'DNF'
                      : r.mode === 'PRACTICE' || r.place === null
                        ? '—'
                        : `${r.place}/${r.racerCount}`}
                  </td>
                  <td className={`${TD} text-right`}>{formatWpm(r.wpm)}</td>
                  <td className={`${TD} text-right`}>
                    {r.accuracy === null ? '—' : formatAcc(r.accuracy)}
                  </td>
                  <td className="px-3 py-2">{r.passageTitle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
