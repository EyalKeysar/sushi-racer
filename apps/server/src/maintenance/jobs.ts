import type { Deps } from '../deps';
import { cleanUp } from './cleanup';
import type { Job } from './scheduler';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** the server's background jobs */
export function maintenanceJobs(deps: Pick<Deps, 'prisma'>): Job[] {
  return [
    {
      name: 'cleanup',
      firstAfterMs: MINUTE,
      everyMs: 6 * HOUR,
      run: () => cleanUp(deps.prisma),
    },
  ];
}
