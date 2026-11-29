/**
 * Typing history. An item is one key (`"q"`) or one pair of characters (`"th"`), lowercase. Only
 * totals are kept, never a record of individual keystrokes.
 */

export interface KeyAggregate {
  item: string;
  attempts: number;
  errors: number;
  totalMs: number;
  /** how many timings `totalMs` adds up */
  samples: number;
}

/** past this many attempts, older typing counts for less */
export const KEYSTAT_CAP = 500;
export const KEYSTAT_DECAY = 0.9;
/** a longer gap between characters is a pause, not typing speed */
export const KEYSTAT_MAX_GAP_MS = 2000;
export const KEYSTAT_MAX_ITEMS = 600;

/** Adds new totals to the stored ones, fading all four while there are over `KEYSTAT_CAP`. */
export function mergeStat(old: KeyAggregate | null, add: KeyAggregate): KeyAggregate {
  const sum = {
    item: add.item,
    attempts: (old?.attempts ?? 0) + add.attempts,
    errors: (old?.errors ?? 0) + add.errors,
    totalMs: (old?.totalMs ?? 0) + add.totalMs,
    samples: (old?.samples ?? 0) + add.samples,
  };
  while (sum.attempts > KEYSTAT_CAP) {
    sum.attempts *= KEYSTAT_DECAY;
    sum.errors *= KEYSTAT_DECAY;
    sum.totalMs *= KEYSTAT_DECAY;
    sum.samples *= KEYSTAT_DECAY;
  }
  return sum;
}

/** Merges a batch of totals into a list, one entry per item. */
export function mergeStats(old: KeyAggregate[], add: KeyAggregate[]): KeyAggregate[] {
  const byItem = new Map(old.map((s) => [s.item, s]));
  for (const s of add) byItem.set(s.item, mergeStat(byItem.get(s.item) ?? null, s));
  return [...byItem.values()];
}
