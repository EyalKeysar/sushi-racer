import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { LeaderboardRow } from '@sushi/shared';
import { mockFetch, renderRoutes } from '../test/utils';
import { LeaderboardPage } from './LeaderboardPage';

const row = (rank: number, username: string): LeaderboardRow => ({
  rank,
  username,
  sushi: 'tamago',
  wpm: 112.4,
  accuracy: 98.24,
  races: 31,
});

const routes = [{ path: '/leaderboard', element: <LeaderboardPage /> }];

describe('LeaderboardPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists rows with formatted numbers and keeps the selection in the URL', async () => {
    const seen: string[] = [];
    const fetchMock = mockFetch({
      '/api/leaderboard': { rows: [row(1, 'speedy_salmon'), row(4, 'maki')], you: null },
    });
    vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
      seen.push(input);
      return fetchMock(input, init);
    });
    const { router } = renderRoutes(routes, '/leaderboard');
    const link = await screen.findByRole('link', { name: 'speedy_salmon' });
    expect(link).toHaveAttribute('href', '/u/speedy_salmon');
    const first = within(link.closest('tr')!);
    expect(first.getByLabelText('Place 1')).toBeInTheDocument();
    expect(first.getByText('112')).toBeInTheDocument();
    expect(first.getByText('98.2%')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Average (last 10)' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Last 7 days' }));
    expect(router.state.location.search).toBe('?board=avg&period=week');
    expect(seen.at(-1)).toContain('board=avg&period=week');
  });

  it('pins your row when you are outside the list', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetch({ '/api/leaderboard': { rows: [row(1, 'a')], you: row(87, 'you_user') } }),
    );
    renderRoutes(routes, '/leaderboard');
    expect(await screen.findByTestId('own-row')).toHaveTextContent('87');
    expect(screen.getByTestId('own-row')).toHaveTextContent('you_user(you)');
  });

  it('switches to a code language board', async () => {
    const seen: string[] = [];
    const fetchMock = mockFetch({ '/api/leaderboard': { rows: [], you: null } });
    vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
      seen.push(input);
      return fetchMock(input, init);
    });
    const { router } = renderRoutes(routes, '/leaderboard');
    const select = screen.getByRole('combobox', { name: 'Language' });
    expect(select).toHaveValue('');
    await userEvent.selectOptions(select, 'JavaScript');
    expect(router.state.location.search).toBe('?board=best&period=all&language=javascript');
    await vi.waitFor(() => expect(seen.at(-1)).toContain('language=javascript'));
    await userEvent.selectOptions(select, 'Prose');
    expect(router.state.location.search).toBe('?board=best&period=all');
  });

  it('shows the empty tagline', async () => {
    vi.stubGlobal('fetch', mockFetch({ '/api/leaderboard': { rows: [], you: null } }));
    renderRoutes(routes, '/leaderboard?board=best&period=week');
    expect(
      await screen.findByText('The counter is empty. Be the first to get served!'),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Last 7 days' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
  it('shows the error with a retry that loads the board', async () => {
    let calls = 0;
    const ok = mockFetch({ '/api/leaderboard': { rows: [row(1, 'back_again')], you: null } });
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      calls += 1;
      if (calls === 1) throw new TypeError('offline');
      return ok(input, init);
    });
    renderRoutes(routes, '/leaderboard');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Kitchen is offline. Check your connection.');
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('back_again')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
