import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch, renderRoutes } from '../test/utils';
import { PracticePage } from './PracticePage';

const PASSAGE = {
  id: 'p1',
  text: 'ab cd',
  title: 'Test',
  author: 'Tester',
  year: 1900,
  kind: 'prose',
  language: null,
};

describe('Sudden Death practice', () => {
  const games: unknown[] = [];
  const saves: unknown[] = [];

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    games.length = 0;
    saves.length = 0;
  });

  function open(path = '/practice?mode=sudden') {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/passages/random': { passage: PASSAGE },
        'POST /api/practice/results': (body: unknown) => {
          saves.push(body);
          return {};
        },
        'POST /api/games/results': (body: unknown) => {
          games.push(body);
          return { id: 'g1', unlocked: [] };
        },
      }),
    );
    return renderRoutes([{ path: '/practice', element: <PracticePage countdownMs={30} /> }], path);
  }

  async function typing() {
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    return input;
  }

  it('builds a streak on clean passages and ends it on the first wrong key', async () => {
    open();
    expect(screen.getByRole('tab', { name: 'Sudden Death' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await userEvent.type(await typing(), 'ab cd');
    expect(await screen.findByText('Streak: 1')).toBeInTheDocument();
    expect(saves[0]).toMatchObject({ rules: 'SD' });
    expect(games).toHaveLength(0);

    // the focused button means Enter continues
    await userEvent.keyboard('{Enter}');
    await userEvent.type(await typing(), 'ab cd');
    expect(await screen.findByText('Streak: 2')).toBeInTheDocument();

    await userEvent.keyboard('{Enter}');
    const input = await typing();
    await userEvent.type(input, 'ax');
    expect(screen.getByRole('alert')).toHaveTextContent('Eaten! Streak: 2. Best: 2.');
    expect(screen.getByText('EATEN')).toBeInTheDocument();
    expect(input).toHaveAttribute('readonly');
    expect(localStorage.getItem('sr.suddenStreak')).toBe('0');
    expect(localStorage.getItem('sr.suddenBest')).toBe('2');
    expect(games).toEqual([
      { game: 'SUDDEN_DEATH', score: 2, durationMs: expect.any(Number), meta: {} },
    ]);

    // a stray space does not skip the message; Enter does
    await userEvent.keyboard(' ');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    await typing();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(games).toHaveLength(1);
  });

  it('catches a mistake that arrives together with more characters', async () => {
    open();
    const input = await typing();
    const paste = { inputType: 'insertText', data: 'axx', cancelable: true, bubbles: true };
    act(() => void input.dispatchEvent(new InputEvent('beforeinput', paste)));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('posts nothing when there was no streak to lose', async () => {
    open();
    await userEvent.type(await typing(), 'x');
    expect(screen.getByRole('alert')).toHaveTextContent('Eaten! Streak: 0. Best: 0.');
    expect(screen.getByRole('button', { name: 'Try again (Enter)' })).toBeInTheDocument();
    expect(games).toHaveLength(0);
  });

  it('plays Fog of Rice from the address and saves an unranked rule set', async () => {
    const { router } = open('/practice?mode=fog&fog=fog');
    const select = screen.getByRole('combobox', { name: 'Fog of Rice' });
    expect(select).toHaveValue('FOG');
    const input = await typing();
    // 'cd' is not the current word yet, so it is hidden
    expect(document.querySelector('[data-i="3"]')!.className).toContain('text-transparent');
    await userEvent.type(input, 'ab cd');
    expect(await screen.findByText('Saved to your profile ✓')).toBeInTheDocument();
    expect(saves[0]).toMatchObject({ rules: 'FOG:FOG' });
    expect(document.querySelector('.text-transparent')).toBeNull();

    await userEvent.selectOptions(select, 'Whiteout');
    expect(router.state.location.search).toBe('?mode=fog&fog=whiteout');
  });

  it('practises code and saves it with the language', async () => {
    const urls: string[] = [];
    const { router } = open('/practice?mode=code&language=c');
    const real = fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      urls.push(String(input));
      return real(input, init);
    });
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('c');
    expect(screen.queryByRole('combobox', { name: 'Difficulty' })).toBeNull();
    await userEvent.type(await typing(), 'ab cd');
    expect(await screen.findByText('Saved to your profile ✓')).toBeInTheDocument();
    expect(saves[0]).toMatchObject({ rules: 'CODE:c' });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'Python');
    expect(router.state.location.search).toBe('?mode=code&language=python');
    await vi.waitFor(() =>
      expect(urls.some((u) => u.includes('kind=code&language=python'))).toBe(true),
    );
  });

  it('asks for the chosen difficulty and keeps it across modes', async () => {
    const urls: string[] = [];
    const { router } = open('/practice?difficulty=4');
    const realFetch = fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      urls.push(String(input));
      return realFetch(input, init);
    });
    const select = screen.getByRole('combobox', { name: 'Difficulty' });
    expect(select).toHaveValue('4');
    await typing();
    await userEvent.selectOptions(select, '2');
    await vi.waitFor(() => expect(urls.some((u) => u.includes('difficulty=2'))).toBe(true));
    await userEvent.click(screen.getByRole('tab', { name: 'Sudden Death' }));
    expect(router.state.location.search).toBe('?mode=sudden&difficulty=2');
    await userEvent.selectOptions(select, 'Any');
    expect(router.state.location.search).toBe('?mode=sudden');
  });

  it('keeps the mode in the address and lets mistakes pass in Classic', async () => {
    const { router } = open('/practice');
    expect(screen.getByRole('tab', { name: 'Classic' })).toHaveAttribute('aria-selected', 'true');
    const input = await typing();
    await userEvent.type(input, 'x');
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Sudden Death' }));
    expect(router.state.location.search).toBe('?mode=sudden');
  });
});
