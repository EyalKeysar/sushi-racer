import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useIdentity } from '../context/IdentityContext';
import { emitAck } from '../hooks/raceJoin';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** /raid – opens a new table and goes to it. */
export function RaidLobbyPage() {
  useDocumentTitle('Hungry Chef');
  const spectator = useSpectatorDevice();
  const { identity } = useIdentity();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(false);

  const create = useCallback(async () => {
    setError(null);
    const res = await emitAck<{ code: string }>('raid:create', {});
    if (res.ok) void navigate(`/raid/${res.data.code}`, { replace: true });
    else setError(res.error.message);
  }, [navigate]);

  const ready = identity !== null && !spectator;
  useEffect(() => {
    if (!ready || asked.current) return;
    asked.current = true;
    void create();
  }, [ready, create]);

  return (
    <div className="flex flex-col gap-6">
      {spectator && <SpectatorBanner />}
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Hungry Chef
      </h1>
      {error ? (
        <Card role="alert" className="flex flex-wrap items-center gap-4">
          <p>{error}</p>
          <Button onClick={() => void create()}>Try again</Button>
        </Card>
      ) : (
        !spectator && (
          <Card role="status" className="flex items-center gap-3 text-muted">
            <Spinner /> Setting a table…
          </Card>
        )
      )}
    </div>
  );
}
