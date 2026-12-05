import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SignupPage } from './SignupPage';
import { LoginPage } from './LoginPage';
import { mockFetch, renderRoutes } from '../test/utils';
import { nextPath } from '../lib/nextPath';

const USER = { kind: 'user', id: 'u1', displayName: 'sakura_kid', sushi: 'salmon-nigiri' };

const routes = [
  { path: '/', element: <p>home page</p> },
  { path: '/practice', element: <p>practice page</p> },
  { path: '/signup', element: <SignupPage /> },
  { path: '/login', element: <LoginPage /> },
];

async function fill(username: string, password: string, confirm: string) {
  await userEvent.type(screen.getByLabelText('Username'), username);
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.type(screen.getByLabelText('Confirm password'), confirm);
}

describe('signup and login', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fills in the name the command line gave, and nothing else', () => {
    vi.stubGlobal('fetch', vi.fn());
    renderRoutes(routes, '/signup?username=sushi_fan');
    expect(screen.getByLabelText('Username')).toHaveValue('sushi_fan');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('fills in the name on the log-in page too', () => {
    vi.stubGlobal('fetch', vi.fn());
    renderRoutes(routes, '/login?username=sushi_fan');
    expect(screen.getByLabelText('Username')).toHaveValue('sushi_fan');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('shows client-side validation messages and sends nothing', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    renderRoutes(routes, '/signup');
    await fill('a b', 'short', 'other');
    await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(screen.getByText('Username must be 3–20 letters, numbers or _')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(screen.getByText("Passwords don't match")).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(
      screen.getByText('Guest results will be moved to your new account.'),
    ).toBeInTheDocument();
  });

  it('shows "Username taken" from a 409', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json(
        { error: { code: 'USERNAME_TAKEN', message: 'Username taken' } },
        { status: 409 },
      ),
    );
    renderRoutes(routes, '/signup');
    await fill('sakura_kid', 'test-password-1', 'test-password-1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Username taken');
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeEnabled();
  });

  it('signs up with the chosen sushi and navigates home', async () => {
    const signup = vi.fn(() => ({ identity: USER, claimedResults: 0 }));
    vi.stubGlobal('fetch', mockFetch({ 'POST /api/auth/signup': signup }));
    const { router } = renderRoutes(routes, '/signup');
    await fill('sakura_kid', 'test-password-1', 'test-password-1');
    await userEvent.click(screen.getByRole('radio', { name: 'Tamago' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(signup).toHaveBeenCalledWith({
      username: 'sakura_kid',
      password: 'test-password-1',
      sushi: 'tamago',
    });
  });

  it('logs in and honours ?next=', async () => {
    vi.stubGlobal('fetch', mockFetch({ 'POST /api/auth/login': { identity: USER } }));
    const { router } = renderRoutes(routes, '/login?next=/practice');
    await userEvent.type(screen.getByLabelText('Username'), 'sakura_kid');
    await userEvent.type(screen.getByLabelText('Password'), 'test-password-1');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/practice'));
  });

  it('only follows same-site next paths', () => {
    expect(nextPath(new URLSearchParams('next=/u/me'))).toBe('/u/me');
    expect(nextPath(new URLSearchParams('next=//evil.example'))).toBe('/');
    expect(nextPath(new URLSearchParams('next=https://evil.example'))).toBe('/');
    expect(nextPath(new URLSearchParams(''))).toBe('/');
  });
});
