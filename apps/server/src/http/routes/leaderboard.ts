import { Router } from 'express';
import { z } from 'zod';
import type { Deps } from '../../deps';
import { getLeaderboard } from '../../stats/leaderboard';

const querySchema = z.object({
  board: z.enum(['best', 'avg']).default('best'),
  period: z.enum(['all', 'week']).default('all'),
});

/** ARCH A10 – GET /api/leaderboard */
export function leaderboardRouter(deps: Deps) {
  const r = Router();
  r.get('/leaderboard', async (req, res) => {
    const { board, period } = querySchema.parse(req.query);
    const viewer = req.identity.kind === 'user' ? req.identity.id : null;
    res.json(await getLeaderboard(deps.prisma, board, period, viewer));
  });
  return r;
}
