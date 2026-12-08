import { useState } from 'react';
import type { ProfileDTO, SushiKind } from '@sushi/shared';
import { formatMonth } from '../../lib/format';
import { Sushi } from '../sushi/Sushi';
import { SushiPicker } from '../sushi/SushiPicker';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/Toast';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function ProfileHeader({
  profile,
  onSaveSushi,
}: {
  profile: ProfileDTO;
  /** present on your own profile */
  onSaveSushi?: (sushi: SushiKind) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile.sushi);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  async function save() {
    if (!onSaveSushi) return;
    setSaving(true);
    try {
      await onSaveSushi(draft);
      setEditing(false);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="flex flex-wrap items-center gap-4">
      <Sushi kind={profile.sushi} size={96} />
      <div className="min-w-0 flex-1">
        <h1 tabIndex={-1} className="truncate font-display text-[2.5rem] leading-[3rem] font-bold">
          {profile.username}
        </h1>
        <p className="text-muted">
          Joined {formatMonth(profile.joinedAt)} · {plural(profile.races, 'race')} ·{' '}
          {plural(profile.wins, 'win')}
        </p>
      </div>
      {onSaveSushi && (
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setDraft(profile.sushi);
              setEditing(true);
            }}
          >
            Edit sushi
          </Button>
          <Dialog open={editing} onClose={() => setEditing(false)} title="Choose your sushi">
            <SushiPicker value={draft} onChange={setDraft} />
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button onClick={() => void save()} loading={saving}>
                Save
              </Button>
            </div>
          </Dialog>
        </>
      )}
    </Card>
  );
}
