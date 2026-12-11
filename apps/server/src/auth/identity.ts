import type { Guest, PrismaClient, User } from '@prisma/client';
import {
  DEFAULT_SUSHI,
  GUEST_COOKIE,
  isSushiKind,
  parseLoadout,
  SESSION_COOKIE,
  type Identity,
} from '@sushi/shared';
import { findGuestByCookie } from './guests';
import { getSessionUser } from './sessions';

export type CookieMap = Record<string, string | undefined>;

function loadoutOf(text: string) {
  try {
    const loadout = parseLoadout(JSON.parse(text));
    return Object.keys(loadout).length > 0 ? loadout : undefined;
  } catch {
    return undefined;
  }
}

export function userIdentity(u: Pick<User, 'id' | 'username' | 'sushi' | 'loadout'>): Identity {
  const cosmetics = loadoutOf(u.loadout);
  return {
    ...(cosmetics && { cosmetics }),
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
export function identityKey(id: Pick<Identity, 'kind' | 'id'>): string {
  return `${id.kind === 'user' ? 'u' : 'g'}:${id.id}`;
}

/**
 * ARCH §14.1 steps 1–2. Never creates anything; returns null when no valid identity cookie.
 * `onSessionExtended` lets HTTP callers re-issue the cookie when the expiry slid forward;
 * `onGuestToken` lets them replace an old-style guest cookie (the bare id) with a secret token.
 */
export async function resolveIdentity(
  prisma: PrismaClient,
  cookies: CookieMap,
  onSessionExtended?: (token: string) => void,
  onGuestToken?: (token: string) => void,
): Promise<Identity | null> {
  const token = cookies[SESSION_COOKIE];
  if (token) {
    const session = await getSessionUser(prisma, token);
    if (session) {
      if (session.extended) onSessionExtended?.(token);
      return userIdentity(session.user);
    }
  }
  const guestCookie = cookies[GUEST_COOKIE];
  if (guestCookie) {
    const guest = await findGuestByCookie(prisma, guestCookie, onGuestToken);
    if (guest && !guest.claimedByUserId) return guestIdentity(guest);
  }
  return null;
}
