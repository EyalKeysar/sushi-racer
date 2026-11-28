import { randomUUID } from 'node:crypto';
import {
  accuracy as accuracyPct,
  BOT_NAMES,
  PRIVATE_MAX_RACERS,
  PUBLIC_MAX_RACERS,
  PUBLIC_MIN_RACERS,
  RECENT_PASSAGES_TO_AVOID,
  RECONNECT_GRACE_MS,
  round2,
  SUSHI_KINDS,
  TICK_MS,
  timeLimitMs,
  wpm,
  type FinishPayload,
  type FinishResultDTO,
  type Identity,
  type PassageDTO,
  type ProgressPayload,
  type RacerDTO,
  type RaceSnapshot,
  type RaceStatus,
  type Rng,
} from '@sushi/shared';
import { Bot, botTargetWpm } from './Bot';
import { GameError } from './errors';
import type { RaceEmitter, RacerState, RaceTimings } from './types';

export interface RaceOptions {
  mode: 'PUBLIC' | 'PRIVATE';
  passage: PassageDTO;
  timings: RaceTimings;
  emitter: RaceEmitter;
  rng: Rng;
  roomCode?: string | null;
  now?: () => number;
  /** a human's typing speed, used to pace bots (ARCH §12.3; default 40) */
  ratingOf?: (identity: Identity) => number;
  /** called once per round when the race reaches FINISHED */
  onFinished?: (race: Race) => void;
  /** public: called when the last human leaves before RACING */
  onEmpty?: (race: Race) => void;
}

export function humanRacerId(id: Identity): string {
  return `${id.kind === 'user' ? 'u' : 'g'}:${id.id}`;
}

/** One race (public) or room (private): ARCH §11 state machine. Knows nothing about Socket.IO. */
export class Race {
  readonly channelId = randomUUID();
  readonly mode: 'PUBLIC' | 'PRIVATE';
  readonly createdAt: number;
  roundId = randomUUID();
  roomCode: string | null;
  passage: PassageDTO;
  status: RaceStatus = 'WAITING';
  racers: RacerState[] = [];
  /** socketId → spectator */
  spectators = new Set<string>();
  fillEndsAt: number | null = null;
  goAt: number | null = null;
  endsAt: number | null = null;
  /** racer count at GO (for persistence) */
  racerCountAtGo = 0;
  /** private: passages used recently in this room (avoided on rematch) */
  recentPassageIds: string[];
  /** private: identityKey of the room creator */
  creatorKey: string | null = null;
  /** private: spectators waiting for a seat in the next round (socketId → identity) */
  queued = new Map<string, Identity>();
  /** private: idle-close timer while no human is connected */
  idleTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly opts: RaceOptions;
  private readonly now: () => number;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private nextPlace = 1;
  private joinSeq = 0;
  private botCounter = 0;

  constructor(opts: RaceOptions) {
    this.opts = opts;
    this.mode = opts.mode;
    this.passage = opts.passage;
    this.recentPassageIds = [opts.passage.id];
    this.roomCode = opts.roomCode ?? null;
    this.now = opts.now ?? Date.now;
    this.createdAt = this.now();
    if (this.mode === 'PUBLIC') {
      this.fillEndsAt = this.createdAt + opts.timings.lobbyFillMs;
      this.later(opts.timings.lobbyFillMs, () => {
        if (this.status === 'WAITING') this.startCountdown();
      });
    }
  }

  // ---------- queries ----------

  get maxRacers() {
    return this.mode === 'PUBLIC' ? PUBLIC_MAX_RACERS : PRIVATE_MAX_RACERS;
  }
  get humans() {
    return this.racers.filter((r) => !r.isBot);
  }
  get connectedHumans() {
    return this.humans.filter((r) => r.connected);
  }
  get L() {
    return this.passage.text.length;
  }
  get raceId() {
    return this.roundId;
  }
  racer(racerId: string) {
    return this.racers.find((r) => r.racerId === racerId);
  }
  racerBySocket(socketId: string) {
    return this.racers.find((r) => r.socketId === socketId);
  }
  /**
   * ARCH §12.2 – private host: the creator while they're a connected racer, otherwise the
   * earliest-joined connected human. Public races have no host.
   */
  hostRacerId(): string | null {
    if (this.mode !== 'PRIVATE') return null;
    const creator = this.creatorKey ? this.racer(this.creatorKey) : undefined;
    if (creator?.connected) return creator.racerId;
    const first = [...this.connectedHumans].sort((a, b) => a.joinSeq - b.joinSeq)[0];
    return first?.racerId ?? null;
  }

  // ---------- spectators (private rooms + public spectating) ----------

  addSpectator(socketId: string, queuedIdentity?: Identity) {
    this.spectators.add(socketId);
    if (queuedIdentity) this.queued.set(socketId, queuedIdentity);
    this.broadcastState();
  }

  removeSpectator(socketId: string) {
    this.spectators.delete(socketId);
    this.queued.delete(socketId);
    this.broadcastState();
  }

  /**
   * ARCH §11 FINISHED → WAITING (private rematch): new round id and passage, drop
   * disconnected humans, promote queued spectators, reset everyone to the start line.
   */
  rematch(passage: PassageDTO): { promoted: Array<{ socketId: string; identity: Identity }> } {
    if (this.status !== 'FINISHED') throw new GameError('BAD_STATE', 'The race is not over yet');
    this.clearTimers();
    this.roundId = randomUUID();
    this.passage = passage;
    this.recentPassageIds = [passage.id, ...this.recentPassageIds].slice(
      0,
      RECENT_PASSAGES_TO_AVOID,
    );
    this.status = 'WAITING';
    this.goAt = null;
    this.endsAt = null;
    this.fillEndsAt = null;
    this.racerCountAtGo = 0;
    this.nextPlace = 1;
    this.racers = this.racers.filter((r) => r.isBot || r.connected);
    const promoted: Array<{ socketId: string; identity: Identity }> = [];
    for (const [socketId, identity] of [...this.queued]) {
      if (this.racers.length >= this.maxRacers) break;
      // a second tab of someone who already has a seat stays a spectator
      if (this.racer(humanRacerId(identity))) continue;
      this.queued.delete(socketId);
      this.spectators.delete(socketId);
      this.racers.push(
        this.newRacer({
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
    for (const r of this.racers) {
      r.status = 'WAITING';
      r.committed = 0;
      r.progressChars = 0;
      r.wpm = 0;
      r.accuracy = null;
      r.durationMs = null;
      r.place = null;
      if (r.bot) r.bot = new Bot(passage.text, r.bot.targetWpm, this.opts.rng);
    }
    this.compactSlots();
    this.broadcastState();
    return { promoted };
  }

  // ---------- membership ----------

  addHuman(identity: Identity, socketId: string): RacerState {
    const racerId = humanRacerId(identity);
    const existing = this.racer(racerId);
    if (existing) {
      existing.socketId = socketId;
      existing.connected = true;
      existing.disconnectedAt = null;
      this.broadcastState();
      return existing;
    }
    if (this.racers.length >= this.maxRacers) throw new GameError('ROOM_FULL', 'This race is full');
    const r = this.newRacer({
      racerId,
      identity,
      isBot: false,
      displayName: identity.displayName,
      sushi: identity.sushi,
      socketId,
    });
    this.racers.push(r);
    if (
      this.mode === 'PUBLIC' &&
      this.status === 'WAITING' &&
      this.racers.length >= this.maxRacers
    ) {
      this.startCountdown();
    } else {
      this.broadcastState();
    }
    return r;
  }

  addBot(baseWpm = this.humanBaseWpm()): RacerState {
    if (this.racers.length >= this.maxRacers) throw new GameError('ROOM_FULL', 'This race is full');
    const used = new Set(this.racers.map((r) => r.displayName));
    const name = BOT_NAMES.find((n) => !used.has(n)) ?? `Bot ${this.botCounter + 1}`;
    const target = botTargetWpm(baseWpm, this.opts.rng);
    const r = this.newRacer({
      racerId: `b:${++this.botCounter}`,
      identity: null,
      isBot: true,
      displayName: name,
      sushi: this.opts.rng.pick(SUSHI_KINDS),
      socketId: null,
    });
    r.bot = new Bot(this.passage.text, target, this.opts.rng);
    this.racers.push(r);
    return r;
  }

  /** Remove a racer entirely (only before RACING, or bots). */
  removeRacer(racerId: string) {
    this.racers = this.racers.filter((r) => r.racerId !== racerId);
    if (this.status === 'WAITING') this.compactSlots();
  }

  /** Public late join: replace the highest-slot bot with a human. */
  replaceBotWith(identity: Identity, socketId: string): RacerState {
    const bot = [...this.racers].reverse().find((r) => r.isBot);
    if (!bot) throw new GameError('ROOM_FULL', 'This race is full');
    this.racers = this.racers.filter((r) => r !== bot);
    return this.addHuman(identity, socketId);
  }

  /** race:leave semantics (PRD E8/E10). */
  leave(racerId: string): void {
    const r = this.racer(racerId);
    if (!r) return;
    if (this.status === 'WAITING' || this.status === 'COUNTDOWN') {
      this.removeRacer(racerId);
      this.broadcastState();
      if (this.humans.length === 0 && this.mode === 'PUBLIC') {
        this.dispose();
        this.opts.onEmpty?.(this);
      }
      return;
    }
    if (this.status === 'RACING') {
      if (r.status === 'RACING') this.markDnf(r);
      r.socketId = null;
      r.connected = false;
      this.broadcastState();
      this.checkEnd();
      return;
    }
    // FINISHED: just detach (the host may change)
    r.socketId = null;
    r.connected = false;
    this.broadcastState();
  }

  /** Socket dropped mid-race: keep the slot (grace handling in T23). */
  markDisconnected(racerId: string) {
    const r = this.racer(racerId);
    if (!r) return;
    r.connected = false;
    r.disconnectedAt = this.now();
    this.broadcastState();
  }

  // ---------- state machine ----------

  startCountdown() {
    if (this.status !== 'WAITING') throw new GameError('BAD_STATE', 'Race already started');
    this.clearTimers();
    if (this.mode === 'PUBLIC') {
      while (this.racers.length < PUBLIC_MIN_RACERS) this.addBot();
    }
    const now = this.now();
    this.status = 'COUNTDOWN';
    this.fillEndsAt = null;
    this.goAt = now + this.opts.timings.countdownMs;
    this.endsAt = this.goAt + timeLimitMs(this.L);
    this.later(this.opts.timings.countdownMs, () => this.go());
    this.broadcastState();
  }

  private go() {
    if (this.status !== 'COUNTDOWN') return;
    this.status = 'RACING';
    this.racerCountAtGo = this.racers.length;
    for (const r of this.racers) r.status = 'RACING';
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
    this.later((this.endsAt ?? 0) - this.now(), () => this.finish());
    this.broadcastState();
  }

  private tick() {
    if (this.status !== 'RACING' || this.goAt === null) return;
    const elapsed = this.now() - this.goAt;
    let changed = false;
    for (const r of this.racers) {
      if (!r.bot || r.status !== 'RACING') continue;
      r.progressChars = r.bot.progressAt(elapsed);
      r.wpm = elapsed < 1000 ? 0 : round2(wpm(r.progressChars, elapsed));
      if (r.progressChars >= this.L) {
        r.status = 'FINISHED';
        r.durationMs = r.bot.finishMs;
        r.wpm = round2(wpm(this.L, r.bot.finishMs));
        r.place = this.nextPlace++;
        changed = true;
      }
    }
    if (this.expireDisconnected()) changed = true;
    if (changed) this.broadcastState();
    this.broadcastTick();
    this.checkEnd();
  }

  /** ARCH §13.1 – racers gone longer than RECONNECT_GRACE_MS during RACING become DNF. */
  private expireDisconnected(): boolean {
    let changed = false;
    const now = this.now();
    for (const r of this.racers) {
      if (
        !r.isBot &&
        r.status === 'RACING' &&
        !r.connected &&
        r.disconnectedAt !== null &&
        now - r.disconnectedAt >= RECONNECT_GRACE_MS
      ) {
        this.markDnf(r);
        changed = true;
      }
    }
    return changed;
  }

  private checkEnd() {
    if (this.status !== 'RACING') return;
    if (this.humans.every((r) => r.status !== 'RACING')) this.finish();
  }

  finish() {
    if (this.status !== 'RACING') return;
    this.clearTimers();
    for (const r of this.racers) if (r.status === 'RACING') this.markDnf(r);
    this.status = 'FINISHED';
    this.broadcastState();
    this.opts.onFinished?.(this);
  }

  private markDnf(r: RacerState) {
    const elapsed = this.goAt === null ? 0 : this.now() - this.goAt;
    r.status = 'DNF';
    r.wpm = round2(wpm(r.progressChars, elapsed));
  }

  // ---------- racer input ----------

  handleProgress(racerId: string, p: ProgressPayload) {
    const r = this.racer(racerId);
    if (!r || this.status !== 'RACING' || r.status !== 'RACING' || p.raceId !== this.raceId) return;
    if (p.committed > p.progressChars || p.progressChars >= this.L) return;
    r.committed = p.committed;
    r.progressChars = p.progressChars;
    const elapsed = this.now() - (this.goAt ?? this.now());
    r.wpm = elapsed < 1000 ? 0 : round2(wpm(p.progressChars, elapsed));
  }

  handleFinish(racerId: string, p: FinishPayload): FinishResultDTO {
    const r = this.racer(racerId);
    if (!r) throw new GameError('NOT_IN_RACE', 'You are not in this race');
    if (this.status !== 'RACING' || r.status !== 'RACING' || p.raceId !== this.raceId) {
      throw new GameError('BAD_STATE', 'Not racing');
    }
    const durationMs = Math.max(1, this.now() - (this.goAt ?? this.now()));
    r.status = 'FINISHED';
    r.progressChars = this.L;
    r.committed = this.L;
    r.durationMs = durationMs;
    r.wpm = round2(wpm(this.L, durationMs));
    r.accuracy = round2(accuracyPct(p.correctKeystrokes, p.totalKeystrokes));
    r.place = this.nextPlace++;
    this.broadcastState();
    this.checkEnd();
    return { place: r.place, wpm: r.wpm, accuracy: r.accuracy, durationMs };
  }

  // ---------- output ----------

  toRacerDTO(r: RacerState): RacerDTO {
    return {
      racerId: r.racerId,
      displayName: r.displayName,
      sushi: r.sushi,
      slot: r.slot,
      isBot: r.isBot,
      isHost: r.racerId === this.hostRacerId(),
      connected: r.connected,
      status: r.status,
      progressChars: r.progressChars,
      wpm: r.wpm,
      accuracy: r.accuracy,
      durationMs: r.durationMs,
      place: r.place,
    };
  }

  snapshot(forRacerId: string | null): RaceSnapshot {
    const you = forRacerId ? this.racer(forRacerId) : undefined;
    return {
      raceId: this.raceId,
      channelId: this.channelId,
      mode: this.mode,
      roomCode: this.roomCode,
      status: this.status,
      passage: this.passage,
      racers: [...this.racers].sort((a, b) => a.slot - b.slot).map((r) => this.toRacerDTO(r)),
      maxRacers: this.maxRacers,
      spectatorCount: this.spectators.size,
      you: you?.racerId ?? null,
      youCommitted: you?.committed ?? 0,
      fillEndsAt: this.fillEndsAt,
      goAt: this.goAt,
      endsAt: this.endsAt,
      serverNow: this.now(),
    };
  }

  broadcastState() {
    for (const r of this.racers) {
      if (r.socketId && r.connected) {
        this.opts.emitter.toSocket(r.socketId, 'race:state', this.snapshot(r.racerId));
      }
    }
    for (const s of this.spectators)
      this.opts.emitter.toSocket(s, 'race:state', this.snapshot(null));
  }

  private broadcastTick() {
    const payload = {
      raceId: this.raceId,
      serverNow: this.now(),
      racers: this.racers.map((r) => ({
        racerId: r.racerId,
        progressChars: r.progressChars,
        wpm: r.wpm,
        status: r.status,
        connected: r.connected,
        place: r.place,
      })),
    };
    for (const r of this.racers) {
      if (r.socketId && r.connected) this.opts.emitter.toSocket(r.socketId, 'race:tick', payload);
    }
    for (const s of this.spectators) this.opts.emitter.toSocket(s, 'race:tick', payload);
  }

  // ---------- helpers ----------

  dispose() {
    this.clearTimers();
  }

  protected later(ms: number, fn: () => void) {
    this.timers.push(setTimeout(fn, Math.max(0, ms)));
  }

  protected clearTimers() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
  }

  protected compactSlots() {
    [...this.racers]
      .sort((a, b) => a.joinSeq - b.joinSeq)
      .forEach((r, i) => {
        r.slot = i;
      });
  }

  private lowestFreeSlot(): number {
    const used = new Set(this.racers.map((r) => r.slot));
    let s = 0;
    while (used.has(s)) s++;
    return s;
  }

  /** ARCH §12.3 – mean rating of the humans in the race (guests and new users count as 40) */
  private humanBaseWpm(): number {
    const ratings = this.humans.map((r) =>
      r.identity ? (this.opts.ratingOf?.(r.identity) ?? 40) : 40,
    );
    return ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 40;
  }

  private newRacer(p: {
    racerId: string;
    identity: Identity | null;
    isBot: boolean;
    displayName: string;
    sushi: RacerState['sushi'];
    socketId: string | null;
  }): RacerState {
    return {
      ...p,
      slot: this.lowestFreeSlot(),
      joinSeq: this.joinSeq++,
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
    };
  }
}
