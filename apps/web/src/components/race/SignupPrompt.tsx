import { Link, useLocation } from 'react-router';
import { useIdentity } from '../../context/IdentityContext';
import { buttonClasses } from '../ui/Button';
import { Card } from '../ui/Card';

/** DESIGN §4.5 – guests are invited to keep the race they just finished. */
export function SignupPrompt() {
  const { identity } = useIdentity();
  const { pathname } = useLocation();
  if (identity?.kind !== 'guest') return null;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3">
      <p>Sign up to save this race to a profile.</p>
      <Link
        to={`/signup?next=${encodeURIComponent(pathname)}`}
        className={buttonClasses('secondary')}
      >
        Sign up
      </Link>
    </Card>
  );
}
