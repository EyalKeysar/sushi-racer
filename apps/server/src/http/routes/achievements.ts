import { Router } from 'express';
import { NO_STATS, type AchievementsDTO } from '@sushi/shared';
import { unlockEarned } from '../../achievements/evaluate';
import { playerStats } from '../../achievements/playerStats';
import type { Deps } from '../../deps';

export function achievementsRouter(deps: Deps) {
  const { prisma } = deps;
  const r = Router();

  r.get('/achievements', async (req, res) => {
    if (req.identity.kind !== 'user') {
      res.json({ earned: [], stats: { ...NO_STATS } } satisfies AchievementsDTO);
      return;
    }
    const userId = req.identity.id;
    const stats = await playerStats(prisma, userId);
    // catches up on anything from before achievements existed
    await unlockEarned(prisma, userId, stats);
    const unlocks = await prisma.unlock.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'asc' }, { achievementId: 'asc' }],
    });
    const body: AchievementsDTO = {
      earned: unlocks.map((u) => ({
        id: u.achievementId,
        createdAt: u.createdAt.toISOString(),
      })),
      stats,
    };
    res.json(body);
  });

  return r;
}
