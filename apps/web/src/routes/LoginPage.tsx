import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { AuthCard, FormError } from '../components/auth/AuthCard';
import { PasswordField } from '../components/auth/PasswordField';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { useIdentity } from '../context/IdentityContext';
import { nextPath } from '../lib/nextPath';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** /login (DESIGN §4.8) */
export function LoginPage() {
  useDocumentTitle('Log in');
  const { identity, login } = useIdentity();
  const [search] = useSearchParams();
  // `login <name>` on the command line fills it in; the password is only ever typed here
  const [username, setUsername] = useState(() => search.get('username') ?? '');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ username: false, password: false });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);

  // already logged in → home; right after logging in → ?next=
  if (identity?.kind === 'user') {
    return <Navigate to={submitted.current ? nextPath(search) : '/'} replace />;
  }

  const errors = {
    username: username.trim() ? null : 'Enter your username',
    password: password ? null : 'Enter your password',
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched({ username: true, password: true });
    if (errors.username || errors.password) return;
    setBusy(true);
    setError(null);
    submitted.current = true;
    try {
      await login(username.trim(), password);
    } catch (err) {
      submitted.current = false;
      setError(err instanceof Error ? err.message : 'Could not log in');
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Welcome back">
      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
        <TextField
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, username: true }))}
          error={touched.username ? errors.username : null}
          autoComplete="username"
          autoCapitalize="off"
          spellCheck={false}
          disabled={busy}
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, password: true }))}
          error={touched.password ? errors.password : null}
          autoComplete="current-password"
          disabled={busy}
        />
        <FormError message={error} />
        <Button type="submit" loading={busy} className="w-full">
          Log in
        </Button>
      </form>
      <p className="text-center text-sm text-muted">
        No account?{' '}
        <Link
          to={{ pathname: '/signup', search: search.toString() }}
          className="text-link underline"
        >
          Sign up
        </Link>
      </p>
    </AuthCard>
  );
}
