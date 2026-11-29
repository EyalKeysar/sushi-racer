import { Router } from 'express';
import { z } from 'zod';
import { canEquip, parseLoadout, SUSHI_KINDS } from '@sushi/shared';
import { userIdentity } from '../../auth/identity';
import { isAdmin } from '../../auth/requireAdmin';
import type { Deps } from '../../deps';
import { HttpError } from '../errors';

const patchSchema = z.object({ sushi: z.enum(SUSHI_KINDS) });
const item = z.string().max(40).optional();
const loadoutSchema = z.object({
  loadout: z.object({ skin: item, accessory: item, plate: item, belt: item, trail: item }).strict(),
});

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

  r.post('/me/loadout', async (req, res) => {
    if (req.identity.kind !== 'user') {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to wear your unlocks.');
    }
    const asked = loadoutSchema.parse(req.body).loadout;
    const loadout = parseLoadout(asked);
    const wanted = Object.values(asked).filter((v) => v !== undefined).length;
    if (Object.keys(loadout).length !== wanted) {
      throw new HttpError(400, 'VALIDATION', 'There is no such item.');
    }
    const userId = req.identity.id;
    const unlocks = await deps.prisma.unlock.findMany({
      where: { userId },
      select: { achievementId: true },
    });
    const ids = unlocks.map((u) => u.achievementId);
    if (!canEquip(loadout, ids)) {
      throw new HttpError(403, 'FORBIDDEN', "You haven't unlocked that yet.");
    }
    const user = await deps.prisma.user.update({
      where: { id: userId },
      data: { loadout: JSON.stringify(loadout) },
    });
    res.json({ identity: userIdentity(user) });
  });

  return r;
}
