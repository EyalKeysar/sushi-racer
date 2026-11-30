import type { Rng } from '../rng';
import { RUN_ACTS, RUN_FLOORS, type NodeKind, type RunMap } from './types';

/** The map of a run. */

const TEA_FLOOR = RUN_FLOORS - 1;

export const NODE_WEIGHTS: ReadonlyArray<readonly [NodeKind, number]> = [
  ['RACE', 35],
  ['FOG', 15],
  ['SUDDEN', 10],
  ['DEFENSE', 10],
  ['ELITE', 10],
  ['SHOP', 10],
  ['MYSTERY', 10],
];

function drawKind(rng: Rng): NodeKind {
  const total = NODE_WEIGHTS.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng.uniform(0, total);
  for (const [kind, weight] of NODE_WEIGHTS) {
    roll -= weight;
    if (roll < 0) return kind;
  }
  return 'RACE';
}

function floor(rng: Rng, number: number): NodeKind[] {
  if (number === RUN_FLOORS) return ['BOSS'];
  const size = rng.int(2, 4);
  return Array.from({ length: size }, () => {
    if (number === 1) return 'RACE';
    return number === TEA_FLOOR ? 'TEA' : drawKind(rng);
  });
}

export function buildMap(rng: Rng): RunMap {
  return Array.from({ length: RUN_ACTS }, () =>
    Array.from({ length: RUN_FLOORS }, (_, i) => floor(rng, i + 1)),
  );
}

/**
 * The nodes of a floor you can go to from node `from` of the floor below: straight on or one to
 * either side. Everything leads to the boss, and a new act starts anywhere.
 */
export function neighbours(floorNodes: readonly NodeKind[], from: number | null): number[] {
  const all = floorNodes.map((_, i) => i);
  if (from === null || floorNodes.length === 1) return all;
  return all.filter((i) => Math.abs(i - from) <= 1);
}
