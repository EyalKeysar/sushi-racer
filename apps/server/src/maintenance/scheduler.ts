import { errText } from '../race/gameTimers';
import { log } from '../logger';

export interface Job {
  name: string;
  /** first run this long after start */
  firstAfterMs: number;
  everyMs: number;
  run: () => Promise<unknown>;
}

/**
 * Runs background jobs (R05 cleanup, R06 backups) on timers that never keep the process alive.
 * A failing job is logged and tried again next time. Returns a function that stops them all.
 */
export function startJobs(jobs: Job[]): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  let stopped = false;
  for (const job of jobs) {
    const go = () => {
      if (stopped) return;
      job
        .run()
        .then((result) => log.info(`Job done: ${job.name}`, { result }))
        .catch((err: unknown) => log.error(`Job failed: ${job.name}`, { err: errText(err) }))
        .finally(() => {
          if (stopped) return;
          const t = setTimeout(go, job.everyMs);
          t.unref();
          timers.push(t);
        });
    };
    const first = setTimeout(go, job.firstAfterMs);
    first.unref();
    timers.push(first);
  }
  return () => {
    stopped = true;
    for (const t of timers) clearTimeout(t);
  };
}
