import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import { setSocketForTests } from '../lib/socket';
import { createFakeSocket } from '../test/fakeSocket';
import { mockFetch, renderRoutes } from '../test/utils';
import { HomePage } from './HomePage';
import { PracticePage } from './PracticePage';
import { RacePage } from './RacePage';
import { RoomPage } from './RoomPage';

const routes = [
  { path: '/', element: <HomePage /> },
  { path: '/practice', element: <PracticePage /> },
  { path: '/race', element: <RacePage /> },
  { path: '/r/:code', element: <RoomPage /> },
];

const BANNER = 'Typing needs a physical keyboard. You can watch races from here.';

describe('on a phone', () => {
  let fake: ReturnType<typeof createFakeSocket>;
  beforeEach(() => {
    fake = createFakeSocket();
    setSocketForTests(fake.socket);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(pointer: coarse)',
      addEventListener() {},
      removeEventListener() {},
    }));
    vi.stubGlobal(
      'fetch',
      mockFetch({
        '/api/stats/live': { racesRunning: 0, racersOnline: 0 },
        '/api/passages/random': {
          passage: {
            id: 'p',
            text: 'ab cd',
            title: 'T',
            author: 'A',
            year: 1900,
            kind: 'prose',
            language: null,
          },
        },
      }),
    );
  });
  afterEach(async () => {
    cleanup();
    await new Promise((r) => setTimeout(r, 0));
    setSocketForTests(null);
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('offers to watch from the home page', () => {
    renderRoutes(routes, '/');
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Watch a live race' })).toBeInTheDocument();
  });

  it('shows the practice passage read-only', async () => {
    renderRoutes(routes, '/practice');
    expect(await screen.findByText('T — A (1900)')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back home' })).toBeInTheDocument();
  });

  it('spectates instead of matchmaking, and says when nothing is running', async () => {
    fake.respond('race:spectate', () => ({
      ok: false,
      error: { code: 'NO_RACES', message: 'No races running right now.' },
    }));
    renderRoutes(routes, '/race');
    expect(await screen.findByRole('button', { name: 'Check again' })).toBeInTheDocument();
    expect(screen.getByText('No races running right now.')).toBeInTheDocument();
    expect(fake.emitted.map((e) => e.event)).toEqual(['race:spectate']);
  });

  it('joins a room as a spectator', async () => {
    fake.respond('room:join', () => ({
      ok: false,
      error: { code: 'ROOM_NOT_FOUND', message: 'Room not found.' },
    }));
    renderRoutes(routes, '/r/ABC234');
    await screen.findByRole('link', { name: 'Back home' });
    expect(fake.emitted[0]?.payload).toEqual({ code: 'ABC234', spectator: true });
  });
});
