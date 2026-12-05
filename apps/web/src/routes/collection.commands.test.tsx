import { cleanup, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { NO_STATS, type Identity, type Loadout, type ProfileDTO } from '@sushi/shared';
import { resetCommandLineForTests } from '../commands/commandLineStore';
import { command, WithCommands } from '../test/commands';
import { mockFetch, renderRoutes } from '../test/utils';
import { AchievementsPage } from './AchievementsPage';
import { LeaderboardPage } from './LeaderboardPage';
import { ProfilePage } from './ProfilePage';
import { WardrobePage } from './WardrobePage';

const USER: Identity = { kind: 'user', id: 'u1', displayName: 'maki', sushi: 'tamago' };
const NEWS = {
  earned: [{ id: 'quick-roll', createdAt: '2026-11-30T10:00:00.000Z' }],
  stats: { ...NO_STATS, bestWpm: 64.4, finishedRaces: 12 },
};

afterEach(() => {
  cleanup();
  resetCommandLineForTests();
  vi.unstubAllGlobals();
});

const page = (path: string, element: ReactNode, identity?: Identity) =>
  renderRoutes([{ path, element: <WithCommands>{element}</WithCommands> }], path, { identity });

it('chooses the leaderboard from the command line', async () => {
  vi.stubGlobal('fetch', mockFetch({ '/api/leaderboard': { rows: [], you: null } }));
  const { router } = page('/leaderboard', <LeaderboardPage />);
  await command('board avg');
  await command('period week');
  await command('language py');
  expect(router.state.location.search).toBe('?board=avg&period=week&language=python');
  await command('language all');
  expect(router.state.location.search).toBe('?board=avg&period=week');
  expect(await command('period month')).toMatch(/"month" is not a period/);
});

it('brings parts of a profile into view', async () => {
  const profile: ProfileDTO = {
    username: 'sakura_kid',
    sushi: 'tamago',
    joinedAt: '2026-11-01T10:00:00.000Z',
    races: 0,
    wins: 0,
    practiceRaces: 0,
    avgWpmAll: null,
    avgWpmLast10: null,
    bestWpm: null,
    avgAccuracy: null,
    chart: [],
    recent: [],
  };
  vi.stubGlobal('fetch', mockFetch({ 'GET /api/users/sakura_kid': { profile } }));
  renderRoutes(
    [
      {
        path: '/u/:username',
        element: (
          <WithCommands>
            <ProfilePage />
          </WithCommands>
        ),
      },
    ],
    '/u/sakura_kid',
  );
  await screen.findByText('WPM history (last 50)');
  await command('speed');
  expect(document.activeElement).toHaveTextContent('WPM history');
  await command('races');
  expect(document.activeElement).toHaveTextContent('Recent races');
});

it('wears and takes off items, and refuses locked ones', async () => {
  const posts: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    mockFetch({
      'GET /api/achievements': NEWS,
      'POST /api/me/loadout': (body: unknown) => {
        posts.push(body);
        return { identity: { ...USER, cosmetics: (body as { loadout: Loadout }).loadout } };
      },
    }),
  );
  page('/wardrobe', <WardrobePage />, USER);
  await screen.findByRole('group', { name: 'Sushi' });
  await command('wear dragon-roll');
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Dragon roll' })).toBeChecked());
  expect(posts).toEqual([{ loadout: { skin: 'dragon-roll' } }]);
  expect(await command('wear rainbow-nigiri')).toMatch(/locked\. Earn “Blur” first/);
  await command('remove skin');
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[1]).toEqual({ loadout: {} });
});

it('tells a guest to log in before wearing anything', async () => {
  vi.stubGlobal('fetch', mockFetch({ 'GET /api/achievements': { earned: [], stats: NO_STATS } }));
  page('/wardrobe', <WardrobePage />);
  await screen.findByRole('group', { name: 'Belt' });
  expect(await command('wear red')).toBe('Log in to wear items.');
});

it('finds an achievement and says how far you are', async () => {
  vi.stubGlobal('fetch', mockFetch({ 'GET /api/achievements': NEWS }));
  page('/achievements', <AchievementsPage />, USER);
  await screen.findByText('1 of 22 earned');
  await command('show regular');
  expect(document.activeElement).toHaveTextContent('Regular Customer');
  expect(await screen.findByText('Regular Customer: Finish 25 races. 12/25 so far.')).toBeVisible();
});
