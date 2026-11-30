import { FOG_LEVELS } from '../constants';
import type { FogLevel } from '../types';
import { forgives, product, sum } from './relics';
import type { Encounter, NodeKind, RelicId, RunState } from './types';

/** What the current node asks of you. */

const ACT_GOAL = [0.85, 0.95, 1.05] as const;
const HARD_NODE_EXTRA = 0.05;
const RATING_MIN = 15;
const RATING_MAX = 150;
const FOG_SLACK = 1.3;
export const RUN_DEFENSE_WAVES = 3;
export const RUN_DEFENSE_HEARTS_NEEDED = 5;

export const clampRating = (rating: number) => Math.min(RATING_MAX, Math.max(RATING_MIN, rating));

export function goalWpm(s: Pick<RunState, 'rating' | 'act' | 'relics'>, kind: NodeKind): number {
  const extra = kind === 'ELITE' || kind === 'BOSS' ? HARD_NODE_EXTRA : 0;
  const act = (ACT_GOAL[s.act - 1] ?? ACT_GOAL[0]) + extra;
  return clampRating(s.rating) * act * product(s.relics, 'goal');
}

/** the fog of this level, made lighter or heavier by what you carry */
export function fogLevel(level: number, relics: readonly RelicId[]): FogLevel {
  const moved = Math.min(FOG_LEVELS.length - 1, Math.max(0, level + sum(relics, 'fog')));
  return FOG_LEVELS[moved] ?? 'MIST';
}

/** how long a fog text of this length may take */
export const fogLimitMs = (length: number, goal: number) =>
  (length / (goal * 5)) * 60_000 * FOG_SLACK;

export const currentKind = (s: RunState): NodeKind | null =>
  s.node === null ? null : (s.map[s.act - 1]?.[s.floor - 1]?.[s.node] ?? null);

export function encounterFor(s: RunState): Encounter | null {
  const kind = currentKind(s);
  if (s.phase !== 'ENCOUNTER' || kind === null) return null;
  const base = {
    seed: s.encounterSeed,
    goalWpm: goalWpm(s, kind),
    forgive: forgives(s.relics),
  };
  switch (kind) {
    case 'RACE':
    case 'SUDDEN':
      return { ...base, kind };
    case 'FOG':
      return { ...base, kind, fog: fogLevel(s.act - 1, s.relics) };
    case 'ELITE':
      return { ...base, kind, fog: fogLevel(0, s.relics) };
    case 'DEFENSE':
      return {
        ...base,
        kind,
        firstWave: s.act * 2 - 1,
        waves: RUN_DEFENSE_WAVES,
        heartsNeeded: RUN_DEFENSE_HEARTS_NEEDED,
        extraHearts: sum(s.relics, 'defenseHearts'),
      };
    case 'BOSS':
      return {
        ...base,
        kind,
        items: s.act < 3 ? s.bossItems : null,
        hpMult: product(s.relics, 'bossHp'),
        shieldMult: product(s.relics, 'shield'),
      };
    default:
      return null;
  }
}
