import type { RequestHandler } from 'express';
import type { Deps } from '../deps';
import { notFound } from '../http/errors';
import { isAdmin } from './requireAdmin';

/** The studio is for admins, and for every account when the settings say so. */
export function requireStudio(deps: Deps): RequestHandler {
  return async (req, _res, next) => {
    try {
      const open =
        req.identity.kind === 'user' &&
        ((await deps.settings.get()).studioAccess === 'accounts' ||
          (await isAdmin(deps.prisma, req.identity)));
      next(open ? undefined : notFound());
    } catch (err) {
      next(err);
    }
  };
}
