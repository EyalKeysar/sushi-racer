import { Link } from 'react-router';
import type { PracticeSession } from '../../hooks/usePracticeSession';
import { ResultsSummary } from '../race/ResultsSummary';
import { Button, buttonClasses } from '../ui/Button';

/** The summary after a finished practice run. */
export function PracticeResults({
  session: s,
  streak,
}: {
  session: PracticeSession;
  /** Sudden Death: clean passages in a row */
  streak: number | null;
}) {
  if (!s.passage || !s.result) return null;
  return (
    <ResultsSummary
      practice
      place={null}
      wpm={s.result.wpm}
      accuracy={s.result.accuracy}
      durationMs={s.result.durationMs}
      passageLength={s.passage.text.length}
      footer={
        <>
          {streak !== null && <p className="font-medium">Streak: {streak}</p>}
          {s.saveStatus.state === 'saved' ? (
            <p className="text-sm text-correct">Saved to your profile ✓</p>
          ) : s.saveStatus.state === 'error' ? (
            <p className="text-sm text-error">Couldn&apos;t save: {s.saveStatus.message}</p>
          ) : null}
        </>
      }
      actions={
        <>
          <Button onClick={s.newText}>Practice again</Button>
          <Button variant="secondary" onClick={s.retry}>
            Retry this text
          </Button>
          <Link to="/race" className={buttonClasses('ghost')}>
            Race others
          </Link>
        </>
      }
    />
  );
}
