import { useEffect, useRef } from 'react';
import { useEnterKey } from '../../hooks/useEnterKey';
import type { RunOutcome } from '../../hooks/useRun';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { NODE_NAMES } from './nodeNames';

const NEXT = { words: ['next', 'continue'], summary: 'Carry on with the run' };

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** How the node just played went. */
export function OutcomeCard({
  outcome,
  onContinue,
}: {
  outcome: RunOutcome;
  onContinue: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEnterKey(onContinue, NEXT);
  return (
    <Card className="flex flex-col items-start gap-3">
      <h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-semibold">
        {NODE_NAMES[outcome.kind]}: {outcome.won ? 'won' : 'lost'}
      </h2>
      <p className="font-mono">
        Freshness {signed(outcome.freshness)}
        {outcome.coins !== 0 && ` · Coins ${signed(outcome.coins)}`}
      </p>
      <Button onClick={onContinue}>Continue (Enter)</Button>
    </Card>
  );
}
