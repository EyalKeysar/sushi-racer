import { useState, type FormEvent } from 'react';
import type { AdminUserRow, AdminUsersDTO } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { formatMonth } from '../../lib/format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { TextField } from '../ui/TextField';
import { useToast } from '../ui/Toast';
import { ConfirmDialog, Pager, TD, TH, useAdminPost } from './shared';
import { LoadState } from '../ui/LoadState';

type Action = 'password' | 'signout' | 'rename' | 'delete';

interface Pending {
  action: Action;
  user: AdminUserRow;
}

const DIALOGS: Record<Action, { title: (name: string) => string; confirm: string }> = {
  password: { title: (n) => `Reset password for ${n}`, confirm: 'Set password' },
  signout: { title: (n) => `Sign ${n} out?`, confirm: 'Sign out' },
  rename: { title: (n) => `Rename ${n}`, confirm: 'Rename' },
  delete: { title: (n) => `Delete ${n}?`, confirm: 'Delete account' },
};

const DONE: Record<Action, string> = {
  password: 'Password changed',
  signout: 'Signed out',
  rename: 'Renamed',
  delete: 'Account deleted',
};

function PlayerDialog({
  pending,
  onClose,
  onDone,
}: {
  pending: Pending;
  onClose: () => void;
  onDone: () => void;
}) {
  const { action, user } = pending;
  const post = useAdminPost();
  const toast = useToast();

  async function confirm(typed: string) {
    const body = {
      password: { password: typed },
      signout: {},
      rename: { username: typed },
      delete: { confirmUsername: typed },
    }[action];
    // a refusal leaves the dialog open, so the input can be corrected
    if (!(await post(`/users/${encodeURIComponent(user.id)}/${action}`, body))) return;
    toast.show(DONE[action]);
    onDone();
  }

  const field = {
    password: { label: 'New password', type: 'password', autoComplete: 'new-password' },
    signout: undefined,
    rename: { label: 'New username' },
    delete: { label: `Type ${user.username} to confirm`, mustEqual: user.username },
  }[action];

  return (
    <ConfirmDialog
      title={DIALOGS[action].title(user.username)}
      confirmLabel={DIALOGS[action].confirm}
      danger={action === 'delete' || action === 'signout'}
      field={field}
      onCancel={onClose}
      onConfirm={confirm}
    >
      {action === 'delete' && (
        <p className="text-muted">
          The account is removed for good. Its results stay, under the same name.
        </p>
      )}
      {(action === 'signout' || action === 'password') && (
        <p className="text-muted">They are signed out everywhere.</p>
      )}
    </ConfirmDialog>
  );
}

/** `resetFor`: an account whose password form opens at once (from the command line) */
export function PlayersTab({ resetFor = null }: { resetFor?: AdminUserRow | null }) {
  const [draft, setDraft] = useState(resetFor?.username ?? '');
  const [query, setQuery] = useState({ q: resetFor?.username ?? '', page: 1 });
  const [pending, setPending] = useState<Pending | null>(
    resetFor ? { action: 'password', user: resetFor } : null,
  );
  const { data, error, reload } = useApi<AdminUsersDTO>(
    `/api/admin/users?page=${query.page}${query.q ? `&q=${encodeURIComponent(query.q)}` : ''}`,
  );

  function search(e: FormEvent) {
    e.preventDefault();
    setQuery({ q: draft.trim(), page: 1 });
  }

  const action = (a: Action, user: AdminUserRow, label: string) => (
    <Button
      variant="ghost"
      aria-label={`${label} ${user.username}`}
      onClick={() => setPending({ action: a, user })}
    >
      {label}
    </Button>
  );

  return (
    <Card className="flex flex-col gap-4">
      <form onSubmit={search} className="flex items-end gap-2">
        <TextField
          label="Search players"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      {error && <LoadState state="error" message={error.message} onRetry={reload} />}
      {!data && !error && <LoadState state="loading" />}
      {data && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Players</caption>
              <thead className="border-b border-border text-xs text-muted uppercase">
                <tr>
                  <th scope="col" className={TH}>
                    Player
                  </th>
                  <th scope="col" className={TH}>
                    Joined
                  </th>
                  <th scope="col" className={TH}>
                    Races
                  </th>
                  <th scope="col" className={TH}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id} className="border-b border-border last:border-0">
                    <td className={TD}>
                      {u.username}
                      {u.role === 'admin' && <span className="ml-2 text-muted">(admin)</span>}
                    </td>
                    <td className={TD}>{formatMonth(u.createdAt)}</td>
                    <td className={`${TD} tabular-nums`}>{u.races}</td>
                    <td className={`${TD} whitespace-nowrap`}>
                      {action('password', u, 'Reset password')}
                      {action('signout', u, 'Sign out')}
                      {action('rename', u, 'Rename')}
                      {action('delete', u, 'Delete')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.users.length === 0 && <p className="text-muted">No players found.</p>}
          <Pager
            page={query.page}
            total={data.total}
            onPage={(page) => setQuery((q) => ({ ...q, page }))}
          />
        </>
      )}
      {pending && (
        <PlayerDialog
          key={`${pending.action}-${pending.user.id}`}
          pending={pending}
          onClose={() => setPending(null)}
          onDone={() => {
            setPending(null);
            reload();
          }}
        />
      )}
    </Card>
  );
}
