import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useRaceSession } from '../hooks/useRaceSession';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { useCountdown } from '../hooks/useCountdown';
import { toLocalTime } from '../lib/clock';
import { RaceView } from '../components/race/RaceView';
import { JoiningCard } from '../components/race/JoiningCard';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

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
  useDocumentTitle('Public race');
  const [round, setRound] = useState(0);
  const spectator = useSpectatorDevice();
  return (
    <PublicRace
      key={`${round}-${spectator}`}
      spectator={spectator}
      onRaceAgain={() => setRound((r) => r + 1)}
    />
  );
}

/** Spectator devices watch the newest running race instead of joining (DESIGN §8). */
function PublicRace({ spectator, onRaceAgain }: { spectator: boolean; onRaceAgain: () => void }) {
  const session = useRaceSession({ kind: spectator ? 'spectate' : 'public' });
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
    void navigate('/');
  }, [errorCode, toast, navigate]);

  const banner = spectator ? <SpectatorBanner /> : null;

  if (state.phase === 'error') {
    const none = state.error?.code === 'NO_RACES';
    return (
      <div className="flex flex-col gap-4">
        {banner}
        <Card role="alert" className="flex flex-col items-start gap-4">
          <p>
            {none
              ? 'No races running right now.'
              : (state.error?.message ?? "Couldn't join a race.")}
          </p>
          <div className="flex gap-2">
            <Button onClick={onRaceAgain}>{none ? 'Check again' : 'Try again'}</Button>
            <Link to="/" className={buttonClasses('secondary')}>
              Back home
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (!snap) return <JoiningCard />;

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
      banner={banner}
      waitingTimer={`Starting in ${Math.ceil(fillLeft / 1000)}s`}
      waitingNote={<p className="text-sm text-muted">Tip: {tip}</p>}
      lobbyLanes={snap.maxRacers}
      onAgain={onRaceAgain}
      resultActions={
        <>
          <Button onClick={onRaceAgain}>{spectator ? 'Watch another race' : 'Race again'}</Button>
          <Link to="/" className={buttonClasses('secondary')}>
            Home
          </Link>
        </>
      }
    />
  );
}
