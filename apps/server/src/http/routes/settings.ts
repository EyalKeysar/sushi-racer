import { Router } from 'express';
import type { Deps } from '../../deps';

/** GET /api/settings – what this server allows. */
export function settingsRouter(deps: Deps) {
  const r = Router();
  r.get('/settings', async (_req, res) => {
    res.json(await deps.settings.get());
  });
  return r;
}
