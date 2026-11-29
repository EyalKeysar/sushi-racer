import { advice, type KeyAggregate, type Weakness } from '@sushi/shared';
import { formatAcc } from '../../lib/format';
import { Card } from '../ui/Card';

const TH = 'px-3 py-2 text-left font-medium';
const TD = 'px-3 py-2';

const label = (item: string) => (item === ' ' ? 'space' : item);

/** The items to work on, with what to do about each. */
export function WeaknessReport({ weak }: { weak: Weakness[] }) {
  if (weak.length === 0) {
    return (
      <Card>
        <p className="font-medium">No clear weak spots. Impressive.</p>
      </Card>
    );
  }
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">Your weak spots</caption>
        <thead className="border-b border-border text-xs text-muted uppercase">
          <tr>
            {['Keys', 'Errors', 'Speed', 'Advice'].map((h) => (
              <th key={h} scope="col" className={TH}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weak.map((w) => (
            <tr key={w.item} className="border-b border-border last:border-0">
              <th scope="row" className={`${TD} text-left font-mono text-base`}>
                {label(w.item)}
              </th>
              <td className={TD}>{formatAcc(w.errorPct)}</td>
              <td className={TD}>{w.slowFactor.toFixed(1)}×</td>
              <td className={TD}>{advice(w)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

const rate = (s: KeyAggregate | undefined) =>
  s && s.attempts > 0 ? formatAcc((s.errors / s.attempts) * 100) : '—';
const time = (s: KeyAggregate | undefined) =>
  s && s.samples > 0 ? `${Math.round(s.totalMs / s.samples)} ms` : '—';

/** What this drill showed for each target, next to what was stored before it. */
export function DrillComparison({
  targets,
  before,
  after,
}: {
  targets: string[];
  before: KeyAggregate[];
  after: KeyAggregate[];
}) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">This drill compared with before</caption>
        <thead className="border-b border-border text-xs text-muted uppercase">
          <tr>
            {['Keys', 'Errors before', 'Errors now', 'Time before', 'Time now'].map((h) => (
              <th key={h} scope="col" className={TH}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {targets.map((item) => {
            const was = before.find((s) => s.item === item);
            const now = after.find((s) => s.item === item);
            return (
              <tr key={item} className="border-b border-border last:border-0">
                <th scope="row" className={`${TD} text-left font-mono text-base`}>
                  {label(item)}
                </th>
                <td className={TD}>{rate(was)}</td>
                <td className={TD}>{rate(now)}</td>
                <td className={TD}>{time(was)}</td>
                <td className={TD}>{time(now)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
