import { createHash, randomBytes } from 'node:crypto';
import type { Prisma, PrismaClient, User } from '@prisma/client';
import { SESSION_TTL_MS } from '@sushi/shared';

type Db = PrismaClient | Prisma.TransactionClient;

const HOUR_MS = 60 * 60 * 1000;
/** sliding expiry: extend once less than half of the lifetime is left (15 days) */
const EXTEND_BELOW_MS = SESSION_TTL_MS / 2;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** ARCH §14.3 – returns the cookie token; only its hash is stored. */
export async function createSession(db: Db, userId: string, now = Date.now()): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt: new Date(now + SESSION_TTL_MS) },
  });
  return token;
}

/** ARCH §14.1 step 1 – the session's user, refreshing lastSeenAt / expiry as needed. */
export async function getSessionUser(
  db: Db,
  token: string,
  now = Date.now(),
): Promise<{ user: User; extended: boolean } | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt.getTime() <= now) return null;
  const extended = session.expiresAt.getTime() - now < EXTEND_BELOW_MS;
  if (extended || now - session.lastSeenAt.getTime() >= HOUR_MS) {
    // updateMany: a concurrent logout may already have removed the row
    await db.session.updateMany({
      where: { id: session.id },
      data: {
        lastSeenAt: new Date(now),
        ...(extended ? { expiresAt: new Date(now + SESSION_TTL_MS) } : {}),
      },
    });
  }
  return { user: session.user, extended };
}

export async function deleteSession(db: Db, token: string): Promise<void> {
  await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}
