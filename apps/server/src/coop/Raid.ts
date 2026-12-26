import { randomUUID } from 'node:crypto';
import {
  RAID_ATTACK_EVERY_MS,
  RAID_DISCONNECT_GRACE_MS,
  RAID_HEARTS,
  RAID_MAX_PLAYERS,
  RAID_TICK_MS,
  RAID_TIME_LIMIT_MS,
  raidHp,
  raidPhase,
  type Identity,
  type RaidSnapshot,
  type RaidStatus,
  type RaidTask,
  type Rng,
} from '@sushi/shared';
import { identityKey } from '../auth/identity';
import { takeEmoteTurn } from '../race/emotes';
import { GameError } from '../race/errors';
import { GameTimers } from '../race/gameTimers';
import { stopRaidAfterFailure } from './raidFailure';
import {
  clearTasksOf,
  completeTask,
  expireTasks,
  settleAttack,
  standing,
  startAttack,
  updateWindup,
} from './attacks';
import { raidSnapshot } from './raidOutput';
import type { RaidEmitter, RaidOutcome, Seat } from './types';

export interface RaidOptions {
  code: string;
  emitter: RaidEmitter;
  rng: Rng;
  now?: () => number;
  /** called once per fight, when it is won or lost */
  onEnd?: (outcome: RaidOutcome) => void;
  /** called when somebody is removed (they left, or stayed away too long) */
  onRemoved?: (seat: Seat) => void;
}

/** One co-op table: lobby, fight and result. The server decides everything. No Socket.IO. */
export class Raid {
  raidId = randomUUID();
  readonly code: string;
  readonly rng: Rng;
  readonly now: () => number;
  status: RaidStatus = 'LOBBY';
  seats: Seat[] = [];
  /** the player who made the raid */
  creatorId: string | null = null;
  tasks: RaidTask[] = [];
  taskCount = 0;
  hp = 0;
  maxHp = 0;
  phase: 1 | 2 | 3 = 1;
  steamUntil: number | null = null;
  startedAt = 0;
  endsAt: number | null = null;
  /** seeds every player's words */
  seed = 0;
  attacking = false;
  nextAttackAt = 0;
  windingUp = false;
  teamDowned = false;
  private joinSeq = 0;
  /** health changed since the last broadcast */
  private dirty = false;
  private ticker: ReturnType<typeof setInterval> | null = null;
  private readonly timers = new GameTimers((err) =>
    stopRaidAfterFailure(this, this.opts.emitter, err),
  );

  constructor(private readonly opts: RaidOptions) {
    this.code = opts.code;
    this.rng = opts.rng;
    this.now = opts.now ?? Date.now;
  }

  // ---------- queries ----------

  seat(playerId: string) {
    return this.seats.find((s) => s.playerId === playerId);
  }

  get connected() {
    return this.seats.filter((s) => s.connected);
  }

  /** the creator while they are here, otherwise whoever has been here longest */
  hostId(): string | null {
    const here = [...this.connected].sort((a, b) => a.joinSeq - b.joinSeq);
    return (here.find((s) => s.playerId === this.creatorId) ?? here[0])?.playerId ?? null;
  }

  snapshot(forPlayerId: string | null): RaidSnapshot {
    return raidSnapshot(this, forPlayerId);
  }

  broadcast() {
    this.dirty = false;
    for (const s of this.seats) {
      if (!s.socketId || !s.connected) continue;
      this.opts.emitter.toSocket(s.socketId, 'raid:state', this.snapshot(s.playerId));
    }
  }

  // ---------- membership ----------

  /** Sits down, or comes back to your own seat. */
  join(identity: Identity, socketId: string, rating: number): Seat {
    const playerId = identityKey(identity);
    let seat = this.seat(playerId);
    if (!seat) {
      if (this.status !== 'LOBBY') {
        throw new GameError('ROOM_CLOSED', 'That raid already started.');
      }
      if (this.seats.length >= RAID_MAX_PLAYERS) {
        throw new GameError('ROOM_FULL', `This table is full (${RAID_MAX_PLAYERS}/6).`);
      }
      seat = this.newSeat(playerId, identity, rating);
      this.seats.push(seat);
    }
    this.clearAway(seat);
    Object.assign(seat, { identity, socketId, connected: true });
    this.broadcast();
    return seat;
  }

  private newSeat(playerId: string, identity: Identity, rating: number): Seat {
    return {
      playerId,
      identity,
      rating,
      joinSeq: this.joinSeq++,
      socketId: null,
      connected: false,
      awayTimer: null,
      hearts: RAID_HEARTS,
      downed: false,
      grabbed: false,
      damage: 0,
      saves: 0,
      revives: 0,
      everDowned: false,
      lastEmoteAt: null,
    };
  }

  /** the connection dropped: the seat is kept, frozen, for a while */
  disconnect(playerId: string) {
    const seat = this.seat(playerId);
    if (!seat) return;
    seat.connected = false;
    seat.socketId = null;
    this.clearAway(seat);
    seat.awayTimer = this.timers.later(RAID_DISCONNECT_GRACE_MS, () => this.remove(playerId));
    this.broadcast();
  }

  remove(playerId: string) {
    const seat = this.seat(playerId);
    if (!seat) return;
    this.clearAway(seat);
    this.seats = this.seats.filter((s) => s !== seat);
    clearTasksOf(this, playerId);
    this.opts.onRemoved?.(seat);
    settleAttack(this);
    if (!this.checkDefeat()) this.broadcast();
  }

  private clearAway(seat: Seat) {
    this.timers.cancel(seat.awayTimer);
    seat.awayTimer = null;
  }

  // ---------- the fight ----------

  private requireHost(playerId: string) {
    if (this.hostId() !== playerId) {
      throw new GameError('NOT_HOST', 'Only the host can do that');
    }
  }

  start(playerId: string) {
    this.requireHost(playerId);
    if (this.status !== 'LOBBY') throw new GameError('BAD_STATE', 'The raid already started');
    const now = this.now();
    this.status = 'FIGHT';
    this.maxHp = raidHp(this.seats.map((s) => s.rating));
    this.hp = this.maxHp;
    this.phase = 1;
    this.seed = this.rng.int(0, 2 ** 31);
    this.startedAt = now;
    this.endsAt = now + RAID_TIME_LIMIT_MS;
    this.nextAttackAt = now + RAID_ATTACK_EVERY_MS[0];
    this.ticker = this.timers.every(RAID_TICK_MS, () => this.tick());
    this.broadcast();
  }

  /** a player typed a word of their own text */
  word(playerId: string, length: number) {
    const seat = this.seat(playerId);
    if (this.status !== 'FIGHT' || !seat || !standing(seat)) return;
    const dealt = Math.min(length, this.hp);
    seat.damage += dealt;
    this.hp -= dealt;
    const phase = raidPhase(this.hp, this.maxHp);
    const turned = phase !== this.phase;
    this.phase = phase;
    this.dirty = true;
    if (this.hp <= 0) this.end(true);
    // health alone waits for the next tick: four times a second is plenty
    else if (turned) this.broadcast();
  }

  task(playerId: string, taskId: string) {
    const seat = this.seat(playerId);
    if (this.status !== 'FIGHT' || !seat) throw new GameError('BAD_STATE', 'The fight is over.');
    completeTask(this, seat, taskId);
    settleAttack(this);
    this.broadcast();
  }

  /** a player's emote, shown to the whole table */
  emote(playerId: string, emoteId: string) {
    const seat = this.seat(playerId);
    if (!seat) return;
    takeEmoteTurn(seat, this.now());
    for (const s of this.seats) {
      if (!s.socketId || !s.connected) continue;
      this.opts.emitter.toSocket(s.socketId, 'race:emote', { racerId: playerId, emoteId });
    }
  }

  private tick() {
    const now = this.now();
    if (this.endsAt !== null && now >= this.endsAt) {
      this.end(false);
      return;
    }
    let changed = expireTasks(this);
    if (this.steamUntil !== null && now >= this.steamUntil) {
      this.steamUntil = null;
      changed = true;
    }
    if (this.checkDefeat()) return;
    settleAttack(this);
    if (!this.attacking && now >= this.nextAttackAt && startAttack(this)) changed = true;
    if (updateWindup(this)) changed = true;
    if (changed || this.dirty) this.broadcast();
  }

  /** everyone down (or gone): the fight is lost */
  private checkDefeat(): boolean {
    if (this.status !== 'FIGHT' || this.seats.some((s) => !s.downed)) return false;
    this.end(false);
    return true;
  }

  private end(won: boolean) {
    if (this.status !== 'FIGHT') return;
    this.halt();
    this.status = won ? 'WON' : 'LOST';
    this.tasks = [];
    this.steamUntil = null;
    this.attacking = false;
    this.windingUp = false;
    for (const s of this.seats) s.grabbed = false;
    this.broadcast();
    if (this.seats.length === 0) return;
    this.opts.onEnd?.({
      raidId: this.raidId,
      won,
      durationMs: Math.max(0, this.now() - this.startedAt),
      teamDowned: this.teamDowned,
      players: this.seats.map((s) => ({ ...s })),
    });
  }

  /** back to the lobby for another go; those who are away are dropped */
  rematch(playerId: string) {
    this.requireHost(playerId);
    if (this.status !== 'WON' && this.status !== 'LOST') {
      throw new GameError('BAD_STATE', 'The fight is not over yet');
    }
    for (const s of this.seats.filter((x) => !x.connected)) {
      this.clearAway(s);
      this.seats = this.seats.filter((x) => x !== s);
      this.opts.onRemoved?.(s);
    }
    this.raidId = randomUUID();
    this.status = 'LOBBY';
    this.endsAt = null;
    this.phase = 1;
    this.teamDowned = false;
    for (const s of this.seats) {
      Object.assign(s, {
        hearts: RAID_HEARTS,
        downed: false,
        damage: 0,
        saves: 0,
        revives: 0,
        everDowned: false,
      });
    }
    this.broadcast();
  }

  /** stop the fight's clock (also raidFailure.ts) */
  halt() {
    this.timers.cancel(this.ticker);
    this.ticker = null;
  }

  /** timers still pending (tests) */
  get pendingTimers() {
    return this.timers.size;
  }

  dispose() {
    this.halt();
    for (const s of this.seats) this.clearAway(s);
    this.timers.clear();
  }
}
