import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { SESSION_COOKIE, SUSHI_KINDS } from '@sushi/shared';
import { claimGuest } from '../../auth/claimGuest';
import { userIdentity } from '../../auth/identity';
import { hashPassword, verifyPassword } from '../../auth/password';
import { createSession, deleteSession } from '../../auth/sessions';
import type { Deps } from '../../deps';
import { passwordSchema, usernameSchema, usernameTaken } from '../accountRules';
import { clearGuestCookie, clearSessionCookie, setSessionCookie } from '../cookies';
import { HttpError } from '../errors';
import { createRateLimiter } from '../rateLimit';

const signupSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  sushi: z.enum(SUSHI_KINDS).optional(),
});

const loginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});

const badCredentials = () => new HttpError(401, 'BAD_CREDENTIALS', 'Wrong username or password');

/** ARCH A4–A6 */
export function authRouter(deps: Deps) {
  const { prisma, config } = deps;
  const r = Router();
  const signups = createRateLimiter({ max: 5, windowMs: 10 * 60 * 1000 });
  const logins = createRateLimiter({ max: 10, windowMs: 5 * 60 * 1000 });
  // R13 – one address trying many names
  const loginsPerIp = createRateLimiter({ max: 50, windowMs: 5 * 60 * 1000 });
  // verified against when the user doesn't exist, so both failures take as long
  const dummyHash = hashPassword('not a real password');

  const sessionToken = (cookies: unknown) =>
    (cookies as Record<string, string | undefined> | undefined)?.[SESSION_COOKIE];

  r.post('/auth/signup', async (req, res) => {
    if (!(await deps.settings.get()).registrationOpen) {
      throw new HttpError(403, 'FORBIDDEN', 'Sign-ups are closed on this server.');
    }
    const ip = req.ip ?? 'unknown';
    signups.check(ip);
    const body = signupSchema.parse(req.body);
    const usernameLower = body.username.toLowerCase();
    if (await prisma.user.findUnique({ where: { usernameLower } })) throw usernameTaken();
    const passwordHash = await hashPassword(body.password);
    const guestId = req.identity.kind === 'guest' ? req.identity.id : null;
    const sushi = body.sushi ?? req.identity.sushi;

    const created = await prisma
      .$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { username: body.username, usernameLower, passwordHash, sushi },
        });
        const claimedResults = guestId ? await claimGuest(tx, guestId, user) : 0;
        const token = await createSession(tx, user.id);
        return { user, claimedResults, token };
      })
      .catch((err: unknown) => {
        // two signups for the same name at once: the unique index wins
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw usernameTaken();
        }
        throw err;
      });

    signups.hit(ip);
    const previous = sessionToken(req.cookies);
    if (previous) await deleteSession(prisma, previous);
    setSessionCookie(res, config, created.token);
    clearGuestCookie(res, config);
    res.status(201).json({
      identity: userIdentity(created.user),
      claimedResults: created.claimedResults,
    });
  });

  r.post('/auth/login', async (req, res) => {
    const body = loginSchema.parse(req.body);
    const usernameLower = body.username.toLowerCase();
    const key = `${req.ip ?? 'unknown'}|${usernameLower}`;
    const ip = req.ip ?? 'unknown';
    loginsPerIp.check(ip);
    logins.check(key);
    loginsPerIp.hit(ip);
    logins.hit(key);
    const user = await prisma.user.findUnique({ where: { usernameLower } });
    const ok = await verifyPassword(body.password, user?.passwordHash ?? (await dummyHash));
    if (!user || !ok) throw badCredentials();
    const previous = sessionToken(req.cookies);
    if (previous) await deleteSession(prisma, previous);
    setSessionCookie(res, config, await createSession(prisma, user.id));
    res.json({ identity: userIdentity(user) });
  });

  r.post('/auth/logout', async (req, res) => {
    const token = sessionToken(req.cookies);
    if (token) await deleteSession(prisma, token);
    clearSessionCookie(res, config);
    clearGuestCookie(res, config); // the next /api/me starts a fresh guest
    res.status(204).end();
  });

  return r;
}
