import { randomUUID } from 'node:crypto';
import {
  accuracy as accuracyPct,
  DEFAULT_RULES,
  PRIVATE_MAX_RACERS,
  PUBLIC_MAX_RACERS,
  PUBLIC_MIN_RACERS,
  RECENT_PASSAGES_TO_AVOID,
  round2,
  TICK_MS,
  timeLimitMs,
  wpm,
  type FinishPayload,
  type EliminatePayload,
  type FinishResultDTO,
  type Identity,
  type PassageDTO,
  type ProgressPayload,
  type RacerDTO,
  type RaceRules,
  type RaceSnapshot,
  type RaceStatus,
  type Rng,
} from '@sushi/shared';
import { GameError } from './errors';
import { hooksFor } from './hooksFor';
import * as members from './raceMembers';
import * as output from './raceOutput';
import { compactSlots, humanRacerId, resetRacer } from './raceRacers';
import type { RaceRule } from './rules';
import { eliminate } from './suddenDeath';
import type { RaceEmitter, RacerState, RaceTimings } from './types';

export { humanRacerId };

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
  /** the mode's rules */
  hooks?: RaceRule[];
}

/** One race (public) or room (private): ARCH §11 state machine. Knows nothing about Socket.IO. */
export class Race {
  readonly channelId = randomUUID();
  readonly mode: 'PUBLIC' | 'PRIVATE';
  readonly createdAt: number;
  readonly opts: RaceOptions;
  readonly emitter: RaceEmitter;
  readonly now: () => number;
  readonly rng: Rng;
  hooks: RaceRule[];
  /** the table rules; change them with `setRules` */
  rules: RaceRules = { ...DEFAULT_RULES };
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
  /** counters for join order and bot ids */
  joinSeq = 0;
  botCounter = 0;

  private timers: ReturnType<typeof setTimeout>[] = [];
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private nextPlace = 1;

  constructor(opts: RaceOptions) {
    this.opts = opts;
    this.emitter = opts.emitter;
    this.rng = opts.rng;
    this.hooks = opts.hooks ?? [];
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

  /** private lobby only: change the table rules (a rematch keeps them) */
  setRules(rules: RaceRules) {
    if (this.mode !== 'PRIVATE' || this.status !== 'WAITING') {
      throw new GameError('BAD_STATE', 'The race already started');
    }
    this.rules = { ...rules };
    this.hooks = hooksFor(this.rules);
    this.broadcastState();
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
    const promoted = members.promoteQueued(this);
    for (const r of this.racers) {
      resetRacer(this, r);
      for (const hook of this.hooks) hook.onRoundReset?.(this, r);
    }
    compactSlots(this.racers);
    this.broadcastState();
    return { promoted };
  }

  // ---------- membership (raceMembers.ts) ----------

  addHuman(identity: Identity, socketId: string): RacerState {
    return members.addHuman(this, identity, socketId);
  }

  addBot(baseWpm?: number): RacerState {
    return members.addBot(this, baseWpm);
  }

  removeRacer(racerId: string) {
    members.removeRacer(this, racerId);
  }

  replaceBotWith(identity: Identity, socketId: string): RacerState {
    return members.replaceBotWith(this, identity, socketId);
  }

  leave(racerId: string): void {
    members.leave(this, racerId);
  }

  markDisconnected(racerId: string) {
    members.markDisconnected(this, racerId);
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
    for (const hook of this.hooks) hook.onGo?.(this);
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
      if (this.hooks.some((hook) => hook.onBotProgress?.(this, r))) {
        changed = true;
        continue;
      }
      if (r.progressChars >= this.L) {
        r.status = 'FINISHED';
        r.durationMs = r.bot.finishMs;
        r.wpm = round2(wpm(this.L, r.bot.finishMs));
        r.place = this.nextPlace++;
        changed = true;
      }
    }
    if (members.expireDisconnected(this)) changed = true;
    if (changed) this.broadcastState();
    output.broadcastTick(this);
    this.checkEnd();
  }

  /** finish the race once no human is still racing */
  checkEnd() {
    if (this.status !== 'RACING') return;
    if (this.humans.every((r) => r.status !== 'RACING')) this.finish();
  }

  finish() {
    if (this.status !== 'RACING') return;
    this.clearTimers();
    for (const r of this.racers) if (r.status === 'RACING') this.dnf(r);
    this.status = 'FINISHED';
    this.broadcastState();
    this.opts.onFinished?.(this);
  }

  /** end this racer's race without a finish; their speed is what they managed so far */
  dnf(r: RacerState) {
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

  /** Sudden Death: a racer's own report of their first wrong key */
  handleEliminate(racerId: string, p: EliminatePayload) {
    eliminate(this, racerId, p);
  }

  // ---------- output (raceOutput.ts) ----------

  toRacerDTO(r: RacerState): RacerDTO {
    return output.toRacerDTO(this, r);
  }

  snapshot(forRacerId: string | null): RaceSnapshot {
    return output.snapshot(this, forRacerId);
  }

  broadcastState() {
    output.broadcastState(this);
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
}
