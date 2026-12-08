import { Link } from 'react-router';
import { JoinByCode } from '../components/raid/JoinByCode';
import { Card } from '../components/ui/Card';
import { MODES, type ModeDef, type ModeGroup } from '../modes/registry';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const GROUPS: readonly { group: ModeGroup; title: string }[] = [
  { group: 'race', title: 'Race' },
  { group: 'solo', title: 'Solo' },
  { group: 'coop', title: 'Co-op' },
  { group: 'training', title: 'Training' },
];

/** Every game mode, grouped. */
export function PlayPage({ modes = MODES }: { modes?: readonly ModeDef[] }) {
  useDocumentTitle('Play');
  return (
    <div className="flex flex-col gap-8">
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Play
      </h1>
      {GROUPS.map(({ group, title }) => {
        const inGroup = modes.filter((m) => m.group === group);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`play-${group}`} className="flex flex-col gap-3">
            <h2 id={`play-${group}`} className="font-display text-xl font-semibold">
              {title}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {inGroup.map((m) => (
                <li key={m.id} className="flex flex-col gap-2">
                  <Link to={m.to} className="block flex-1 rounded-lg">
                    <Card className="flex h-full flex-col gap-1 hover:bg-surface-2">
                      <span className="font-display text-lg font-semibold">{m.name}</span>
                      <span className="text-muted">{m.description}</span>
                    </Card>
                  </Link>
                  {m.join && <JoinByCode {...m.join} />}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="flex flex-wrap gap-4">
        {[
          { to: '/wardrobe', label: 'Wardrobe' },
          { to: '/achievements', label: 'Achievements' },
        ].map((l) => (
          <Link key={l.to} to={l.to} className="font-medium text-link underline">
            {l.label}
          </Link>
        ))}
      </p>
    </div>
  );
}
