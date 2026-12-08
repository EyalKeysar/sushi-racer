type Handle = ReturnType<typeof setTimeout>;

/**
 * The timers of one game (a race or a raid). Each callback runs inside `try/catch`: an error
 * goes to `onError` instead of stopping the whole process, so one broken game ends alone.
 */
export class GameTimers {
  private readonly timeouts = new Set<Handle>();
  private readonly intervals = new Set<Handle>();

  constructor(private readonly onError: (err: unknown) => void) {}

  /** run `fn` once after `ms` (negative waits count as 0) */
  later(ms: number, fn: () => void): Handle {
    const handle = setTimeout(
      () => {
        this.timeouts.delete(handle);
        this.run(fn);
      },
      Math.max(0, ms),
    );
    this.timeouts.add(handle);
    return handle;
  }

  /** run `fn` every `ms` until cancelled */
  every(ms: number, fn: () => void): Handle {
    const handle = setInterval(() => this.run(fn), ms);
    this.intervals.add(handle);
    return handle;
  }

  cancel(handle: Handle | null | undefined) {
    if (!handle) return;
    if (this.timeouts.delete(handle)) clearTimeout(handle);
    if (this.intervals.delete(handle)) clearInterval(handle);
  }

  clear() {
    for (const h of this.timeouts) clearTimeout(h);
    for (const h of this.intervals) clearInterval(h);
    this.timeouts.clear();
    this.intervals.clear();
  }

  /** timers still pending */
  get size() {
    return this.timeouts.size + this.intervals.size;
  }

  private run(fn: () => void) {
    try {
      fn();
    } catch (err) {
      this.onError(err);
    }
  }
}

/** the stack of an error, or its text, for the log */
export const errText = (err: unknown) =>
  err instanceof Error ? (err.stack ?? err.message) : String(err);
