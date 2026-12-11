import { createRateLimiter, type RateLimiter } from '../http/rateLimit';

/** R13 – how many rooms and raids one player may open per minute */
export const TABLES_PER_MINUTE = 10;

/** S03 – how many rooms and raids one player may try to join per minute, failed tries included */
export const JOINS_PER_MINUTE = 30;

/** Shared by every socket, so a player cannot get around the limit with more tabs. */
export interface CreateLimits {
  /** counts one new table for this player; throws `RATE_LIMITED` past the limit */
  table(playerKey: string): void;
  /** counts one try to join a room or a raid (guessing codes looks like many); throws past it */
  join(playerKey: string): void;
}

export function createCreateLimits(now?: () => number): CreateLimits {
  const tables: RateLimiter = createRateLimiter({
    name: 'tables',
    now,
    max: TABLES_PER_MINUTE,
    windowMs: 60 * 1000,
    message: 'You opened a lot of tables just now. Wait a minute and try again.',
  });
  const joins: RateLimiter = createRateLimiter({
    name: 'joins',
    now,
    max: JOINS_PER_MINUTE,
    windowMs: 60 * 1000,
    message: 'Too many tries. Wait a minute.',
  });
  return {
    table(playerKey) {
      tables.check(playerKey);
      tables.hit(playerKey);
    },
    join(playerKey) {
      joins.check(playerKey);
      joins.hit(playerKey);
    },
  };
}
