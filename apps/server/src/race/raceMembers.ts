import { BOT_NAMES, RECONNECT_GRACE_MS, SUSHI_KINDS, type Identity } from '@sushi/shared';
import { Bot, botTargetWpm } from './Bot';
import { GameError } from './errors';
import type { Race } from './Race';
import { compactSlots, createRacer, humanRacerId } from './raceRacers';
import type { RacerState } from './types';

/** Joining, leaving and disconnecting. */

export function addHuman(race: Race, identity: Identity, socketId: string): RacerState {
  const racerId = humanRacerId(identity);
  const existing = race.racer(racerId);
  if (existing) {
    existing.socketId = socketId;
    existing.connected = true;
    existing.disconnectedAt = null;
    race.broadcastState();
    return existing;
  }
  if (race.racers.length >= race.maxRacers) throw new GameError('ROOM_FULL', 'This race is full');
  const r = createRacer(race, {
    racerId,
    identity,
    isBot: false,
    displayName: identity.displayName,
    sushi: identity.sushi,
    socketId,
  });
  race.racers.push(r);
  if (race.mode === 'PUBLIC' && race.status === 'WAITING' && race.racers.length >= race.maxRacers) {
    race.startCountdown();
  } else {
    race.broadcastState();
  }
  return r;
}

/** ARCH §12.3 – mean rating of the humans in the race (guests and new users count as 40) */
function humanBaseWpm(race: Race): number {
  const ratings = race.humans.map((r) =>
    r.identity ? (race.opts.ratingOf?.(r.identity) ?? 40) : 40,
  );
  return ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 40;
}

export function addBot(race: Race, baseWpm = humanBaseWpm(race)): RacerState {
  if (race.racers.length >= race.maxRacers) throw new GameError('ROOM_FULL', 'This race is full');
  const used = new Set(race.racers.map((r) => r.displayName));
  const name = BOT_NAMES.find((n) => !used.has(n)) ?? `Bot ${race.botCounter + 1}`;
  const target = botTargetWpm(baseWpm, race.rng);
  const r = createRacer(race, {
    racerId: `b:${++race.botCounter}`,
    identity: null,
    isBot: true,
    displayName: name,
    sushi: race.rng.pick(SUSHI_KINDS),
    socketId: null,
  });
  r.bot = new Bot(race.passage.text, target, race.rng, race.passage.kind === 'code');
  race.racers.push(r);
  return r;
}

/** Remove a racer entirely (only before RACING, or bots). */
export function removeRacer(race: Race, racerId: string): void {
  race.racers = race.racers.filter((r) => r.racerId !== racerId);
  if (race.status === 'WAITING') compactSlots(race.racers);
}

/** Public late join: replace the highest-slot bot with a human. */
export function replaceBotWith(race: Race, identity: Identity, socketId: string): RacerState {
  const bot = [...race.racers].reverse().find((r) => r.isBot);
  if (!bot) throw new GameError('ROOM_FULL', 'This race is full');
  race.racers = race.racers.filter((r) => r !== bot);
  return race.addHuman(identity, socketId);
}

/** race:leave semantics (PRD E8/E10). */
export function leave(race: Race, racerId: string): void {
  const r = race.racer(racerId);
  if (!r) return;
  if (race.status === 'WAITING' || race.status === 'COUNTDOWN') {
    race.removeRacer(racerId);
    race.broadcastState();
    if (race.humans.length === 0 && race.mode === 'PUBLIC') {
      race.dispose();
      race.opts.onEmpty?.(race);
    }
    return;
  }
  if (race.status === 'RACING') {
    if (r.status === 'RACING') race.dnf(r);
    r.socketId = null;
    r.connected = false;
    race.broadcastState();
    race.checkEnd();
    return;
  }
  // FINISHED: just detach (the host may change)
  r.socketId = null;
  r.connected = false;
  race.broadcastState();
}

/** Rematch: queued spectators take the free seats, in the order they arrived. */
export function promoteQueued(race: Race): Array<{ socketId: string; identity: Identity }> {
  const promoted: Array<{ socketId: string; identity: Identity }> = [];
  for (const [socketId, identity] of [...race.queued]) {
    if (race.racers.length >= race.maxRacers) break;
    // a second tab of someone who already has a seat stays a spectator
    if (race.racer(humanRacerId(identity))) continue;
    race.queued.delete(socketId);
    race.spectators.delete(socketId);
    race.racers.push(
      createRacer(race, {
        racerId: humanRacerId(identity),
        identity,
        isBot: false,
        displayName: identity.displayName,
        sushi: identity.sushi,
        socketId,
      }),
    );
    promoted.push({ socketId, identity });
  }
  return promoted;
}

/** ARCH §13.1 – racers gone longer than RECONNECT_GRACE_MS during RACING become DNF. */
export function expireDisconnected(race: Race): boolean {
  let changed = false;
  const now = race.now();
  for (const r of race.racers) {
    if (
      !r.isBot &&
      r.status === 'RACING' &&
      !r.connected &&
      r.disconnectedAt !== null &&
      now - r.disconnectedAt >= RECONNECT_GRACE_MS
    ) {
      race.dnf(r);
      changed = true;
    }
  }
  return changed;
}

/** Socket dropped mid-race: keep the slot (grace handling in T23). */
export function markDisconnected(race: Race, racerId: string): void {
  const r = race.racer(racerId);
  if (!r) return;
  r.connected = false;
  r.disconnectedAt = race.now();
  race.broadcastState();
}
