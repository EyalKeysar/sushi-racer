import type { Identity, ServerToClientEvents } from '@sushi/shared';

/** One player at the table (server side). */
export interface Seat {
  playerId: string;
  identity: Identity;
  rating: number;
  /** join order, for choosing a host */
  joinSeq: number;
  socketId: string | null;
  connected: boolean;
  /** removes the player if they stay away */
  awayTimer: ReturnType<typeof setTimeout> | null;
  hearts: number;
  downed: boolean;
  /** held by the chef until a teammate rescues them */
  grabbed: boolean;
  damage: number;
  saves: number;
  revives: number;
  everDowned: boolean;
  /** for the emote cooldown */
  lastEmoteAt: number | null;
}

type RaidEvent = 'raid:state' | 'raid:error' | 'race:emote';

/** How a Raid talks to the outside world. */
export interface RaidEmitter {
  toSocket<E extends RaidEvent>(
    socketId: string,
    event: E,
    payload: Parameters<ServerToClientEvents[E]>[0],
  ): void;
}

/** What a finished raid hands over to be saved. */
export interface RaidOutcome {
  raidId: string;
  won: boolean;
  durationMs: number;
  /** anyone was downed at any time */
  teamDowned: boolean;
  players: Array<
    Pick<Seat, 'identity' | 'damage' | 'saves' | 'revives' | 'everDowned' | 'socketId'>
  >;
}
