import type { RequestHandler } from 'express';
import type { Identity } from '@sushi/shared';
import type { Deps } from '../deps';
import { createGuest } from '../auth/guests';
import { guestIdentity, resolveIdentity } from '../auth/identity';
import { setGuestCookie, setSessionCookie } from './cookies';

declare module 'express-serve-static-core' {
  interface Request {
    identity: Identity;
  }
}

/** ARCH §14.1 – every API request gets an identity; creates a guest + cookie when needed. */
export function identityMiddleware(deps: Deps): RequestHandler {
  return async (req, res, next) => {
    try {
      const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
      const existing = await resolveIdentity(deps.prisma, cookies, (token) =>
        setSessionCookie(res, deps.config, token),
      );
      if (existing) {
        req.identity = existing;
      } else {
        const guest = await createGuest(deps.prisma);
        setGuestCookie(res, deps.config, guest.id);
        req.identity = guestIdentity(guest);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
