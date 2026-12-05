/** Loose matching of what was typed against names, written by hand (no dependency). */

/**
 * How well `typed` fits `name`, or null if it does not. Exact beats prefix, prefix beats letters
 * in order (`lb` → `leaderboard`); shorter names and earlier, closer letters score higher.
 */
export function matchScore(typed: string, name: string): number | null {
  const q = typed.toLowerCase();
  const n = name.toLowerCase();
  if (q === '') return 1;
  if (n === q) return 3000;
  if (n.startsWith(q)) return 2000 - n.length;
  let at = -1;
  let gaps = 0;
  for (const ch of q) {
    const found = n.indexOf(ch, at + 1);
    if (found < 0) return null;
    if (at >= 0) gaps += found - at - 1;
    else gaps += found * 2;
    at = found;
  }
  return Math.max(2, 1000 - gaps * 10 - n.length);
}

/** Levenshtein distance, for "did you mean". */
export function editDistance(a: string, b: string): number {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  let row = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + cost);
    }
    row = next;
  }
  return row[y.length]!;
}

/** The closest name within two edits, if there is one. */
export function didYouMean(typed: string, names: readonly string[]): string | null {
  let best: string | null = null;
  let bestDistance = 3;
  for (const name of names) {
    const d = editDistance(typed, name);
    if (d < bestDistance) {
      best = name;
      bestDistance = d;
    }
  }
  return best;
}

/**
 * The one item `typed` means: an exact match, else the best of the others when it clearly leads
 * (a single match, or a prefix where no other item is also a prefix).
 */
export function resolve<T>(
  typed: string,
  items: readonly T[],
  names: (item: T) => readonly string[],
) {
  const q = typed.toLowerCase();
  const exact = items.find((item) => names(item).some((n) => n.toLowerCase() === q));
  if (exact) return exact;
  const prefixed = items.filter((item) => names(item).some((n) => n.toLowerCase().startsWith(q)));
  if (prefixed.length === 1) return prefixed[0];
  if (prefixed.length > 1) return undefined;
  const loose = items.filter((item) => names(item).some((n) => matchScore(q, n) !== null));
  return loose.length === 1 ? loose[0] : undefined;
}
