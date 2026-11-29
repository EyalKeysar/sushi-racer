import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { ADMIN_PAGE_SIZE, type AdminUsersDTO } from '@sushi/shared';
import { writeAudit } from '../../../admin/audit';
import type { LiveServices } from '../../../app';
import { hashPassword } from '../../../auth/password';
import type { Deps } from '../../../deps';
import { forgetUser } from '../../../race/raceAdmin';
import { clearLeaderboardCache } from '../../../stats/leaderboard';
import { HttpError, notFound } from '../../errors';
import { passwordSchema, usernameSchema, usernameTaken } from '../../accountRules';
import { listQuery } from './query';

const passwordBody = z.object({ password: passwordSchema });
const renameBody = z.object({ username: usernameSchema });
const deleteBody = z.object({ confirmUsername: z.string().max(100) });

/** Player accounts. */
export function adminUsersRouter(deps: Deps, live?: LiveServices) {
  const { prisma } = deps;
  const r = Router();

  async function userOrFail(id: unknown) {
    const userId = z.string().max(100).parse(id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw notFound('No such player');
    return user;
  }

  /** drops every open connection of an account; its pages then ask who they are again */
  function disconnect(userId: string) {
    for (const socket of live?.io.sockets.sockets.values() ?? []) {
      const who = socket.data.identity;
      if (who.kind === 'user' && who.id === userId) socket.disconnect(true);
    }
  }

  r.get('/users', async (req, res) => {
    const { q, page } = listQuery.parse(req.query);
    const where = q ? { usernameLower: { contains: q.toLowerCase() } } : {};
    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { usernameLower: 'asc' },
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
        include: { _count: { select: { results: true } } },
      }),
    ]);
    const body: AdminUsersDTO = {
      total,
      users: users.map((u) => ({
        id: u.id,
        username: u.username,
        role: u.role === 'admin' ? 'admin' : 'player',
        createdAt: u.createdAt.toISOString(),
        races: u._count.results,
      })),
    };
    res.json(body);
  });

  r.post('/users/:id/password', async (req, res) => {
    const { password } = passwordBody.parse(req.body);
    const user = await userOrFail(req.params.id);
    const passwordHash = await hashPassword(password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);
    disconnect(user.id);
    await writeAudit(prisma, req.identity.id, 'user.password', user.username);
    res.json({ ok: true });
  });

  r.post('/users/:id/signout', async (req, res) => {
    const user = await userOrFail(req.params.id);
    await prisma.session.deleteMany({ where: { userId: user.id } });
    disconnect(user.id);
    await writeAudit(prisma, req.identity.id, 'user.signout', user.username);
    res.json({ ok: true });
  });

  r.post('/users/:id/rename', async (req, res) => {
    const { username } = renameBody.parse(req.body);
    const user = await userOrFail(req.params.id);
    await prisma.user
      .update({
        where: { id: user.id },
        data: { username, usernameLower: username.toLowerCase() },
      })
      .catch((err: unknown) => {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw usernameTaken();
        }
        throw err;
      });
    clearLeaderboardCache();
    await writeAudit(prisma, req.identity.id, 'user.rename', `${user.username} → ${username}`);
    res.json({ ok: true });
  });

  r.post('/users/:id/delete', async (req, res) => {
    const { confirmUsername } = deleteBody.parse(req.body);
    const user = await userOrFail(req.params.id);
    if (user.id === req.identity.id) {
      throw new HttpError(409, 'BAD_STATE', "You can't delete your own account.");
    }
    if (confirmUsername !== user.username) {
      throw new HttpError(400, 'VALIDATION', 'The username does not match.');
    }
    if (live) forgetUser(live.manager, user.id);
    // results keep their name; the database clears their link to the account
    await prisma.$transaction([
      prisma.dailyAttempt.updateMany({ where: { userId: user.id }, data: { userId: null } }),
      prisma.user.delete({ where: { id: user.id } }),
    ]);
    disconnect(user.id);
    clearLeaderboardCache();
    await writeAudit(prisma, req.identity.id, 'user.delete', user.username);
    res.json({ ok: true });
  });

  return r;
}
