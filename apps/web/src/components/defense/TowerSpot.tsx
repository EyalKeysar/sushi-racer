import { memo } from 'react';
import type { Tower, TowerKind } from '@sushi/shared';

const ICONS: Record<TowerKind, React.ReactNode> = {
  wasabi: <path d="M-13 9 Q-16 -4 -4 -5 Q-2 -16 7 -9 Q17 -9 13 9 Z" fill="#7CB342" />,
  soy: (
    <>
      <path d="M-8 12 L-9 -4 L-4 -9 h8 L9 -4 L8 12 Z" fill="#4E2A1E" />
      <rect x={-5} y={-15} width={10} height={6} rx={1} fill="#D9483B" />
    </>
  ),
  ginger: (
    <g fill="#F2A7B5">
      <ellipse cx={-5} cy={3} rx={10} ry={7} />
      <ellipse cx={6} cy={-2} rx={9} ry={6} />
      <ellipse cx={2} cy={6} rx={9} ry={6} fill="#F6C1CB" />
    </g>
  ),
  tea: (
    <>
      <path d="M-11 -4 h20 l-3 15 h-14 Z" fill="#5E9E4A" />
      <path d="M9 -1 q9 0 4 8 h-6" stroke="#5E9E4A" strokeWidth={3} fill="none" />
      <path d="M-5 -9 q-4 -4 0 -8 M3 -9 q-4 -4 0 -8" stroke="#8FD3F4" strokeWidth={2} fill="none" />
    </>
  ),
};

export interface TowerSpotProps {
  /** 0–5; shown as 1–6 */
  index: number;
  x: number;
  y: number;
  tower: Tower | null;
  /** a tower is armed: the spots show their numbers prominently */
  armed: boolean;
}

/** One of the six places a tower can stand. */
export const TowerSpot = memo(function TowerSpot({ index, x, y, tower, armed }: TowerSpotProps) {
  const label = tower
    ? `Spot ${index + 1}: ${tower.kind} level ${tower.level}`
    : `Spot ${index + 1}: empty`;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} role="img" aria-label={label}>
      <circle
        r={24}
        fill="var(--sr-surface-2)"
        stroke={armed ? 'var(--sr-primary)' : 'var(--sr-border)'}
        strokeWidth={armed ? 4 : 2}
        strokeDasharray={tower ? undefined : '6 5'}
      />
      {tower && ICONS[tower.kind]}
      <circle cx={19} cy={-19} r={11} fill="var(--sr-surface)" stroke="var(--sr-text)" />
      <text x={19} y={-14} textAnchor="middle" fontSize={15} fill="var(--sr-text)">
        {index + 1}
      </text>
      {tower?.level === 2 && (
        <text y={22} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--sr-text)">
          II
        </text>
      )}
    </g>
  );
});
