import { useEffect, useRef } from 'react';
import type { EngineAction, EngineState } from '@sushi/shared';

/** how long after a pop-up closes a space still belongs to it */
const HABIT_SPACE_MS = 1000;

/**
 * Wraps the main input's actions. A pop-up word closes on its last letter, so a space pressed out
 * of habit lands in the main input: it is dropped, unless the passage expects a space right there.
 */
export function useIgnoreHabitSpace(
  prompting: boolean,
  state: EngineState,
  dispatch: (action: EngineAction) => void,
) {
  const until = useRef(0);
  const wasPrompting = useRef(false);
  useEffect(() => {
    if (wasPrompting.current && !prompting) until.current = performance.now() + HABIT_SPACE_MS;
    wasPrompting.current = prompting;
  }, [prompting]);

  return (action: EngineAction) => {
    const habit =
      action.type === 'insert' && action.char === ' ' && performance.now() < until.current;
    if (habit && state.text[state.committed + state.input.length] !== ' ') return;
    // anything else means the player is back on their own text
    until.current = 0;
    dispatch(action);
  };
}
