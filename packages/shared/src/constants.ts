export const SUSHI_KINDS = [
  'salmon-nigiri',
  'tuna-maki',
  'tamago',
  'ebi-nigiri',
  'kappa-maki',
  'ikura-gunkan',
  'unagi-nigiri',
  'inari',
] as const;
export const SUSHI_NAMES: Record<(typeof SUSHI_KINDS)[number], string> = {
  'salmon-nigiri': 'Salmon Nigiri',
  'tuna-maki': 'Tuna Maki',
  tamago: 'Tamago',
  'ebi-nigiri': 'Ebi Nigiri',
  'kappa-maki': 'Kappa Maki',
  'ikura-gunkan': 'Ikura Gunkan',
  'unagi-nigiri': 'Unagi Nigiri',
  inari: 'Inari',
};
export const DEFAULT_SUSHI = 'salmon-nigiri';
export const BOT_NAMES = [
  'Kappa Chan',
  'Maki Bot',
  'Nori-san',
  'Tamago Taro',
  'Wasabi Whiz',
  'Ebi Express',
  'Ikura Ichi',
  'Unagi Uno',
  'Inari Ina',
  'Ginger Gus',
] as const;
export const GUEST_WORDS = [
  'Wasabi',
  'Nori',
  'Ginger',
  'Sesame',
  'Shoyu',
  'Tamago',
  'Maki',
  'Ikura',
  'Unagi',
  'Tobiko',
  'Matcha',
  'Mochi',
] as const;
export const PLATE_RIMS = [
  '#FF7A59',
  '#4C9BE8',
  '#7FB539',
  '#F6C744',
  '#A77BDB',
  '#2EC4B6',
  '#E85D9A',
  '#8D6E63',
  '#5C6BC0',
  '#9E9E9E',
] as const;

export const PUBLIC_MAX_RACERS = 5;
export const PUBLIC_MIN_RACERS = 3;
export const PRIVATE_MAX_RACERS = 10;
export const PRIVATE_MIN_TO_START = 2;
export const LOBBY_FILL_MS = 8000;
export const COUNTDOWN_MS = 5000;
export const PRACTICE_COUNTDOWN_MS = 3000;
export const LATE_JOIN_CUTOFF_MS = 2000;
export const TICK_MS = 100;
export const PROGRESS_SEND_MS = 100;
export const RECONNECT_GRACE_MS = 30000;
export const LOBBY_DISCONNECT_GRACE_MS = 5000;
export const RESULTS_LINGER_MS = 60000;
export const PRIVATE_IDLE_CLOSE_MS = 30 * 60 * 1000;
export const MAX_ERROR_CHARS = 10;
export const TIME_LIMIT_PER_CHAR_MS = 500;
export const TIME_LIMIT_MIN_MS = 60000;
export const TIME_LIMIT_MAX_MS = 240000;
export const RECENT_PASSAGES_TO_AVOID = 5;

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
export const RESERVED_USERNAMES = [
  'admin',
  'administrator',
  'root',
  'bot',
  'chef',
  'guest',
  'system',
  'moderator',
  'sushi',
  'sushiracer',
];
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const GUEST_TTL_MS = 365 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE = 'sr_session';
export const GUEST_COOKIE = 'sr_guest';

export const FOG_LEVELS = ['MIST', 'FOG', 'WHITEOUT'] as const;
export const CODE_LANGUAGES = ['python', 'javascript', 'c'] as const;

/** Sudden Death: how often a bot fails, and where in the passage (fractions of it) */
export const SUDDEN_DEATH_BOT_FAIL_CHANCE = 0.35;
export const SUDDEN_DEATH_BOT_FAIL_MIN = 0.15;
export const SUDDEN_DEATH_BOT_FAIL_MAX = 0.95;

/** Fog of Rice: words visible beyond the current one (Mist); the Whiteout preview */
export const FOG_MIST_AHEAD = 3;
export const FOG_WHITEOUT_PREVIEW_MS = 5000;

/** endless texts: the size of a chunk, and when a client asks for the next one */
export const TEXT_CHUNK_MIN_CHARS = 600;
export const TEXT_REFILL_BELOW = 200;

/** the co-op raid against the Hungry Chef */
export const RAID_MAX_PLAYERS = 6;
export const RAID_HEARTS = 3;
export const RAID_RATING_MIN = 15;
export const RAID_RATING_MAX = 150;
/** the chef's health is this many minutes of the whole team's typing */
export const RAID_HP_MINUTES = 2;
export const RAID_TIME_LIMIT_MS = 360_000;
export const RAID_TICK_MS = 250;
/** time between attacks, by phase */
export const RAID_ATTACK_EVERY_MS: readonly [number, number, number] = [14_000, 11_000, 9000];
export const RAID_TASK_LETTERS: readonly [number, number] = [5, 8];
export const RAID_SHIELD_BASE_MS = 6000;
export const RAID_SHIELD_PER_LETTER_MS = 400;
export const RAID_STEAM_MS = 6000;
export const RAID_GRAB_MS = 10_000;
export const RAID_FEAST_MS = 12_000;
export const RAID_FEAST_WORDS = 2;
export const RAID_REVIVE_WORDS = 2;
export const RAID_DISCONNECT_GRACE_MS = 30_000;
export const RAID_CHUNK_CHARS = 200;
export const RAID_WORD_MAX = 20;

/** Endless Belt: the chopsticks' speed, head start (characters) and how far they can fall back */
export const ENDLESS_START_WPM = 15;
export const ENDLESS_RAMP_WPM_PER_S = 0.5;
export const ENDLESS_MAX_WPM = 200;
export const ENDLESS_HEAD_START = 40;
export const ENDLESS_MAX_GAP = 120;
export const ENDLESS_TICK_MS = 100;

export const DEFAULT_SETTINGS = {
  registrationOpen: true,
  emotesEnabled: true,
  studioAccess: 'admins' as 'admins' | 'accounts',
};

/** rows per page in the control room, and the limits of a broadcast */
export const ADMIN_PAGE_SIZE = 25;
export const NOTICE_MAX_LENGTH = 200;
export const NOTICE_MAX_MINUTES = 120;

/** every prose passage */
export const PASSAGE_MIN_CHARS = 20;
export const PASSAGE_MAX_CHARS = 450;
/** code passages */
export const SNIPPET_MIN_CHARS = 40;
export const SNIPPET_MAX_CHARS = 600;
export const SNIPPET_MAX_LINES = 20;
/** passages the studio cuts from an import, and its limits */
export const STUDIO_PASSAGE_MIN_CHARS = 150;
export const STUDIO_PASSAGE_MAX_CHARS = 400;
export const STUDIO_MAX_PASSAGES = 2000;
export const STUDIO_MAX_TEXT_CHARS = 5_000_000;
export const DIFFICULTY_LEVELS = [1, 2, 3, 4, 5] as const;

export const LEADERBOARD_SIZE = 50;
export const AVG_BOARD_MIN_RACES = 10;
export const PROFILE_CHART_POINTS = 50;
export const PROFILE_RECENT_ROWS = 20;
