import type { PrismaClient } from '@prisma/client';
import type { Identity } from '@sushi/shared';

/** rating for guests and users without finished races (ARCH §12.3) */
export const DEFAULT_RATING = 40;
const CACHE_MS = 5 * 60 * 1000;

export interface Ratings {
  /** cached rating (average WPM of the last 10 finished races); never waits */
  get(identity: Identity): number;
  /** load or reload a user's rating if the cached one is missing or stale */
  refresh(identity: Identity): Promise<void>;
}

/**
 * ARCH §12.3 – bots are created synchronously, so ratings are loaded when a user connects and
 * read from this cache.
 */
export function createRatings(prisma: PrismaClient, now: () => number = Date.now): Ratings {
  const cache = new Map<string, { value: number; at: number }>();

  async function refresh(identity: Identity) {
    if (identity.kind !== 'user') return;
    const hit = cache.get(identity.id);
    if (hit && now() - hit.at < CACHE_MS) return;
    const rows = await prisma.raceResult.findMany({
      where: { userId: identity.id, finished: true, ranked: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { wpm: true },
    });
    const value = rows.length
      ? rows.reduce((sum, r) => sum + r.wpm, 0) / rows.length
      : DEFAULT_RATING;
    cache.set(identity.id, { value, at: now() });
  }

  return {
    get(identity) {
      if (identity.kind !== 'user') return DEFAULT_RATING;
      const hit = cache.get(identity.id);
      if (!hit || now() - hit.at >= CACHE_MS) void refresh(identity).catch(() => {});
      return hit?.value ?? DEFAULT_RATING;
    },
    refresh,
  };
}
