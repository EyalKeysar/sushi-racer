import { useEffect, useRef } from 'react';
import { keyStore } from '../lib/keyStore';
import { aggregateTyping } from '../lib/typingAnalysis';
import type { TypingEngine } from './useTypingEngine';

/**
 * Adds a game to the typing history once: when `over` first becomes true for this `key` (a race
 * id, or a run's start time). Games abandoned before that are not counted.
 */
export function useSaveHistory(engine: TypingEngine, over: boolean, key: string | number | null) {
  const saved = useRef<string | number | null>(null);
  const { state, recording } = engine;
  useEffect(() => {
    if (!over || key === null || saved.current === key) return;
    saved.current = key;
    void keyStore.save(aggregateTyping(state.text, recording));
  }, [over, key, state, recording]);
}
