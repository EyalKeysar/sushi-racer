import { notFound } from '../http/errors';
import type { Race } from './Race';
import type { RaceManager } from './RaceManager';

/** What an admin may do to a live race. */

function raceOrFail(manager: RaceManager, channelId: string): Race {
  const race = manager.racesByChannel.get(channelId);
  if (!race) throw notFound('That race is over.');
  return race;
}

/** A running race ends with the usual results; anything else is closed. */
export function endRace(manager: RaceManager, channelId: string): Race {
  const race = raceOrFail(manager, channelId);
  if (race.status === 'RACING') {
    race.finish();
    return race;
  }
  const sockets = [...race.racers.map((r) => r.socketId), ...race.spectators];
  for (const socketId of sockets) {
    if (!socketId) continue;
    manager.emitError(socketId, { code: 'ROOM_CLOSED', message: 'An admin closed this race.' });
  }
  manager.deleteRace(race);
  return race;
}

/** Removes one racer, telling them why. Returns their name. */
export function kickRacer(manager: RaceManager, channelId: string, racerId: string): string {
  const race = raceOrFail(manager, channelId);
  const racer = race.racer(racerId);
  if (!racer) throw notFound('No such racer');
  const { socketId, displayName } = racer;
  if (socketId) {
    manager.emitError(socketId, {
      code: 'KICKED',
      message: 'An admin removed you from this race.',
    });
    manager.socketIndex.delete(socketId);
  }
  if (manager.racerIndex.get(racerId) === channelId) manager.racerIndex.delete(racerId);
  race.leave(racerId);
  manager.rooms.checkIdle(race);
  return displayName;
}

/**
 * An account that is being deleted: its seats in live races stay, under the same name, but are no
 * longer linked to it (saving a result for a missing account would fail the whole race).
 */
export function forgetUser(manager: RaceManager, userId: string): void {
  for (const race of manager.racesByChannel.values()) {
    for (const r of race.racers) {
      if (r.identity?.kind !== 'user' || r.identity.id !== userId) continue;
      r.identity = null;
      if (manager.racerIndex.get(r.racerId) === race.channelId) {
        manager.racerIndex.delete(r.racerId);
      }
    }
    for (const [socketId, identity] of race.queued) {
      if (identity.kind === 'user' && identity.id === userId) race.queued.delete(socketId);
    }
  }
}
