import { Prisma, type PrismaClient } from '@prisma/client';
import { earnedBy, type Identity, type PlayerStats } from '@sushi/shared';
import { log } from '../logger';
import { playerStats } from './playerStats';

const isDuplicate = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

/** Stores what is earned and not yet stored; returns the ids that are new. */
export async function unlockEarned(
  prisma: PrismaClient,
  userId: string,
  stats: PlayerStats,
): Promise<string[]> {
  const have = new Set(
    (await prisma.unlock.findMany({ where: { userId }, select: { achievementId: true } })).map(
      (u) => u.achievementId,
    ),
  );
  const fresh: string[] = [];
  for (const achievementId of earnedBy(stats)) {
    if (have.has(achievementId)) continue;
    try {
      await prisma.unlock.create({ data: { userId, achievementId } });
      fresh.push(achievementId);
    } catch (err) {
      // someone else stored it just now, and will announce it
      if (!isDuplicate(err)) throw err;
    }
  }
  return fresh;
}

/** Checks an account against every achievement. Safe to repeat: returns only new unlocks. */
export async function evaluateUser(prisma: PrismaClient, userId: string): Promise<string[]> {
  return unlockEarned(prisma, userId, await playerStats(prisma, userId));
}

/**
 * For routes that just saved something: guests unlock nothing, and a failure here never fails the
 * save (the achievements page catches up later).
 */
export async function unlocksFor(prisma: PrismaClient, identity: Identity): Promise<string[]> {
  if (identity.kind !== 'user') return [];
  try {
    return await evaluateUser(prisma, identity.id);
  } catch (err) {
    log.error('Could not check achievements', {
      err: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}
