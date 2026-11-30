import { mulberry32, type Rng } from '../rng';
import { pickWord } from '../targets';
import { WORDS } from '../words';
import {
  BOSS_WAVE_EVERY,
  CUSTOMER_WEIGHTS,
  CUSTOMERS,
  VIP_ENDINGS,
  type CustomerKind,
  type DefenseState,
} from './types';

/** What comes in each wave, how fast, and what they ask for. */

export const waveSize = (wave: number) => 6 + 2 * wave;
export const spawnIntervalMs = (wave: number) => Math.max(900, 2600 - 100 * wave);

/** how long a normal customer takes to walk the whole belt */
export function crossingMs(wave: number, rating: number): number {
  const pace = Math.min(1.8, Math.max(0.5, 40 / rating));
  return Math.max(8, 22 - 0.5 * wave) * pace * 1000;
}

/** the next random generator of a game, and the draw count after using it */
export function draw(s: Pick<DefenseState, 'seed' | 'draws'>): { rng: Rng; draws: number } {
  return { rng: mulberry32((s.seed + s.draws) >>> 0), draws: s.draws + 1 };
}

/**
 * The customers of the wave about to start. The same state always gives the same list, so it can
 * be shown in advance.
 */
export function previewWave(s: Pick<DefenseState, 'seed' | 'draws' | 'wave'>): CustomerKind[] {
  const { rng } = draw(s);
  const unlocked = CUSTOMER_WEIGHTS.filter(([kind]) => s.wave >= CUSTOMERS[kind].fromWave);
  const total = unlocked.reduce((sum, [, weight]) => sum + weight, 0);
  const kinds: CustomerKind[] = Array.from({ length: waveSize(s.wave) }, () => {
    let roll = rng.uniform(0, total);
    for (const [kind, weight] of unlocked) {
      roll -= weight;
      if (roll < 0) return kind;
    }
    return 'NORMAL';
  });
  if (s.wave % BOSS_WAVE_EVERY === 0) kinds.push('BOSS');
  return kinds;
}

const pools = new Map<CustomerKind, readonly string[]>();

function poolOf(kind: CustomerKind): readonly string[] {
  const known = pools.get(kind);
  if (known) return known;
  const [min, max] = CUSTOMERS[kind].letters;
  const sized = WORDS.filter((w) => w.length >= min && w.length <= max);
  const pool = kind === 'VIP' ? sized.map((w) => w.charAt(0).toUpperCase() + w.slice(1)) : sized;
  pools.set(kind, pool);
  return pool;
}

/**
 * A word for this kind of customer whose first letter nobody else is asking for (capitals count
 * as different letters), or null if there is none.
 */
export function customerWord(
  rng: Rng,
  kind: CustomerKind,
  others: readonly string[],
): string | null {
  const word = pickWord(rng, poolOf(kind), new Set(others.map((w) => w.charAt(0))));
  if (word === null) return null;
  return kind === 'VIP' ? `${word}${rng.pick(VIP_ENDINGS)}` : word;
}
