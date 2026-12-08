import { createRateLimiter, type RateLimiter } from '../http/rateLimit';

/** R13 – how many rooms and raids one player may open per minute */
export const TABLES_PER_MINUTE = 10;

/** Shared by every socket, so a player cannot get around the limit with more tabs. */
export interface CreateLimits {
  /** counts one new table for this player; throws `RATE_LIMITED` past the limit */
  table(playerKey: string): void;
}

export function createCreateLimits(): CreateLimits {
  const tables: RateLimiter = createRateLimiter({
    max: TABLES_PER_MINUTE,
    windowMs: 60 * 1000,
    message: 'You opened a lot of tables just now. Wait a minute and try again.',
  });
  return {
    table(playerKey) {
      tables.check(playerKey);
      tables.hit(playerKey);
    },
  };
}
