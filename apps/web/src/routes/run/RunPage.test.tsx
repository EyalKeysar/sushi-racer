import { command, WithCommands } from '../../test/commands';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createRun,
  dailyRunSeed,
  localDay,
  parseRunState,
  reduceRun,
  type NodeKind,
  type RunState,
} from '@sushi/shared';
import { mockFetch, renderRoutes } from '../../test/utils';
import { RunPage } from './RunPage';

const TEXT = 'one two three four five six seven eight nine ten';

/** a saved run whose every node is of this kind */
function runOf(kind: NodeKind, over: Partial<RunState> = {}): RunState {
  const run = createRun(5, 40);
  const map = run.map.map((a) => a.map((f) => f.map(() => kind)));
  return { ...run, map, ...over };
}

describe('Sushi Run', () => {
  const posts: Array<Record<string, unknown>> = [];
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'Date',
        'performance',
      ],
    });
    posts.length = 0;
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/passages/random': {
          passage: {
            id: 'p',
            text: TEXT,
            title: 'T',
            author: 'A',
            year: 1900,
            kind: 'prose',
            language: null,
          },
        },
        'POST /api/games/results': (body: unknown) => {
          posts.push(body as Record<string, unknown>);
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
  const click = async (name: string | RegExp) => {
    fireEvent.click(screen.getByRole('button', { name }));
    await wait(0);
  };
  const stored = () => parseRunState(JSON.parse(localStorage.getItem('sr.run') ?? 'null'));
  const keep = (run: RunState) => localStorage.setItem('sr.run', JSON.stringify(run));
  const type = (text: string) =>
    act(() => {
      const input = screen.getByRole('textbox', { name: 'Type the passage here' });
      const event = { inputType: 'insertText', data: text, cancelable: true, bubbles: true };
      input.dispatchEvent(new InputEvent('beforeinput', event));
    });

  async function open() {
    const view = renderRoutes([{ path: '/run', element: <RunPage countdownMs={500} /> }], '/run');
    await wait(0);
    return view;
  }
  const nodes = () =>
    within(screen.getByRole('group', { name: /^Act \d map$/ })).getAllByRole('button');
  const openNodes = () => nodes().filter((n) => n.getAttribute('aria-disabled') === 'false');

  it('is played from the command line', async () => {
    keep(runOf('RACE', { freshness: 90 }));
    renderRoutes(
      [
        {
          path: '/run',
          element: (
            <WithCommands>
              <RunPage countdownMs={500} />
            </WithCommands>
          ),
        },
        { path: '/play', element: <p>Play</p> },
      ],
      '/run',
    );
    await wait(0);
    await command('start');
    await command('node 1');
    await wait(0);
    expect(stored()!.phase).toBe('ENCOUNTER');
    await wait(600);
    type(TEXT);
    await wait(50);
    expect(screen.getByRole('heading', { name: 'Race: won' })).toBeInTheDocument();
    await command('next');
    expect(stored()).toMatchObject({ floor: 2, phase: 'MAP' });
    await command('quit'); // saves and leaves the map
    expect(screen.getByRole('button', { name: 'Continue run' })).toBeInTheDocument();

    const before = stored()!.seed;
    await command('start new'); // after a y: the saved run is thrown away
    expect(stored()!.seed).not.toBe(before);
    await command('abandon');
    expect(screen.getByRole('heading', { name: 'The run is over.' })).toBeInTheDocument();
    await command('quit');
    await command('quit');
    expect(screen.getByText('Play')).toBeInTheDocument();
  });

  it('starts today’s run and lets you click only what you can reach', async () => {
    await open();
    expect(screen.queryByRole('button', { name: 'Continue run' })).toBeNull();
    await click('Today’s run'.replace('’', "'"));
    expect(stored()!.seed).toBe(dailyRunSeed(localDay(new Date())));
    const first = stored()!.map[0]![0]!.length;
    expect(openNodes()).toHaveLength(first);
    expect(openNodes()[0]).toHaveAccessibleName('Floor 1: Race');
    expect(openNodes()[0]).toHaveFocus();

    const closed = nodes().find((n) => n.getAttribute('aria-disabled') === 'true')!;
    fireEvent.click(closed);
    expect(stored()!.path).toEqual([]);
    fireEvent.keyDown(openNodes()[0]!, { key: 'ArrowUp' });
    expect(document.activeElement).toHaveAccessibleName(/^Floor 2: /);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(openNodes()[0]).toHaveFocus();
  });

  it('wins a race, updates the run and saves it', async () => {
    keep(runOf('RACE', { freshness: 90 }));
    await open();
    await click('Continue run');
    fireEvent.click(openNodes()[0]!);
    await wait(0);
    expect(stored()!.phase).toBe('ENCOUNTER');
    expect(screen.getByText('Beat the pacer, who types at 34 WPM.')).toBeInTheDocument();
    expect(screen.getByText('Pacer')).toBeInTheDocument();
    await wait(600);
    type(`#`);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Backspace' });
    await wait(1000);
    type(TEXT);
    await wait(50);
    expect(screen.getByRole('heading', { name: 'Race: won' })).toHaveFocus();
    expect(screen.getByText('Freshness -1 · Coins +20')).toBeInTheDocument();
    expect(stored()).toMatchObject({ freshness: 89, coins: 20, floor: 2, phase: 'MAP' });
    await click(/^Continue/);
    expect(screen.getByText('89/100')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('sr.keyStats')!).length).toBeGreaterThan(3);
  });

  it('is lost to the pacer if you are too slow', async () => {
    keep(runOf('RACE'));
    await open();
    await click('Continue run');
    fireEvent.click(openNodes()[0]!);
    await wait(600);
    // 48 characters at 34 WPM take about 17 seconds
    await wait(18_000);
    expect(screen.getByRole('heading', { name: 'Race: lost' })).toBeInTheDocument();
    expect(stored()!.freshness).toBe(75);
  });

  it('ends a sudden death at the first mistake, or the second with the chopsticks', async () => {
    keep(runOf('SUDDEN', { relics: ['golden-chopsticks'] }));
    await open();
    await click('Continue run');
    fireEvent.click(openNodes()[0]!);
    await wait(600);
    type('#');
    await wait(0);
    expect(screen.getByText('Forgiven. One more mistake ends it.')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Backspace' });
    await wait(0);
    type('#');
    await wait(0);
    expect(screen.getByRole('heading', { name: 'Sudden Death: lost' })).toBeInTheDocument();
  });

  it('counts an encounter you walked out of as lost, after a reload', async () => {
    keep(reduceRun(runOf('RACE'), { type: 'choose-node', node: 0 }));
    await open();
    expect(
      screen.getByText('You left in the middle of an encounter, so it counts as lost.'),
    ).toBeInTheDocument();
    expect(stored()).toMatchObject({ freshness: 75, floor: 2, phase: 'MAP' });
    expect(
      screen.getByText(/A run is waiting: act 1, floor 2, freshness 75\./),
    ).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it('resumes where you were, and asks before replacing a run', async () => {
    keep(runOf('TEA', { freshness: 40, floor: 6 }));
    await open();
    await click('New run');
    expect(screen.getByText('Your current run is thrown away.')).toBeInTheDocument();
    await click('Keep it');
    expect(stored()!.freshness).toBe(40);
    await click('Continue run');
    fireEvent.click(openNodes()[0]!);
    await wait(0);
    await click('Rest');
    expect(stored()).toMatchObject({ freshness: 70, floor: 7 });
  });

  it('shows the summary of a finished run and posts one result', async () => {
    keep(runOf('RACE', { freshness: 20 }));
    await open();
    await click('Continue run');
    fireEvent.click(openNodes()[0]!);
    await wait(600);
    await wait(18_000);
    await click(/^Continue/);
    expect(screen.getByRole('heading', { name: 'The run is over.' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Path taken' })).toHaveTextContent('1.1 Race');
    expect(screen.getByText('Seed 5')).toBeInTheDocument();
    expect(posts).toEqual([
      { game: 'RUN', score: 0, durationMs: 0, meta: { act: 1, floor: 1, seed: 5 } },
    ]);
    expect(localStorage.getItem('sr.run')).toBeNull();
    await click('Retry this seed');
    expect(stored()).toMatchObject({ seed: 5, freshness: 100, floor: 1 });
    expect(posts).toHaveLength(1);
  });

  it('buys in the shop and gives up', async () => {
    keep(runOf('SHOP', { coins: 100, freshness: 50 }));
    await open();
    await click('Continue run');
    fireEvent.click(openNodes()[0]!);
    await wait(0);
    await click(/^Eat: 30 freshness \(30 coins\)/);
    expect(stored()).toMatchObject({ freshness: 80, coins: 70 });
    await click('Leave the shop');
    await click('Give up');
    const dialog = screen.getByRole('dialog', { name: 'Give up this run?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give up' }));
    await wait(0);
    expect(screen.getByRole('heading', { name: 'The run is over.' })).toBeInTheDocument();
    expect(posts).toHaveLength(1);
  });
});
