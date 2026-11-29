import { useMemo } from 'react';
import { fingerStats, type KeyAggregate } from '@sushi/shared';
import { aggregateTyping, keyFor, type TypingRecording } from '../../lib/typingAnalysis';
import { Card } from '../ui/Card';
import { FingerReplay } from './FingerReplay';
import { Hands } from './Hands';

export const FINGER_NOTE =
  "Assumes standard touch typing. The browser can't see which finger you used.";

const LEGEND = 'Colour = your average speed with that finger. Number = how often you missed.';

/** Speed and errors per finger over your whole typing history. */
export function FingerHistory({ items }: { items: KeyAggregate[] }) {
  return (
    <Card className="flex flex-col items-center gap-3">
      <h2 className="self-start font-display text-lg font-semibold">Your fingers</h2>
      <Hands stats={fingerStats(items, keyFor)} />
      <p className="text-xs text-muted">{LEGEND}</p>
      <p className="text-xs text-muted">{FINGER_NOTE}</p>
    </Card>
  );
}

/** The finger view of a finished text: speed and errors per finger, and a replay. */
export function FingerReport({ text, recording }: { text: string; recording: TypingRecording }) {
  const stats = useMemo(
    () => fingerStats(aggregateTyping(text, recording), keyFor),
    [text, recording],
  );
  return (
    <div className="flex flex-col items-center gap-4">
      <Hands stats={stats} />
      <p className="text-xs text-muted">{LEGEND}</p>
      <FingerReplay text={text} recording={recording} />
      <p className="text-xs text-muted">{FINGER_NOTE}</p>
    </div>
  );
}
