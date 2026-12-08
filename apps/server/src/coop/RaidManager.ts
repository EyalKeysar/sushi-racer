import { randomInt } from 'node:crypto';
import {
  isValidRoomCode,
  mulberry32,
  normalizeRoomCode,
  PRIVATE_IDLE_CLOSE_MS,
  type Identity,
  type RaidSnapshot,
} from '@sushi/shared';
import { identityKey } from '../auth/identity';
import { GameError } from '../race/errors';
import { Closing } from '../lifecycle/closing';
import { generateRoomCode } from '../race/roomCode';
import { Raid } from './Raid';
import type { RaidEmitter, RaidOutcome } from './types';

export interface RaidManagerOptions {
  emitter: RaidEmitter;
  ratingOf?: (identity: Identity) => number;
  onEnd?: (outcome: RaidOutcome) => void;
  now?: () => number;
  /** set while the server shuts down (no new fights) */
  closing?: Closing;
}

const DEFAULT_RATING = 40;

/** The raids on this server, and which socket sits at which table. */
export class RaidManager {
  readonly byCode = new Map<string, Raid>();
  /** socketId → raid code */
  private readonly sockets = new Map<string, string>();
  /** player id → raid code */
  private readonly players = new Map<string, string>();
  private readonly idle = new Map<string, ReturnType<typeof setTimeout>>();

  readonly closing: Closing;

  constructor(private readonly opts: RaidManagerOptions) {
    this.closing = opts.closing ?? new Closing();
  }

  /** fights in progress */
  get fightsRunning() {
    return [...this.byCode.values()].filter((r) => r.status === 'FIGHT').length;
  }

  create(identity: Identity): { code: string } {
    this.closing.assertOpen();
    const code = generateRoomCode((c) => this.byCode.has(c));
    const raid: Raid = new Raid({
      code,
      emitter: this.opts.emitter,
      rng: mulberry32(randomInt(2 ** 31)),
      now: this.opts.now,
      onEnd: (outcome) => {
        this.opts.onEnd?.(outcome);
        this.tidy(raid);
      },
      onRemoved: (seat) => {
        if (this.players.get(seat.playerId) === code) this.players.delete(seat.playerId);
        // after the raid has finished with the change that removed them
        queueMicrotask(() => this.tidy(raid));
      },
    });
    raid.creatorId = identityKey(identity);
    this.byCode.set(code, raid);
    this.tidy(raid); // nobody has joined yet
    return { code };
  }

  join(identity: Identity, socketId: string, rawCode: string): RaidSnapshot {
    const code = normalizeRoomCode(rawCode);
    const raid = isValidRoomCode(code) ? this.byCode.get(code) : undefined;
    if (!raid) throw new GameError('ROOM_NOT_FOUND', 'Raid not found.');
    const playerId = identityKey(identity);
    const before = raid.seat(playerId);
    const oldSocket = before?.connected ? before.socketId : null;

    // refused (full, already started) leaves you where you were
    raid.join(identity, socketId, this.opts.ratingOf?.(identity) ?? DEFAULT_RATING);
    // one table per player, and so per socket
    const elsewhere = this.players.get(playerId);
    if (elsewhere && elsewhere !== code) this.removeFrom(elsewhere, playerId);
    if (oldSocket && oldSocket !== socketId) {
      this.sockets.delete(oldSocket);
      this.opts.emitter.toSocket(oldSocket, 'raid:error', {
        code: 'REPLACED',
        message: 'This raid continued in another tab.',
      });
    }
    this.sockets.set(socketId, code);
    this.players.set(playerId, code);
    this.tidy(raid);
    return raid.snapshot(playerId);
  }

  start(socketId: string) {
    this.closing.assertOpen();
    const { raid, playerId } = this.at(socketId);
    raid.start(playerId);
  }

  /** no answer: a word for a fight that is over is simply dropped */
  word(socketId: string, raidId: string, length: number) {
    const code = this.sockets.get(socketId);
    const raid = code ? this.byCode.get(code) : undefined;
    const seat = raid?.seats.find((s) => s.socketId === socketId);
    if (raid && seat && raid.raidId === raidId) raid.word(seat.playerId, length);
  }

  task(socketId: string, raidId: string, taskId: string) {
    const { raid, playerId } = this.at(socketId);
    if (raid.raidId !== raidId) throw new GameError('BAD_STATE', 'That task is gone.');
    raid.task(playerId, taskId);
  }

  rematch(socketId: string) {
    this.closing.assertOpen();
    const { raid, playerId } = this.at(socketId);
    raid.rematch(playerId);
  }

  leave(socketId: string) {
    const code = this.sockets.get(socketId);
    if (!code) return;
    this.sockets.delete(socketId);
    const seat = this.byCode.get(code)?.seats.find((s) => s.socketId === socketId);
    if (seat) this.removeFrom(code, seat.playerId);
  }

  disconnect(socketId: string) {
    const code = this.sockets.get(socketId);
    if (!code) return;
    this.sockets.delete(socketId);
    const raid = this.byCode.get(code);
    const seat = raid?.seats.find((s) => s.socketId === socketId);
    if (!raid || !seat) return;
    raid.disconnect(seat.playerId);
    this.tidy(raid);
  }

  /** the raid this socket sits in, for its other features (emotes) */
  seatOf(socketId: string) {
    const code = this.sockets.get(socketId);
    const raid = code ? this.byCode.get(code) : undefined;
    const seat = raid?.seats.find((s) => s.socketId === socketId);
    return raid && seat ? { raid, seat } : null;
  }

  dispose() {
    for (const raid of [...this.byCode.values()]) this.close(raid);
  }

  private at(socketId: string) {
    const found = this.seatOf(socketId);
    if (!found) throw new GameError('NOT_IN_RACE', 'You are not in a raid');
    return { raid: found.raid, playerId: found.seat.playerId };
  }

  private removeFrom(code: string, playerId: string) {
    const raid = this.byCode.get(code);
    const socketId = raid?.seat(playerId)?.socketId;
    if (socketId) this.sockets.delete(socketId);
    this.players.delete(playerId);
    raid?.remove(playerId);
    if (raid) this.tidy(raid);
  }

  /**
   * A finished raid nobody is connected to goes at once; any other empty one after half an hour.
   */
  private tidy(raid: Raid) {
    if (this.byCode.get(raid.code) !== raid) return;
    const timer = this.idle.get(raid.code);
    if (raid.connected.length > 0) {
      if (timer) clearTimeout(timer);
      this.idle.delete(raid.code);
    } else if (raid.status === 'WON' || raid.status === 'LOST') {
      this.close(raid);
    } else if (!timer) {
      this.idle.set(
        raid.code,
        setTimeout(() => this.close(raid), PRIVATE_IDLE_CLOSE_MS),
      );
    }
  }

  private close(raid: Raid) {
    const timer = this.idle.get(raid.code);
    if (timer) clearTimeout(timer);
    this.idle.delete(raid.code);
    raid.dispose();
    for (const s of raid.seats) this.players.delete(s.playerId);
    this.byCode.delete(raid.code);
  }
}
