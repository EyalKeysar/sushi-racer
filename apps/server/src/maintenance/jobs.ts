import { AUTO_PREFIX, backupDatabase, lastAutoBackupAt, pruneAutoBackups } from '../admin/backup';
import type { Deps } from '../deps';
import { cleanUp } from './cleanup';
import type { Job } from './scheduler';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** the server's background jobs */
export function maintenanceJobs(deps: Pick<Deps, 'prisma' | 'config'>, now = Date.now()): Job[] {
  const jobs: Job[] = [
    {
      name: 'cleanup',
      firstAfterMs: MINUTE,
      everyMs: 6 * HOUR,
      run: () => cleanUp(deps.prisma),
    },
  ];
  const { BACKUP_DIR, SR_BACKUP_EVERY_HOURS, SR_BACKUP_KEEP } = deps.config;
  if (SR_BACKUP_EVERY_HOURS > 0) {
    const everyMs = SR_BACKUP_EVERY_HOURS * HOUR;
    // after a restart, wait only for what is left of the interval (at least 2 minutes)
    const last = lastAutoBackupAt(BACKUP_DIR)?.getTime() ?? 0;
    jobs.push({
      name: 'backup',
      firstAfterMs: Math.max(2 * MINUTE, last + everyMs - now),
      everyMs,
      run: async () => {
        const file = await backupDatabase(deps.prisma, BACKUP_DIR, new Date(), AUTO_PREFIX);
        return { file, deleted: pruneAutoBackups(BACKUP_DIR, SR_BACKUP_KEEP).length };
      },
    });
  }
  return jobs;
}
