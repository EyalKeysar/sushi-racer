import type { PrismaClient } from '@prisma/client';
import { GUEST_TTL_MS } from '@sushi/shared';

const BATCH = 500;

export interface CleanupResult {
  sessions: number;
  guests: number;
}

/**
 * R05 – delete expired sessions, and guests (D3) that are older than their cookie, were never
 * claimed by an account and have nothing stored: no race result, no game result, no daily try.
 * Works in batches so the database is never locked for long.
 */
export async function cleanUp(prisma: PrismaClient, now = Date.now()): Promise<CleanupResult> {
  const { count: sessions } = await prisma.session.deleteMany({
    where: { expiresAt: { lt: new Date(now) } },
  });

  let guests = 0;
  let cursor: string | undefined;
  for (;;) {
    const batch = await prisma.guest.findMany({
      where: {
        createdAt: { lt: new Date(now - GUEST_TTL_MS) },
        claimedByUserId: null,
        results: { none: {} },
      },
      orderBy: { id: 'asc' },
      select: { id: true },
      take: BATCH,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (batch.length === 0) break;
    cursor = batch[batch.length - 1]?.id;
    const ids = batch.map((g) => g.id);
    const [games, dailies] = await Promise.all([
      prisma.gameResult.findMany({
        where: { guestId: { in: ids } },
        select: { guestId: true },
        distinct: ['guestId'],
      }),
      prisma.dailyAttempt.findMany({
        where: { identityKey: { in: ids.map((id) => `g:${id}`) } },
        select: { identityKey: true },
      }),
    ]);
    const keep = new Set([
      ...games.flatMap((g) => (g.guestId ? [g.guestId] : [])),
      ...dailies.map((d) => d.identityKey.slice(2)),
    ]);
    const gone = ids.filter((id) => !keep.has(id));
    if (gone.length > 0) {
      guests += (await prisma.guest.deleteMany({ where: { id: { in: gone } } })).count;
    }
    if (batch.length < BATCH) break;
  }
  return { sessions, guests };
}
