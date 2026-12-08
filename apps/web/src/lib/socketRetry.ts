const FIRST_DELAY_MS = 1000;
const MAX_DELAY_MS = 30_000;

export interface RetryTarget {
  /** false once Socket.IO has given up (the server refused the handshake) */
  readonly active: boolean;
  connect(): unknown;
}

/**
 * R08 – Socket.IO does not retry by itself after the server refused the connection (for example
 * `NO_IDENTITY` once the guest is gone). Then ask who we are again (`refresh`, which makes a new
 * guest when needed) and connect, waiting 1 s, 2 s, 4 s … up to 30 s between tries.
 */
export function createSocketRetry(socket: RetryTarget, refresh: () => Promise<unknown>) {
  let delay = FIRST_DELAY_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    /** call on `connect_error` */
    failed() {
      if (socket.active || timer) return;
      const wait = delay;
      delay = Math.min(delay * 2, MAX_DELAY_MS);
      timer = setTimeout(() => {
        timer = null;
        void refresh()
          .catch(() => {})
          .then(() => socket.connect());
      }, wait);
    },
    /** call on `connect` */
    connected() {
      delay = FIRST_DELAY_MS;
    },
    stop() {
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}
