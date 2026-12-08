import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { HomePage } from './HomePage';
import { setSocketForTests } from '../lib/socket';
import { createFakeSocket } from '../test/fakeSocket';
import { mockFetch, renderRoutes, renderWithProviders } from '../test/utils';

describe('HomePage', () => {
  afterEach(() => vi.unstubAllGlobals());

  function renderHome() {
    vi.stubGlobal(
      'fetch',
      mockFetch({ 'GET /api/stats/live': { racesRunning: 3, racersOnline: 11 } }),
    );
    renderWithProviders(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
  }

  it('shows the hero and live stats', async () => {
    renderHome();
    expect(screen.getByRole('heading', { name: 'Type fast. Eat first.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Race now' })).toHaveAttribute('href', '/race');
    expect(await screen.findByText('3 races running')).toBeInTheDocument();
    expect(screen.getByText('11 racers online')).toBeInTheDocument();
  });

  it('offers every other way to play, with a link to all of them', () => {
    renderHome();
    const section = screen.getByRole('region', { name: 'More ways to play' });
    expect(within(section).getByRole('link', { name: 'See all' })).toHaveAttribute('href', '/play');
    expect(within(section).getByRole('link', { name: /^Hungry Chef/ })).toHaveAttribute(
      'href',
      '/raid',
    );
    // the hero already has these
    expect(within(section).queryByRole('link', { name: /^Public race/ })).toBeNull();
    expect(within(section).queryByRole('link', { name: /^Practice/ })).toBeNull();
  });

  it('"Race friends" creates a room and opens it', async () => {
    const fake = createFakeSocket();
    fake.respond('room:create', () => ({ ok: true, data: { code: 'ABC234' } }));
    setSocketForTests(fake.socket);
    vi.stubGlobal(
      'fetch',
      mockFetch({ 'GET /api/stats/live': { racesRunning: 0, racersOnline: 0 } }),
    );
    const { router } = renderRoutes(
      [
        { path: '/', element: <HomePage /> },
        { path: '/r/:code', element: <p>room</p> },
      ],
      '/',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Race friends' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/r/ABC234'));
    setSocketForTests(null);
  });

  it('normalizes the room code and enables Join at 6 chars', async () => {
    renderHome();
    const input = screen.getByRole('textbox', { name: 'Room code' });
    const join = screen.getByRole('button', { name: 'Join' });
    await userEvent.type(input, 'ab-c1o2');
    expect(input).toHaveValue('ABC2');
    expect(join).toBeDisabled();
    await userEvent.type(input, '34');
    expect(input).toHaveValue('ABC234');
    expect(join).toBeEnabled();
  });
});
