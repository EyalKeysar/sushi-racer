import type { Rng } from '../rng';
import { RELIC_IDS, RUN_FRESHNESS, type RelicId } from './types';

/** Relics: their effects are data, which the reducer reads. */

export interface RelicEffects {
  /** the first mistake in each node is forgiven */
  forgive?: boolean;
  /** freshness after a win without mistakes */
  cleanHeal?: number;
  maxFreshness?: number;
  /** healed at once when taken */
  healNow?: number;
  /** multiplies the boss's health */
  bossHp?: number;
  /** multiplies every coin earned */
  coins?: number;
  /** extra healing from tea breaks */
  teaHeal?: number;
  /** multiplies the goal speed */
  goal?: number;
  /** multiplies the freshness a loss costs */
  lossDamage?: number;
  /** levels added to fog (negative: lighter) */
  fog?: number;
  /** multiplies boss shield time */
  shield?: number;
  /** hearts added to Belt Defense */
  defenseHearts?: number;
  /** multiplies shop prices */
  prices?: number;
  /** freshness lost on entering a node */
  entryCost?: number;
}

export interface Relic {
  id: RelicId;
  name: string;
  description: string;
  curse: boolean;
  effects: RelicEffects;
}

type Row = [RelicId, string, string, RelicEffects, boolean?];

const ROWS: Row[] = [
  [
    'golden-chopsticks',
    'Golden Chopsticks',
    'The first mistake in each node is forgiven.',
    { forgive: true },
  ],
  ['bamboo-mat', 'Bamboo Mat', '+8 freshness after a win with no mistakes.', { cleanHeal: 8 }],
  [
    'rice-cooker',
    'Rice Cooker',
    'Most freshness +25, and 25 back now.',
    { maxFreshness: 25, healNow: 25 },
  ],
  ['sharp-knife', 'Sharp Knife', 'Bosses have 15% less health.', { bossHp: 0.85 }],
  ['lucky-cat', 'Lucky Cat', '50% more coins.', { coins: 1.5 }],
  ['green-tea', 'Green Tea', 'Tea breaks heal 20 more.', { teaHeal: 20 }],
  ['calm-stone', 'Calm Stone', 'Goal speed 5% lower.', { goal: 0.95 }],
  ['iron-wok', 'Iron Wok', 'Losses cost 20% less.', { lossDamage: 0.8 }],
  ['fog-lamp', 'Fog Lamp', 'Fog is one level lighter (mist stays mist).', { fog: -1 }],
  ['shield-charm', 'Shield Charm', '30% longer to block a boss.', { shield: 1.3 }],
  ['ginger-root', 'Ginger Root', 'Belt Defense starts with 4 more hearts.', { defenseHearts: 4 }],
  ['coupon-book', 'Coupon Book', 'Shop prices 25% lower.', { prices: 0.75 }],
  [
    'cursed-wasabi',
    'Cursed Wasabi',
    'Twice the coins, but the goal speed is 8% higher.',
    { coins: 2, goal: 1.08 },
    true,
  ],
  [
    'leaky-bottle',
    'Leaky Soy Bottle',
    'Lose 3 freshness entering each node.',
    { entryCost: 3 },
    true,
  ],
  ['heavy-plate', 'Heavy Plate', 'Most freshness 20 lower.', { maxFreshness: -20 }, true],
  ['loud-neighbour', 'Loud Neighbour', 'Fog is one level heavier.', { fog: 1 }, true],
];

export const RELICS = Object.fromEntries(
  ROWS.map(([id, name, description, effects, curse = false]) => [
    id,
    { id, name, description, effects, curse },
  ]),
) as Record<RelicId, Relic>;

type Numbers = Exclude<keyof RelicEffects, 'forgive'>;

/** effects that add up, over everything you carry */
export const sum = (relics: readonly RelicId[], effect: Numbers) =>
  relics.reduce((total, id) => total + (RELICS[id].effects[effect] ?? 0), 0);

/** effects that multiply */
export const product = (relics: readonly RelicId[], effect: Numbers) =>
  relics.reduce((total, id) => total * (RELICS[id].effects[effect] ?? 1), 1);

export const forgives = (relics: readonly RelicId[]) =>
  relics.some((id) => RELICS[id].effects.forgive === true);

export const maxFreshness = (relics: readonly RelicId[]) =>
  RUN_FRESHNESS + sum(relics, 'maxFreshness');

/** Up to `count` relics you do not have, curses or not as asked, in random order. */
export function drawRelics(
  rng: Rng,
  owned: readonly RelicId[],
  count: number,
  curse = false,
): RelicId[] {
  const pool = RELIC_IDS.filter((id) => RELICS[id].curse === curse && !owned.includes(id));
  const drawn: RelicId[] = [];
  while (drawn.length < count && pool.length > 0) {
    drawn.push(...pool.splice(rng.int(0, pool.length), 1));
  }
  return drawn;
}
