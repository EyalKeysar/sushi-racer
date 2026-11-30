import { useEffect, useRef } from 'react';
import { accuracy } from '@sushi/shared';
import { useEnterKey } from '../../hooks/useEnterKey';
import { formatAcc } from '../../lib/format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatTile } from '../ui/StatTile';

export interface DefenseResultProps {
  cleared: number;
  served: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  saveFailed: boolean;
  onAgain: () => void;
}

/** The end of a game of Belt Defense. */
export function DefenseResult(props: DefenseResultProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEnterKey(props.onAgain);
  return (
    <Card className="flex flex-col gap-4">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-display text-[1.75rem] leading-9 font-semibold"
      >
        The shop is closed
      </h2>
      <div className="grid grid-cols-3 gap-4">
        <StatTile label="Waves cleared" value={String(props.cleared)} />
        <StatTile label="Served" value={String(props.served)} />
        <StatTile
          label="Accuracy"
          value={formatAcc(accuracy(props.correctKeystrokes, props.totalKeystrokes))}
        />
      </div>
      {props.saveFailed && (
        <p role="alert" className="text-sm text-error">
          Couldn&apos;t save this game to the leaderboard.
        </p>
      )}
      <Button className="self-start" onClick={props.onAgain}>
        Play again (Enter)
      </Button>
    </Card>
  );
}
