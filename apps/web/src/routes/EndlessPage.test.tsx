import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeCommandLine,
  openCommandLine,
  resetCommandLineForTests,
} from '../commands/commandLineStore';
import { command, WithCommands } from '../test/commands';
import { mockFetch, renderRoutes } from '../test/utils';
import { EndlessPage } from './EndlessPage';

const CHUNK = `${'ab '.repeat(80)}`;

describe('EndlessPage', () => {
  const posts: unknown[] = [];
  let chunks: string[] = [];

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    });
    posts.length = 0;
    chunks = [];
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/games/ENDLESS/board': { rows: [], you: null },
        'GET /api/text/chunk': () => {
          chunks.push(CHUNK);
          return { chunk: CHUNK };
        },
        'POST /api/games/results': (body: unknown) => {
          posts.push(body);
          return { id: 'g', unlocked: [] };
        },
      }),
    );
  });
  afterEach(() => {
    cleanup();
    resetCommandLineForTests();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const input = () => screen.getByRole('textbox', { name: 'Type the passage here' });
  const typeText = (text: string) =>
    act(() => {
      const event = { inputType: 'insertText', data: text, cancelable: true, bubbles: true };
      input().dispatchEvent(new InputEvent('beforeinput', event));
    });
  const setHidden = (hidden: boolean) =>
    act(() => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(hidden ? 'hidden' : 'visible');
      document.dispatchEvent(new Event('visibilitychange'));
    });

  async function start() {
    renderRoutes([{ path: '/endless', element: <EndlessPage countdownMs={1000} /> }], '/endless');
    await wait(0);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await wait(0);
  }

  it('counts down, runs until caught and posts one result', async () => {
    await start();
    expect(screen.getByRole('status')).toHaveTextContent('Race starts in 1');
    expect(input()).toHaveAttribute('readonly');
    await wait(1000);
    expect(input()).not.toHaveAttribute('readonly');
    expect(screen.getByText(/Chef speed 15 WPM/)).toBeInTheDocument();
    typeText('ab ab ');
    await wait(40_000);

    expect(screen.getByRole('heading', { name: 'The chef caught you!' })).toHaveFocus();
    expect(posts).toHaveLength(1);
    const result = posts[0] as { score: number; durationMs: number; meta: { chars: number } };
    expect(result).toMatchObject({ game: 'ENDLESS', meta: { chars: 6 } });
    expect(result.score).toBe(Math.floor(result.durationMs / 1000));
    expect(result.score).toBeGreaterThanOrEqual(23);
    expect(result.score).toBeLessThan(35);
    expect(localStorage.getItem('sr.endlessBest')).toBe(String(result.score));
    await wait(5000);
    expect(posts).toHaveLength(1);

    // Enter starts another run, which posts its own result
    fireEvent.keyDown(document.body, { key: 'Enter' });
    await wait(0);
    expect(screen.getByRole('status')).toHaveTextContent('Race starts in 1');
    await wait(1000);
    expect(input()).not.toHaveAttribute('readonly');
    await wait(40_000);
    expect(posts).toHaveLength(2);
  });

  it('asks for more text before it runs out', async () => {
    await start();
    expect(chunks).toHaveLength(1);
    await wait(1000);
    typeText('ab '.repeat(20)); // 180 characters left
    await wait(0);
    expect(chunks).toHaveLength(2);
    expect(screen.getByLabelText('Passage to type').textContent).toHaveLength(CHUNK.length * 2);
  });

  it('pauses while the tab is hidden and counts down again on return', async () => {
    await start();
    await wait(1000);
    await wait(5000);
    setHidden(true);
    expect(screen.getByRole('status')).toHaveTextContent('Paused');
    await wait(60_000);
    expect(screen.getByLabelText('Elapsed time')).toHaveTextContent('0:05');
    expect(input()).toHaveAttribute('readonly');

    setHidden(false);
    expect(screen.getByRole('status')).toHaveTextContent('Race starts in');
    await wait(1000);
    await wait(2000);
    expect(screen.getByLabelText('Elapsed time')).toHaveTextContent('0:07');
    expect(posts).toHaveLength(0);
  });

  it('starts and quits from the command line', async () => {
    renderRoutes(
      [
        {
          path: '/endless',
          element: (
            <WithCommands>
              <EndlessPage countdownMs={1000} />
            </WithCommands>
          ),
        },
        { path: '/play', element: <p>Play</p> },
      ],
      '/endless',
    );
    await wait(0);
    await command('start');
    await wait(0);
    expect(screen.getByRole('status')).toHaveTextContent('Race starts in');
    await wait(1000);
    typeText('ab ');
    expect(input()).not.toHaveAttribute('readonly');
    await command('quit');
    expect(screen.getByText('Play')).toBeInTheDocument();
  });

  it('pauses while the command line is open, the same way', async () => {
    await start();
    await wait(1000);
    await wait(5000);
    act(() => void openCommandLine());
    expect(screen.getByRole('status')).toHaveTextContent('Paused');
    await wait(60_000);
    expect(screen.getByLabelText('Elapsed time')).toHaveTextContent('0:05');

    act(() => closeCommandLine());
    expect(screen.getByRole('status')).toHaveTextContent('Race starts in');
    await wait(1000);
    await wait(2000);
    expect(screen.getByLabelText('Elapsed time')).toHaveTextContent('0:07');
  });

  it('shows a meter instead of the belt with reduced motion', async () => {
    // the in-app setting, which the preferences provider puts on <html>
    localStorage.setItem('sr.reduceMotion', '1');
    await start();
    expect(screen.getByLabelText('Lead over the chopsticks')).toHaveAttribute('value', '40');
    expect(screen.queryByTestId('endless-sushi')).toBeNull();
    document.documentElement.classList.remove('reduce-motion');
  });
});
