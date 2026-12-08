import { useEffect, useMemo } from 'react';
import { countRace, readBest, writeBest, type BestOutcome } from '../lib/personalBest';

/**
 * R38 – counts a finished race toward this racer's best and tells whether it beat it. Pass
 * null for `wpm` when the race does not count (not finished, unranked, spectating).
 */
export function usePersonalBest(
  racerId: string | null,
  raceId: string,
  wpm: number | null,
): BestOutcome | null {
  const outcome = useMemo(
    () => (racerId && wpm !== null ? countRace(readBest(racerId), raceId, wpm) : null),
    [racerId, raceId, wpm],
  );
  useEffect(() => {
    if (racerId && outcome) writeBest(racerId, outcome.next);
  }, [racerId, outcome]);
  return outcome;
}
