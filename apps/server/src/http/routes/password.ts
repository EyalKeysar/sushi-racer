import { Router } from 'express';
import { z } from 'zod';
import { SESSION_COOKIE } from '@sushi/shared';
import { hashPassword, verifyPassword } from '../../auth/password';
import { hashToken } from '../../auth/sessions';
import type { LiveServices } from '../../app';
import type { Deps } from '../../deps';
import { disconnectSessions } from '../../realtime/disconnectSessions';
import { passwordSchema } from '../accountRules';
import { HttpError } from '../errors';
import { createRateLimiter } from '../rateLimit';
import { securityEvent } from '../securityLog';

const changeSchema = z.object({
  current: z.string().min(1, 'Enter your current password').max(200),
  next: passwordSchema,
});

/** R11 – a player changes their own password and signs out their other devices. */
export function passwordRouter(deps: Deps, live?: LiveServices) {
  const { prisma } = deps;
  const r = Router();
  const attempts = createRateLimiter({ name: 'change password', max: 10, windowMs: 5 * 60 * 1000 });

  /** the signed-in account, and the hash of this device's session token */
  function account(req: { identity: { kind: string; id: string }; cookies?: unknown }) {
    if (req.identity.kind !== 'user') {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in first.');
    }
    const token = (req.cookies as Record<string, string | undefined> | undefined)?.[SESSION_COOKIE];
    return { userId: req.identity.id, keep: token ? hashToken(token) : '' };
  }

  r.post('/me/password', async (req, res) => {
    const { userId, keep } = account(req);
    attempts.check(userId);
    const body = changeSchema.parse(req.body);
    attempts.hit(userId);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(body.current, user.passwordHash))) {
      securityEvent('password change: current password wrong', {
        ip: req.ip,
        username: user.usernameLower,
      });
      throw new HttpError(401, 'BAD_CREDENTIALS', 'Your current password is wrong', {
        current: 'Your current password is wrong',
      });
    }
    const passwordHash = await hashPassword(body.next);
    const [, signedOut] = await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      prisma.session.deleteMany({ where: { userId, tokenHash: { not: keep } } }),
    ]);
    disconnectSessions(live?.io, userId, { keep });
    res.json({ signedOut: signedOut.count });
  });

  r.post('/me/signout-others', async (req, res) => {
    const { userId, keep } = account(req);
    const { count } = await prisma.session.deleteMany({
      where: { userId, tokenHash: { not: keep } },
    });
    disconnectSessions(live?.io, userId, { keep });
    res.json({ signedOut: count });
  });

  return r;
}
