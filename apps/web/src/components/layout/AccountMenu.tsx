import { useEffect, useRef, useState } from 'react';
import type { SushiKind } from '@sushi/shared';
import { useIdentity } from '../../context/IdentityContext';
import { Sushi } from '../sushi/Sushi';
import { SushiPicker } from '../sushi/SushiPicker';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/Toast';

/** DESIGN §3 Header right side: guest chip with menu (log in/sign up come in T27). */
export function AccountMenu() {
  const { identity, setSushi } = useIdentity();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<SushiKind>('salmon-nigiri');
  const [saving, setSaving] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!identity) return null;

  async function save() {
    setSaving(true);
    try {
      await setSushi(draft);
      setPicking(false);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2 rounded-full border border-border px-2 pr-3 text-sm font-medium hover:bg-surface-2"
      >
        <Sushi kind={identity.sushi} size={24} decorative />
        <span className="max-w-[12rem] truncate">{identity.displayName}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-56 rounded-md border border-border bg-surface p-1 shadow-raised"
        >
          <button
            role="menuitem"
            type="button"
            className="w-full rounded-sm px-3 py-2 text-left text-sm hover:bg-surface-2"
            onClick={() => {
              setDraft(identity.sushi);
              setOpen(false);
              setPicking(true);
            }}
          >
            Choose sushi
          </button>
        </div>
      )}
      <Dialog open={picking} onClose={() => setPicking(false)} title="Choose your sushi">
        <SushiPicker value={draft} onChange={setDraft} />
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setPicking(false)}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            Save
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
