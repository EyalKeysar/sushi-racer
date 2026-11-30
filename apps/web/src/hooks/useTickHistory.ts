import { useCallback, useEffect, useRef } from 'react';
import type { RaceTickDTO } from '@sushi/shared';
import { getSocket } from '../lib/socket';
import type { TickSample } from '../lib/photoFinish';

export const TICKS_KEPT = 50;

/** The last ticks of the current round, for the photo finish. Returns a reader by round id. */
export function useTickHistory(): (raceId: string) => TickSample[] {
  const kept = useRef<{ raceId: string; samples: TickSample[] }>({ raceId: '', samples: [] });

  useEffect(() => {
    const socket = getSocket();
    const onTick = (t: RaceTickDTO) => {
      // a new round starts a new history
      const samples = kept.current.raceId === t.raceId ? kept.current.samples : [];
      const progress = Object.fromEntries(t.racers.map((r) => [r.racerId, r.progressChars]));
      kept.current = {
        raceId: t.raceId,
        samples: [...samples, { at: t.serverNow, progress }].slice(-TICKS_KEPT),
      };
    };
    socket.on('race:tick', onTick);
    return () => {
      socket.off('race:tick', onTick);
    };
  }, []);

  return useCallback(
    (raceId: string) => (kept.current.raceId === raceId ? kept.current.samples : []),
    [],
  );
}
