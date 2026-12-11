import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { Guest, Prisma, PrismaClient } from '@prisma/client';
import { GUEST_WORDS } from '@sushi/shared';
import { hashToken } from './sessions';

type Db = PrismaClient | Prisma.TransactionClient;

export function generateGuestName(): string {
  const word = GUEST_WORDS[randomInt(GUEST_WORDS.length)] ?? 'Wasabi';
  return `Guest ${word} ${randomInt(100, 1000)}`;
}

/** a new secret for the guest cookie; only its hash is stored */
const newGuestToken = () => randomBytes(32).toString('base64url');

/**
 * A new guest and the token for its cookie. The cookie is a secret apart from the guest's id,
 * because the id reaches other players (racer and raid player ids).
 */
export async function createGuest(prisma: Db): Promise<{ guest: Guest; token: string }> {
  const token = newGuestToken();
  const guest = await prisma.guest.create({
    data: { id: randomUUID(), displayName: generateGuestName(), tokenHash: hashToken(token) },
  });
  return { guest, token };
}

/**
 * The guest a cookie belongs to. Cookies from before the token (the bare id) are still accepted
 * while that guest has no token yet; `rotate` then gives the guest one and returns it, so the old
 * cookie stops working. Sockets pass no `rotate`: they cannot set a cookie.
 */
export async function findGuestByCookie(
  prisma: Db,
  cookie: string,
  rotate?: (token: string) => void,
): Promise<Guest | null> {
  const byToken = await prisma.guest.findUnique({ where: { tokenHash: hashToken(cookie) } });
  if (byToken) return byToken;
  const legacy = await prisma.guest.findUnique({ where: { id: cookie } });
  if (!legacy || legacy.tokenHash !== null) return null;
  if (!rotate) return legacy;
  const token = newGuestToken();
  // updateMany: only if no other request rotated it first
  const { count } = await prisma.guest.updateMany({
    where: { id: legacy.id, tokenHash: null },
    data: { tokenHash: hashToken(token) },
  });
  if (count === 0) return null;
  rotate(token);
  return legacy;
}
