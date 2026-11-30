import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRun } from '@sushi/shared';
import { mockFetch } from '../test/utils';
import { runStore } from './runStore';

const run = createRun(3, 40);

describe('runStore', () => {
  afterEach(() => {
    runStore.setSignedIn(false);
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('keeps a guest’s run in the browser', async () => {
    expect(await runStore.load()).toBeNull();
    await runStore.save(run);
    expect(await runStore.load()).toEqual(run);
    await runStore.clear();
    expect(localStorage.getItem('sr.run')).toBeNull();
  });

  it('drops a stored run it cannot read', async () => {
    for (const text of ['{', JSON.stringify({ ...run, version: 7 })]) {
      localStorage.setItem('sr.run', text);
      expect(await runStore.load()).toBeNull();
      expect(localStorage.getItem('sr.run')).toBeNull();
    }
  });

  it('uses the server for accounts, one save at a time', async () => {
    const calls: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/run': { run },
        'POST /api/run': (body: unknown) => {
          calls.push((body as { run: { coins: number } }).run.coins);
          return { ok: true };
        },
        'POST /api/run/clear': () => {
          calls.push('clear');
          return { ok: true };
        },
      }),
    );
    runStore.setSignedIn(true);
    expect(await runStore.load()).toEqual(run);
    await Promise.all([
      runStore.save({ ...run, coins: 1 }),
      runStore.save({ ...run, coins: 2 }),
      runStore.clear(),
    ]);
    expect(calls).toEqual([1, 2, 'clear']);
    expect(localStorage.getItem('sr.run')).toBeNull();
  });

  it('moves the guest’s run into a new account', async () => {
    const posts: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'POST /api/run': (body: unknown) => {
          posts.push(body);
          return { ok: true };
        },
      }),
    );
    await runStore.uploadLocal(); // nothing to move
    await runStore.save(run);
    await runStore.uploadLocal();
    expect(posts).toEqual([{ run }]);
    expect(localStorage.getItem('sr.run')).toBeNull();
  });

  it('keeps the run when the upload fails', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    await runStore.save(run);
    await runStore.uploadLocal();
    expect(localStorage.getItem('sr.run')).not.toBeNull();
  });
});
