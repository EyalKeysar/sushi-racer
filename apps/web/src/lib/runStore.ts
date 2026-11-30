import { parseRunState, type RunState } from '@sushi/shared';
import { apiGet, apiPost } from './api';

/**
 * The unfinished Sushi Run: on the server for accounts, in this browser for guests. A run that
 * can't be read (another version, say) counts as none.
 */

const LOCAL_KEY = 'sr.run';

let signedIn = false;

function readLocal(): RunState | null {
  const text = localStorage.getItem(LOCAL_KEY);
  if (text === null) return null;
  try {
    const run = parseRunState(JSON.parse(text));
    if (run) return run;
  } catch {
    /* unreadable: dropped below */
  }
  localStorage.removeItem(LOCAL_KEY);
  return null;
}

/** saves are sent one after another, so an older one can't overtake a newer one */
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(send: () => Promise<T>): Promise<T> {
  const next = queue.then(send, send);
  queue = next.catch(() => {});
  return next;
}

export const runStore = {
  setSignedIn(value: boolean) {
    signedIn = value;
  },

  async load(): Promise<RunState | null> {
    if (!signedIn) return readLocal();
    const { run } = await apiGet<{ run: unknown }>('/api/run');
    return parseRunState(run);
  },

  /** rejects if the server could not be reached */
  async save(run: RunState): Promise<void> {
    if (!signedIn) {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(run));
      return;
    }
    await inTurn(() => apiPost('/api/run', { run }));
  },

  async clear(): Promise<void> {
    if (!signedIn) {
      localStorage.removeItem(LOCAL_KEY);
      return;
    }
    await inTurn(() => apiPost('/api/run/clear'));
  },

  /** after signing up: the guest's run moves into the new account */
  async uploadLocal(): Promise<void> {
    const run = readLocal();
    if (!run) return;
    try {
      await inTurn(() => apiPost('/api/run', { run }));
      localStorage.removeItem(LOCAL_KEY);
    } catch {
      /* it stays here; nothing is lost */
    }
  },
};
