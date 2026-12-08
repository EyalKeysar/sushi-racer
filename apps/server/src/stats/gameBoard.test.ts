import { describe, expect, it } from 'vitest';
import { GAME_KINDS } from '@sushi/shared';
import { prisma } from '../db';
import { createUser } from '../../test/fixtures';
import { rankedBoard as oldBoard } from '../../test/reference/oldGameBoard';
import { rankedBoard } from './gameBoard';

const BASE = Date.UTC(2026, 10, 1);

/** seeded, so a failure can be replayed */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('game board in SQLite (R37)', () => {
  it('gives the same boards as the old in-memory code, ties included', async () => {
    await prisma.gameResult.deleteMany();
    const random = rng(3);
    const users = await Promise.all(Array.from({ length: 25 }, () => createUser('gb')));
    const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)] as T;
    await prisma.gameResult.createMany({
      data: Array.from({ length: 800 }, (_, i) => ({
        userId: random() < 0.1 ? null : pick(users).id,
        guestId: null,
        game: pick(GAME_KINDS),
        // few distinct values, so equal scores and equal times happen often
        score: Math.floor(random() * 6),
        durationMs: 1000 * Math.floor(random() * 4),
        createdAt: new Date(BASE + i * 1000),
      })),
    });
    for (const game of GAME_KINDS) {
      expect(await rankedBoard(prisma, game), game).toEqual(await oldBoard(prisma, game));
    }
  });

  it('is empty for a game nobody played', async () => {
    await prisma.gameResult.deleteMany();
    expect(await rankedBoard(prisma, 'RAID')).toEqual([]);
  });
});

// Timings for the plan's notes: SR_STATS_BENCH=1 npx vitest run src/stats/gameBoard.test.ts
describe.runIf(process.env.SR_STATS_BENCH)('game board timings with 50 000 results', () => {
  it('reports old and new times', { timeout: 300_000 }, async () => {
    await prisma.gameResult.deleteMany();
    const users = await Promise.all(Array.from({ length: 300 }, () => createUser('gbb')));
    const rows = Array.from({ length: 50_000 }, (_, i) => ({
      userId: users[i % users.length]!.id,
      game: 'ENDLESS',
      score: (i * 7919) % 600,
      durationMs: 1000,
      createdAt: new Date(BASE + i),
    }));
    for (let i = 0; i < rows.length; i += 5000) {
      await prisma.gameResult.createMany({ data: rows.slice(i, i + 5000) });
    }
    const time = async (fn: () => Promise<unknown>) => {
      const start = performance.now();
      await fn();
      return Math.round(performance.now() - start);
    };
    const report = {
      old: await time(() => oldBoard(prisma, 'ENDLESS')),
      new: await time(() => rankedBoard(prisma, 'ENDLESS')),
    };
    process.stdout.write(`game board timings (ms): ${JSON.stringify(report)}\n`);
    expect(report.new).toBeGreaterThanOrEqual(0);
  });
});
