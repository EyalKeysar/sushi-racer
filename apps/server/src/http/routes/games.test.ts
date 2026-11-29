import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import type { GameBoardRow } from '@sushi/shared';
import { createApp } from '../../app';
import { createSession } from '../../auth/sessions';
import { prisma } from '../../db';
import { createUser } from '../../../test/fixtures';
import { cookieHeader, makeDeps } from '../../../test/helpers';

const endless = (score: number, durationMs = score * 1000) => ({
  game: 'ENDLESS',
  score,
  durationMs,
  meta: { chars: score * 3 },
});

describe('game results', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });
  beforeEach(async () => {
    // the throwaway test database; each case starts with no game results
    await prisma.gameResult.deleteMany();
  });

  const signedIn = async (prefix: string) => {
    const user = await createUser(prefix);
    const token = await createSession(prisma, user.id);
    return { user, cookie: `sr_session=${token}` };
  };
  const post = (body: object, cookie = '') =>
    request(app).post('/api/games/results').set('Cookie', cookie).send(body);
  const board = async (game: string, cookie = '') =>
    (await request(app).get(`/api/games/${game}/board`).set('Cookie', cookie)).body as {
      rows: GameBoardRow[];
      you: GameBoardRow | null;
    };

  it('stores a guest result with its meta', async () => {
    const me = await request(app).get('/api/me');
    const res = await post(endless(42), cookieHeader(me.headers['set-cookie']));
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(String), unlocked: [] });
    const row = await prisma.gameResult.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row).toMatchObject({
      userId: null,
      guestId: me.body.identity.id,
      game: 'ENDLESS',
      score: 42,
      durationMs: 42_000,
    });
    expect(JSON.parse(row.meta)).toEqual({ chars: 126 });
  });

  it('rejects unknown games, bad numbers and meta that does not fit the game', async () => {
    const bad = [
      { ...endless(1), game: 'CHESS' },
      { ...endless(1), score: -1 },
      { ...endless(1), score: 2e9 },
      { ...endless(1), durationMs: 0.5 },
      { ...endless(1), meta: {} },
      { ...endless(1), meta: { chars: 1, extra: true } },
      { ...endless(1), meta: 'chars' },
    ];
    for (const body of bad) {
      const res = await post(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    }
    expect(await prisma.gameResult.count()).toBe(0);
  });

  it('keeps one row per account, best score first, shorter time winning ties', async () => {
    const a = await signedIn('boarda');
    const b = await signedIn('boardb');
    await post(endless(30), a.cookie);
    await post(endless(50, 60_000), a.cookie);
    await post(endless(50, 55_000), b.cookie);
    await post(endless(10), b.cookie);
    await post(endless(99)); // a guest is not listed
    await post({ game: 'SUDDEN_DEATH', score: 500, durationMs: 1, meta: {} }, a.cookie);

    const { rows, you } = await board('ENDLESS', a.cookie);
    expect(rows.map((r) => [r.rank, r.username, r.score, r.durationMs])).toEqual([
      [1, b.user.username, 50, 55_000],
      [2, a.user.username, 50, 60_000],
    ]);
    expect(rows[0]).toMatchObject({ sushi: 'salmon-nigiri', createdAt: expect.any(String) });
    expect(you).toEqual(rows[1]);
    expect((await board('ENDLESS')).you).toBeNull();
    expect(JSON.stringify(rows)).not.toContain(a.user.id);
  });

  it('counts your own results, as a guest or an account', async () => {
    const me = await request(app).get('/api/me');
    const guest = cookieHeader(me.headers['set-cookie']);
    const mine = async (cookie: string) =>
      (await request(app).get('/api/games/ENDLESS/mine').set('Cookie', cookie)).body;
    expect(await mine(guest)).toEqual({ count: 0, best: null });
    await post(endless(20), guest);
    await post(endless(35), guest);
    expect(await mine(guest)).toEqual({ count: 2, best: 35 });
    const account = await signedIn('mine');
    expect(await mine(account.cookie)).toEqual({ count: 0, best: null });
    await post(endless(7), account.cookie);
    expect(await mine(account.cookie)).toEqual({ count: 1, best: 7 });
    expect((await request(app).get('/api/games/CHESS/mine')).status).toBe(404);
  });

  it('404s for an unknown game board', async () => {
    const res = await request(app).get('/api/games/CHESS/board');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
