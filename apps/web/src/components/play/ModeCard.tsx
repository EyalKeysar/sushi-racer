import { Link } from 'react-router';
import { useApi } from '../../hooks/useApi';
import type { ModeBest, ModeDef } from '../../modes/registry';
import { ModeArt } from '../games/ModeArt';
import { Sushi } from '../sushi/Sushi';
import { hasModeLogo, ModeLogo } from './ModeLogo';

/** "Your best: 2:41" once it has loaded; nothing while loading, on error or with no games yet. */
function YourBest({ best }: { best: ModeBest }) {
  const { data } = useApi<{ count: number; best: number | null }>(`/api/games/${best.game}/mine`);
  if (data?.best === null || data?.best === undefined) return null;
  return (
    <span className="text-sm text-muted tabular-nums">Your best: {best.format(data.best)}</span>
  );
}

/**
 * R26 – one way to play: its scene, sushi, name, a line about it and, for scored games, your best.
 * R39 – a small card on a phone shows only the art and name; screen readers still get the line.
 */
export function ModeCard({ mode, small = false }: { mode: ModeDef; small?: boolean }) {
  return (
    <Link
      to={mode.to}
      className="menu-card flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-card hover:border-primary"
    >
      <ModeArt id={mode.id} compact={small} />
      <div
        className={`flex flex-1 gap-3 p-4 ${
          small
            ? 'flex-col items-center text-center sm:flex-row sm:items-start sm:text-left'
            : 'items-start'
        }`}
      >
        {hasModeLogo(mode.id) ? (
          <ModeLogo id={mode.id} size={small ? 44 : 52} className="shrink-0" />
        ) : (
          <Sushi kind={mode.art} size={small ? 40 : 52} decorative className="shrink-0" />
        )}
        <span className="flex min-w-0 flex-col gap-1">
          <span className={`font-display font-semibold ${small ? 'text-base' : 'text-lg'}`}>
            {mode.name}
          </span>
          <span className={`text-muted ${small ? 'sr-only text-sm sm:not-sr-only' : ''}`}>
            {mode.description}
          </span>
          {mode.best && <YourBest best={mode.best} />}
        </span>
      </div>
    </Link>
  );
}
