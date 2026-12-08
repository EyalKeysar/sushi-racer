import { beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { CODE_LANGUAGES, type CodeLanguage } from '@sushi/shared';
import { prisma } from '../db';
import { createUser } from '../../test/fixtures';
import { makeDeps } from '../../test/helpers';
import * as old from '../../test/reference/oldLeaderboard';
import { getProfile as oldProfile } from '../../test/reference/oldProfile';
import { clearLeaderboardCache, getLeaderboard, type Board, type Period } from './leaderboard';
import { getProfile } from './profile';

const NOW = Date.UTC(2026, 11, 1, 12);
const DAY = 24 * 60 * 60 * 1000;

/** A small seeded generator, so a failure can be replayed. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

/** Random results for `users` users, spread over 14 days (every createdAt distinct). */
async function seed(userCount: number, resultCount: number, seedValue: number) {
  await makeDeps(); // seeds the passages once
  await prisma.raceResult.deleteMany();
  const random = rng(seedValue);
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)] as T;
  const users = await Promise.all(Array.from({ length: userCount }, () => createUser('cmp')));
  const races = await Promise.all(
    [1, 2, 4].map((racerCount) =>
      prisma.race.create({
        data: {
          id: randomUUID(),
          mode: 'PUBLIC',
          passageId: 'thoreau-walden-1',
          racerCount,
          startedAt: new Date(NOW),
          endedAt: new Date(NOW),
        },
      }),
    ),
  );
  const rows = Array.from({ length: resultCount }, (_, i) => {
    const code = random() < 0.25;
    return {
      raceId: pick(races).id,
      // a few results belong to no account (guests)
      userId: random() < 0.05 ? null : pick(users).id,
      isBot: random() < 0.05,
      displayName: 'x',
      sushi: 'tamago',
      mode: pick(['PUBLIC', 'PUBLIC', 'PRIVATE', 'PRACTICE']),
      slot: 0,
      place: random() < 0.3 ? 1 : random() < 0.5 ? null : 2,
      finished: random() < 0.9,
      wpm: Math.floor(random() * 140) + 10,
      accuracy: random() < 0.1 ? null : Math.floor(random() * 30) + 70,
      progressChars: 10,
      ranked: random() < 0.85,
      textKind: code ? 'code' : 'prose',
      language: code ? pick(CODE_LANGUAGES) : null,
      createdAt: new Date(NOW - 14 * DAY + i * 1000 + Math.floor(random() * 900)),
    };
  });
  for (let i = 0; i < rows.length; i += 5000) {
    await prisma.raceResult.createMany({ data: rows.slice(i, i + 5000) });
  }
  return users;
}

const boards: { board: Board; period: Period; language?: CodeLanguage }[] = (
  ['best', 'avg'] as const
).flatMap((board) =>
  (['all', 'week'] as const).flatMap((period) =>
    [undefined, ...CODE_LANGUAGES].map((language) => ({ board, period, language })),
  ),
);

describe('leaderboard and profile computed in SQLite', () => {
  let users: { id: string; username: string }[] = [];
  beforeAll(async () => {
    users = await seed(30, 900, 7);
  });

  it('gives the same boards as the old in-memory code', async () => {
    for (const { board, period, language } of boards) {
      for (const viewer of [null, users[3]?.id ?? null]) {
        clearLeaderboardCache();
        old.clearLeaderboardCache();
        const next = await getLeaderboard(prisma, board, period, viewer, NOW, language);
        const before = await old.getLeaderboard(prisma, board, period, viewer, NOW, language);
        expect(next, `${board} ${period} ${language ?? 'prose'}`).toEqual(before);
      }
    }
  });

  it('gives the same profiles as the old in-memory code', async () => {
    for (const user of users) {
      expect(await getProfile(prisma, user.username)).toEqual(
        await oldProfile(prisma, user.username),
      );
    }
  });
});

// Timings for the plan's notes: SR_STATS_BENCH=1 npx vitest run src/stats/stats.compare.test.ts
describe.runIf(process.env.SR_STATS_BENCH)('timings with 50 000 results', () => {
  it('reports old and new times', { timeout: 300_000 }, async () => {
    const users = await seed(300, 50_000, 11);
    const time = async (fn: () => Promise<unknown>) => {
      const start = performance.now();
      await fn();
      return Math.round(performance.now() - start);
    };
    const name = users[0]?.username ?? '';
    const report = {
      boardOld: await time(() => old.getLeaderboard(prisma, 'avg', 'all', null, NOW)),
      boardNew: await time(() => getLeaderboard(prisma, 'avg', 'all', null, NOW + 1)),
      profileOld: await time(() => oldProfile(prisma, name)),
      profileNew: await time(() => getProfile(prisma, name)),
    };
    process.stdout.write(`stats timings (ms): ${JSON.stringify(report)}\n`);
    expect(report.boardNew).toBeGreaterThanOrEqual(0);
  });
});
