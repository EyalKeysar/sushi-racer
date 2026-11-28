import { TIME_LIMIT_MAX_MS, TIME_LIMIT_MIN_MS, TIME_LIMIT_PER_CHAR_MS } from './constants';
import type { RacerDTO } from './types';

/** Words per minute, a "word" being 5 characters. */
export function wpm(chars: number, ms: number): number {
  return ms <= 0 ? 0 : chars / 5 / (ms / 60000);
}

export function accuracy(correct: number, total: number): number {
  return total === 0 ? 100 : (correct / total) * 100;
}

export function progressPct(chars: number, len: number): number {
  return len === 0 ? 0 : (chars / len) * 100;
}

export function timeLimitMs(len: number): number {
  return Math.min(TIME_LIMIT_MAX_MS, Math.max(TIME_LIMIT_MIN_MS, len * TIME_LIMIT_PER_CHAR_MS));
}

export function points(len: number, finalWpm: number): number {
  return Math.round((len / 5) * (finalWpm / 60));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function group(r: RacerDTO): number {
  if (r.status === 'FINISHED') return 0;
  if (r.status === 'DNF') return 2;
  return 1; // still racing / waiting
}

/** PRD §5.4: finishers by place, then still-racing by progress, then DNF by progress, ties by slot. */
export function sortRacersForResults<T extends RacerDTO>(racers: readonly T[]): T[] {
  return [...racers].sort((a, b) => {
    const g = group(a) - group(b);
    if (g !== 0) return g;
    if (group(a) === 0) return (a.place ?? Infinity) - (b.place ?? Infinity) || a.slot - b.slot;
    return b.progressChars - a.progressChars || a.slot - b.slot;
  });
}
