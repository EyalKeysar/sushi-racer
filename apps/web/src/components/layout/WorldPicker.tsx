import { useEffect } from 'react';
import type { ThemeSpec, ThemesDTO } from '@sushi/shared';
import { useIdentity } from '../../context/IdentityContext';
import { usePrefs } from '../../context/PrefsContext';
import { LOCAL_PREFIX } from '../../themes/custom';
import { useThemes } from '../../themes/useThemes';

function GlobeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </svg>
  );
}

const OPTION = 'bg-surface text-text';

/** your own themes, then those others shared */
function serverGroups(themes: ThemesDTO | null) {
  const mine = themes?.mine ?? [];
  const own = new Set(mine.map((t) => t.id));
  return [
    { label: 'Your themes', specs: mine.map((t) => t.spec) },
    {
      label: 'Shared',
      specs: (themes?.shared ?? []).filter((t) => !own.has(t.id)).map((t) => t.spec),
    },
  ].filter((g) => g.specs.length > 0);
}

/** Chooses the world. A native select laid over an icon, so it takes little room in the header. */
export function WorldPicker() {
  const { world, setWorld, worlds, customTheme, applyCustom } = usePrefs();
  const { identity } = useIdentity();
  const themes = useThemes(identity?.id);
  const groups = serverGroups(themes);
  const listed: ThemeSpec[] = groups.flatMap((g) => g.specs);
  // the theme in use, when it is not on the server's list: made here, or the list is not in yet
  const loose =
    customTheme && world === customTheme.id && !listed.some((s) => s.id === world)
      ? customTheme
      : null;

  // follow the server: an edited theme is updated, a deleted or withdrawn one is dropped
  useEffect(() => {
    if (!themes || !customTheme || world !== customTheme.id) return;
    if (customTheme.id.startsWith(LOCAL_PREFIX)) return;
    const found = [...themes.mine, ...themes.shared].find((t) => t.id === world)?.spec;
    if (!found) setWorld('classic');
    else if (JSON.stringify(found) !== JSON.stringify(customTheme)) applyCustom(found);
  }, [themes, world, customTheme, setWorld, applyCustom]);

  function choose(id: string) {
    const spec = listed.find((s) => s.id === id);
    if (spec) applyCustom(spec);
    else setWorld(id);
  }

  return (
    <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-md text-text focus-within:outline-3 focus-within:outline-focus hover:bg-surface-2">
      <GlobeIcon />
      <select
        aria-label="World"
        title="World"
        value={world}
        onChange={(e) => choose(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="classic" className={OPTION}>
          Classic
        </option>
        {[...worlds, ...(loose ? [loose] : [])].map((w) => (
          <option key={w.id} value={w.id} className={OPTION}>
            {w.name}
          </option>
        ))}
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label} className={OPTION}>
            {g.specs.map((s) => (
              <option key={s.id} value={s.id} className={OPTION}>
                {s.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </span>
  );
}
