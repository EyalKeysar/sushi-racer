import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { FinishResultDTO, RaceSnapshot } from '@sushi/shared';
import { ResultsSummary } from '../components/race/ResultsSummary';
import { ResultsTable } from '../components/race/ResultsTable';
import { burstConfetti, hop } from '../components/race/confetti';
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
import { useToast } from '../components/ui/Toast';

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

  // PRD E11 – another tab took over this seat
  const toast = useToast();
  const errorCode = state.error?.code;
  useEffect(() => {
    if (errorCode !== 'REPLACED') return;
    toast.show('This race continued in another tab.');
    navigate('/');
  }, [errorCode, toast, navigate]);

  // DESIGN §6.7 – hop + confetti for a top-3 finish
  const trackRef = useRef<HTMLDivElement>(null);
  const myPlace = state.myResult?.place ?? null;
  const you = snap?.you;
  useEffect(() => {
    if (myPlace === null || !you) return;
    const t = setTimeout(() => {
      const wrap = trackRef.current;
      const sushi = wrap?.querySelector<HTMLElement>(`[data-testid="sushi-${you}"]`);
      if (!wrap || !sushi) return;
      const inner = sushi.firstElementChild as HTMLElement | null;
      if (inner) hop(inner);
      if (myPlace <= 3) {
        const a = sushi.getBoundingClientRect();
        const b = wrap.getBoundingClientRect();
        burstConfetti(wrap, a.left - b.left + a.width / 2, a.top - b.top + a.height / 2);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [myPlace, you]);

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

      <div ref={trackRef} className="relative">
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
      </div>
      <RaceStatusDetails racers={snap.racers} passageLength={snap.passage.text.length} />

      {(status === 'FINISHED' || state.myResult) && (
        <RaceResults snapshot={snap} myResult={state.myResult} onRaceAgain={onRaceAgain} />
      )}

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

/** DESIGN §4.5 – summary card + results table (shown once you finished or the race ended). */
function RaceResults({
  snapshot,
  myResult,
  onRaceAgain,
}: {
  snapshot: RaceSnapshot;
  myResult: FinishResultDTO | null;
  onRaceAgain: () => void;
}) {
  const me = snapshot.racers.find((r) => r.racerId === snapshot.you);
  const dnf = me?.status === 'DNF';
  const place = myResult?.place ?? me?.place ?? null;
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <ResultsSummary
          place={dnf ? null : place}
          dnf={dnf}
          wpm={myResult?.wpm ?? me?.wpm ?? 0}
          accuracy={myResult?.accuracy ?? me?.accuracy ?? null}
          durationMs={myResult?.durationMs ?? me?.durationMs ?? null}
          passageLength={snapshot.passage.text.length}
          actions={
            <>
              <Button onClick={onRaceAgain}>Race again</Button>
              <Link to="/" className={buttonClasses('secondary')}>
                Home
              </Link>
            </>
          }
        />
      </div>
      <div className="lg:col-span-7">
        <ResultsTable
          racers={snapshot.racers}
          you={snapshot.you}
          passageLength={snapshot.passage.text.length}
        />
      </div>
      <p className="sr-only" aria-live="polite">
        {place && !dnf && myResult
          ? `You finished ${ordinal(place)} with ${Math.round(myResult.wpm)} words per minute`
          : ''}
      </p>
    </div>
  );
}
