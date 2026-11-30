import { TOWER_KINDS, TOWERS, type TargetState, type TowerKind } from '@sushi/shared';
import { Card } from '../ui/Card';

function Word({ word, targets }: { word: string; targets: TargetState }) {
  const typed = targets.targets.find((t) => t.id === word)?.typed ?? 0;
  return (
    <span className="font-mono text-xl">
      <span className="font-bold text-correct">{word.slice(0, typed)}</span>
      {word.slice(typed)}
    </span>
  );
}

export interface BuildBarProps {
  coins: number;
  armed: TowerKind | null;
  targets: TargetState;
}

/** Between waves: what can be built, and how to start the next wave. */
export function BuildBar({ coins, armed, targets }: BuildBarProps) {
  return (
    <Card className="flex flex-col gap-3">
      <p className="text-muted">
        Type a tower&apos;s name, then press the number of a spot (1–6). Type the same tower onto
        its own spot to raise it to level 2.
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {TOWER_KINDS.map((kind) => (
          <li
            key={kind}
            aria-current={armed === kind || undefined}
            className={`rounded-md border-2 p-2 ${
              armed === kind ? 'border-primary bg-surface-2' : 'border-border'
            } ${coins < TOWERS[kind].cost ? 'opacity-60' : ''}`}
          >
            <p className="flex items-baseline gap-3">
              <Word word={kind} targets={targets} />
              <span className="text-sm font-medium">{TOWERS[kind].cost} coins</span>
            </p>
            <p className="text-sm text-muted">{TOWERS[kind].effect}</p>
          </li>
        ))}
      </ul>
      <p role="status" className="min-h-6 font-medium">
        {armed
          ? `${armed} is ready: press 1–6 to place it (Escape to put it away). ${TOWERS[armed].effect}`
          : ''}
      </p>
      <p className="flex items-baseline gap-3">
        <Word word="ready" targets={targets} />
        <span className="text-sm text-muted">starts the wave</span>
      </p>
    </Card>
  );
}
