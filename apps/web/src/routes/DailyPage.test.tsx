import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DailyStatusDTO } from '@sushi/shared';
import { DailyCard, timeUntil } from '../components/daily/DailyCard';
import { mockFetch, renderRoutes } from '../test/utils';
import { DailyPage } from './DailyPage';

const PASSAGE = {
  id: 'p1',
  text: 'ab cd',
  title: 'Test',
  author: 'Tester',
  year: 1900,
  kind: 'prose',
  language: null,
};
const BOARD = {
  date: '2026-11-29',
  rows: [{ rank: 1, username: 'mika', sushi: 'tamago', wpm: 80, accuracy: 99 }],
  you: null,
};
const RESULT = { wpm: 61, accuracy: 100, durationMs: 1000 };

const status = (over: Partial<DailyStatusDTO> = {}): DailyStatusDTO => ({
  date: '2026-11-29',
  status: 'none',
  result: null,
  streak: 0,
  resetsAt: Date.now() + 3 * 3_600_000,
  ...over,
});

describe('DailyPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  function open(first: DailyStatusDTO, finished: unknown[] = []) {
    let current = first;
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/daily': () => current,
        'GET /api/daily/board': BOARD,
        'POST /api/daily/start': { date: '2026-11-29', passage: PASSAGE },
        'POST /api/daily/finish': (body: unknown) => {
          finished.push(body);
          current = status({ status: 'finished', result: { ...RESULT, rank: 2 }, streak: 3 });
          return { result: RESULT, rank: 2, streak: 3, unlocked: [] };
        },
      }),
    );
    return renderRoutes([{ path: '/daily', element: <DailyPage countdownMs={30} /> }], '/daily');
  }

  it('plays the one try and shows rank, streak and the board', async () => {
    const finished: unknown[] = [];
    open(status(), finished);
    expect(await screen.findByText('You get one try. Leaving counts.')).toBeInTheDocument();
    expect(screen.queryByText('ab cd')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: "Start today's special" }));

    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    const warned = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(warned()).toBe(true);
    expect(screen.queryByRole('tab', { name: 'Today' })).toBeNull();
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    await userEvent.type(input, 'ab cd');

    expect(await screen.findByText('3-day streak')).toBeInTheDocument();
    expect(screen.getByText('#2')).toBeInTheDocument();
    expect(finished).toEqual([
      { durationMs: expect.any(Number), totalKeystrokes: 5, correctKeystrokes: 5 },
    ]);
    expect(warned()).toBe(false);
    expect(screen.getByRole('tab', { name: 'Yesterday' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'mika' })).toBeInTheDocument();
  });

  it('says the try is used up after an unfinished attempt', async () => {
    open(status({ status: 'started' }));
    expect(await screen.findByText("Today's try is used up (DNF).")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "Start today's special" })).toBeNull();
  });

  it('shows the finished result when you come back', async () => {
    open(status({ status: 'finished', result: { ...RESULT, rank: 4 }, streak: 1 }));
    expect(await screen.findByText('1-day streak')).toBeInTheDocument();
    expect(screen.getByText('#4')).toBeInTheDocument();
  });
});

describe('DailyCard', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [status(), 'Not played yet'],
    [status({ status: 'started' }), 'Try used up'],
    [status({ status: 'finished', result: { ...RESULT, rank: 3 } }), 'Rank #3 · 61 WPM'],
  ])('shows %s', async (data, text) => {
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/daily': data }));
    renderRoutes([{ path: '/', element: <DailyCard /> }], '/');
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByText(/^Next in [23]h \d+m$/)).toBeInTheDocument();
  });

  it('counts down in hours and minutes', () => {
    expect(timeUntil(3_600_000 * 5 + 60_000 * 12, 0)).toBe('Next in 5h 12m');
    expect(timeUntil(0, 1000)).toBe('Next in 0h 0m');
  });
});
