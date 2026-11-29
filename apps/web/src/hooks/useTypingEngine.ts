import { useCallback, useMemo, useRef, useState } from 'react';
import {
  appendText,
  correctPrefixLength,
  createEngine,
  currentSegment,
  hasError as engineHasError,
  progressChars as engineProgress,
  reduce,
  type EngineAction,
  type EngineState,
} from '@sushi/shared';
import {
  newRecording,
  recordAttempt,
  recordPair,
  recordProgress,
  type TypingRecording,
} from '../lib/typingAnalysis';

/** only code has lines, so filling in indentation changes nothing for prose */
export const ENGINE_OPTIONS = { autoIndent: true } as const;

const freshEngine = (text: string) => createEngine(text, 0, ENGINE_OPTIONS);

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
  /** per-char timing + per-key attempts for the typing report (complete once finished) */
  recording: TypingRecording;
  reset: (text: string, initial?: EngineState) => void;
  /** add text to the end without losing progress (endless modes) */
  append: (more: string) => void;
}

export function useTypingEngine(text: string, opts: TypingEngineOptions): TypingEngine {
  const [state, setState] = useState<EngineState>(() => opts.initial ?? freshEngine(text));
  const [finishedAtMs, setFinishedAtMs] = useState<number | null>(null);
  const stateRef = useRef(state);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const recRef = useRef<TypingRecording>(newRecording());

  const dispatch = useCallback((a: EngineAction) => {
    if (optsRef.current.locked) return;
    const prev = stateRef.current;
    const next = reduce(prev, a);
    if (next === prev) return;
    const go = optsRef.current.perfGo ?? 0;
    const t = performance.now() - go;

    // DESIGN §4.12 – record keystroke accuracy per expected char (only while error-free)
    if (a.type === 'insert' && next.lastEvent !== 'blocked') {
      const seg = currentSegment(prev.text, prev.committed);
      if (correctPrefixLength(prev.input, seg) === prev.input.length) {
        const expected = seg[prev.input.length];
        if (expected !== undefined) {
          const correct = a.char === expected;
          recordAttempt(recRef.current, expected, correct);
          const before = prev.text[prev.committed + prev.input.length - 1];
          recordPair(recRef.current, before, expected, correct);
        }
      }
    }
    recordProgress(recRef.current, engineProgress(next), t);

    stateRef.current = next;
    setState(next);
    if (next.finished && !prev.finished) setFinishedAtMs(Math.round(t));
  }, []);

  const reset = useCallback((nextText: string, initial?: EngineState) => {
    const s = initial ?? freshEngine(nextText);
    stateRef.current = s;
    recRef.current = newRecording();
    // resumed engines start mid-text; earlier chars have no timing (NaN = unknown)
    if (s.committed > 0) recordProgress(recRef.current, s.committed, NaN);
    setState(s);
    setFinishedAtMs(null);
  }, []);

  const append = useCallback((more: string) => {
    const s = appendText(stateRef.current, more);
    stateRef.current = s;
    setState(s);
    setFinishedAtMs(null);
  }, []);

  // keep the engine in sync if the text argument changes (appended text is not a change)
  const textArg = useRef(text);
  if (textArg.current !== text) {
    textArg.current = text;
    // unless `reset` has already moved the engine to it
    if (stateRef.current.text !== text) {
      const s = freshEngine(text);
      stateRef.current = s;
      recRef.current = newRecording();
      setState(s);
      setFinishedAtMs(null);
    }
  }

  return useMemo(
    () => ({
      state,
      dispatch,
      progressChars: engineProgress(state),
      hasError: engineHasError(state),
      finishedAtMs,
      recording: recRef.current,
      reset,
      append,
    }),
    [state, dispatch, finishedAtMs, reset, append],
  );
}
