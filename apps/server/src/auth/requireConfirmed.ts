import type { RequestHandler } from 'express';
import { SESSION_COOKIE } from '@sushi/shared';
import type { Deps } from '../deps';
import { HttpError } from '../http/errors';
import { recentlyConfirmed } from './sessions';

/**
 * A change (any method but GET/HEAD) needs the password typed on this session within
 * CONFIRM_WINDOW_MS; otherwise 403 CONFIRM_PASSWORD, and the page asks for it (POST
 * /api/auth/confirm) and tries again. Signing in counts as typing it.
 */
export function requireConfirmed(deps: Deps): RequestHandler {
  return async (req, _res, next) => {
    try {
      if (req.method === 'GET' || req.method === 'HEAD') return next();
      const token = (req.cookies as Record<string, string | undefined> | undefined)?.[
        SESSION_COOKIE
      ];
      if (token && (await recentlyConfirmed(deps.prisma, token))) return next();
      next(new HttpError(403, 'CONFIRM_PASSWORD', 'Type your password again to do that.'));
    } catch (err) {
      next(err);
    }
  };
}
