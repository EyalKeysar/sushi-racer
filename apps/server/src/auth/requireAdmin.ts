import type { PrismaClient } from '@prisma/client';
import type { RequestHandler } from 'express';
import type { Identity } from '@sushi/shared';
import type { Deps } from '../deps';
import { notFound } from '../http/errors';

/** Read from the database every time, so a change of role applies at once. */
export async function isAdmin(prisma: PrismaClient, identity: Identity): Promise<boolean> {
  if (identity.kind !== 'user') return false;
  const user = await prisma.user.findUnique({
    where: { id: identity.id },
    select: { role: true },
  });
  return user?.role === 'admin';
}

/** For admin routes: to everyone else they do not exist. Needs the identity middleware. */
export function requireAdmin(deps: Deps): RequestHandler {
  return async (req, _res, next) => {
    try {
      next((await isAdmin(deps.prisma, req.identity)) ? undefined : notFound());
    } catch (err) {
      next(err);
    }
  };
}
