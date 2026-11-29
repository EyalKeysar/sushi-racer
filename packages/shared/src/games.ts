import type { GameKind } from './types';

/** What `score` and `meta` mean for each game. Achievements rely on these meanings. */
export interface GameMeta {
  /** score = whole seconds survived */
  ENDLESS: { chars: number };
  /** score = clean passages in a row */
  SUDDEN_DEATH: Record<string, never>;
  /** score = drill WPM, rounded */
  SENSEI: { items: string[] };
  /** score = 1 win, 0 loss */
  BOSS: { hearts: number; items: string[] };
  /** score = highest wave cleared */
  DEFENSE: { served: number; flawless: boolean };
  /** score = 1 win, 0 loss */
  RAID: { damage: number; saves: number; revives: number; downed: boolean; teamDowned: boolean };
  /** score = 1 win, 0 loss */
  RUN: { act: number; floor: number; seed: number };
}

/** A finished game, as a client reports it. */
export type GameResultInput = {
  [K in GameKind]: { game: K; score: number; durationMs: number; meta: GameMeta[K] };
}[GameKind];

export const GAME_SCORE_MAX = 1_000_000_000;
export const GAME_DURATION_MAX_MS = 100_000_000;
export const GAME_META_MAX_ITEMS = 200;
export const GAME_META_MAX_ITEM_LENGTH = 100;

type Check = (v: unknown) => boolean;

const isCount: Check = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isBool: Check = (v) => typeof v === 'boolean';
const isItems: Check = (v) =>
  Array.isArray(v) &&
  v.length <= GAME_META_MAX_ITEMS &&
  v.every((s) => typeof s === 'string' && s.length <= GAME_META_MAX_ITEM_LENGTH);

const META: { [K in GameKind]: Record<keyof GameMeta[K], Check> } = {
  ENDLESS: { chars: isCount },
  SUDDEN_DEATH: {},
  SENSEI: { items: isItems },
  BOSS: { hearts: isCount, items: isItems },
  DEFENSE: { served: isCount, flawless: isBool },
  RAID: { damage: isCount, saves: isCount, revives: isCount, downed: isBool, teamDowned: isBool },
  RUN: { act: isCount, floor: isCount, seed: isCount },
};

export const GAME_KINDS = Object.keys(META) as GameKind[];

export function isGameKind(v: unknown): v is GameKind {
  return typeof v === 'string' && Object.hasOwn(META, v);
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isWhole = (v: unknown, max: number) => isCount(v) && Number.isInteger(v) && Number(v) <= max;

/** True when the value is a well-formed result whose `meta` has exactly its game's fields. */
export function parseGameResult(v: unknown): v is GameResultInput {
  if (!isObject(v) || !isGameKind(v.game)) return false;
  if (!isWhole(v.score, GAME_SCORE_MAX) || !isWhole(v.durationMs, GAME_DURATION_MAX_MS)) {
    return false;
  }
  const meta = v.meta;
  if (!isObject(meta)) return false;
  const shape: Record<string, Check> = META[v.game];
  return (
    Object.keys(meta).every((k) => Object.hasOwn(shape, k)) &&
    Object.entries(shape).every(([k, check]) => check(meta[k]))
  );
}
