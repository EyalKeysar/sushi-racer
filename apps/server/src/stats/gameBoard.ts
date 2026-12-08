import type { PrismaClient } from '@prisma/client';
import { DEFAULT_SUSHI, isSushiKind, type GameBoardRow, type GameKind } from '@sushi/shared';

interface BestRow {
  userId: string;
  username: string;
  sushi: string;
  score: bigint | number;
  durationMs: bigint | number;
  /** a Date, or milliseconds when SQLite loses the column type inside the CTE */
  createdAt: Date | bigint | number;
}

const toDate = (v: Date | bigint | number) => (v instanceof Date ? v : new Date(Number(v)));

/**
 * Each account's best result of a game, best first (higher score, then shorter, then older).
 * R37 – picked in SQLite with a window function: one row per account leaves the database,
 * where Prisma's `distinct` used to load every result of the game and drop the rest in memory.
 */
export async function rankedBoard(prisma: PrismaClient, game: GameKind) {
  const best = await prisma.$queryRaw<BestRow[]>`
    WITH r AS (
      SELECT userId, score, durationMs, createdAt,
        ROW_NUMBER() OVER (
          PARTITION BY userId ORDER BY score DESC, durationMs ASC, createdAt ASC, id ASC
        ) AS pick
      FROM GameResult
      WHERE game = ${game} AND userId IS NOT NULL
    )
    SELECT r.userId, u.username, u.sushi, r.score, r.durationMs, r.createdAt
    FROM r JOIN "User" u ON u.id = r.userId
    WHERE r.pick = 1
    ORDER BY r.score DESC, r.durationMs ASC, r.createdAt ASC, r.userId ASC`;
  return best.map((r, i) => {
    const row: GameBoardRow = {
      rank: i + 1,
      username: r.username,
      sushi: isSushiKind(r.sushi) ? r.sushi : DEFAULT_SUSHI,
      score: Number(r.score),
      durationMs: Number(r.durationMs),
      createdAt: toDate(r.createdAt).toISOString(),
    };
    return { userId: r.userId, row };
  });
}
