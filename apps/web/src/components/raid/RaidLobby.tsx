import { RAID_MAX_PLAYERS, type RaidSnapshot } from '@sushi/shared';
import { InvitePanel } from '../race/InvitePanel';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

/** Waiting for the team: the invitation, who is here, and the host's start button. */
export function RaidLobby({
  snapshot: snap,
  onStart,
}: {
  snapshot: RaidSnapshot;
  onStart: () => void;
}) {
  const host = !!snap.players.find((p) => p.playerId === snap.you)?.isHost;
  return (
    <>
      <InvitePanel code={snap.code} basePath="/raid" />
      <Card className="flex flex-col items-start gap-3">
        <p>
          Type your words to feed the Hungry Chef until they are full. When they attack, type the
          words they throw at you, and help teammates in trouble.
        </p>
        <p className="text-muted">
          {snap.players.length} of {RAID_MAX_PLAYERS} at the table. The chef grows with the team.
        </p>
        {host ? (
          <Button onClick={onStart}>Start raid</Button>
        ) : (
          <p className="text-sm text-muted">Waiting for the host to start the raid…</p>
        )}
      </Card>
    </>
  );
}
