import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { RaidPlayer, RaidSnapshot } from '@sushi/shared';
import { resetCommandLineForTests } from '../commands/commandLineStore';
import { setSocketForTests } from '../lib/socket';
import { command, WithCommands } from '../test/commands';
import { createFakeSocket } from '../test/fakeSocket';
import { mockFetch, renderRoutes } from '../test/utils';
import { RaidPage } from './RaidPage';

const ME = 'g:guest-1';
const FRIEND = 'g:friend';

const player = (playerId: string, over: Partial<RaidPlayer> = {}): RaidPlayer => ({
  playerId,
  displayName: playerId === ME ? 'Me' : 'Friend',
  sushi: 'tamago',
  isHost: playerId === ME,
  connected: true,
  hearts: 3,
  downed: false,
  frozen: false,
  damage: 0,
  saves: 0,
  revives: 0,
  ...over,
});

const snapshot = (over: Partial<RaidSnapshot> = {}) =>
  ({
    raidId: 'r1',
    code: 'ABC234',
    status: 'LOBBY',
    hp: 800,
    maxHp: 800,
    phase: 1,
    players: [player(ME), player(FRIEND)],
    tasks: [],
    steamUntil: null,
    windingUp: false,
    endsAt: Date.now() + 300_000,
    seed: 9,
    you: ME,
    serverNow: Date.now(),
    ...over,
  }) as RaidSnapshot;

afterEach(() => {
  cleanup();
  setSocketForTests(null);
  resetCommandLineForTests();
  vi.unstubAllGlobals();
});

it('starts a raid, emotes, rescues a teammate and leaves, from the command line', async () => {
  vi.stubGlobal('fetch', mockFetch({ 'GET /api/settings': { emotesEnabled: true } }));
  const fake = createFakeSocket();
  fake.respond('raid:join', () => ({ ok: true, data: snapshot() }));
  fake.respond('race:emote', () => ({ ok: true, data: null }));
  setSocketForTests(fake.socket);
  renderRoutes(
    [
      {
        path: '/raid/:code',
        element: (
          <WithCommands>
            <RaidPage />
          </WithCommands>
        ),
      },
      { path: '/play', element: <p>Play</p> },
    ],
    '/raid/abc234',
  );
  await screen.findByRole('list', { name: 'Team' });
  const sent = (event: string) =>
    fake.emitted.filter((e) => e.event === event).map((e) => e.payload);
  const push = (next: Partial<RaidSnapshot>) =>
    act(() => fake.serverEmit('raid:state', snapshot(next)));

  await command('start');
  expect(sent('raid:start')).toHaveLength(1);
  push({
    status: 'FIGHT',
    players: [player(ME), player(FRIEND, { frozen: true })],
    tasks: [
      { id: 't7', kind: 'RESCUE', assignee: null, target: FRIEND, word: 'noodle', endsAt: null },
    ],
  });
  await command('emote 1');
  expect(sent('race:emote')).toEqual([{ emoteId: 'hi' }]);
  await command('rescue 1');
  fireEvent.change(screen.getByRole('textbox', { name: 'Shield word' }), {
    target: { value: 'noodle' },
  });
  expect(sent('raid:task')).toEqual([{ raidId: 'r1', taskId: 't7' }]);

  await command('leave'); // asks first: the team fights on
  expect(screen.getByText('Play')).toBeInTheDocument();
});
