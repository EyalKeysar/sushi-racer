import { useState } from 'react';
import { THEME_NAME_MAX, type ThemeDTO, type ThemeSpec, type ThemesDTO } from '@sushi/shared';
import { useIdentity } from '../context/IdentityContext';
import { usePrefs } from '../context/PrefsContext';
import { apiPost } from '../lib/api';
import { CLASSIC_THEMES } from '../themes/classic';
import { LOCAL_PREFIX, localThemeId } from '../themes/custom';
import { themesChanged, useThemes } from '../themes/useThemes';

const isLocal = (spec: ThemeSpec) => spec.id.startsWith(LOCAL_PREFIX);

/** a new theme of your own that looks like `base` */
const copyOf = (base: ThemeSpec): ThemeSpec => ({
  ...base,
  colors: { ...base.colors },
  id: localThemeId(),
  name: `My ${base.name}`.slice(0, THEME_NAME_MAX),
});

export interface StudioNote {
  kind: 'status' | 'error';
  text: string;
}

/** The theme being edited in the studio, and what can be done with it. */
export function useThemeDraft() {
  const { identity } = useIdentity();
  const { theme: scheme, world, worldSpec, applyCustom, setWorld } = usePrefs();
  const themes: ThemesDTO | null = useThemes(identity?.id);
  const [draft, setDraft] = useState<ThemeSpec>(() => {
    // begin with what is on screen; a theme already made here is edited further
    if (worldSpec && isLocal(worldSpec)) return worldSpec;
    const classic = CLASSIC_THEMES.find((t) => t.scheme === scheme) ?? CLASSIC_THEMES[0]!;
    return copyOf(worldSpec ?? classic);
  });
  const [note, setNote] = useState<StudioNote | null>(null);
  const [busy, setBusy] = useState(false);
  /** the stored version of the draft, when it is one of yours */
  const saved = themes?.mine.find((t) => t.id === draft.id) ?? null;

  function change(next: ThemeSpec) {
    setNote(null);
    setDraft(next);
  }

  async function save(shared: boolean) {
    setBusy(true);
    setNote(null);
    try {
      const { theme } = await apiPost<{ theme: ThemeDTO }>('/api/themes', {
        id: isLocal(draft) ? undefined : draft.id,
        spec: draft,
        shared,
      });
      themesChanged();
      // a look you are wearing follows its saved version
      if (world === draft.id) applyCustom(theme.spec);
      setDraft(theme.spec);
      setNote({ kind: 'status', text: shared ? 'Saved and shared.' : 'Saved.' });
    } catch (e) {
      setNote({ kind: 'error', text: e instanceof Error ? e.message : 'Could not save' });
    } finally {
      setBusy(false);
    }
  }

  function use() {
    // unsaved changes to a stored theme are worn as a copy, or the server's version would win
    const unsaved =
      !isLocal(draft) && JSON.stringify(saved?.spec ?? null) !== JSON.stringify(draft);
    const worn = unsaved ? { ...draft, id: localThemeId() } : draft;
    if (unsaved) setDraft(worn);
    applyCustom(worn);
    setNote({ kind: 'status', text: 'You are now using this theme.' });
  }

  async function remove(theme: ThemeDTO) {
    try {
      await apiPost(`/api/themes/${encodeURIComponent(theme.id)}/delete`);
    } catch (e) {
      setNote({ kind: 'error', text: e instanceof Error ? e.message : 'Could not delete' });
      return;
    }
    if (world === theme.id) setWorld('classic');
    // what is on the screen stays, as an unsaved theme
    if (draft.id === theme.id) setDraft({ ...draft, id: localThemeId() });
    themesChanged();
    setNote({ kind: 'status', text: 'Deleted.' });
  }

  return {
    draft,
    themes,
    saved,
    note,
    busy,
    setNote,
    change,
    startFrom: (base: ThemeSpec) => change(copyOf(base)),
    edit: (theme: ThemeDTO) => change(theme.spec),
    save,
    use,
    remove,
  };
}
