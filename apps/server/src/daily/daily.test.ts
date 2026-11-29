import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import type { Identity } from '@sushi/shared';
import { createApp } from '../app';
import { claimGuest } from '../auth/claimGuest';
import { createSession } from '../auth/sessions';
import { prisma } from '../db';
import type { Deps } from '../deps';
import { createUser } from '../../test/fixtures';
import { cookieHeader, makeDeps } from '../../test/helpers';
import { dailyBoard, dailyStatus, finishDaily, startDaily } from './daily';

const at = (day: number, hour = 12, minute = 0) => new Date(2026, 2, day, hour, minute);
const RUN = { durationMs: 30_000, totalKeystrokes: 100, correctKeystrokes: 95 };

let n = 0;
const guest = (): Identity => ({
  kind: 'guest',
  id: `daily-${process.pid}-${n++}`,
  displayName: 'Guest',
  sushi: 'tamago',
});
const account = async (): Promise<Identity> => {
  const u = await createUser('daily');
  return { kind: 'user', id: u.id, displayName: u.username, sushi: 'tamago' };
};

describe('Daily Special', () => {
  let app: Express;
  let deps: Deps;
  beforeAll(async () => {
    deps = await makeDeps();
    app = createApp(deps);
  });
  beforeEach(async () => {
    // the throwaway test database
    await prisma.dailyAttempt.deleteMany();
    await prisma.dailySpecial.deleteMany();
  });
  afterEach(() => vi.useRealTimers());

  it('gives everyone the same passage, chosen once, and hides it until you start', async () => {
    const [a, b] = await Promise.all([
      startDaily(deps, guest(), at(1)),
      startDaily(deps, guest(), at(1)),
    ]);
    expect(a.passage).toEqual(b.passage);
    expect(a.date).toBe('2026-03-01');
    expect(await prisma.dailySpecial.count()).toBe(1);
    const status = await dailyStatus(prisma, guest(), at(1));
    expect(status).toMatchObject({ status: 'none', result: null, streak: 0 });
    expect(status.resetsAt).toBe(at(2, 0).getTime());
    expect(JSON.stringify(status)).not.toContain(a.passage.text);
  });

  it('allows one attempt a day', async () => {
    const me = guest();
    await startDaily(deps, me, at(1));
    await expect(startDaily(deps, me, at(1, 18))).rejects.toMatchObject({
      status: 409,
      code: 'ALREADY_PLAYED',
      message: "You already played today's special.",
    });
    expect(await dailyStatus(prisma, me, at(1, 18))).toMatchObject({ status: 'started' });
    await expect(startDaily(deps, me, at(2))).resolves.toMatchObject({ date: '2026-03-02' });
  });

  it('records the finish once and reports rank and streak', async () => {
    const me = await account();
    const { passage } = await startDaily(deps, me, at(1));
    const res = await finishDaily(deps, me, RUN, at(1, 12, 1));
    expect(res).toEqual({
      result: {
        wpm: Math.round((passage.text.length / 5 / 0.5) * 100) / 100,
        accuracy: 95,
        durationMs: 30_000,
      },
      rank: 1,
      streak: 1,
      unlocked: [],
    });
    await expect(finishDaily(deps, me, RUN, at(1, 13))).rejects.toMatchObject({
      status: 409,
      code: 'BAD_STATE',
    });
    expect(await dailyStatus(prisma, me, at(1, 13))).toMatchObject({
      status: 'finished',
      result: { ...res.result, rank: 1 },
      streak: 1,
    });
    // the streak survives until the next day is missed
    expect((await dailyStatus(prisma, me, at(2))).streak).toBe(1);
    expect((await dailyStatus(prisma, me, at(3))).streak).toBe(0);
  });

  it('accepts a run that finishes after midnight, but not two days later', async () => {
    const me = await account();
    await startDaily(deps, me, at(1, 23, 59));
    await expect(finishDaily(deps, me, RUN, at(2, 0, 1))).resolves.toMatchObject({ streak: 1 });
    await startDaily(deps, me, at(2, 0, 2)); // the new day is still open

    const late = guest();
    await startDaily(deps, late, at(1));
    await expect(finishDaily(deps, late, RUN, at(3))).rejects.toMatchObject({
      code: 'BAD_STATE',
    });
  });

  it('ranks accounts only, fastest first, for today and yesterday', async () => {
    const [slow, fast, anon] = [await account(), await account(), guest()];
    for (const [who, ms] of [
      [slow, 60_000],
      [fast, 20_000],
      [anon, 5_000],
    ] as const) {
      await startDaily(deps, who, at(1));
      await finishDaily(deps, who, { ...RUN, durationMs: ms }, at(1, 13));
    }
    const board = await dailyBoard(prisma, 'today', slow.id, at(1, 14));
    expect(board.date).toBe('2026-03-01');
    expect(board.rows.map((r) => [r.rank, r.username])).toEqual([
      [1, fast.displayName],
      [2, slow.displayName],
    ]);
    expect(board.you).toMatchObject({ rank: 2, accuracy: 95 });
    expect((await dailyStatus(prisma, slow, at(1, 14))).result!.rank).toBe(2);
    expect((await dailyBoard(prisma, 'yesterday', null, at(2))).rows).toEqual(board.rows);
    expect((await dailyBoard(prisma, 'today', null, at(2))).rows).toEqual([]);
  });

  it('moves a guest’s attempts to the new account, keeping one per day', async () => {
    const visitor = guest();
    await prisma.guest.create({ data: { id: visitor.id, displayName: 'Guest' } });
    const user = await account();
    await startDaily(deps, visitor, at(1));
    await finishDaily(deps, visitor, RUN, at(1, 13));
    await startDaily(deps, visitor, at(2));
    await startDaily(deps, user, at(2));
    await claimGuest(prisma, visitor.id, { id: user.id, username: user.displayName });

    const rows = await prisma.dailyAttempt.findMany({ orderBy: [{ date: 'asc' }] });
    const keys = rows.map((r) => `${r.date}:${r.identityKey}:${r.userId === user.id}`);
    expect(keys.sort()).toEqual(
      [
        `2026-03-01:u:${user.id}:true`,
        `2026-03-02:g:${visitor.id}:false`,
        `2026-03-02:u:${user.id}:true`,
      ].sort(),
    );
    expect((await dailyStatus(prisma, user, at(2))).streak).toBe(1);
  });

  it('serves the routes and validates them', async () => {
    const user = await createUser('dailyhttp');
    const cookie = `sr_session=${await createSession(prisma, user.id)}`;
    const get = (url: string) => request(app).get(url).set('Cookie', cookie);
    const post = (url: string, body: object = {}) =>
      request(app).post(url).set('Cookie', cookie).send(body);

    expect((await get('/api/daily')).body).toMatchObject({ status: 'none' });
    expect((await post('/api/daily/finish', RUN)).body.error.code).toBe('BAD_STATE');
    const started = await post('/api/daily/start');
    expect(started.body.passage.text.length).toBeGreaterThan(10);
    const again = await post('/api/daily/start');
    expect([again.status, again.body.error.code]).toEqual([409, 'ALREADY_PLAYED']);
    for (const bad of [{}, { ...RUN, durationMs: 1 }, { ...RUN, correctKeystrokes: 101 }]) {
      expect((await post('/api/daily/finish', bad)).status).toBe(400);
    }
    expect((await post('/api/daily/finish', RUN)).body).toMatchObject({ rank: 1, streak: 1 });
    expect((await get('/api/daily/board')).body.you).toMatchObject({ username: user.username });
    expect((await get('/api/daily/board?day=tomorrow')).status).toBe(400);
    const anon = await request(app).get('/api/me');
    const other = await request(app)
      .get('/api/daily')
      .set('Cookie', cookieHeader(anon.headers['set-cookie']));
    expect(other.body.status).toBe('none');
  });
});
