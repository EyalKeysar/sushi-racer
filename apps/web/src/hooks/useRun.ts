import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createRun,
  currentKind,
  reduceRun,
  type NodeKind,
  type RunAction,
  type RunState,
} from '@sushi/shared';
import { useIdentity } from '../context/IdentityContext';
import { apiPost } from '../lib/api';
import { runStore } from '../lib/runStore';
import { DEFAULT_RATING, useRating } from './useRating';

/** How the node just played went. */
export interface RunOutcome {
  kind: NodeKind;
  won: boolean;
  /** changes the node caused */
  freshness: number;
  coins: number;
}

export interface RunResult {
  won: boolean;
  mistakes: number;
}

/**
 * Your Sushi Run: loading, every move (saved at once) and the one result at the end. Leaving in
 * the middle of an encounter counts as losing it when you come back.
 */
export function useRun() {
  const who = useIdentity().identity?.id;
  const rating = useRating();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [run, setRun] = useState<RunState | null>(null);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [forfeited, setForfeited] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const ref = useRef<RunState | null>(null);

  const commit = useCallback((next: RunState) => {
    ref.current = next;
    setRun(next);
    if (next.status === 'ACTIVE') {
      runStore
        .save(next)
        .then(() => setSaveFailed(false))
        .catch(() => setSaveFailed(true));
      return;
    }
    // the end: one result, and nothing left to continue
    apiPost('/api/games/results', {
      game: 'RUN',
      score: next.status === 'WON' ? 1 : 0,
      durationMs: 0,
      meta: { act: next.act, floor: next.floor, seed: next.seed },
    }).catch(() => setSaveFailed(true));
    runStore.clear().catch(() => setSaveFailed(true));
  }, []);

  const dispatch = useCallback(
    (action: RunAction) => {
      const before = ref.current;
      if (!before) return null;
      const next = reduceRun(before, action);
      if (next === before) return null;
      commit(next);
      return next;
    },
    [commit],
  );

  useEffect(() => {
    if (!who) return;
    let stale = false;
    setLoading(true);
    setLoadError(null);
    runStore
      .load()
      .then((saved) => {
        if (stale) return;
        setLoading(false);
        ref.current = saved;
        setRun(saved);
        if (saved?.phase !== 'ENCOUNTER') return;
        setForfeited(true);
        commit(reduceRun(saved, { type: 'apply-result', won: false, mistakes: 0 }));
      })
      .catch((e: unknown) => {
        if (stale) return;
        setLoading(false);
        setLoadError(e instanceof Error ? e.message : 'Could not load your run');
      });
    return () => {
      stale = true;
    };
  }, [who, attempt, commit]);

  const start = useCallback(
    (seed: number) => {
      setOutcome(null);
      setForfeited(false);
      commit(createRun(seed, rating ?? DEFAULT_RATING));
    },
    [rating, commit],
  );

  const finishEncounter = useCallback(
    ({ won, mistakes }: RunResult) => {
      const before = ref.current;
      const kind = before && currentKind(before);
      if (!before || !kind) return;
      const next = dispatch({ type: 'apply-result', won, mistakes });
      if (!next) return;
      setOutcome({
        kind,
        won,
        freshness: next.freshness - before.freshness,
        coins: next.coins - before.coins,
      });
    },
    [dispatch],
  );

  return {
    loading,
    loadError,
    reload: () => setAttempt((n) => n + 1),
    run,
    outcome,
    forfeited,
    saveFailed,
    ready: rating !== null,
    start,
    dispatch,
    finishEncounter,
    dismissOutcome: () => setOutcome(null),
  };
}

export type Run = ReturnType<typeof useRun>;
