import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useRaceSession } from '../hooks/useRaceSession';
import { useCountdown } from '../hooks/useCountdown';
import { toLocalTime } from '../lib/clock';
import { RaceView } from '../components/race/RaceView';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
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
  const session = useRaceSession({ kind: 'public' });
  const { state } = session;
  const snap = state.snapshot;
  const tip = useRotatingTip();
  const fillLeft = useCountdown(
    snap?.status === 'WAITING' && snap.fillEndsAt ? toLocalTime(snap.fillEndsAt) : null,
  );

  // PRD E11 – another tab took over this seat
  const navigate = useNavigate();
  const toast = useToast();
  const errorCode = state.error?.code;
  useEffect(() => {
    if (errorCode !== 'REPLACED') return;
    toast.show('This race continued in another tab.');
    navigate('/');
  }, [errorCode, toast, navigate]);

  if (state.phase === 'error') {
    return (
      <Card role="alert" className="flex flex-col items-start gap-4">
        <p>{state.error?.message ?? "Couldn't join a race."}</p>
        <div className="flex gap-2">
          <Button onClick={onRaceAgain}>Try again</Button>
          <Link to="/" className={buttonClasses('secondary')}>
            Back home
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

  const title = {
    WAITING: 'Public race · Waiting for racers…',
    COUNTDOWN: 'Public race · Get ready!',
    RACING: 'Public race · Racing',
    FINISHED: 'Public race · Results',
  }[snap.status];

  return (
    <RaceView
      session={session}
      snapshot={snap}
      title={title}
      waitingTimer={`Starting in ${Math.ceil(fillLeft / 1000)}s`}
      waitingNote={<p className="text-sm text-muted">Tip: {tip}</p>}
      lobbyLanes={snap.maxRacers}
      resultActions={
        <>
          <Button onClick={onRaceAgain}>Race again</Button>
          <Link to="/" className={buttonClasses('secondary')}>
            Home
          </Link>
        </>
      }
    />
  );
}
