import { useCallback, useMemo, useRef, useState } from 'react';
import { createTargets, reduceTargets, type TargetAction, type TargetState } from '@sushi/shared';

export interface TargetTypingOptions {
  /** typing is ignored; targets can still be added and removed */
  locked?: boolean;
  /**
   * called after every change, in order. Use it to react to completed words: one input event can
   * hold several characters, so rendering may skip states.
   */
  onChange?: (next: TargetState, action: TargetAction) => void;
}

export interface TargetTyping {
  state: TargetState;
  /** the latest state, also between renders */
  current: () => TargetState;
  dispatch: (a: TargetAction) => void;
  reset: () => void;
}

/** Target typing (shared `targets.ts`) as React state. */
export function useTargetTyping(opts: TargetTypingOptions = {}): TargetTyping {
  const [state, setState] = useState(createTargets);
  const ref = useRef(state);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const dispatch = useCallback((a: TargetAction) => {
    if (optsRef.current.locked && (a.type === 'insert' || a.type === 'release')) return;
    const next = reduceTargets(ref.current, a);
    if (next === ref.current) return;
    ref.current = next;
    setState(next);
    optsRef.current.onChange?.(next, a);
  }, []);

  const reset = useCallback(() => {
    ref.current = createTargets();
    setState(ref.current);
  }, []);

  const current = useCallback(() => ref.current, []);

  return useMemo(() => ({ state, current, dispatch, reset }), [state, current, dispatch, reset]);
}
