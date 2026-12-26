import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { normalizeRoomCode, ROOM_CODE_LENGTH } from '@sushi/shared';
import { apiGet } from '../lib/api';
import { HeroBelt } from '../components/race/HeroBelt';
import { ModeArt } from '../components/games/ModeArt';
import { Sushi } from '../components/sushi/Sushi';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { YourStats } from '../components/profile/YourStats';
import { DailyCard } from '../components/daily/DailyCard';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import { emitAck } from '../hooks/raceJoin';
import { MODES } from '../modes/registry';

interface LiveStats {
  racesRunning: number;
  racersOnline: number;
}

function useLiveStats() {
  const [stats, setStats] = useState<LiveStats | null>(null);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () =>
      apiGet<LiveStats>('/api/stats/live')
        .then((s) => {
          if (!alive) return;
          setStats(s);
          setOffline(false);
        })
        .catch(() => alive && setOffline(true));
    void load();
    const id = setInterval(load, 10000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return { stats, offline };
}

/** DESIGN §4.1 */
export function HomePage() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const { stats, offline } = useLiveStats();
  const spectator = useSpectatorDevice();

  const toast = useToast();
  const [creating, setCreating] = useState(false);

  async function raceFriends() {
    setCreating(true);
    const res = await emitAck<{ code: string }>('room:create', {});
    setCreating(false);
    if (res.ok) navigate(`/r/${res.data.code}`);
    else toast.show(res.error.message);
  }

  function join(e: FormEvent) {
    e.preventDefault();
    if (code.length === ROOM_CODE_LENGTH) navigate(`/r/${code}`);
  }

  return (
    <div className="flex flex-col gap-12">
      {spectator && <SpectatorBanner />}
      <section className="grid items-center gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <div>
            <div aria-hidden="true" className="mb-2 flex items-center gap-2">
              <span className="menu-wobble inline-flex">
                <Sushi kind="salmon-nigiri" mood="hype" size={34} decorative />
              </span>
              <span className="rounded-full bg-surface-2 px-3 py-0.5 text-xs font-semibold text-link">
                Fresh off the conveyor belt
              </span>
            </div>
            <h1 tabIndex={-1} className="font-display text-[2.5rem] leading-[3rem] font-bold">
              Type fast. Eat first.
            </h1>
            <p className="mt-3 max-w-md text-lg text-muted">
              Race your sushi down the belt by typing real classic texts. No signup needed.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <Link
              to="/race"
              className={buttonClasses('primary', 'lg', 'menu-card self-start shadow-card')}
            >
              {spectator ? 'Watch a live race' : 'Race now'}
            </Link>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="secondary" onClick={raceFriends} loading={creating}>
                Race friends
              </Button>
              <Link to="/practice" className={buttonClasses('secondary', 'lg')}>
                Practice
              </Link>
            </div>
          </div>
          <form onSubmit={join} className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-sm font-medium">
              Have a room code?
              <input
                value={code}
                onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
                placeholder="ABC234"
                aria-label="Room code"
                autoComplete="off"
                spellCheck={false}
                className="h-10 w-36 rounded-md border border-border bg-surface px-3 font-mono tracking-widest uppercase"
              />
            </label>
            <Button type="submit" variant="secondary" disabled={code.length !== ROOM_CODE_LENGTH}>
              Join
            </Button>
          </form>
        </div>
        <div className="hidden md:block">
          <HeroBelt />
        </div>
      </section>

      <section aria-labelledby="home-menu-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div aria-hidden="true" className="menu-float">
              <Sushi kind="ebi-nigiri" mood="celebrate" size={40} decorative />
            </div>
            <div>
              <h2 id="home-menu-heading" className="font-display text-2xl font-bold">
                On the menu
              </h2>
              <p className="text-sm text-muted">
                Every game mode in the kitchen — pick a plate to jump in.
              </p>
            </div>
          </div>
          <Link to="/play" className="text-sm font-semibold text-link hover:underline">
            Full menu →
          </Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {MODES.map((m, idx) => (
            <li
              key={m.id}
              className="menu-card-in flex"
              style={{ '--stagger': `${Math.min(idx, 9) * 40}ms` } as CSSProperties}
            >
              <Link
                to={m.to}
                className="menu-card group flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-card hover:border-primary"
              >
                <ModeArt id={m.id} compact />
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-base font-semibold text-text group-hover:text-link">
                      {m.name}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-sm text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-link"
                    >
                      →
                    </span>
                  </div>
                  <span className="text-xs leading-relaxed text-muted">{m.description}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card className="menu-card flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="relative flex h-2.5 w-2.5">
                {!offline && (
                  <span className="live-pulse absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    offline ? 'bg-muted' : 'bg-success'
                  }`}
                />
              </span>
              <h2 className="font-display text-xl font-semibold">Live now</h2>
            </div>
            <div aria-hidden="true" className="menu-wobble">
              <Sushi kind="ikura-gunkan" mood="focused" size={34} decorative />
            </div>
          </div>
          {offline ? (
            <p className="mt-2 text-muted">Kitchen is offline. Retrying…</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1 tabular-nums">
              <li>
                {stats?.racesRunning ?? '–'} {stats?.racesRunning === 1 ? 'race' : 'races'} running
              </li>
              <li>
                {stats?.racersOnline ?? '–'} {stats?.racersOnline === 1 ? 'racer' : 'racers'} online
              </li>
            </ul>
          )}
        </Card>
        <DailyCard />
        <YourStats />
        <Card className="menu-card flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">How it works</h2>
            <div aria-hidden="true" className="menu-float">
              <Sushi kind="kappa-maki" mood="celebrate" size={34} decorative />
            </div>
          </div>
          <ol className="mt-2 list-inside list-decimal space-y-1 text-muted">
            <li>Type the text</li>
            <li>Fix typos</li>
            <li>Reach the counter</li>
          </ol>
        </Card>
      </section>
    </div>
  );
}
