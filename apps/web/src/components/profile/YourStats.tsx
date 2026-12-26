import { Link } from 'react-router';
import { DEFAULT_SUSHI, type ProfileDTO } from '@sushi/shared';
import { useIdentity } from '../../context/IdentityContext';
import { useApi } from '../../hooks/useApi';
import { formatWpm } from '../../lib/format';
import { Sushi } from '../sushi/Sushi';
import { buttonClasses } from '../ui/Button';
import { Card } from '../ui/Card';
import { LoadState } from '../ui/LoadState';

/** DESIGN §4.1 – the home page "Your stats" card (guest and user variants). */
export function YourStats() {
  const { identity } = useIdentity();
  const username = identity?.kind === 'user' ? identity.displayName : null;
  const { data, error, reload } = useApi<{ profile: ProfileDTO }>(
    username ? `/api/users/${encodeURIComponent(username)}` : null,
  );
  const p = data?.profile;

  return (
    <Card className="menu-card flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">Your stats</h2>
        <div aria-hidden="true" className="menu-float">
          <Sushi
            kind={identity?.sushi ?? DEFAULT_SUSHI}
            cosmetics={identity?.cosmetics}
            mood="idle"
            size={34}
            decorative
          />
        </div>
      </div>
      {!username ? (
        <>
          <p className="mt-2 text-muted">Sign up to keep your stats forever.</p>
          <Link to="/signup" className={buttonClasses('secondary', 'md', 'mt-4')}>
            Sign up
          </Link>
        </>
      ) : error ? (
        <LoadState className="mt-2" state="error" message={error.message} onRetry={reload} />
      ) : !p ? (
        <LoadState className="mt-2" state="loading" />
      ) : (
        <>
          {p.avgWpmLast10 === null ? (
            <p className="mt-2 text-muted">No races yet. Your first plate is waiting!</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1 tabular-nums">
              <li>Avg {formatWpm(p.avgWpmLast10)} WPM</li>
              <li>
                {p.bestWpm === null ? 'No best race yet' : `Best ${formatWpm(p.bestWpm)} WPM`}
              </li>
            </ul>
          )}
          <Link to={`/u/${p.username}`} className={buttonClasses('secondary', 'md', 'mt-4')}>
            View profile
          </Link>
        </>
      )}
    </Card>
  );
}
