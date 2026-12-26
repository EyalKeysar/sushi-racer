import { memo } from 'react';
import type { CustomerKind } from '@sushi/shared';

const INK = '#1F1A17';
const SKIN = '#F2C49B';

const face = (cy: number) => (
  <g fill={INK}>
    <g className="sushi-eyes">
      <circle cx={-5} cy={cy} r={2} />
      <circle cx={5} cy={cy} r={2} />
    </g>
    <path d={`M-4 ${cy + 6} q4 4 8 0`} stroke={INK} strokeWidth={1.6} fill="none" />
  </g>
);

const cat = (fur: string, ears: string) => (
  <>
    <path d="M-17 -6 L-15 -22 L-5 -13 Z M17 -6 L15 -22 L5 -13 Z" fill={ears} />
    <ellipse cx={0} cy={0} rx={18} ry={16} fill={fur} />
    {face(-3)}
    <path d="M-18 3 h8 M-18 8 h8 M10 3 h8 M10 8 h8" stroke={INK} strokeWidth={1} />
  </>
);

const ART: Record<CustomerKind, React.ReactNode> = {
  // a cat
  NORMAL: cat('#F4A259', '#E07A2F'),
  // a kid with a cap, running
  FAST: (
    <>
      <path d="M-24 -4 h-10 M-22 4 h-14 M-24 12 h-10" stroke="var(--sr-text-muted)" />
      <circle cx={0} cy={0} r={14} fill={SKIN} />
      <path d="M-15 -4 Q0 -24 15 -4 L22 -3 L15 -1 Z" fill="#2E86DE" />
      {face(2)}
    </>
  ),
  // a grandma with a grey bun and glasses
  BIG: (
    <>
      <circle cx={0} cy={-22} r={9} fill="#B8B8C4" />
      <circle cx={0} cy={0} r={22} fill="#B8B8C4" />
      <ellipse cx={0} cy={4} rx={17} ry={16} fill={SKIN} />
      {face(1)}
      <g stroke={INK} strokeWidth={1.4} fill="none">
        <circle cx={-6} cy={1} r={5.5} />
        <circle cx={6} cy={1} r={5.5} />
        <path d="M-0.5 1 h1" />
      </g>
    </>
  ),
  // a smart white cat in a top hat
  VIP: (
    <>
      {cat('#F5F0E6', '#D8CFC0')}
      <path d="M-12 -14 h24 v-3 h-4 v-13 h-16 v13 h-4 Z" fill={INK} />
      <rect x={-8} y={-21} width={16} height={4} fill="#D9483B" />
      <path d="M0 14 l-9 -4 v9 Z M0 14 l9 -4 v9 Z" fill="#D9483B" />
    </>
  ),
  // the biggest eater in town
  BOSS: (
    <>
      <ellipse cx={0} cy={6} rx={32} ry={28} fill={SKIN} />
      <circle cx={0} cy={-24} r={8} fill={INK} />
      <path d="M-26 -8 Q0 -34 26 -8 Q0 -20 -26 -8 Z" fill={INK} />
      {face(-2)}
      <path d="M-30 18 Q0 34 30 18 L28 28 Q0 42 -28 28 Z" fill="#3D5A80" />
    </>
  ),
};

/** the drawing never changes, so it is not drawn again on every step */
const Art = memo(function Art({ kind }: { kind: CustomerKind }) {
  return <g className="customer-waddle">{ART[kind]}</g>;
});

export interface CustomerProps {
  kind: CustomerKind;
  x: number;
  y: number;
  word: string;
  /** characters of the word typed so far */
  typed: number;
  locked: boolean;
  hp: number;
  maxHp: number;
}

const CHAR_W = 13.2;

/** A customer on the belt with the word they are asking for. */
export const Customer = memo(function Customer(props: CustomerProps) {
  const { kind, x, y, word, typed, locked, hp, maxHp } = props;
  const width = word.length * CHAR_W + 14;
  const top = kind === 'BOSS' ? -68 : -58;
  return (
    <g
      transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
      data-testid="customer"
      data-word={word}
    >
      <Art kind={kind} />
      <rect
        x={-width / 2}
        y={top}
        width={width}
        height={28}
        rx={7}
        fill="var(--sr-surface)"
        stroke={locked ? 'var(--sr-primary)' : 'var(--sr-border)'}
        strokeWidth={locked ? 4 : 1.5}
      />
      <text
        y={top + 21}
        textAnchor="middle"
        fontSize={22}
        fontFamily="var(--font-mono)"
        fill="var(--sr-text)"
      >
        <tspan fill="var(--sr-correct)" fontWeight={700}>
          {word.slice(0, typed)}
        </tspan>
        <tspan>{word.slice(typed)}</tspan>
      </text>
      {maxHp > 1 && (
        <text
          y={top - 5}
          textAnchor="middle"
          fontSize={15}
          fill="var(--sr-text)"
          aria-hidden="true"
        >
          ×{hp}
        </text>
      )}
    </g>
  );
});
