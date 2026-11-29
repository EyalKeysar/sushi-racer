import { mergeStats, type KeyAggregate } from '@sushi/shared';
import { apiGet, apiPost } from './api';

/**
 * Typing history, wherever it lives: on the server for accounts, in this browser for guests
 * (the same shape, merged the same way).
 */

const LOCAL_KEY = 'sr.keyStats';

let signedIn = false;

function readLocal(): KeyAggregate[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as unknown;
    return Array.isArray(v)
      ? (v as KeyAggregate[]).filter(
          (s) =>
            typeof s?.item === 'string' &&
            [s.attempts, s.errors, s.totalMs, s.samples].every(Number.isFinite),
        )
      : [];
  } catch {
    return [];
  }
}

export const keyStore = {
  /** told by the identity context whose history this is */
  setSignedIn(value: boolean) {
    signedIn = value;
  },

  /** adds one game's totals; losing them is not worth an error message */
  async save(items: KeyAggregate[]): Promise<void> {
    if (items.length === 0) return;
    try {
      if (signedIn) await apiPost('/api/keystats', { items });
      else localStorage.setItem(LOCAL_KEY, JSON.stringify(mergeStats(readLocal(), items)));
    } catch {
      /* offline for a moment, or storage is full */
    }
  },

  async load(): Promise<KeyAggregate[]> {
    if (!signedIn) return readLocal();
    return (await apiGet<{ items: KeyAggregate[] }>('/api/keystats')).items;
  },

  async clear(): Promise<void> {
    if (signedIn) await apiPost('/api/keystats/clear');
    else localStorage.removeItem(LOCAL_KEY);
  },

  /** after signing up: moves what this browser collected to the new account, once */
  async uploadLocal(): Promise<void> {
    const items = readLocal();
    if (items.length === 0) return;
    try {
      await apiPost('/api/keystats', { items });
      localStorage.removeItem(LOCAL_KEY);
    } catch {
      /* kept in the browser */
    }
  },
};
