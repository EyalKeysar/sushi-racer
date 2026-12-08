import type { ReactNode } from 'react';
import { isRanked, type FinishResultDTO, type RaceSnapshot } from '@sushi/shared';
import { usePersonalBest } from '../../hooks/usePersonalBest';
import { formatWpm, ordinal } from '../../lib/format';
import { Card } from '../ui/Card';
import { ResultsSummary } from './ResultsSummary';
import { ResultsTable } from './ResultsTable';

export interface RaceResultsProps {
  snapshot: RaceSnapshot;
  myResult: FinishResultDTO | null;
  /** result buttons; the first enabled one gets focus */
  actions: ReactNode;
}

/** DESIGN §4.5 – summary card + results table (spectators get the table only). */
export function RaceResults({ snapshot, myResult, actions }: RaceResultsProps) {
  const me = snapshot.racers.find((r) => r.racerId === snapshot.you);
  const dnf = me?.status === 'DNF';
  const place = myResult?.place ?? me?.place ?? null;
  // R38 – only a finished, ranked race counts toward your best
  const counts = !!me && !dnf && !!myResult && isRanked(snapshot.rules, snapshot.passage.kind);
  const best = usePersonalBest(
    snapshot.you,
    snapshot.raceId,
    counts && myResult ? myResult.wpm : null,
  );
  const table = (
    <ResultsTable
      racers={snapshot.racers}
      you={snapshot.you}
      passageLength={snapshot.passage.text.length}
    />
  );

  if (!me) {
    return (
      <div className="flex flex-col gap-4">
        {table}
        <Card className="flex flex-wrap gap-2">{actions}</Card>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <ResultsSummary
          place={dnf ? null : place}
          dnf={dnf}
          wpm={myResult?.wpm ?? me.wpm}
          accuracy={myResult?.accuracy ?? me.accuracy}
          durationMs={myResult?.durationMs ?? me.durationMs}
          passageLength={snapshot.passage.text.length}
          focusKey={snapshot.status}
          actions={actions}
          footer={
            best?.isNew && best.previous !== null ? (
              <p role="status" className="font-semibold text-success">
                New personal best!{' '}
                <span className="font-normal text-muted">
                  Your old best was {formatWpm(best.previous)} WPM.
                </span>
              </p>
            ) : undefined
          }
        />
      </div>
      <div className="lg:col-span-7">{table}</div>
      <p className="sr-only" aria-live="polite">
        {place && !dnf && myResult
          ? `You finished ${ordinal(place)} with ${Math.round(myResult.wpm)} words per minute`
          : ''}
      </p>
    </div>
  );
}
