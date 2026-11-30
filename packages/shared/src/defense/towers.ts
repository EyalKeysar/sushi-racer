import {
  DEFENSE_SPOTS,
  SOY_TARGETS,
  TOWER_LEVEL_2_COOLDOWN,
  TOWER_LEVEL_2_RANGE,
  TOWERS,
  WASABI_SLOW,
  type Customer,
  type DefenseState,
  type Tower,
} from './types';

/** What the towers do. */

export const towerRange = (t: Pick<Tower, 'kind' | 'level'>) =>
  TOWERS[t.kind].range * (t.level === 2 ? TOWER_LEVEL_2_RANGE : 1);

export const towerCooldownMs = (t: Pick<Tower, 'kind' | 'level'>) =>
  TOWERS[t.kind].cooldownMs * (t.level === 2 ? TOWER_LEVEL_2_COOLDOWN : 1);

const inRange = (tower: Tower, spot: number, c: Customer) =>
  Math.abs(c.position - (DEFENSE_SPOTS[spot] ?? 0)) <= towerRange(tower);

/** How fast someone here walks: half speed near wasabi (two do no more than one). */
export function slowAt(towers: DefenseState['towers'], c: Customer): number {
  const slowed = towers.some((t, spot) => t?.kind === 'wasabi' && inRange(t, spot, c));
  return slowed ? WASABI_SLOW : 1;
}

/**
 * Lets soy and ginger act. A tower that is ready waits for somebody to come into range. They
 * never take a boss's last word, and earn no coins.
 */
export function fireTowers(s: DefenseState, dtMs: number): DefenseState {
  let customers = s.customers;
  let served = s.served;
  const towers = s.towers.map((tower, spot) => {
    if (!tower || TOWERS[tower.kind].cooldownMs === 0) return tower;
    const readyInMs = Math.max(0, tower.readyInMs - dtMs);
    if (readyInMs > 0) return { ...tower, readyInMs };
    const targets = customers
      .filter((c) => inRange(tower, spot, c) && !(c.kind === 'BOSS' && c.hp <= 1))
      .sort((a, b) => b.position - a.position)
      .slice(0, tower.kind === 'soy' ? SOY_TARGETS : 1);
    if (targets.length === 0) return { ...tower, readyInMs };
    const hit = new Set(targets.map((c) => c.id));
    customers = customers
      .map((c) => (hit.has(c.id) ? { ...c, hp: c.hp - 1 } : c))
      .filter((c) => c.hp > 0);
    served += targets.filter((c) => c.hp === 1).length;
    return { ...tower, readyInMs: towerCooldownMs(tower) };
  });
  return { ...s, towers, customers, served };
}

/** the hearts the tea houses win back after a wave */
export const teaHearts = (towers: DefenseState['towers']) =>
  towers.reduce((sum, t) => sum + (t?.kind === 'tea' ? t.level : 0), 0);
