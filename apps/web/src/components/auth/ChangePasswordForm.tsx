import { useState, type FormEvent } from 'react';
import { PASSWORD_MIN } from '@sushi/shared';
import { ApiError, apiPost } from '../../lib/api';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { FormError } from './AuthCard';
import { PasswordField } from './PasswordField';

const EMPTY = { current: '', next: '', repeat: '' };
type Field = keyof typeof EMPTY;

/** R11 – current, new and repeated password. Other devices are signed out on success. */
export function ChangePasswordForm() {
  const toast = useToast();
  const [values, setValues] = useState(EMPTY);
  const [touched, setTouched] = useState(false);
  const [server, setServer] = useState<{
    fields: Partial<Record<Field, string>>;
    form: string | null;
  }>({ fields: {}, form: null });
  const [busy, setBusy] = useState(false);

  const errors: Record<Field, string | null> = {
    current: values.current ? null : 'Enter your current password',
    next:
      values.next.length >= PASSWORD_MIN
        ? null
        : `Password must be at least ${PASSWORD_MIN} characters`,
    repeat: values.repeat === values.next ? null : 'The passwords do not match',
  };
  const shown = (f: Field) => server.fields[f] ?? (touched ? errors[f] : null);
  const set = (f: Field) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [f]: e.target.value }));
    setServer((s) => ({ ...s, fields: { ...s.fields, [f]: undefined } }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (errors.current || errors.next || errors.repeat) return;
    setBusy(true);
    setServer({ fields: {}, form: null });
    try {
      const res = await apiPost<{ signedOut: number }>('/api/me/password', {
        current: values.current,
        next: values.next,
      });
      setValues(EMPTY);
      setTouched(false);
      toast.show(
        res.signedOut > 0
          ? `Password changed. ${res.signedOut} other device${res.signedOut === 1 ? ' was' : 's were'} signed out.`
          : 'Password changed.',
      );
    } catch (err) {
      const fields = err instanceof ApiError ? (err.fields ?? {}) : {};
      setServer({
        fields: fields as Partial<Record<Field, string>>,
        form: Object.keys(fields).length
          ? null
          : err instanceof Error
            ? err.message
            : 'Could not save',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
      <PasswordField
        label="Current password"
        value={values.current}
        onChange={set('current')}
        error={shown('current')}
        autoComplete="current-password"
        disabled={busy}
      />
      <PasswordField
        label="New password"
        value={values.next}
        onChange={set('next')}
        error={shown('next')}
        autoComplete="new-password"
        disabled={busy}
      />
      <PasswordField
        label="Repeat new password"
        value={values.repeat}
        onChange={set('repeat')}
        error={shown('repeat')}
        autoComplete="new-password"
        disabled={busy}
      />
      <FormError message={server.form} />
      <Button type="submit" loading={busy} className="self-start">
        Change password
      </Button>
    </form>
  );
}
