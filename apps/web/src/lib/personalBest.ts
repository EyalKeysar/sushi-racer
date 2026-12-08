/** R38 – each racer's best ranked WPM on this device, to cheer when a race beats it. */

export interface StoredBest {
  best: number;
  /** the last race counted, and the best before it, so counting a race again changes nothing */
  lastRaceId: string;
  before: number | null;
}

export interface BestOutcome {
  next: StoredBest;
  /** the best before this race, or null for the first race */
  previous: number | null;
  isNew: boolean;
}

const key = (racerId: string) => `sr.best.${racerId}`;

const isWpm = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

export function isStoredBest(v: unknown): v is StoredBest {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    isWpm(o.best) && typeof o.lastRaceId === 'string' && (o.before === null || isWpm(o.before))
  );
}

/** Counts one finished race. Pure, so the same race always gives the same answer. */
export function countRace(stored: StoredBest | null, raceId: string, wpm: number): BestOutcome {
  const previous = stored ? (stored.lastRaceId === raceId ? stored.before : stored.best) : null;
  const best = previous === null ? wpm : Math.max(previous, wpm);
  return {
    next: { best, lastRaceId: raceId, before: previous },
    previous,
    isNew: previous !== null && wpm > previous,
  };
}

export function readBest(racerId: string): StoredBest | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key(racerId)) ?? 'null');
    return isStoredBest(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeBest(racerId: string, value: StoredBest) {
  try {
    localStorage.setItem(key(racerId), JSON.stringify(value));
  } catch {
    // storage full or blocked: no cheering next time, nothing worse
  }
}
