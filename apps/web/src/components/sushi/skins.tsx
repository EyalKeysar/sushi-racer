import type { ReactNode } from 'react';
import type { Skin } from '@sushi/shared';
import { NORI, RICE, RiceBlock, stripe, type FaceSpec } from './parts';

/** Unlockable pieces; each replaces the sushi you picked. */

const RAINBOW = ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA'];

export const SKIN_ART: Record<Skin, { body: ReactNode; face: FaceSpec }> = {
  'dragon-roll': {
    body: (
      <>
        <rect x={5} y={17} width={54} height={23} rx={11} fill={RICE} stroke="#E8DFCF" />
        <path d="M5 29 Q6 14 32 14 Q58 14 59 29 Q46 36 32 36 Q18 36 5 29 Z" fill="#5E8C31" />
        {[8, 17, 38, 47].map((x) => (
          <path key={x} d={`M${x} 26 q4.5 -12 9 0 q-4.5 5 -9 0 Z`} fill="#9CCC65" />
        ))}
        <path d="M24 15 l4 -6 l4 5 l4 -5 l4 6 Z" fill="#9CCC65" />
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 24, fc: RICE },
  },
  'rainbow-nigiri': {
    body: (
      <>
        <RiceBlock />
        {RAINBOW.map((colour, i) => (
          <path
            key={colour}
            d={`M${8 + i * 8} ${i === 0 ? 27 : 14} Q${12 + i * 8} 10 ${16 + i * 8} ${
              i === 5 ? 27 : 14
            } L${16 + i * 8} 30 L${8 + i * 8} 30 Z`}
            fill={colour}
          />
        ))}
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 20 },
  },
  'flame-tuna': {
    body: (
      <>
        <RiceBlock />
        <path
          d="M14 17 Q14 6 21 11 Q23 0 30 8 Q35 -2 39 9 Q47 3 46 13 Q53 10 50 18 Z"
          fill="#FF8F00"
        />
        <path d="M24 14 Q26 6 30 11 Q34 2 37 12 Q41 8 41 15 Z" fill="#FFD54F" />
        <path d="M8 26 Q10 12 32 12 Q54 12 56 26 Q54 31 32 31 Q10 31 8 26 Z" fill="#C62828" />
        {stripe('M16 17 Q20 23 18 29', '#FF8A80')}
        {stripe('M47 16 Q50 22 48 28', '#FF8A80')}
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 20, fc: RICE },
  },
  'ghost-nigiri': {
    body: (
      <path
        d="M12 35 Q8 11 32 11 Q56 11 52 35 q-5 7 -10 1 q-5 -6 -10 0 q-5 7 -10 0 q-5 -6 -10 -1 Z"
        fill="#E3F2FD"
        fillOpacity={0.75}
        stroke="#90A4AE"
        strokeWidth={1}
      />
    ),
    face: { ex1: 27, ex2: 37, ey: 21 },
  },
  'shadow-roll': {
    body: (
      <>
        <rect x={11} y={10} width={42} height={33} rx={10} fill="#7E57C2" opacity={0.35} />
        <rect x={14} y={13} width={36} height={27} rx={6} fill="#14101C" />
        <ellipse cx={32} cy={14} rx={18} ry={6} fill="#4527A0" />
        <ellipse cx={32} cy={14} rx={7} ry={2.8} fill="#B388FF" />
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 27, fc: '#D1C4E9' },
  },
  'golden-gunkan': {
    body: (
      <>
        <rect x={12} y={16} width={40} height={24} rx={8} fill="#E9B949" stroke="#B8860B" />
        {stripe('M16 23 L48 23', '#FFE9A8', 2, 0.9)}
        <ellipse cx={32} cy={17} rx={20} ry={6} fill={RICE} />
        {[22, 29, 36, 43].map((x, i) => (
          <circle
            key={x}
            cx={x}
            cy={i % 2 ? 13 : 16}
            r={3.4}
            fill="#F5F5FA"
            stroke="#B0A8C0"
            strokeWidth={0.8}
          />
        ))}
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 29 },
  },
  'chef-special': {
    body: (
      <>
        <RiceBlock />
        <path d="M8 26 Q10 11 32 11 Q54 11 56 26 Q54 31 32 31 Q10 31 8 26 Z" fill="#FF8A65" />
        {['M16 16 L16 29', 'M25 12 L25 30', 'M39 12 L39 30', 'M48 16 L48 29'].map((d) =>
          stripe(d, RICE, 3.5, 0.95),
        )}
        <path d="M23 29 L41 29 L45 39 L19 39 Z" fill="#FFFFFF" stroke={NORI} strokeWidth={0.8} />
        {stripe('M23 29 L14 26', NORI, 0.8, 1)}
        {stripe('M41 29 L50 26', NORI, 0.8, 1)}
        <rect x={28} y={33} width={8} height={4} rx={1} fill="#E53935" />
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 19 },
  },
  'crystal-nigiri': {
    body: (
      <>
        <RiceBlock />
        <path
          d="M8 26 L16 13 L32 10 L48 13 L56 26 Q32 32 8 26 Z"
          fill="#B3E5FC"
          stroke="#4FC3F7"
          strokeWidth={1}
          strokeLinejoin="round"
        />
        <path d="M16 13 L24 26 L32 10 L40 26 L48 13" fill="none" stroke="#E1F5FE" />
        <path d="M18 16 L22 22" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 20 },
  },
  onigiri: {
    body: (
      <>
        <path
          d="M32 6 Q38 6 48 22 Q56 36 50 40 Q32 44 14 40 Q8 36 16 22 Q26 6 32 6 Z"
          fill={RICE}
          stroke="#E8DFCF"
          strokeWidth={1}
        />
        <rect x={20} y={30} width={24} height={12} rx={2} fill={NORI} />
        {[24, 34, 41].map((x, i) => (
          <ellipse key={x} cx={x} cy={12 + i * 3} rx={0.9} ry={0.6} fill="#2E2E2E" />
        ))}
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 21 },
  },
  temaki: {
    body: (
      <>
        <path d="M14 14 Q32 6 54 12 L34 44 Z" fill={NORI} />
        <ellipse cx={34} cy={13} rx={20} ry={6} fill={RICE} />
        <path d="M20 12 Q24 4 30 10 Z" fill="#6DBE45" />
        <path d="M30 11 Q36 2 44 10 Z" fill="#FF8A65" />
        <circle cx={46} cy={11} r={2.5} fill="#FF5A36" />
        <circle cx={41} cy={13} r={2.2} fill="#FF5A36" />
      </>
    ),
    face: { ex1: 29, ex2: 39, ey: 25, fc: RICE },
  },
};
