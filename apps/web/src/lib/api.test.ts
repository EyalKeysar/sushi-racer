import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet, REQUEST_TIMEOUT_MS } from './api';

/** a fetch that never answers, but stops when its signal aborts (like the real one) */
const hangingFetch = vi.fn(
  (_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () =>
        reject(new DOMException('The operation was aborted.', 'AbortError')),
      );
    }),
);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', hangingFetch);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('api requests', () => {
  it('give up after the timeout with a plain message', async () => {
    const done = apiGet('/api/slow').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
    expect(hangingFetch).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await done).toMatchObject({ message: 'The kitchen is taking too long. Try again.' });
  });

  it('stop when the caller cancels', async () => {
    const controller = new AbortController();
    const done = apiGet('/api/slow', controller.signal).catch((e: unknown) => e);
    controller.abort();
    const err = await done;
    expect(err).toBeInstanceOf(DOMException);
    expect((err as DOMException).name).toBe('AbortError');
  });
});
