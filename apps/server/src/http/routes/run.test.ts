import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createRun, reduceRun } from '@sushi/shared';
import { createApp } from '../../app';
import { prisma } from '../../db';
import { signedIn } from '../../../test/admin';
import { makeDeps } from '../../../test/helpers';

describe('saved runs', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  const as = (cookie = '') => ({
    get: () => request(app).get('/api/run').set('Cookie', cookie),
    save: (run: unknown) => request(app).post('/api/run').set('Cookie', cookie).send({ run }),
    clear: () => request(app).post('/api/run/clear').set('Cookie', cookie).send({}),
  });
  const account = async () => {
    const { user, cookie } = await signedIn('run');
    return { user, ...as(cookie) };
  };

  it('needs an account', async () => {
    const guest = as();
    for (const res of [await guest.get(), await guest.save({}), await guest.clear()]) {
      expect(res.status).toBe(401);
    }
  });

  it('keeps one run per account, and forgets it on request', async () => {
    const a = await account();
    const b = await account();
    expect((await a.get()).body).toEqual({ run: null });
    const run = createRun(5, 55);
    expect((await a.save(run)).status).toBe(200);
    const later = reduceRun(run, { type: 'choose-node', node: 0 });
    await a.save(later);
    expect((await a.get()).body.run).toEqual(later);
    expect((await b.get()).body.run).toBeNull();
    expect(await prisma.savedRun.count({ where: { userId: a.user.id } })).toBe(1);
    await a.clear();
    expect((await a.get()).body.run).toBeNull();
    expect((await a.clear()).status).toBe(200);
  });

  it('refuses what is not a run', async () => {
    const a = await account();
    for (const bad of [null, {}, 'x', { ...createRun(1, 40), version: 9 }]) {
      const res = await a.save(bad);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    }
    const huge = await a.save({ ...createRun(1, 40), junk: 'x'.repeat(100_000) });
    expect(huge.status).toBe(413);
    expect((await a.get()).body.run).toBeNull();
  });

  it('ignores a stored run it can no longer read', async () => {
    const a = await account();
    for (const state of ['nonsense', '{"version":0}']) {
      await prisma.savedRun.upsert({
        where: { userId: a.user.id },
        create: { userId: a.user.id, state },
        update: { state },
      });
      expect((await a.get()).body).toEqual({ run: null });
    }
  });
});
