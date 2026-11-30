import { fireTowers, slowAt, teaHearts, towerCooldownMs } from './towers';
import {
  CUSTOMERS,
  DEFENSE_HEARTS,
  DEFENSE_PATH,
  DEFENSE_SPOTS,
  DEFENSE_START_COINS,
  TOWERS,
  type DefenseSpot,
  type DefenseState,
  type TowerKind,
} from './types';
import { crossingMs, customerWord, draw, previewWave, spawnIntervalMs } from './waves';

/** The game's moves. Every function returns the same state when the move is not possible. */

/** longer steps are cut up, so nothing walks past a tower between two looks */
const MAX_STEP_MS = 100;

export function createDefense(
  seed: number,
  rating: number,
  { firstWave = 1, extraHearts = 0 }: { firstWave?: number; extraHearts?: number } = {},
): DefenseState {
  const hearts = DEFENSE_HEARTS + extraHearts;
  return {
    seed,
    draws: 0,
    rating,
    phase: 'BUILD',
    wave: firstWave,
    cleared: 0,
    flawless: true,
    hearts,
    maxHearts: hearts,
    coins: DEFENSE_START_COINS,
    served: 0,
    customers: [],
    queue: [],
    spawnInMs: 0,
    nextId: 1,
    towers: DEFENSE_SPOTS.map(() => null),
  };
}

export function startWave(s: DefenseState): DefenseState {
  if (s.phase !== 'BUILD') return s;
  return {
    ...s,
    phase: 'WAVE',
    queue: previewWave(s),
    draws: draw(s).draws,
    spawnInMs: 0,
    towers: s.towers.map((t) => t && { ...t, readyInMs: towerCooldownMs(t) }),
  };
}

/** The next customer walks in, once it is time and there is a free first letter. */
function spawn(s: DefenseState, dtMs: number): DefenseState {
  const [kind, ...queue] = s.queue;
  if (!kind) return s;
  const spawnInMs = s.spawnInMs - dtMs;
  if (spawnInMs > 0) return { ...s, spawnInMs };
  const { rng, draws } = draw(s);
  const word = customerWord(
    rng,
    kind,
    s.customers.map((c) => c.word),
  );
  if (word === null) return { ...s, spawnInMs: 0 };
  const { hp } = CUSTOMERS[kind];
  const customer = { id: `c${s.nextId}`, kind, word, hp, maxHp: hp, position: 0 };
  return {
    ...s,
    draws,
    queue,
    nextId: s.nextId + 1,
    spawnInMs: spawnIntervalMs(s.wave),
    customers: [...s.customers, customer],
  };
}

/** Everybody walks; whoever reaches the end leaves and takes hearts along. */
function walk(s: DefenseState, dtMs: number): DefenseState {
  const perMs = DEFENSE_PATH / crossingMs(s.wave, s.rating);
  let lost = 0;
  const customers = s.customers.flatMap((c) => {
    const step = perMs * CUSTOMERS[c.kind].speed * slowAt(s.towers, c) * dtMs;
    const position = c.position + step;
    if (position < DEFENSE_PATH) return [{ ...c, position }];
    lost += CUSTOMERS[c.kind].cost;
    return [];
  });
  if (lost === 0) return { ...s, customers };
  const hearts = Math.max(0, s.hearts - lost);
  return {
    ...s,
    customers,
    hearts,
    flawless: false,
    phase: hearts === 0 ? 'OVER' : s.phase,
  };
}

/** Ends the wave once everyone who was coming has gone. */
function settle(s: DefenseState): DefenseState {
  if (s.phase !== 'WAVE' || s.queue.length > 0 || s.customers.length > 0) return s;
  return {
    ...s,
    phase: 'BUILD',
    cleared: s.wave,
    wave: s.wave + 1,
    hearts: Math.min(s.maxHearts, s.hearts + teaHearts(s.towers)),
  };
}

/** Moves the wave on by `dtMs`. */
export function stepDefense(s: DefenseState, dtMs: number): DefenseState {
  let state = s;
  for (let left = dtMs; left > 0 && state.phase === 'WAVE'; left -= MAX_STEP_MS) {
    const dt = Math.min(MAX_STEP_MS, left);
    state = walk(spawn(state, dt), dt);
    if (state.phase === 'WAVE') state = settle(fireTowers(state, dt));
  }
  return state;
}

/** A customer's word was typed: coins for its letters, and one word less to go. */
export function serveWord(s: DefenseState, customerId: string): DefenseState {
  const customer = s.customers.find((c) => c.id === customerId);
  if (s.phase !== 'WAVE' || !customer) return s;
  const coins = s.coins + customer.word.length;
  const others = s.customers.filter((c) => c !== customer);
  if (customer.hp <= 1) {
    return settle({ ...s, coins, served: s.served + 1, customers: others });
  }
  const { rng, draws } = draw(s);
  // their old first letter is free again, so there is always at least that word
  const word =
    customerWord(
      rng,
      customer.kind,
      others.map((c) => c.word),
    ) ?? customer.word;
  return {
    ...s,
    coins,
    draws,
    customers: s.customers.map((c) => (c === customer ? { ...c, word, hp: c.hp - 1 } : c)),
  };
}

/** Builds a tower on an empty spot, or raises the same one to level 2. Only between waves. */
export function buildTower(s: DefenseState, tower: TowerKind, spot: DefenseSpot): DefenseState {
  const there = s.towers[spot];
  const { cost, cooldownMs } = TOWERS[tower];
  if (s.phase !== 'BUILD' || s.coins < cost || there === undefined) return s;
  if (there && (there.kind !== tower || there.level === 2)) return s;
  const built = { kind: tower, level: there ? (2 as const) : (1 as const), readyInMs: cooldownMs };
  return {
    ...s,
    coins: s.coins - cost,
    towers: s.towers.map((t, i) => (i === spot ? built : t)),
  };
}
