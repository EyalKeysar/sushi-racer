import { Router } from 'express';
import type { LiveServices } from '../../../app';
import { requireConfirmed } from '../../../auth/requireConfirmed';
import type { Deps } from '../../../deps';
import { adminLiveRouter } from './live';
import { adminPassagesRouter } from './passages';
import { adminServerRouter } from './server';
import { adminUsersRouter } from './users';

/**
 * Everything under /api/admin. Mount it behind `requireAdmin`. Every POST writes an audit row.
 * Without the live services, the routes that need them do not exist. Changes outside the live
 * room (players, passages, settings, backups) need the password typed in the last 15 minutes.
 */
export function adminRouter(deps: Deps, live?: LiveServices) {
  const r = Router();
  if (live) r.use(adminLiveRouter(deps, live));
  r.use(requireConfirmed(deps));
  r.use(adminUsersRouter(deps, live));
  r.use(adminPassagesRouter(deps));
  r.use(adminServerRouter(deps));
  return r;
}
