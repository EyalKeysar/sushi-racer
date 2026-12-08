import { useState } from 'react';
import { Link } from 'react-router';
import { ChangePasswordForm } from '../components/auth/ChangePasswordForm';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import { useIdentity } from '../context/IdentityContext';
import { apiPost } from '../lib/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** R11 – /account: your password and your other devices. */
export function AccountPage() {
  useDocumentTitle('Account');
  const { identity } = useIdentity();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function signOutOthers() {
    setBusy(true);
    try {
      const { signedOut } = await apiPost<{ signedOut: number }>('/api/me/signout-others');
      toast.show(
        signedOut === 0
          ? 'You were not signed in anywhere else.'
          : `Signed out ${signedOut} other device${signedOut === 1 ? '' : 's'}.`,
      );
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not sign out other devices');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Account
      </h1>
      {identity?.kind !== 'user' ? (
        <Card className="flex flex-col items-start gap-3">
          <p className="text-muted">Guests have no password. Sign up to keep your stats.</p>
          <Link to="/signup" className={buttonClasses('primary')}>
            Sign up
          </Link>
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-4">
            <h2 className="font-display text-xl font-semibold">Change password</h2>
            <ChangePasswordForm />
          </Card>
          <Card className="flex flex-col items-start gap-3">
            <h2 className="font-display text-xl font-semibold">Other devices</h2>
            <p className="text-muted">
              Signed in on a computer you no longer use? Sign it out. This device stays signed in.
            </p>
            <Button variant="secondary" onClick={() => void signOutOthers()} loading={busy}>
              Sign out other devices
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}
