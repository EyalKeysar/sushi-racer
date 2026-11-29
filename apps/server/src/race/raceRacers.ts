import type { Identity } from '@sushi/shared';
import { Bot } from './Bot';
import type { Race } from './Race';
import type { RacerState } from './types';

/** Building racers, their lane slots and their per-round state. */

export function humanRacerId(id: Identity): string {
  return `${id.kind === 'user' ? 'u' : 'g'}:${id.id}`;
}

export type NewRacer = Pick<
  RacerState,
  'racerId' | 'identity' | 'isBot' | 'displayName' | 'sushi' | 'socketId'
>;

/** A racer at the start line, in the lowest free lane (not yet added to the race). */
export function createRacer(race: Race, p: NewRacer): RacerState {
  return {
    ...p,
    slot: lowestFreeSlot(race.racers),
    joinSeq: race.joinSeq++,
    connected: true,
    disconnectedAt: null,
    status: 'WAITING',
    committed: 0,
    progressChars: 0,
    wpm: 0,
    accuracy: null,
    durationMs: null,
    place: null,
    bot: null,
    eliminated: false,
    failAtChars: null,
    lastEmoteAt: null,
  };
}

export function lowestFreeSlot(racers: readonly RacerState[]): number {
  const used = new Set(racers.map((r) => r.slot));
  let s = 0;
  while (used.has(s)) s++;
  return s;
}

/** Close the gaps between lanes, keeping join order. */
export function compactSlots(racers: readonly RacerState[]): void {
  [...racers]
    .sort((a, b) => a.joinSeq - b.joinSeq)
    .forEach((r, i) => {
      r.slot = i;
    });
}

/** Rematch: back to the start line; a bot gets a fresh run over the new passage. */
export function resetRacer(race: Race, r: RacerState): void {
  r.status = 'WAITING';
  r.committed = 0;
  r.progressChars = 0;
  r.wpm = 0;
  r.accuracy = null;
  r.durationMs = null;
  r.place = null;
  if (r.bot) {
    r.bot = new Bot(race.passage.text, r.bot.targetWpm, race.rng, race.passage.kind === 'code');
  }
}
