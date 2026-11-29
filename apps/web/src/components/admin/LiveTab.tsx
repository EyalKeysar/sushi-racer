import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { LiveDTO, LiveRace } from '@sushi/shared';
import { apiGet } from '../../lib/api';
import { rulesLine } from '../../lib/rules';
import { Badge } from '../ui/Badge';
import { Button, buttonClasses } from '../ui/Button';
import { Card } from '../ui/Card';
import { ConfirmDialog, useAdminPost } from './shared';

const POLL_MS = 1000;

/** The live races, fetched every second while the tab can be seen. */
function useLiveRaces() {
  const [data, setData] = useState<LiveDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    () =>
      apiGet<LiveDTO>('/api/admin/live')
        .then((d) => {
          setData(d);
          setError(null);
        })
        .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load')),
    [],
  );
  useEffect(() => {
    void load();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [load]);
  return { data, error, load };
}

type Pending =
  { kind: 'kick'; race: LiveRace; racerId: string; name: string } | { kind: 'end'; race: LiveRace };

const title = (race: LiveRace) =>
  race.mode === 'PUBLIC' ? 'Public race' : `Room ${race.roomCode}`;

function RaceCard({ race, ask }: { race: LiveRace; ask: (p: Pending) => void }) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-semibold">{title(race)}</h2>
        <span className="text-sm text-muted">
          {race.status.toLowerCase()} · {rulesLine(race.rules) ?? 'Rules: standard'}
          {race.spectators > 0 && ` · ${race.spectators} watching`}
        </span>
        <div className="ml-auto flex gap-2">
          {race.roomCode && (
            <Link to={`/r/${race.roomCode}?watch=1`} className={buttonClasses('secondary')}>
              Watch
            </Link>
          )}
          <Button variant="secondary" onClick={() => ask({ kind: 'end', race })}>
            End race
          </Button>
        </div>
      </div>
      {race.racers.length === 0 ? (
        <p className="text-sm text-muted">No racers yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {race.racers.map((r) => (
            <li key={r.racerId} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <span className="w-40 truncate font-medium">{r.displayName}</span>
              {r.isBot && <Badge variant="bot" />}
              <progress
                className="h-2 w-32"
                max={100}
                value={r.progressPct}
                aria-label={`${r.displayName} progress`}
              />
              <span className="tabular-nums">{r.progressPct}%</span>
              <span className="text-muted">
                {r.status.toLowerCase()}
                {!r.connected && !r.isBot && ' · disconnected'}
              </span>
              <Button
                variant="ghost"
                className="ml-auto"
                aria-label={`Kick ${r.displayName}`}
                onClick={() => ask({ kind: 'kick', race, racerId: r.racerId, name: r.displayName })}
              >
                Kick
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function LiveTab() {
  const { data, error, load } = useLiveRaces();
  const [pending, setPending] = useState<Pending | null>(null);
  const post = useAdminPost();

  async function confirm() {
    if (!pending) return;
    const base = `/races/${encodeURIComponent(pending.race.channelId)}`;
    if (pending.kind === 'kick') await post(`${base}/kick`, { racerId: pending.racerId });
    else await post(`${base}/end`);
    setPending(null);
    await load();
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      {!data ? (
        !error && <p className="text-muted">Loading…</p>
      ) : data.races.length === 0 ? (
        <p className="text-muted">No races right now.</p>
      ) : (
        data.races.map((race) => <RaceCard key={race.channelId} race={race} ask={setPending} />)
      )}
      {pending && (
        <ConfirmDialog
          title={pending.kind === 'kick' ? `Kick ${pending.name}?` : 'End this race?'}
          confirmLabel={pending.kind === 'kick' ? 'Kick' : 'End race'}
          onCancel={() => setPending(null)}
          onConfirm={confirm}
        >
          <p className="text-muted">
            {pending.kind === 'kick'
              ? `They are removed from ${title(pending.race)} and told why.`
              : pending.race.status === 'RACING'
                ? 'The race finishes now. Anyone still typing is marked DNF.'
                : `${title(pending.race)} closes for everyone in it.`}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
