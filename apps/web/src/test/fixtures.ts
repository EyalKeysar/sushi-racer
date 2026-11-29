import { makeRacer as makeSharedRacer, type RacerDTO, type RaceSnapshot } from '@sushi/shared';

/** A public race about to be typed. */
export function makeSnapshot(over: Partial<RaceSnapshot> = {}): RaceSnapshot {
  return {
    raceId: 'r1',
    channelId: 'c1',
    mode: 'PUBLIC',
    roomCode: null,
    status: 'RACING',
    passage: {
      id: 'p',
      text: 'ab cd',
      title: 'T',
      author: 'A',
      year: 1900,
      kind: 'prose',
      language: null,
    },
    racers: [],
    rules: { suddenDeath: false, fog: null, language: null },
    maxRacers: 5,
    spectatorCount: 0,
    you: null,
    youCommitted: 0,
    fillEndsAt: null,
    goAt: null,
    endsAt: null,
    serverNow: Date.now(),
    ...over,
  };
}

export function makeRacer(p: Partial<RacerDTO> & { racerId: string; slot: number }): RacerDTO {
  return makeSharedRacer({
    displayName: p.racerId,
    sushi: 'salmon-nigiri',
    status: 'RACING',
    ...p,
  });
}
