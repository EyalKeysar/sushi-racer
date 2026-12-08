import type { ServerNotice } from '@sushi/shared';
import { log } from '../logger';
import type { Closing } from './closing';
import type { PendingWork } from './pendingWork';

/** D2 – the longest a shutdown waits for running games */
export const SHUTDOWN_WAIT_MS = 20_000;
const POLL_MS = 250;

export const CLOSING_MESSAGE = 'The kitchen is closing for a moment. Finish your race!';

export interface ShutdownParts {
  closing: Closing;
  pending: PendingWork;
  /** races counting down or running, plus raid fights */
  gamesRunning: () => number;
  /** tell every connected player */
  announce: (notice: ServerNotice) => void;
  /** stop the games, sockets, HTTP and database */
  close: () => Promise<void>;
  maxWaitMs?: number;
  now?: () => number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * R03 – stop gracefully: refuse new games, warn players, wait for running games and their result
 * saves (at most `maxWaitMs`), then close everything. Returns whether everything finished in time.
 */
export async function shutDown(parts: ShutdownParts): Promise<'drained' | 'timeout'> {
  const now = parts.now ?? Date.now;
  const maxWaitMs = parts.maxWaitMs ?? SHUTDOWN_WAIT_MS;
  const deadline = now() + maxWaitMs;
  parts.closing.begin();
  parts.announce({ message: CLOSING_MESSAGE, expiresAt: deadline + 60_000 });

  let outcome: 'drained' | 'timeout' = 'timeout';
  while (now() < deadline) {
    if (parts.gamesRunning() === 0) {
      const left = deadline - now();
      const saved = await Promise.race([
        parts.pending.settled().then(() => true),
        sleep(Math.max(0, left)).then(() => false),
      ]);
      if (saved) outcome = 'drained';
      break;
    }
    await sleep(POLL_MS);
  }
  log.info('Stopping', { outcome, gamesRunning: parts.gamesRunning(), saves: parts.pending.size });
  await parts.close();
  return outcome;
}
