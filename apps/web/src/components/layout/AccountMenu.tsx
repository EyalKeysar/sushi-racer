import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { SushiKind } from '@sushi/shared';
import { useIdentity } from '../../context/IdentityContext';
import { usePrefs } from '../../context/PrefsContext';
import { Sushi } from '../sushi/Sushi';
import { SushiPicker } from '../sushi/SushiPicker';
import { Button, buttonClasses } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/Toast';
import { useStudioAccess } from '../../hooks/useStudioAccess';
import { keysTaken } from '../../lib/keyboard';

const ITEM = 'block w-full rounded-sm px-3 py-2 text-left text-sm hover:bg-surface-2';

/** DESIGN §3 Header right side: guest chip (+ log in) or user chip, each with a menu. */
export function AccountMenu() {
  const { identity, isAdmin, setSushi, logout } = useIdentity();
  const navigate = useNavigate();
  const toast = useToast();
  const { reduceMotion, setReduceMotion } = usePrefs();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<SushiKind>('salmon-nigiri');
  const [saving, setSaving] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  // asked when the menu opens, so a changed setting shows without a reload
  const studio = useStudioAccess(open);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || keysTaken()) return;
      setOpen(false);
      trigger.current?.focus();
    };
    menu.current?.querySelector<HTMLElement>('[role^=menuitem]')?.focus();
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!identity) {
    return (
      <>
        <Link to="/login" className={buttonClasses('ghost')}>
          Log in
        </Link>
        {/* a wrapper hides it: the button classes set their own display */}
        <span className="hidden sm:inline-flex">
          <Link to="/signup" className={buttonClasses('secondary')}>
            Sign up
          </Link>
        </span>
      </>
    );
  }
  const isGuest = identity.kind === 'guest';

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

  async function logOut() {
    setOpen(false);
    void navigate('/'); // leave any race before the identity changes
    try {
      await logout();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not log out');
    }
  }

  return (
    <>
      {isGuest && (
        <span className="hidden whitespace-nowrap sm:inline-flex">
          <Link to="/login" className={buttonClasses('ghost')}>
            Log in
          </Link>
        </span>
      )}
      <div ref={wrap} className="relative">
        <button
          ref={trigger}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex h-10 items-center gap-2 rounded-full border border-border px-2 text-sm font-medium hover:bg-surface-2 sm:pr-3"
        >
          <Sushi kind={identity.sushi} cosmetics={identity.cosmetics} size={24} decorative />
          {/* one line; shortened on tablets, where the navigation needs the room */}
          <span className="sr-only max-w-[12rem] sm:not-sr-only sm:truncate md:max-w-[3.5rem] lg:max-w-[12rem]">
            {identity.displayName}
          </span>
        </button>
        {open && (
          <div
            ref={menu}
            role="menu"
            className="absolute right-0 z-30 mt-2 w-56 rounded-md border border-border bg-surface p-1 shadow-raised"
          >
            {isGuest ? (
              <>
                <button
                  role="menuitem"
                  type="button"
                  className={ITEM}
                  onClick={() => {
                    setDraft(identity.sushi);
                    setOpen(false);
                    setPicking(true);
                  }}
                >
                  Choose sushi
                </button>
                <Link role="menuitem" to="/signup" className={ITEM} onClick={() => setOpen(false)}>
                  Sign up to save stats
                </Link>
                <Link
                  role="menuitem"
                  to="/login"
                  className={`${ITEM} sm:hidden`}
                  onClick={() => setOpen(false)}
                >
                  Log in
                </Link>
              </>
            ) : (
              <>
                <Link
                  role="menuitem"
                  to={`/u/${identity.displayName}`}
                  className={ITEM}
                  onClick={() => setOpen(false)}
                >
                  Profile
                </Link>
                <Link role="menuitem" to="/account" className={ITEM} onClick={() => setOpen(false)}>
                  Account
                </Link>
                {isAdmin && (
                  <Link role="menuitem" to="/admin" className={ITEM} onClick={() => setOpen(false)}>
                    Admin
                  </Link>
                )}
                {studio && (
                  <Link
                    role="menuitem"
                    to="/studio"
                    className={ITEM}
                    onClick={() => setOpen(false)}
                  >
                    Studio
                  </Link>
                )}
                <button
                  role="menuitem"
                  type="button"
                  className={ITEM}
                  onClick={() => void logOut()}
                >
                  Log out
                </button>
              </>
            )}
            <Link role="menuitem" to="/wardrobe" className={ITEM} onClick={() => setOpen(false)}>
              Wardrobe
            </Link>
            <Link
              role="menuitem"
              to="/achievements"
              className={ITEM}
              onClick={() => setOpen(false)}
            >
              Achievements
            </Link>
            <Link
              role="menuitem"
              to="/themes/studio"
              className={ITEM}
              onClick={() => setOpen(false)}
            >
              Theme studio
            </Link>
            <button
              role="menuitemcheckbox"
              aria-checked={reduceMotion}
              type="button"
              className={`${ITEM} flex items-center justify-between border-t border-border`}
              onClick={() => setReduceMotion(!reduceMotion)}
            >
              Reduce motion
              <span aria-hidden="true">{reduceMotion ? '✓' : ''}</span>
            </button>
          </div>
        )}
        <Dialog open={picking} onClose={() => setPicking(false)} title="Choose your sushi">
          <SushiPicker value={draft} onChange={setDraft} />
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPicking(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              Save
            </Button>
          </div>
        </Dialog>
      </div>
    </>
  );
}
