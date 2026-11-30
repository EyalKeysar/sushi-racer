/** Belt Defense: customers walk the belt, you serve them by typing, towers help. */

export const DEFENSE_HEARTS = 10;
export const DEFENSE_START_COINS = 40;
export const DEFENSE_PATH = 100;
/** where towers can stand, as positions along the path */
export const DEFENSE_SPOTS = [12, 27, 42, 57, 72, 87] as const;
export type DefenseSpot = 0 | 1 | 2 | 3 | 4 | 5;

export type CustomerKind = 'NORMAL' | 'FAST' | 'BIG' | 'VIP' | 'BOSS';
export type TowerKind = 'wasabi' | 'soy' | 'ginger' | 'tea';
export type DefensePhase = 'BUILD' | 'WAVE' | 'OVER';

export interface CustomerSpec {
  fromWave: number;
  /** words to type */
  hp: number;
  letters: readonly [number, number];
  speed: number;
  /** hearts lost if they get to the end */
  cost: number;
}

export const CUSTOMERS: Record<CustomerKind, CustomerSpec> = {
  NORMAL: { fromWave: 1, hp: 1, letters: [4, 6], speed: 1, cost: 1 },
  FAST: { fromWave: 2, hp: 1, letters: [2, 4], speed: 1.5, cost: 1 },
  BIG: { fromWave: 3, hp: 3, letters: [5, 7], speed: 0.6, cost: 2 },
  /** their word is capitalised and ends in punctuation */
  VIP: { fromWave: 4, hp: 1, letters: [5, 8], speed: 1, cost: 2 },
  /** the last customer of every fifth wave */
  BOSS: { fromWave: 5, hp: 8, letters: [5, 9], speed: 0.4, cost: 3 },
};

export const BOSS_WAVE_EVERY = 5;
/** how often each kind comes, among those unlocked */
export const CUSTOMER_WEIGHTS: ReadonlyArray<readonly [Exclude<CustomerKind, 'BOSS'>, number]> = [
  ['NORMAL', 5],
  ['FAST', 2],
  ['BIG', 2],
  ['VIP', 1],
];
export const VIP_ENDINGS = ['.', ',', '!', '?'] as const;

export interface TowerSpec {
  cost: number;
  /** path units around its spot; 0 = no range */
  range: number;
  /** ms between uses; 0 = not a timed effect */
  cooldownMs: number;
  /** what it does, for the build bar */
  effect: string;
}

export const TOWERS: Record<TowerKind, TowerSpec> = {
  wasabi: {
    cost: 30,
    range: 8,
    cooldownMs: 0,
    effect: 'Customers in range walk at half speed.',
  },
  soy: {
    cost: 50,
    range: 8,
    cooldownMs: 6000,
    effect: 'Every 6 s takes a word from up to 3 customers in range.',
  },
  ginger: {
    cost: 70,
    range: 20,
    cooldownMs: 5000,
    effect: 'Every 5 s takes a word from the customer furthest along in range.',
  },
  tea: {
    cost: 60,
    range: 0,
    cooldownMs: 0,
    effect: 'Wins back a heart after each wave (two at level 2).',
  },
};
export const TOWER_KINDS = Object.keys(TOWERS) as TowerKind[];
export const TOWER_LEVEL_2_RANGE = 1.3;
export const TOWER_LEVEL_2_COOLDOWN = 0.7;
export const SOY_TARGETS = 3;
export const WASABI_SLOW = 0.5;

export interface Tower {
  kind: TowerKind;
  level: 1 | 2;
  /** ms until it can act again */
  readyInMs: number;
}

export interface Customer {
  id: string;
  kind: CustomerKind;
  word: string;
  hp: number;
  maxHp: number;
  /** 0 at the door, `DEFENSE_PATH` at the counter's end */
  position: number;
}

export interface DefenseState {
  /** random draw n uses mulberry32(seed + n) */
  seed: number;
  draws: number;
  rating: number;
  phase: DefensePhase;
  /** the wave running, or the next one while building */
  wave: number;
  /** the highest finished wave */
  cleared: number;
  /** no heart lost so far */
  flawless: boolean;
  hearts: number;
  maxHearts: number;
  coins: number;
  /** customers whose every word was taken */
  served: number;
  customers: Customer[];
  /** still to come in this wave */
  queue: CustomerKind[];
  spawnInMs: number;
  nextId: number;
  /** one entry per spot */
  towers: (Tower | null)[];
}
