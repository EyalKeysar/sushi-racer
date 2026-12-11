import { createHash, randomBytes } from 'node:crypto';
import type { Prisma, PrismaClient, User } from '@prisma/client';
import { SESSION_TTL_MS } from '@sushi/shared';

type Db = PrismaClient | Prisma.TransactionClient;

const HOUR_MS = 60 * 60 * 1000;
/** sliding expiry: extend once less than half of the lifetime is left (15 days) */
const EXTEND_BELOW_MS = SESSION_TTL_MS / 2;
/** an admin session not used for this long ends (lastSeenAt moves at most hourly) */
export const ADMIN_IDLE_MS = 8 * HOUR_MS;
/** how long after typing the password an admin may make changes without typing it again */
export const CONFIRM_WINDOW_MS = 15 * 60 * 1000;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** ARCH §14.3 – returns the cookie token; only its hash is stored. */
export async function createSession(db: Db, userId: string, now = Date.now()): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(now + SESSION_TTL_MS),
      confirmedAt: new Date(now),
    },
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
  if (session.user.role === 'admin' && now - session.lastSeenAt.getTime() > ADMIN_IDLE_MS) {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }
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

/** the session's user typed their password just now (sign-in already counts) */
export async function confirmSession(db: Db, token: string, now = Date.now()): Promise<void> {
  await db.session.updateMany({
    where: { tokenHash: hashToken(token) },
    data: { confirmedAt: new Date(now) },
  });
}

/** whether the password was typed on this session within CONFIRM_WINDOW_MS */
export async function recentlyConfirmed(db: Db, token: string, now = Date.now()): Promise<boolean> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { confirmedAt: true },
  });
  return !!session && now - session.confirmedAt.getTime() <= CONFIRM_WINDOW_MS;
}
