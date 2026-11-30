import type { FogLevel } from '../types';

/** Sushi Run: a campaign of typed encounters over three acts. */

export const RUN_VERSION = 1;
export const RUN_ACTS = 3;
export const RUN_FLOORS = 7;
export const RUN_FRESHNESS = 100;

export const NODE_KINDS = [
  'RACE',
  'FOG',
  'SUDDEN',
  'DEFENSE',
  'ELITE',
  'SHOP',
  'MYSTERY',
  'TEA',
  'BOSS',
] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

/** act → floor → the nodes on it */
export type RunMap = NodeKind[][][];

export const RELIC_IDS = [
  'golden-chopsticks',
  'bamboo-mat',
  'rice-cooker',
  'sharp-knife',
  'lucky-cat',
  'green-tea',
  'calm-stone',
  'iron-wok',
  'fog-lamp',
  'shield-charm',
  'ginger-root',
  'coupon-book',
  'cursed-wasabi',
  'leaky-bottle',
  'heavy-plate',
  'loud-neighbour',
] as const;
export type RelicId = (typeof RELIC_IDS)[number];

export const MYSTERY_IDS = ['box', 'chef', 'sauce', 'fortune'] as const;
export type MysteryId = (typeof MYSTERY_IDS)[number];

export const RUN_PHASES = ['MAP', 'ENCOUNTER', 'REWARD', 'SHOP', 'TEA', 'MYSTERY', 'OVER'] as const;
export type RunPhase = (typeof RUN_PHASES)[number];
export type RunStatus = 'ACTIVE' | 'WON' | 'LOST';

export interface RunShopState {
  /** the relic for sale; null when there is none left */
  relic: RelicId | null;
  relicBought: boolean;
  healed: boolean;
  cleansed: boolean;
}

export interface RunStep {
  act: number;
  floor: number;
  node: number;
  kind: NodeKind;
}

export interface RunState {
  version: typeof RUN_VERSION;
  /** random draw n uses mulberry32(seed + n) */
  seed: number;
  draws: number;
  rating: number;
  map: RunMap;
  /** 1–3 */
  act: number;
  /** 1–7: the floor being chosen or played */
  floor: number;
  /** the node taken on the floor below, which limits where you can go */
  from: number | null;
  /** the node being played */
  node: number | null;
  phase: RunPhase;
  status: RunStatus;
  freshness: number;
  coins: number;
  relics: RelicId[];
  /** seeds the current encounter (text, boss, customers) */
  encounterSeed: number;
  /** the two letters the boss of acts 1 and 2 is weak to */
  bossItems: string[];
  /** relics to choose from after an elite or a boss */
  offer: RelicId[];
  shop: RunShopState | null;
  mystery: MysteryId | null;
  /** every node entered */
  path: RunStep[];
}

export type ShopItem = 'relic' | 'heal' | 'cleanse';

export type RunAction =
  | { type: 'choose-node'; node: number }
  | { type: 'apply-result'; won: boolean; mistakes: number }
  | { type: 'pick-relic'; id: RelicId | null }
  | { type: 'buy'; item: ShopItem; curse?: RelicId }
  | { type: 'leave-shop' }
  | { type: 'rest' }
  | { type: 'mystery-choice'; choice: 0 | 1 }
  | { type: 'abandon' };

/** What a screen needs to play the current node. */
export type Encounter = {
  seed: number;
  /** the speed to beat */
  goalWpm: number;
  /** the first mistake does not count (and does not end a sudden death) */
  forgive: boolean;
} & (
  | { kind: 'RACE' }
  | { kind: 'FOG' | 'ELITE'; fog: FogLevel }
  | { kind: 'SUDDEN' }
  | {
      kind: 'DEFENSE';
      firstWave: number;
      waves: number;
      /** hearts that must be left to win */
      heartsNeeded: number;
      extraHearts: number;
    }
  | {
      kind: 'BOSS';
      /** null: your own weak keys */
      items: string[] | null;
      hpMult: number;
      shieldMult: number;
    }
);
