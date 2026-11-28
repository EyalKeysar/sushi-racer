import { useCallback, useMemo, useRef, useState } from 'react';
import {
  createEngine,
  hasError as engineHasError,
  progressChars as engineProgress,
  reduce,
  type EngineAction,
  type EngineState,
} from '@sushi/shared';

export interface TypingEngineOptions {
  initial?: EngineState;
  locked: boolean;
  /** performance.now() at GO; null before GO */
  perfGo: number | null;
}

export interface TypingEngine {
  state: EngineState;
  dispatch: (a: EngineAction) => void;
  progressChars: number;
  hasError: boolean;
  /** ms from GO to the finishing keystroke (null until finished) */
  finishedAtMs: number | null;
  reset: (text: string, initial?: EngineState) => void;
}

export function useTypingEngine(text: string, opts: TypingEngineOptions): TypingEngine {
  const [state, setState] = useState<EngineState>(() => opts.initial ?? createEngine(text));
  const [finishedAtMs, setFinishedAtMs] = useState<number | null>(null);
  const stateRef = useRef(state);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const dispatch = useCallback((a: EngineAction) => {
    if (optsRef.current.locked) return;
    const prev = stateRef.current;
    const next = reduce(prev, a);
    if (next === prev) return;
    stateRef.current = next;
    setState(next);
    if (next.finished && !prev.finished) {
      const go = optsRef.current.perfGo;
      setFinishedAtMs(go === null ? 0 : Math.round(performance.now() - go));
    }
  }, []);

  const reset = useCallback((nextText: string, initial?: EngineState) => {
    const s = initial ?? createEngine(nextText);
    stateRef.current = s;
    setState(s);
    setFinishedAtMs(null);
  }, []);

  // keep the engine in sync if the text prop changes
  if (state.text !== text && stateRef.current.text !== text) {
    const s = createEngine(text);
    stateRef.current = s;
    setState(s);
    setFinishedAtMs(null);
  }

  return useMemo(
    () => ({
      state,
      dispatch,
      progressChars: engineProgress(state),
      hasError: engineHasError(state),
      finishedAtMs,
      reset,
    }),
    [state, dispatch, finishedAtMs, reset],
  );
}
