import { maxFreshness, product, RELICS } from './relics';
import type { RelicId, RunState } from './types';

/** Changes to what you carry: freshness, coins and relics. */

export const heal = (s: RunState, amount: number): RunState => ({
  ...s,
  freshness: Math.min(maxFreshness(s.relics), s.freshness + amount),
});

export const hurt = (s: RunState, amount: number): RunState => ({
  ...s,
  freshness: Math.max(0, s.freshness - amount),
});

/** coins earned, with whatever raises them */
export const gain = (s: RunState, coins: number): RunState => ({
  ...s,
  coins: s.coins + Math.floor(coins * product(s.relics, 'coins')),
});

export function addRelic(s: RunState, id: RelicId): RunState {
  if (s.relics.includes(id)) return s;
  const taken = { ...s, relics: [...s.relics, id] };
  const healed = heal(taken, RELICS[id].effects.healNow ?? 0);
  // a smaller plate holds less
  return { ...healed, freshness: Math.min(healed.freshness, maxFreshness(healed.relics)) };
}

export function removeRelic(s: RunState, id: RelicId): RunState {
  const relics = s.relics.filter((r) => r !== id);
  return { ...s, relics, freshness: Math.min(s.freshness, maxFreshness(relics)) };
}
