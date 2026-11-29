import type { RacerDTO, RaceSnapshot } from '@sushi/shared';
import type { Race } from './Race';
import type { RacerState } from './types';

/** What a race tells its clients: DTOs, snapshots and broadcasts. */

export function toRacerDTO(race: Race, r: RacerState): RacerDTO {
  return {
    racerId: r.racerId,
    displayName: r.displayName,
    sushi: r.sushi,
    slot: r.slot,
    isBot: r.isBot,
    isHost: r.racerId === race.hostRacerId(),
    connected: r.connected,
    status: r.status,
    progressChars: r.progressChars,
    wpm: r.wpm,
    accuracy: r.accuracy,
    durationMs: r.durationMs,
    place: r.place,
    eliminated: r.eliminated,
    ...(r.identity?.cosmetics && { cosmetics: r.identity.cosmetics }),
  };
}

export function snapshot(race: Race, forRacerId: string | null): RaceSnapshot {
  const you = forRacerId ? race.racer(forRacerId) : undefined;
  return {
    raceId: race.raceId,
    channelId: race.channelId,
    mode: race.mode,
    roomCode: race.roomCode,
    status: race.status,
    rules: race.rules,
    passage: race.passage,
    racers: [...race.racers].sort((a, b) => a.slot - b.slot).map((r) => toRacerDTO(race, r)),
    maxRacers: race.maxRacers,
    spectatorCount: race.spectators.size,
    you: you?.racerId ?? null,
    youCommitted: you?.committed ?? 0,
    fillEndsAt: race.fillEndsAt,
    goAt: race.goAt,
    endsAt: race.endsAt,
    serverNow: race.now(),
  };
}

export function broadcastState(race: Race): void {
  for (const r of race.racers) {
    if (r.socketId && r.connected) {
      race.emitter.toSocket(r.socketId, 'race:state', snapshot(race, r.racerId));
    }
  }
  for (const s of race.spectators) race.emitter.toSocket(s, 'race:state', snapshot(race, null));
}

export function broadcastTick(race: Race): void {
  const payload = {
    raceId: race.raceId,
    serverNow: race.now(),
    racers: race.racers.map((r) => ({
      racerId: r.racerId,
      progressChars: r.progressChars,
      wpm: r.wpm,
      status: r.status,
      connected: r.connected,
      place: r.place,
      eliminated: r.eliminated,
    })),
  };
  for (const r of race.racers) {
    if (r.socketId && r.connected) race.emitter.toSocket(r.socketId, 'race:tick', payload);
  }
  for (const s of race.spectators) race.emitter.toSocket(s, 'race:tick', payload);
}
