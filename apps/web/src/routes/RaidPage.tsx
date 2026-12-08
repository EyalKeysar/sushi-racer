import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { normalizeRoomCode, type ErrorCode } from '@sushi/shared';
import { useCommandLineNote } from '../commands/commandLineStore';
import { action } from '../commands/page';
import { useCommands } from '../commands/useCommands';
import { ConnectionBanner } from '../components/layout/ConnectionBanner';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { RaceEmotes, useMutedEmotes } from '../components/race/RaceEmotes';
import { RACE_GOES_ON } from '../components/race/RaceView';
import { RaidFight } from '../components/raid/RaidFight';
import { RaidLobby } from '../components/raid/RaidLobby';
import { RaidResult } from '../components/raid/RaidResult';
import { TeamPanel } from '../components/raid/TeamPanel';
import { buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { useEmotes } from '../hooks/useEmotes';
import { useRaidSession } from '../hooks/useRaidSession';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const ERROR_TEXT: Partial<Record<ErrorCode, string>> = {
  ROOM_NOT_FOUND: 'Raid not found. It may have closed after 30 minutes of inactivity.',
  ROOM_FULL: 'This table is full (6/6).',
  ROOM_CLOSED: 'That raid already started.',
};

const heading = (
  <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
    Hungry Chef
  </h1>
);

function Table({ code }: { code: string }) {
  const session = useRaidSession(code);
  const { snapshot: snap, error } = session;
  const emotes = useEmotes();
  const [muted, setMuted] = useMutedEmotes();
  const navigate = useNavigate();
  const toast = useToast();
  useCommandLineNote(RACE_GOES_ON, snap?.status === 'FIGHT');
  const host = !!snap?.players.find((p) => p.playerId === snap.you)?.isHost;
  const ended = snap?.status === 'WON' || snap?.status === 'LOST';
  useCommands([
    action(['leave'], 'Leave this raid', () => navigate('/play'), {
      confirm: () =>
        snap?.status === 'FIGHT' ? 'Leave the raid? Your team fights on. Type y to confirm.' : null,
    }),
    ...(host && snap?.status === 'LOBBY'
      ? [action(['start'], 'Start the raid', session.start)]
      : []),
    ...(host && ended ? [action(['again'], 'Raid again', session.rematch)] : []),
  ]);

  // another tab took over this seat
  const errorCode = error?.code;
  useEffect(() => {
    if (errorCode !== 'REPLACED') return;
    toast.show('This raid continued in another tab.');
    void navigate('/');
  }, [errorCode, toast, navigate]);

  if (error) {
    return (
      <>
        {heading}
        <Card role="alert" className="flex flex-col items-start gap-4">
          <p>{ERROR_TEXT[error.code] ?? error.message}</p>
          <Link to="/play" className={buttonClasses('primary')}>
            Back to Play
          </Link>
        </Card>
      </>
    );
  }
  if (!snap) {
    return (
      <>
        {heading}
        <Card role="status" className="flex items-center gap-3 text-muted">
          <Spinner /> Finding your table…
        </Card>
      </>
    );
  }

  const run = (action: () => Promise<void>) => () => {
    action().catch((e: unknown) =>
      toast.show(e instanceof Error ? e.message : 'That did not work'),
    );
  };
  const over = snap.status === 'WON' || snap.status === 'LOST';

  return (
    <>
      <ConnectionBanner />
      {heading}
      {snap.status === 'LOBBY' && <RaidLobby snapshot={snap} onStart={run(session.start)} />}
      {over && <RaidResult snapshot={snap} onAgain={run(session.rematch)} />}
      {snap.status === 'FIGHT' && <RaidFight snapshot={snap} session={session} />}
      <TeamPanel snapshot={snap} bubbles={muted ? undefined : emotes.bubbles} />
      <RaceEmotes
        seated={snap.you !== null}
        over={over}
        names={Object.fromEntries(snap.players.map((p) => [p.playerId, p.displayName]))}
        emotes={emotes}
        muted={muted}
        onMuted={setMuted}
      />
    </>
  );
}

/** /raid/:code – the co-op fight. Remounted when the code changes. */
export function RaidPage() {
  const { code = '' } = useParams();
  const spectator = useSpectatorDevice();
  const normalized = normalizeRoomCode(code);
  useDocumentTitle(`Hungry Chef ${normalized}`);
  return (
    <div className="flex flex-col gap-6">
      {spectator ? (
        <>
          <SpectatorBanner />
          {heading}
        </>
      ) : (
        <Table key={normalized} code={normalized} />
      )}
    </div>
  );
}
