import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { normalizeRoomCode, type ErrorCode } from '@sushi/shared';
import { useRaceSession } from '../hooks/useRaceSession';
import { HostControls } from '../components/race/HostControls';
import { InvitePanel } from '../components/race/InvitePanel';
import { RaceView } from '../components/race/RaceView';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';

const ERROR_TEXT: Partial<Record<ErrorCode, string>> = {
  ROOM_NOT_FOUND: 'Room not found. It may have closed after 30 minutes of inactivity.',
  ROOM_FULL: 'This table is full (10/10).',
};

/** /r/:code – private room (DESIGN §4.7). Remounted when the code changes. */
export function RoomPage() {
  const { code = '' } = useParams();
  const normalized = normalizeRoomCode(code);
  return <PrivateRoom key={normalized} code={normalized} />;
}

function PrivateRoom({ code }: { code: string }) {
  const session = useRaceSession({ kind: 'room', code, spectator: false });
  const { state } = session;
  const snap = state.snapshot;
  const navigate = useNavigate();
  const toast = useToast();

  // PRD E11 – another tab took over this seat
  const errorCode = state.error?.code;
  useEffect(() => {
    if (errorCode !== 'REPLACED') return;
    toast.show('This race continued in another tab.');
    navigate('/');
  }, [errorCode, toast, navigate]);

  if (state.phase === 'error' && state.error) {
    return (
      <Card role="alert" className="flex flex-col items-start gap-4">
        <p>{ERROR_TEXT[state.error.code] ?? state.error.message}</p>
        <Link to="/" className={buttonClasses('primary')}>
          Back home
        </Link>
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

  const me = snap.racers.find((r) => r.racerId === snap.you);
  const isHost = !!me?.isHost;
  const run = (action: () => Promise<void>) => () => {
    action().catch((e: unknown) =>
      toast.show(e instanceof Error ? e.message : 'That did not work'),
    );
  };

  const title = {
    WAITING: 'Your table is ready.',
    COUNTDOWN: 'Private race · Get ready!',
    RACING: 'Private race · Racing',
    FINISHED: 'Private race · Results',
  }[snap.status];

  return (
    <RaceView
      session={session}
      snapshot={snap}
      title={title}
      aboveTrack={
        <>
          <InvitePanel code={snap.roomCode ?? code} />
          <HostControls
            racerCount={snap.racers.length}
            maxRacers={snap.maxRacers}
            isHost={isHost}
            onAddBot={run(session.addBot)}
            onStart={run(session.start)}
          />
        </>
      }
      waitingNote={
        isHost ? null : (
          <p className="text-sm text-muted">Waiting for the host to start the race…</p>
        )
      }
      lobbyLanes={Math.min(snap.maxRacers, snap.racers.length + 1)}
      onRemoveBot={isHost ? (racerId) => run(() => session.removeBot(racerId))() : undefined}
      resultActions={
        <>
          {isHost ? (
            <Button onClick={run(session.rematch)} disabled={snap.status !== 'FINISHED'}>
              Race again
            </Button>
          ) : (
            <Button disabled>Waiting for host…</Button>
          )}
          <Link to="/" className={buttonClasses('secondary')}>
            Home
          </Link>
        </>
      }
    />
  );
}
