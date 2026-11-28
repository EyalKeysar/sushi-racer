import type { RacerDTO } from '@sushi/shared';

export function makeRacer(p: Partial<RacerDTO> & { racerId: string; slot: number }): RacerDTO {
  return {
    displayName: p.racerId,
    sushi: 'salmon-nigiri',
    isBot: false,
    isHost: false,
    connected: true,
    status: 'RACING',
    progressChars: 0,
    wpm: 0,
    accuracy: null,
    durationMs: null,
    place: null,
    ...p,
  };
}
