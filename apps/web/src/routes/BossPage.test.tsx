import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockFetch, renderRoutes } from '../test/utils';
import { BossPage } from './BossPage';

const stat = (item: string, attempts: number, errors = 0, ms = 200) => ({
  item,
  attempts,
  errors,
  totalMs: attempts * ms,
  samples: attempts,
});
const HISTORY = [...[...'abcdefghij'].map((k) => stat(k, 50)), stat('q', 40, 12)];

describe('BossPage', () => {
  const posts: Array<Record<string, unknown>> = [];
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    });
    posts.length = 0;
    vi.stubGlobal(
      'fetch',
      mockFetch({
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
  const main = () => screen.getByRole('textbox', { name: 'Type the passage here' });
  const type = (text: string) =>
    act(() => {
      const event = { inputType: 'insertText', data: text, cancelable: true, bubbles: true };
      main().dispatchEvent(new InputEvent('beforeinput', event));
    });
  const health = () =>
    Number(screen.getByRole('progressbar', { name: 'Boss health' }).getAttribute('aria-valuenow'));
  /** the whole text so far */
  const passage = () => screen.getByLabelText('Passage to type').textContent!;

  async function open() {
    renderRoutes([{ path: '/boss', element: <BossPage countdownMs={1000} /> }], '/boss');
    await wait(0);
  }
  async function fight() {
    fireEvent.click(screen.getByRole('button', { name: 'Fight' }));
    await wait(1000);
  }

  it('hints at playing more when there is no history', async () => {
    await open();
    expect(
      screen.getByText('Play a few games so the boss can learn your weak spots.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/^The Hungry /);
    expect(screen.getByText('3 hearts')).toBeInTheDocument();
    expect(health()).toBe(300);
  });

  it('hurts the boss word by word; an attack locks the input until blocked', async () => {
    localStorage.setItem('sr.keyStats', JSON.stringify(HISTORY));
    await open();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/^The Q /);
    await fight();
    expect(main()).toHaveFocus();
    const word = passage().split(' ')[0]!;
    type(`${word} `);
    await wait(0);
    expect(health()).toBe(300 - word.length * (word.includes('q') ? 2 : 1));

    await wait(12_000);
    const shield = screen.getByRole('textbox', { name: 'Shield word' });
    expect(shield).toHaveFocus();
    expect(main()).toHaveAttribute('readonly');
    const attack = screen.getByTestId('shield-word').textContent!;
    expect(screen.getByText(`Attack! Type ${attack} to block.`)).toHaveAttribute(
      'aria-live',
      'assertive',
    );
    fireEvent.change(shield, { target: { value: attack.slice(0, 2) } });
    fireEvent.change(shield, { target: { value: attack } });
    await wait(0);
    expect(screen.queryByRole('textbox', { name: 'Shield word' })).toBeNull();
    expect(main()).not.toHaveAttribute('readonly');
    expect(main()).toHaveFocus();
    expect(screen.getByText('3 hearts')).toBeInTheDocument();
  });

  const BADGE = 'Attack incoming! Finish your word.';
  const shield = () => screen.getByRole('textbox', { name: 'Shield word' });

  it('warns before an attack while you can still finish your word', async () => {
    await open();
    await fight();
    await wait(9000);
    expect(screen.queryByText(BADGE)).toBeNull();
    await wait(1500);
    expect(screen.getByText(BADGE)).toBeInTheDocument();
    expect(screen.getByText('Attack incoming!')).toHaveAttribute('aria-live', 'assertive');
    expect(document.querySelector('.boss-windup')).not.toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Shield word' })).toBeNull();
    expect(main()).not.toHaveAttribute('readonly');
    await wait(1500);
    expect(shield()).toHaveFocus();
    expect(screen.queryByText(BADGE)).toBeNull();
    expect(document.querySelector('.boss-windup')).toBeNull();
  });

  it('ignores spaces in the shield word, and the one typed after it', async () => {
    await open();
    await fight();
    await wait(12_000);
    const attack = screen.getByTestId('shield-word').textContent!;
    fireEvent.change(shield(), { target: { value: ' ' } });
    expect(shield()).toHaveValue('');
    fireEvent.change(shield(), { target: { value: `${attack.slice(0, 2)} ` } });
    expect(shield()).toHaveValue(attack.slice(0, 2));
    expect(shield()).toHaveAttribute('aria-invalid', 'false');
    fireEvent.change(shield(), { target: { value: `${attack} ` } });
    await wait(0);
    expect(screen.queryByRole('textbox', { name: 'Shield word' })).toBeNull();
    type(' ');
    expect(main()).toHaveValue('');
    expect(main()).not.toHaveAttribute('aria-invalid');
    const word = passage().split(' ')[0]!;
    type(`${word} `);
    await wait(0);
    expect(health()).toBeLessThan(300);
  });

  it('keeps the space your own word was waiting for', async () => {
    await open();
    await fight();
    const word = passage().split(' ')[0]!;
    type(word);
    await wait(12_000);
    fireEvent.change(shield(), {
      target: { value: screen.getByTestId('shield-word').textContent },
    });
    await wait(0);
    type(' ');
    await wait(0);
    expect(health()).toBe(300 - word.length);
  });

  it('is lost after three missed attacks, posts one result and offers another fight', async () => {
    await open();
    await fight();
    await wait(60_000);
    expect(screen.getByRole('heading', { name: /wins this time\.$/ })).toHaveFocus();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ game: 'BOSS', score: 0, meta: { hearts: 0, items: [] } });
    fireEvent.click(screen.getByRole('button', { name: 'Fight again' }));
    await wait(1000);
    expect(screen.getByText('3 hearts')).toBeInTheDocument();
    expect(health()).toBe(300);
  });

  it('is won by typing, saving the history and one result', async () => {
    localStorage.setItem('sr.keyStats', JSON.stringify(HISTORY));
    await open();
    await fight();
    let typed = 0;
    for (let i = 0; i < 10 && screen.queryByLabelText('Passage to type'); i++) {
      const words = passage()
        .slice(typed, typed + 150)
        .replace(/\S*$/, '');
      typed += words.length;
      type(words);
      await wait(100);
    }
    expect(screen.getByRole('heading', { name: /^You beat the Q / })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Your weak keys in this fight' })).toHaveTextContent(
      'q',
    );
    await wait(1000);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ game: 'BOSS', score: 1, meta: { hearts: 3, items: ['q'] } });
    const saved = JSON.parse(localStorage.getItem('sr.keyStats')!) as Array<{
      item: string;
      attempts: number;
    }>;
    expect(saved.find((s) => s.item === 'q')!.attempts).toBeGreaterThan(40);
  });

  it('pauses while the tab is hidden', async () => {
    await open();
    await fight();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await wait(60_000);
    expect(screen.getByText('Paused')).toBeInTheDocument();
    expect(screen.getByText('3 hearts')).toBeInTheDocument();
    visibility.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await wait(1000);
    expect(screen.queryByText('Paused')).toBeNull();
    visibility.mockRestore();
  });
});
