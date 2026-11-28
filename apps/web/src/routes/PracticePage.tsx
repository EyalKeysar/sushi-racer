import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router';
import { DEFAULT_SUSHI, type PassageDTO, type RacerDTO } from '@sushi/shared';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { useApi } from '../hooks/useApi';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { PassageText } from '../components/race/PassageText';
import { useIdentity } from '../context/IdentityContext';
import { usePracticeSession } from '../hooks/usePracticeSession';
import { useCountdown } from '../hooks/useCountdown';
import { useElapsed } from '../hooks/useElapsed';
import { formatDuration } from '../lib/format';
import { Track } from '../components/race/Track';
import { CountdownOverlay } from '../components/race/CountdownOverlay';
import { TypingPanel } from '../components/race/TypingPanel';
import { ResultsSummary } from '../components/race/ResultsSummary';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';

/** DESIGN §4.6 – solo practice on one belt; spectator devices only read (DESIGN §8). */
export function PracticePage({ countdownMs }: { countdownMs?: number }) {
  return useSpectatorDevice() ? <ReadOnlyPractice /> : <Practice countdownMs={countdownMs} />;
}

function ReadOnlyPractice() {
  const { data, error } = useApi<{ passage: PassageDTO }>('/api/passages/random');
  return (
    <div className="flex flex-col gap-6">
      <SpectatorBanner />
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Omakase practice: just you and the belt.
      </h1>
      <Card className="flex flex-col gap-3">
        {data ? (
          <>
            <PassageText text={data.passage.text} committed={0} input="" />
            <p className="text-sm text-muted">
              {data.passage.title} — {data.passage.author} ({data.passage.year})
            </p>
          </>
        ) : (
          <p className="text-muted">{error ? error.message : 'Rolling a fresh passage…'}</p>
        )}
      </Card>
      <Link to="/" className={buttonClasses('secondary', 'md', 'self-start')}>
        Back home
      </Link>
    </div>
  );
}

function Practice({ countdownMs }: { countdownMs?: number }) {
  const s = usePracticeSession(countdownMs);
  const { identity } = useIdentity();
  const inputRef = useRef<HTMLInputElement>(null);
  const msLeft = useCountdown(s.phase === 'countdown' ? s.goAt : null);
  const elapsed = useElapsed(s.perfGo, s.phase === 'racing');
  const finishedMs = s.result?.durationMs ?? null;

  // focus the input at GO
  useEffect(() => {
    if (s.phase === 'racing') inputRef.current?.focus();
  }, [s.phase]);

  // Esc → new passage
  const newText = s.newText;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        newText();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [newText]);

  const racer: RacerDTO = useMemo(
    () => ({
      racerId: 'me',
      displayName: identity?.displayName ?? 'You',
      sushi: identity?.sushi ?? DEFAULT_SUSHI,
      slot: 0,
      isBot: false,
      isHost: false,
      connected: true,
      status: s.phase === 'finished' ? 'FINISHED' : s.phase === 'racing' ? 'RACING' : 'WAITING',
      progressChars: s.engine.progressChars,
      wpm: s.result?.wpm ?? 0,
      accuracy: null,
      durationMs: null,
      place: null,
    }),
    [identity, s.phase, s.engine.progressChars, s.result],
  );

  const raceStatus =
    s.phase === 'racing' ? 'RACING' : s.phase === 'finished' ? 'FINISHED' : 'COUNTDOWN';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
          Omakase practice: just you and the belt.
        </h1>
        <span className="ml-auto font-mono text-lg tabular-nums" aria-label="Elapsed time">
          {formatDuration(finishedMs ?? elapsed)}
        </span>
        <Button variant="secondary" onClick={s.newText}>
          New text (Esc)
        </Button>
      </div>

      {s.phase === 'error' && (
        <Card role="alert" className="flex items-center justify-between gap-4">
          <p>{s.error}</p>
          <Button onClick={s.newText}>Try again</Button>
        </Card>
      )}

      {s.phase === 'loading' && (
        <Card className="flex items-center gap-3 text-muted">
          <Spinner /> Rolling a fresh passage…
        </Card>
      )}

      {s.passage && s.phase !== 'loading' && s.phase !== 'error' && (
        <>
          <Track
            racers={[racer]}
            you="me"
            status={raceStatus}
            passageLength={s.passage.text.length}
            maxRacers={1}
            showEmptySlots={false}
            ownProgressChars={s.engine.progressChars}
            overlay={s.phase === 'countdown' ? <CountdownOverlay msLeft={msLeft} /> : null}
          />

          {s.phase === 'finished' && s.result && (
            <ResultsSummary
              practice
              place={null}
              wpm={s.result.wpm}
              accuracy={s.result.accuracy}
              durationMs={s.result.durationMs}
              passageLength={s.passage.text.length}
              footer={
                s.saveStatus.state === 'saved' ? (
                  <p className="text-sm text-correct">Saved to your profile ✓</p>
                ) : s.saveStatus.state === 'error' ? (
                  <p className="text-sm text-error">Couldn't save: {s.saveStatus.message}</p>
                ) : null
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
          )}

          <Card>
            <TypingPanel
              ref={inputRef}
              engine={s.engine}
              locked={s.phase !== 'racing'}
              elapsedMs={s.phase === 'finished' ? (finishedMs ?? 0) : elapsed}
              placeholder={s.phase === 'countdown' ? 'Get ready…' : undefined}
              finishedSlot={<p className="font-medium text-correct">Finished! Nicely rolled.</p>}
            />
          </Card>
          <p className="text-sm text-muted">
            {s.passage.title} — {s.passage.author} ({s.passage.year})
          </p>
        </>
      )}
    </div>
  );
}
