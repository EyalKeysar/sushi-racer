import type { ReactNode } from 'react';
import type { Trail } from '@sushi/shared';

const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} ` +
  `L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`;

const ART: Record<Trail, ReactNode> = {
  lightning: (
    <g fill="#FFD600" stroke="#B58900" strokeWidth={0.6}>
      <path d="M30 4 L14 14 L21 15 L8 26 L28 13 L21 12 Z" />
      <path d="M20 18 L10 25 L14 26 L4 31 L19 24 L15 23 Z" />
    </g>
  ),
  rocket: (
    <g>
      <path d="M32 18 Q14 6 0 18 Q14 30 32 18 Z" fill="#FF7043" opacity={0.85} />
      <path d="M32 18 Q20 11 10 18 Q20 25 32 18 Z" fill="#FFD54F" />
    </g>
  ),
  stars: (
    <g fill="#FFCA28" stroke="#B58900" strokeWidth={0.4}>
      <path d={star(26, 10, 6)} />
      <path d={star(14, 23, 5)} />
      <path d={star(5, 11, 3.5)} />
    </g>
  ),
  comet: (
    <g>
      <path d="M32 18 L2 8 L8 18 L2 28 Z" fill="#80DEEA" opacity={0.6} />
      <path d="M32 18 L12 12 L16 18 L12 24 Z" fill="#E0F7FA" />
      <circle cx={28} cy={18} r={4} fill="#FFFFFF" stroke="#4DD0E1" strokeWidth={0.8} />
    </g>
  ),
  embers: (
    <g>
      {[
        [26, 12, 3],
        [18, 22, 2.6],
        [10, 9, 2],
        [6, 25, 1.6],
        [28, 26, 1.8],
      ].map(([x = 0, y = 0, r = 0]) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r={r}
          fill="#FF7043"
          stroke="#FFCA28"
          strokeWidth={0.8}
        />
      ))}
    </g>
  ),
  bubbles: (
    <g fill="#B3E5FC" fillOpacity={0.4} stroke="#29B6F6" strokeWidth={1}>
      <circle cx={25} cy={12} r={5} />
      <circle cx={13} cy={22} r={4} />
      <circle cx={5} cy={10} r={2.5} />
      <circle cx={24} cy={28} r={2} />
    </g>
  ),
};

/** What streams behind a sushi. Gone with reduced motion (`.sushi-trail`). */
export function TrailArt({ kind, className = '' }: { kind: Trail; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 36"
      width={28}
      height={32}
      aria-hidden="true"
      data-testid={`trail-${kind}`}
      className={`sushi-trail sushi-trail-anim ${className}`}
    >
      {ART[kind]}
    </svg>
  );
}
