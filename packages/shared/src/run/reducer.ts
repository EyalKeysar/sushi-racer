import { mulberry32, type Rng } from '../rng';
import { clampRating, currentKind } from './encounter';
import { MYSTERIES } from './events';
import { buildMap, neighbours } from './map';
import { addRelic, gain, heal, hurt } from './player';
import { drawRelics, forgives, product, sum } from './relics';
import { buy } from './shop';
import {
  MYSTERY_IDS,
  RUN_ACTS,
  RUN_FLOORS,
  RUN_FRESHNESS,
  RUN_VERSION,
  type NodeKind,
  type RunAction,
  type RunState,
} from './types';

/** A run, one move at a time. A move that is not possible returns the same state. */

const LOSS_COST: Partial<Record<NodeKind, number>> = { ELITE: 35, BOSS: 40 };
const NORMAL_LOSS_COST = 25;
const WIN_COINS: Partial<Record<NodeKind, number>> = { ELITE: 40, BOSS: 60 };
const NORMAL_WIN_COINS = 20;
const MISTAKE_COST_MAX = 10;
const REWARD_CHOICES = 3;
const TEA_HEAL = 30;
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** the next random generator, and the state after using it */
function draw(s: RunState): { rng: Rng; next: RunState } {
  return {
    rng: mulberry32((s.seed + s.draws) >>> 0),
    next: { ...s, draws: s.draws + 1 },
  };
}

export function createRun(seed: number, rating: number): RunState {
  return {
    version: RUN_VERSION,
    seed,
    draws: 1,
    rating: clampRating(rating),
    map: buildMap(mulberry32(seed >>> 0)),
    act: 1,
    floor: 1,
    from: null,
    node: null,
    phase: 'MAP',
    status: 'ACTIVE',
    freshness: RUN_FRESHNESS,
    coins: 0,
    relics: [],
    encounterSeed: 0,
    bossItems: [],
    offer: [],
    shop: null,
    mystery: null,
    path: [],
  };
}

/** the nodes of the current floor that can be chosen */
export function reachable(s: RunState): number[] {
  if (s.phase !== 'MAP') return [];
  return neighbours(s.map[s.act - 1]?.[s.floor - 1] ?? [], s.from);
}

const over = (s: RunState, status: 'WON' | 'LOST'): RunState => ({
  ...s,
  status,
  phase: 'OVER',
  offer: [],
  shop: null,
  mystery: null,
});

/** On to the next floor, or the next act. */
function advance(s: RunState): RunState {
  const done = { ...s, phase: 'MAP' as const, node: null, offer: [], shop: null, mystery: null };
  if (s.floor < RUN_FLOORS) return { ...done, floor: s.floor + 1, from: s.node };
  return { ...done, act: s.act + 1, floor: 1, from: null };
}

function chooseNode(s: RunState, node: number): RunState {
  if (!reachable(s).includes(node)) return s;
  const kind = s.map[s.act - 1]?.[s.floor - 1]?.[node] as NodeKind;
  const entered: RunState = hurt(
    { ...s, node, path: [...s.path, { act: s.act, floor: s.floor, node, kind }] },
    sum(s.relics, 'entryCost'),
  );
  if (entered.freshness === 0) return over(entered, 'LOST');

  const { rng, next } = draw(entered);
  if (kind === 'TEA') return { ...next, phase: 'TEA' };
  if (kind === 'SHOP') {
    const [relic = null] = drawRelics(rng, next.relics, 1);
    const shop = { relic, relicBought: false, healed: false, cleansed: false };
    return { ...next, phase: 'SHOP', shop };
  }
  if (kind === 'MYSTERY') return { ...next, phase: 'MYSTERY', mystery: rng.pick(MYSTERY_IDS) };
  const encounterSeed = rng.int(0, 2 ** 31);
  const first = rng.int(0, LETTERS.length);
  const second = (first + 1 + rng.int(0, LETTERS.length - 1)) % LETTERS.length;
  return {
    ...next,
    phase: 'ENCOUNTER',
    encounterSeed,
    bossItems: kind === 'BOSS' ? [LETTERS[first]!, LETTERS[second]!] : [],
  };
}

function lost(s: RunState, kind: NodeKind): RunState {
  const cost = Math.round((LOSS_COST[kind] ?? NORMAL_LOSS_COST) * product(s.relics, 'lossDamage'));
  const hit = hurt(s, cost);
  if (hit.freshness === 0) return over(hit, 'LOST');
  // a boss has to be beaten: the same floor again
  if (kind === 'BOSS') return { ...hit, phase: 'MAP', node: null };
  return advance(hit);
}

function won(s: RunState, kind: NodeKind, mistakes: number): RunState {
  const counted = Math.max(0, mistakes - (forgives(s.relics) ? 1 : 0));
  let state = hurt(s, Math.min(counted, MISTAKE_COST_MAX));
  if (state.freshness === 0) return over(state, 'LOST');
  if (counted === 0) state = heal(state, sum(state.relics, 'cleanHeal'));
  state = gain(state, WIN_COINS[kind] ?? NORMAL_WIN_COINS);
  if (kind === 'BOSS' && state.act === RUN_ACTS) return over(state, 'WON');
  if (kind !== 'ELITE' && kind !== 'BOSS') return advance(state);
  const { rng, next } = draw(state);
  const offer = drawRelics(rng, next.relics, REWARD_CHOICES);
  return offer.length ? { ...next, phase: 'REWARD', offer } : advance(next);
}

function mysteryChoice(s: RunState, choice: 0 | 1): RunState {
  if (s.phase !== 'MYSTERY' || !s.mystery) return s;
  const picked = MYSTERIES[s.mystery].choices[choice];
  if (!picked || picked.possible?.(s) === false) return s;
  const { rng, next } = draw(s);
  const after = picked.apply(next, rng);
  return after.freshness === 0 ? over(after, 'LOST') : advance(after);
}

export function reduceRun(s: RunState, a: RunAction): RunState {
  if (s.status !== 'ACTIVE') return s;
  switch (a.type) {
    case 'choose-node':
      return chooseNode(s, a.node);
    case 'apply-result': {
      const kind = currentKind(s);
      if (s.phase !== 'ENCOUNTER' || !kind || !(a.mistakes >= 0)) return s;
      return a.won ? won(s, kind, Math.floor(a.mistakes)) : lost(s, kind);
    }
    case 'pick-relic':
      if (s.phase !== 'REWARD' || (a.id !== null && !s.offer.includes(a.id))) return s;
      return advance(a.id === null ? s : addRelic(s, a.id));
    case 'buy':
      return buy(s, a.item, a.curse);
    case 'leave-shop':
      return s.phase === 'SHOP' ? advance(s) : s;
    case 'rest':
      if (s.phase !== 'TEA') return s;
      return advance(heal(s, TEA_HEAL + sum(s.relics, 'teaHeal')));
    case 'mystery-choice':
      return mysteryChoice(s, a.choice);
    case 'abandon':
      return over(s, 'LOST');
  }
}
