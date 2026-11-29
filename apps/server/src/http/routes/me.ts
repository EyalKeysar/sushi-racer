import { Router } from 'express';
import { z } from 'zod';
import { SUSHI_KINDS } from '@sushi/shared';
import { isAdmin } from '../../auth/requireAdmin';
import type { Deps } from '../../deps';

const patchSchema = z.object({ sushi: z.enum(SUSHI_KINDS) });

export function meRouter(deps: Deps) {
  const r = Router();

  r.get('/me', async (req, res) => {
    res.json({ identity: req.identity, isAdmin: await isAdmin(deps.prisma, req.identity) });
  });

  r.patch('/me', async (req, res) => {
    const { sushi } = patchSchema.parse(req.body);
    if (req.identity.kind === 'user') {
      await deps.prisma.user.update({ where: { id: req.identity.id }, data: { sushi } });
    } else {
      await deps.prisma.guest.update({ where: { id: req.identity.id }, data: { sushi } });
    }
    res.json({ identity: { ...req.identity, sushi } });
  });

  return r;
}
