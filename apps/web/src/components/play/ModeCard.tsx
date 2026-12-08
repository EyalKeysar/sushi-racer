import { Link } from 'react-router';
import { useApi } from '../../hooks/useApi';
import type { ModeBest, ModeDef } from '../../modes/registry';
import { Sushi } from '../sushi/Sushi';
import { Card } from '../ui/Card';

/** "Your best: 2:41" once it has loaded; nothing while loading, on error or with no games yet. */
function YourBest({ best }: { best: ModeBest }) {
  const { data } = useApi<{ count: number; best: number | null }>(`/api/games/${best.game}/mine`);
  if (data?.best === null || data?.best === undefined) return null;
  return (
    <span className="text-sm text-muted tabular-nums">Your best: {best.format(data.best)}</span>
  );
}

/** R26 – one way to play: its sushi, name, a line about it and, for scored games, your best. */
export function ModeCard({ mode, small = false }: { mode: ModeDef; small?: boolean }) {
  return (
    <Link to={mode.to} className="block h-full rounded-lg">
      <Card className="flex h-full items-start gap-3 hover:bg-surface-2">
        <Sushi kind={mode.art} size={small ? 40 : 52} decorative className="shrink-0" />
        <span className="flex min-w-0 flex-col gap-1">
          <span className={`font-display font-semibold ${small ? 'text-base' : 'text-lg'}`}>
            {mode.name}
          </span>
          <span className={`text-muted ${small ? 'text-sm' : ''}`}>{mode.description}</span>
          {mode.best && <YourBest best={mode.best} />}
        </span>
      </Card>
    </Link>
  );
}
