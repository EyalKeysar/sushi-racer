import { Router } from 'express';
import type { LiveServices } from '../../../app';
import type { Deps } from '../../../deps';
import { adminLiveRouter } from './live';
import { adminPassagesRouter } from './passages';
import { adminServerRouter } from './server';
import { adminUsersRouter } from './users';

/**
 * Everything under /api/admin. Mount it behind `requireAdmin`. Every POST writes an audit row.
 * Without the live services, the routes that need them do not exist.
 */
export function adminRouter(deps: Deps, live?: LiveServices) {
  const r = Router();
  if (live) r.use(adminLiveRouter(deps, live));
  r.use(adminUsersRouter(deps, live));
  r.use(adminPassagesRouter(deps));
  r.use(adminServerRouter(deps));
  return r;
}
