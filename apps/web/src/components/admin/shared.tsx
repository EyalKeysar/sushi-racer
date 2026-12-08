import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import { ADMIN_PAGE_SIZE } from '@sushi/shared';
import { apiPost } from '../../lib/api';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { TextField } from '../ui/TextField';
import { useToast } from '../ui/Toast';

export const TH = 'px-3 py-2 text-left font-medium';
export const TD = 'px-3 py-2 align-middle';
export const SELECT = 'h-10 rounded-md border border-border bg-surface px-2 text-sm';

/** Posts an admin change. Failures are shown as a toast; resolves to the reply, or null. */
export function useAdminPost() {
  const toast = useToast();
  return useCallback(
    async <T,>(path: string, body: unknown = {}): Promise<T | null> => {
      try {
        return await apiPost<T>(`/api/admin${path}`, body);
      } catch (e) {
        toast.show(e instanceof Error ? e.message : 'That did not work');
        return null;
      }
    },
    [toast],
  );
}

export interface ConfirmDialogProps {
  title: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: (typed: string) => void | Promise<unknown>;
  children?: ReactNode;
  /** a text field the admin must fill in */
  field?: { label: string; type?: string; mustEqual?: string; autoComplete?: string };
  danger?: boolean;
}

/** "Are you sure?" – mounted only while it is open. */
export function ConfirmDialog({
  title,
  confirmLabel,
  onCancel,
  onConfirm,
  children,
  field,
  danger = true,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = !field || (field.mustEqual ? typed === field.mustEqual : typed.length > 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    await onConfirm(typed);
    setBusy(false);
  }

  return (
    <Dialog open onClose={onCancel} title={title}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {children}
        {field && (
          <TextField
            label={field.label}
            type={field.type ?? 'text'}
            autoComplete={field.autoComplete ?? 'off'}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={danger ? 'danger' : 'primary'}
            disabled={!ready}
            loading={busy}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function Pager({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  return (
    <div className="flex items-center justify-end gap-3 text-sm">
      <span className="text-muted tabular-nums">
        Page {page} of {pages} · {total} in total
      </span>
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </div>
  );
}
