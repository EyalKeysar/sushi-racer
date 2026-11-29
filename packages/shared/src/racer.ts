import type { RacerDTO } from './types';

/**
 * A racer at the start line: not a bot or host, connected, WAITING, no progress. Used wherever a
 * racer is shown without a server race (solo runs, tests).
 */
export function makeRacer(
  p: Pick<RacerDTO, 'racerId' | 'displayName' | 'sushi'> & Partial<RacerDTO>,
): RacerDTO {
  return {
    slot: 0,
    isBot: false,
    isHost: false,
    connected: true,
    status: 'WAITING',
    progressChars: 0,
    wpm: 0,
    accuracy: null,
    durationMs: null,
    place: null,
    eliminated: false,
    ...p,
  };
}
