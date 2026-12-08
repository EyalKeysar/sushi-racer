import {
  isValidRoomCode,
  LATE_JOIN_CUTOFF_MS,
  normalizeRoomCode,
  PRIVATE_IDLE_CLOSE_MS,
  PRIVATE_MIN_TO_START,
  type CodeLanguage,
  type Identity,
  type RaceRules,
  type RaceSnapshot,
} from '@sushi/shared';
import { toDTO, type PassageService } from '../passages/passageService';
import { GameError } from './errors';
import { IdleTimers } from './idleTimers';
import { humanRacerId, type Race } from './Race';
import type { RaceManager } from './RaceManager';
import { generateRoomCode } from './roomCode';

/** ARCH §12.2 – private rooms: create/join, host-only controls, rematch, idle close. */
export class Rooms {
  readonly byCode = new Map<string, Race>();
  /** R21 – rooms nobody is in, by channel id */
  readonly idle = new IdleTimers<string>();

  constructor(
    private readonly manager: RaceManager,
    private readonly passages: PassageService,
    private readonly now: () => number,
  ) {}

  create(identity: Identity): { code: string } {
    this.manager.closing.assertOpen();
    const code = generateRoomCode((c) => this.byCode.has(c));
    const race = this.manager.createRace('PRIVATE', code);
    race.creatorKey = humanRacerId(identity);
    this.byCode.set(code, race);
    this.checkIdle(race); // nobody has joined yet
    return { code };
  }

  /** Join as a racer when possible, otherwise as a spectator (queued for the next round). */
  join(identity: Identity, socketId: string, rawCode: string, spectator = false): RaceSnapshot {
    const code = normalizeRoomCode(rawCode);
    const race = isValidRoomCode(code) ? this.byCode.get(code) : undefined;
    if (!race) throw new GameError('ROOM_NOT_FOUND', 'Room not found.');
    const m = this.manager;
    const key = humanRacerId(identity);
    const isRacer = race.racer(key) !== undefined;
    const open =
      race.status === 'WAITING' ||
      (race.status === 'COUNTDOWN' && (race.goAt ?? 0) - this.now() > LATE_JOIN_CUTOFF_MS);
    const takeSeat = !isRacer && !spectator && open;
    if (takeSeat && race.racers.length >= race.maxRacers) {
      throw new GameError('ROOM_FULL', 'This table is full (10/10).');
    }

    m.releaseSocket(socketId, race);
    if (isRacer) {
      m.leaveOtherRace(key, race);
      m.racerIndex.set(key, race.channelId);
      m.reattach(race, key, socketId);
    } else if (takeSeat) {
      m.leaveOtherRace(key, race);
      m.racerIndex.set(key, race.channelId);
      m.socketIndex.set(socketId, race.channelId);
      race.addHuman(identity, socketId);
    } else {
      m.socketIndex.set(socketId, race.channelId);
      race.addSpectator(socketId, spectator ? undefined : identity);
    }
    this.checkIdle(race);
    return race.snapshot(isRacer || takeSeat ? key : null);
  }

  addBot(identity: Identity, socketId: string) {
    const race = this.hostedLobby(identity, socketId);
    race.addBot();
    race.broadcastState();
  }

  removeBot(identity: Identity, socketId: string, racerId: string) {
    const race = this.hostedLobby(identity, socketId);
    if (!race.racer(racerId)?.isBot) throw new GameError('NOT_IN_RACE', 'No such bot');
    race.removeRacer(racerId);
    race.broadcastState();
  }

  setRules(identity: Identity, socketId: string, rules: RaceRules) {
    const race = this.hostedLobby(identity, socketId);
    const sameText = rules.language === race.rules.language;
    race.setRules(rules, sameText ? undefined : this.pickPassage(race, rules.language));
  }

  /** a text of the room's kind and language, avoiding the recent ones */
  private pickPassage(race: Race, language: CodeLanguage | null) {
    const filter = language ? ({ kind: 'code', language } as const) : {};
    if (!this.passages.has(filter)) {
      throw new GameError('BAD_STATE', 'There are no passages for that choice');
    }
    return toDTO(this.passages.random(race.recentPassageIds, Math.random, filter));
  }

  start(identity: Identity, socketId: string) {
    this.manager.closing.assertOpen();
    const race = this.hostedLobby(identity, socketId);
    if (race.racers.length < PRIVATE_MIN_TO_START) {
      throw new GameError('BAD_STATE', 'Need at least 2 racers');
    }
    race.startCountdown();
  }

  rematch(identity: Identity, socketId: string) {
    this.manager.closing.assertOpen();
    const race = this.hosted(identity, socketId);
    const { promoted } = race.rematch(this.pickPassage(race, race.rules.language));
    const m = this.manager;
    // forget racers who were dropped because they had disconnected
    for (const [key, channelId] of m.racerIndex) {
      if (channelId === race.channelId && !race.racer(key)) m.racerIndex.delete(key);
    }
    for (const p of promoted) {
      const key = humanRacerId(p.identity);
      m.leaveOtherRace(key, race);
      m.racerIndex.set(key, race.channelId);
    }
    this.checkIdle(race);
  }

  /** Close the room after 30 minutes with no connected human (racer or spectator). */
  checkIdle(race: Race) {
    if (race.mode !== 'PRIVATE' || this.manager.racesByChannel.get(race.channelId) !== race) {
      return;
    }
    const occupied = race.connectedHumans.length > 0 || race.spectators.size > 0;
    if (occupied) this.idle.disarm(race.channelId);
    else this.idle.arm(race.channelId, PRIVATE_IDLE_CLOSE_MS, () => this.close(race));
  }

  private close(race: Race) {
    const sockets = [...race.racers.map((r) => r.socketId), ...race.spectators];
    for (const socketId of sockets) {
      if (!socketId) continue;
      this.manager.emitError(socketId, {
        code: 'ROOM_CLOSED',
        message: 'This room closed after 30 minutes of inactivity.',
      });
    }
    this.manager.deleteRace(race);
  }

  /** The private room this socket is in, if the caller is its host. */
  private hosted(identity: Identity, socketId: string): Race {
    const race = this.manager.raceOfSocket(socketId);
    if (!race || race.mode !== 'PRIVATE') {
      throw new GameError('NOT_IN_RACE', 'You are not in a room');
    }
    if (race.hostRacerId() !== humanRacerId(identity)) {
      throw new GameError('NOT_HOST', 'Only the host can do that');
    }
    return race;
  }

  private hostedLobby(identity: Identity, socketId: string): Race {
    const race = this.hosted(identity, socketId);
    if (race.status !== 'WAITING') throw new GameError('BAD_STATE', 'The race already started');
    return race;
  }
}
