import { HttpError } from './errors';
import { securityEvent } from './securityLog';

export interface RateLimiter {
  /** throws 429 when the key has used up its window */
  check(key: string): void;
  /** count one use of the key */
  hit(key: string): void;
}

/** In-memory fixed-window limiter (single process, ARCH A2). */
export function createRateLimiter(opts: {
  /** names the limiter in the security log */
  name?: string;
  max: number;
  windowMs: number;
  message?: string;
  now?: () => number;
}): RateLimiter {
  const now = opts.now ?? Date.now;
  const windows = new Map<string, { count: number; resetAt: number }>();

  function current(key: string) {
    const w = windows.get(key);
    if (w && w.resetAt > now()) return w;
    windows.delete(key);
    return undefined;
  }

  return {
    check(key) {
      if ((current(key)?.count ?? 0) >= opts.max) {
        securityEvent('rate limited', { limiter: opts.name ?? 'unnamed', key });
        throw new HttpError(
          429,
          'RATE_LIMITED',
          opts.message ?? 'Too many attempts. Try again in a few minutes.',
        );
      }
    },
    hit(key) {
      const w = current(key);
      if (w) {
        w.count++;
        return;
      }
      // drop stale entries now and then so the map can't grow forever
      if (windows.size > 1000) for (const k of windows.keys()) current(k);
      windows.set(key, { count: 1, resetAt: now() + opts.windowMs });
    },
  };
}
