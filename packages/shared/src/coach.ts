import type { KeyAggregate } from './keyStats';
import type { Rng } from './rng';

/** Sensei: finds the keys and pairs you struggle with, and writes drills for them. */

export interface Weakness {
  item: string;
  score: number;
  errorPct: number;
  avgMs: number;
  /** how many times your usual time this item takes */
  slowFactor: number;
  reason: 'errors' | 'speed';
}

export const COACH_MIN_ATTEMPTS = 20;
export const COACH_MIN_SCORE = 5;
export const COACH_MAX_ITEMS = 5;
export const COACH_PLACEMENT_KEYS = 10;
export const DRILL_MS = 60_000;

/** timings needed before a speed means anything */
const MIN_SAMPLES = 10;
const TARGET_SHARE = 0.6;

/** Whether too little is known to coach: fewer than 10 keys typed at least 20 times. */
export function needsPlacement(items: KeyAggregate[]): boolean {
  const known = items.filter((i) => i.item.length === 1 && i.attempts >= COACH_MIN_ATTEMPTS);
  return known.length < COACH_PLACEMENT_KEYS;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const upper = sorted[mid] ?? 0;
  return sorted.length % 2 ? upper : ((sorted[mid - 1] ?? 0) + upper) / 2;
}

/** The items worth drilling, worst first. */
export function weaknesses(items: KeyAggregate[]): Weakness[] {
  // your usual speed: the median single key
  const usual = median(
    items
      .filter((i) => i.item.length === 1 && i.samples >= MIN_SAMPLES)
      .map((i) => i.totalMs / i.samples),
  );
  return items
    .filter((i) => i.attempts >= COACH_MIN_ATTEMPTS && i.samples >= MIN_SAMPLES)
    .map((i): Weakness => {
      const errorPct = (i.errors / i.attempts) * 100;
      const avgMs = i.totalMs / i.samples;
      const slowFactor = usual > 0 ? avgMs / usual : 1;
      const errors = errorPct * 2;
      const speed = Math.max(0, slowFactor - 1) * 50;
      return {
        item: i.item,
        score: errors + speed,
        errorPct,
        avgMs,
        slowFactor,
        reason: errors >= speed ? 'errors' : 'speed',
      };
    })
    .filter((w) => w.score > COACH_MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.item.localeCompare(b.item))
    .slice(0, COACH_MAX_ITEMS);
}

export function advice(w: Weakness): string {
  return w.reason === 'errors'
    ? `You miss "${w.item}" ${Math.round(w.errorPct)}% of the time. Slow down just before it.`
    : `"${w.item}" takes you ${w.slowFactor.toFixed(1)}× your usual time. Drill it until it flows.`;
}

/** Words joined by spaces, ending with one, until `minChars`; never the same word twice running. */
function drillText(minChars: number, next: (index: number, previous: string) => string): string {
  let text = '';
  let previous = '';
  for (let i = 0; text === '' || text.length < minChars; i++) {
    previous = next(i, previous);
    text += `${previous} `;
  }
  return text;
}

const other = (rng: Rng, pool: readonly string[], previous: string) => {
  const choices = pool.filter((w) => w !== previous);
  return rng.pick(choices.length ? choices : pool);
};

/** A drill where at least 60% of the words contain one of the targets (when any word does). */
export function buildDrill(
  rng: Rng,
  targets: string[],
  words: readonly string[],
  minChars: number,
): string {
  const hits = words.filter((w) => targets.some((t) => w.includes(t)));
  const hitWords = hits.length ? hits : words;
  let total = 0;
  let onTarget = 0;
  return drillText(minChars, (_, previous) => {
    // a target word whenever the share would drop below the minimum, and sometimes besides
    const due = onTarget < Math.ceil(TARGET_SHARE * (total + 1));
    const useHit = due || rng.next() < TARGET_SHARE;
    let word = other(rng, useHit ? hitWords : words, previous);
    if (word === previous) word = other(rng, words, previous);
    total++;
    if (targets.some((t) => word.includes(t))) onTarget++;
    return word;
  });
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** The same shape, preferring words that bring in letters not seen yet. */
export function placementText(rng: Rng, words: readonly string[], minChars: number): string {
  const missing = new Set(LETTERS);
  return drillText(minChars, (_, previous) => {
    const fresh = words.filter((w) => w !== previous && [...w].some((c) => missing.has(c)));
    const word = fresh.length ? rng.pick(fresh) : other(rng, words, previous);
    for (const c of word) missing.delete(c);
    return word;
  });
}
