import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { command, WithCommands } from '../test/commands';
import { mockFetch, renderRoutes } from '../test/utils';
import { BossPage } from './BossPage';

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
  });
  vi.stubGlobal('fetch', mockFetch({ 'POST /api/games/results': { id: 'g', unlocked: [] } }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it('fights and leaves the boss from the command line', async () => {
  renderRoutes(
    [
      {
        path: '/boss',
        element: (
          <WithCommands>
            <BossPage countdownMs={1000} />
          </WithCommands>
        ),
      },
      { path: '/play', element: <p>Play</p> },
    ],
    '/boss',
  );
  await wait(0);
  await command('start');
  const input = screen.getByRole('textbox', { name: 'Type the passage here' });
  expect(input).toHaveAttribute('readonly');
  await wait(1000);
  expect(input).not.toHaveAttribute('readonly');
  // the fight paused while the command line was open
  await command('quit');
  expect(screen.getByText('Play')).toBeInTheDocument();
});
