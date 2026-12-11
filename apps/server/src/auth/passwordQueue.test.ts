import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Crypto from 'node:crypto';
import { HttpError } from '../http/errors';

/** scrypt calls that have started and not yet answered */
const pending: (() => void)[] = [];
let active = 0;
let mostAtOnce = 0;

vi.mock('node:crypto', async (importOriginal) => {
  const real = await importOriginal<typeof Crypto>();
  return {
    ...real,
    scrypt: (
      _password: string,
      _salt: Buffer,
      len: number,
      _opts: unknown,
      cb: (err: Error | null, key: Buffer) => void,
    ) => {
      active++;
      mostAtOnce = Math.max(mostAtOnce, active);
      pending.push(() => {
        active--;
        cb(null, Buffer.alloc(len, 7));
      });
    },
  };
});

const { HASH_PARALLEL, HASH_QUEUE_MAX, hashPassword, verifyPassword } = await import('./password');

const settle = () => new Promise((resolve) => setImmediate(resolve));

/** answers every scrypt call, including those that start meanwhile, until all are done */
async function finishAll<T>(all: Promise<T>[]): Promise<PromiseSettledResult<T>[]> {
  const done = Promise.allSettled(all);
  let finished = false;
  void done.then(() => (finished = true));
  while (!finished) {
    pending.splice(0).forEach((answer) => answer());
    await settle();
  }
  return done;
}

describe('S04 – parallel password hashing', () => {
  beforeEach(() => {
    mostAtOnce = 0;
  });

  it('runs at most 4 hashes at once and finishes them all in turn', async () => {
    const all = Array.from({ length: 10 }, (_, i) => hashPassword(`password-${i}`));
    await settle();
    expect(pending).toHaveLength(HASH_PARALLEL);
    const results = await finishAll(all);
    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    expect(mostAtOnce).toBe(HASH_PARALLEL);
  });

  it('checks a password the same way, through the same queue', async () => {
    const stored = (await finishAll([hashPassword('right-one')]))[0];
    if (stored?.status !== 'fulfilled') throw new Error('no hash');
    const [ok] = await finishAll([verifyPassword('right-one', stored.value)]);
    expect(ok).toEqual({ status: 'fulfilled', value: true });
  });

  it('refuses with 503 once 64 are waiting', async () => {
    const all = Array.from({ length: HASH_PARALLEL + HASH_QUEUE_MAX }, () => hashPassword('x'));
    await settle();
    const refused = hashPassword('one too many');
    await expect(refused).rejects.toBeInstanceOf(HttpError);
    await expect(refused).rejects.toMatchObject({ status: 503, code: 'RATE_LIMITED' });
    const results = await finishAll(all);
    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    // the queue is free again
    const [after] = await finishAll([hashPassword('later')]);
    expect(after?.status).toBe('fulfilled');
  });
});
