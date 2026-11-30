import type { PassageDTO, SushiKind } from './types';

/** `YYYY-MM-DD` in local time (the server's day decides the Daily Special). */
export function localDay(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function previousDay(day: string): string {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  // noon, so a daylight-saving change cannot move the date
  return localDay(new Date(y, m - 1, d - 1, 12));
}

/** epoch ms of the next local midnight */
export function nextMidnight(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
}

function fnv1a(s: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** The seed of the day's Sushi Run: the same for everyone. */
export const dailyRunSeed = (day: string) => fnv1a(`run:${day}`);

/** The day's passage from the pool (active passage ids, sorted). */
export function pickDaily(day: string, sortedIds: readonly string[]): string {
  const id = sortedIds[fnv1a(day) % sortedIds.length];
  if (id === undefined) throw new Error('No passages to pick from');
  return id;
}

/** Consecutive finished days ending today, or yesterday while today is still open. */
export function streak(finishedDays: readonly string[], today: string): number {
  const done = new Set(finishedDays);
  let day = done.has(today) ? today : previousDay(today);
  let n = 0;
  while (done.has(day)) {
    n++;
    day = previousDay(day);
  }
  return n;
}

/** The longest run of finished days in a row, ever. */
export function longestStreak(finishedDays: readonly string[]): number {
  const done = new Set(finishedDays);
  let best = 0;
  for (const last of done) {
    let day = last;
    let n = 0;
    while (done.has(day)) {
      n++;
      day = previousDay(day);
    }
    best = Math.max(best, n);
  }
  return best;
}

export interface DailyResultDTO {
  wpm: number;
  accuracy: number;
  durationMs: number;
}

/** GET /api/daily – never includes the text */
export interface DailyStatusDTO {
  date: string;
  status: 'none' | 'started' | 'finished';
  result: (DailyResultDTO & { rank: number }) | null;
  streak: number;
  /** epoch ms of the next local midnight on the server */
  resetsAt: number;
}

export interface DailyStartDTO {
  date: string;
  passage: PassageDTO;
}

export interface DailyFinishDTO {
  result: DailyResultDTO;
  rank: number;
  streak: number;
  unlocked: string[];
}

export interface DailyBoardRow {
  rank: number;
  username: string;
  sushi: SushiKind;
  wpm: number;
  accuracy: number;
}

export interface DailyBoardDTO {
  date: string;
  rows: DailyBoardRow[];
  you: DailyBoardRow | null;
}
