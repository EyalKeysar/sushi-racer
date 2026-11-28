import { Router } from 'express';
import type { Deps } from '../../deps';
import { getProfile } from '../../stats/profile';
import { notFound } from '../errors';

/** ARCH A9 – GET /api/users/:username */
export function usersRouter(deps: Deps) {
  const r = Router();
  r.get('/users/:username', async (req, res) => {
    const profile = await getProfile(deps.prisma, req.params.username);
    if (!profile) throw notFound('No such racer');
    res.json({ profile });
  });
  return r;
}
