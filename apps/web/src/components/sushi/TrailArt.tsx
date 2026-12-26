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
