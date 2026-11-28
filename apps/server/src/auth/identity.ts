import type { Guest, PrismaClient, User } from '@prisma/client';
import {
  DEFAULT_SUSHI,
  GUEST_COOKIE,
  isSushiKind,
  SESSION_COOKIE,
  type Identity,
} from '@sushi/shared';

export type CookieMap = Record<string, string | undefined>;

export function userIdentity(u: Pick<User, 'id' | 'username' | 'sushi'>): Identity {
  return {
    kind: 'user',
    id: u.id,
    displayName: u.username,
    sushi: isSushiKind(u.sushi) ? u.sushi : DEFAULT_SUSHI,
  };
}

export function guestIdentity(g: Pick<Guest, 'id' | 'displayName' | 'sushi'>): Identity {
  return {
    kind: 'guest',
    id: g.id,
    displayName: g.displayName,
    sushi: isSushiKind(g.sushi) ? g.sushi : DEFAULT_SUSHI,
  };
}

/** `u:<id>` / `g:<id>` – also used as racerId for humans. */
export function identityKey(id: Identity): string {
  return `${id.kind === 'user' ? 'u' : 'g'}:${id.id}`;
}

/** ARCH §14.1 step 1 – session lookup (implemented in T26). */
export async function resolveSessionUser(
  _prisma: PrismaClient,
  _token: string,
): Promise<Identity | null> {
  return null;
}

/** ARCH §14.1 steps 1–2. Never creates anything; returns null when no valid identity cookie. */
export async function resolveIdentity(
  prisma: PrismaClient,
  cookies: CookieMap,
): Promise<Identity | null> {
  const token = cookies[SESSION_COOKIE];
  if (token) {
    const user = await resolveSessionUser(prisma, token);
    if (user) return user;
  }
  const guestId = cookies[GUEST_COOKIE];
  if (guestId) {
    const guest = await prisma.guest.findUnique({ where: { id: guestId } });
    if (guest && !guest.claimedByUserId) return guestIdentity(guest);
  }
  return null;
}
