import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import type { LeaderboardRow } from '@sushi/shared';
import { createApp } from '../../app';
import { createSession } from '../../auth/sessions';
import { prisma } from '../../db';
import { clearLeaderboardCache } from '../../stats/leaderboard';
import { createResult, createUser } from '../../../test/fixtures';
import { makeDeps } from '../../../test/helpers';

const DAY = 24 * 60 * 60 * 1000;

describe('GET /api/leaderboard', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });
  beforeEach(async () => {
    // this is the throwaway test database; start each case with no results
    await prisma.raceResult.deleteMany();
    clearLeaderboardCache();
  });

  const get = async (query = '', cookie = '') =>
    (await request(app).get(`/api/leaderboard${query}`).set('Cookie', cookie)).body as {
      rows: LeaderboardRow[];
      you: LeaderboardRow | null;
    };

  it('ranks best races, excluding guests, DNF, practice and bots', async () => {
    const a = await createUser('aaa');
    const b = await createUser('bbb');
    const guest = await prisma.guest.create({
      data: { id: `lb-guest-${process.pid}`, displayName: 'Guest X' },
    });
    await createResult({ userId: a.id, wpm: 60, accuracy: 90 });
    await createResult({ userId: a.id, wpm: 80, accuracy: 95, mode: 'PRIVATE' });
    await createResult({ userId: a.id, wpm: 150, mode: 'PRACTICE' });
    await createResult({ userId: a.id, wpm: 160, finished: false });
    await createResult({ userId: b.id, wpm: 70 });
    await createResult({ userId: b.id, wpm: 170, isBot: true });
    await createResult({ guestId: guest.id, wpm: 200 });
    await createResult({ userId: b.id, wpm: 190, ranked: false });

    const { rows, you } = await get('?board=best&period=all');
    expect(rows).toEqual([
      { rank: 1, username: a.username, sushi: 'salmon-nigiri', wpm: 80, accuracy: 95, races: 2 },
      { rank: 2, username: b.username, sushi: 'salmon-nigiri', wpm: 70, accuracy: 100, races: 1 },
    ]);
    expect(you).toBeNull(); // guest viewer
    expect(JSON.stringify(rows)).not.toContain(a.id);
  });

  it('averages the newest 10 and needs at least 10 races', async () => {
    const ten = await createUser('ten');
    const nine = await createUser('nine');
    for (let i = 0; i < 12; i++) {
      await createResult({
        userId: ten.id,
        wpm: i < 2 ? 500 : 50,
        createdAt: new Date(Date.now() - (20 - i) * 1000),
      });
    }
    for (let i = 0; i < 9; i++) await createResult({ userId: nine.id, wpm: 90 });
    const { rows } = await get('?board=avg');
    expect(rows).toEqual([expect.objectContaining({ username: ten.username, wpm: 50, races: 12 })]);
  });

  it('limits the week board to the last 7 days', async () => {
    const u = await createUser('week');
    await createResult({ userId: u.id, wpm: 120, createdAt: new Date(Date.now() - 8 * DAY) });
    await createResult({ userId: u.id, wpm: 45, createdAt: new Date(Date.now() - 6 * DAY) });
    expect((await get('?period=week')).rows[0]).toMatchObject({ wpm: 45, races: 1 });
    expect((await get('?period=all')).rows[0]).toMatchObject({ wpm: 120, races: 2 });
  });

  it('returns your row when you are outside the top 50', async () => {
    for (let i = 0; i < 50; i++) {
      const u = await createUser('top');
      await createResult({ userId: u.id, wpm: 100 + i });
    }
    const me = await createUser('me');
    await createResult({ userId: me.id, wpm: 10 });
    const cookie = `sr_session=${await createSession(prisma, me.id)}`;
    const { rows, you } = await get('', cookie);
    expect(rows).toHaveLength(50);
    expect(rows.some((r) => r.username === me.username)).toBe(false);
    expect(you).toMatchObject({ rank: 51, username: me.username, wpm: 10 });
  });

  it('caches for a short while', async () => {
    const u = await createUser('cache');
    await createResult({ userId: u.id, wpm: 40 });
    expect((await get()).rows[0]?.wpm).toBe(40);
    await createResult({ userId: u.id, wpm: 90 });
    expect((await get()).rows[0]?.wpm).toBe(40);
    clearLeaderboardCache();
    expect((await get()).rows[0]?.wpm).toBe(90);
  });

  it('rejects unknown boards', async () => {
    expect((await request(app).get('/api/leaderboard?board=nope')).status).toBe(400);
  });
});
