import { mulberry32, type Rng } from './rng';
import { WORDS } from './words';

/** The boss fight: type to wear the boss down, and block its attacks. Time comes from ticks. */

export const BOSS_HEARTS = 3;
export const BOSS_TARGET_MINUTES = 1.5;
export const BOSS_WEAK_MULTIPLIER = 2;
/** time between attacks, by phase */
export const BOSS_ATTACK_EVERY_MS: readonly [number, number, number] = [12_000, 10_000, 8_000];
export const BOSS_SHIELD_SLACK = 2.5;
export const BOSS_SHIELD_MIN_MS = 3000;
/** how long a boss shows it is about to attack */
export const BOSS_WARNING_MS = 2000;
export const BOSS_NAMES = ['Kraken', 'Oni', 'Tanuki', 'Dragon'] as const;
export type BossKind = (typeof BOSS_NAMES)[number];

const RATING_MIN = 15;
const RATING_MAX = 150;
const SHIELD_LETTERS = [5, 8] as const;
const PHASE_2_AT = 0.66;
const PHASE_3_AT = 0.33;

export interface BossAttack {
  id: number;
  word: string;
  /** on the fight's clock (`elapsedMs`) */
  endsAt: number;
}

export interface BossState {
  /** random draw n uses mulberry32(seed + n) */
  seed: number;
  draws: number;
  name: string;
  /** your weak keys: words containing one hit twice as hard */
  items: string[];
  rating: number;
  shieldMult: number;
  hp: number;
  maxHp: number;
  hearts: number;
  phase: 1 | 2 | 3;
  elapsedMs: number;
  nextAttackAt: number;
  attack: BossAttack | null;
  status: 'FIGHT' | 'WON' | 'LOST';
}

const rngFor = (s: Pick<BossState, 'seed' | 'draws'>) => mulberry32((s.seed + s.draws) >>> 0);

const hasItem = (word: string, items: readonly string[]) => items.some((i) => word.includes(i));

export function bossKind(name: string): BossKind {
  return BOSS_NAMES.find((kind) => name.endsWith(kind)) ?? BOSS_NAMES[0];
}

export function createBoss({
  seed,
  rating,
  items,
  hpMult = 1,
  shieldMult = 1,
}: {
  seed: number;
  rating: number;
  items: string[];
  hpMult?: number;
  shieldMult?: number;
}): BossState {
  const clamped = Math.min(RATING_MAX, Math.max(RATING_MIN, rating));
  const maxHp = Math.round(clamped * 5 * BOSS_TARGET_MINUTES * hpMult);
  const kind = rngFor({ seed, draws: 0 }).pick(BOSS_NAMES);
  const used = items.filter((i) => i !== '');
  const first = used[0];
  const title = first === undefined ? 'Hungry' : first === ' ' ? 'SPACE' : first.toUpperCase();
  return {
    seed,
    draws: 1,
    name: `The ${title} ${kind}`,
    items: used,
    rating: clamped,
    shieldMult,
    hp: maxHp,
    maxHp,
    hearts: BOSS_HEARTS,
    phase: 1,
    elapsedMs: 0,
    nextAttackAt: BOSS_ATTACK_EVERY_MS[0],
    attack: null,
    status: 'FIGHT',
  };
}

/** How long there is to type a shield word. */
export function shieldMs(word: string, rating: number, shieldMult = 1): number {
  const msPerChar = 60_000 / (rating * 5);
  return Math.max(BOSS_SHIELD_MIN_MS, word.length * msPerChar * BOSS_SHIELD_SLACK) * shieldMult;
}

const nextAttack = (s: BossState, elapsedMs: number) =>
  elapsedMs + (BOSS_ATTACK_EVERY_MS[s.phase - 1] ?? BOSS_ATTACK_EVERY_MS[0]);

function shieldWord(rng: Rng, items: readonly string[]): string {
  const [min, max] = SHIELD_LETTERS;
  const sized = WORDS.filter((w) => w.length >= min && w.length <= max);
  const weak = sized.filter((w) => hasItem(w, items));
  return rng.pick(weak.length ? weak : sized);
}

/** The next attack is close enough to warn about. */
export function bossWarning(s: BossState): boolean {
  return s.status === 'FIGHT' && !s.attack && s.nextAttackAt - s.elapsedMs <= BOSS_WARNING_MS;
}

/** Moves the clock: starts an attack when one is due, and takes a heart for a missed one. */
export function tickBoss(s: BossState, dtMs: number): BossState {
  if (s.status !== 'FIGHT') return s;
  const elapsedMs = s.elapsedMs + dtMs;
  if (s.attack) {
    if (elapsedMs < s.attack.endsAt) return { ...s, elapsedMs };
    const hearts = s.hearts - 1;
    return {
      ...s,
      elapsedMs,
      hearts,
      attack: null,
      nextAttackAt: nextAttack(s, elapsedMs),
      status: hearts <= 0 ? 'LOST' : 'FIGHT',
    };
  }
  if (elapsedMs < s.nextAttackAt) return { ...s, elapsedMs };
  const word = shieldWord(rngFor(s), s.items);
  const endsAt = elapsedMs + shieldMs(word, s.rating, s.shieldMult);
  return { ...s, elapsedMs, draws: s.draws + 1, attack: { id: s.draws, word, endsAt } };
}

/** A typed word: damage equal to its length, doubled if it contains a weak key. */
export function hitBoss(s: BossState, word: string): BossState {
  if (s.status !== 'FIGHT') return s;
  const damage = word.length * (hasItem(word, s.items) ? BOSS_WEAK_MULTIPLIER : 1);
  const hp = Math.max(0, s.hp - damage);
  const share = hp / s.maxHp;
  const phase = share <= PHASE_3_AT ? 3 : share <= PHASE_2_AT ? 2 : 1;
  if (hp > 0) return { ...s, hp, phase };
  return { ...s, hp, phase, attack: null, status: 'WON' };
}

/** The shield word was typed in time. */
export function blockAttack(s: BossState, attackId: number): BossState {
  if (s.status !== 'FIGHT' || s.attack?.id !== attackId) return s;
  return { ...s, attack: null, nextAttackAt: nextAttack(s, s.elapsedMs) };
}

/** More text to fight with: about half the words contain a weak key. Ends with a space. */
export function bossWords(
  s: BossState,
  words: readonly string[],
  minChars: number,
): { state: BossState; chunk: string } {
  const rng = rngFor(s);
  const weak = words.filter((w) => hasItem(w, s.items));
  const rest = words.filter((w) => !hasItem(w, s.items));
  let chunk = '';
  let previous = '';
  while (chunk === '' || chunk.length < minChars) {
    const wantWeak = rng.next() < 0.5;
    let pool = wantWeak ? weak : rest;
    if (pool.length === 0) pool = [...words];
    const fresh = pool.filter((w) => w !== previous);
    previous = rng.pick(fresh.length ? fresh : pool);
    chunk += `${previous} `;
  }
  return { state: { ...s, draws: s.draws + 1 }, chunk };
}
