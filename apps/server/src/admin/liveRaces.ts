import { progressPct, type LiveRace } from '@sushi/shared';
import type { RaceManager } from '../race/RaceManager';

/** Every race in memory, as the control room shows it. */
export function liveRaces(manager: RaceManager): LiveRace[] {
  return [...manager.racesByChannel.values()]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((race) => ({
      channelId: race.channelId,
      mode: race.mode,
      roomCode: race.roomCode,
      status: race.status,
      rules: race.rules,
      spectators: race.spectators.size,
      racers: [...race.racers]
        .sort((a, b) => a.slot - b.slot)
        .map((r) => ({
          racerId: r.racerId,
          displayName: r.displayName,
          isBot: r.isBot,
          status: r.status,
          connected: r.connected,
          progressPct: Math.floor(progressPct(r.progressChars, race.L)),
        })),
    }));
}
