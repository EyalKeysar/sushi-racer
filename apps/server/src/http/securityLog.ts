import { log } from '../logger';

/**
 * One security-relevant event (failed sign-in, rate limit, refused origin, admin page refused),
 * written as a warning with `security: true` so an operator can filter the log for them.
 */
export function securityEvent(event: string, data: Record<string, unknown> = {}): void {
  log.warn(`Security: ${event}`, { security: true, event, ...data });
}
