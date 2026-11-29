import { Router } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import {
  DEFAULT_SUSHI,
  GAME_DURATION_MAX_MS,
  GAME_SCORE_MAX,
  isGameKind,
  isSushiKind,
  LEADERBOARD_SIZE,
  parseGameResult,
  type GameBoardRow,
  type GameKind,
} from '@sushi/shared';
import { unlocksFor } from '../../achievements/evaluate';
import type { Deps } from '../../deps';
import { HttpError, notFound } from '../errors';

const bodySchema = z.object({
  game: z.string(),
  score: z.number().int().min(0).max(GAME_SCORE_MAX),
  durationMs: z.number().int().min(0).max(GAME_DURATION_MAX_MS),
  meta: z.record(z.unknown()),
});

/** Each account's best result of a game, best first (higher score, then shorter, then older). */
async function rankedBoard(prisma: PrismaClient, game: GameKind) {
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

/** Results and leaderboards of the games that are not races. */
export function gamesRouter(deps: Deps) {
  const r = Router();

  r.post('/games/results', async (req, res) => {
    const body: unknown = bodySchema.parse(req.body);
    if (!parseGameResult(body)) throw new HttpError(400, 'VALIDATION', 'Invalid game result');
    const id = req.identity;
    const saved = await deps.prisma.gameResult.create({
      data: {
        userId: id.kind === 'user' ? id.id : null,
        guestId: id.kind === 'guest' ? id.id : null,
        game: body.game,
        score: body.score,
        durationMs: body.durationMs,
        meta: JSON.stringify(body.meta),
      },
    });
    res.status(201).json({ id: saved.id, unlocked: await unlocksFor(deps.prisma, id) });
  });

  r.get('/games/:game/mine', async (req, res) => {
    const { game } = req.params;
    if (!isGameKind(game)) throw notFound('Unknown game');
    const id = req.identity;
    const mine = await deps.prisma.gameResult.aggregate({
      where: { game, ...(id.kind === 'user' ? { userId: id.id } : { guestId: id.id }) },
      _count: true,
      _max: { score: true },
    });
    res.json({ count: mine._count, best: mine._max.score });
  });

  r.get('/games/:game/board', async (req, res) => {
    const { game } = req.params;
    if (!isGameKind(game)) throw notFound('Unknown game');
    const all = await rankedBoard(deps.prisma, game);
    const viewer = req.identity.kind === 'user' ? req.identity.id : null;
    res.json({
      rows: all.slice(0, LEADERBOARD_SIZE).map((e) => e.row),
      you: all.find((e) => e.userId === viewer)?.row ?? null,
    });
  });

  return r;
}
