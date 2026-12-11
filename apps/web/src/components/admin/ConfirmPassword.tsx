import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, apiPost, setPasswordConfirmer } from '../../lib/api';
import { PasswordField } from '../auth/PasswordField';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

/**
 * While the control room is open: when a change needs the password again (the server answers
 * CONFIRM_PASSWORD after 15 minutes), asks for it, and the change is then sent once more.
 */
export function ConfirmPasswordHost() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** answers the request that is waiting for the password */
  const settle = useRef<((ok: boolean) => void) | null>(null);

  useEffect(() => {
    setPasswordConfirmer(
      () =>
        new Promise<boolean>((resolve) => {
          settle.current?.(false); // only one question at a time
          settle.current = resolve;
          setPassword('');
          setError(null);
          setOpen(true);
        }),
    );
    return () => {
      setPasswordConfirmer(null);
      settle.current?.(false);
    };
  }, []);

  function finish(ok: boolean) {
    setOpen(false);
    setPassword('');
    settle.current?.(ok);
    settle.current = null;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    try {
      await apiPost('/api/auth/confirm', { password });
      finish(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That did not work');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={() => finish(false)} title="Confirm it's you">
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <p className="text-muted">Type your password to make changes in the control room.</p>
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={password}
          error={error}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => finish(false)}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!password}>
            Confirm
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
