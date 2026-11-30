import { maxFreshness, RELICS, RUN_ACTS, type RunState } from '@sushi/shared';
import { Card } from '../ui/Card';

/** How you are doing: freshness, coins, where you are and what you carry. */
export function RunStatus({ run }: { run: RunState }) {
  const max = maxFreshness(run.relics);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="font-display text-lg font-semibold">
          Act {run.act} of {RUN_ACTS}, floor {run.floor}
        </span>
        <label className="flex items-center gap-2 text-sm font-medium">
          Freshness
          <progress className="h-3 w-40 accent-primary" max={max} value={run.freshness} />
          <span className="font-mono tabular-nums">
            {run.freshness}/{max}
          </span>
        </label>
        <span className="font-mono tabular-nums">{run.coins} coins</span>
      </div>
      {run.relics.length === 0 ? (
        <p className="text-sm text-muted">No relics yet.</p>
      ) : (
        <ul aria-label="Relics" className="flex flex-col gap-1 text-sm">
          {run.relics.map((id) => (
            <li key={id}>
              <span className={`font-semibold ${RELICS[id].curse ? 'text-error' : ''}`}>
                {RELICS[id].name}
                {RELICS[id].curse && ' (curse)'}
              </span>
              <span className="text-muted"> — {RELICS[id].description}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
