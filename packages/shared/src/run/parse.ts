import {
  MYSTERY_IDS,
  NODE_KINDS,
  RELIC_IDS,
  RUN_ACTS,
  RUN_FLOORS,
  RUN_PHASES,
  RUN_VERSION,
  type RunMap,
  type RunShopState,
  type RunState,
  type RunStep,
} from './types';

/**
 * Checks a stored or uploaded run. Anything unexpected makes it unreadable (null), including a
 * run of another version; a good one comes back as a fresh copy with only the known fields.
 */

export const RUN_MAX_BYTES = 32 * 1024;

const NUMBER_MAX = 2 ** 32;
const PATH_MAX = 200;
const NODES_MAX = 3;

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const whole = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T);
const listOf = <T>(v: unknown, max: number, ok: (x: unknown) => x is T): v is T[] =>
  Array.isArray(v) && v.length <= max && v.every(ok);
const isRelic = (v: unknown) => oneOf(RELIC_IDS, v);
const isLetters = (v: unknown): v is string => typeof v === 'string' && /^[a-z]{1,2}$/.test(v);

const isFloor = (v: unknown): v is RunMap[number][number] =>
  Array.isArray(v) &&
  v.length >= 1 &&
  v.length <= NODES_MAX &&
  v.every((k) => oneOf(NODE_KINDS, k));

function isMap(v: unknown): v is RunMap {
  const isAct = (a: unknown): a is RunMap[number] =>
    Array.isArray(a) && a.length === RUN_FLOORS && a.every(isFloor);
  return Array.isArray(v) && v.length === RUN_ACTS && v.every(isAct);
}

function readShop(v: unknown): RunShopState | null | undefined {
  if (v === null) return null;
  if (!isObj(v)) return undefined;
  const { relic, relicBought, healed, cleansed } = v;
  if (relic !== null && !isRelic(relic)) return undefined;
  if (typeof relicBought !== 'boolean' || typeof healed !== 'boolean') return undefined;
  if (typeof cleansed !== 'boolean') return undefined;
  return { relic, relicBought, healed, cleansed };
}

function readStep(v: unknown): RunStep | null {
  if (!isObj(v)) return null;
  const { act, floor, node, kind } = v;
  if (!whole(act, 1, RUN_ACTS) || !whole(floor, 1, RUN_FLOORS)) return null;
  if (!whole(node, 0, NODES_MAX - 1) || !oneOf(NODE_KINDS, kind)) return null;
  return { act, floor, node, kind };
}

export function parseRunState(value: unknown): RunState | null {
  if (!isObj(value) || value.version !== RUN_VERSION) return null;
  const v = value;
  const { seed, draws, rating, map, act, floor, from, node, phase, status } = v;
  if (!whole(seed, 0, NUMBER_MAX) || !whole(draws, 0, NUMBER_MAX)) return null;
  if (typeof rating !== 'number' || !(rating >= 0 && rating <= 1000)) return null;
  if (!isMap(map) || !whole(act, 1, RUN_ACTS) || !whole(floor, 1, RUN_FLOORS)) return null;
  const nodes = map[act - 1]![floor - 1]!;
  if (from !== null && !whole(from, 0, NODES_MAX - 1)) return null;
  if (node !== null && !whole(node, 0, nodes.length - 1)) return null;
  if (!oneOf(RUN_PHASES, phase) || !oneOf(['ACTIVE', 'WON', 'LOST'] as const, status)) {
    return null;
  }

  const { freshness, coins, relics, encounterSeed, bossItems, offer, mystery, path } = v;
  if (!whole(freshness, 0, 1000) || !whole(coins, 0, NUMBER_MAX)) return null;
  if (!listOf(relics, RELIC_IDS.length, isRelic) || new Set(relics).size !== relics.length) {
    return null;
  }
  if (!whole(encounterSeed, 0, NUMBER_MAX) || !listOf(bossItems, 5, isLetters)) return null;
  if (!listOf(offer, RELIC_IDS.length, isRelic)) return null;
  if (mystery !== null && !oneOf(MYSTERY_IDS, mystery)) return null;
  const shop = readShop(v.shop);
  if (shop === undefined || !Array.isArray(path) || path.length > PATH_MAX) return null;
  const steps = path.map(readStep);
  if (steps.some((s) => s === null)) return null;

  // each screen needs what it shows
  if (phase === 'ENCOUNTER' && node === null) return null;
  if (phase === 'SHOP' && shop === null) return null;
  if (phase === 'MYSTERY' && mystery === null) return null;
  if ((phase === 'OVER') !== (status !== 'ACTIVE')) return null;

  return {
    version: RUN_VERSION,
    seed,
    draws,
    rating,
    map: map.map((a) => a.map((f) => [...f])),
    act,
    floor,
    from,
    node,
    phase,
    status,
    freshness,
    coins,
    relics: [...relics],
    encounterSeed,
    bossItems: [...bossItems],
    offer: [...offer],
    shop,
    mystery,
    path: steps as RunStep[],
  };
}
