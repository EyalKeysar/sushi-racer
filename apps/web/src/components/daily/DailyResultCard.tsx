import { Link } from 'react-router';
import type { DailyResultDTO } from '@sushi/shared';
import { formatAcc, formatDuration, formatWpm } from '../../lib/format';
import { buttonClasses } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatTile } from '../ui/StatTile';

export interface DailyResultCardProps {
  result: DailyResultDTO;
  rank: number;
  streak: number;
}

/** Your result for today's special. */
export function DailyResultCard({ result, rank, streak }: DailyResultCardProps) {
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-semibold">Today&apos;s special is served.</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatTile label="WPM" value={formatWpm(result.wpm)} />
        <StatTile label="Accuracy" value={formatAcc(result.accuracy)} />
        <StatTile label="Time" value={formatDuration(result.durationMs)} />
        <StatTile label="Rank" value={`#${rank}`} />
      </div>
      <p className="font-medium">{streak}-day streak</p>
      <Link to="/" className={buttonClasses('secondary', 'md', 'self-start')}>
        Back home
      </Link>
    </Card>
  );
}
