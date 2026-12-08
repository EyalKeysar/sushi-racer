import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Identity } from '@sushi/shared';
import { AccountPage } from './AccountPage';
import { mockFetch, renderRoutes } from '../test/utils';

const USER: Identity = { kind: 'user', id: 'u1', displayName: 'sushi_fan', sushi: 'tamago' };
const routes = [{ path: '/account', element: <AccountPage /> }];

afterEach(() => vi.unstubAllGlobals());

describe('AccountPage', () => {
  it('checks the form before sending', async () => {
    const fetch = vi.fn(mockFetch({}));
    vi.stubGlobal('fetch', fetch);
    renderRoutes(routes, '/account', { identity: USER });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('New password'), 'short');
    await user.type(screen.getByLabelText('Repeat new password'), 'shorter');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(screen.getByText('Enter your current password')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('The passwords do not match')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('changes the password and says what happened', async () => {
    let sent: unknown;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        mockFetch({
          'POST /api/me/password': (body: unknown) => {
            sent = body;
            return { signedOut: 2 };
          },
        }),
      ),
    );
    renderRoutes(routes, '/account', { identity: USER });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Current password'), 'old-password');
    await user.type(screen.getByLabelText('New password'), 'new-password');
    await user.type(screen.getByLabelText('Repeat new password'), 'new-password');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(
      await screen.findByText('Password changed. 2 other devices were signed out.'),
    ).toBeInTheDocument();
    expect(sent).toEqual({ current: 'old-password', next: 'new-password' });
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });

  it('shows the server’s field error', async () => {
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: 'BAD_CREDENTIALS',
              message: 'Your current password is wrong',
              fields: { current: 'Your current password is wrong' },
            },
          }),
          { status: 401 },
        ),
    );
    renderRoutes(routes, '/account', { identity: USER });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Current password'), 'wrong-one');
    await user.type(screen.getByLabelText('New password'), 'new-password');
    await user.type(screen.getByLabelText('Repeat new password'), 'new-password');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Current password')).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(screen.getByText('Your current password is wrong')).toBeInTheDocument();
  });

  it('tells a guest to sign up instead', () => {
    renderRoutes(routes, '/account');
    expect(screen.getByText(/Guests have no password/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Current password')).toBeNull();
  });
});
