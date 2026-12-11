import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { SESSION_COOKIE, SUSHI_KINDS } from '@sushi/shared';
import { claimGuest } from '../../auth/claimGuest';
import { userIdentity } from '../../auth/identity';
import { hashPassword, needsRehash, verifyPassword } from '../../auth/password';
import { confirmSession, createSession, deleteSession, hashToken } from '../../auth/sessions';
import type { LiveServices } from '../../app';
import type { Deps } from '../../deps';
import { disconnectSessions } from '../../realtime/disconnectSessions';
import { passwordSchema, usernameSchema, usernameTaken } from '../accountRules';
import { clearGuestCookie, clearSessionCookie, setSessionCookie } from '../cookies';
import { HttpError } from '../errors';
import { createRateLimiter } from '../rateLimit';
import { securityEvent } from '../securityLog';

const signupSchema = z
  .object({
    username: usernameSchema,
    password: passwordSchema,
    sushi: z.enum(SUSHI_KINDS).optional(),
  })
  .refine((b) => b.password.toLowerCase() !== b.username.toLowerCase(), {
    message: 'Your password cannot be your username.',
    path: ['password'],
  });

const confirmSchema = z.object({ password: z.string().min(1).max(200) });

const loginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});

const badCredentials = () => new HttpError(401, 'BAD_CREDENTIALS', 'Wrong username or password');

/** ARCH A4–A6 */
export function authRouter(deps: Deps, live?: LiveServices) {
  const { prisma, config } = deps;
  const r = Router();
  const signups = createRateLimiter({ name: 'signup', max: 5, windowMs: 10 * 60 * 1000 });
  const logins = createRateLimiter({ name: 'login', max: 10, windowMs: 5 * 60 * 1000 });
  // R13 – one address trying many names
  const loginsPerIp = createRateLimiter({
    name: 'login per address',
    max: 50,
    windowMs: 5 * 60 * 1000,
  });
  // one name tried from many addresses (a room full of machines)
  const loginsPerName = createRateLimiter({
    name: 'login per account',
    max: 30,
    windowMs: 15 * 60 * 1000,
  });
  const confirms = createRateLimiter({
    name: 'confirm password',
    max: 10,
    windowMs: 5 * 60 * 1000,
  });
  // verified against when the user doesn't exist, so both failures take as long
  const dummyHash = hashPassword('not a real password');

  const sessionToken = (cookies: unknown) =>
    (cookies as Record<string, string | undefined> | undefined)?.[SESSION_COOKIE];

  /** S01 – ends a session and the sockets that signed in with it */
  async function endSession(token: string) {
    const tokenHash = hashToken(token);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });
    await deleteSession(prisma, token);
    if (session) disconnectSessions(live?.io, session.userId, { only: tokenHash });
  }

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
    if (previous) await endSession(previous);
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
    loginsPerName.check(usernameLower);
    logins.check(key);
    loginsPerIp.hit(ip);
    loginsPerName.hit(usernameLower);
    logins.hit(key);
    const user = await prisma.user.findUnique({ where: { usernameLower } });
    const ok = await verifyPassword(body.password, user?.passwordHash ?? (await dummyHash));
    if (!user || !ok) {
      securityEvent('sign-in failed', { ip, username: usernameLower, known: !!user });
      throw badCredentials();
    }
    if (needsRehash(user.passwordHash)) {
      // the password is known right now: store it with the current, stronger settings
      const passwordHash = await hashPassword(body.password);
      await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    }
    const previous = sessionToken(req.cookies);
    if (previous) await endSession(previous);
    setSessionCookie(res, config, await createSession(prisma, user.id));
    res.json({ identity: userIdentity(user) });
  });

  /** an admin types the password again before a change (CONFIRM_PASSWORD) */
  r.post('/auth/confirm', async (req, res) => {
    const token = sessionToken(req.cookies);
    if (req.identity.kind !== 'user' || !token) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in first.');
    }
    const { password } = confirmSchema.parse(req.body);
    confirms.check(req.identity.id);
    confirms.hit(req.identity.id);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.identity.id } });
    if (!(await verifyPassword(password, user.passwordHash))) {
      securityEvent('password confirm failed', { ip: req.ip, username: user.usernameLower });
      throw new HttpError(401, 'BAD_CREDENTIALS', 'That password is wrong', {
        password: 'That password is wrong',
      });
    }
    await confirmSession(prisma, token);
    res.status(204).end();
  });

  r.post('/auth/logout', async (req, res) => {
    const token = sessionToken(req.cookies);
    if (token) await endSession(token);
    clearSessionCookie(res, config);
    clearGuestCookie(res, config); // the next /api/me starts a fresh guest
    res.status(204).end();
  });

  return r;
}
