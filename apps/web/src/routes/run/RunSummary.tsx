import { useEffect, useRef, useState } from 'react';
import { RELICS, type RunState } from '@sushi/shared';
import { action } from '../../commands/page';
import { useCommands } from '../../commands/useCommands';
import { NODE_NAMES } from '../../components/run/nodeNames';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { copyText } from '../../lib/clipboard';

export interface RunSummaryProps {
  run: RunState;
  onRetry: () => void;
  onBack: () => void;
}

/** The end of a run: how far, with what, and the seed to try again. */
export function RunSummary({ run, onRetry, onBack }: RunSummaryProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const [copied, setCopied] = useState(false);
  useCommands([
    action(['again'], 'Retry this seed', onRetry),
    action(['quit'], 'Back to the start', onBack),
  ]);

  return (
    <Card className="flex flex-col items-start gap-4">
      <h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-semibold">
        {run.status === 'WON' ? 'Omakase! You finished the run.' : 'The run is over.'}
      </h2>
      <p>
        You reached act {run.act}, floor {run.floor}.
      </p>
      {run.path.length > 0 && (
        <ol aria-label="Path taken" className="flex flex-wrap gap-2 text-sm">
          {run.path.map((step, i) => (
            <li key={i} className="rounded-full border border-border px-3 py-1">
              {step.act}.{step.floor} {NODE_NAMES[step.kind]}
            </li>
          ))}
        </ol>
      )}
      <p>
        Relics: {run.relics.length ? run.relics.map((id) => RELICS[id].name).join(', ') : 'none'}
      </p>
      <p className="flex flex-wrap items-center gap-3">
        <span className="font-mono">Seed {run.seed}</span>
        <Button
          variant="secondary"
          onClick={async () => setCopied(await copyText(String(run.seed)))}
        >
          {copied ? 'Copied!' : 'Copy seed'}
        </Button>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onRetry}>Retry this seed</Button>
        <Button variant="secondary" onClick={onBack}>
          Back to the start
        </Button>
      </div>
    </Card>
  );
}
