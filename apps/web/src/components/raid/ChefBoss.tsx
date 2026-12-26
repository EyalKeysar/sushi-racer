import { BossGlow } from '../boss/AttackWarning';
import { BossBar } from '../boss/BossBar';

const INK = '#1F1A17';
const MOODS = { 1: 'smug', 2: 'angry', 3: 'frantic' } as const;

function Face({ phase }: { phase: 1 | 2 | 3 }) {
  const brows = [
    'M72 82 L92 80 M108 80 L128 82',
    'M72 74 L94 88 M106 88 L128 74',
    'M72 86 L94 72 M106 72 L128 86',
  ][phase - 1];
  const mouth = [
    'M82 128 Q100 138 120 122',
    'M82 134 Q100 118 118 134',
    'M80 126 Q100 152 120 126 Z',
  ][phase - 1];
  return (
    <g stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none">
      <path d={brows} />
      <circle cx={84} cy={96} r={phase === 3 ? 6 : 4} fill={INK} stroke="none" />
      <circle cx={116} cy={96} r={phase === 3 ? 6 : 4} fill={INK} stroke="none" />
      <path d={mouth} fill={phase === 3 ? '#7A1F1F' : 'none'} />
      {/* the moustache */}
      <path d="M100 112 q-14 -8 -30 4 q16 4 30 -4 q14 8 30 -4 q-16 -12 -30 4" fill={INK} />
    </g>
  );
}

/** The Hungry Chef: a face for each phase, and how much of them is left. */
export function ChefBoss({
  phase,
  hp,
  maxHp,
  warning,
}: {
  phase: 1 | 2 | 3;
  hp: number;
  maxHp: number;
  /** about to attack */
  warning: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      <BossGlow warning={warning}>
        <svg
          viewBox="0 0 200 200"
          role="img"
          aria-label={`The Hungry Chef, ${MOODS[phase]}`}
          className="h-44 w-44"
        >
          <path
            d="M58 62 Q30 58 38 34 Q48 14 70 24 Q76 2 100 8 Q124 2 130 24 Q156 14 162 36 Q170 60 142 62 Z"
            fill="#FFFFFF"
            stroke="#8D8D8D"
            strokeWidth={2}
          />
          <rect x={58} y={54} width={84} height={16} rx={3} fill="#FFFFFF" stroke="#8D8D8D" />
          <ellipse cx={100} cy={110} rx={50} ry={46} fill={phase === 1 ? '#F2C49B' : '#EE9F7F'} />
          <path d="M52 156 Q100 140 148 156 L164 198 L36 198 Z" fill="#FFFFFF" stroke="#8D8D8D" />
          <path d="M84 158 L100 176 L116 158 Z" fill="#D9483B" />
          <Face phase={phase} />
          {/* a cleaver, raised once things get serious */}
          {phase > 1 && (
            <g transform={phase === 3 ? 'rotate(-18 170 130)' : undefined}>
              <rect x={164} y={92} width={30} height={38} rx={4} fill="#B8C0CC" stroke={INK} />
              <rect x={174} y={130} width={9} height={26} rx={3} fill="#7A5638" />
            </g>
          )}
        </svg>
      </BossGlow>
      <BossBar hp={hp} maxHp={maxHp} />
    </div>
  );
}
