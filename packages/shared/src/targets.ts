import type { Rng } from './rng';

/** Typing at words on screen: the first letter picks a target, the rest finish it. */

export interface Target {
  id: string;
  word: string;
  /** correct characters so far */
  typed: number;
}

export interface TargetState {
  targets: Target[];
  lockedId: string | null;
  totalKeystrokes: number;
  correctKeystrokes: number;
  lastEvent: 'none' | 'lock' | 'hit' | 'miss' | 'complete' | 'release';
  /** the target the last action completed */
  completedId: string | null;
}

export type TargetAction =
  | { type: 'add'; target: { id: string; word: string } }
  | { type: 'remove'; id: string }
  | { type: 'insert'; char: string }
  | { type: 'release' };

export function createTargets(): TargetState {
  return {
    targets: [],
    lockedId: null,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    lastEvent: 'none',
    completedId: null,
  };
}

function insert(s: TargetState, char: string): TargetState {
  if (char.length !== 1) return s;
  const locked = s.targets.find((t) => t.id === s.lockedId);
  const target = locked ?? s.targets.find((t) => t.word[0] === char);
  const typed = locked?.typed ?? 0;
  const next = { ...s, totalKeystrokes: s.totalKeystrokes + 1, completedId: null };
  if (!target || target.word[typed] !== char) return { ...next, lastEvent: 'miss' };

  next.correctKeystrokes += 1;
  if (typed + 1 === target.word.length) {
    return {
      ...next,
      targets: s.targets.filter((t) => t !== target),
      lockedId: null,
      lastEvent: 'complete',
      completedId: target.id,
    };
  }
  return {
    ...next,
    targets: s.targets.map((t) => (t === target ? { ...t, typed: typed + 1 } : t)),
    lockedId: target.id,
    lastEvent: locked ? 'hit' : 'lock',
  };
}

export function reduceTargets(s: TargetState, a: TargetAction): TargetState {
  switch (a.type) {
    case 'insert':
      return insert(s, a.char);
    case 'add':
      if (!a.target.word || s.targets.some((t) => t.id === a.target.id)) return s;
      return {
        ...s,
        targets: [...s.targets, { ...a.target, typed: 0 }],
        lastEvent: 'none',
        completedId: null,
      };
    case 'remove':
      if (!s.targets.some((t) => t.id === a.id)) return s;
      return {
        ...s,
        targets: s.targets.filter((t) => t.id !== a.id),
        lockedId: s.lockedId === a.id ? null : s.lockedId,
        lastEvent: 'none',
        completedId: null,
      };
    case 'release':
      if (s.lockedId === null) return s;
      return {
        ...s,
        targets: s.targets.map((t) => (t.id === s.lockedId ? { ...t, typed: 0 } : t)),
        lockedId: null,
        lastEvent: 'release',
        completedId: null,
      };
  }
}

/** A word whose first letter is free, so every target can be picked by one key; or null. */
export function pickWord(
  rng: Rng,
  pool: readonly string[],
  taken: ReadonlySet<string>,
): string | null {
  const free = pool.filter((w) => w.length > 0 && !taken.has(w.charAt(0)));
  return free.length ? rng.pick(free) : null;
}
