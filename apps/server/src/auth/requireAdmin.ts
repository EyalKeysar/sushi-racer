import type { PrismaClient } from '@prisma/client';
import type { RequestHandler } from 'express';
import type { Identity } from '@sushi/shared';
import type { Deps } from '../deps';
import { notFound } from '../http/errors';
import { createIpAllowList } from '../http/ipAllowList';
import { securityEvent } from '../http/securityLog';

/** Read from the database every time, so a change of role applies at once. */
export async function isAdmin(prisma: PrismaClient, identity: Identity): Promise<boolean> {
  if (identity.kind !== 'user') return false;
  const user = await prisma.user.findUnique({
    where: { id: identity.id },
    select: { role: true },
  });
  return user?.role === 'admin';
}

/**
 * For admin routes: to everyone else they do not exist. Needs the identity middleware.
 * With ADMIN_ALLOWED_IPS set, they also do not exist for other addresses, admins included.
 */
export function requireAdmin(deps: Deps): RequestHandler {
  const addressAllowed = createIpAllowList(deps.config.ADMIN_ALLOWED_IPS);
  return async (req, _res, next) => {
    try {
      const path = req.originalUrl.split('?')[0];
      if (!addressAllowed(req.ip)) {
        securityEvent('admin page from an address not allowed', { ip: req.ip, path });
        return next(notFound());
      }
      if (await isAdmin(deps.prisma, req.identity)) return next();
      // a signed-in player poking at admin pages is worth knowing about
      if (req.identity.kind === 'user') {
        securityEvent('admin page refused', { ip: req.ip, path, user: req.identity.displayName });
      }
      next(notFound());
    } catch (err) {
      next(err);
    }
  };
}
