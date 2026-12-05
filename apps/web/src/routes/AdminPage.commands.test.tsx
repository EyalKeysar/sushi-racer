import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Identity } from '@sushi/shared';
import { resetCommandLineForTests } from '../commands/commandLineStore';
import { command, WithCommands } from '../test/commands';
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
      status: 'RACING',
      rules: { suddenDeath: false, fog: null, language: null },
      spectators: 0,
      racers: [
        {
          racerId: 'g:x',
          displayName: 'Guest Nori',
          isBot: false,
          status: 'RACING',
          connected: true,
          progressPct: 40,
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

const posts: Array<[string, unknown]> = [];

afterEach(() => {
  cleanup();
  resetCommandLineForTests();
  vi.unstubAllGlobals();
  posts.length = 0;
});

function open(isAdmin: boolean) {
  const record = (url: string) => (body: unknown) => {
    posts.push([url, body]);
    return url === 'backup' ? { file: 'backups/sushi-1.db' } : { ok: true };
  };
  vi.stubGlobal(
    'fetch',
    mockFetch({
      'GET /api/admin/live': LIVE,
      'GET /api/admin/users': USERS,
      'GET /api/admin/server': { version: '1.0.0', uptimeSec: 60, dbBytes: 1000, audit: [] },
      'POST /api/admin/races/c1/kick': record('kick'),
      'POST /api/admin/races/c1/end': record('end'),
      'POST /api/admin/notice': record('notice'),
      'POST /api/admin/notice/clear': record('clear'),
      'POST /api/admin/users/u1/rename': record('rename'),
      'POST /api/admin/users/u1/signout': record('signout'),
      'POST /api/admin/users/u1/delete': record('delete'),
      'POST /api/admin/backup': record('backup'),
    }),
  );
  renderRoutes(
    [
      {
        path: '/admin',
        element: (
          <WithCommands>
            <AdminPage />
          </WithCommands>
        ),
      },
    ],
    '/admin',
    { identity: ADMIN, isAdmin },
  );
}

it('runs the control room from the command line, asking before anything destructive', async () => {
  open(true);
  await screen.findByText('Guest Nori');

  await command('kick "guest nori"');
  await command('end abc234');
  await command('notice "Back in five" 3');
  await command('notice clear');
  await command('player mika rename mikan');
  await command('player mika sign-out');
  await command('player mika delete');
  await command('backup');
  await waitFor(() => expect(posts).toHaveLength(8));
  expect(posts).toEqual([
    ['kick', { racerId: 'g:x' }],
    ['end', {}],
    ['notice', { message: 'Back in five', minutes: 3 }],
    ['clear', {}],
    ['rename', { username: 'mikan' }],
    ['signout', {}],
    ['delete', { confirmUsername: 'mika' }],
    ['backup', {}],
  ]);
  expect(await screen.findByText('Backup written to backups/sushi-1.db')).toBeInTheDocument();
  expect(await command('kick nobody')).toBe('Nobody called nobody is racing.');
  expect(await command('notice "x" 999')).toMatch(/^Minutes must be a whole number/);
});

it('opens the control room’s own form for a password reset', async () => {
  open(true);
  await command('player mika reset-password');
  const dialog = await screen.findByRole('dialog', { name: 'Reset password for mika' });
  expect(within(dialog).getByLabelText('New password')).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Players' })).toHaveAttribute('aria-selected', 'true');
});

it('switches tabs', async () => {
  open(true);
  await command('tab server');
  expect(screen.getByRole('tab', { name: 'Server' })).toHaveAttribute('aria-selected', 'true');
});

it('a player never sees admin commands', async () => {
  open(false);
  expect(await command('help')).not.toMatch(/kick|backup|notice|Admin/);
  expect(await command('kick "guest nori"')).toMatch(/^Unknown command "kick"/);
  expect(posts).toEqual([]);
});
