import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fingerOf, fingersFor, fingerStats } from '@sushi/shared';
import { keyFor, newRecording } from '../../lib/typingAnalysis';
import { PracticePage } from '../../routes/PracticePage';
import { mockFetch, renderRoutes } from '../../test/utils';
import { KeyReport } from '../race/KeyReport';

const active = () =>
  [...document.querySelectorAll('[data-testid^="finger-"][data-active]')].map((e) =>
    e.getAttribute('data-testid')!.slice('finger-'.length),
  );

describe('finger mapping', () => {
  it('covers every printable ASCII character, space and newline', () => {
    for (let code = 32; code <= 126; code++) {
      const char = String.fromCharCode(code);
      expect(fingerOf(keyFor(char)), char).not.toBeNull();
    }
    expect(fingerOf(keyFor(' '))).toBe('RT');
    expect(fingerOf(keyFor('\n'))).toBe('RP');
    expect(fingerOf('é')).toBeNull();
  });

  it('follows the touch typing table', () => {
    expect([...'qazrfvyhnik,ol.p;/'].map((c) => fingerOf(c))).toEqual(
      'LP LP LP LI LI LI RI RI RI RM RM RM RR RR RR RP RP RP'.split(' '),
    );
  });

  it('adds the opposite pinky for shifted characters', () => {
    expect(fingersFor('A', keyFor)).toEqual(['LP', 'RP']);
    expect(fingersFor('P', keyFor)).toEqual(['RP', 'LP']);
    expect(fingersFor('!', keyFor)).toEqual(['LP', 'RP']);
    expect(fingersFor('a', keyFor)).toEqual(['LP']);
    expect(fingersFor(' ', keyFor)).toEqual(['RT']);
    expect(fingersFor('é', keyFor)).toEqual([]);
  });

  it('sums the single keys of each finger', () => {
    const stat = (item: string, attempts: number, errors: number, totalMs: number) => ({
      item,
      attempts,
      errors,
      totalMs,
      samples: totalMs ? attempts : 0,
    });
    const stats = fingerStats(
      [stat('r', 10, 1, 1000), stat('f', 30, 3, 9000), stat('th', 99, 99, 9), stat('j', 4, 0, 0)],
      keyFor,
    );
    expect(stats.LI).toEqual({ attempts: 40, errorPct: 10, avgMs: 250 });
    expect(stats.RI).toEqual({ attempts: 4, errorPct: 0, avgMs: null });
    expect(stats.LP).toEqual({ attempts: 0, errorPct: 0, avgMs: null });
  });
});

describe('finger report', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
    document.documentElement.classList.remove('reduce-motion');
  });

  function report() {
    const rec = newRecording();
    rec.reachedAt.push(100, 300, 700);
    rec.attempts.set('A', { attempts: 2, errors: 1 });
    render(<KeyReport text="Ab " recording={rec} />);
  }

  it('switches to fingers and names each one', async () => {
    report();
    expect(screen.getByTestId('key-a')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Fingers' }));
    expect(screen.getAllByRole('img', { name: 'Left pinky: 50% errors' }).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByRole('img', { name: 'Left index: 0% errors, 200 ms' })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Assumes standard touch typing. The browser can't see which finger you used.",
      ),
    ).toBeInTheDocument();
  });

  it('replays at the typed pace', async () => {
    vi.useFakeTimers();
    report();
    act(() => screen.getByRole('tab', { name: 'Fingers' }).click());
    expect(screen.getByText('Character 1 of 3: A')).toBeInTheDocument();
    expect(active()).toEqual(['LP', 'RP']);
    act(() => screen.getByRole('button', { name: 'Play' }).click());
    act(() => void vi.advanceTimersByTime(199));
    expect(screen.getByText('Character 1 of 3: A')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByText('Character 2 of 3: b')).toBeInTheDocument();
    act(() => screen.getByRole('tab', { name: '2×' }).click());
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.getByText('Character 3 of 3: space')).toBeInTheDocument();
    expect(active()).toEqual(['RT']);
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('offers only step buttons with reduced motion', async () => {
    localStorage.setItem('sr.reduceMotion', '1');
    document.documentElement.classList.add('reduce-motion');
    report();
    await userEvent.click(screen.getByRole('tab', { name: 'Fingers' }));
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Character 2 of 3: b')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  });

  it('guides the next key in practice and remembers the choice', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/passages/random': {
          passage: {
            id: 'p',
            text: 'Ab',
            title: 'T',
            author: 'A',
            year: 1900,
            kind: 'prose',
            language: null,
          },
        },
        'POST /api/practice/results': {},
      }),
    );
    renderRoutes([{ path: '/', element: <PracticePage countdownMs={30} /> }], '/');
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    expect(screen.queryByRole('group', { name: 'Your hands' })).toBeNull();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Finger guide' }));
    expect(localStorage.getItem('sr.fingerGuide')).toBe('1');
    expect(active()).toEqual(['LP', 'RP']);
    expect(screen.getByText('Left pinky + Right pinky')).toBeInTheDocument();
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    await userEvent.type(input, 'A');
    expect(active()).toEqual(['LI']);
    vi.unstubAllGlobals();
  });
});
