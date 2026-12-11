import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { NO_STATS } from '@sushi/shared';
import { signedIn } from '../../test/admin';
import { createUser } from '../../test/fixtures';
import { connectClient, createTestServer, type TestServer } from '../../test/helpers';
import { prisma } from '../db';
import { evaluateUser } from './evaluate';
import { playerStats } from './playerStats';

interface Row {
  mode?: 'PUBLIC' | 'PRIVATE' | 'PRACTICE';
  racerCount?: number;
  place?: number | null;
  finished?: boolean;
  wpm?: number;
  accuracy?: number | null;
  progressChars?: number;
  rules?: string;
  ranked?: boolean;
  textKind?: 'prose' | 'code';
}

/** One stored race with this account's result in it. */
async function race(userId: string, row: Row = {}) {
  const { racerCount = 2, mode = 'PUBLIC', ...rest } = row;
  await prisma.race.create({
    data: {
      id: randomUUID(),
      mode,
      passageId: 'thoreau-walden-1',
      racerCount,
      startedAt: new Date(),
      endedAt: new Date(),
      results: {
        create: {
          userId,
          mode,
          displayName: 'x',
          sushi: 'tamago',
          slot: 0,
          place: 2,
          finished: true,
          wpm: 40,
          accuracy: 95,
          progressChars: 100,
          ...rest,
        },
      },
    },
  });
}

const game = (userId: string, name: string, score: number, meta: object = {}) =>
  prisma.gameResult.create({
    data: { userId, game: name, score, durationMs: 1000, meta: JSON.stringify(meta) },
  });

describe('achievements', () => {
  let server: TestServer;
  beforeAll(async () => {
    server = await createTestServer();
  });
  afterAll(() => server.close());

  it('counts races, wins, speed and accuracy from stored results', async () => {
    const { id } = await createUser('ach');
    await race(id, { place: 1, wpm: 61.5 });
    await race(id, { mode: 'PRIVATE', place: 1, racerCount: 1 }); // alone: not a win
    await race(id, { finished: false, place: null, wpm: 200 });
    await race(id, { mode: 'PRACTICE', racerCount: 1, place: null, wpm: 70 });
    await race(id, { ranked: false, wpm: 130 }); // unranked speed does not count
    await race(id, { accuracy: 100, progressChars: 199 });
    expect(await playerStats(prisma, id)).toMatchObject({
      finishedRaces: 4,
      wins: 1,
      bestWpm: 70,
      spotless: 0,
      spotlessRaces: 0,
      practiceFinishes: 1,
    });
    await race(id, { accuracy: 100, progressChars: 200, mode: 'PRACTICE' });
    await race(id, { accuracy: 100, progressChars: 500, mode: 'PRACTICE' });
    expect(await playerStats(prisma, id)).toMatchObject({
      spotless: 1,
      spotlessRaces: 2,
      practiceFinishes: 3,
    });
  });

  it('reads the table rules and the kind of text', async () => {
    const { id } = await createUser('ach');
    await race(id, { mode: 'PRIVATE', place: 1, rules: 'SD' });
    await race(id, { mode: 'PRIVATE', place: 1, rules: 'SD,CODE:c', racerCount: 1 });
    await race(id, { mode: 'PRIVATE', place: 2, rules: 'SD' });
    await race(id, { mode: 'PRACTICE', place: 1, rules: 'SD' });
    await race(id, { rules: 'FOG:WHITEOUT', textKind: 'code' });
    await race(id, { rules: 'FOG:FOG' });
    await race(id, { rules: 'FOG:WHITEOUT', finished: false });
    expect(await playerStats(prisma, id)).toMatchObject({
      suddenWins: 1,
      whiteout: 1,
      codeFinishes: 1,
    });
  });

  it('takes the longest daily streak ever', async () => {
    const { id } = await createUser('ach');
    const days = ['01', '02', '03', '05', '06'];
    await prisma.dailyAttempt.createMany({
      data: [...days, '07'].map((d) => ({
        date: `2026-03-${d}`,
        identityKey: `u:${id}`,
        userId: id,
        finishedAt: d === '07' ? null : new Date(),
      })),
    });
    expect((await playerStats(prisma, id)).dailyStreak).toBe(3);
  });

  it('adds up the game results', async () => {
    const { id } = await createUser('ach');
    await game(id, 'ENDLESS', 100);
    await game(id, 'ENDLESS', 180);
    await game(id, 'SENSEI', 40);
    await game(id, 'BOSS', 1);
    await game(id, 'BOSS', 0);
    await game(id, 'DEFENSE', 4, { flawless: true });
    await game(id, 'DEFENSE', 12, { flawless: false });
    await game(id, 'RAID', 0, { saves: 2, revives: 1, teamDowned: false });
    await game(id, 'RAID', 1, { saves: 4, revives: 0, teamDowned: true });
    await game(id, 'RUN', 1);
    expect(await playerStats(prisma, id)).toMatchObject({
      endlessBest: 180,
      senseiLessons: 1,
      bossWins: 1,
      defenseBest: 12,
      defenseFlawless: 0,
      raidWins: 1,
      raidClean: 0,
      rescues: 7,
      runWins: 1,
    });
    await game(id, 'DEFENSE', 5, { flawless: true });
    await game(id, 'RAID', 1, { teamDowned: false });
    expect(await playerStats(prisma, id)).toMatchObject({ defenseFlawless: 1, raidClean: 1 });
  });

  it('unlocks once: checking again adds nothing', async () => {
    const { id } = await createUser('ach');
    await race(id, { wpm: 65 });
    expect((await evaluateUser(prisma, id)).sort()).toEqual(['first-bite', 'quick-roll']);
    expect(await evaluateUser(prisma, id)).toEqual([]);
    expect(await prisma.unlock.count({ where: { userId: id } })).toBe(2);
  });

  it('unlocks the later feats from practice, accuracy and game results', async () => {
    const { id } = await createUser('ach');
    for (let i = 0; i < 9; i++) {
      await race(id, { mode: 'PRACTICE', place: null, accuracy: 100, progressChars: 250 });
    }
    await game(id, 'ENDLESS', 299);
    for (let i = 0; i < 4; i++) await game(id, 'RAID', 1, { teamDowned: true });
    await game(id, 'RUN', 1);
    await game(id, 'RUN', 1);
    const later = ['warm-up', 'perfectionist', 'long-haul', 'brigade', 'tasting-menu'];
    const before = await evaluateUser(prisma, id);
    for (const feat of later) expect(before).not.toContain(feat);
    await race(id, { mode: 'PRACTICE', place: null, accuracy: 100, progressChars: 250 });
    await game(id, 'ENDLESS', 300);
    await game(id, 'RAID', 1, { teamDowned: true });
    await game(id, 'RUN', 1);
    expect(await evaluateUser(prisma, id)).toEqual(expect.arrayContaining(later));
    for (let i = 0; i < 10; i++) await game(id, 'BOSS', 1);
    expect(await evaluateUser(prisma, id)).toEqual(expect.arrayContaining(['fearless']));
  });

  it('catches up on old results when asked, and gives guests nothing', async () => {
    const { user, cookie } = await signedIn('ach');
    await race(user.id);
    const res = await request(server.app).get('/api/achievements').set('Cookie', cookie);
    expect(res.body.earned).toEqual([{ id: 'first-bite', createdAt: expect.any(String) }]);
    expect(res.body.stats.finishedRaces).toBe(1);
    const guest = await request(server.app).get('/api/achievements');
    expect(guest.body).toEqual({ earned: [], stats: NO_STATS });
  });

  it('reports new unlocks with the result that earned them', async () => {
    const { cookie } = await signedIn('ach');
    const post = (path: string, body: object, as = cookie) =>
      request(server.app).post(path).set('Cookie', as).send(body);
    const lesson = { game: 'SENSEI', score: 30, durationMs: 60_000, meta: { items: ['q'] } };
    for (let i = 0; i < 4; i++) {
      expect((await post('/api/games/results', lesson)).body.unlocked).toEqual([]);
    }
    expect((await post('/api/games/results', lesson)).body.unlocked).toEqual(['pupil']);
    expect((await post('/api/games/results', lesson, '')).body.unlocked).toEqual([]);

    const passage = server.deps.passages.getById('thoreau-walden-1')!;
    const practice = await post('/api/practice/results', {
      passageId: passage.id,
      durationMs: 600_000,
      totalKeystrokes: passage.text.length,
      correctKeystrokes: passage.text.length,
    });
    expect(practice.body.unlocked).toEqual(passage.text.length >= 200 ? ['spotless'] : []);
  });

  it('tells a racer over their sockets, but not about practice', async () => {
    const mine = await signedIn('ach');
    const other = await signedIn('ach');
    const a = await connectClient(server.url, mine.cookie);
    const b = await connectClient(server.url, other.cookie);
    const heard: string[][] = [];
    const others: unknown[] = [];
    a.on('achievement:unlocked', (p) => heard.push(p.ids));
    b.on('achievement:unlocked', (p) => others.push(p));

    const save = (mode: 'PUBLIC' | 'PRACTICE') =>
      server.deps.results.recordRace({
        id: randomUUID(),
        mode,
        roomCode: null,
        passageId: 'thoreau-walden-1',
        racerCount: 2,
        startedAt: new Date(),
        endedAt: new Date(),
        results: [
          {
            userId: mine.user.id,
            guestId: null,
            isBot: false,
            displayName: mine.user.username,
            sushi: 'tamago',
            mode,
            rules: '',
            ranked: true,
            textKind: 'prose',
            language: null,
            slot: 0,
            place: 1,
            finished: true,
            wpm: 20,
            accuracy: 90,
            durationMs: 1000,
            progressChars: 100,
          },
        ],
      });
    await save('PRACTICE');
    await new Promise((r) => setTimeout(r, 100));
    expect(heard).toEqual([]);
    await save('PUBLIC');
    await expect.poll(() => heard).toEqual([['first-bite']]);
    expect(others).toEqual([]);
    a.disconnect();
    b.disconnect();
  });
});
