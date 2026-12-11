import { Router } from 'express';
import { z } from 'zod';
import {
  GAME_DURATION_MAX_MS,
  GAME_SCORE_MAX,
  isGameKind,
  LEADERBOARD_SIZE,
  parseGameResult,
} from '@sushi/shared';
import { unlocksFor } from '../../achievements/evaluate';
import { rankedBoard } from '../../stats/gameBoard';
import type { Deps } from '../../deps';
import { HttpError, notFound } from '../errors';

const bodySchema = z.object({
  game: z.string(),
  score: z.number().int().min(0).max(GAME_SCORE_MAX),
  durationMs: z.number().int().min(0).max(GAME_DURATION_MAX_MS),
  meta: z.record(z.string(), z.unknown()),
});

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
