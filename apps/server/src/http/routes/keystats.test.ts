import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
import { signedIn } from '../../../test/admin';
import { makeDeps } from '../../../test/helpers';

const stat = (item: string, attempts: number, errors = 0) => ({
  item,
  attempts,
  errors,
  totalMs: attempts * 200,
  samples: attempts,
});

describe('typing history API', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  const as = (cookie: string) => ({
    get: () => request(app).get('/api/keystats').set('Cookie', cookie),
    post: (items: unknown) =>
      request(app).post('/api/keystats').set('Cookie', cookie).send({ items }),
    clear: () => request(app).post('/api/keystats/clear').set('Cookie', cookie).send({}),
  });

  it('needs an account', async () => {
    const guest = as('');
    for (const res of [await guest.get(), await guest.post([]), await guest.clear()]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('merges totals per item and keeps each account apart', async () => {
    const a = as((await signedIn('keys')).cookie);
    const b = as((await signedIn('keys')).cookie);
    expect((await a.post([stat('q', 10, 2), stat('th', 4)])).status).toBe(200);
    await a.post([stat('Q', 5, 1), stat('q', 5)]); // upper case is the same key
    expect((await a.get()).body.items).toEqual([stat('q', 20, 3), stat('th', 4)]);
    expect((await b.get()).body.items).toEqual([]);
  });

  it('accepts a full batch and fades old typing', async () => {
    const a = as((await signedIn('keys')).cookie);
    // characters without upper and lower case, so every item is its own
    const many = Array.from({ length: 600 }, (_, i) => stat(String.fromCharCode(0x4e00 + i), 1));
    expect((await a.post(many)).status).toBe(200);
    expect((await a.get()).body.items).toHaveLength(600);
    await a.post([stat('z', 2000)]);
    const z = (await a.get()).body.items.find((s: { item: string }) => s.item === 'z');
    expect(z.attempts).toBeLessThanOrEqual(500);
  });

  it('validates and clears', async () => {
    const a = as((await signedIn('keys')).cookie);
    for (const items of [
      [stat('abc', 1)],
      [stat('', 1)],
      [stat('a', -1)],
      [{ item: 'a' }],
      Array.from({ length: 601 }, () => stat('a', 1)),
      'a',
    ]) {
      expect((await a.post(items)).status).toBe(400);
    }
    await a.post([stat('a', 1)]);
    expect((await a.clear()).status).toBe(200);
    expect((await a.get()).body.items).toEqual([]);
  });
});
