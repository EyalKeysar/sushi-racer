import {
  DEFENSE_SPOTS,
  towerRange,
  type DefenseState,
  type TargetState,
  type TowerKind,
} from '@sushi/shared';
import { Customer } from './Customer';
import { along, LAYOUTS, MAP_H, MAP_W, stretch, towerPlace, type LayoutId } from './maps';
import { TowerSpot } from './TowerSpot';

export interface DefenseMapProps {
  layout: LayoutId;
  game: DefenseState;
  targets: TargetState;
  armed: TowerKind | null;
}

/** The belt, the six tower spots and everyone walking. */
export function DefenseMap({ layout, game, targets, armed }: DefenseMapProps) {
  const { points, name } = LAYOUTS[layout];
  const line = points.map((p) => p.join(',')).join(' ');
  const typed = new Map(targets.targets.map((t) => [t.id, t.typed]));
  // the one being typed is drawn last, on top of the others
  const customers = [...game.customers].sort(
    (a, b) => Number(a.id === targets.lockedId) - Number(b.id === targets.lockedId),
  );

  return (
    <svg
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      className="w-full rounded-lg border border-border bg-surface"
      role="group"
      aria-label={`${name} belt, ${game.customers.length} customers`}
    >
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <polyline points={line} stroke="var(--sr-belt-edge)" strokeWidth={50} />
        <polyline points={line} stroke="var(--sr-belt)" strokeWidth={42} />
        <polyline
          points={line}
          stroke="var(--sr-belt-slat)"
          strokeWidth={42}
          strokeDasharray="3 21"
          strokeLinecap="butt"
        />
      </g>
      {DEFENSE_SPOTS.map((position, i) => {
        const place = towerPlace(points, position);
        const tower = game.towers[i] ?? null;
        return (
          <g key={position}>
            {tower && towerRange(tower) > 0 && (
              // the part of the belt the tower reaches
              <polyline
                data-testid={`reach-${i + 1}`}
                points={stretch(points, position - towerRange(tower), position + towerRange(tower))}
                fill="none"
                stroke="var(--sr-link)"
                strokeWidth={42}
                strokeLinejoin="round"
                opacity={0.25}
              />
            )}
            <TowerSpot index={i} x={place.x} y={place.y} tower={tower} armed={armed !== null} />
          </g>
        );
      })}
      {customers.map((c) => {
        const at = along(points, c.position / 100);
        return (
          <Customer
            key={c.id}
            kind={c.kind}
            x={at.x}
            y={at.y}
            word={c.word}
            typed={typed.get(c.id) ?? 0}
            locked={targets.lockedId === c.id}
            hp={c.hp}
            maxHp={c.maxHp}
          />
        );
      })}
    </svg>
  );
}
