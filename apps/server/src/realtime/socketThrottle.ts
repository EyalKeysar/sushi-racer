import { EMOTE_COOLDOWN_MS } from '@sushi/shared';
import { securityEvent } from '../http/securityLog';
import { GameError } from '../race/errors';

/**
 * S03 – per-socket throttles. They only stop floods: the web client sends progress at most every
 * PROGRESS_SEND_MS and one emote per EMOTE_COOLDOWN_MS, so normal play never meets them.
 */

/** most `race:progress` / `raid:word` events one socket may send per second */
export const EVENTS_PER_SECOND = 40;
/** most emote tries (refused ones included) one socket may send per second */
export const EMOTE_TRIES_PER_SECOND = 5;

/**
 * True while this socket has sent fewer than `max` events in the current second; false (drop it)
 * after. The first drop of each second is logged, the rest are not.
 */
export function createEventGate(
  name: string,
  max = EVENTS_PER_SECOND,
  now: () => number = Date.now,
): () => boolean {
  let windowStart = -Infinity;
  let count = 0;
  let logged = false;
  return () => {
    const t = now();
    if (t - windowStart >= 1000) {
      windowStart = t;
      count = 0;
      logged = false;
    }
    count++;
    if (count <= max) return true;
    if (!logged) {
      logged = true;
      securityEvent('socket events dropped', { event: name, perSecond: max });
    }
    return false;
  };
}

export interface EmoteGate {
  /** throws before anything is looked up: inside the cooldown of the last sent emote, or a flood */
  check(): void;
  /** an emote went out: its cooldown starts */
  sent(): void;
}

/**
 * Refuses an emote inside the cooldown before anything is looked up, with the same error the
 * race and the raid give (they keep their own cooldown per racer too). A refused emote (unknown
 * or locked) starts no cooldown, but tries of any kind are capped at EMOTE_TRIES_PER_SECOND.
 */
export function createEmoteGate(now: () => number = Date.now): EmoteGate {
  let last: number | null = null;
  const tries = createEventGate('race:emote', EMOTE_TRIES_PER_SECOND, now);
  const slowDown = () => new GameError('RATE_LIMITED', 'Slow down a little.');
  return {
    check() {
      if (!tries()) throw slowDown();
      if (last !== null && now() - last < EMOTE_COOLDOWN_MS) throw slowDown();
    },
    sent() {
      last = now();
    },
  };
}
