import type { Identity, RacerStatus, ServerToClientEvents, SushiKind } from '@sushi/shared';
import type { Bot } from './Bot';

/** Server-internal racer state (ARCH T18). */
export interface RacerState {
  racerId: string;
  identity: Identity | null;
  isBot: boolean;
  displayName: string;
  sushi: SushiKind;
  slot: number;
  /** join order, for host election and tie-breaks */
  joinSeq: number;
  socketId: string | null;
  connected: boolean;
  disconnectedAt: number | null;
  status: RacerStatus;
  committed: number;
  progressChars: number;
  wpm: number;
  accuracy: number | null;
  durationMs: number | null;
  place: number | null;
  bot: Bot | null;
  /** Sudden Death: knocked out by a wrong key */
  eliminated: boolean;
  /** Sudden Death bots: the position where they slip, if they do */
  failAtChars: number | null;
  /** for the emote cooldown */
  lastEmoteAt: number | null;
}

type EventName = keyof ServerToClientEvents;

/** How a Race talks to the outside world (Socket.IO in production, a recorder in tests). */
export interface RaceEmitter {
  toSocket<E extends EventName>(
    socketId: string,
    event: E,
    payload: Parameters<ServerToClientEvents[E]>[0],
  ): void;
}

export interface RaceTimings {
  countdownMs: number;
  lobbyFillMs: number;
}
