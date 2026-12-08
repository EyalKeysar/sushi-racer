import { Link, useParams } from 'react-router';
import type { ProfileDTO, SushiKind } from '@sushi/shared';
import { DeleteHistory } from '../components/profile/DeleteHistory';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { RecentRaces } from '../components/profile/RecentRaces';
import { WpmChart } from '../components/profile/WpmChart';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { StatTile } from '../components/ui/StatTile';
import { useIdentity } from '../context/IdentityContext';
import { useApi } from '../hooks/useApi';
import { PROFILE_CHART_ID, PROFILE_RACES_ID, profileCommands } from '../commands/pages/boards';
import { useCommands } from '../commands/useCommands';
import { formatAcc, formatWpm } from '../lib/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** /u/:username (DESIGN §4.9, PRD US-06) */
export function ProfilePage() {
  const { username = '' } = useParams();
  useDocumentTitle(`${username}'s profile`);
  const { identity, setSushi } = useIdentity();
  const { data, error, loading, reload } = useApi<{ profile: ProfileDTO }>(
    `/api/users/${encodeURIComponent(username)}`,
  );
  useCommands(data ? profileCommands() : []);

  if (loading) {
    return (
      <Card className="flex items-center gap-3 text-muted">
        <Spinner /> Loading profile…
      </Card>
    );
  }

  if (!data) {
    const missing = error?.status === 404;
    return (
      <Card role="alert" className="flex flex-col items-start gap-4">
        <p>{missing ? `No racer named ${username}.` : (error?.message ?? 'Could not load')}</p>
        <div className="flex gap-2">
          {!missing && <Button onClick={reload}>Try again</Button>}
          <Link to="/" className={buttonClasses('secondary')}>
            Back home
          </Link>
        </div>
      </Card>
    );
  }

  const p = data.profile;
  const own =
    identity?.kind === 'user' && identity.displayName.toLowerCase() === p.username.toLowerCase();
  const wpmValue = (v: number | null) => (v === null ? '—' : formatWpm(v));

  return (
    <div className="flex flex-col gap-6">
      <ProfileHeader
        key={p.username}
        profile={p}
        onSaveSushi={
          own
            ? async (sushi: SushiKind) => {
                await setSushi(sushi);
                reload();
              }
            : undefined
        }
      />
      <Card className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <StatTile label="Avg (last 10)" value={wpmValue(p.avgWpmLast10)} />
        <StatTile label="Avg (all)" value={wpmValue(p.avgWpmAll)} />
        <StatTile label="Best race" value={wpmValue(p.bestWpm)} />
        <StatTile
          label="Accuracy"
          value={p.avgAccuracy === null ? '—' : formatAcc(p.avgAccuracy)}
        />
        <StatTile label="Practice races" value={p.practiceRaces} />
      </Card>
      <Card id={PROFILE_CHART_ID} tabIndex={-1} className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-semibold">WPM history (last 50)</h2>
        <WpmChart points={p.chart} />
      </Card>
      <div id={PROFILE_RACES_ID} tabIndex={-1}>
        <RecentRaces rows={p.recent} />
      </div>
      {own && <DeleteHistory />}
    </div>
  );
}
