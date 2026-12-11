import type { RequestHandler } from 'express';
import type { Identity } from '@sushi/shared';
import type { Deps } from '../deps';
import { createGuest } from '../auth/guests';
import { guestIdentity, resolveIdentity } from '../auth/identity';
import { setGuestCookie, setSessionCookie } from './cookies';
import { createRateLimiter } from './rateLimit';

declare module 'express-serve-static-core' {
  interface Request {
    identity: Identity;
  }
}

/** ARCH §14.1 – every API request gets an identity; creates a guest + cookie when needed. */
export function identityMiddleware(deps: Deps): RequestHandler {
  // R13 – one address cannot create guests without end (each is a database row)
  const newGuests = createRateLimiter({
    name: 'new guests',
    max: deps.config.SR_NEW_GUESTS_PER_10_MIN,
    windowMs: 10 * 60 * 1000,
    message: 'Too many new visitors from this address. Try again in a few minutes.',
  });
  return async (req, res, next) => {
    try {
      const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
      const existing = await resolveIdentity(
        deps.prisma,
        cookies,
        (token) => setSessionCookie(res, deps.config, token),
        (token) => setGuestCookie(res, deps.config, token),
      );
      if (existing) {
        req.identity = existing;
      } else {
        const ip = req.ip ?? 'unknown';
        newGuests.check(ip);
        newGuests.hit(ip);
        const { guest, token } = await createGuest(deps.prisma);
        setGuestCookie(res, deps.config, token);
        req.identity = guestIdentity(guest);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
