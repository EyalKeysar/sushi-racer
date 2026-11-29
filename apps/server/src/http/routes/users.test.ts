import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
import { createResult, createUser } from '../../../test/fixtures';
import { makeDeps } from '../../../test/helpers';

const at = (minute: number) => new Date(Date.UTC(2026, 10, 1, 12, minute));

describe('GET /api/users/:username', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  it('computes the stats from a mix of results', async () => {
    const user = await createUser('profile');
    const other = await createUser('other');
    const userId = user.id;
    // oldest → newest
    await createResult({
      userId,
      mode: 'PUBLIC',
      wpm: 50,
      accuracy: 90,
      place: 1,
      createdAt: at(1),
    });
    await createResult({
      userId,
      mode: 'PRIVATE',
      wpm: 70,
      accuracy: 100,
      place: 2,
      createdAt: at(2),
    });
    await createResult({ userId, mode: 'PRACTICE', wpm: 90, accuracy: 98, createdAt: at(3) });
    await createResult({
      userId,
      mode: 'PUBLIC',
      wpm: 10,
      accuracy: null,
      finished: false,
      createdAt: at(4),
    });
    // solo "win" (one racer) doesn't count; bot rows and other users are ignored
    await createResult({ userId, wpm: 30, place: 1, racerCount: 1, createdAt: at(5) });
    await createResult({ userId, wpm: 200, place: 1, isBot: true, createdAt: at(6) });
    await createResult({ userId: other.id, wpm: 150, place: 1, createdAt: at(7) });

    const res = await request(app).get(`/api/users/${user.username.toUpperCase()}`);
    expect(res.status).toBe(200);
    const p = res.body.profile;
    expect(p).toMatchObject({
      username: user.username,
      races: 3, // finished public/private: 50, 70, 30
      wins: 1,
      practiceRaces: 1,
      avgWpmAll: 60, // (50+70+90+30)/4
      avgWpmLast10: 60,
      bestWpm: 70, // practice excluded
      avgAccuracy: 97, // (90+100+98+100)/4
    });
    expect(p.chart.map((c: { wpm: number }) => c.wpm)).toEqual([50, 70, 90, 30]);
    expect(p.recent.map((r: { wpm: number }) => r.wpm)).toEqual([30, 10, 90, 70, 50]);
    expect(p.recent[1]).toMatchObject({
      finished: false,
      place: null,
      accuracy: null,
      racerCount: 3,
      passageTitle: 'Walden',
    });
    expect(JSON.stringify(p)).not.toContain('unused'); // no password hash leaks
  });

  it('averages only the newest 10 for avgWpmLast10 and caps the lists', async () => {
    const user = await createUser('many');
    for (let i = 1; i <= 55; i++) {
      await createResult({ userId: user.id, wpm: i, createdAt: at(i) });
    }
    const p = (await request(app).get(`/api/users/${user.username}`)).body.profile;
    expect(p.avgWpmLast10).toBe(50.5); // 46..55
    expect(p.avgWpmAll).toBe(28);
    expect(p.chart).toHaveLength(50);
    expect(p.chart[0].wpm).toBe(6);
    expect(p.recent).toHaveLength(20);
  });

  it('counts an unranked result but leaves it out of the speeds', async () => {
    const user = await createUser('fog');
    await createResult({ userId: user.id, wpm: 40, accuracy: 90, place: 2, createdAt: at(1) });
    await createResult({
      userId: user.id,
      wpm: 200,
      accuracy: 100,
      place: 1,
      ranked: false,
      createdAt: at(2),
    });
    const p = (await request(app).get(`/api/users/${user.username}`)).body.profile;
    expect(p).toMatchObject({
      races: 2,
      wins: 1,
      avgWpmAll: 40,
      avgWpmLast10: 40,
      bestWpm: 40,
      avgAccuracy: 90,
    });
    expect(p.chart.map((c: { wpm: number }) => c.wpm)).toEqual([40]);
    expect(p.recent.map((r: { wpm: number }) => r.wpm)).toEqual([200, 40]);
  });

  it('returns null stats for a new user', async () => {
    const user = await createUser('fresh');
    const p = (await request(app).get(`/api/users/${user.username}`)).body.profile;
    expect(p).toMatchObject({
      races: 0,
      avgWpmAll: null,
      avgWpmLast10: null,
      bestWpm: null,
      avgAccuracy: null,
      chart: [],
      recent: [],
    });
  });

  it('404s for an unknown user', async () => {
    const res = await request(app).get('/api/users/nobody_at_all');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
