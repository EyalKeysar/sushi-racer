import { BOT_EMOTE_CHANCE, EMOTE_COOLDOWN_MS } from '@sushi/shared';
import { log } from '../logger';
import { GameError } from './errors';
import type { Race } from './Race';
import type { RacerState } from './types';

/** Reactions: everyone watching a race sees who sent what. */

function broadcastEmote(race: Race, racerId: string, emoteId: string) {
  const sockets = [
    ...race.racers.flatMap((r) => (r.connected && r.socketId ? [r.socketId] : [])),
    ...race.spectators,
  ];
  for (const socketId of sockets) {
    race.emitter.toSocket(socketId, 'race:emote', { racerId, emoteId });
  }
}

/** A racer's emote, at most one per cooldown. The caller has checked that they may use it. */
export function sendEmote(race: Race, r: RacerState, emoteId: string) {
  const now = race.now();
  if (r.lastEmoteAt !== null && now - r.lastEmoteAt < EMOTE_COOLDOWN_MS) {
    throw new GameError('RATE_LIMITED', 'Slow down a little.');
  }
  r.lastEmoteAt = now;
  broadcastEmote(race, r.racerId, emoteId);
}

/** A bot that has just finished sometimes says "Good game". */
export function botFinished(race: Race, r: RacerState) {
  if (race.rng.next() >= BOT_EMOTE_CHANCE) return;
  Promise.resolve(race.opts.emotesAllowed?.() ?? true)
    .then((allowed) => {
      if (allowed) broadcastEmote(race, r.racerId, 'gg');
    })
    .catch((err: unknown) => log.warn('Bot emote skipped', { err: String(err) }));
}
