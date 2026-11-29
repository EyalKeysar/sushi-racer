import type { Prisma, PrismaClient } from '@prisma/client';
import { identityKey } from './identity';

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
  await claimDailyAttempts(db, guestId, user.id);
  return moved.count;
}

/** One attempt per day: a day the account already played keeps the guest's row as it is. */
async function claimDailyAttempts(
  db: PrismaClient | Prisma.TransactionClient,
  guestId: string,
  userId: string,
) {
  const guestKey = identityKey({ kind: 'guest', id: guestId });
  const userKey = identityKey({ kind: 'user', id: userId });
  const taken = await db.dailyAttempt.findMany({
    where: { identityKey: userKey },
    select: { date: true },
  });
  await db.dailyAttempt.updateMany({
    where: { identityKey: guestKey, date: { notIn: taken.map((a) => a.date) } },
    data: { identityKey: userKey, userId },
  });
}
