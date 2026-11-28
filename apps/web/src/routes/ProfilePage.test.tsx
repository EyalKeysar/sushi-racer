import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { ProfileDTO } from '@sushi/shared';
import { mockFetch, renderRoutes } from '../test/utils';
import { ProfilePage } from './ProfilePage';

const profile: ProfileDTO = {
  username: 'sakura_kid',
  sushi: 'tamago',
  joinedAt: '2026-11-01T10:00:00.000Z',
  races: 1,
  wins: 1,
  practiceRaces: 0,
  avgWpmAll: 61,
  avgWpmLast10: 61,
  bestWpm: 78.4,
  avgAccuracy: 96.8,
  chart: [{ wpm: 61, mode: 'PUBLIC', createdAt: '2026-11-27T14:02:00.000Z' }],
  recent: [
    {
      raceId: 'r1',
      createdAt: '2026-11-27T14:02:00.000Z',
      mode: 'PUBLIC',
      place: 2,
      racerCount: 5,
      wpm: 61,
      accuracy: 98,
      finished: true,
      passageTitle: 'Pride and Prejudice',
    },
  ],
};

const routes = [{ path: '/u/:username', element: <ProfilePage /> }];

describe('ProfilePage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the stats; no edit button on someone else’s profile', async () => {
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/users/sakura_kid': { profile } }));
    renderRoutes(routes, '/u/sakura_kid');
    expect(await screen.findByRole('heading', { name: 'sakura_kid' })).toBeInTheDocument();
    expect(screen.getByText('Joined Nov 2026 · 1 race · 1 win')).toBeInTheDocument();
    expect(screen.getByText('96.8%')).toBeInTheDocument();
    expect(screen.getByText('2/5')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit sushi' })).not.toBeInTheDocument();
  });

  it('names the missing racer on 404', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    renderRoutes(routes, '/u/ghost');
    expect(await screen.findByText('No racer named ghost.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back home' })).toBeInTheDocument();
  });
});
