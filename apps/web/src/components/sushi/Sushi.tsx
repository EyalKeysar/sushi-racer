import { SUSHI_NAMES, type SushiKind } from '@sushi/shared';
import type { ReactNode } from 'react';

/** DESIGN §7 – all pieces share viewBox 0 0 64 48: plate → piece → face. */

const FACE = '#1F2A24';
const RICE = '#FFFDF7';
const NORI = '#1B2620';

interface FaceSpec {
  ex1: number;
  ex2: number;
  ey: number;
  fc?: string;
}

function Face({ ex1, ex2, ey, fc = FACE }: FaceSpec) {
  const mx = (ex1 + ex2) / 2;
  const light = fc !== FACE;
  return (
    <g>
      <circle cx={ex1} cy={ey} r={2} fill={fc} />
      <circle cx={ex2} cy={ey} r={2} fill={fc} />
      {!light && (
        <>
          <circle cx={ex1 - 0.6} cy={ey - 0.7} r={0.7} fill="#FFFFFF" />
          <circle cx={ex2 - 0.6} cy={ey - 0.7} r={0.7} fill="#FFFFFF" />
        </>
      )}
      <path
        d={`M${mx - 3} ${ey + 3.5} Q${mx} ${ey + 6.5} ${mx + 3} ${ey + 3.5}`}
        stroke={fc}
        strokeWidth={1.6}
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx={ex1 - 4} cy={ey + 3.5} rx={2.2} ry={1.3} fill="#FF9AA2" opacity={0.7} />
      <ellipse cx={ex2 + 4} cy={ey + 3.5} rx={2.2} ry={1.3} fill="#FF9AA2" opacity={0.7} />
    </g>
  );
}

const RiceBlock = () => (
  <rect x={10} y={22} width={44} height={17} rx={8} fill={RICE} stroke="#E8DFCF" strokeWidth={1} />
);

const stripe = (d: string, stroke: string, width = 2, opacity = 0.8) => (
  <path
    key={d}
    d={d}
    stroke={stroke}
    strokeWidth={width}
    strokeLinecap="round"
    fill="none"
    opacity={opacity}
  />
);

function Maki({ filling, dot }: { filling: string; dot?: boolean }) {
  return (
    <>
      <rect x={14} y={13} width={36} height={27} rx={6} fill={NORI} />
      <ellipse cx={32} cy={14} rx={18} ry={6} fill={RICE} />
      <ellipse cx={32} cy={14} rx={7} ry={2.8} fill={filling} />
      {dot && <circle cx={32} cy={14} r={1.2} fill={RICE} />}
    </>
  );
}

const ROE: Array<[number, number]> = [
  [26, 13],
  [32, 12],
  [38, 13],
  [23, 17],
  [29, 16],
  [35, 16],
  [41, 17],
];

const PIECES: Record<SushiKind, { body: ReactNode; face: FaceSpec }> = {
  'salmon-nigiri': {
    body: (
      <>
        <RiceBlock />
        <path d="M8 26 Q10 11 32 11 Q54 11 56 26 Q54 31 32 31 Q10 31 8 26 Z" fill="#FF8A65" />
        {stripe('M19 15 Q23 21 21 29', '#FFE3D6')}
        {stripe('M31 12 Q35 20 33 30', '#FFE3D6')}
        {stripe('M43 14 Q47 21 45 29', '#FFE3D6')}
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 20 },
  },
  'tuna-maki': {
    body: <Maki filling="#D8344A" />,
    face: { ex1: 27, ex2: 37, ey: 27, fc: RICE },
  },
  tamago: {
    body: (
      <>
        <RiceBlock />
        <rect x={9} y={12} width={46} height={16} rx={4} fill="#F6C744" />
        <rect x={9} y={12} width={46} height={4} rx={2} fill="#FADB7A" />
        <rect x={38} y={11} width={7} height={28} rx={1} fill={NORI} />
      </>
    ),
    face: { ex1: 19, ex2: 29, ey: 19 },
  },
  'ebi-nigiri': {
    body: (
      <>
        <RiceBlock />
        <path d="M8 24 Q12 12 30 13 Q48 14 53 22 Q44 31 30 30 Q12 30 8 24 Z" fill="#FF9E6B" />
        <path d="M52 22 L60 15 L59 31 Z" fill="#E8573A" />
        {stripe('M18 15 L18 29', '#FFD3BD', 2, 1)}
        {stripe('M41 15 L41 28', '#FFD3BD', 2, 1)}
      </>
    ),
    face: { ex1: 25, ex2: 35, ey: 20 },
  },
  'kappa-maki': {
    body: <Maki filling="#6DBE45" dot />,
    face: { ex1: 27, ex2: 37, ey: 27, fc: RICE },
  },
  'ikura-gunkan': {
    body: (
      <>
        <rect x={12} y={16} width={40} height={24} rx={8} fill={NORI} />
        <ellipse cx={32} cy={17} rx={20} ry={6} fill={RICE} />
        {ROE.map(([cx, cy]) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r={3.2} fill="#FF5A36" />
            <circle cx={cx - 1} cy={cy - 1} r={1} fill="#FFFFFF" opacity={0.8} />
          </g>
        ))}
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 29, fc: RICE },
  },
  'unagi-nigiri': {
    body: (
      <>
        <RiceBlock />
        <path d="M8 25 Q10 12 32 12 Q54 12 56 25 Q54 30 32 30 Q10 30 8 25 Z" fill="#8B4A2B" />
        {stripe('M14 18 L22 14', '#C27A4A', 2.5, 0.9)}
        {stripe('M24 26 L36 16', '#C27A4A', 2.5, 0.9)}
        {stripe('M44 24 L52 18', '#C27A4A', 2.5, 0.9)}
        <rect x={40} y={11} width={6} height={28} rx={1} fill={NORI} />
      </>
    ),
    face: { ex1: 20, ex2: 30, ey: 21, fc: RICE },
  },
  inari: {
    body: (
      <>
        <path
          d="M10 37 Q7 18 20 14 Q32 10 44 14 Q57 18 54 37 Q32 42 10 37 Z"
          fill="#D9A05B"
          stroke="#B57E3E"
          strokeWidth={1.2}
        />
        <ellipse cx={32} cy={16} rx={16} ry={4} fill={RICE} />
        {[
          [26, 15],
          [31, 17],
          [36, 15],
          [40, 17],
        ].map(([cx, cy]) => (
          <ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx={1} ry={0.6} fill={FACE} />
        ))}
      </>
    ),
    face: { ex1: 27, ex2: 37, ey: 27 },
  },
};

export interface SushiProps {
  kind: SushiKind;
  /** plate rim colour */
  rim?: string;
  /** width in px; height is 0.75 × width */
  size?: number;
  face?: boolean;
  plate?: boolean;
  /** decorative: hide from screen readers (when a text label sits next to it) */
  decorative?: boolean;
  className?: string;
}

export function Sushi({
  kind,
  rim = '#FF7A59',
  size = 56,
  face = true,
  plate = true,
  decorative = false,
  className,
}: SushiProps) {
  const piece = PIECES[kind];
  return (
    <svg
      viewBox="0 0 64 48"
      width={size}
      height={size * 0.75}
      className={className}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : SUSHI_NAMES[kind]}
      aria-hidden={decorative ? true : undefined}
    >
      {plate && (
        <>
          <ellipse cx={32} cy={41} rx={30} ry={6.5} fill={rim} />
          <ellipse cx={32} cy={40} rx={24} ry={4.5} fill="var(--sr-plate-inner, #FFFFFF)" />
        </>
      )}
      {piece.body}
      {face && <Face {...piece.face} />}
    </svg>
  );
}
