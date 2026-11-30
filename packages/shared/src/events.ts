import type {
  ErrorCode,
  FinishResultDTO,
  RaceRules,
  RaceSnapshot,
  RaceTickDTO,
  RaidSnapshot,
  ServerNotice,
} from './types';

export type AckResponse<T> =
  { ok: true; data: T } | { ok: false; error: { code: ErrorCode; message: string } };
export type Ack<T> = (res: AckResponse<T>) => void;

export type Empty = Record<string, never>;

export interface ProgressPayload {
  raceId: string;
  committed: number;
  progressChars: number;
}

export interface FinishPayload {
  raceId: string;
  totalKeystrokes: number;
  correctKeystrokes: number;
}

export interface EliminatePayload {
  raceId: string;
  progressChars: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
}

export interface ClientToServerEvents {
  'time:sync': (p: { clientNow: number }, ack: Ack<{ serverNow: number }>) => void;
  'queue:join': (p: Empty, ack: Ack<RaceSnapshot>) => void;
  'race:spectate': (p: Empty, ack: Ack<RaceSnapshot>) => void;
  'room:create': (p: Empty, ack: Ack<{ code: string }>) => void;
  'room:join': (p: { code: string; spectator?: boolean }, ack: Ack<RaceSnapshot>) => void;
  'room:addBot': (p: Empty, ack: Ack<null>) => void;
  'room:removeBot': (p: { racerId: string }, ack: Ack<null>) => void;
  'room:start': (p: Empty, ack: Ack<null>) => void;
  'room:setRules': (p: RaceRules, ack: Ack<null>) => void;
  'room:rematch': (p: Empty, ack: Ack<null>) => void;
  'race:leave': (p: Empty, ack: Ack<null>) => void;
  'race:progress': (p: ProgressPayload) => void;
  'race:finish': (p: FinishPayload, ack: Ack<FinishResultDTO>) => void;
  'race:eliminate': (p: EliminatePayload, ack: Ack<null>) => void;
  'race:resync': (p: { raceId: string; channelId: string }, ack: Ack<RaceSnapshot>) => void;
  'race:emote': (p: { emoteId: string }, ack: Ack<null>) => void;
  'raid:create': (p: Empty, ack: Ack<{ code: string }>) => void;
  'raid:join': (p: { code: string }, ack: Ack<RaidSnapshot>) => void;
  'raid:start': (p: Empty, ack: Ack<null>) => void;
  /** a word of your own text, by its length */
  'raid:word': (p: { raidId: string; length: number }) => void;
  'raid:task': (p: { raidId: string; taskId: string }, ack: Ack<null>) => void;
  'raid:leave': (p: Empty, ack: Ack<null>) => void;
  'raid:rematch': (p: Empty, ack: Ack<null>) => void;
}

export interface ServerToClientEvents {
  'race:state': (s: RaceSnapshot) => void;
  'race:tick': (t: RaceTickDTO) => void;
  'race:error': (e: { code: ErrorCode; message: string }) => void;
  'server:notice': (n: ServerNotice | null) => void;
  'race:emote': (p: { racerId: string; emoteId: string }) => void;
  'raid:state': (s: RaidSnapshot) => void;
  'raid:error': (e: { code: ErrorCode; message: string }) => void;
  /** achievement ids you just earned in a race */
  'achievement:unlocked': (p: { ids: string[] }) => void;
}
