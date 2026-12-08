import { useState } from 'react';
import { Link } from 'react-router';
import {
  BELT_COLORS,
  COSMETIC_SLOTS,
  cosmeticName,
  SLOT_ITEMS,
  SLOT_NAMES,
  unlockedBy,
  type AchievementsDTO,
  type Loadout,
  type SushiKind,
} from '@sushi/shared';
import { Sushi } from '../components/sushi/Sushi';
import { TrailArt } from '../components/sushi/TrailArt';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useIdentity } from '../context/IdentityContext';
import { useApi } from '../hooks/useApi';
import { wardrobeCommands, wear } from '../commands/pages/collection';
import { useCommands } from '../commands/useCommands';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { LoadState } from '../components/ui/LoadState';

function Preview({ kind, loadout }: { kind: SushiKind; loadout: Loadout }) {
  return (
    <span
      className="flex h-14 items-center justify-center rounded-md px-1"
      style={loadout.belt ? { backgroundColor: BELT_COLORS[loadout.belt] } : undefined}
    >
      {loadout.trail && <TrailArt kind={loadout.trail} />}
      <Sushi kind={kind} cosmetics={loadout} size={56} decorative />
    </span>
  );
}

/** /wardrobe – wear what you have unlocked. */
export function WardrobePage() {
  useDocumentTitle('Wardrobe');
  const { identity, setLoadout } = useIdentity();
  const account = identity?.kind === 'user';
  const { data, error, reload } = useApi<AchievementsDTO>(identity ? '/api/achievements' : null);
  const [draft, setDraft] = useState<Loadout | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const current = draft ?? identity?.cosmetics ?? {};
  useCommands(
    identity && data
      ? wardrobeCommands({
          account,
          unlocked: new Set(data.earned.map((e) => e.id)),
          loadout: current,
          apply: async (next) => {
            setNote(null);
            setDraft(next);
            await setLoadout(next);
          },
        })
      : [],
  );

  if (error) return <LoadState state="error" message={error.message} onRetry={reload} />;
  if (!identity || !data) return <LoadState state="loading" />;
  const unlocked = new Set(data.earned.map((e) => e.id));
  const loadout = draft ?? identity.cosmetics ?? {};

  async function save() {
    setSaving(true);
    setNote(null);
    try {
      await setLoadout(loadout);
      setNote({ ok: true, text: 'Saved. Looking sharp.' });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : 'Could not save' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Wardrobe
      </h1>
      <p>
        Earn items from{' '}
        <Link to="/achievements" className="text-link underline">
          achievements
        </Link>
        .
        {!account && (
          <>
            {' '}
            <Link to="/login?next=/wardrobe" className="text-link underline">
              Log in
            </Link>{' '}
            to unlock and wear them.
          </>
        )}
      </p>

      <Card className="flex flex-wrap items-center gap-4">
        <Preview kind={identity.sushi} loadout={loadout} />
        <span className="mr-auto font-medium">This is you</span>
        {account && (
          <Button loading={saving} onClick={() => void save()}>
            Save
          </Button>
        )}
        {note && (
          <p
            role={note.ok ? 'status' : 'alert'}
            className={`w-full text-sm ${note.ok ? 'text-muted' : 'text-error'}`}
          >
            {note.text}
          </p>
        )}
      </Card>

      {COSMETIC_SLOTS.map((slot) => (
        <Card key={slot}>
          <fieldset className="flex flex-wrap gap-3">
            <legend className="mb-3 font-display text-lg font-semibold">{SLOT_NAMES[slot]}</legend>
            {[null, ...SLOT_ITEMS[slot]].map((item) => {
              const achievement = item === null ? null : unlockedBy(slot, item);
              const locked = achievement !== null && !unlocked.has(achievement.id);
              return (
                <label
                  key={item ?? 'none'}
                  className={`flex w-36 flex-col items-center gap-1 rounded-md border-2 border-border p-2 text-center text-sm has-checked:border-primary has-focus-visible:outline-3 has-focus-visible:outline-focus ${
                    locked ? 'opacity-60' : 'cursor-pointer hover:bg-surface-2'
                  }`}
                >
                  <Preview
                    kind={identity.sushi}
                    loadout={item === null ? {} : wear({}, slot, item)}
                  />
                  <input
                    type="radio"
                    name={slot}
                    className="accent-primary"
                    disabled={locked}
                    checked={(loadout[slot] ?? null) === item}
                    onChange={() => {
                      setNote(null);
                      setDraft(wear(loadout, slot, item));
                    }}
                  />
                  <span className="font-medium">{item === null ? 'None' : cosmeticName(item)}</span>
                  {locked && <span className="text-xs text-muted">Locked: {achievement.name}</span>}
                </label>
              );
            })}
          </fieldset>
        </Card>
      ))}
    </div>
  );
}
