import type { PrismaClient } from '@prisma/client';
import { DEFAULT_SUSHI, isSushiKind, type GameBoardRow, type GameKind } from '@sushi/shared';

/** The game board before R37 (Prisma's in-memory distinct), kept to compare against. */
export async function rankedBoard(prisma: PrismaClient, game: GameKind) {
  const best = await prisma.gameResult.findMany({
    where: { game, userId: { not: null } },
    orderBy: [{ score: 'desc' }, { durationMs: 'asc' }, { createdAt: 'asc' }],
    distinct: ['userId'],
    include: { user: { select: { username: true, sushi: true } } },
  });
  return best.flatMap((r, i) => {
    if (!r.user) return [];
    const row: GameBoardRow = {
      rank: i + 1,
      username: r.user.username,
      sushi: isSushiKind(r.user.sushi) ? r.user.sushi : DEFAULT_SUSHI,
      score: r.score,
      durationMs: r.durationMs,
      createdAt: r.createdAt.toISOString(),
    };
    return [{ userId: r.userId, row }];
  });
}
