import { command, WithCommands } from '../test/commands';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IdentityProvider } from '../context/IdentityContext';
import { PrefsProvider } from '../context/PrefsContext';
import { ToastProvider } from '../components/ui/Toast';
import { mockFetch, renderRoutes } from '../test/utils';
import { SenseiPage } from './SenseiPage';

const stat = (item: string, attempts: number, errors = 0, ms = 200) => ({
  item,
  attempts,
  errors,
  totalMs: attempts * ms,
  samples: attempts,
});
const HISTORY = [...[...'abcdefghij'].map((k) => stat(k, 50)), stat('q', 40, 12)];

describe('SenseiPage', () => {
  const posts: unknown[] = [];
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    });
    posts.length = 0;
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/games/SENSEI/mine': () => ({ count: posts.length + 2, best: 40 }),
        'POST /api/games/results': (body: unknown) => {
          posts.push(body);
          return { id: 'g', unlocked: [] };
        },
      }),
    );
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const click = async (name: string) => {
    fireEvent.click(screen.getByRole('button', { name }));
    await wait(0);
  };
  const type = (text: string) =>
    act(() => {
      const input = screen.getByRole('textbox', { name: 'Type the passage here' });
      const event = { inputType: 'insertText', data: text, cancelable: true, bubbles: true };
      input.dispatchEvent(new InputEvent('beforeinput', event));
    });
  const passage = () => screen.getByLabelText('Passage to type').textContent!;

  async function open() {
    renderRoutes([{ path: '/sensei', element: <SenseiPage countdownMs={1000} /> }], '/sensei');
    await wait(0);
  }

  it('starts and stops the placement from the command line', async () => {
    renderRoutes(
      [
        {
          path: '/sensei',
          element: (
            <WithCommands>
              <SenseiPage countdownMs={1000} />
            </WithCommands>
          ),
        },
        { path: '/play', element: <p>Play</p> },
      ],
      '/sensei',
    );
    await wait(0);
    await command('start');
    expect(screen.getByLabelText('Time left')).toHaveTextContent('2:00');
    await wait(1000);
    type('a');
    await command('quit');
    await wait(0);
    expect(screen.getByRole('button', { name: 'Start the placement' })).toBeInTheDocument();
    await command('quit');
    expect(screen.getByText('Play')).toBeInTheDocument();
  });

  it('starts a new player with a two-minute placement, then reports', async () => {
    await open();
    expect(screen.getByText('2 lessons completed')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Sensei, calm' })).toBeInTheDocument();
    await click('Start the placement');
    expect(screen.getByLabelText('Time left')).toHaveTextContent('2:00');
    await wait(1000);
    const first = passage();
    type(first.slice(0, first.length - 100));
    await wait(0);
    expect(passage().length).toBeGreaterThan(first.length); // the text grows
    await wait(120_000);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Start a one-minute drill' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('sr.keyStats')!).length).toBeGreaterThan(5);
    expect(posts).toHaveLength(0); // a placement is not a lesson
  });

  it('reads an account’s history from the server, even on a fresh page load', async () => {
    const asked: string[] = [];
    const reply = mockFetch({
      'GET /api/me': {
        identity: { kind: 'user', id: 'u1', displayName: 'mika', sushi: 'tamago' },
      },
      'GET /api/keystats': { items: HISTORY },
      'GET /api/games/SENSEI/mine': { count: 0, best: null },
    });
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      asked.push(String(input));
      return reply(input, init);
    });
    // who you are is not known when the page first draws
    render(
      <PrefsProvider>
        <IdentityProvider autoConnect={false}>
          <ToastProvider>
            <SenseiPage />
          </ToastProvider>
        </IdentityProvider>
      </PrefsProvider>,
    );
    await wait(0);
    await wait(0);
    expect(asked).toContain('/api/keystats');
    expect(screen.getByRole('table', { name: 'Your weak spots' })).toBeInTheDocument();
  });

  it('reports weak spots and runs a drill that posts one result', async () => {
    localStorage.setItem('sr.keyStats', JSON.stringify(HISTORY));
    await open();
    const table = screen.getByRole('table', { name: 'Your weak spots' });
    const row = within(table).getByRole('row', { name: /^q/ });
    expect(row).toHaveTextContent('30.0%');
    expect(row).toHaveTextContent('1.0×');
    expect(row).toHaveTextContent('You miss "q" 30% of the time. Slow down just before it.');
    // by finger, from the same history
    expect(screen.getByRole('img', { name: 'Left pinky: 13% errors, 200 ms' })).toBeInTheDocument();

    await click('Start a one-minute drill');
    expect(screen.getByRole('heading', { name: 'Drill: q' })).toBeInTheDocument();
    await wait(1000);
    expect(passage()).toContain('q');
    type(passage().slice(0, 50));
    await wait(59_000);
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(posts).toHaveLength(0);
    await wait(2000);
    expect(screen.getByText('Drill complete: 10 WPM.')).toBeInTheDocument();
    expect(posts).toEqual([
      { game: 'SENSEI', score: 10, durationMs: 60_000, meta: { items: ['q'] } },
    ]);
    const compare = screen.getByRole('table', { name: 'This drill compared with before' });
    expect(within(compare).getByRole('row', { name: /^q/ })).toHaveTextContent('30.0%');
    expect(screen.getByText('3 lessons completed')).toBeInTheDocument();
    await wait(60_000);
    expect(posts).toHaveLength(1);
  });

  it('offers a drill over random keys when nothing stands out', async () => {
    localStorage.setItem('sr.keyStats', JSON.stringify(HISTORY.slice(0, 10)));
    await open();
    expect(screen.getByText('No clear weak spots. Impressive.')).toBeInTheDocument();
    await click('Start a one-minute drill');
    expect(screen.getByRole('heading', { name: /^Drill: \w, \w, \w$/ })).toBeInTheDocument();
    await click('Stop');
    expect(screen.getByText('No clear weak spots. Impressive.')).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });
});
