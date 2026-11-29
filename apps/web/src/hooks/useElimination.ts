import { useEffect, useRef } from 'react';
import type { RaceSnapshot } from '@sushi/shared';
import { raceStorage } from '../lib/raceStorage';
import { emitAck } from './raceJoin';
import type { TypingEngine } from './useTypingEngine';

/**
 * Sudden Death: report your first wrong key, once per round, and call `onOut` to lock up. It
 * watches for an error rather than the `error-start` event: one input event can carry several
 * characters (paste, autocorrect), and then only the last event is ever rendered.
 */
export function useElimination(
  snap: RaceSnapshot | null,
  engine: TypingEngine,
  canType: boolean,
  onOut: (raceId: string) => void,
) {
  const sentFor = useRef<string | null>(null);
  const { state, progressChars, hasError } = engine;
  useEffect(() => {
    if (!snap?.rules.suddenDeath || !canType || !hasError) return;
    if (sentFor.current === snap.raceId) return;
    sentFor.current = snap.raceId;
    onOut(snap.raceId);
    raceStorage.clearEngine(snap.raceId);
    void emitAck<null>('race:eliminate', {
      raceId: snap.raceId,
      progressChars,
      totalKeystrokes: state.totalKeystrokes,
      correctKeystrokes: state.correctKeystrokes,
    });
  }, [snap, canType, hasError, state, progressChars, onOut]);
}
