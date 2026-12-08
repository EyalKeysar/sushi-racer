import { log } from '../logger';
import { errText } from './gameTimers';

/**
 * R21 – one "close it if nobody comes back" timer per key (a room or a raid table). Arming an
 * armed key does nothing, so the first quiet moment counts, not the latest.
 */
export class IdleTimers<K> {
  private readonly timers = new Map<K, ReturnType<typeof setTimeout>>();

  constructor(
    private readonly onError: (err: unknown) => void = (err) =>
      log.error('Idle timer failed', { err: errText(err) }),
  ) {}

  arm(key: K, ms: number, fn: () => void) {
    if (this.timers.has(key)) return;
    const timer = setTimeout(() => {
      this.timers.delete(key);
      try {
        fn();
      } catch (err) {
        this.onError(err);
      }
    }, ms);
    this.timers.set(key, timer);
  }

  disarm(key: K) {
    const timer = this.timers.get(key);
    if (timer) clearTimeout(timer);
    this.timers.delete(key);
  }

  armed(key: K) {
    return this.timers.has(key);
  }

  clearAll() {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  get size() {
    return this.timers.size;
  }
}
