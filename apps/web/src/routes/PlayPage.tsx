import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { JoinByCode } from '../components/raid/JoinByCode';
import { ModeArt } from '../components/games/ModeArt';
import { Sushi } from '../components/sushi/Sushi';
import { MODES, type ModeDef, type ModeGroup } from '../modes/registry';

const GROUPS: readonly {
  group: ModeGroup;
  title: string;
  subtitle: string;
  sushi: 'salmon-nigiri' | 'tamago' | 'ebi-nigiri' | 'unagi-nigiri';
}[] = [
  {
    group: 'race',
    title: 'Race',
    subtitle: 'Head-to-head on the conveyor belt',
    sushi: 'salmon-nigiri',
  },
  {
    group: 'solo',
    title: 'Solo',
    subtitle: 'Challenge yourself at your own pace',
    sushi: 'tamago',
  },
  {
    group: 'coop',
    title: 'Co-op',
    subtitle: 'Team up with friends in the kitchen',
    sushi: 'ebi-nigiri',
  },
  {
    group: 'training',
    title: 'Training',
    subtitle: 'Sharpen your weak keys and fight bosses',
    sushi: 'unagi-nigiri',
  },
];

/** Every game mode, grouped, with playful animated illustrations. */
export function PlayPage({ modes = MODES }: { modes?: readonly ModeDef[] }) {
  let cardIdx = 0;

  return (
    <div className="flex flex-col gap-10">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 tabIndex={-1} className="font-display text-[2rem] leading-10 font-bold">
              Play
            </h1>
            <p className="mt-1 text-muted">
              Pick a dish from the menu — race live, train with Sensei, or defend the belt.
            </p>
          </div>
          <div aria-hidden="true" className="hidden items-end gap-2 sm:flex">
            <div className="menu-float">
              <Sushi kind="salmon-nigiri" mood="hype" size={52} decorative />
            </div>
            <div className="menu-float" style={{ '--float-delay': '0.35s' } as CSSProperties}>
              <Sushi kind="ebi-nigiri" mood="celebrate" size={56} decorative />
            </div>
            <div className="menu-float" style={{ '--float-delay': '0.7s' } as CSSProperties}>
              <Sushi kind="ikura-gunkan" mood="focused" size={52} decorative />
            </div>
          </div>
        </div>
      </div>

      {GROUPS.map(({ group, title, subtitle, sushi }) => {
        const inGroup = modes.filter((m) => m.group === group);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`play-${group}`} className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div aria-hidden="true" className="menu-wobble shrink-0">
                <Sushi kind={sushi} size={36} mood="focused" decorative />
              </div>
              <div>
                <h2 id={`play-${group}`} className="font-display text-xl font-semibold">
                  {title}
                </h2>
                <p className="text-sm text-muted">{subtitle}</p>
              </div>
            </div>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {inGroup.map((m) => {
                const delay = `${Math.min(cardIdx++, 10) * 45}ms`;
                return (
                  <li
                    key={m.id}
                    className="menu-card-in flex flex-col gap-2"
                    style={{ '--stagger': delay } as CSSProperties}
                  >
                    <Link
                      to={m.to}
                      className="menu-card group flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-card hover:border-primary"
                    >
                      <ModeArt id={m.id} />
                      <div className="flex flex-1 flex-col gap-1 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-lg font-semibold text-text group-hover:text-link">
                            {m.name}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-link"
                          >
                            →
                          </span>
                        </div>
                        <span className="text-sm text-muted">{m.description}</span>
                      </div>
                    </Link>
                    {m.join && <JoinByCode {...m.join} />}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <section aria-label="Extras" className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/wardrobe"
          className="menu-card group flex items-center gap-4 rounded-xl border border-border bg-surface p-4 shadow-card hover:border-primary"
        >
          <div
            aria-hidden="true"
            className="flex h-14 w-16 shrink-0 items-center justify-center rounded-lg bg-surface-2"
          >
            <Sushi
              kind="tamago"
              mood="celebrate"
              cosmetics={{ accessory: 'crown' }}
              size={52}
              className="menu-wobble"
              decorative
            />
          </div>
          <div className="min-w-0 flex-1">
            <span className="font-display text-lg font-semibold text-link group-hover:underline">
              Wardrobe
            </span>
            <p className="text-sm text-muted">Dress up your sushi with plates, hats & trails.</p>
          </div>
          <span
            aria-hidden="true"
            className="text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-link"
          >
            →
          </span>
        </Link>

        <Link
          to="/achievements"
          className="menu-card group flex items-center gap-4 rounded-xl border border-border bg-surface p-4 shadow-card hover:border-primary"
        >
          <div
            aria-hidden="true"
            className="flex h-14 w-16 shrink-0 items-center justify-center rounded-lg bg-warning-bg"
          >
            <svg viewBox="0 0 40 40" width={36} height={36} className="menu-float">
              <path
                d="M20 4 L24.5 13.5 L35 15 L27.5 22.3 L29.3 32.8 L20 27.8 L10.7 32.8 L12.5 22.3 L5 15 L15.5 13.5 Z"
                fill="#FFD600"
                stroke="#C78A00"
                strokeWidth={1.8}
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <span className="font-display text-lg font-semibold text-link group-hover:underline">
              Achievements
            </span>
            <p className="text-sm text-muted">Track milestones and unlock rare kitchen rewards.</p>
          </div>
          <span
            aria-hidden="true"
            className="text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-link"
          >
            →
          </span>
        </Link>
      </section>
    </div>
  );
}
