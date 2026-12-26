import type { Loadout } from './cosmetics';
import type { SUSHI_KINDS } from './constants';

export type SushiKind = (typeof SUSHI_KINDS)[number];
export type RaceMode = 'PUBLIC' | 'PRIVATE' | 'PRACTICE';
export type RaceStatus = 'WAITING' | 'COUNTDOWN' | 'RACING' | 'FINISHED';
export type RacerStatus = 'WAITING' | 'RACING' | 'FINISHED' | 'DNF';

export type FogLevel = 'MIST' | 'FOG' | 'WHITEOUT';
/** how a race or a practice run is played */
export interface RaceRules {
  suddenDeath: boolean;
  fog: FogLevel | null;
  /** Code Kitchen: type code in this language instead of prose */
  language: CodeLanguage | null;
}
export type TextKind = 'prose' | 'code';
export type CodeLanguage = 'python' | 'javascript' | 'c';
/** the games that store a `GameResult` */
export type GameKind = 'ENDLESS' | 'SUDDEN_DEATH' | 'SENSEI' | 'BOSS' | 'DEFENSE' | 'RAID' | 'RUN';

export interface Identity {
  kind: 'user' | 'guest';
  /** User.id or Guest.id */
  id: string;
  /** username for users, generated name for guests */
  displayName: string;
  sushi: SushiKind;
  /** unlocked looks being worn (accounts only) */
  cosmetics?: Loadout;
}

export interface PassageDTO {
  id: string;
  text: string;
  title: string;
  author: string;
  year: number;
  kind: TextKind;
  /** set for code passages */
  language: CodeLanguage | null;
}

export interface RacerDTO {
  /** "u:<userId>" | "g:<guestId>" | "b:<n>" */
  racerId: string;
  displayName: string;
  sushi: SushiKind;
  /** 0-based lane index; re-compacted only while WAITING and on rematch */
  slot: number;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  status: RacerStatus;
  progressChars: number;
  /** live WPM while racing, final when finished */
  wpm: number;
  /** null for bots and while racing */
  accuracy: number | null;
  /** official duration when finished */
  durationMs: number | null;
  place: number | null;
  /** Sudden Death: out after a wrong key (the status is DNF) */
  eliminated: boolean;
  /** unlocked looks being worn; bots have none */
  cosmetics?: Loadout;
}

export interface RaceSnapshot {
  /** round id (new on each private rematch); used as Race.id in DB */
  raceId: string;
  /** stable per Race object (public race or private room) */
  channelId: string;
  mode: 'PUBLIC' | 'PRIVATE';
  roomCode: string | null;
  status: RaceStatus;
  rules: RaceRules;
  passage: PassageDTO;
  /** sorted by slot */
  racers: RacerDTO[];
  maxRacers: number;
  spectatorCount: number;
  /** your racerId; null when spectating */
  you: string | null;
  /** server-known committed chars for you (resume after reconnect) */
  youCommitted: number;
  /** server epoch ms (public WAITING only) */
  fillEndsAt: number | null;
  /** server epoch ms when typing starts (COUNTDOWN/RACING/FINISHED) */
  goAt: number | null;
  /** goAt + time limit */
  endsAt: number | null;
  /** server epoch ms when snapshot was created */
  serverNow: number;
}

export interface RaceTickDTO {
  raceId: string;
  serverNow: number;
  racers: Array<
    Pick<
      RacerDTO,
      'racerId' | 'progressChars' | 'wpm' | 'status' | 'connected' | 'place' | 'eliminated'
    >
  >;
}

export interface FinishResultDTO {
  /** always null for practice */
  place: number | null;
  wpm: number;
  accuracy: number;
  durationMs: number;
}

export interface ProfileDTO {
  username: string;
  sushi: SushiKind;
  /** ISO date */
  joinedAt: string;
  races: number;
  wins: number;
  practiceRaces: number;
  avgWpmAll: number | null;
  avgWpmLast10: number | null;
  bestWpm: number | null;
  avgAccuracy: number | null;
  /** oldest → newest, ≤ 50 */
  chart: Array<{ wpm: number; mode: RaceMode; createdAt: string }>;
  /** newest first, ≤ 20 */
  recent: Array<{
    raceId: string;
    createdAt: string;
    mode: RaceMode;
    place: number | null;
    racerCount: number;
    wpm: number;
    accuracy: number | null;
    finished: boolean;
    passageTitle: string;
  }>;
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  sushi: SushiKind;
  wpm: number;
  accuracy: number | null;
  races: number;
}

export interface GameBoardRow {
  rank: number;
  username: string;
  sushi: SushiKind;
  score: number;
  durationMs: number;
  /** ISO date */
  createdAt: string;
}

/** what admins can change at run time */
export interface ServerSettings {
  registrationOpen: boolean;
  emotesEnabled: boolean;
  studioAccess: 'admins' | 'accounts';
}

/** a message from the admins, shown to everyone until it expires */
export interface ServerNotice {
  message: string;
  /** server epoch ms */
  expiresAt: number;
}

export interface LiveRace {
  channelId: string;
  mode: 'PUBLIC' | 'PRIVATE';
  roomCode: string | null;
  status: RaceStatus;
  rules: RaceRules;
  spectators: number;
  racers: Array<{
    racerId: string;
    displayName: string;
    isBot: boolean;
    status: RacerStatus;
    connected: boolean;
    progressPct: number;
  }>;
}

export interface LiveDTO {
  races: LiveRace[];
  notice: ServerNotice | null;
}

export interface AdminUserRow {
  id: string;
  username: string;
  role: 'player' | 'admin';
  /** ISO date */
  createdAt: string;
  races: number;
}

export interface AdminUsersDTO {
  users: AdminUserRow[];
  total: number;
}

export interface AdminPassageRow {
  id: string;
  title: string;
  author: string;
  text: string;
  kind: TextKind;
  language: string | null;
  source: 'builtin' | 'studio';
  active: boolean;
  disabled: boolean;
  /** 1..5, 0 = not rated */
  difficulty: number;
}

export interface AdminPassagesDTO {
  passages: AdminPassageRow[];
  total: number;
}

export interface AuditEntry {
  id: string;
  /** null once the admin's account is gone */
  admin: string | null;
  action: string;
  target: string;
  /** ISO date */
  createdAt: string;
}

export interface AdminServerDTO {
  version: string;
  uptimeSec: number;
  dbBytes: number;
  /** ISO date of the newest automatic backup, or null */
  lastAutoBackupAt: string | null;
  /** newest first, at most 100 */
  audit: AuditEntry[];
}

export interface StudioPreviewDTO {
  passages: Array<{ text: string; difficulty: number }>;
  /** sentences that did not fit into a passage */
  dropped: number;
}

export interface StudioPassage {
  id: string;
  title: string;
  author: string;
  year: number;
  text: string;
  difficulty: number;
  disabled: boolean;
}

export interface StudioPassagesDTO {
  passages: StudioPassage[];
}

export type RaidStatus = 'LOBBY' | 'FIGHT' | 'WON' | 'LOST';
/** what the chef does */
export type RaidAttack = 'SHIELD' | 'STEAM' | 'GRAB' | 'FEAST';

export interface RaidPlayer {
  playerId: string;
  displayName: string;
  sushi: SushiKind;
  isHost: boolean;
  connected: boolean;
  hearts: number;
  downed: boolean;
  /** grabbed by the chef, or disconnected */
  frozen: boolean;
  damage: number;
  saves: number;
  revives: number;
  cosmetics?: Loadout;
}

export interface RaidTask {
  id: string;
  kind: 'SHIELD' | 'RESCUE' | 'FEAST' | 'REVIVE';
  /** a playerId, or null for any other standing player */
  assignee: string | null;
  target: string;
  word: string;
  endsAt: number | null;
}

export interface RaidSnapshot {
  raidId: string;
  code: string;
  status: RaidStatus;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  players: RaidPlayer[];
  tasks: RaidTask[];
  steamUntil: number | null;
  /** the chef is about to attack */
  windingUp: boolean;
  endsAt: number | null;
  seed: number;
  you: string | null;
  serverNow: number;
}

export type ErrorCode =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'USERNAME_TAKEN'
  | 'BAD_CREDENTIALS'
  | 'RATE_LIMITED'
  | 'UNSUPPORTED_MEDIA'
  | 'INTERNAL'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_CLOSED'
  | 'RACE_NOT_FOUND'
  | 'NOT_HOST'
  | 'BAD_STATE'
  | 'NOT_IN_RACE'
  | 'REPLACED'
  | 'NO_RACES'
  | 'NO_IDENTITY'
  | 'ALREADY_PLAYED'
  | 'KICKED'
  | 'CONFIRM_PASSWORD';

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; fields?: Record<string, string> };
}
