import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import {
  DEFAULT_SUSHI,
  isValidUsername,
  PASSWORD_MAX,
  PASSWORD_MIN,
  USERNAME_RE,
  type SushiKind,
} from '@sushi/shared';
import { AuthCard, FormError } from '../components/auth/AuthCard';
import { PasswordField } from '../components/auth/PasswordField';
import { SushiPicker } from '../components/sushi/SushiPicker';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { useIdentity } from '../context/IdentityContext';
import { nextPath } from '../lib/nextPath';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type Field = 'username' | 'password' | 'confirm';

export function signupErrors(
  username: string,
  password: string,
  confirm: string,
): Record<Field, string | null> {
  return {
    username: !USERNAME_RE.test(username)
      ? 'Username must be 3–20 letters, numbers or _'
      : !isValidUsername(username)
        ? "That username isn't available"
        : null,
    password:
      password.length < PASSWORD_MIN
        ? `Password must be at least ${PASSWORD_MIN} characters`
        : password.length > PASSWORD_MAX
          ? `Password must be at most ${PASSWORD_MAX} characters`
          : null,
    confirm: confirm === password ? null : "Passwords don't match",
  };
}

/** /signup (DESIGN §4.8, PRD US-05) */
export function SignupPage() {
  useDocumentTitle('Sign up');
  const { identity, signup } = useIdentity();
  const [search] = useSearchParams();
  // `signup <name>` on the command line fills it in
  const [values, setValues] = useState(() => ({
    username: search.get('username') ?? '',
    password: '',
    confirm: '',
  }));
  const [picked, setPicked] = useState<SushiKind | null>(null);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);

  if (identity?.kind === 'user') {
    return <Navigate to={submitted.current ? nextPath(search) : '/'} replace />;
  }

  const sushi = picked ?? identity?.sushi ?? DEFAULT_SUSHI;
  const errors = signupErrors(values.username, values.password, values.confirm);
  const field = (name: Field) => ({
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
    error: touched[name] ? errors[name] : null,
    disabled: busy,
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched({ username: true, password: true, confirm: true });
    if (errors.username || errors.password || errors.confirm) return;
    setBusy(true);
    setError(null);
    submitted.current = true;
    try {
      await signup({ username: values.username, password: values.password, sushi });
    } catch (err) {
      submitted.current = false;
      setError(err instanceof Error ? err.message : 'Could not sign up');
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Grab a seat at the counter">
      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
        <TextField
          label="Username"
          autoComplete="username"
          autoCapitalize="off"
          spellCheck={false}
          {...field('username')}
        />
        <PasswordField label="Password" autoComplete="new-password" {...field('password')} />
        <PasswordField label="Confirm password" autoComplete="new-password" {...field('confirm')} />
        <fieldset className="flex flex-col gap-2" disabled={busy}>
          <legend className="mb-1 text-sm font-medium">Pick your sushi:</legend>
          <SushiPicker value={sushi} onChange={setPicked} />
        </fieldset>
        <FormError message={error} />
        <Button type="submit" loading={busy} className="w-full">
          Sign up
        </Button>
      </form>
      <p className="text-center text-sm text-muted">
        Already have an account?{' '}
        <Link
          to={{ pathname: '/login', search: search.toString() }}
          className="text-link underline"
        >
          Log in
        </Link>
      </p>
      {identity?.kind === 'guest' && (
        <p className="text-center text-sm text-muted">
          Guest results will be moved to your new account.
        </p>
      )}
    </AuthCard>
  );
}
