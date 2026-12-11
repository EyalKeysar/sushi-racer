import type { ReactNode } from 'react';
import type { Accessory } from '@sushi/shared';

/** Drawn on top of a piece (viewBox 0 0 64 48), above its face. */
export const ACCESSORY_ART: Record<Accessory, ReactNode> = {
  'chef-hat': (
    <g fill="#FFFFFF" stroke="#8D8D8D" strokeWidth={0.8}>
      <path d="M24 10 Q18 8 21 4 Q23 1 27 3 Q29 -1 33 1 Q38 -1 39 3 Q45 2 44 7 Q43 10 40 10 Z" />
      <rect x={24} y={9} width={16} height={5} rx={1} />
    </g>
  ),
  headband: (
    <g>
      <path d="M13 17 Q32 9 51 17" stroke="#D32F2F" strokeWidth={4} fill="none" />
      <path d="M50 16 L60 12 M50 17 L59 21" stroke="#D32F2F" strokeWidth={2.5} />
      <circle cx={32} cy={13} r={1.8} fill="#FFFFFF" />
    </g>
  ),
  crown: (
    <g>
      <path
        d="M22 13 L21 3 L27 8 L32 1 L37 8 L43 3 L42 13 Z"
        fill="#FFCA28"
        stroke="#B8860B"
        strokeWidth={1}
        strokeLinejoin="round"
      />
      <circle cx={32} cy={9.5} r={1.8} fill="#E53935" />
      <circle cx={26.5} cy={10} r={1.2} fill="#1E88E5" />
      <circle cx={37.5} cy={10} r={1.2} fill="#1E88E5" />
    </g>
  ),
  bow: (
    <g fill="#EC407A" stroke="#AD1457" strokeWidth={0.8} strokeLinejoin="round">
      <path d="M32 9 L22 3 Q19 9 22 15 Z" />
      <path d="M32 9 L42 3 Q45 9 42 15 Z" />
      <circle cx={32} cy={9} r={2.6} />
    </g>
  ),
  'sakura-pin': (
    <g transform="translate(46 12)">
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse
          key={angle}
          cx={0}
          cy={-3.4}
          rx={2.4}
          ry={3.4}
          fill="#F8BBD0"
          stroke="#C2185B"
          strokeWidth={0.5}
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r={1.4} fill="#FFD54F" />
    </g>
  ),
};
