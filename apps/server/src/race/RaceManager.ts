import { randomInt } from 'node:crypto';
import {
  LATE_JOIN_CUTOFF_MS,
  LOBBY_DISCONNECT_GRACE_MS,
  mulberry32,
  RESULTS_LINGER_MS,
  type EliminatePayload,
  type ErrorCode,
  type FinishPayload,
  type FinishResultDTO,
  type Identity,
  type ProgressPayload,
  type RaceSnapshot,
  type ServerNotice,
} from '@sushi/shared';
import type { PassageService } from '../passages/passageService';
import { toDTO } from '../passages/passageService';
import { sendEmote } from './emotes';
import { GameError } from './errors';
import { errText, GameTimers } from './gameTimers';
import { Closing } from '../lifecycle/closing';
import { log } from '../logger';
import { humanRacerId, Race } from './Race';
import { Rooms } from './rooms';
import type { RaceEmitter, RaceTimings } from './types';

export interface RaceManagerOptions {
  emitter: RaceEmitter;
  passages: PassageService;
  timings: RaceTimings;
  /** typing speed per human, used to pace bots */
  ratingOf?: (identity: Identity) => number;
  /** persistence hook (prisma in production, a spy in tests) */
  onRaceFinished?: (race: Race) => void | Promise<void>;
  /** whether bots may send emotes (the server setting) */
  emotesAllowed?: () => boolean | Promise<boolean>;
  now?: () => number;
  /** set while the server shuts down (no new games) */
  closing?: Closing;
}

/** ARCH §12 – registry of live races, matchmaking, socket ↔ racer index. */
export class RaceManager {
  readonly racesByChannel = new Map<string, Race>();
  /** identityKey ("u:..."/"g:...") → channelId of the race they are a racer in */
  readonly racerIndex = new Map<string, string>();
  /** socketId → channelId (racers and spectators) */
  readonly socketIndex = new Map<string, string>();
  readonly rooms: Rooms;
  readonly closing: Closing;
  /** socketId → identityKey for every connected socket (live stats) */
  private readonly online = new Map<string, string>();
  private readonly now: () => number;
  private notice: ServerNotice | null = null;
  /** channelId → the manager's own timers for that race (lobby grace, results linger) */
  private readonly raceTimers = new Map<string, GameTimers>();

  constructor(private readonly opts: RaceManagerOptions) {
    this.now = opts.now ?? Date.now;
    this.closing = opts.closing ?? new Closing();
    this.rooms = new Rooms(this, opts.passages, this.now);
  }

  // ---------- the admins' broadcast ----------

  setNotice(notice: ServerNotice | null) {
    this.notice = notice;
  }

  /** the broadcast in force, if it has not expired */
  currentNotice(): ServerNotice | null {
    if (this.notice && this.notice.expiresAt <= this.now()) this.notice = null;
    return this.notice;
  }

  // ---------- connection bookkeeping ----------

  socketConnected(socketId: string, identity: Identity) {
    this.online.set(socketId, humanRacerId(identity));
  }

  stats() {
    const races = [...this.racesByChannel.values()];
    return {
      racesRunning: races.filter((r) => r.status === 'COUNTDOWN' || r.status === 'RACING').length,
      racersOnline: new Set(this.online.values()).size,
    };
  }

  // ---------- public matchmaking (ARCH §12.1) ----------

  joinPublic(identity: Identity, socketId: string): RaceSnapshot {
    this.closing.assertOpen();
    const key = humanRacerId(identity);
    this.detachSpectator(socketId);
    const current = this.raceOf(key);
    if (current) {
      const r = current.racer(key);
      if (
        current.mode === 'PUBLIC' &&
        (current.status === 'WAITING' || current.status === 'COUNTDOWN') &&
        r
      ) {
        this.reattach(current, key, socketId);
        return current.snapshot(key);
      }
      this.leaveRace(current, key);
    }

    const now = this.now();
    const candidates = [...this.racesByChannel.values()].filter((race) => {
      if (race.mode !== 'PUBLIC') return false;
      const hasBot = race.racers.some((x) => x.isBot);
      if (race.status === 'WAITING') return race.racers.length < race.maxRacers;
      if (race.status === 'COUNTDOWN') {
        const enoughTime = (race.goAt ?? 0) - now > LATE_JOIN_CUTOFF_MS;
        return enoughTime && (race.racers.length < race.maxRacers || hasBot);
      }
      return false;
    });
    candidates.sort((a, b) => b.humans.length - a.humans.length || a.createdAt - b.createdAt);

    const race = candidates[0] ?? this.createRace('PUBLIC');
    if (race.racers.length >= race.maxRacers) race.replaceBotWith(identity, socketId);
    else race.addHuman(identity, socketId);
    this.racerIndex.set(key, race.channelId);
    this.socketIndex.set(socketId, race.channelId);
    return race.snapshot(key);
  }

  /** Watch the newest public race that is counting down or running (spectator devices). */
  spectatePublic(socketId: string): RaceSnapshot {
    const race = [...this.racesByChannel.values()]
      .filter((r) => r.mode === 'PUBLIC' && (r.status === 'COUNTDOWN' || r.status === 'RACING'))
      .sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!race) throw new GameError('NO_RACES', 'No races running right now.');
    this.releaseSocket(socketId, race);
    this.socketIndex.set(socketId, race.channelId);
    race.addSpectator(socketId);
    return race.snapshot(null);
  }

  // ---------- racer input ----------

  progress(identity: Identity, p: ProgressPayload) {
    const key = humanRacerId(identity);
    this.raceOf(key)?.handleProgress(key, p);
  }

  finish(identity: Identity, p: FinishPayload): FinishResultDTO {
    const key = humanRacerId(identity);
    const race = this.raceOf(key);
    if (!race) throw new GameError('NOT_IN_RACE', 'You are not in a race');
    return race.handleFinish(key, p);
  }

  eliminate(identity: Identity, p: EliminatePayload) {
    const key = humanRacerId(identity);
    const race = this.raceOf(key);
    if (!race) throw new GameError('NOT_IN_RACE', 'You are not in a race');
    race.handleEliminate(key, p);
  }

  /** racers only, in any state of the race */
  emote(socketId: string, emoteId: string) {
    const race = this.raceOfSocket(socketId);
    const r = race?.racerBySocket(socketId);
    if (!race || !r) throw new GameError('NOT_IN_RACE', 'You are not in a race');
    sendEmote(race, r, emoteId);
  }

  leave(identity: Identity, socketId: string) {
    if (this.detachSpectator(socketId)) return;
    const key = humanRacerId(identity);
    const race = this.raceOf(key);
    this.socketIndex.delete(socketId);
    if (!race) return;
    const r = race.racer(key);
    // PRD E11 – a replaced tab leaving must not remove the seat the other tab now holds
    if (r?.connected && r.socketId !== socketId) return;
    this.leaveRace(race, key);
  }

  /**
   * ARCH §13.1 – keep the slot for a while: 5 s in the lobby/countdown, 30 s while racing
   * (the 30 s check runs in Race ticks).
   */
  disconnect(socketId: string) {
    this.online.delete(socketId);
    if (this.detachSpectator(socketId)) return;
    const race = this.raceOfSocket(socketId);
    this.socketIndex.delete(socketId);
    const r = race?.racerBySocket(socketId);
    if (!race || !r) return;
    const identityKey = r.racerId;
    race.markDisconnected(identityKey);
    this.rooms.checkIdle(race);
    if (race.status === 'WAITING' || race.status === 'COUNTDOWN') {
      this.timersOf(race).later(LOBBY_DISCONNECT_GRACE_MS, () => {
        const still = race.racer(identityKey);
        if (
          still &&
          !still.connected &&
          (race.status === 'WAITING' || race.status === 'COUNTDOWN') &&
          this.racesByChannel.get(race.channelId) === race
        ) {
          this.leaveRace(race, identityKey);
        }
      });
    }
  }

  /** ARCH §13.1 race:resync – reattach this socket to the racer after a reconnect/reload. */
  resync(identity: Identity, socketId: string, channelId: string): RaceSnapshot {
    const key = humanRacerId(identity);
    const race = this.racesByChannel.get(channelId);
    if (!race) throw new GameError('RACE_NOT_FOUND', 'That race is over.');
    if (!race.racer(key) || race.racer(key)?.status === 'DNF') {
      throw new GameError('NOT_IN_RACE', 'You are not in this race');
    }
    this.releaseSocket(socketId, race);
    this.leaveOtherRace(key, race);
    this.racerIndex.set(key, race.channelId);
    this.reattach(race, key, socketId);
    return race.snapshot(key);
  }

  // ---------- shared with Rooms ----------

  raceOf(identityKey: string): Race | undefined {
    const ch = this.racerIndex.get(identityKey);
    return ch ? this.racesByChannel.get(ch) : undefined;
  }

  raceOfSocket(socketId: string): Race | undefined {
    const ch = this.socketIndex.get(socketId);
    return ch ? this.racesByChannel.get(ch) : undefined;
  }

  emitError(socketId: string, error: { code: ErrorCode; message: string }) {
    this.opts.emitter.toSocket(socketId, 'race:error', error);
  }

  reattach(race: Race, key: string, socketId: string) {
    const r = race.racer(key);
    if (!r) return;
    // only a live old socket is "another tab"; a dead one is just a reconnect
    if (r.socketId && r.socketId !== socketId && r.connected) {
      this.emitError(r.socketId, {
        code: 'REPLACED',
        message: 'This race continued in another tab.',
      });
      this.socketIndex.delete(r.socketId);
    }
    r.socketId = socketId;
    r.connected = true;
    r.disconnectedAt = null;
    this.socketIndex.set(socketId, race.channelId);
    race.broadcastState();
    this.rooms.checkIdle(race);
  }

  /** PRD E12 – an identity holds at most one seat: leave any race other than `keep`. */
  leaveOtherRace(key: string, keep: Race) {
    const current = this.raceOf(key);
    if (current && current !== keep) this.leaveRace(current, key);
  }

  /** A socket is in one place: drop spectating, and any seat it holds outside `keep`. */
  releaseSocket(socketId: string, keep: Race) {
    if (this.detachSpectator(socketId)) return;
    const race = this.raceOfSocket(socketId);
    const r = race?.racerBySocket(socketId);
    if (race && r && race !== keep) {
      this.socketIndex.delete(socketId);
      this.leaveRace(race, r.racerId);
    }
  }

  createRace(mode: 'PUBLIC' | 'PRIVATE', roomCode: string | null = null): Race {
    const race = new Race({
      mode,
      roomCode,
      passage: toDTO(this.opts.passages.random()),
      timings: this.opts.timings,
      emitter: this.opts.emitter,
      rng: mulberry32(randomInt(2 ** 31)),
      now: this.now,
      ratingOf: this.opts.ratingOf,
      emotesAllowed: this.opts.emotesAllowed,
      onFinished: (r) => {
        void this.opts.onRaceFinished?.(r);
        // private rooms stay open for a rematch
        if (r.mode === 'PUBLIC')
          this.timersOf(r).later(RESULTS_LINGER_MS, () => this.deleteRace(r));
      },
      onEmpty: (r) => this.deleteRace(r),
    });
    this.racesByChannel.set(race.channelId, race);
    return race;
  }

  deleteRace(race: Race) {
    race.dispose();
    this.raceTimers.get(race.channelId)?.clear();
    this.raceTimers.delete(race.channelId);
    if (race.idleTimer) clearTimeout(race.idleTimer);
    race.idleTimer = null;
    if (this.racesByChannel.get(race.channelId) !== race) return;
    this.racesByChannel.delete(race.channelId);
    if (race.roomCode) this.rooms.byCode.delete(race.roomCode);
    for (const [k, ch] of this.racerIndex) if (ch === race.channelId) this.racerIndex.delete(k);
    for (const [s, ch] of this.socketIndex) if (ch === race.channelId) this.socketIndex.delete(s);
  }

  /** every race closed and every timer stopped (shutdown, tests) */
  dispose() {
    for (const race of [...this.racesByChannel.values()]) this.deleteRace(race);
    for (const timers of this.raceTimers.values()) timers.clear();
    this.raceTimers.clear();
  }

  /** timers still pending, the races' own included (tests) */
  get pendingTimers() {
    let n = 0;
    for (const t of this.raceTimers.values()) n += t.size;
    for (const r of this.racesByChannel.values()) n += r.pendingTimers + (r.idleTimer ? 1 : 0);
    return n;
  }

  // ---------- internals ----------

  private timersOf(race: Race): GameTimers {
    let timers = this.raceTimers.get(race.channelId);
    if (!timers) {
      timers = new GameTimers((err) =>
        log.error('Race manager timer failed', { raceId: race.raceId, err: errText(err) }),
      );
      this.raceTimers.set(race.channelId, timers);
    }
    return timers;
  }

  private detachSpectator(socketId: string): boolean {
    const race = this.raceOfSocket(socketId);
    if (!race?.spectators.has(socketId)) return false;
    this.socketIndex.delete(socketId);
    race.removeSpectator(socketId);
    this.rooms.checkIdle(race);
    return true;
  }

  private leaveRace(race: Race, key: string) {
    this.racerIndex.delete(key);
    race.leave(key);
    this.rooms.checkIdle(race);
  }
}
