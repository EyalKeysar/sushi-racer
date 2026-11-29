import type { Prisma, PrismaClient } from '@prisma/client';

/** PRD US-04 AC4 / E19 – move a guest's results to a new account. Returns how many moved. */
export async function claimGuest(
  db: PrismaClient | Prisma.TransactionClient,
  guestId: string,
  user: { id: string; username: string },
): Promise<number> {
  const claimed = await db.guest.updateMany({
    where: { id: guestId, claimedByUserId: null },
    data: { claimedByUserId: user.id },
  });
  if (claimed.count === 0) return 0;
  const moved = await db.raceResult.updateMany({
    where: { guestId },
    data: { userId: user.id, guestId: null, displayName: user.username },
  });
  await db.gameResult.updateMany({
    where: { guestId },
    data: { userId: user.id, guestId: null },
  });
  return moved.count;
}
