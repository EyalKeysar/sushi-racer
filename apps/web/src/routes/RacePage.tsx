import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { sortRacersForResults } from '@sushi/shared';
import { useRaceSession } from '../hooks/useRaceSession';
import { useCountdown } from '../hooks/useCountdown';
import { useElapsed } from '../hooks/useElapsed';
import { toLocalTime } from '../lib/clock';
import { formatDuration, ordinal } from '../lib/format';
import { Track } from '../components/race/Track';
import { CountdownOverlay } from '../components/race/CountdownOverlay';
import { TypingPanel } from '../components/race/TypingPanel';
import { RaceStatusDetails } from '../components/race/RaceStatusDetails';
import { ConnectionBanner } from '../components/layout/ConnectionBanner';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Dialog } from '../components/ui/Dialog';
import { Spinner } from '../components/ui/Spinner';

const TIPS = [
  'You must fix a typo before you can keep going.',
  'Ctrl+Backspace clears the whole word.',
  'Press Esc in practice to get a new text.',
  'Accuracy counts every key you press.',
  'Bots are labelled BOT. They never pretend to be people.',
];

function useRotatingTip() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % TIPS.length), 6000);
    return () => clearInterval(id);
  }, []);
  return TIPS[i];
}

/** /race – public matchmaking (DESIGN §4.2–4.5). Remounted per round via `key`. */
export function RacePage() {
  const [round, setRound] = useState(0);
  return <PublicRace key={round} onRaceAgain={() => setRound((r) => r + 1)} />;
}

function PublicRace({ onRaceAgain }: { onRaceAgain: () => void }) {
  const navigate = useNavigate();
  const { state, engine, perfGo, canType, leave } = useRaceSession({ kind: 'public' });
  const snap = state.snapshot;
  const tip = useRotatingTip();
  const inputRef = useRef<HTMLInputElement>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [focused, setFocused] = useState(true);

  const fillLeft = useCountdown(
    snap?.status === 'WAITING' && snap.fillEndsAt ? toLocalTime(snap.fillEndsAt) : null,
  );
  const goLeft = useCountdown(
    snap?.status === 'COUNTDOWN' && snap.goAt ? toLocalTime(snap.goAt) : null,
  );
  const elapsed = useElapsed(perfGo, snap?.status === 'RACING');
  const finishedMs = state.myResult?.durationMs ?? null;

  useEffect(() => {
    if (canType) inputRef.current?.focus();
  }, [canType]);

  // any key refocuses the input while racing (DESIGN §4.4 unfocused state)
  useEffect(() => {
    if (!canType || focused) return;
    const onKey = () => inputRef.current?.focus();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canType, focused]);

  async function doLeave() {
    setConfirmLeave(false);
    await leave();
    navigate('/');
  }

  if (state.phase === 'error') {
    return (
      <Card role="alert" className="flex flex-col items-start gap-4">
        <p>{state.error?.message ?? "Couldn't join a race."}</p>
        <div className="flex gap-2">
          <Button onClick={onRaceAgain}>Try again</Button>
          <Link to="/" className={buttonClasses('secondary')}>
            Home
          </Link>
        </div>
      </Card>
    );
  }

  if (!snap) {
    return (
      <Card className="flex items-center gap-3 text-muted">
        <Spinner /> Finding a table…
      </Card>
    );
  }

  const status = snap.status;
  const me = snap.racers.find((r) => r.racerId === snap.you);
  const title =
    status === 'WAITING'
      ? 'Public race · Waiting for racers…'
      : status === 'COUNTDOWN'
        ? 'Public race · Get ready!'
        : status === 'RACING'
          ? 'Public race · Racing'
          : 'Public race · Results';

  return (
    <div className="flex flex-col gap-6">
      <ConnectionBanner />
      <div className="flex flex-wrap items-center gap-4">
        <h1 tabIndex={-1} className="font-display text-[28px] leading-9 font-semibold">
          {title}
        </h1>
        <span className="ml-auto font-mono text-lg tabular-nums">
          {status === 'WAITING'
            ? `Starting in ${Math.ceil(fillLeft / 1000)}s`
            : status === 'RACING' || status === 'FINISHED'
              ? formatDuration(finishedMs ?? elapsed)
              : ''}
        </span>
        {status === 'RACING' && !engine.state.finished ? (
          <Button variant="secondary" onClick={() => setConfirmLeave(true)}>
            Leave race
          </Button>
        ) : status !== 'FINISHED' ? (
          <Button variant="secondary" onClick={doLeave}>
            Leave
          </Button>
        ) : null}
      </div>

      <Track
        racers={snap.racers}
        you={snap.you}
        status={status}
        passageLength={snap.passage.text.length}
        maxRacers={snap.maxRacers}
        showEmptySlots={status === 'WAITING'}
        ownProgressChars={me ? engine.progressChars : undefined}
        overlay={status === 'COUNTDOWN' ? <CountdownOverlay msLeft={goLeft} /> : null}
      />
      <RaceStatusDetails racers={snap.racers} passageLength={snap.passage.text.length} />

      {status === 'FINISHED' && <MinimalResults snapshot={snap} onRaceAgain={onRaceAgain} />}

      {status === 'WAITING' ? (
        <p className="text-sm text-muted">Tip: {tip}</p>
      ) : (
        <>
          <Card className="relative">
            <TypingPanel
              ref={inputRef}
              engine={engine}
              locked={!canType}
              elapsedMs={finishedMs ?? elapsed}
              placeholder={status === 'COUNTDOWN' ? 'Get ready…' : undefined}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              finishedSlot={
                <p className="font-medium text-correct" role="status">
                  Finished!
                  {state.myResult?.place
                    ? ` ${ordinal(state.myResult.place)} place · ${Math.round(state.myResult.wpm)} WPM`
                    : ''}
                </p>
              }
            />
            {canType && !focused && !engine.state.finished && (
              <button
                type="button"
                onClick={() => inputRef.current?.focus()}
                className="absolute inset-0 flex items-center justify-center rounded-lg bg-surface/80 font-medium"
              >
                Click here or press any key to keep typing
              </button>
            )}
          </Card>
          <p className="text-sm text-muted">
            {snap.passage.title} — {snap.passage.author} ({snap.passage.year})
          </p>
        </>
      )}

      <Dialog open={confirmLeave} onClose={() => setConfirmLeave(false)} title="Leave this race?">
        <p className="text-muted">You&apos;ll be marked DNF.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
            Stay
          </Button>
          <Button variant="danger" onClick={doLeave}>
            Leave
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

/** Placeholder results (full design in T21). */
function MinimalResults({
  snapshot,
  onRaceAgain,
}: {
  snapshot: NonNullable<ReturnType<typeof useRaceSession>['state']['snapshot']>;
  onRaceAgain: () => void;
}) {
  return (
    <Card className="flex flex-col gap-4">
      <ol className="flex flex-col gap-1">
        {sortRacersForResults(snapshot.racers).map((r) => (
          <li key={r.racerId} className="flex gap-3 tabular-nums">
            <span className="w-8">{r.place ?? '—'}</span>
            <span className="flex-1">{r.displayName}</span>
            <span>{r.status === 'DNF' ? 'DNF' : `${Math.round(r.wpm)} WPM`}</span>
          </li>
        ))}
      </ol>
      <div>
        <Button onClick={onRaceAgain}>Race again</Button>
      </div>
    </Card>
  );
}
