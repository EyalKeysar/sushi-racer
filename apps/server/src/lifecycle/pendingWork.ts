/** Promises that must settle before the server may stop (result saves). */
export class PendingWork {
  private readonly running = new Set<Promise<unknown>>();

  track<T>(promise: Promise<T>): Promise<T> {
    const p = promise.finally(() => this.running.delete(p));
    this.running.add(p);
    // the caller decides about errors; this set only waits
    p.catch(() => {});
    return promise;
  }

  get size() {
    return this.running.size;
  }

  /** resolves once everything tracked so far has settled */
  async settled(): Promise<void> {
    await Promise.allSettled([...this.running]);
  }
}
