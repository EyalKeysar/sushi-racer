import { act, cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Identity } from '@sushi/shared';
import { NoticeBanner } from '../components/layout/NoticeBanner';
import { setSocketForTests } from '../lib/socket';
import { createFakeSocket } from '../test/fakeSocket';
import { mockFetch, renderRoutes } from '../test/utils';
import { AdminPage } from './AdminPage';

const ADMIN: Identity = { kind: 'user', id: 'a1', displayName: 'boss', sushi: 'tamago' };

const LIVE = {
  notice: null,
  races: [
    {
      channelId: 'c1',
      mode: 'PRIVATE',
      roomCode: 'ABC234',
      status: 'WAITING',
      rules: { suddenDeath: true, fog: null, language: null },
      spectators: 1,
      racers: [
        {
          racerId: 'g:x',
          displayName: 'Guest Nori',
          isBot: false,
          status: 'WAITING',
          connected: true,
          progressPct: 0,
        },
      ],
    },
  ],
};

const USERS = {
  total: 1,
  users: [
    { id: 'u1', username: 'mika', role: 'player', createdAt: '2026-11-01T10:00:00Z', races: 4 },
  ],
};

describe('control room', () => {
  const posts: Array<[string, unknown]> = [];
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    posts.length = 0;
  });

  function open(isAdmin = true) {
    const record = (url: string) => (body: unknown) => {
      posts.push([url, body]);
      return { ok: true };
    };
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/admin/live': LIVE,
        'GET /api/admin/users': USERS,
        'POST /api/admin/races/c1/kick': record('kick'),
        'POST /api/admin/races/c1/end': record('end'),
        'POST /api/admin/users/u1/delete': record('delete'),
        'POST /api/admin/users/u1/signout': record('signout'),
      }),
    );
    renderRoutes([{ path: '/admin', element: <AdminPage /> }], '/admin', {
      identity: ADMIN,
      isAdmin,
    });
  }

  it('does not exist for anyone else', () => {
    open(false);
    expect(screen.queryByRole('heading', { name: 'Control room' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Live' })).toBeNull();
    expect(screen.getByRole('link', { name: /home/i })).toBeInTheDocument();
  });

  it('shows live races and asks before kicking', async () => {
    open();
    expect(await screen.findByRole('heading', { name: 'Room ABC234' })).toBeInTheDocument();
    expect(screen.getByText(/Rules: Sudden Death/)).toHaveTextContent('1 watching');
    expect(screen.getByRole('link', { name: 'Watch' })).toHaveAttribute(
      'href',
      '/r/ABC234?watch=1',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Kick Guest Nori' }));
    expect(posts).toHaveLength(0);
    const dialog = screen.getByRole('dialog', { name: 'Kick Guest Nori?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Kick' }));
    expect(posts).toEqual([['kick', { racerId: 'g:x' }]]);

    await userEvent.click(screen.getByRole('button', { name: 'End race' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }),
    );
    expect(posts).toHaveLength(1);
  });

  it('keeps delete disabled until the name matches', async () => {
    open();
    await userEvent.click(screen.getByRole('tab', { name: 'Players' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Delete mika' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete mika?' });
    const confirm = within(dialog).getByRole('button', { name: 'Delete account' });
    const field = within(dialog).getByLabelText('Type mika to confirm');
    expect(confirm).toBeDisabled();
    await userEvent.type(field, 'Mika');
    expect(confirm).toBeDisabled();
    await userEvent.clear(field);
    await userEvent.type(field, 'mika');
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(posts).toEqual([['delete', { confirmUsername: 'mika' }]]);
  });

  it('asks before signing someone out, and reports refusals', async () => {
    open();
    await userEvent.click(screen.getByRole('tab', { name: 'Players' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out mika' }));
    expect(posts).toHaveLength(0);
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }),
    );
    expect(posts).toEqual([['signout', {}]]);

    // an unmocked route answers 404, whose message becomes a toast
    await userEvent.click(screen.getByRole('button', { name: 'Rename mika' }));
    const dialog = screen.getByRole('dialog', { name: 'Rename mika' });
    await userEvent.type(within(dialog).getByLabelText('New username'), 'taken');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rename' }));
    expect(await screen.findByText('x')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Rename mika' })).toBeInTheDocument();
  });
});

describe('NoticeBanner', () => {
  let fake: ReturnType<typeof createFakeSocket>;
  beforeEach(() => {
    fake = createFakeSocket();
    setSocketForTests(fake.socket);
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    setSocketForTests(null);
  });

  const send = (message: string | null, ms = 60_000) =>
    act(() =>
      fake.serverEmit(
        'server:notice',
        message === null ? null : { message, expiresAt: Date.now() + ms },
      ),
    );

  it('shows a broadcast until it expires', () => {
    renderRoutes([{ path: '/', element: <NoticeBanner /> }], '/');
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
    send('Final in 5 minutes', 5000);
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('Final in 5 minutes');
    act(() => void vi.advanceTimersByTime(4999));
    expect(screen.getByText('Final in 5 minutes')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.queryByText('Final in 5 minutes')).toBeNull();
  });

  it('can be dismissed, replaced and cleared', () => {
    renderRoutes([{ path: '/', element: <NoticeBanner /> }], '/');
    send('One');
    act(() => screen.getByRole('button', { name: 'Dismiss' }).click());
    expect(screen.queryByText('One')).toBeNull();
    send('Two');
    expect(screen.getByText('Two')).toBeInTheDocument();
    send(null);
    expect(screen.queryByText('Two')).toBeNull();
  });
});
