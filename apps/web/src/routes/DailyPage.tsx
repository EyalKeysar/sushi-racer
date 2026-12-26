import { useEffect } from 'react';
import { DEFAULT_SUSHI, type DailyStatusDTO } from '@sushi/shared';
import { useCommandLineBlocked } from '../commands/commandLineStore';
import { useIdentity } from '../context/IdentityContext';
import { useApi } from '../hooks/useApi';
import { useDailyRun } from '../hooks/useDailyRun';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { DailyBoard } from '../components/daily/DailyBoard';
import { DailyResultCard } from '../components/daily/DailyResultCard';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { SoloStage } from '../components/session/SoloStage';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** /daily – one shared passage a day, one try. */
export function DailyPage({ countdownMs }: { countdownMs?: number }) {
  useDocumentTitle('Daily Special');
  const spectator = useSpectatorDevice();
  const { identity } = useIdentity();
  const status = useApi<DailyStatusDTO>('/api/daily');
  const daily = useDailyRun(countdownMs);
  const { run, passage, save, startError } = daily;
  const data = status.data;
  // one try a day: nothing may interrupt it
  useCommandLineBlocked(
    'Not during the Daily Special',
    !!passage && (run.phase === 'countdown' || run.phase === 'racing'),
  );

  // refresh the status once the result is stored, or after a refused start
  const reload = status.reload;
  useEffect(() => {
    if (save.state === 'saved' || startError) reload();
  }, [save.state, startError, reload]);

  function body() {
    if (passage) {
      return (
        <>
          <SoloStage
            run={run}
            racer={{
              cosmetics: identity?.cosmetics,
              displayName: identity?.displayName ?? 'You',
              sushi: identity?.sushi ?? DEFAULT_SUSHI,
            }}
            placeholder={run.phase === 'countdown' ? 'Get ready…' : undefined}
            finishedSlot={<p className="font-medium text-correct">Finished! Nicely rolled.</p>}
            between={
              save.state === 'saved' ? (
                <DailyResultCard {...save.data} />
              ) : save.state === 'error' ? (
                <Card role="alert" className="flex flex-wrap items-center gap-4">
                  <p>Couldn&apos;t save: {save.message}</p>
                  <Button onClick={daily.retrySave}>Try saving again</Button>
                </Card>
              ) : null
            }
          />
          <p className="-ml-2 w-fit rounded-md bg-bg/85 px-2 text-sm text-muted">
            {passage.title} — {passage.author} ({passage.year})
          </p>
        </>
      );
    }
    if (status.error) {
      return (
        <Card role="alert" className="flex flex-wrap items-center gap-4">
          <p>{status.error.message}</p>
          <Button onClick={status.reload}>Try again</Button>
        </Card>
      );
    }
    if (!data) {
      return (
        <Card className="flex items-center gap-3 text-muted">
          <Spinner /> Checking today&apos;s special…
        </Card>
      );
    }
    if (data.status === 'finished' && data.result) {
      return <DailyResultCard result={data.result} rank={data.result.rank} streak={data.streak} />;
    }
    if (data.status === 'started') {
      return (
        <Card>
          <p className="font-medium">Today&apos;s try is used up (DNF).</p>
        </Card>
      );
    }
    return (
      <Card className="flex flex-col items-start gap-3">
        <p>You get one try. Leaving counts.</p>
        {startError && (
          <p role="alert" className="text-error">
            {startError}
          </p>
        )}
        {!spectator && (
          <Button onClick={() => void daily.start()} loading={daily.starting}>
            Start today&apos;s special
          </Button>
        )}
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {spectator && <SpectatorBanner />}
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Daily Special
      </h1>
      {body()}
      {/* a new key reloads the board once your result is in */}
      {(run.phase === 'idle' || run.phase === 'finished') && <DailyBoard key={save.state} />}
    </div>
  );
}
