import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeleteHistory } from '../components/profile/DeleteHistory';
import { IdentityProvider, useIdentity } from '../context/IdentityContext';
import { PracticePage } from '../routes/PracticePage';
import { mockFetch, renderRoutes, TEST_GUEST } from '../test/utils';
import { render } from '@testing-library/react';
import { keyStore } from './keyStore';
import { aggregateTyping, newRecording, recordAttempt, recordPair } from './typingAnalysis';

const stat = (item: string, attempts: number) => ({
  item,
  attempts,
  errors: 0,
  totalMs: attempts * 100,
  samples: attempts,
});
const stored = () => JSON.parse(localStorage.getItem('sr.keyStats') ?? 'null');

describe('aggregateTyping', () => {
  it('adds attempts, errors and timings per key and pair, lowercase', () => {
    const rec = newRecording();
    recordAttempt(rec, 'T', true);
    recordAttempt(rec, 't', false);
    recordAttempt(rec, 'h', true);
    recordPair(rec, 'T', 'h', false);
    rec.reachedAt.push(500, 700, 800);
    const items = aggregateTyping('Th ', rec);
    expect(items).toContainEqual({ item: 't', attempts: 2, errors: 1, totalMs: 0, samples: 0 });
    expect(items).toContainEqual({ item: 'h', attempts: 1, errors: 0, totalMs: 200, samples: 1 });
    expect(items).toContainEqual({ item: 'th', attempts: 1, errors: 1, totalMs: 200, samples: 1 });
    expect(items).toContainEqual({ item: ' ', attempts: 0, errors: 0, totalMs: 100, samples: 1 });
    expect(items.map((i) => i.item)).not.toContain('h '); // pairs skip spaces
  });

  it('ignores pauses, unknown and zero gaps', () => {
    const rec = newRecording();
    rec.reachedAt.push(0, 2001, 2001, NaN, 4000, 6000, 6100);
    const items = aggregateTyping('abcdefg', rec);
    expect(items.map((i) => [i.item, i.totalMs])).toEqual([
      ['f', 2000],
      ['ef', 2000],
      ['g', 100],
      ['fg', 100],
    ]);
  });

  it('records no pair across spaces or newlines', () => {
    const rec = newRecording();
    recordPair(rec, ' ', 'a', true);
    recordPair(rec, 'a', '\n', true);
    recordPair(rec, undefined, 'a', true);
    expect(rec.pairs.size).toBe(0);
  });
});

describe('keyStore', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
    keyStore.setSignedIn(false);
  });

  it('keeps a guest’s history in the browser, merged', async () => {
    await keyStore.save([stat('a', 2)]);
    await keyStore.save([stat('a', 3), stat('b', 1)]);
    await keyStore.save([]);
    expect(stored()).toEqual([stat('a', 5), stat('b', 1)]);
    expect(await keyStore.load()).toEqual(stored());
    await keyStore.clear();
    expect(stored()).toBeNull();
  });

  it('ignores damaged local data', async () => {
    localStorage.setItem('sr.keyStats', '[{"item":1}, null]');
    expect(await keyStore.load()).toEqual([]);
    localStorage.setItem('sr.keyStats', 'nope');
    expect(await keyStore.load()).toEqual([]);
  });

  it('uses the server for accounts and never fails a save', async () => {
    const posts: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'POST /api/keystats': (body: unknown) => {
          posts.push(body);
          return { ok: true };
        },
        'GET /api/keystats': { items: [stat('q', 1)] },
      }),
    );
    keyStore.setSignedIn(true);
    await keyStore.save([stat('a', 1)]);
    expect(posts).toEqual([{ items: [stat('a', 1)] }]);
    expect(await keyStore.load()).toEqual([stat('q', 1)]);
    expect(stored()).toBeNull();
    vi.stubGlobal('fetch', () => Promise.reject(new Error('down')));
    await expect(keyStore.save([stat('a', 1)])).resolves.toBeUndefined();
  });

  it('uploads the local history once after signing up', async () => {
    const posts: unknown[] = [];
    const user = { kind: 'user', id: 'u', displayName: 'neo', sushi: 'tamago' };
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'POST /api/auth/signup': { identity: user },
        'GET /api/me': { identity: user, isAdmin: false },
        'POST /api/keystats': (body: unknown) => {
          posts.push(body);
          return { ok: true };
        },
      }),
    );
    localStorage.setItem('sr.keyStats', JSON.stringify([stat('a', 4)]));
    let signUp = async () => {};
    function Probe() {
      const { signup } = useIdentity();
      signUp = () => signup({ username: 'neo', password: 'x'.repeat(8), sushi: 'tamago' });
      return null;
    }
    render(
      <IdentityProvider initial={TEST_GUEST}>
        <Probe />
      </IdentityProvider>,
    );
    await act(() => signUp());
    expect(posts).toEqual([{ items: [stat('a', 4)] }]);
    expect(stored()).toBeNull();
    await act(() => signUp());
    expect(posts).toHaveLength(1);
  });

  it('saves a practice run’s history once', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/passages/random': {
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
        'POST /api/practice/results': {},
      }),
    );
    renderRoutes([{ path: '/', element: <PracticePage countdownMs={30} /> }], '/');
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    await userEvent.type(input, 'ax');
    expect(stored()).toBeNull(); // not before the run ends
    await userEvent.type(input, '{Backspace}b cd');
    await vi.waitFor(() => expect(stored()).not.toBeNull());
    const b = stored().find((s: { item: string }) => s.item === 'b');
    expect(b).toMatchObject({ attempts: 2, errors: 1 }); // missed once, then typed
    expect(stored().find((s: { item: string }) => s.item === 'ab')).toMatchObject({
      attempts: 2,
      errors: 1,
    });
  });
});

describe('DeleteHistory', () => {
  beforeEach(() => localStorage.setItem('sr.keyStats', JSON.stringify([stat('a', 1)])));
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('asks before deleting', async () => {
    renderRoutes([{ path: '/', element: <DeleteHistory /> }], '/');
    await userEvent.click(screen.getByRole('button', { name: 'Delete my typing history' }));
    expect(stored()).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Delete history' }));
    expect(await screen.findByText('Typing history deleted')).toBeInTheDocument();
    expect(stored()).toBeNull();
  });
});
