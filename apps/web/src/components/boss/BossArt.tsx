import type { BossKind } from '@sushi/shared';

export type BossPhase = 1 | 2 | 3;

const INK = '#1F1A17';
const WHITE = '#FFF8EF';

/** brows, eyes and mouth: smug, then angry, then panicking */
function Face({ phase }: { phase: BossPhase }) {
  const brows = [
    'M62 76 L88 74 M112 74 L138 76',
    'M62 68 L90 82 M110 82 L138 68',
    'M62 80 L88 66 M112 66 L138 80',
  ][phase - 1];
  const mouth = [
    'M80 126 Q100 140 122 122',
    'M78 134 Q100 116 122 134',
    'M82 132 Q90 120 100 132 Q110 144 118 132',
  ][phase - 1];
  const eye = phase === 3 ? 12 : 9;
  return (
    <g stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none">
      <circle cx={76} cy={94} r={eye} fill={WHITE} strokeWidth={3} />
      <circle cx={124} cy={94} r={eye} fill={WHITE} strokeWidth={3} />
      <circle cx={76} cy={94} r={phase === 3 ? 2 : 4} fill={INK} stroke="none" />
      <circle cx={124} cy={94} r={phase === 3 ? 2 : 4} fill={INK} stroke="none" />
      <path d={brows} />
      <path d={mouth} />
      {phase === 3 && <path d="M150 74 q8 14 0 18 q-8 -4 0 -18" fill="#8FD3F4" strokeWidth={2} />}
    </g>
  );
}

const BODIES: Record<BossKind, React.ReactNode> = {
  Kraken: (
    <g fill="#8E5BB5">
      {[34, 62, 100, 138, 166].map((x, i) => (
        <path
          key={x}
          d={`M${x} 128 q${i % 2 ? 22 : -22} 30 0 52 q-14 8 -16 -6 q10 -2 6 -14 q-10 -16 -2 -34 Z`}
        />
      ))}
      <path d="M40 140 C20 60 60 22 100 22 C140 22 180 60 160 140 C130 160 70 160 40 140 Z" />
      <circle cx={62} cy={50} r={6} fill="#B58AD6" />
      <circle cx={134} cy={44} r={9} fill="#B58AD6" />
    </g>
  ),
  Oni: (
    <g>
      <path d="M52 58 L44 14 L80 44 Z M148 58 L156 14 L120 44 Z" fill="#F2D68A" />
      <rect x={34} y={38} width={132} height={130} rx={52} fill="#D9483B" />
      <path d="M50 46 q10 -22 26 -8 q12 -20 26 -4 q16 -18 28 2 q16 -10 20 12 Z" fill={INK} />
      <path d="M82 136 l6 16 l8 -14 Z M118 136 l-6 16 l-8 -14 Z" fill={WHITE} />
    </g>
  ),
  Tanuki: (
    <g>
      <circle cx={48} cy={50} r={24} fill="#7A5638" />
      <circle cx={152} cy={50} r={24} fill="#7A5638" />
      <ellipse cx={100} cy={106} rx={74} ry={68} fill="#A97B50" />
      <ellipse cx={74} cy={94} rx={26} ry={20} fill="#5A3E2B" />
      <ellipse cx={126} cy={94} rx={26} ry={20} fill="#5A3E2B" />
      <ellipse cx={100} cy={132} rx={36} ry={26} fill="#E9D3B0" />
      <ellipse cx={100} cy={112} rx={9} ry={6} fill={INK} />
      <path d="M100 20 q34 4 22 28 q-26 4 -22 -28" fill="#5E9E4A" />
    </g>
  ),
  Dragon: (
    <g>
      <path d="M46 66 L16 26 L70 40 Z M154 66 L184 26 L130 40 Z" fill="#E9B949" />
      <path
        d="M36 76 C40 32 80 28 100 40 C120 28 160 32 164 76 L172 124 C150 176 50 176 28 124 Z"
        fill="#3F9E74"
      />
      <path d="M70 48 l10 -20 l10 18 l10 -22 l10 22 l10 -18 l10 20 Z" fill="#2E7A58" />
      <ellipse cx={100} cy={136} rx={46} ry={28} fill="#7FC8A0" />
      <circle cx={88} cy={110} r={4} fill={INK} />
      <circle cx={112} cy={110} r={4} fill={INK} />
    </g>
  ),
};

const MOODS: Record<BossPhase, string> = { 1: 'smug', 2: 'angry', 3: 'panicking' };

/** The boss: one drawing per kind, with an expression and motion for each phase. */
export function BossArt({ kind, phase, name }: { kind: BossKind; phase: BossPhase; name: string }) {
  return (
    <svg
      viewBox="0 0 200 190"
      role="img"
      aria-label={`${name}, ${MOODS[phase]}`}
      className={`h-40 w-40 boss-phase-${phase}`}
    >
      {BODIES[kind]}
      <Face phase={phase} />
    </svg>
  );
}
