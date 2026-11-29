import { useEffect, useRef } from 'react';
import { wpm } from '@sushi/shared';
import { useEnterKey } from '../../hooks/useEnterKey';
import type { TypingEngine } from '../../hooks/useTypingEngine';
import { formatDuration, formatWpm } from '../../lib/format';
import { SpeedGraph } from '../race/SpeedGraph';
import { KeyboardHeatmap, SpeedHeatmap } from '../race/TypingReport';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatTile } from '../ui/StatTile';

export interface GameOverProps {
  elapsedMs: number;
  engine: TypingEngine;
  /** personal best, in whole seconds */
  best: number;
  saveFailed: boolean;
  onRetry: () => void;
}

/** The end of an Endless Belt game: what you managed, and the typing report. */
export function GameOver({ elapsedMs, engine, best, saveFailed, onRetry }: GameOverProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEnterKey(onRetry);
  const chars = engine.progressChars;
  // the report covers the words you got through
  const typed = engine.state.text.slice(0, engine.state.committed);
  const report = typed.length > 0 && engine.recording.reachedAt.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-display text-[1.75rem] leading-9 font-semibold"
        >
          The chef caught you!
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatTile label="Survived" value={formatDuration(elapsedMs)} />
          <StatTile label="Characters" value={String(chars)} />
          <StatTile
            label="Average WPM"
            value={formatWpm(elapsedMs > 0 ? wpm(chars, elapsedMs) : 0)}
          />
          <StatTile label="Personal best" value={formatDuration(best * 1000)} />
        </div>
        {saveFailed && (
          <p role="alert" className="text-sm text-error">
            Couldn&apos;t save this run to the leaderboard.
          </p>
        )}
        <Button className="self-start" onClick={onRetry}>
          Run again (Enter)
        </Button>
      </Card>
      {report && (
        <Card className="flex flex-col gap-4">
          <SpeedHeatmap text={typed} recording={engine.recording} />
          <SpeedGraph recording={engine.recording} />
          <KeyboardHeatmap text={typed} recording={engine.recording} />
        </Card>
      )}
    </div>
  );
}
