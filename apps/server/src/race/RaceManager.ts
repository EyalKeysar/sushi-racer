import { randomInt } from 'node:crypto';
import {
  LATE_JOIN_CUTOFF_MS,
  LOBBY_DISCONNECT_GRACE_MS,
  mulberry32,
  RESULTS_LINGER_MS,
  type FinishPayload,
  type FinishResultDTO,
  type Identity,
  type ProgressPayload,
  type RaceSnapshot,
} from '@sushi/shared';
import type { PassageService } from '../passages/passageService';
import { toDTO } from '../passages/passageService';
import { GameError } from './errors';
import { humanRacerId, Race } from './Race';
import type { RaceEmitter, RaceTimings } from './types';

export interface RaceManagerOptions {
  emitter: RaceEmitter;
  passages: PassageService;
  timings: RaceTimings;
  /** persistence hook (prisma in production, a spy in tests) */
  onRaceFinished?: (race: Race) => void | Promise<void>;
  now?: () => number;
}

/** ARCH §12 – registry of live races, matchmaking, socket ↔ racer index. */
export class RaceManager {
  readonly racesByChannel = new Map<string, Race>();
  /** identityKey ("u:..."/"g:...") → channelId of the race they are a racer in */
  readonly racerIndex = new Map<string, string>();
  /** socketId → channelId */
  readonly socketIndex = new Map<string, string>();
  /** socketId → identityKey for every connected socket (live stats) */
  private readonly online = new Map<string, string>();
  private readonly now: () => number;

  constructor(private readonly opts: RaceManagerOptions) {
    this.now = opts.now ?? Date.now;
  }

  get racesById(): Map<string, Race> {
    return new Map([...this.racesByChannel.values()].map((r) => [r.raceId, r]));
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
    const key = humanRacerId(identity);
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

    const race = candidates[0] ?? this.createPublic();
    if (race.racers.length >= race.maxRacers) race.replaceBotWith(identity, socketId);
    else race.addHuman(identity, socketId);
    this.racerIndex.set(key, race.channelId);
    this.socketIndex.set(socketId, race.channelId);
    return race.snapshot(key);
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

  leave(identity: Identity, socketId: string) {
    const key = humanRacerId(identity);
    const race = this.raceOf(key);
    this.socketIndex.delete(socketId);
    if (race) this.leaveRace(race, key);
  }

  /**
   * ARCH §13.1 – keep the slot for a while: 5 s in the lobby/countdown, 30 s while racing
   * (the 30 s check runs in Race ticks).
   */
  disconnect(socketId: string) {
    this.online.delete(socketId);
    const channelId = this.socketIndex.get(socketId);
    this.socketIndex.delete(socketId);
    if (!channelId) return;
    const race = this.racesByChannel.get(channelId);
    const r = race?.racerBySocket(socketId);
    if (!race || !r) return;
    const identityKey = r.racerId;
    if (race.status === 'FINISHED') {
      r.connected = false;
      return;
    }
    race.markDisconnected(identityKey);
    if (race.status === 'WAITING' || race.status === 'COUNTDOWN') {
      setTimeout(() => {
        const still = race.racer(identityKey);
        if (
          still &&
          !still.connected &&
          (race.status === 'WAITING' || race.status === 'COUNTDOWN') &&
          this.racesByChannel.get(race.channelId) === race
        ) {
          this.leaveRace(race, identityKey);
        }
      }, LOBBY_DISCONNECT_GRACE_MS);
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
    this.racerIndex.set(key, race.channelId);
    this.reattach(race, key, socketId);
    return race.snapshot(key);
  }

  // ---------- internals ----------

  raceOf(identityKey: string): Race | undefined {
    const ch = this.racerIndex.get(identityKey);
    return ch ? this.racesByChannel.get(ch) : undefined;
  }

  private reattach(race: Race, key: string, socketId: string) {
    const r = race.racer(key);
    if (!r) return;
    // only a live old socket is "another tab"; a dead one is just a reconnect
    if (r.socketId && r.socketId !== socketId && r.connected) {
      this.opts.emitter.toSocket(r.socketId, 'race:error', {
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
  }

  private leaveRace(race: Race, key: string) {
    this.racerIndex.delete(key);
    race.leave(key);
  }

  private createPublic(): Race {
    const race = new Race({
      mode: 'PUBLIC',
      passage: toDTO(this.opts.passages.random()),
      timings: this.opts.timings,
      emitter: this.opts.emitter,
      rng: mulberry32(randomInt(2 ** 31)),
      now: this.now,
      onFinished: (r) => {
        void this.opts.onRaceFinished?.(r);
        setTimeout(() => this.deleteRace(r), RESULTS_LINGER_MS);
      },
      onEmpty: (r) => this.deleteRace(r),
    });
    this.racesByChannel.set(race.channelId, race);
    return race;
  }

  deleteRace(race: Race) {
    race.dispose();
    if (this.racesByChannel.get(race.channelId) !== race) return;
    this.racesByChannel.delete(race.channelId);
    for (const [k, ch] of this.racerIndex) if (ch === race.channelId) this.racerIndex.delete(k);
    for (const [s, ch] of this.socketIndex) if (ch === race.channelId) this.socketIndex.delete(s);
  }
}
