import { Link } from 'react-router';
import { ACHIEVEMENTS, cosmeticName, SLOT_NAMES, type AchievementsDTO } from '@sushi/shared';
import { Card } from '../components/ui/Card';
import { useIdentity } from '../context/IdentityContext';
import { useApi } from '../hooks/useApi';
import { achievementCardId, achievementCommands } from '../commands/pages/collection';
import { useCommands } from '../commands/useCommands';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { LoadState } from '../components/ui/LoadState';

/** "skin:dragon-roll" → "Sushi: Dragon roll" */
function rewardName(reward: string): string {
  const [slot = '', item = ''] = reward.split(':');
  const kind = slot === 'emote' ? 'Emote' : SLOT_NAMES[slot as keyof typeof SLOT_NAMES];
  return `${kind}: ${cosmeticName(item)}`;
}

/** /achievements – what there is to earn, and how far you are. */
export function AchievementsPage() {
  useDocumentTitle('Achievements');
  const { identity } = useIdentity();
  const { data, error, reload } = useApi<AchievementsDTO>(identity ? '/api/achievements' : null);
  useCommands(
    data
      ? achievementCommands((id) => {
          const a = ACHIEVEMENTS.find((x) => x.id === id)!;
          if (data.earned.some((e) => e.id === id)) return 'Earned.';
          return `${Math.min(a.atLeast, Math.floor(data.stats[a.stat]))}/${a.atLeast} so far.`;
        })
      : [],
  );

  if (error) return <LoadState state="error" message={error.message} onRetry={reload} />;
  if (!identity || !data) return <LoadState state="loading" />;
  const earned = new Map(data.earned.map((e) => [e.id, e.createdAt]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline gap-4">
        <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
          Achievements
        </h1>
        <p className="mr-auto text-muted">
          {earned.size} of {ACHIEVEMENTS.length} earned
        </p>
        <Link to="/wardrobe" className="font-medium text-link underline">
          Wardrobe
        </Link>
      </div>
      {identity.kind !== 'user' && (
        <p>
          <Link to="/login?next=/achievements" className="text-link underline">
            Log in
          </Link>{' '}
          to start earning them.
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const have = earned.has(a.id);
          const value = have ? a.atLeast : Math.min(a.atLeast, Math.floor(data.stats[a.stat]));
          return (
            <li key={a.id} id={achievementCardId(a.id)} tabIndex={-1}>
              <Card className={`flex h-full flex-col gap-2 ${have ? 'border-primary' : ''}`}>
                <h2 className="font-display text-lg font-semibold">
                  {a.name}
                  {have && (
                    <span className="ml-2 font-sans text-xs font-medium text-correct">Earned</span>
                  )}
                </h2>
                <p className="text-muted">{a.description}</p>
                <p className="text-sm">{rewardName(a.reward)}</p>
                <div className="mt-auto flex items-center gap-2">
                  <progress
                    className="h-2 flex-1 accent-primary"
                    max={a.atLeast}
                    value={value}
                    aria-label={`${a.name} progress`}
                  />
                  <span className="font-mono text-sm tabular-nums">
                    {value}/{a.atLeast}
                  </span>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
