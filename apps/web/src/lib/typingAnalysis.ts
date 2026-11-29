import { indentMask, KEYSTAT_MAX_GAP_MS, wpm, type KeyAggregate } from '@sushi/shared';

/**
 * DESIGN §4.12 – post-race typing report: per-word speed heatmap and per-key keyboard stats.
 * Pure functions; the data is recorded locally by useTypingEngine (nothing is sent to the server).
 */

export interface TypingRecording {
  /** reachedAt[i] = ms since GO when passage char i was first typed correctly */
  reachedAt: number[];
  /** attempts per expected character (only keystrokes typed while the input had no error) */
  attempts: Map<string, { attempts: number; errors: number }>;
  /** the same per pair (previous character + expected), lowercase */
  pairs: Map<string, { attempts: number; errors: number }>;
}

export function newRecording(): TypingRecording {
  return { reachedAt: [], attempts: new Map(), pairs: new Map() };
}

type Tally = Map<string, { attempts: number; errors: number }>;

function count(tally: Tally, item: string, correct: boolean) {
  const cur = tally.get(item) ?? { attempts: 0, errors: 0 };
  cur.attempts += 1;
  if (!correct) cur.errors += 1;
  tally.set(item, cur);
}

export function recordAttempt(rec: TypingRecording, expected: string, correct: boolean) {
  count(rec.attempts, expected, correct);
}

/** a pair of characters, or null when either is a space or a newline */
function pairOf(previous: string | undefined, expected: string): string | null {
  const pair = `${previous ?? ''}${expected}`;
  return pair.length === 2 && !/[ \n]/.test(pair) ? pair.toLowerCase() : null;
}

export function recordPair(
  rec: TypingRecording,
  previous: string | undefined,
  expected: string,
  correct: boolean,
) {
  const pair = pairOf(previous, expected);
  if (pair) count(rec.pairs, pair, correct);
}

/** One game's totals per key and per pair, for the typing history. */
export function aggregateTyping(text: string, rec: TypingRecording): KeyAggregate[] {
  const out = new Map<string, KeyAggregate>();
  const entry = (item: string) => {
    let e = out.get(item);
    if (!e) out.set(item, (e = { item, attempts: 0, errors: 0, totalMs: 0, samples: 0 }));
    return e;
  };
  for (const tally of [rec.attempts, rec.pairs]) {
    for (const [item, c] of tally) {
      const e = entry(item.toLowerCase());
      e.attempts += c.attempts;
      e.errors += c.errors;
    }
  }
  const time = (item: string, ms: number) => {
    const e = entry(item);
    e.totalMs += ms;
    e.samples += 1;
  };
  for (let i = 1; i < rec.reachedAt.length; i++) {
    const char = text[i];
    const ms = (rec.reachedAt[i] ?? NaN) - (rec.reachedAt[i - 1] ?? NaN);
    // unknown, instant (filled-in indentation) and paused gaps say nothing about speed
    if (char === undefined || !(ms > 0 && ms <= KEYSTAT_MAX_GAP_MS)) continue;
    time(char.toLowerCase(), ms);
    const pair = pairOf(text[i - 1], char);
    if (pair) time(pair, ms);
  }
  return [...out.values()];
}

/** Mark chars up to (excluding) `progress` as reached at `t`, first time only. */
export function recordProgress(rec: TypingRecording, progress: number, t: number) {
  while (rec.reachedAt.length < progress) rec.reachedAt.push(t);
}

/** The recording without code indentation, which the typist never types. */
export function typedOnly(text: string, rec: TypingRecording): TypingRecording {
  const indent = indentMask(text);
  return { ...rec, reachedAt: rec.reachedAt.filter((_, i) => !indent[i]) };
}

// ---------- word speeds ----------

export interface WordSpeed {
  start: number;
  /** exclusive, without the trailing space */
  end: number;
  word: string;
  wpm: number;
}

export function wordSpeeds(text: string, reachedAt: number[]): WordSpeed[] {
  const out: WordSpeed[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const start = m.index;
    const end = start + m[0].length;
    const done = reachedAt[end - 1];
    if (done === undefined) break;
    const from = start > 0 ? (reachedAt[start - 1] ?? 0) : 0;
    // unknown timing (resumed after a reload) → leave the word uncoloured
    if (!Number.isFinite(done) || !Number.isFinite(from)) continue;
    const ms = Math.max(1, done - from);
    out.push({ start, end, word: m[0], wpm: m[0].length / 5 / (ms / 60000) });
  }
  return out;
}

// ---------- speed over time ----------

export const SPEED_WINDOW_MS = 3000;

export interface SpeedPoint {
  /** ms since GO */
  t: number;
  wpm: number;
}

export interface SpeedSeries {
  points: SpeedPoint[];
  /** average WPM over the whole recorded span */
  average: number;
  startMs: number;
  endMs: number;
}

/**
 * Speed over the last SPEED_WINDOW_MS, sampled from 1 s after the start to the finish (at most
 * about 100 samples). After a reload only the part typed since then has timing.
 */
export function speedSeries(reachedAt: number[], maxPoints = 100): SpeedSeries | null {
  const known = reachedAt.filter((t) => Number.isFinite(t));
  const resumed = known.length < reachedAt.length;
  // after a reload, the first timed character marks the start and is not counted
  const startMs = resumed ? (known[0] ?? 0) : 0;
  const typed = resumed ? known.slice(1) : known;
  const endMs = typed[typed.length - 1];
  if (endMs === undefined || endMs <= startMs) return null;

  const step = Math.max(500, Math.ceil((endMs - startMs) / maxPoints));
  const times: number[] = [];
  for (let t = startMs + 1000; t < endMs - step / 2; t += step) times.push(t);
  times.push(endMs);

  const points = times.map((t) => {
    const from = Math.max(startMs, t - SPEED_WINDOW_MS);
    const chars = typed.filter((at) => at > from && at <= t).length;
    return { t, wpm: wpm(chars, t - from) };
  });
  return { points, average: wpm(typed.length, endMs - startMs), startMs, endMs };
}

// ---------- keyboard ----------

export const KEY_ROWS: string[][] = [
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'"],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
  ['space'],
];

const SHIFTED: Record<string, string> = {
  '~': '`',
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  _: '-',
  '+': '=',
  '{': '[',
  '}': ']',
  '|': '\\',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/',
};

/** Physical US-layout key for a typed character. */
export function keyFor(ch: string): string {
  if (ch === ' ') return 'space';
  if (/[A-Z]/.test(ch)) return ch.toLowerCase();
  return SHIFTED[ch] ?? ch;
}

export interface KeyStat {
  key: string;
  attempts: number;
  errors: number;
  errorPct: number;
  /** mean ms to type this key's characters correctly (null if never typed) */
  avgMs: number | null;
}

export function keyStats(text: string, rec: TypingRecording): Map<string, KeyStat> {
  const time = new Map<string, { sum: number; n: number }>();
  const indent = indentMask(text);
  // char 0 includes reaction time after GO, so it is skipped for speed
  for (let i = 1; i < rec.reachedAt.length; i++) {
    const ch = text[i];
    if (ch === undefined || indent[i]) continue;
    const k = keyFor(ch);
    const d = (rec.reachedAt[i] ?? 0) - (rec.reachedAt[i - 1] ?? 0);
    if (!Number.isFinite(d)) continue;
    const cur = time.get(k) ?? { sum: 0, n: 0 };
    cur.sum += d;
    cur.n += 1;
    time.set(k, cur);
  }
  const counts = new Map<string, { attempts: number; errors: number }>();
  for (const [ch, c] of rec.attempts) {
    const k = keyFor(ch);
    const cur = counts.get(k) ?? { attempts: 0, errors: 0 };
    cur.attempts += c.attempts;
    cur.errors += c.errors;
    counts.set(k, cur);
  }
  const out = new Map<string, KeyStat>();
  for (const k of new Set([...time.keys(), ...counts.keys()])) {
    const c = counts.get(k) ?? { attempts: 0, errors: 0 };
    const t = time.get(k);
    out.set(k, {
      key: k,
      attempts: c.attempts,
      errors: c.errors,
      errorPct: c.attempts ? (c.errors / c.attempts) * 100 : 0,
      avgMs: t && t.n ? t.sum / t.n : null,
    });
  }
  return out;
}

// ---------- colour scale ----------

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)));
  return sorted[idx] ?? 0;
}

/**
 * Map values to 0 (slowest) … 1 (fastest) relative to this race, using the 10th–90th
 * percentile range so one outlier doesn't flatten everything. `higherIsFaster` = false for times.
 */
export function speedScale(values: number[], higherIsFaster = true): (v: number) => number {
  const sorted = [...values].sort((a, b) => a - b);
  let lo = percentile(sorted, 0.1);
  let hi = percentile(sorted, 0.9);
  // require a meaningful spread (±15 % of the median) so steady typing doesn't look dramatic
  const median = percentile(sorted, 0.5);
  const minHalf = Math.abs(median) * 0.15;
  if (hi - lo < 2 * minHalf) {
    lo = Math.min(lo, median - minHalf);
    hi = Math.max(hi, median + minHalf);
  }
  return (v: number) => {
    if (hi <= lo) return 1;
    const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    return higherIsFaster ? t : 1 - t;
  };
}

/** Red (0, slow) → amber → green (1, fast). Text colour tuned per theme for contrast. */
export function heatText(t: number, dark: boolean): string {
  return `hsl(${Math.round(t * 120)} ${dark ? 70 : 75}% ${dark ? 66 : 34}%)`;
}

/** Key background: light tint in light mode, deep tint in dark mode. */
export function heatFill(t: number, dark: boolean): string {
  return `hsl(${Math.round(t * 120)} ${dark ? 45 : 70}% ${dark ? 28 : 84}%)`;
}
